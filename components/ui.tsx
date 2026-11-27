"use client";

import { motion } from "framer-motion";
import NeonSymbol, { type SymbolKind } from "./NeonSymbol";

const DECOR: [SymbolKind, SymbolKind][] = [
  ["triangle", "circle"],
  ["square", "cross"],
  ["circle", "triangle"],
  ["cross", "square"],
];

function pickDecor(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return DECOR[h % DECOR.length];
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  align?: "center" | "left";
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`relative mb-10 md:mb-14 ${align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}`}
    >
      {/* Декоративні символи по боках заголовка */}
      {(() => {
        const [a, b] = pickDecor(eyebrow ?? "ps5");
        return (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
            <motion.div
              animate={{ y: [0, -10, 0], rotate: [0, -10, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -left-28 top-2 opacity-40 xl:-left-40"
            >
              <NeonSymbol kind={a} className="h-14 w-14" glow={2} />
            </motion.div>
            <motion.div
              animate={{ y: [0, 12, 0], rotate: [0, 12, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -right-28 bottom-0 opacity-35 xl:-right-40"
            >
              <NeonSymbol kind={b} className="h-12 w-12" glow={2} />
            </motion.div>
          </div>
        );
      })()}
      {eyebrow && (
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-ps-neon/30 bg-ps-neon/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-ps-neon">
          <span className="h-1.5 w-1.5 animate-pulse-glow rounded-full bg-ps-neon" />
          {eyebrow}
        </span>
      )}
      <h2 className="font-display text-3xl font-semibold leading-tight text-white sm:text-4xl lg:text-5xl">{title}</h2>
      {subtitle && <p className="mt-4 text-base leading-relaxed text-slate-400 sm:text-lg">{subtitle}</p>}
    </motion.div>
  );
}

export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Іконка Telegram (паперовий літачок) */
export function TelegramIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M21.94 4.3a1.2 1.2 0 0 0-1.62-1.3L2.9 9.7c-1.07.42-1.05 1.95.03 2.33l4.3 1.53 1.66 5.3c.26.84 1.32 1.1 1.94.48l2.4-2.38 4.37 3.2c.78.58 1.9.15 2.1-.8l2.24-15.06ZM9.6 13.9l8.3-7.3-6.9 8.5-.3 3.2-1.1-4.4Z" />
    </svg>
  );
}

/** Символи △ ○ × □ у вигляді чистих SVG-обрисів */
export function PsSymbol({ kind, className = "" }: { kind: "triangle" | "circle" | "cross" | "square"; className?: string }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {kind === "triangle" && <path d="M12 4 21 19H3Z" {...common} />}
      {kind === "circle" && <circle cx="12" cy="12" r="8" {...common} />}
      {kind === "cross" && <path d="M5 5l14 14M19 5 5 19" {...common} />}
      {kind === "square" && <rect x="4.5" y="4.5" width="15" height="15" rx="1" {...common} />}
    </svg>
  );
}
