import { revalidatePath } from "next/cache";
import { PREPAY_PERCENT, TELEGRAM_USERNAME, getTariff, type TariffId } from "../data";
import { PRICE_MAX, PRICE_MIN, getTariffs, setPrice } from "../pricing";
import {
  banTarget,
  countByStatus,
  countUsers,
  createChangeRequest,
  getBlacklist,
  getChangeRequest,
  getOrder,
  getUser,
  hitRateLimit,
  isChatBlocked,
  linkOrderToChat,
  listOrdersByStatus,
  listOrdersForChat,
  listRecentOrders,
  listRecentUsers,
  normalizePhone,
  normalizeUsername,
  restartOrderFromNow,
  saveChangeRequest,
  saveOrder,
  setOrderStatus,
  shiftOrderEnd,
  shortId,
  unbanTarget,
  upsertUserFromTelegram,
  clearAdminAwait,
  getAdminAwait,
  setAdminAwait,
  setOrderStart,
  type AdminAwait,
  type ChangeRequest,
  type Order,
} from "../db";
import {
  STATUS_MARKER,
  answerCallback,
  editMessage,
  escapeHtml,
  getTelegramConfig,
  sendMessage,
  trySendMessage,
  type CallbackQuery,
  type InlineKeyboard,
  type TgMessage,
  type TgUpdate,
  type TgUser,
} from "../telegram";
import { HOUR, fmtHoursDelta, fmtKyiv, kyivLocalToDate, kyivToday } from "../time";
import {
  ADMIN_KEYBOARD,
  ADMIN_PANEL_KEYBOARD,
  BTN,
  CLIENT_KEYBOARD,
  MANAGER_KEYBOARD,
  STATUS_EMOJI,
  STATUS_TEXT,
  adminChangeRequestKeyboard,
  adminChangeRequestText,
  adminOrderCard,
  adminOrderKeyboard,
  changeRequestLabel,
  adminPaidNoticeText,
  adminPricePrompt,
  adminPricesKeyboard,
  adminPricesText,
  TARIFF_IDS,
  adminStartKeyboard,
  adminStartPrompt,
  clientChangeKeyboard,
  clientExtendPaymentKeyboard,
  clientExtendPaymentText,
  clientPrepayKeyboard,
  clientPrepayText,
  clientStatusMessage,
  prepayPending,
  clientCompletedText,
  clientConfirmedText,
  clientRejectedText,
  clientStatusText,
  clientTimeChangedText,
  clientTimerText,
  remainingLine,
  userLabel,
} from "./ui";

export interface BotContext {
  /** Адреса сайту, наприклад https://ps5-rent-kyiv.vercel.app */
  origin: string;
}

/* =============================== Доступ =============================== */

function isAdmin(from: TgUser | undefined, chatId: number): boolean {
  const { chatId: adminChatId, adminUsername } = getTelegramConfig();
  if (adminChatId && String(chatId) === adminChatId) return true;
  return Boolean(from?.username && from.username.toLowerCase() === adminUsername);
}

const keyboardFor = (admin: boolean) => (admin ? ADMIN_KEYBOARD : CLIENT_KEYBOARD);

const BLOCKED_TEXT =
  "⛔ Доступ до бота обмежено. Якщо ви вважаєте це помилкою — зверніться до менеджера @" + TELEGRAM_USERNAME + ".";

/* ======================= Оновлення картки заявки в адміна ======================= */

/** Перемальовує картку заявки: у повідомленні, де натиснуто кнопку, та в оригінальному сповіщенні. */
async function refreshOrderMessages(order: Order, pressed?: TgMessage) {
  const { chatId: adminChatId } = getTelegramConfig();
  const text = adminOrderCard(order);
  const kb = adminOrderKeyboard(order);
  if (pressed) await editMessage(pressed.chat.id, pressed.message_id, text, kb);
  if (adminChatId && order.adminMessageId && order.adminMessageId !== pressed?.message_id) {
    await editMessage(adminChatId, order.adminMessageId, text, kb);
  }
}

async function notifyClient(order: Order, html: string, withMenu = false) {
  if (!order.clientChatId) return;
  await trySendMessage(order.clientChatId, html, withMenu ? CLIENT_KEYBOARD : undefined);
}

/* =============================== Вхідна точка =============================== */

export async function handleUpdate(update: TgUpdate, ctx: BotContext): Promise<void> {
  if (update.callback_query) {
    await handleCallback(update.callback_query, ctx);
    return;
  }
  const msg = update.message;
  if (msg?.from && msg.chat.type === "private" && typeof msg.text === "string") {
    await handleMessage(msg, ctx);
  }
}

/* =============================== Повідомлення =============================== */

async function handleMessage(msg: TgMessage, ctx: BotContext) {
  const from = msg.from!;
  const chatId = msg.chat.id;
  const text = (msg.text ?? "").trim();
  const admin = isAdmin(from, chatId);

  // 1. Будь-яке повідомлення оновлює зв'язку username ↔ chat_id
  const { user, newlyLinked } = await upsertUserFromTelegram(from);
  for (const o of newlyLinked) await refreshOrderMessages(o);

  if (user.isBlocked && !admin) {
    await trySendMessage(chatId, BLOCKED_TEXT, { remove_keyboard: true });
    return;
  }

  const [rawCmd, ...rest] = text.split(/\s+/);
  const cmd = rawCmd.toLowerCase().replace(/@\w+$/, "");
  const arg = rest.join(" ").trim();

  /* ---------- /start (з deep-link order_PS5-XXXXXX або без) ---------- */
  if (cmd === "/start") {
    if (arg.toLowerCase().startsWith("order_")) {
      await startWithOrder(chatId, arg.slice(6).toUpperCase(), admin);
      return;
    }
    await sendWelcome(chatId, from, admin, ctx);
    for (const o of newlyLinked.slice(0, 3)) await sendClientStatus(chatId, o);
    return;
  }

  /* ---------- Адмін ---------- */
  if (admin) {
    if (cmd === "/cancel") {
      await clearAdminAwait(chatId);
      return void (await sendMessage(chatId, "Скасовано.", ADMIN_KEYBOARD));
    }
    // Очікуємо від адміна дату/час старту оренди
    const isMenuButton = (Object.values(BTN) as string[]).includes(text);
    if (!text.startsWith("/") && !isMenuButton) {
      const pendingInput = await getAdminAwait(chatId);
      if (pendingInput?.kind === "start") return void (await adminStartInput(chatId, pendingInput.orderId, text));
      if (pendingInput?.kind === "price" && pendingInput.tariffId) {
        return void (await adminPriceInput(chatId, pendingInput.tariffId, text));
      }
    }
    if (cmd === "/admin" || text === BTN.adminPanel) return void (await sendAdminPanel(chatId));
    if (cmd === "/pending" || text === BTN.adminPending) return void (await sendPendingList(chatId));
    if (cmd === "/active" || text === BTN.adminActive) return void (await sendActiveList(chatId));
    if (cmd === "/users" || text === BTN.adminUsers) return void (await sendUsersPanel(chatId));
    if (cmd === "/stats" || text === BTN.adminStats) return void (await sendStats(chatId));
    if (cmd === "/prices" || text === BTN.adminPrices) return void (await sendPricesPanel(chatId));
    if (cmd === "/ban" || cmd === "/unban") return void (await banCommand(chatId, cmd === "/ban", arg));
  }

  /* ---------- Клієнт ---------- */
  if (cmd === "/my" || text === BTN.myRental) return void (await showMyRental(chatId, ctx));
  if (cmd === "/extend" || text === BTN.changeTime) return void (await showChangeMenu(chatId, ctx));
  if (cmd === "/orders" || text === BTN.myOrders) return void (await showMyOrders(chatId, ctx));
  if (cmd === "/manager" || text === BTN.manager) {
    await sendMessage(chatId, "💬 Напишіть менеджеру напряму — відповідаємо швидко:", { inline_keyboard: MANAGER_KEYBOARD });
    return;
  }

  await sendMessage(
    chatId,
    admin
      ? "🛠 Оберіть розділ у меню нижче або надішліть /admin."
      : "Оберіть дію в меню нижче 👇\nЯкщо потрібна допомога — натисніть «💬 Написати менеджеру».",
    keyboardFor(admin),
  );
}

async function sendWelcome(chatId: number, from: TgUser, admin: boolean, ctx: BotContext) {
  const name = escapeHtml(from.first_name || "друже");
  if (admin) {
    await sendMessage(
      chatId,
      [
        `👋 <b>Вітаю, ${name}!</b> Ви адміністратор бота.`,
        "",
        `Ваш chat_id: <code>${chatId}</code>`,
        "Сюди надходитимуть нові заявки з сайту та запити клієнтів на зміну часу.",
        "",
        "Команди: /admin, /pending, /active, /users, /stats",
        "Блокування: <code>/ban @username</code> або <code>/ban +380XXXXXXXXX</code>",
      ].join("\n"),
      ADMIN_KEYBOARD,
    );
    return;
  }
  await sendMessage(
    chatId,
    [
      `👋 <b>Вітаю, ${name}!</b>`,
      "",
      "Це бот оренди PlayStation 5 у Києві 🎮",
      "Тут ви отримуватимете:",
      "• статус своїх заявок",
      "• таймер оренди з точним залишком часу",
      "• продовження або дострокове повернення в один клік",
      "",
      `Забронювати консоль: ${escapeHtml(ctx.origin)}`,
    ].join("\n"),
    CLIENT_KEYBOARD,
  );
}

/** /start order_PS5-XXXXXX — прив'язка заявки до chat_id і миттєвий статус */
async function startWithOrder(chatId: number, orderId: string, admin: boolean) {
  const order = await getOrder(orderId);
  if (!order) {
    await sendMessage(
      chatId,
      `🤔 Заявку #${escapeHtml(orderId)} не знайдено. Перевірте посилання або напишіть менеджеру.`,
      keyboardFor(admin),
    );
    return;
  }
  if (order.clientChatId && order.clientChatId !== chatId) {
    await sendMessage(chatId, "🔒 Ця заявка вже прив'язана до іншого Telegram-акаунту.", keyboardFor(admin));
    return;
  }
  if (!order.clientChatId) {
    await linkOrderToChat(order, chatId);
    await refreshOrderMessages(order);
  }
  await sendMessage(chatId, "🔔 <b>Сповіщення підключено!</b>", keyboardFor(admin));
  await sendClientStatus(chatId, order);
}

/** Надсилає клієнту статус заявки; якщо потрібна передоплата — з реквізитами та кнопками */
async function sendClientStatus(chatId: number, order: Order) {
  const { text, keyboard } = clientStatusMessage(order);
  await trySendMessage(chatId, text, keyboard ? { inline_keyboard: keyboard } : undefined);
}

/* =============================== Меню клієнта =============================== */

async function showMyRental(chatId: number, ctx: BotContext, edit?: TgMessage) {
  const orders = await listOrdersForChat(chatId, 20);
  const active = orders.filter((o) => o.status === "active");

  let text: string;
  let kb: InlineKeyboard;
  if (active.length) {
    text = active.map(clientTimerText).join("\n\n— — —\n\n") + `\n\n<i>Оновлено: ${fmtKyiv(Date.now())}</i>`;
    kb = [
      [{ text: "🔄 Оновити таймер", callback_data: "c:t" }],
      [{ text: "⏳ Продовжити / Зменшити час", callback_data: "c:cm" }],
    ];
  } else {
    const last = orders[0];
    text = last
      ? `Активної оренди зараз немає.\n\nОстання заявка <b>#${last.id}</b>: ${STATUS_TEXT[last.status]}\n⏳ ${escapeHtml(last.tariffLabel)} · старт ${fmtKyiv(last.startDate)}`
      : "У вас ще немає заявок. Забронюйте PS5 на сайті — це займе хвилину 🎮";
    kb = [[{ text: "🌐 Забронювати на сайті", url: `${ctx.origin}/#booking` }]];
  }

  if (edit) await editMessage(edit.chat.id, edit.message_id, text, kb);
  else await sendMessage(chatId, text, { inline_keyboard: kb });
}

async function showChangeMenu(chatId: number, ctx: BotContext) {
  const active = (await listOrdersForChat(chatId, 20)).filter((o) => o.status === "active");
  const tariffs = await getTariffs();
  if (!active.length) {
    await sendMessage(chatId, "Зараз немає активної оренди, час якої можна змінити.", {
      inline_keyboard: [[{ text: "🌐 Забронювати на сайті", url: `${ctx.origin}/#booking` }]],
    });
    return;
  }
  for (const o of active) {
    await sendMessage(chatId, `${clientTimerText(o)}\n\nОберіть дію 👇`, { inline_keyboard: clientChangeKeyboard(o, tariffs) });
  }
}

async function showMyOrders(chatId: number, ctx: BotContext) {
  const orders = await listOrdersForChat(chatId, 10);
  if (!orders.length) {
    await sendMessage(chatId, "📋 У вас ще немає заявок.", {
      inline_keyboard: [[{ text: "🌐 Забронювати на сайті", url: `${ctx.origin}/#booking` }]],
    });
    return;
  }
  const lines = orders.map(
    (o) =>
      `${STATUS_EMOJI[o.status]} <b>#${o.id}</b> · ${escapeHtml(o.tariffLabel)}\n` +
      `    ${STATUS_TEXT[o.status]} · старт ${fmtKyiv(o.startDate)}`,
  );
  await sendMessage(chatId, `📋 <b>Мої заявки</b>\n\n${lines.join("\n\n")}`);
}

/* =============================== Callback-кнопки =============================== */

async function handleCallback(cq: CallbackQuery, ctx: BotContext) {
  const data = cq.data ?? "";
  const msg = cq.message;
  const chatId = msg?.chat.id ?? cq.from.id;
  const admin = isAdmin(cq.from, chatId);

  // Застарілі кнопки першої версії бота
  if (data === "confirm" || data === "reject") {
    if (!admin) return void (await answerCallback(cq.id, "Немає доступу", true));
    await legacyDecision(cq, data);
    return;
  }

  if (data.startsWith("a:")) {
    if (!admin) return void (await answerCallback(cq.id, "Немає доступу", true));
    await handleAdminCallback(cq, data.split(":"));
    return;
  }

  if (data.startsWith("c:")) {
    if (await isChatBlocked(cq.from.id, normalizeUsername(cq.from.username) || null)) {
      return void (await answerCallback(cq.id, "⛔ Доступ обмежено", true));
    }
    await handleClientCallback(cq, data.split(":"), ctx);
    return;
  }

  await answerCallback(cq.id, "Невідома дія");
}

/* ------------------------------ Клієнтські ------------------------------ */

async function handleClientCallback(cq: CallbackQuery, parts: string[], ctx: BotContext) {
  const chatId = cq.message?.chat.id ?? cq.from.id;
  const [, action, orderId, hoursStr] = parts;

  if (action === "t") {
    await showMyRental(chatId, ctx, cq.message);
    return void (await answerCallback(cq.id, "Таймер оновлено ⏱"));
  }
  if (action === "cm") {
    await answerCallback(cq.id);
    return void (await showChangeMenu(chatId, ctx));
  }

  if (action === "pp" || action === "pc" || action === "pcy" || action === "pcn") {
    return void (await clientPrepayAction(cq, action, orderId));
  }
  if (action === "rp" || action === "rc") {
    return void (await clientExtendPaymentAction(cq, action, orderId));
  }

  if (action !== "x" && action !== "s") return void (await answerCallback(cq.id, "Невідома дія"));

  const order = await getOrder(orderId);
  if (!order || order.clientChatId !== chatId) return void (await answerCallback(cq.id, "Заявку не знайдено", true));
  if (order.status !== "active") return void (await answerCallback(cq.id, "Ця оренда вже не активна", true));
  if (await hitRateLimit(`req:${chatId}`, 6, 600)) {
    return void (await answerCallback(cq.id, "Забагато запитів. Спробуйте трохи пізніше.", true));
  }

  const hours = action === "x" ? (hoursStr === "72" ? 72 : 24) : 0;
  const price = action === "x" ? ((await getTariffs()).find((t) => t.days * 24 === hours)?.price ?? 0) : 0;
  const req: ChangeRequest = {
    id: shortId(8),
    orderId: order.id,
    chatId,
    kind: action === "x" ? "extend" : "shorten",
    hours,
    price,
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  const { chatId: adminChatId } = getTelegramConfig();
  if (!adminChatId) return void (await answerCallback(cq.id, "Бот не налаштовано", true));

  const sent = await sendMessage(adminChatId, adminChangeRequestText(req, order), {
    inline_keyboard: adminChangeRequestKeyboard(req),
  });
  req.adminMessageId = sent.message_id;
  await createChangeRequest(req);

  await answerCallback(cq.id, "Запит надіслано менеджеру ✅");
  await sendMessage(
    chatId,
    `📨 Запит «${changeRequestLabel(req)}» для оренди <b>#${order.id}</b> надіслано менеджеру.\nВи отримаєте відповідь прямо сюди.`,
  );
}

/* ------------------------------ Адмінські ------------------------------ */

async function handleAdminCallback(cq: CallbackQuery, parts: string[]) {
  const [, scope, id, action] = parts;
  const msg = cq.message;
  const chatId = msg?.chat.id ?? cq.from.id;

  switch (scope) {
    case "p": {
      await answerCallback(cq.id);
      if (id === "pending") return void (await sendPendingList(chatId));
      if (id === "active") return void (await sendActiveList(chatId));
      if (id === "users") return void (await sendUsersPanel(chatId, action === "e" ? msg : undefined));
      if (id === "stats") return void (await sendStats(chatId, action === "e" ? msg : undefined));
      if (id === "prices") return void (await sendPricesPanel(chatId, action === "e" ? msg : undefined));
      return;
    }
    case "o":
      return void (await adminOrderAction(cq, id, action));
    case "t":
      return void (await adminTimeAction(cq, id, action));
    case "s":
      return void (await adminStartChoice(cq, id, action));
    case "pr": {
      // Запит нової ціни тарифу
      const tariffId = id as TariffId;
      if (!TARIFF_IDS.includes(tariffId)) return void (await answerCallback(cq.id, "Невідомий тариф"));
      const t = getTariff(tariffId, await getTariffs())!;
      await setAdminAwait(chatId, { kind: "price", orderId: "", tariffId, createdAt: new Date().toISOString() });
      await sendMessage(chatId, adminPricePrompt(t));
      return void (await answerCallback(cq.id, `Надішліть нову ціну: ${t.title}`));
    }
    case "r":
      return void (await adminRequestAction(cq, id, action));
    case "u": {
      const target = Number(id);
      if (action === "b") await banTarget({ chatId: target });
      else await unbanTarget({ chatId: target });
      await answerCallback(cq.id, action === "b" ? "Користувача заблоковано 🚫" : "Користувача розблоковано ✅");
      return void (await sendUsersPanel(chatId, msg));
    }
  }
  await answerCallback(cq.id, "Невідома дія");
}

async function adminOrderAction(cq: CallbackQuery, id: string, action: string) {
  const order = await getOrder(id);
  if (!order) return void (await answerCallback(cq.id, "Заявку не знайдено в базі", true));
  const now = new Date().toISOString();

  switch (action) {
    case "ok":
    case "st": {
      // Підтвердження (ok) або зміна часу старту активної оренди (st): спершу адмін вказує час
      if (action === "ok" && order.status !== "pending") return void (await answerCallback(cq.id, "Цю заявку вже оброблено"));
      if (action === "st" && order.status !== "active") return void (await answerCallback(cq.id, "Оренда не активна"));
      await askAdminForStart(cq, order);
      return;
    }
    case "ppno": {
      // Адмін: передоплата не надійшла
      if (order.prepayStatus !== "paid") return void (await answerCallback(cq.id, "Передоплату вже оброблено"));
      order.prepayStatus = "awaiting";
      order.prepayPaidAt = undefined;
      await saveOrder(order);
      if (order.clientChatId) {
        await trySendMessage(
          order.clientChatId,
          `⚠️ <b>Менеджер не знайшов вашу передоплату за #${order.id}.</b>\nПеревірте платіж або напишіть @${TELEGRAM_USERNAME}.\n\n${clientPrepayText(order)}`,
          { inline_keyboard: clientPrepayKeyboard(order) },
        );
      }
      if (cq.message) {
        await editMessage(
          cq.message.chat.id,
          cq.message.message_id,
          `${adminPaidNoticeText({ order, amount: order.prepayAmount ?? 0, what: `Передоплата ${PREPAY_PERCENT}%` })}\n\n↩️ <b>Позначено як «не оплачено»</b> (${fmtKyiv(Date.now())})`,
        );
      }
      await refreshOrderMessages(order);
      return void (await answerCallback(cq.id, "Клієнту надіслано нагадування про оплату"));
    }
    case "no": {
      if (order.status !== "pending") return void (await answerCallback(cq.id, "Цю заявку вже оброблено"));
      order.finishedAt = now;
      await setOrderStatus(order, "rejected");
      await notifyClient(order, clientRejectedText(order));
      await answerCallback(cq.id, "Заявку відхилено");
      break;
    }
    case "ban": {
      const { adminUsername } = getTelegramConfig();
      if (order.telegramUsername === adminUsername) return void (await answerCallback(cq.id, "Не можна заблокувати адміна", true));
      await banTarget({ username: order.telegramUsername, phone: order.phone, chatId: order.clientChatId });
      if (order.status === "pending") {
        order.finishedAt = now;
        await setOrderStatus(order, "rejected");
      }
      await answerCallback(cq.id, "Клієнта заблоковано 🚫", true);
      break;
    }
    case "done": {
      if (order.status !== "active") return void (await answerCallback(cq.id, "Оренда не активна"));
      order.finishedAt = now;
      await setOrderStatus(order, "completed");
      await notifyClient(order, clientCompletedText(order));
      await answerCallback(cq.id, "Оренду завершено 🏁");
      break;
    }
    case "rf":
      await answerCallback(cq.id, "Оновлено");
      break;
    default:
      return void (await answerCallback(cq.id, "Невідома дія"));
  }
  await refreshOrderMessages(order, cq.message);
}

const TIME_DELTAS: Record<string, number> = { p12: 12, p24: 24, p72: 72, m12: -12, m24: -24 };

async function adminTimeAction(cq: CallbackQuery, id: string, action: string) {
  const order = await getOrder(id);
  if (!order) return void (await answerCallback(cq.id, "Заявку не знайдено в базі", true));
  if (order.status !== "active") return void (await answerCallback(cq.id, "Оренда не активна", true));

  if (action === "now") await restartOrderFromNow(order);
  else if (action in TIME_DELTAS) await shiftOrderEnd(order, TIME_DELTAS[action]);
  else return void (await answerCallback(cq.id, "Невідома дія"));

  await notifyClient(order, clientTimeChangedText(order));
  await refreshOrderMessages(order, cq.message);
  await answerCallback(cq.id, `Повернення: ${fmtKyiv(order.endDate)}`);
}

async function adminRequestAction(cq: CallbackQuery, reqId: string, action: string) {
  const req = await getChangeRequest(reqId);
  if (!req) return void (await answerCallback(cq.id, "Запит не знайдено", true));
  const order = await getOrder(req.orderId);
  if (!order) return void (await answerCallback(cq.id, "Заявку не знайдено", true));
  const stamp = fmtKyiv(Date.now());

  // Адмін: «Оплата не надійшла» — скасовуємо вже застосоване продовження
  if (action === "rev") {
    if (req.status !== "approved" || req.kind !== "extend") return void (await answerCallback(cq.id, "Цей запит уже оброблено"));
    await shiftOrderEnd(order, -req.hours);
    order.price = Math.max(0, order.price - req.price);
    await saveOrder(order);
    req.status = "reverted";
    await saveChangeRequest(req);
    await notifyClient(
      order,
      [
        `⚠️ <b>Менеджер не отримав оплату за продовження оренди #${order.id}</b> (${req.price} грн), тому продовження скасовано.`,
        `🏁 Час повернення: <b>${fmtKyiv(order.endDate)}</b>`,
        "",
        `Якщо ви вже оплатили — напишіть @${TELEGRAM_USERNAME}.`,
      ].join("\n"),
    );
    if (cq.message) {
      await editMessage(
        cq.message.chat.id,
        cq.message.message_id,
        `${adminPaidNoticeText({ order, amount: req.price, what: changeRequestLabel(req) })}\n\n↩️ <b>Продовження скасовано</b> (${stamp})`,
      );
    }
    await refreshOrderMessages(order);
    return void (await answerCallback(cq.id, "Продовження скасовано"));
  }

  if (req.status !== "pending") return void (await answerCallback(cq.id, "Цей запит уже оброблено"));

  if (action === "no") {
    req.status = "rejected";
    await saveChangeRequest(req);
    await notifyClient(
      order,
      `❌ Запит на зміну часу оренди <b>#${order.id}</b> відхилено.\nУточніть деталі у менеджера @${TELEGRAM_USERNAME}.`,
    );
    if (cq.message) {
      await editMessage(cq.message.chat.id, cq.message.message_id, adminChangeRequestText(req, order, `🔴 <b>Відхилено</b> (${stamp})`));
    }
    return void (await answerCallback(cq.id, "Запит відхилено"));
  }

  if (order.status !== "active") return void (await answerCallback(cq.id, "Оренда вже не активна", true));

  // Продовження: менеджер погоджує → клієнт отримує реквізити, час додається після «Я оплатив»
  if (action === "ok" && req.kind === "extend") {
    const sent = await trySendMessage(req.chatId, clientExtendPaymentText(req, order), {
      inline_keyboard: clientExtendPaymentKeyboard(req),
    });
    if (!sent) return void (await answerCallback(cq.id, "Не вдалося написати клієнту (можливо, він заблокував бота)", true));
    req.status = "awaiting_payment";
    req.clientMessageId = sent.message_id;
    await saveChangeRequest(req);
    if (cq.message) {
      await editMessage(
        cq.message.chat.id,
        cq.message.message_id,
        adminChangeRequestText(req, order, `🟡 <b>Погоджено</b> (${stamp}). Реквізити надіслано клієнту, очікуємо оплату ${req.price} грн.`),
      );
    }
    return void (await answerCallback(cq.id, "Реквізити для оплати надіслано клієнту 💳"));
  }

  let resolution: string;
  let applied: string;
  if ((action === "m12" || action === "m24") && req.kind === "shorten") {
    await shiftOrderEnd(order, action === "m12" ? -12 : -24);
    applied = action === "m12" ? "−12 год" : "−1 доба";
    resolution = `🟢 <b>Підтверджено</b> (${stamp}): ${applied}`;
  } else if (action === "end" && req.kind === "shorten") {
    order.endDate = new Date(Math.max(Date.now(), Date.parse(order.startDate))).toISOString();
    await saveOrder(order);
    applied = "дострокове повернення зараз";
    resolution = `🟢 <b>Підтверджено</b> (${stamp}): ${applied}`;
  } else {
    return void (await answerCallback(cq.id, "Невідома дія"));
  }

  req.status = "approved";
  await saveChangeRequest(req);

  await notifyClient(
    order,
    [
      `✅ <b>Ваш запит підтверджено!</b>`,
      `${changeRequestLabel(req)} → ${applied}`,
      `Оренда #${order.id}`,
      `🏁 Новий час повернення: <b>${fmtKyiv(order.endDate)}</b>`,
      "",
      remainingLine(order),
    ].join("\n"),
  );
  if (cq.message) {
    await editMessage(cq.message.chat.id, cq.message.message_id, adminChangeRequestText(req, order, resolution));
  }
  await refreshOrderMessages(order);
  await answerCallback(cq.id, "Час оренди оновлено ✅");
}

/* ======================== Час старту (вказує адмін) ======================== */

async function askAdminForStart(cq: CallbackQuery, order: Order) {
  const chatId = cq.message?.chat.id ?? cq.from.id;
  const prompt = await sendMessage(chatId, adminStartPrompt(order), { inline_keyboard: adminStartKeyboard(order) });
  await setAdminAwait(chatId, {
    kind: "start",
    orderId: order.id,
    createdAt: new Date().toISOString(),
    promptMessageId: prompt.message_id,
    cardChatId: cq.message?.chat.id,
    cardMessageId: cq.message?.message_id,
  });
  await answerCallback(cq.id, "Вкажіть час старту оренди 🕒");
}

/** Розбір часу, який ввів адмін: «28.11 14:00», «28.11.2026 14:00», «14:00», «завтра 14:00», «зараз» */
function parseAdminStart(input: string): Date | null {
  const t = input.trim().toLowerCase().replace(/\s+/g, " ");
  if (t === "зараз" || t === "now") return new Date();

  const today = kyivToday();
  const [ty, tm, td] = today.split("-").map(Number);
  const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const hm = (h: string, m: string) => `${h.padStart(2, "0")}:${m}`;

  let m = /^(сьогодні|завтра|післязавтра)?\s*(\d{1,2})[:.](\d{2})$/.exec(t);
  if (m) {
    const shift = m[1] === "завтра" ? 1 : m[1] === "післязавтра" ? 2 : 0;
    const d = new Date(Date.UTC(ty, tm - 1, td + shift));
    return kyivLocalToDate(iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), hm(m[2], m[3]));
  }

  m = /^(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?[ ,]+(\d{1,2})[:.](\d{2})$/.exec(t);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : ty;
    let date = kyivLocalToDate(iso(year, month, day), hm(m[4], m[5]));
    // Без року і дата вже минула більш ніж на 2 дні → наступний рік
    if (!m[3] && date && date.getTime() < Date.now() - 2 * 24 * HOUR) {
      year += 1;
      date = kyivLocalToDate(iso(year, month, day), hm(m[4], m[5]));
    }
    return date;
  }
  return null;
}

/** Застосовує час старту: підтверджує заявку (pending → active) або змінює старт активної оренди */
async function applyStart(order: Order, start: Date, adminChatId: number, pending: AdminAwait | null) {
  const wasActive = order.status === "active";
  await setOrderStart(order, start);

  if (!wasActive) {
    order.confirmedAt = new Date().toISOString();
    await setOrderStatus(order, "active");
    await notifyClient(order, `${clientConfirmedText(order)}\n\n${remainingLine(order)}`, true);
    if (prepayPending(order) && order.clientChatId) {
      await trySendMessage(order.clientChatId, clientPrepayText(order), { inline_keyboard: clientPrepayKeyboard(order) });
    }
  } else {
    await notifyClient(
      order,
      [
        `🕒 <b>Менеджер встановив час старту оренди #${order.id}</b>`,
        `▶️ Старт: <b>${fmtKyiv(order.startDate)}</b>`,
        `🏁 Повернення: <b>${fmtKyiv(order.endDate)}</b>`,
        "",
        remainingLine(order),
      ].join("\n"),
    );
  }

  await clearAdminAwait(adminChatId);
  const doneText = `✅ <b>${wasActive ? "Час старту змінено" : "Заявку підтверджено"}</b> #${order.id}\n▶️ Старт: ${fmtKyiv(order.startDate)}\n🏁 Повернення: ${fmtKyiv(order.endDate)}`;
  if (pending?.promptMessageId) await editMessage(adminChatId, pending.promptMessageId, doneText);

  // Оновлюємо картку, з якої натиснули, та оригінальне сповіщення
  const card: TgMessage | undefined =
    pending?.cardChatId && pending.cardMessageId
      ? { message_id: pending.cardMessageId, chat: { id: pending.cardChatId, type: "private" }, date: 0 }
      : undefined;
  await refreshOrderMessages(order, card);
  return doneText;
}

async function adminStartChoice(cq: CallbackQuery, orderId: string, action: string) {
  const chatId = cq.message?.chat.id ?? cq.from.id;
  const pending = await getAdminAwait(chatId);
  const order = await getOrder(orderId);
  if (!order) return void (await answerCallback(cq.id, "Заявку не знайдено", true));

  if (action === "x") {
    await clearAdminAwait(chatId);
    if (cq.message) await editMessage(chatId, cq.message.message_id, `✖️ Вибір часу для #${order.id} скасовано. Заявка без змін.`);
    return void (await answerCallback(cq.id, "Скасовано"));
  }
  if (order.status !== "pending" && order.status !== "active") {
    return void (await answerCallback(cq.id, "Цю заявку вже оброблено", true));
  }

  const start = action === "now" ? new Date() : new Date(order.requestedStart ?? order.startDate);
  const ctx: AdminAwait = pending?.orderId === order.id ? { ...pending, promptMessageId: cq.message?.message_id } : {
    kind: "start",
    orderId: order.id,
    createdAt: new Date().toISOString(),
    promptMessageId: cq.message?.message_id,
  };
  await applyStart(order, start, chatId, ctx);
  await answerCallback(cq.id, `Старт: ${fmtKyiv(order.startDate)}`);
}

async function adminStartInput(chatId: number, orderId: string, text: string) {
  const order = await getOrder(orderId);
  if (!order || (order.status !== "pending" && order.status !== "active")) {
    await clearAdminAwait(chatId);
    return void (await sendMessage(chatId, "Ця заявка вже недоступна для зміни часу.", ADMIN_KEYBOARD));
  }
  const start = parseAdminStart(text);
  if (!start) {
    await sendMessage(
      chatId,
      "🤔 Не вдалося розпізнати час. Приклади: <code>28.11 14:00</code>, <code>14:00</code>, <code>завтра 10:30</code>, <code>зараз</code>.\nЩоб скасувати — /cancel",
    );
    return;
  }
  const pending = await getAdminAwait(chatId);
  const done = await applyStart(order, start, chatId, pending);
  await sendMessage(chatId, done, ADMIN_KEYBOARD);
}

/* ============================ Передоплата (клієнт) ============================ */

async function clientPrepayAction(cq: CallbackQuery, action: string, orderId: string) {
  const chatId = cq.message?.chat.id ?? cq.from.id;
  const order = await getOrder(orderId);
  if (!order || order.clientChatId !== chatId) return void (await answerCallback(cq.id, "Заявку не знайдено", true));
  const msg = cq.message;
  const { chatId: adminChatId } = getTelegramConfig();

  if (!prepayPending(order)) {
    if (msg) await editMessage(msg.chat.id, msg.message_id, clientStatusText(order));
    return void (await answerCallback(cq.id, "Цю дію вже виконано"));
  }

  if (action === "pc") {
    if (msg) {
      await editMessage(msg.chat.id, msg.message_id, `❓ <b>Точно скасувати бронювання #${order.id}?</b>\n⏳ ${escapeHtml(order.tariffLabel)} · старт ${fmtKyiv(order.startDate)}`, [
        [{ text: "Так, скасувати", callback_data: `c:pcy:${order.id}` }],
        [{ text: "Ні, залишити", callback_data: `c:pcn:${order.id}` }],
      ]);
    }
    return void (await answerCallback(cq.id));
  }
  if (action === "pcn") {
    const { text, keyboard } = clientStatusMessage(order);
    if (msg) await editMessage(msg.chat.id, msg.message_id, text, keyboard);
    return void (await answerCallback(cq.id, "Бронювання залишається"));
  }

  if (action === "pcy") {
    order.prepayStatus = "cancelled";
    order.finishedAt = new Date().toISOString();
    await setOrderStatus(order, "cancelled");
    if (msg) await editMessage(msg.chat.id, msg.message_id, `⚪ Бронювання <b>#${order.id}</b> скасовано. Будемо раді бачити вас знову 🎮`);
    if (adminChatId) {
      await trySendMessage(
        adminChatId,
        `⚪ <b>Клієнт скасував бронювання</b> #${order.id}\n👤 ${escapeHtml(order.clientName)} · ${escapeHtml(order.phoneRaw || order.phone)}`,
      );
    }
    await refreshOrderMessages(order);
    return void (await answerCallback(cq.id, "Бронювання скасовано"));
  }

  // pp — клієнт підтвердив передоплату
  order.prepayStatus = "paid";
  order.prepayPaidAt = new Date().toISOString();
  await saveOrder(order);
  if (msg) {
    await editMessage(
      msg.chat.id,
      msg.message_id,
      `${clientStatusText(order)}\n\n✅ <b>Дякуємо! Передоплату ${order.prepayAmount} грн підтверджено.</b>\nМенеджер перевірить надходження.`,
    );
  }
  if (adminChatId) {
    await trySendMessage(
      adminChatId,
      adminPaidNoticeText({ order, amount: order.prepayAmount ?? 0, what: `Передоплата ${PREPAY_PERCENT}% за бронювання` }),
      { inline_keyboard: [[{ text: "↩️ Оплата не надійшла", callback_data: `a:o:${order.id}:ppno` }]] },
    );
  }
  await refreshOrderMessages(order);
  await answerCallback(cq.id, "Дякуємо! Оплату підтверджено ✅");
}

/* ======================== Оплата продовження (клієнт) ======================== */

async function clientExtendPaymentAction(cq: CallbackQuery, action: string, reqId: string) {
  const chatId = cq.message?.chat.id ?? cq.from.id;
  const req = await getChangeRequest(reqId);
  if (!req || req.chatId !== chatId) return void (await answerCallback(cq.id, "Запит не знайдено", true));
  if (req.status !== "awaiting_payment") return void (await answerCallback(cq.id, "Цей запит уже оброблено"));
  const order = await getOrder(req.orderId);
  if (!order) return void (await answerCallback(cq.id, "Заявку не знайдено", true));
  const msg = cq.message;
  const stamp = fmtKyiv(Date.now());
  const { chatId: adminChatId } = getTelegramConfig();

  if (action === "rc") {
    req.status = "cancelled";
    await saveChangeRequest(req);
    if (msg) await editMessage(msg.chat.id, msg.message_id, `❌ Продовження оренди <b>#${order.id}</b> скасовано. Час повернення без змін: ${fmtKyiv(order.endDate)}`);
    if (adminChatId && req.adminMessageId) {
      await editMessage(adminChatId, req.adminMessageId, adminChangeRequestText(req, order, `⚪ <b>Клієнт скасував продовження</b> (${stamp})`));
    }
    if (adminChatId) await trySendMessage(adminChatId, `⚪ Клієнт скасував продовження оренди #${order.id} (${changeRequestLabel(req)}).`);
    return void (await answerCallback(cq.id, "Продовження скасовано"));
  }

  // rp — клієнт підтвердив оплату: застосовуємо продовження
  if (order.status !== "active") return void (await answerCallback(cq.id, "Оренда вже не активна", true));
  await shiftOrderEnd(order, req.hours);
  order.price += req.price;
  await saveOrder(order);
  req.status = "approved";
  req.paidAt = new Date().toISOString();
  await saveChangeRequest(req);

  if (msg) {
    await editMessage(
      msg.chat.id,
      msg.message_id,
      [
        `✅ <b>Дякуємо! Продовження оренди #${order.id} оплачено.</b>`,
        `${changeRequestLabel(req)}`,
        `🏁 Новий час повернення: <b>${fmtKyiv(order.endDate)}</b>`,
        "",
        remainingLine(order),
      ].join("\n"),
    );
  }
  if (adminChatId) {
    if (req.adminMessageId) {
      await editMessage(
        adminChatId,
        req.adminMessageId,
        adminChangeRequestText(req, order, `🟢 <b>Клієнт підтвердив оплату</b> (${stamp}): ${fmtHoursDelta(req.hours)}, +${req.price} грн`),
      );
    }
    await trySendMessage(adminChatId, adminPaidNoticeText({ order, amount: req.price, what: changeRequestLabel(req) }), {
      inline_keyboard: [[{ text: "↩️ Оплата не надійшла — скасувати продовження", callback_data: `a:r:${req.id}:rev` }]],
    });
  }
  await refreshOrderMessages(order);
  await answerCallback(cq.id, "Дякуємо! Час оренди оновлено ✅");
}

/* ================================ Ціни ================================ */

async function sendPricesPanel(chatId: number, edit?: TgMessage, note?: string) {
  const tariffs = await getTariffs();
  const text = adminPricesText(tariffs, note);
  const kb = adminPricesKeyboard(tariffs);
  if (edit) await editMessage(edit.chat.id, edit.message_id, text, kb);
  else await sendMessage(chatId, text, { inline_keyboard: kb });
}

async function adminPriceInput(chatId: number, tariffId: TariffId, text: string) {
  const value = Number(text.replace(/грн|uah|₴/gi, "").replace(/[\s ]/g, "").replace(",", "."));
  if (!Number.isFinite(value) || value < PRICE_MIN || value > PRICE_MAX) {
    await sendMessage(chatId, `🤔 Надішліть ціну числом від ${PRICE_MIN} до ${PRICE_MAX} грн, наприклад <code>900</code>.\nСкасувати — /cancel`);
    return;
  }
  await setPrice(tariffId, value);
  await clearAdminAwait(chatId);
  // Оновлюємо сайт одразу, не чекаючи 5 хвилин
  try {
    revalidatePath("/");
  } catch (err) {
    console.error("[prices] revalidatePath:", err);
  }
  const t = getTariff(tariffId, await getTariffs())!;
  await sendMessage(chatId, `✅ Ціну оновлено: <b>${t.title} — ${t.price} грн</b>`, ADMIN_KEYBOARD);
  await sendPricesPanel(chatId);
}

/* =============================== Адмін-панель =============================== */

async function sendAdminPanel(chatId: number) {
  const [pending, active] = await Promise.all([countByStatus("pending"), countByStatus("active")]);
  await sendMessage(
    chatId,
    [`🛠 <b>Адмін-панель PS5 Rent</b>`, "", `⏳ Очікують: <b>${pending}</b>`, `🎮 Активні оренди: <b>${active}</b>`].join("\n"),
    { inline_keyboard: ADMIN_PANEL_KEYBOARD },
  );
}

async function sendPendingList(chatId: number) {
  const list = await listOrdersByStatus("pending");
  if (!list.length) return void (await sendMessage(chatId, "✨ Нових заявок немає."));
  await sendMessage(chatId, `⏳ <b>Очікують підтвердження: ${list.length}</b>${list.length > 10 ? "\nПоказано 10 найстаріших." : ""}`);
  for (const o of list.slice(0, 10)) {
    await sendMessage(chatId, adminOrderCard(o), { inline_keyboard: adminOrderKeyboard(o) });
  }
}

async function sendActiveList(chatId: number) {
  const list = (await listOrdersByStatus("active")).sort((a, b) => Date.parse(a.endDate) - Date.parse(b.endDate));
  if (!list.length) return void (await sendMessage(chatId, "🎮 Активних оренд зараз немає."));
  await sendMessage(chatId, `🎮 <b>Активні оренди: ${list.length}</b>\nВідсортовано за часом повернення.`);
  for (const o of list.slice(0, 15)) {
    await sendMessage(chatId, adminOrderCard(o), { inline_keyboard: adminOrderKeyboard(o) });
  }
}

async function sendUsersPanel(chatId: number, edit?: TgMessage) {
  const { adminUsername, chatId: adminChatId } = getTelegramConfig();
  const [users, total, bl] = await Promise.all([listRecentUsers(15), countUsers(), getBlacklist()]);
  const clients = users.filter((u) => u.username !== adminUsername && String(u.chatId) !== adminChatId);

  const lines = [`🚫 <b>Користувачі та блокування</b>`, "", `Користувачів бота: <b>${total}</b>`, ""];
  if (clients.length) {
    lines.push("<b>Останні активні:</b>");
    clients.forEach((u, i) => lines.push(`${i + 1}. ${u.isBlocked ? "🚫" : "🟢"} ${userLabel(u)}`));
  } else {
    lines.push("<i>Поки що ніхто з клієнтів не запускав бота.</i>");
  }
  lines.push(
    "",
    "<b>Чорний список:</b>",
    `Нікнейми: ${bl.usernames.length ? bl.usernames.map((u) => "@" + escapeHtml(u)).join(", ") : "—"}`,
    `Телефони: ${bl.phones.length ? bl.phones.map(escapeHtml).join(", ") : "—"}`,
    "",
    "<b>Швидкі команди:</b>",
    "<code>/ban @username</code> або <code>/ban +380XXXXXXXXX</code>",
    "<code>/unban @username</code> або <code>/unban +380XXXXXXXXX</code>",
  );

  const kb: InlineKeyboard = clients.map((u) => {
    const label = u.username ? `@${u.username}` : u.name || u.firstName || String(u.chatId);
    return [
      u.isBlocked
        ? { text: `✅ Розблокувати ${label}`, callback_data: `a:u:${u.chatId}:u` }
        : { text: `🚫 Заблокувати ${label}`, callback_data: `a:u:${u.chatId}:b` },
    ];
  });
  kb.push([{ text: "🔄 Оновити список", callback_data: "a:p:users:e" }]);

  const text = lines.join("\n");
  if (edit) await editMessage(edit.chat.id, edit.message_id, text, kb);
  else await sendMessage(chatId, text, { inline_keyboard: kb });
}

async function sendStats(chatId: number, edit?: TgMessage) {
  const [pending, active, completed, rejected, users, bl, recent, activeOrders] = await Promise.all([
    countByStatus("pending"),
    countByStatus("active"),
    countByStatus("completed"),
    countByStatus("rejected"),
    countUsers(),
    getBlacklist(),
    listRecentOrders(10),
    listOrdersByStatus("active"),
  ]);
  const [completedOrders, pendingOrders, cancelled] = await Promise.all([
    listOrdersByStatus("completed"),
    listOrdersByStatus("pending"),
    countByStatus("cancelled"),
  ]);
  const prepayAwaiting = [...pendingOrders, ...activeOrders].filter((o) => prepayPending(o)).length;
  const prepayPaid = [...pendingOrders, ...activeOrders, ...completedOrders]
    .filter((o) => o.prepayStatus === "paid")
    .reduce((sum, o) => sum + (o.prepayAmount ?? 0), 0);
  const revenue = [...activeOrders, ...completedOrders].reduce((sum, o) => sum + (o.price || 0), 0);
  const blocked = new Set([...bl.usernames, ...bl.phones, ...bl.chatIds]).size;

  const lines = [
    "📊 <b>Статистика</b>",
    "",
    `🎮 Активні оренди: <b>${active}</b>`,
    `⏳ Очікують підтвердження: <b>${pending}</b>`,
    `🏁 Завершені: <b>${completed}</b>`,
    `🔴 Відхилені: <b>${rejected}</b>`,
    `⚪ Скасовані клієнтами: <b>${cancelled}</b>`,
    `💳 Очікують передоплати: <b>${prepayAwaiting}</b> · отримано передоплат: <b>${prepayPaid} грн</b>`,
    `🚫 Записів у чорному списку: <b>${blocked}</b>`,
    `👥 Користувачів бота: <b>${users}</b>`,
    `💰 Сума оренд (активні + завершені): <b>${revenue.toLocaleString("uk-UA").replace(/ /g, " ")} грн</b>`,
    "",
    "<b>Останні заявки:</b>",
    ...(recent.length
      ? recent.map(
          (o) =>
            `${STATUS_EMOJI[o.status]} #${o.id} · ${escapeHtml(o.clientName)} · ${escapeHtml(o.tariffLabel)} · ${fmtKyiv(o.createdAt)}`,
        )
      : ["—"]),
  ];
  const kb: InlineKeyboard = [
    [
      { text: "⏳ Нові заявки", callback_data: "a:p:pending" },
      { text: "🎮 Активні", callback_data: "a:p:active" },
    ],
    [{ text: "🔄 Оновити", callback_data: "a:p:stats:e" }],
  ];
  if (edit) await editMessage(edit.chat.id, edit.message_id, lines.join("\n"), kb);
  else await sendMessage(chatId, lines.join("\n"), { inline_keyboard: kb });
}

/** /ban @username | /ban +380XXXXXXXXX | /unban … */
async function banCommand(chatId: number, ban: boolean, arg: string) {
  const usage = `Використання: <code>/${ban ? "ban" : "unban"} @username</code> або <code>/${ban ? "ban" : "unban"} +380XXXXXXXXX</code>`;
  if (!arg) return void (await sendMessage(chatId, usage));

  const { adminUsername } = getTelegramConfig();
  const digits = arg.replace(/\D/g, "");
  const looksLikePhone = /^[+\d\s()\-]+$/.test(arg) && digits.length >= 9;

  if (looksLikePhone) {
    const phone = normalizePhone(arg);
    if (ban) await banTarget({ phone });
    else await unbanTarget({ phone });
    await sendMessage(chatId, ban ? `🚫 Номер <b>${phone}</b> додано до чорного списку.` : `✅ Номер <b>${phone}</b> розблоковано.`);
    return;
  }

  const username = normalizeUsername(arg);
  if (!/^[a-z0-9_]{4,32}$/.test(username)) return void (await sendMessage(chatId, `Не вдалося розпізнати нікнейм.\n${usage}`));
  if (ban && username === adminUsername) return void (await sendMessage(chatId, "Не можна заблокувати адміна 🙂"));

  const res = ban ? await banTarget({ username }) : await unbanTarget({ username });
  const u = res.chatId ? await getUser(res.chatId) : null;
  await sendMessage(
    chatId,
    (ban ? `🚫 <b>@${escapeHtml(username)}</b> додано до чорного списку.` : `✅ <b>@${escapeHtml(username)}</b> розблоковано.`) +
      (u ? `\nАкаунт у боті: ${userLabel(u)}` : "\nКористувач ще не запускав бота — блокування спрацює за нікнеймом."),
  );
}

/* ============== Сумісність із повідомленнями першої версії бота ============== */

async function legacyDecision(cq: CallbackQuery, data: "confirm" | "reject") {
  const msg = cq.message;
  const text = msg?.text ?? "";
  const id = /#(PS5-[A-Z0-9]+)/.exec(text)?.[1];

  // Якщо заявка є в базі — працюємо через нову логіку
  if (id && (await getOrder(id))) {
    await adminOrderAction(cq, id, data === "confirm" ? "ok" : "no");
    return;
  }

  // Інакше — лише змінюємо рядок статусу в самому повідомленні
  if (!msg || !text) return void (await answerCallback(cq.id, "Невідома дія"));
  const markerIndex = text.lastIndexOf(STATUS_MARKER);
  if (markerIndex === -1) return void (await answerCallback(cq.id, "Не знайдено рядок статусу"));
  const lineStart = text.lastIndexOf("\n", markerIndex) + 1;
  if (!text.slice(lineStart).includes("Очікує")) return void (await answerCallback(cq.id, "Цю заявку вже оброблено"));

  const status = data === "confirm" ? "🟢 Статус: ПІДТВЕРДЖЕНО" : "🔴 Статус: ВІДХИЛЕНО";
  const newText = `${escapeHtml(text.slice(0, lineStart))}<b>${status} (${fmtKyiv(Date.now())})</b>`;
  const urlRows = (msg.reply_markup?.inline_keyboard ?? [])
    .map((row) => row.filter((b) => b.url))
    .filter((row) => row.length);
  await editMessage(msg.chat.id, msg.message_id, newText, urlRows);
  await answerCallback(cq.id, data === "confirm" ? "Заявку підтверджено!" : "Заявку відхилено");
}
