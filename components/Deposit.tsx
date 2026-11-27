"use client";

import { motion } from "framer-motion";
import { Banknote, Check, FileText, Info, ShieldCheck } from "lucide-react";
import { DEPOSITS } from "@/lib/data";
import { SectionHeading } from "./ui";
import { scrollToId, useBooking } from "./BookingContext";

const ICONS = { contract: FileText, cash: Banknote } as const;

export default function Deposit() {
  const { deposit, setDeposit } = useBooking();

  return (
    <section id="deposit" className="section">
      <SectionHeading
        eyebrow="Умови застави"
        title={
          <>
            Залишати повну вартість консолі <span className="text-gradient">не обов&apos;язково</span>
          </>
        }
        subtitle="Обери зручний для себе варіант — ми підлаштуємось. Застава повертається одразу, щойно ти здаєш консоль."
      />

      <div role="radiogroup" aria-label="Варіант застави" className="grid gap-5 md:grid-cols-2 lg:gap-8">
        {DEPOSITS.map((d, i) => {
          const selected = deposit === d.id;
          const Icon = ICONS[d.id];
          return (
            <motion.button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setDeposit(d.id)}
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.6, delay: i * 0.1 }}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.985 }}
              className={`relative flex flex-col overflow-hidden rounded-3xl border p-6 text-left backdrop-blur-md transition-colors sm:p-8 ${
                selected
                  ? "border-ps-neon/70 bg-gradient-to-br from-ps-blue/25 via-white/[0.04] to-transparent shadow-neon"
                  : "border-white/10 bg-white/5 hover:border-white/25"
              }`}
            >
              {selected && (
                <motion.span
                  layoutId="deposit-glow"
                  className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-ps-neon/20 blur-3xl"
                />
              )}

              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span
                    className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl transition ${
                      selected ? "bg-gradient-to-br from-ps-blue to-ps-neon text-white" : "bg-white/10 text-ps-neon"
                    }`}
                  >
                    <Icon className="h-7 w-7" />
                  </span>
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-ps-neon/80">{d.tag}</span>
                    <h3 className="font-display text-xl font-semibold text-white sm:text-2xl">{d.title}</h3>
                  </div>
                </div>

                {/* Перемикач */}
                <span
                  className={`relative mt-1 flex h-8 w-14 shrink-0 items-center rounded-full border p-1 transition ${
                    selected ? "border-ps-neon bg-ps-neon/30" : "border-white/20 bg-white/5"
                  }`}
                >
                  <motion.span
                    layout
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className={`grid h-6 w-6 place-items-center rounded-full ${
                      selected ? "ml-auto bg-ps-neon text-space-900" : "bg-white/40"
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </motion.span>
                </span>
              </div>

              <div className="mt-6 font-display text-3xl font-bold text-white sm:text-4xl">
                {d.amountLabel}
                <span className="ml-2 align-middle text-sm font-medium text-slate-400">
                  {d.id === "contract" ? "депозит" : "застава"}
                </span>
              </div>

              <ul className="mt-6 space-y-3">
                {d.points.map((p) => (
                  <li key={p} className="flex gap-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                    {p}
                  </li>
                ))}
              </ul>

              <p className="mt-6 flex gap-2.5 rounded-2xl border border-white/10 bg-space-900/50 p-4 text-sm leading-relaxed text-slate-400">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-ps-neon" />
                {d.note}
              </p>
            </motion.button>
          );
        })}
      </div>

      <div className="mt-8 text-center">
        <button onClick={() => scrollToId("booking")} className="btn-ghost">
          Перейти до бронювання →
        </button>
      </div>
    </section>
  );
}
