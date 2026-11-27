import { TARIFFS, TELEGRAM_USERNAME } from "../data";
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
import { HOUR, fmtHoursDelta, fmtKyiv } from "../time";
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
  clientChangeKeyboard,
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
    for (const o of newlyLinked.slice(0, 3)) await trySendMessage(chatId, clientStatusText(o));
    return;
  }

  /* ---------- Адмін ---------- */
  if (admin) {
    if (cmd === "/admin" || text === BTN.adminPanel) return void (await sendAdminPanel(chatId));
    if (cmd === "/pending" || text === BTN.adminPending) return void (await sendPendingList(chatId));
    if (cmd === "/active" || text === BTN.adminActive) return void (await sendActiveList(chatId));
    if (cmd === "/users" || text === BTN.adminUsers) return void (await sendUsersPanel(chatId));
    if (cmd === "/stats" || text === BTN.adminStats) return void (await sendStats(chatId));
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
  await sendMessage(chatId, `🔔 <b>Сповіщення підключено!</b>\n\n${clientStatusText(order)}`, keyboardFor(admin));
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
  if (!active.length) {
    await sendMessage(chatId, "Зараз немає активної оренди, час якої можна змінити.", {
      inline_keyboard: [[{ text: "🌐 Забронювати на сайті", url: `${ctx.origin}/#booking` }]],
    });
    return;
  }
  for (const o of active) {
    await sendMessage(chatId, `${clientTimerText(o)}\n\nОберіть дію 👇`, { inline_keyboard: clientChangeKeyboard(o) });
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

  if (action !== "x" && action !== "s") return void (await answerCallback(cq.id, "Невідома дія"));

  const order = await getOrder(orderId);
  if (!order || order.clientChatId !== chatId) return void (await answerCallback(cq.id, "Заявку не знайдено", true));
  if (order.status !== "active") return void (await answerCallback(cq.id, "Ця оренда вже не активна", true));
  if (await hitRateLimit(`req:${chatId}`, 6, 600)) {
    return void (await answerCallback(cq.id, "Забагато запитів. Спробуйте трохи пізніше.", true));
  }

  const hours = action === "x" ? (hoursStr === "72" ? 72 : 24) : 0;
  const price = action === "x" ? (TARIFFS.find((t) => t.days * 24 === hours)?.price ?? 0) : 0;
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
      return;
    }
    case "o":
      return void (await adminOrderAction(cq, id, action));
    case "t":
      return void (await adminTimeAction(cq, id, action));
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
    case "ok": {
      if (order.status !== "pending") return void (await answerCallback(cq.id, "Цю заявку вже оброблено"));
      order.confirmedAt = now;
      // Повернення = старт + години тарифу (+ можливі ручні зміни)
      order.endDate = new Date(Date.parse(order.startDate) + (order.tariffHours + order.extraHours) * HOUR).toISOString();
      await setOrderStatus(order, "active");
      await notifyClient(order, `${clientConfirmedText(order)}\n\n${remainingLine(order)}`, true);
      await answerCallback(cq.id, "Заявку підтверджено!");
      break;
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
  if (req.status !== "pending") return void (await answerCallback(cq.id, "Цей запит уже оброблено"));
  const order = await getOrder(req.orderId);
  if (!order) return void (await answerCallback(cq.id, "Заявку не знайдено", true));

  const stamp = fmtKyiv(Date.now());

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

  let resolution: string;
  let applied: string;
  if (action === "ok" && req.kind === "extend") {
    await shiftOrderEnd(order, req.hours);
    order.price += req.price;
    await saveOrder(order);
    applied = `${fmtHoursDelta(req.hours)}, +${req.price} грн`;
    resolution = `🟢 <b>Підтверджено</b> (${stamp}): ${applied}`;
  } else if ((action === "m12" || action === "m24") && req.kind === "shorten") {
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
  const completedOrders = await listOrdersByStatus("completed");
  const revenue = [...activeOrders, ...completedOrders].reduce((sum, o) => sum + (o.price || 0), 0);
  const blocked = new Set([...bl.usernames, ...bl.phones, ...bl.chatIds]).size;

  const lines = [
    "📊 <b>Статистика</b>",
    "",
    `🎮 Активні оренди: <b>${active}</b>`,
    `⏳ Очікують підтвердження: <b>${pending}</b>`,
    `🏁 Завершені: <b>${completed}</b>`,
    `🔴 Відхилені: <b>${rejected}</b>`,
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
