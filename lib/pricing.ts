import { DEFAULT_PRICES, buildTariffs, type Prices, type Tariff, type TariffId } from "./data";
import { getStore } from "./store";

/** Ключ у Redis, де зберігаються ціни */
const KEY = "settings:prices";

export const PRICE_MIN = 100;
export const PRICE_MAX = 100_000;

function sanitize(raw: Partial<Record<string, unknown>> | null): Partial<Prices> {
  const out: Partial<Prices> = {};
  if (!raw) return out;
  for (const id of Object.keys(DEFAULT_PRICES) as TariffId[]) {
    const v = Number(raw[id]);
    if (Number.isFinite(v) && v >= PRICE_MIN && v <= PRICE_MAX) out[id] = Math.round(v);
  }
  return out;
}

/** Актуальні ціни з бази (або ціни за замовчуванням, якщо база недоступна чи ціни ще не змінювали) */
export async function getPrices(): Promise<Prices> {
  try {
    const stored = await getStore().getJSON<Partial<Record<string, unknown>>>(KEY);
    return { ...DEFAULT_PRICES, ...sanitize(stored) };
  } catch (err) {
    console.error("[pricing] Не вдалося прочитати ціни, використовуються стандартні:", err);
    return { ...DEFAULT_PRICES };
  }
}

export async function getTariffs(): Promise<Tariff[]> {
  return buildTariffs(await getPrices());
}

export async function setPrice(id: TariffId, value: number): Promise<Prices> {
  const prices = await getPrices();
  prices[id] = Math.round(value);
  await getStore().setJSON(KEY, prices);
  return prices;
}
