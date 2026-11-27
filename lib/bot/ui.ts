import { TELEGRAM_URL, TELEGRAM_USERNAME } from "../data";
import type { BotUser, ChangeRequest, Order, OrderStatus } from "../db";
import { escapeHtml, type InlineKeyboard, type ReplyKeyboard } from "../telegram";
import { fmtDuration, fmtHoursDelta, fmtKyiv } from "../time";

/* ============================== Кнопки меню ============================== */

export const BTN = {
  myRental: "🎮 Моя оренда (Таймер)",
  changeTime: "⏳ Продовжити / Зменшити час",
  myOrders: "📋 Мої заявки",
  manager: "💬 Написати менеджеру",
  adminPanel: "🛠 Адмін-панель",
  adminPending: "⏳ Нові заявки",
  adminActive: "🎮 Активні оренди",
  adminUsers: "🚫 Користувачі",
  adminStats: "📊 Статистика",
} as const;

export const CLIENT_KEYBOARD: ReplyKeyboard = {
  keyboard: [[{ text: BTN.myRental }], [{ text: BTN.changeTime }], [{ text: BTN.myOrders }, { text: BTN.manager }]],
  resize_keyboard: true,
  is_persistent: true,
  input_field_placeholder: "Оберіть дію в меню 👇",
};

export const ADMIN_KEYBOARD: ReplyKeyboard = {
  keyboard: [
    [{ text: BTN.adminPanel }],
    [{ text: BTN.adminPending }, { text: BTN.adminActive }],
    [{ text: BTN.adminUsers }, { text: BTN.adminStats }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

export const ADMIN_PANEL_KEYBOARD: InlineKeyboard = [
  [{ text: "⏳ Нові заявки (Очікують)", callback_data: "a:p:pending" }],
  [{ text: "🎮 Активні оренди (Керування часом)", callback_data: "a:p:active" }],
  [{ text: "🚫 Користувачі та блокування", callback_data: "a:p:users" }],
  [{ text: "📊 Статистика та всі заявки", callback_data: "a:p:stats" }],
];

/* ============================== Статуси ============================== */

export const STATUS_TEXT: Record<OrderStatus, string> = {
  pending: "⏳ Очікує підтвердження",
  active: "🟢 Активна оренда",
  rejected: "🔴 Відхилено",
  completed: "🏁 Завершено",
};

export const STATUS_EMOJI: Record<OrderStatus, string> = {
  pending: "⏳",
  active: "🟢",
  rejected: "🔴",
  completed: "🏁",
};

/* ============================== Таймер ============================== */

export function remainingLine(order: Order, now = Date.now()): string {
  const end = Date.parse(order.endDate);
  const start = Date.parse(order.startDate);
  if (now < start) return `⏱ <b>До старту: ${fmtDuration(start - now)}</b>`;
  if (now <= end) return `⏱ <b>Залишилось: ${fmtDuration(end - now)}</b>`;
  return `⚠️ <b>Час оренди вийшов ${fmtDuration(now - end)} тому</b>`;
}

const tg = (u: string | null) => (u ? `@${escapeHtml(u)}` : "—");

/* ============================ Картка для адміна ============================ */

export function adminOrderCard(order: Order, opts: { clientLinked?: boolean } = {}): string {
  const linked = opts.clientLinked ?? Boolean(order.clientChatId);
  const tgLine = order.telegramUsername
    ? `${tg(order.telegramUsername)} ${linked ? "· бот підключено ✅" : "· бот ще не запущено"}`
    : linked
      ? "бот підключено ✅"
      : "—";

  const lines = [
    `🎮 <b>ЗАЯВКА НА ОРЕНДУ PS5</b> (#${order.id})`,
    "",
    `👤 <b>Клієнт:</b> ${escapeHtml(order.clientName)}`,
    `📞 <b>Телефон:</b> ${escapeHtml(order.phoneRaw || order.phone)}`,
    `✈️ <b>Telegram:</b> ${tgLine}`,
    `📅 <b>Старт:</b> ${fmtKyiv(order.startDate)}`,
    `🏁 <b>Повернення:</b> ${fmtKyiv(order.endDate)}`,
    `⏳ <b>Тариф:</b> ${escapeHtml(order.tariffLabel)}`,
    `🛡 <b>Застава:</b> ${escapeHtml(order.depositLabel)}`,
    `🚕 <b>Отримання:</b> ${escapeHtml(order.deliveryLabel)}`,
    `💬 <b>Коментар:</b> ${order.comment ? escapeHtml(order.comment) : "—"}`,
  ];
  if (order.extraHours) lines.push(`🔄 <b>Зміни часу:</b> ${fmtHoursDelta(order.extraHours)}`);
  if (order.status === "active" || order.status === "completed") lines.push(`💰 <b>Сума оренди:</b> ${order.price} грн`);
  if (order.status === "active") lines.push("", remainingLine(order));

  lines.push("");
  switch (order.status) {
    case "pending":
      lines.push(`⏳ <i>Статус: Очікує підтвердження</i>`);
      break;
    case "active":
      lines.push(`🟢 <b>Статус: ПІДТВЕРДЖЕНО</b>${order.confirmedAt ? ` (${fmtKyiv(order.confirmedAt)})` : ""}`);
      break;
    case "rejected":
      lines.push(`🔴 <b>Статус: ВІДХИЛЕНО</b>${order.finishedAt ? ` (${fmtKyiv(order.finishedAt)})` : ""}`);
      break;
    case "completed":
      lines.push(`🏁 <b>Статус: ЗАВЕРШЕНО</b>${order.finishedAt ? ` (${fmtKyiv(order.finishedAt)})` : ""}`);
      break;
  }
  return lines.join("\n");
}

export function adminOrderKeyboard(order: Order): InlineKeyboard {
  const rows: InlineKeyboard = [];
  if (order.status === "pending") {
    rows.push([
      { text: "✅ Підтвердити", callback_data: `a:o:${order.id}:ok` },
      { text: "❌ Відхилити", callback_data: `a:o:${order.id}:no` },
    ]);
    rows.push([{ text: "🚫 Заблокувати клієнта", callback_data: `a:o:${order.id}:ban` }]);
  }
  if (order.status === "active") {
    rows.push([
      { text: "+12 год", callback_data: `a:t:${order.id}:p12` },
      { text: "+1 доба", callback_data: `a:t:${order.id}:p24` },
      { text: "+3 доби", callback_data: `a:t:${order.id}:p72` },
    ]);
    rows.push([
      { text: "−12 год", callback_data: `a:t:${order.id}:m12` },
      { text: "−1 доба", callback_data: `a:t:${order.id}:m24` },
      { text: "🔄 Оновити", callback_data: `a:o:${order.id}:rf` },
    ]);
    rows.push([{ text: "▶️ Почати відлік зараз", callback_data: `a:t:${order.id}:now` }]);
    rows.push([{ text: "🏁 Завершити оренду (Консоль повернуто)", callback_data: `a:o:${order.id}:done` }]);
  }
  if (order.telegramUsername) {
    rows.push([{ text: "✉️ Написати клієнту", url: `https://t.me/${order.telegramUsername}` }]);
  }
  return rows;
}

/* ============================ Тексти для клієнта ============================ */

export function clientPendingText(order: Order): string {
  return [
    `⏳ <b>Ваша заявка #${order.id} прийнята в обробку!</b>`,
    "Менеджер перевірить доступність консолі на обрані дати та найближчим часом підтвердить бронювання. Ви отримаєте сповіщення прямо сюди.",
    "",
    `📅 Старт: ${fmtKyiv(order.startDate)}`,
    `⏳ Тариф: ${escapeHtml(order.tariffLabel)}`,
  ].join("\n");
}

export function clientConfirmedText(order: Order): string {
  return [
    `✅ <b>Вашу заявку #${order.id} ПІДТВЕРДЖЕНО!</b>`,
    `Тариф: ${escapeHtml(order.tariffLabel)}`,
    `Застава: ${escapeHtml(order.depositLabel)}`,
    `▶️ Старт: ${fmtKyiv(order.startDate)}`,
    `🏁 Повернення: ${fmtKyiv(order.endDate)}`,
    "",
    "Ви можете відстежувати залишок часу оренди та керувати продовженням через меню бота нижче 👇",
  ].join("\n");
}

export function clientRejectedText(order: Order): string {
  return `❌ <b>На жаль, заявку #${order.id} відхилено</b> (обрані дати зайняті або уточніть деталі з менеджером: @${TELEGRAM_USERNAME}).`;
}

export function clientCompletedText(order: Order): string {
  return [
    `🏁 <b>Оренду #${order.id} завершено.</b>`,
    "Дякуємо, що грали з нами! Консоль прийнято, застава повертається одразу після перевірки.",
    "Будемо раді бачити вас знову 🎮",
  ].join("\n");
}

export function clientStatusText(order: Order): string {
  switch (order.status) {
    case "pending":
      return clientPendingText(order);
    case "active":
      return `${clientConfirmedText(order)}\n\n${remainingLine(order)}`;
    case "rejected":
      return clientRejectedText(order);
    case "completed":
      return clientCompletedText(order);
  }
}

export function clientTimerText(order: Order): string {
  return [
    `🎮 <b>Оренда #${order.id}</b>`,
    `⏳ Тариф: ${escapeHtml(order.tariffLabel)}${order.extraHours ? ` (${fmtHoursDelta(order.extraHours)})` : ""}`,
    `▶️ Старт: ${fmtKyiv(order.startDate)}`,
    `🏁 Повернення: ${fmtKyiv(order.endDate)}`,
    "",
    remainingLine(order),
  ].join("\n");
}

export function clientTimeChangedText(order: Order): string {
  return [
    `🔄 <b>Менеджер оновив час вашої оренди #${order.id}.</b>`,
    `Новий час завершення: <b>${fmtKyiv(order.endDate)}</b>`,
    "",
    remainingLine(order),
  ].join("\n");
}

export function clientChangeKeyboard(order: Order): InlineKeyboard {
  return [
    [{ text: "➕ Продовжити на +1 добу (1000 грн)", callback_data: `c:x:${order.id}:24` }],
    [{ text: "➕ Продовжити на +3 доби (2500 грн)", callback_data: `c:x:${order.id}:72` }],
    [{ text: "➖ Зменшити час / Повернути раніше", callback_data: `c:s:${order.id}` }],
  ];
}

export const MANAGER_KEYBOARD: InlineKeyboard = [[{ text: `💬 Написати @${TELEGRAM_USERNAME}`, url: TELEGRAM_URL }]];

/* ============================ Запити на зміну часу ============================ */

export function changeRequestLabel(req: ChangeRequest): string {
  if (req.kind === "extend") return `➕ Продовжити на ${req.hours === 72 ? "+3 доби" : "+1 добу"} (${req.price} грн)`;
  return "➖ Зменшити час / Повернути раніше";
}

export function adminChangeRequestText(req: ChangeRequest, order: Order, resolution?: string): string {
  const lines = [
    `⏳ <b>ЗАПИТ НА ЗМІНУ ЧАСУ</b> (#${order.id})`,
    "",
    `👤 <b>Клієнт:</b> ${escapeHtml(order.clientName)} · ${tg(order.telegramUsername)}`,
    `📞 <b>Телефон:</b> ${escapeHtml(order.phoneRaw || order.phone)}`,
    `📝 <b>Запит:</b> ${changeRequestLabel(req)}`,
    `🏁 <b>Поточне повернення:</b> ${fmtKyiv(order.endDate)}`,
  ];
  if (req.kind === "extend" && req.status === "pending") {
    lines.push(`🆕 <b>Після продовження:</b> ${fmtKyiv(Date.parse(order.endDate) + req.hours * 3_600_000)}`);
  }
  if (resolution) lines.push("", resolution);
  return lines.join("\n");
}

export function adminChangeRequestKeyboard(req: ChangeRequest): InlineKeyboard {
  if (req.kind === "extend") {
    return [
      [
        { text: "✅ Підтвердити зміну часу", callback_data: `a:r:${req.id}:ok` },
        { text: "❌ Відхилити", callback_data: `a:r:${req.id}:no` },
      ],
    ];
  }
  return [
    [
      { text: "✅ −12 год", callback_data: `a:r:${req.id}:m12` },
      { text: "✅ −1 доба", callback_data: `a:r:${req.id}:m24` },
    ],
    [{ text: "✅ Повернення зараз", callback_data: `a:r:${req.id}:end` }],
    [{ text: "❌ Відхилити", callback_data: `a:r:${req.id}:no` }],
  ];
}

/* ============================== Користувачі ============================== */

export function userLabel(u: BotUser): string {
  const name = u.name || u.firstName || "Без імені";
  return `${escapeHtml(name)}${u.username ? ` @${escapeHtml(u.username)}` : ""}${u.phone ? ` · ${escapeHtml(u.phone)}` : ""}`;
}
