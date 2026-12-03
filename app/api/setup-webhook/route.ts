import { NextResponse } from "next/server";
import { TelegramError, callTelegram, getTelegramConfig } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CLIENT_COMMANDS = [
  { command: "start", description: "Головне меню" },
  { command: "my", description: "Моя оренда (таймер)" },
  { command: "extend", description: "Продовжити / зменшити час" },
  { command: "orders", description: "Мої заявки" },
  { command: "manager", description: "Написати менеджеру" },
];

const ADMIN_COMMANDS = [
  { command: "admin", description: "Адмін-панель" },
  { command: "pending", description: "Нові заявки" },
  { command: "active", description: "Активні оренди" },
  { command: "users", description: "Користувачі та блокування" },
  { command: "stats", description: "Статистика" },
  { command: "prices", description: "Ціни оренди (змінити)" },
  { command: "ban", description: "Заблокувати: /ban @username або +380…" },
  { command: "unban", description: "Розблокувати: /unban @username або +380…" },
];

/**
 * Відкрийте в браузері:
 *   https://ВАШ-ДОМЕН/api/setup-webhook?secret=ВАШ_TELEGRAM_WEBHOOK_SECRET
 * Роут викличе setWebhook, а також зареєструє команди меню для клієнтів і окремо для адміна.
 */
export async function GET(req: Request) {
  const { token, webhookSecret, chatId } = getTelegramConfig();
  const url = new URL(req.url);

  if (!token || !webhookSecret) {
    return NextResponse.json(
      { ok: false, error: "Задайте TELEGRAM_BOT_TOKEN і TELEGRAM_WEBHOOK_SECRET у змінних середовища" },
      { status: 400 },
    );
  }
  if (url.searchParams.get("secret") !== webhookSecret) {
    return NextResponse.json({ ok: false, error: "Невірний secret" }, { status: 401 });
  }

  const host = req.headers.get("x-forwarded-host") ?? url.host;
  const webhookUrl = `https://${host}/api/telegram-webhook`;

  try {
    await callTelegram("setWebhook", {
      url: webhookUrl,
      secret_token: webhookSecret,
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: true,
    });
    await callTelegram("setMyCommands", { commands: CLIENT_COMMANDS });
    if (chatId) {
      await callTelegram("setMyCommands", {
        commands: [...ADMIN_COMMANDS, ...CLIENT_COMMANDS.slice(0, 1)],
        scope: { type: "chat", chat_id: Number(chatId) },
      });
    }
    const info = await callTelegram<Record<string, unknown>>("getWebhookInfo", {});
    return NextResponse.json({ ok: true, webhook: webhookUrl, commands: "registered", info });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof TelegramError ? err.description : "Помилка" },
      { status: 502 },
    );
  }
}
