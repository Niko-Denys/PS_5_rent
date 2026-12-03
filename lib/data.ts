export const TELEGRAM_USERNAME = "denle";
export const TELEGRAM_URL = `https://t.me/${TELEGRAM_USERNAME}`;

/* ---------------------------- Тарифи ---------------------------- */

export type TariffId = "day1" | "day3" | "day7";

export interface Tariff {
  id: TariffId;
  title: string;
  subtitle: string;
  days: number;
  price: number;
  oldPrice?: number;
  badge?: string;
  badgeTone?: "hit" | "max";
  formLabel: string;
  features: string[];
}

export type Prices = Record<TariffId, number>;

/** Ціни за замовчуванням. Актуальні ціни зберігаються в базі й змінюються в адмін-панелі бота (💰 Ціни). */
export const DEFAULT_PRICES: Prices = { day1: 800, day3: 2000, day7: 4500 };

const TARIFF_META: { id: TariffId; title: string; subtitle: string; days: number; badge?: string; badgeTone?: "hit" | "max" }[] = [
  { id: "day1", title: "1 доба", subtitle: "Ідеально, щоб спробувати", days: 1 },
  { id: "day3", title: "3 доби", subtitle: "Вихідні без обмежень", days: 3, badge: "ХІТ", badgeTone: "hit" },
  { id: "day7", title: "1 тиждень", subtitle: "7 діб — пройти GTA 6 повністю", days: 7, badge: "МАКСИМУМ", badgeTone: "max" },
];

const BASE_FEATURES = ["PS5 + 2 DualSense", "PS Plus Deluxe (400+ ігор)", "GTA 6 встановлена"];

const num = (n: number) => n.toLocaleString("uk-UA").replace(/\u00a0/g, " ");

/**
 * Будує тарифи з трьох цін. Економія рахується автоматично:
 * (ціна 1 доби × кількість діб) − ціна тарифу.
 */
export function buildTariffs(prices: Prices): Tariff[] {
  const perDay = prices.day1;
  return TARIFF_META.map((m) => {
    const price = prices[m.id];
    const full = perDay * m.days;
    const saving = m.days > 1 ? full - price : 0;
    return {
      id: m.id,
      title: m.title,
      subtitle: m.subtitle,
      days: m.days,
      price,
      oldPrice: saving > 0 ? full : undefined,
      badge: m.badge ? (saving > 0 ? `${m.badge} • Економія ${num(saving)} грн` : m.badge) : undefined,
      badgeTone: m.badgeTone,
      formLabel: `${m.title} (${price} грн)`,
      features: m.days > 1 ? [...BASE_FEATURES, `≈ ${num(Math.round(price / m.days))} грн / доба`] : BASE_FEATURES,
    };
  });
}

/** Тарифи з цінами за замовчуванням (запасний варіант, якщо база недоступна) */
export const TARIFFS: Tariff[] = buildTariffs(DEFAULT_PRICES);

/** Мінімальна ціна за добу серед тарифів (для «від … грн / доба») */
export const minPricePerDay = (tariffs: Tariff[]) => Math.min(...tariffs.map((t) => Math.round(t.price / t.days)));

/* ---------------------------- Застава ---------------------------- */

export type DepositId = "contract" | "cash";

export interface DepositOption {
  id: DepositId;
  tag: string;
  title: string;
  amountLabel: string;
  formLabel: string;
  summaryLabel: string;
  points: string[];
  note: string;
}

export const DEPOSITS: DepositOption[] = [
  {
    id: "contract",
    tag: "Варіант 1",
    title: "Без великих грошей",
    amountLabel: "4 000 грн",
    formLabel: "Договір + фото ID + 4000 грн",
    summaryLabel: "4 000 грн (повертається)",
    points: [
      "Офіційний договір оренди",
      "Фото документа — паспорт або ID-картка для швидкої перевірки",
      "Мінімальний депозит 4 000 грн",
    ],
    note: "Депозит повертаємо одразу при здачі консолі. Він потрібен лише на випадок затримки техніки або пошкодження геймпада.",
  },
  {
    id: "cash",
    tag: "Варіант 2",
    title: "Класичний варіант",
    amountLabel: "$500",
    formLabel: "Застава $500 без документів",
    summaryLabel: "$500 або еквівалент у грн (повертається)",
    points: [
      "Грошова застава $500 (або еквівалент у грн)",
      "Без надання документів",
      "Повна анонімність",
    ],
    note: "Застава повертається в повному обсязі одразу після перевірки консолі при поверненні.",
  },
];

/* ---------------------------- Отримання ---------------------------- */

export type DeliveryId = "pickup" | "taxi";

export const DELIVERY_OPTIONS: { id: DeliveryId; formLabel: string; hint: string; summary: string }[] = [
  {
    id: "pickup",
    formLabel: "Самовивіз (Печерський р-н)",
    hint: "Безкоштовно",
    summary: "Самовивіз · 0 грн",
  },
  {
    id: "taxi",
    formLabel: "Доставка по тарифу таксі",
    hint: "В обидва боки за рахунок орендаря",
    summary: "Доставка по тарифу таксі",
  },
];

export const getTariff = (id: string, tariffs: Tariff[] = TARIFFS) => tariffs.find((t) => t.id === id);
export const getDeposit = (id: string) => DEPOSITS.find((d) => d.id === id);
export const getDelivery = (id: string) => DELIVERY_OPTIONS.find((d) => d.id === id);

/* ---------------------------- Ігри ---------------------------- */

export type CategoryId = "top" | "action" | "coop" | "sport" | "shooter";

export interface GameCategory {
  id: CategoryId;
  name: string;
  short: string;
  games: string[];
}

export const GAME_CATEGORIES: GameCategory[] = [
  {
    id: "top",
    name: "Топ хіти",
    short: "Топ хіти",
    games: [
      "GTA 6",
      "Marvel's Spider-Man 2",
      "God of War Ragnarök",
      "Ghost of Tsushima Director's Cut",
      "Final Fantasy XVI",
      "Cyberpunk 2077",
      "Hogwarts Legacy",
      "Grand Theft Auto V",
      "Red Dead Redemption 2",
      "The Last of Us Part II",
      "Horizon Forbidden West",
      "Demon's Souls PS5",
      "Returnal PS5",
      "Star Wars Outlaws",
      "Ratchet & Clank: Rift Apart",
      "Death Stranding Director's Cut",
    ],
  },
  {
    id: "action",
    name: "Екшени, пригоди та RPG",
    short: "Екшени та RPG",
    games: [
      "The Witcher 3: Wild Hunt",
      "Assassin's Creed Valhalla",
      "Assassin's Creed Odyssey",
      "Assassin's Creed Origins",
      "Assassin's Creed Mirage",
      "Far Cry 6",
      "Far Cry 5",
      "Mafia: Definitive Edition",
      "Metro Exodus Gold Edition",
      "Biomutant",
      "Deathloop",
      "Immortals Fenyx Rising",
      "Kingdom Come: Deliverance",
      "Wasteland 3",
      "XCOM 2",
      "The Outer Worlds",
    ],
  },
  {
    id: "coop",
    name: "Для компанії та кооперативу (на двох)",
    short: "Для компанії",
    games: [
      "It Takes Two",
      "A Way Out",
      "Overcooked! All You Can Eat",
      "Mortal Kombat 11 Ultimate",
      "Tekken 7",
      "Injustice 2",
      "Sackboy: A Big Adventure",
      "Crash Team Racing Nitro-Fueled",
      "Moving Out 2",
      "Знання — сила",
      "Знання — сила: Епохи",
    ],
  },
  {
    id: "sport",
    name: "Спорт та гонки",
    short: "Спорт і гонки",
    games: [
      "EA Sports FC",
      "UFC 4",
      "UFC 3",
      "NBA 2K",
      "WWE 2K25",
      "Need for Speed Unbound",
      "Need for Speed Heat",
      "The Crew Motorfest",
      "Farming Simulator 25",
      "Riders Republic",
    ],
  },
  {
    id: "shooter",
    name: "Шутери, хорори та виживання",
    short: "Шутери й хорори",
    games: [
      "Call of Duty: Black Ops III",
      "Battlefield 2042",
      "Battlefield 1",
      "Resident Evil Village",
      "Resident Evil 7 Biohazard",
      "Dead Space",
      "Dying Light 2 Stay Human",
      "The Quarry",
      "Stray",
      "Uncharted: Legacy of Thieves Collection",
      "Tomb Raider I-III Remastered",
      "Doom Eternal",
      "Aliens: Fireteam Elite",
      "Serious Sam",
      "Sniper Elite 5",
      "Tom Clancy's Ghost Recon Breakpoint",
      "Bloodborne",
      "Hollow Knight",
      "Kena: Bridge of Spirits",
    ],
  },
];

export const FEATURED_GAME = "GTA 6";

/**
 * Необов'язкове зображення для карток GTA 6. Якщо файлу немає або він не завантажився,
 * картка автоматично показує власну SVG-ілюстрацію (components/ViceSunset.tsx).
 */
export const GTA6_IMAGE = "/gta6-cover.jpg";

export const formatUAH = (n: number) => `${n.toLocaleString("uk-UA").replace(/ /g, " ")} грн`;

/** Username бота без @ (для deep-link «Отримувати сповіщення в Telegram») */
export const BOT_USERNAME = (process.env.NEXT_PUBLIC_BOT_USERNAME || "ps5_kyiv_bot").replace(/^@/, "");
export const botDeepLink = (orderId: string) => `https://t.me/${BOT_USERNAME}?start=order_${orderId}`;

/* ---------------------------- Передоплата ---------------------------- */

/** Якщо старт оренди більш ніж через стільки днів від сьогодні — потрібна передоплата */
export const PREPAY_THRESHOLD_DAYS = 10;
export const PREPAY_PERCENT = 50;
export const calcPrepay = (price: number) => Math.ceil((price * PREPAY_PERCENT) / 100);

/** Різниця в календарних днях між двома датами «YYYY-MM-DD» */
export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

export const needsPrepay = (todayIso: string, startIso: string) =>
  daysBetween(todayIso, startIso) > PREPAY_THRESHOLD_DAYS;
