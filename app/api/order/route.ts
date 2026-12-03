import { NextResponse } from "next/server";
import { calcPrepay, getDelivery, getDeposit, getTariff, needsPrepay } from "@/lib/data";
import { getPaymentDetails } from "@/lib/payment";
import { getTariffs } from "@/lib/pricing";
import {
  createOrder,
  getChatIdByUsername,
  hitRateLimit,
  isClientBlacklisted,
  isValidUsername,
  normalizePhone,
  normalizeUsername,
  saveOrder,
  shortId,
  updateUserProfile,
  type Order,
} from "@/lib/db";
import { adminOrderCard, adminOrderKeyboard, clientPendingText, clientPrepayKeyboard, clientPrepayText, CLIENT_KEYBOARD } from "@/lib/bot/ui";
import { TelegramError, getTelegramConfig, sendMessage, trySendMessage } from "@/lib/telegram";
import { HOUR, kyivLocalToDate, kyivToday } from "@/lib/time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface OrderBody {
  name?: unknown;
  phone?: unknown;
  telegram?: unknown;
  tariff?: unknown;
  date?: unknown;
  time?: unknown;
  deposit?: unknown;
  delivery?: unknown;
  comment?: unknown;
  website?: unknown; // honeypot: справжні люди це поле не бачать
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const PHONE_RE = /^\+?[\d\s()\-]{9,20}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const fail = (status: number, error: string, fields?: Record<string, string>) =>
  NextResponse.json({ ok: false, error, ...(fields ? { fields } : {}) }, { status });

export async function POST(req: Request) {
  const { token, chatId: adminChatId } = getTelegramConfig();
  if (!token || !adminChatId) {
    console.error("[order] TELEGRAM_BOT_TOKEN або TELEGRAM_CHAT_ID не налаштовані");
    return fail(500, "Сервіс заявок тимчасово недоступний. Напишіть нам у Telegram.");
  }

  let body: OrderBody;
  try {
    body = (await req.json()) as OrderBody;
  } catch {
    return fail(400, "Некоректний запит");
  }

  // Боти заповнюють приховане поле — вдаємо успіх, але нічого не зберігаємо
  if (str(body.website, 200)) {
    return NextResponse.json({ ok: true, orderId: `PS5-${shortId()}`, botLinked: false });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  try {
    if (await hitRateLimit(ip, 5, 600)) {
      return fail(429, "Забагато заявок. Спробуйте пізніше або напишіть у Telegram.");
    }
  } catch (err) {
    console.error("[order] rate limit недоступний:", err);
  }

  /* ---------------- Валідація ---------------- */
  const name = str(body.name, 80);
  const phoneRaw = str(body.phone, 32);
  const phone = normalizePhone(phoneRaw);
  const username = normalizeUsername(str(body.telegram, 80)) || null;
  const comment = str(body.comment, 800);
  const tariff = getTariff(str(body.tariff, 20), await getTariffs());
  const deposit = getDeposit(str(body.deposit, 20));
  const delivery = getDelivery(str(body.delivery, 20));
  const time = TIME_RE.test(str(body.time, 5)) ? str(body.time, 5) : "12:00";
  const dateStr = str(body.date, 10);
  const start = kyivLocalToDate(dateStr, time);

  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Вкажіть ім'я";
  if (!PHONE_RE.test(phoneRaw) || phone.length < 11) errors.phone = "Вкажіть коректний номер телефону";
  if (username && !isValidUsername(username)) errors.telegram = "Нікнейм: 5–32 символи (латиниця, цифри, _)";
  if (!tariff) errors.tariff = "Оберіть тариф";
  if (!deposit) errors.deposit = "Оберіть варіант застави";
  if (!delivery) errors.delivery = "Оберіть спосіб отримання";
  if (!start) errors.date = "Оберіть дату";
  else if (start.getTime() < Date.now() - 24 * HOUR) errors.date = "Дата не може бути в минулому";

  if (Object.keys(errors).length || !tariff || !deposit || !delivery || !start) {
    return fail(422, "Перевірте поля форми", errors);
  }

  /* ---------------- Чорний список + пошук chat_id ---------------- */
  let dbOk = true;
  let clientChatId: number | null = null;
  try {
    if (await isClientBlacklisted(phone, username)) {
      return fail(403, "На жаль, оформлення замовлення для цього акаунту обмежено");
    }
    clientChatId = username ? await getChatIdByUsername(username) : null;
  } catch (err) {
    dbOk = false;
    console.error("[order] База даних недоступна, заявка піде лише в Telegram:", err);
  }

  /* ---------------- Створення заявки ---------------- */
  const hours = tariff.days * 24;
  const prepayAmount = needsPrepay(kyivToday(), dateStr) ? calcPrepay(tariff.price) : 0;
  const order: Order = {
    id: `PS5-${shortId()}`,
    clientName: name,
    phone,
    phoneRaw,
    telegramUsername: username,
    clientChatId,
    tariff: tariff.id,
    tariffLabel: tariff.formLabel,
    tariffHours: hours,
    deposit: deposit.id,
    depositLabel: deposit.formLabel,
    delivery: delivery.id,
    deliveryLabel:
      delivery.id === "taxi" ? `${delivery.formLabel} (${delivery.hint.toLowerCase()})` : delivery.formLabel,
    comment,
    status: "pending",
    startDate: start.toISOString(),
    endDate: new Date(start.getTime() + hours * HOUR).toISOString(),
    createdAt: new Date().toISOString(),
    price: tariff.price,
    extraHours: 0,
    requestedStart: start.toISOString(),
    startSetByAdmin: false,
    prepayAmount,
    prepayStatus: prepayAmount ? "awaiting" : "none",
  };

  if (dbOk) {
    try {
      await createOrder(order);
      if (clientChatId) await updateUserProfile(clientChatId, { name, phone });
    } catch (err) {
      dbOk = false;
      console.error("[order] Не вдалося зберегти заявку в БД:", err);
    }
  }

  /* ---------------- Сповіщення адміну ---------------- */
  try {
    const sent = await sendMessage(adminChatId, adminOrderCard(order), { inline_keyboard: adminOrderKeyboard(order) });
    order.adminMessageId = sent.message_id;
    if (dbOk) await saveOrder(order).catch((e) => console.error("[order] saveOrder:", e));
  } catch (err) {
    console.error("[order] Не вдалося надіслати в Telegram:", err instanceof TelegramError ? err.description : err);
    return fail(502, "Не вдалося надіслати заявку. Напишіть нам напряму в Telegram.");
  }

  /* ---------------- Сповіщення клієнту (якщо він уже запускав бота) ---------------- */
  let botLinked = false;
  if (clientChatId) {
    botLinked = Boolean(await trySendMessage(clientChatId, clientPendingText(order), CLIENT_KEYBOARD));
    if (botLinked && prepayAmount) {
      await trySendMessage(clientChatId, clientPrepayText(order), { inline_keyboard: clientPrepayKeyboard(order) });
    }
  }

  // Реквізити для передоплати показуємо й на сайті (у вікні успіху)
  const pay = getPaymentDetails();
  const prepay = prepayAmount ? { amount: prepayAmount, card: pay.card, holder: pay.holder, bank: pay.bank } : null;

  return NextResponse.json({ ok: true, orderId: order.id, botLinked, prepay });
}
