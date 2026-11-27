import { NextResponse } from "next/server";
import { handleUpdate } from "@/lib/bot/handlers";
import { isPersistentStore } from "@/lib/store";
import { getTelegramConfig, type TgUpdate } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Telegram завжди має отримати 200, інакше він повторюватиме той самий апдейт. */
const ok = () => NextResponse.json({ ok: true });

function siteOrigin(req: Request): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? url.host;
  const proto = req.headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function POST(req: Request) {
  const { token, chatId, webhookSecret } = getTelegramConfig();
  if (!token || !chatId) {
    console.error("[webhook] TELEGRAM_BOT_TOKEN або TELEGRAM_CHAT_ID не налаштовані");
    return ok();
  }

  // Перевірка, що запит справді від Telegram (secret_token з setWebhook)
  if (webhookSecret && req.headers.get("x-telegram-bot-api-secret-token") !== webhookSecret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let update: TgUpdate;
  try {
    update = (await req.json()) as TgUpdate;
  } catch {
    return ok();
  }

  try {
    await handleUpdate(update, { origin: siteOrigin(req) });
  } catch (err) {
    console.error("[webhook] Помилка обробки апдейта:", err);
  }

  return ok();
}

export async function GET() {
  const { token, chatId } = getTelegramConfig();
  return NextResponse.json({
    ok: true,
    service: "telegram-webhook",
    configured: Boolean(token && chatId),
    database: isPersistentStore() ? "upstash-redis" : "memory (НЕ для продакшну)",
  });
}
