"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CircleCheck, Clock, Flame, Sparkles } from "lucide-react";
import { TARIFFS, formatUAH, type Tariff } from "@/lib/data";
import { SectionHeading } from "./ui";
import NeonSymbol, { type SymbolKind } from "./NeonSymbol";

const CARD_SYMBOL: Record<Tariff["id"], SymbolKind> = { day1: "cross", day3: "circle", day7: "triangle" };
import { scrollToId, useBooking } from "./BookingContext";

/** Наступне 1 грудня 00:00 за Києвом (UTC+2 взимку) */
function getPromoDeadline(now: Date) {
  let year = now.getUTCFullYear();
  let deadline = new Date(Date.UTC(year, 11, 1, 0, 0, 0) - 2 * 3600 * 1000);
  if (now > deadline) {
    year += 1;
    deadline = new Date(Date.UTC(year, 11, 1, 0, 0, 0) - 2 * 3600 * 1000);
  }
  return deadline;
}

function PromoCountdown() {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, getPromoDeadline(new Date()).getTime() - Date.now()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  if (left === null) return null;
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor((left / 3_600_000) % 24);
  const m = Math.floor((left / 60_000) % 60);
  const s = Math.floor((left / 1000) % 60);
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-sm tabular-nums text-white">
      <Clock className="h-4 w-4 text-ps-neon" />
      {d > 0 && <>{d} д </>}
      {pad(h)}:{pad(m)}:{pad(s)}
    </span>
  );
}

function TariffCard({ t, index }: { t: Tariff; index: number }) {
  const { tariff, setTariff } = useBooking();
  const selected = tariff === t.id;
  const isMax = t.badgeTone === "max";

  return (
    <motion.div
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }}
      className={t.badgeTone === "max" ? "md:col-span-2 lg:col-span-1" : ""}
    >
      <motion.button
        type="button"
        onClick={() => setTariff(t.id)}
        whileHover={{ y: -6 }}
        whileTap={{ scale: 0.98 }}
        aria-pressed={selected}
        className={`group relative flex h-full w-full flex-col overflow-hidden rounded-3xl border p-6 text-left backdrop-blur-md transition-colors duration-300 sm:p-8 ${
          selected
            ? "border-ps-neon/70 bg-gradient-to-b from-ps-blue/25 to-white/[0.04] shadow-neon"
            : "border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/[0.07]"
        }`}
      >
        {/* Символ, що оживає при наведенні */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-6 -right-6 transition-all duration-500 ease-out group-hover:-translate-x-3 group-hover:-translate-y-3 group-hover:rotate-[20deg] group-hover:scale-110 group-hover:opacity-90 ${
            selected ? "opacity-60" : "opacity-[0.12]"
          }`}
        >
          <NeonSymbol kind={CARD_SYMBOL[t.id]} className="h-36 w-36" glow={2} />
        </span>

        {/* Неонова лінія зверху */}
        <span
          className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ps-neon to-transparent transition-opacity ${
            selected ? "opacity-100" : "opacity-0 group-hover:opacity-60"
          }`}
        />

        <div className="mb-6 flex min-h-[32px] items-start justify-between gap-3">
          {t.badge ? (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide ${
                isMax
                  ? "bg-gradient-to-r from-fuchsia-500 to-violet-500 text-white shadow-[0_0_20px_rgba(217,70,239,.45)]"
                  : "bg-gradient-to-r from-orange-500 to-amber-400 text-space-900 shadow-[0_0_20px_rgba(251,146,60,.45)]"
              }`}
            >
              {isMax ? <Sparkles className="h-3.5 w-3.5" /> : <Flame className="h-3.5 w-3.5" />}
              {t.badge}
            </span>
          ) : (
            <span className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Старт
            </span>
          )}
          <span
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition ${
              selected ? "border-ps-neon bg-ps-neon text-space-900" : "border-white/20 text-transparent"
            }`}
          >
            <Check className="h-4 w-4" strokeWidth={3} />
          </span>
        </div>

        <h3 className="relative font-display text-2xl font-semibold text-white">{t.title}</h3>
        <p className="mt-1 text-sm text-slate-400">{t.subtitle}</p>

        <div className="mt-6 flex items-end gap-3">
          <span className="font-display text-4xl font-bold text-white sm:text-5xl">{formatUAH(t.price)}</span>
        </div>
        <div className="mt-1 h-5 text-sm text-slate-500">
          {t.oldPrice && <span className="line-through">{formatUAH(t.oldPrice)}</span>}
        </div>

        <ul className="relative mt-6 space-y-3 border-t border-white/10 pt-6">
          {t.features.map((f) => (
            <li key={f} className="flex items-center gap-2.5 text-sm text-slate-300">
              <CircleCheck className="h-4 w-4 shrink-0 text-ps-neon" /> {f}
            </li>
          ))}
        </ul>

        <span
          className={`relative mt-8 inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl text-sm font-semibold transition ${
            selected ? "bg-ps-neon text-space-900" : "bg-white/10 text-white group-hover:bg-ps-blue"
          }`}
        >
          {selected ? "✓ Обрано — підставлено у форму" : "Обрати тариф"}
        </span>
      </motion.button>
    </motion.div>
  );
}

export default function Tariffs() {
  const { tariff } = useBooking();
  const current = TARIFFS.find((t) => t.id === tariff);

  return (
    <section id="tariffs" className="section">
      <SectionHeading
        eyebrow="Вартість оренди"
        title={
          <>
            Обери свій <span className="text-gradient">тариф</span>
          </>
        }
        subtitle="Чим довше граєш — тим вигідніше. Клікни на картку, і тариф автоматично підставиться у форму бронювання."
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        className="mx-auto mb-10 flex max-w-2xl flex-col items-center justify-center gap-3 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-fuchsia-500/10 px-5 py-4 text-center sm:flex-row sm:gap-5 sm:text-left"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-amber-300">
          <Flame className="h-5 w-5" /> Спеціальна ціна діє до 01.12
        </span>
        <span className="hidden h-5 w-px bg-white/15 sm:block" />
        <span className="flex items-center gap-2 text-xs text-slate-400">
          Залишилось: <PromoCountdown />
        </span>
      </motion.div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:items-stretch lg:gap-6">
        {TARIFFS.map((t, i) => (
          <TariffCard key={t.id} t={t} index={i} />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {current && (
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mt-8 flex flex-col items-center justify-center gap-3 text-center sm:flex-row"
          >
            <span className="text-sm text-slate-400">
              Обрано: <b className="text-white">{current.title}</b> за{" "}
              <b className="text-ps-neon">{formatUAH(current.price)}</b>
            </span>
            <button
              onClick={() => scrollToId("deposit")}
              className="text-sm font-semibold text-ps-neon underline-offset-4 hover:underline"
            >
              Далі: обрати заставу →
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
