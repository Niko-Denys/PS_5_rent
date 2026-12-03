"use client";

import { useRef } from "react";
import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { ArrowRight, Flame, Gamepad2, Rocket } from "lucide-react";
import { TELEGRAM_URL, minPricePerDay } from "@/lib/data";
import { TelegramIcon } from "./ui";
import { scrollToId, useBooking } from "./BookingContext";
import { ConsoleSvg, GamepadSvg } from "./ConsoleArt";
import NeonSymbol, { type SymbolKind } from "./NeonSymbol";
import BrandMark from "./BrandMark";
import Gta6Card from "./Gta6Card";

const BADGES = [
  { icon: Gamepad2, text: "PS5 + 2 бездротові контролери DualSense", accent: false },
  { icon: Flame, text: "Підписка PS Plus Deluxe (понад 400 ігор)", accent: false },
  { icon: Rocket, text: "В наявності GTA 6", accent: true },
];

const ease = [0.22, 1, 0.36, 1] as const;

/** Символи, що левітують навколо консолі: позиція, розмір, глибина паралаксу */
const FLOATERS: { kind: SymbolKind; top: string; left: string; size: string; depth: number; delay: number }[] = [
  { kind: "triangle", top: "4%", left: "10%", size: "h-12 w-12 sm:h-14 sm:w-14", depth: 34, delay: 0 },
  { kind: "circle", top: "0%", left: "76%", size: "h-11 w-11 sm:h-14 sm:w-14", depth: -28, delay: 0.6 },
  { kind: "cross", top: "60%", left: "-2%", size: "h-10 w-10 sm:h-12 sm:w-12", depth: -40, delay: 1.2 },
  { kind: "square", top: "66%", left: "86%", size: "h-10 w-10 sm:h-12 sm:w-12", depth: 26, delay: 1.8 },
];

function Floater({
  f,
  sx,
  sy,
}: {
  f: (typeof FLOATERS)[number];
  sx: MotionValue<number>;
  sy: MotionValue<number>;
}) {
  const x = useTransform(sx, [-0.5, 0.5], [-f.depth, f.depth]);
  const y = useTransform(sy, [-0.5, 0.5], [-f.depth * 0.7, f.depth * 0.7]);
  return (
    <motion.div style={{ top: f.top, left: f.left, x, y }} className="absolute z-20">
      <motion.div
        animate={{ y: [0, -14, 0], rotate: [0, 8, 0] }}
        transition={{ duration: 4.5 + f.delay, repeat: Infinity, ease: "easeInOut", delay: f.delay }}
      >
        <motion.button
          type="button"
          aria-label="Декоративна кнопка геймпада"
          tabIndex={-1}
          whileHover={{ scale: 1.35, rotate: 25 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: "spring", stiffness: 400, damping: 12 }}
          className="grid cursor-pointer place-items-center rounded-full border border-white/10 bg-space-800/70 p-2 backdrop-blur-md transition-shadow hover:shadow-neon"
        >
          <NeonSymbol kind={f.kind} className={f.size} glow={2} />
        </motion.button>
      </motion.div>
    </motion.div>
  );
}

function HeroVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 70, damping: 18 });
  const sy = useSpring(my, { stiffness: 70, damping: 18 });
  const rotX = useTransform(sy, [-0.5, 0.5], [8, -8]);
  const rotY = useTransform(sx, [-0.5, 0.5], [-10, 10]);
  const padX = useTransform(sx, [-0.5, 0.5], [-22, 22]);
  const padY = useTransform(sy, [-0.5, 0.5], [-14, 14]);

  const onMove = (e: React.MouseEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      className="relative mx-auto aspect-[1/0.82] w-full max-w-[560px] [perspective:1200px]"
    >
      {/* Сяйво */}
      <div className="absolute inset-[14%] rounded-full bg-ps-blue/35 blur-[90px]" />
      <div className="absolute inset-[30%] animate-pulse-glow rounded-full bg-ps-neon/25 blur-[70px]" />

      {/* Орбіта */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 70, repeat: Infinity, ease: "linear" }}
        className="absolute inset-[4%] rounded-full border border-dashed border-ps-neon/20"
      />

      {/* Консоль */}
      <motion.div
        style={{ rotateX: rotX, rotateY: rotY }}
        className="absolute inset-x-[4%] top-[10%] [transform-style:preserve-3d]"
      >
        <div className="animate-float">
          <ConsoleSvg className="w-full drop-shadow-[0_30px_40px_rgba(0,0,0,.6)]" />
        </div>
      </motion.div>

      {/* Геймпад попереду */}
      <motion.div style={{ x: padX, y: padY }} className="absolute bottom-[2%] left-[20%] w-[60%]">
        <motion.div
          animate={{ y: [0, -10, 0], rotate: [-4, -1, -4] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          <GamepadSvg className="w-full drop-shadow-[0_24px_30px_rgba(0,0,0,.7)]" />
        </motion.div>
      </motion.div>

      {FLOATERS.map((f) => (
        <Floater key={f.kind} f={f} sx={sx} sy={sy} />
      ))}

    </div>
  );
}

export default function Hero() {
  const { tariffs } = useBooking();
  const minPerDay = minPricePerDay(tariffs).toLocaleString("uk-UA").replace(/\u00a0/g, " ");
  const { scrollY } = useScroll();
  const textY = useTransform(scrollY, [0, 600], [0, 80]);
  const textOpacity = useTransform(scrollY, [0, 500], [1, 0.2]);

  return (
    <section className="relative mx-auto grid min-h-[100svh] max-w-7xl items-center gap-10 overflow-x-clip px-4 pb-16 pt-28 sm:px-6 md:pt-32 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:px-8">
      <motion.div style={{ y: textY, opacity: textOpacity }} className="relative z-10 min-w-0">
        <motion.span
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-ps-neon/30 bg-ps-neon/10 px-3 py-1.5 text-xs font-semibold text-ps-neon"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ps-neon opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-ps-neon" />
          </span>
          Консолі вільні — бронюйте на сьогодні
        </motion.span>

        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.05, ease }}
          className="font-display text-[1.9rem] font-bold leading-[1.1] text-white sm:text-5xl lg:text-[3.1rem] xl:text-[3.5rem]"
        >
          Оренда <span className="text-gradient">PlayStation 5</span> у Києві —{" "}
          <span className="relative inline-block">
            грай вже сьогодні
            <span className="absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-gradient-to-r from-ps-blue to-ps-neon shadow-neon-sm" />
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease }}
          className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg"
        >
          Проведи круті вихідні, влаштуй вечірку з друзями або протестуй консоль перед покупкою. Швидкий та надійний
          прокат у столиці.
        </motion.p>

        <motion.ul
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.25 } } }}
          className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap"
        >
          {BADGES.map(({ icon: Icon, text, accent }) => (
            <motion.li
              key={text}
              variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
              className={`flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium ${
                accent
                  ? "border border-[#FF2A85]/60 bg-[#FF2A85]/10 text-white shadow-[0_0_24px_-4px_rgba(255,42,133,.7)]"
                  : "glass text-slate-200"
              }`}
            >
              <Icon className={`h-5 w-5 shrink-0 ${accent ? "text-[#FF2A85]" : "text-ps-neon/80"}`} />
              {accent ? <b className="font-semibold">{text}</b> : text}
            </motion.li>
          ))}
        </motion.ul>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4, ease }}
          className="mt-10 flex flex-col gap-3 sm:flex-row"
        >
          <button onClick={() => scrollToId("tariffs")} className="btn-primary group text-base sm:px-8">
            Розрахувати та забронювати
            <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
          </button>
          <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className="btn-ghost text-base">
            <TelegramIcon className="h-5 w-5 text-ps-neon" /> Написати в Telegram
          </a>
        </motion.div>

        <motion.dl
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.6 }}
          className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6"
        >
          {[
            [`від ${minPerDay}`, "грн / доба"],
            ["5 хв", "оформлення"],
            ["400+", "ігор у підписці"],
          ].map(([v, l]) => (
            <div key={l}>
              <dt className="font-display text-xl font-semibold text-white sm:text-2xl">{v}</dt>
              <dd className="mt-1 text-xs text-slate-400 sm:text-sm">{l}</dd>
            </div>
          ))}
        </motion.dl>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1, delay: 0.2, ease }}
        className="relative min-w-0"
      >
        {/* Центральна картка-знак */}
        <div className="mb-2 flex justify-center">
          <div className="glass rounded-2xl px-4 py-2 shadow-neon-sm">
            <BrandMark size="sm" />
          </div>
        </div>
        <HeroVisual />
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.7, ease }}
          className="relative z-30 mx-auto -mt-2 max-w-[560px]"
        >
          <Gta6Card variant="hero" />
        </motion.div>
      </motion.div>
    </section>
  );
}
