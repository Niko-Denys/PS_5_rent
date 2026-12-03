import { PREPAY_PERCENT, PREPAY_THRESHOLD_DAYS, TELEGRAM_URL, TELEGRAM_USERNAME, type Tariff, type TariffId } from "../data";
import { paymentBlockHtml } from "../payment";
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
  adminPrices: "💰 Ціни",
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
    [{ text: BTN.adminPrices }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

export const ADMIN_PANEL_KEYBOARD: InlineKeyboard = [
  [{ text: "⏳ Нові заявки (Очікують)", callback_data: "a:p:pending" }],
  [{ text: "🎮 Активні оренди (Керування часом)", callback_data: "a:p:active" }],
  [{ text: "🚫 Користувачі та блокування", callback_data: "a:p:users" }],
  [{ text: "📊 Статистика та всі заявки", callback_data: "a:p:stats" }],
  [{ text: "💰 Ціни оренди", callback_data: "a:p:prices" }],
];

/* ============================== Статуси ============================== */

export const STATUS_TEXT: Record<OrderStatus, string> = {
  pending: "⏳ Очікує підтвердження",
  active: "🟢 Активна оренда",
  rejected: "🔴 Відхилено",
  completed: "🏁 Завершено",
  cancelled: "⚪ Скасовано клієнтом",
};

export const STATUS_EMOJI: Record<OrderStatus, string> = {
  pending: "⏳",
  active: "🟢",
  rejected: "🔴",
  completed: "🏁",
  cancelled: "⚪",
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
    order.startSetByAdmin
      ? `📅 <b>Старт:</b> ${fmtKyiv(order.startDate)} <i>(встановлено менеджером)</i>`
      : `📅 <b>Бажаний старт (з форми):</b> ${fmtKyiv(order.startDate)}`,
    `🏁 <b>Повернення:</b> ${fmtKyiv(order.endDate)}`,
    `⏳ <b>Тариф:</b> ${escapeHtml(order.tariffLabel)}`,
    `🛡 <b>Застава:</b> ${escapeHtml(order.depositLabel)}`,
    `🚕 <b>Отримання:</b> ${escapeHtml(order.deliveryLabel)}`,
    `💬 <b>Коментар:</b> ${order.comment ? escapeHtml(order.comment) : "—"}`,
  ];
  if (order.startSetByAdmin && order.requestedStart && order.requestedStart !== order.startDate) {
    lines.push(`🗓 <b>Клієнт просив:</b> ${fmtKyiv(order.requestedStart)}`);
  }
  if (order.prepayAmount) lines.push(`💳 <b>Передоплата ${PREPAY_PERCENT}%:</b> ${order.prepayAmount} грн — ${prepayStatusText(order)}`);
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
    case "cancelled":
      lines.push(`⚪ <b>Статус: СКАСОВАНО КЛІЄНТОМ</b>${order.finishedAt ? ` (${fmtKyiv(order.finishedAt)})` : ""}`);
      break;
  }
  return lines.join("\n");
}

export function prepayStatusText(order: Order): string {
  switch (order.prepayStatus) {
    case "paid":
      return `✅ клієнт підтвердив оплату${order.prepayPaidAt ? ` (${fmtKyiv(order.prepayPaidAt)})` : ""}`;
    case "cancelled":
      return "❌ скасовано";
    case "awaiting":
      return "⏳ очікує оплати";
    default:
      return "—";
  }
}

/** Кнопки вибору часу старту після натискання «✅ Підтвердити» */
export function adminStartKeyboard(order: Order): InlineKeyboard {
  const requested = order.requestedStart ?? order.startDate;
  return [
    [{ text: `🗓 Як у заявці: ${fmtKyiv(requested)}`, callback_data: `a:s:${order.id}:req` }],
    [{ text: "▶️ Зараз", callback_data: `a:s:${order.id}:now` }],
    [{ text: "✖️ Скасувати вибір", callback_data: `a:s:${order.id}:x` }],
  ];
}

export function adminStartPrompt(order: Order): string {
  return [
    `🕒 <b>Вкажіть дату й час старту оренди #${order.id}</b>`,
    "",
    "Надішліть повідомленням, наприклад:",
    "<code>28.11 14:00</code> · <code>28.11.2026 14:00</code> · <code>14:00</code> (сьогодні) · <code>зараз</code>",
    "",
    "або оберіть варіант кнопкою нижче.",
  ].join("\n");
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
    rows.push([
      { text: "🕒 Змінити час старту", callback_data: `a:o:${order.id}:st` },
      { text: "▶️ Відлік зараз", callback_data: `a:t:${order.id}:now` },
    ]);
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
    order.startSetByAdmin
      ? `📅 Старт: ${fmtKyiv(order.startDate)}`
      : `📅 Бажаний старт: ${fmtKyiv(order.startDate)} (точний час підтвердить менеджер)`,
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

/* ============================ Передоплата ============================ */

export function clientPrepayText(order: Order): string {
  return [
    `💳 <b>Потрібна передоплата ${PREPAY_PERCENT}%</b>`,
    `Ви бронюєте консоль більш ніж за ${PREPAY_THRESHOLD_DAYS} днів, тому для закріплення дат потрібна передоплата ${PREPAY_PERCENT}% від вартості оренди.`,
    "",
    paymentBlockHtml(order.prepayAmount ?? 0, `передоплата оренди PS5 #${order.id}`),
    "",
    "Після оплати натисніть «✅ Я оплатив(ла)» 👇",
  ].join("\n");
}

export function clientPrepayKeyboard(order: Order): InlineKeyboard {
  return [
    [{ text: "✅ Я оплатив(ла) передоплату", callback_data: `c:pp:${order.id}` }],
    [{ text: "❌ Скасувати бронювання", callback_data: `c:pc:${order.id}` }],
  ];
}

/** Чи треба показати клієнту блок передоплати з кнопками */
export const prepayPending = (order: Order) =>
  Boolean(order.prepayAmount) && order.prepayStatus === "awaiting" && (order.status === "pending" || order.status === "active");

/** Статус заявки + (за потреби) блок передоплати й кнопки */
export function clientStatusMessage(order: Order): { text: string; keyboard?: InlineKeyboard } {
  const base = clientStatusText(order);
  if (prepayPending(order)) return { text: `${base}\n\n${clientPrepayText(order)}`, keyboard: clientPrepayKeyboard(order) };
  return { text: base };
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
    case "cancelled":
      return `⚪ Бронювання <b>#${order.id}</b> скасовано.`;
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

export function clientChangeKeyboard(order: Order, tariffs: Tariff[]): InlineKeyboard {
  const price = (days: number) => tariffs.find((t) => t.days === days)?.price ?? 0;
  return [
    [{ text: `➕ Продовжити на +1 добу (${price(1)} грн)`, callback_data: `c:x:${order.id}:24` }],
    [{ text: `➕ Продовжити на +3 доби (${price(3)} грн)`, callback_data: `c:x:${order.id}:72` }],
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

/* ======================= Оплата продовження ======================= */

export function clientExtendPaymentText(req: ChangeRequest, order: Order): string {
  return [
    `✅ <b>Менеджер погодив продовження оренди #${order.id}!</b>`,
    `${changeRequestLabel(req)}`,
    `🏁 Після оплати повернення: <b>${fmtKyiv(Date.parse(order.endDate) + req.hours * 3_600_000)}</b>`,
    "",
    paymentBlockHtml(req.price, `продовження оренди PS5 #${order.id}`),
    "",
    "Після оплати натисніть «✅ Я оплатив(ла)» — таймер оновиться автоматично.",
    "Передумали — натисніть «❌ Скасувати продовження».",
  ].join("\n");
}

export function clientExtendPaymentKeyboard(req: ChangeRequest): InlineKeyboard {
  return [
    [{ text: "✅ Я оплатив(ла)", callback_data: `c:rp:${req.id}` }],
    [{ text: "❌ Скасувати продовження", callback_data: `c:rc:${req.id}` }],
  ];
}

/** Повідомлення адміну: клієнт натиснув «Я оплатив» (продовження або передоплата) */
export function adminPaidNoticeText(opts: { order: Order; amount: number; what: string }): string {
  return [
    `💳 <b>КЛІЄНТ ПІДТВЕРДИВ ОПЛАТУ</b> (#${opts.order.id})`,
    "",
    `👤 ${escapeHtml(opts.order.clientName)} · ${tg(opts.order.telegramUsername)} · ${escapeHtml(opts.order.phoneRaw || opts.order.phone)}`,
    `📝 ${escapeHtml(opts.what)}`,
    `💰 Сума: <b>${opts.amount} грн</b>`,
    "",
    "Перевірте надходження на картку. Якщо оплата не надійшла — натисніть кнопку нижче.",
  ].join("\n");
}

/* ============================== Ціни (адмін) ============================== */

export function adminPricesText(tariffs: Tariff[], note?: string): string {
  const lines = [
    "💰 <b>Ціни оренди</b>",
    "",
    ...tariffs.map((t) => {
      const saving = t.oldPrice ? t.oldPrice - t.price : 0;
      return `• <b>${t.title}</b> — ${t.price} грн${saving > 0 ? ` <i>(економія ${saving} грн)</i>` : ""}`;
    }),
    "",
    "Економія рахується автоматично від ціни 1 доби.",
    "Нові ціни одразу з'являються на сайті та в боті; на вже створені заявки не впливають.",
  ];
  if (note) lines.push("", note);
  return lines.join("\n");
}

export function adminPricesKeyboard(tariffs: Tariff[]): InlineKeyboard {
  return [
    ...tariffs.map((t) => [{ text: `✏️ Змінити: ${t.title} (${t.price} грн)`, callback_data: `a:pr:${t.id}` }]),
    [{ text: "🔄 Оновити", callback_data: "a:p:prices:e" }],
  ];
}

export function adminPricePrompt(t: Tariff): string {
  return [
    `✏️ <b>Нова ціна: ${t.title}</b>`,
    `Зараз: ${t.price} грн`,
    "",
    "Надішліть число в гривнях, наприклад <code>900</code>.",
    "Скасувати — /cancel",
  ].join("\n");
}

export const TARIFF_IDS: TariffId[] = ["day1", "day3", "day7"];
