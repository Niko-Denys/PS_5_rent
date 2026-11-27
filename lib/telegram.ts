/**
 * Мінімальний клієнт Telegram Bot API для серверних роутів.
 * Використовується лише на сервері — токен ніколи не потрапляє в браузер.
 */

export interface InlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export type InlineKeyboard = InlineButton[][];

export interface ReplyKeyboard {
  keyboard: { text: string }[][];
  resize_keyboard?: boolean;
  is_persistent?: boolean;
  input_field_placeholder?: string;
}

export interface MessageEntity {
  type: string;
  offset: number;
  length: number;
  url?: string;
}

export interface TgUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  username?: string;
}

export interface TgMessage {
  message_id: number;
  from?: TgUser;
  chat: { id: number; type: string; username?: string; first_name?: string };
  date: number;
  text?: string;
  entities?: MessageEntity[];
  reply_markup?: { inline_keyboard: InlineKeyboard };
}

export interface CallbackQuery {
  id: string;
  from: TgUser;
  message?: TgMessage;
  data?: string;
}

export interface TgUpdate {
  update_id: number;
  callback_query?: CallbackQuery;
  message?: TgMessage;
}

export class TelegramError extends Error {
  constructor(public method: string, public description: string, public code?: number) {
    super(`Telegram ${method} failed: ${description}`);
  }
}

export function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || undefined;
  const adminUsername = (process.env.TELEGRAM_ADMIN_USERNAME?.trim() || "denle").replace(/^@/, "").toLowerCase();
  return { token, chatId, webhookSecret, adminUsername };
}

export async function callTelegram<T = unknown>(method: string, payload: Record<string, unknown>): Promise<T> {
  const { token } = getTelegramConfig();
  if (!token) throw new TelegramError(method, "TELEGRAM_BOT_TOKEN не задано");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });
    const data = (await res.json()) as { ok: boolean; result?: T; description?: string; error_code?: number };
    if (!data.ok) throw new TelegramError(method, data.description ?? `HTTP ${res.status}`, data.error_code);
    return data.result as T;
  } finally {
    clearTimeout(timer);
  }
}

/* ----------------------------- Зручні обгортки ----------------------------- */

type Markup = { inline_keyboard: InlineKeyboard } | ReplyKeyboard | { remove_keyboard: true };

export function sendMessage(chatId: number | string, html: string, markup?: Markup) {
  return callTelegram<TgMessage>("sendMessage", {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(markup ? { reply_markup: markup } : {}),
  });
}

/** Надсилання, яке не кидає помилку (наприклад, якщо клієнт заблокував бота). */
export async function trySendMessage(chatId: number | string, html: string, markup?: Markup) {
  try {
    return await sendMessage(chatId, html, markup);
  } catch (err) {
    console.error(`[telegram] sendMessage to ${chatId}:`, err instanceof TelegramError ? err.description : err);
    return null;
  }
}

/** Редагування; «message is not modified» не вважаємо помилкою. */
export async function editMessage(
  chatId: number | string,
  messageId: number,
  html: string,
  inlineKeyboard: InlineKeyboard = [],
): Promise<boolean> {
  try {
    await callTelegram("editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text: html,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: inlineKeyboard },
    });
    return true;
  } catch (err) {
    if (err instanceof TelegramError && err.description.includes("message is not modified")) return true;
    console.error("[telegram] editMessageText:", err instanceof TelegramError ? err.description : err);
    return false;
  }
}

export async function answerCallback(id: string, text?: string, showAlert = false) {
  try {
    await callTelegram("answerCallbackQuery", { callback_query_id: id, text, show_alert: showAlert });
  } catch (err) {
    console.error("[telegram] answerCallbackQuery:", err);
  }
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Рядок статусу в повідомленні — за ним webhook знаходить місце для заміни у старих повідомленнях. */
export const STATUS_MARKER = "Статус:";
export const STATUS_PENDING_HTML = `⏳ <i>${STATUS_MARKER} Очікує підтвердження</i>`;
