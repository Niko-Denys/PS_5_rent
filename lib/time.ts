/** Робота з часом у часовому поясі Києва (з урахуванням переходу на літній/зимовий час). */

export const TZ = "Europe/Kyiv";
export const HOUR = 3_600_000;

/** Зсув Києва відносно UTC у хвилинах для конкретного моменту (+120 взимку, +180 влітку). */
function kyivOffsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** "2026-11-28" + "14:00" за київським часом → Date (UTC). */
export function kyivLocalToDate(date: string, time: string): Date | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dm || !tm) return null;
  const [y, m, d] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
  const [hh, mm] = [Number(tm[1]), Number(tm[2])];
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) return null;

  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const off1 = kyivOffsetMinutes(new Date(guess));
  let ts = guess - off1 * 60_000;
  const off2 = kyivOffsetMinutes(new Date(ts));
  if (off2 !== off1) ts = guess - off2 * 60_000;
  return new Date(ts);
}

/** «28.11.2026, 14:00» */
export function fmtKyiv(value: string | Date | number): string {
  return new Intl.DateTimeFormat("uk-UA", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

/** Сьогоднішня дата в Києві: «2026-11-24» */
export function kyivToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/** «2 дні 14 год 25 хв» */
export function fmtDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  const out: string[] = [];
  if (days) out.push(`${days} ${plural(days, "день", "дні", "днів")}`);
  if (hours || days) out.push(`${hours} год`);
  out.push(`${mins} хв`);
  return out.join(" ");
}

/** «+1 доба», «−12 год», «+3 доби 12 год» */
export function fmtHoursDelta(hours: number): string {
  const sign = hours >= 0 ? "+" : "−";
  const abs = Math.abs(hours);
  const d = Math.floor(abs / 24);
  const h = abs % 24;
  const parts: string[] = [];
  if (d) parts.push(`${d} ${plural(d, "доба", "доби", "діб")}`);
  if (h || !d) parts.push(`${h} год`);
  return sign + parts.join(" ");
}
