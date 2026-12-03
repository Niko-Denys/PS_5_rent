import { getStore } from "./store";
import { HOUR } from "./time";
import type { DeliveryId, DepositId, TariffId } from "./data";

/* ================================ Типи ================================ */

export type OrderStatus = "pending" | "active" | "rejected" | "completed" | "cancelled";
export type PrepayStatus = "none" | "awaiting" | "paid" | "cancelled";

export interface Order {
  id: string;
  clientName: string;
  phone: string; // нормалізований: +380XXXXXXXXX
  phoneRaw: string; // як ввів клієнт
  telegramUsername: string | null; // без @, нижній регістр
  clientChatId: number | null;
  tariff: TariffId;
  tariffLabel: string;
  tariffHours: number;
  deposit: DepositId;
  depositLabel: string;
  delivery: DeliveryId;
  deliveryLabel: string;
  comment: string;
  status: OrderStatus;
  startDate: string; // ISO
  endDate: string; // ISO
  createdAt: string; // ISO
  confirmedAt?: string;
  finishedAt?: string;
  price: number; // оренда + підтверджені продовження, грн
  extraHours: number; // сумарні зміни часу (±)
  adminMessageId?: number;
  /** Дата/час старту, які клієнт вказав у формі (ISO) */
  requestedStart?: string;
  /** true — час старту встановив менеджер */
  startSetByAdmin?: boolean;
  /** Передоплата (для бронювань більш ніж за 10 днів); 0 — не потрібна */
  prepayAmount?: number;
  prepayStatus?: PrepayStatus;
  prepayPaidAt?: string;
}

export interface BotUser {
  chatId: number;
  username: string | null; // нижній регістр, без @
  firstName: string;
  name?: string; // ім'я з форми сайту
  phone?: string;
  isBlocked: boolean;
  createdAt: string;
  lastSeenAt: string;
}

export interface ChangeRequest {
  id: string;
  orderId: string;
  chatId: number;
  kind: "extend" | "shorten";
  hours: number; // для extend: 24 / 72
  price: number;
  /**
   * pending — чекає рішення менеджера;
   * awaiting_payment — менеджер погодив продовження, клієнт має оплатити;
   * approved — застосовано; rejected — відхилено менеджером;
   * cancelled — скасовано клієнтом; reverted — скасовано менеджером після «оплати» (гроші не надійшли)
   */
  status: "pending" | "awaiting_payment" | "approved" | "rejected" | "cancelled" | "reverted";
  createdAt: string;
  adminMessageId?: number;
  clientMessageId?: number;
  paidAt?: string;
}

/* ================================ Ключі ================================ */

const K = {
  order: (id: string) => `order:${id}`,
  ordersAll: "orders:all",
  ordersByStatus: (s: OrderStatus) => `orders:status:${s}`,
  ordersByChat: (chatId: number | string) => `orders:chat:${chatId}`,
  ordersByUsername: (u: string) => `orders:uname:${u}`,
  user: (chatId: number | string) => `user:${chatId}`,
  usersAll: "users:all",
  usernameToChat: (u: string) => `uname:${u}`,
  blUsernames: "blacklist:usernames",
  blChats: "blacklist:chats",
  blPhones: "blacklist:phones",
  request: (id: string) => `req:${id}`,
  rateLimit: (ip: string) => `rl:order:${ip}`,
  adminAwait: (chatId: number | string) => `admin:await:${chatId}`,
};

/* ============================= Нормалізація ============================= */

/** «@Taras_UA», «https://t.me/taras_ua», « taras_ua » → «taras_ua» */
export function normalizeUsername(raw: string | null | undefined): string {
  return (raw ?? "")
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, "")
    .replace(/^@+/, "")
    .replace(/[/?#].*$/, "")
    .trim()
    .toLowerCase();
}

export const isValidUsername = (u: string) => /^[a-z0-9_]{5,32}$/.test(u);

/** «067 123 45 67», «+380 (67) 123-45-67» → «+380671234567» */
export function normalizePhone(raw: string | null | undefined): string {
  let d = (raw ?? "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("0")) d = `38${d}`;
  if (d.length === 9) d = `380${d}`;
  return d ? `+${d}` : "";
}

export function shortId(len = 6): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < len; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

/* ================================ Заявки ================================ */

export async function getOrder(id: string): Promise<Order | null> {
  return getStore().getJSON<Order>(K.order(id));
}

export async function saveOrder(order: Order): Promise<void> {
  await getStore().setJSON(K.order(order.id), order);
}

export async function createOrder(order: Order): Promise<void> {
  const s = getStore();
  const score = Date.parse(order.createdAt);
  await saveOrder(order);
  await s.zadd(K.ordersAll, score, order.id);
  await s.sadd(K.ordersByStatus(order.status), order.id);
  if (order.telegramUsername) await s.zadd(K.ordersByUsername(order.telegramUsername), score, order.id);
  if (order.clientChatId) await s.zadd(K.ordersByChat(order.clientChatId), score, order.id);
}

export async function setOrderStatus(order: Order, status: OrderStatus): Promise<Order> {
  const s = getStore();
  if (order.status !== status) {
    await s.srem(K.ordersByStatus(order.status), order.id);
    await s.sadd(K.ordersByStatus(status), order.id);
  }
  order.status = status;
  await saveOrder(order);
  return order;
}

/** Прив'язує заявку до chat_id клієнта (після /start або якщо chat_id уже відомий). */
export async function linkOrderToChat(order: Order, chatId: number): Promise<Order> {
  order.clientChatId = chatId;
  await saveOrder(order);
  await getStore().zadd(K.ordersByChat(chatId), Date.parse(order.createdAt), order.id);
  return order;
}

async function loadOrders(ids: string[]): Promise<Order[]> {
  const list = await Promise.all(ids.map((id) => getOrder(id)));
  return list.filter((o): o is Order => Boolean(o));
}

export async function listOrdersByStatus(status: OrderStatus): Promise<Order[]> {
  const ids = await getStore().smembers(K.ordersByStatus(status));
  const orders = await loadOrders(ids);
  return orders.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export async function listRecentOrders(limit = 10): Promise<Order[]> {
  return loadOrders(await getStore().zrevrange(K.ordersAll, 0, limit - 1));
}

export async function listOrdersForChat(chatId: number, limit = 10): Promise<Order[]> {
  return loadOrders(await getStore().zrevrange(K.ordersByChat(chatId), 0, limit - 1));
}

export async function listOrdersForUsername(username: string, limit = 20): Promise<Order[]> {
  return loadOrders(await getStore().zrevrange(K.ordersByUsername(username), 0, limit - 1));
}

export async function countByStatus(status: OrderStatus): Promise<number> {
  return getStore().scard(K.ordersByStatus(status));
}

/** Змінює час завершення на deltaHours (не раніше старту). */
export async function shiftOrderEnd(order: Order, deltaHours: number): Promise<Order> {
  const start = Date.parse(order.startDate);
  const end = Math.max(start, Date.parse(order.endDate) + deltaHours * HOUR);
  order.endDate = new Date(end).toISOString();
  order.extraHours += deltaHours;
  await saveOrder(order);
  return order;
}

/**
 * Встановлює час старту (менеджером). Для заявки, що очікує, повернення = старт + тариф (+ зміни);
 * для активної оренди тривалість зберігається.
 */
export async function setOrderStart(order: Order, start: Date): Promise<Order> {
  const duration =
    order.status === "active"
      ? Date.parse(order.endDate) - Date.parse(order.startDate)
      : (order.tariffHours + order.extraHours) * HOUR;
  order.startDate = start.toISOString();
  order.endDate = new Date(start.getTime() + Math.max(duration, 0)).toISOString();
  order.startSetByAdmin = true;
  await saveOrder(order);
  return order;
}

/** Перезапускає відлік з поточного моменту, зберігаючи загальну тривалість. */
export async function restartOrderFromNow(order: Order): Promise<Order> {
  const duration = Date.parse(order.endDate) - Date.parse(order.startDate);
  const now = Date.now();
  order.startDate = new Date(now).toISOString();
  order.endDate = new Date(now + Math.max(duration, 0)).toISOString();
  await saveOrder(order);
  return order;
}

/* ============================= Користувачі ============================= */

export async function getUser(chatId: number): Promise<BotUser | null> {
  return getStore().getJSON<BotUser>(K.user(chatId));
}

export async function saveUser(user: BotUser): Promise<void> {
  await getStore().setJSON(K.user(user.chatId), user);
}

export async function getChatIdByUsername(username: string): Promise<number | null> {
  if (!username) return null;
  const v = await getStore().getJSON<number | string>(K.usernameToChat(username));
  return v === null ? null : Number(v);
}

/**
 * Зберігає/оновлює користувача при будь-якому повідомленні боту.
 * Повертає користувача та список заявок, які щойно прив'язались за його username.
 */
export async function upsertUserFromTelegram(from: {
  id: number;
  username?: string;
  first_name?: string;
}): Promise<{ user: BotUser; newlyLinked: Order[] }> {
  const s = getStore();
  const now = new Date().toISOString();
  const username = normalizeUsername(from.username) || null;
  const existing = await getUser(from.id);

  // Якщо username змінився — прибираємо старий мапінг
  if (existing?.username && existing.username !== username) {
    const mapped = await getChatIdByUsername(existing.username);
    if (mapped === from.id) await s.del(K.usernameToChat(existing.username));
  }

  const blocked = await isChatBlocked(from.id, username);
  const user: BotUser = {
    chatId: from.id,
    username,
    firstName: from.first_name ?? existing?.firstName ?? "",
    name: existing?.name,
    phone: existing?.phone,
    isBlocked: blocked,
    createdAt: existing?.createdAt ?? now,
    lastSeenAt: now,
  };
  await saveUser(user);
  await s.zadd(K.usersAll, Date.now(), String(from.id));
  if (username) await s.setJSON(K.usernameToChat(username), from.id);

  // Прив'язуємо заявки, залишені на сайті з цим username до запуску бота
  const newlyLinked: Order[] = [];
  if (username) {
    for (const o of await listOrdersForUsername(username)) {
      if (!o.clientChatId) {
        await linkOrderToChat(o, from.id);
        newlyLinked.push(o);
      }
    }
  }
  return { user, newlyLinked };
}

export async function updateUserProfile(chatId: number, patch: Partial<Pick<BotUser, "name" | "phone">>) {
  const user = await getUser(chatId);
  if (!user) return;
  if (patch.name) user.name = patch.name;
  if (patch.phone) user.phone = patch.phone;
  await saveUser(user);
}

export async function listRecentUsers(limit = 20): Promise<BotUser[]> {
  const ids = await getStore().zrevrange(K.usersAll, 0, limit - 1);
  const users = await Promise.all(ids.map((id) => getUser(Number(id))));
  return users.filter((u): u is BotUser => Boolean(u));
}

export async function countUsers(): Promise<number> {
  return getStore().zcard(K.usersAll);
}

/* ============================ Чорний список ============================ */

export interface Blacklist {
  usernames: string[];
  chatIds: string[];
  phones: string[];
}

export async function getBlacklist(): Promise<Blacklist> {
  const s = getStore();
  const [usernames, chatIds, phones] = await Promise.all([
    s.smembers(K.blUsernames),
    s.smembers(K.blChats),
    s.smembers(K.blPhones),
  ]);
  return { usernames, chatIds, phones };
}

export async function isChatBlocked(chatId: number, username?: string | null): Promise<boolean> {
  const s = getStore();
  if (await s.sismember(K.blChats, String(chatId))) return true;
  if (username && (await s.sismember(K.blUsernames, username))) return true;
  return false;
}

/** Перевірка для форми сайту: телефон, username та пов'язаний з ним chat_id. */
export async function isClientBlacklisted(phone: string, username: string | null): Promise<boolean> {
  const s = getStore();
  if (phone && (await s.sismember(K.blPhones, phone))) return true;
  if (username) {
    if (await s.sismember(K.blUsernames, username)) return true;
    const chatId = await getChatIdByUsername(username);
    if (chatId && (await s.sismember(K.blChats, String(chatId)))) return true;
  }
  return false;
}

async function setUserBlockedFlag(chatId: number, blocked: boolean) {
  const user = await getUser(chatId);
  if (user) {
    user.isBlocked = blocked;
    await saveUser(user);
  }
}

/** Блокування за довільною ціллю: @username, номером телефону або chat_id. */
export async function banTarget(target: { username?: string | null; phone?: string | null; chatId?: number | null }) {
  const s = getStore();
  const username = normalizeUsername(target.username);
  const phone = target.phone ? normalizePhone(target.phone) : "";
  let chatId = target.chatId ?? null;

  if (username) {
    await s.sadd(K.blUsernames, username);
    chatId ??= await getChatIdByUsername(username);
  }
  if (phone) await s.sadd(K.blPhones, phone);
  if (chatId) {
    await s.sadd(K.blChats, String(chatId));
    await setUserBlockedFlag(chatId, true);
    const u = await getUser(chatId);
    if (u?.username) await s.sadd(K.blUsernames, u.username);
    if (u?.phone) await s.sadd(K.blPhones, u.phone);
  }
  return { username, phone, chatId };
}

export async function unbanTarget(target: { username?: string | null; phone?: string | null; chatId?: number | null }) {
  const s = getStore();
  const username = normalizeUsername(target.username);
  const phone = target.phone ? normalizePhone(target.phone) : "";
  let chatId = target.chatId ?? null;

  if (username) {
    await s.srem(K.blUsernames, username);
    chatId ??= await getChatIdByUsername(username);
  }
  if (phone) await s.srem(K.blPhones, phone);
  if (chatId) {
    await s.srem(K.blChats, String(chatId));
    await setUserBlockedFlag(chatId, false);
    const u = await getUser(chatId);
    if (u?.username) await s.srem(K.blUsernames, u.username);
    if (u?.phone) await s.srem(K.blPhones, u.phone);
  }
  return { username, phone, chatId };
}

/* ======================== Запити на зміну часу ======================== */

export async function createChangeRequest(req: ChangeRequest): Promise<void> {
  await getStore().setJSON(K.request(req.id), req);
}

export async function getChangeRequest(id: string): Promise<ChangeRequest | null> {
  return getStore().getJSON<ChangeRequest>(K.request(id));
}

export async function saveChangeRequest(req: ChangeRequest): Promise<void> {
  await getStore().setJSON(K.request(req.id), req);
}

/* ================= Очікування введення від адміна (час старту) ================= */

export interface AdminAwait {
  /** start — чекаємо час старту оренди; price — чекаємо нову ціну тарифу */
  kind: "start" | "price";
  orderId: string;
  /** Для kind = "price": який тариф змінюємо */
  tariffId?: TariffId;
  createdAt: string;
  /** Повідомлення з проханням вказати час (його редагуємо після вибору) */
  promptMessageId?: number;
  /** Картка заявки, з якої натиснули кнопку (оновлюємо її теж) */
  cardChatId?: number;
  cardMessageId?: number;
}

export async function setAdminAwait(chatId: number, value: AdminAwait): Promise<void> {
  await getStore().setJSON(K.adminAwait(chatId), value);
}

export async function getAdminAwait(chatId: number): Promise<AdminAwait | null> {
  const v = await getStore().getJSON<AdminAwait>(K.adminAwait(chatId));
  // Запит часу дійсний 24 години
  if (v && Date.now() - Date.parse(v.createdAt) > 24 * HOUR) return null;
  return v;
}

export async function clearAdminAwait(chatId: number): Promise<void> {
  await getStore().del(K.adminAwait(chatId));
}

/* ======================== Обмеження частоти ======================== */

export async function hitRateLimit(ip: string, max: number, windowSeconds: number): Promise<boolean> {
  const n = await getStore().incrWithTtl(K.rateLimit(ip), windowSeconds);
  return n > max;
}
