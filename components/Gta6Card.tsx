"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Flame, Sparkles } from "lucide-react";
import { GTA6_IMAGE } from "@/lib/data";
import ViceSunset from "./ViceSunset";
import { scrollToId } from "./BookingContext";

type ImgState = "loading" | "ok" | "error";

/**
 * Фон картки: власна SVG-ілюстрація завжди лежить знизу.
 * Якщо в public/ є файл GTA6_IMAGE і він завантажився — він плавно з'являється поверх.
 * Якщо файлу немає або браузер його заблокував — onError прибирає <img>, лишається ілюстрація.
 */
function CoverBackground() {
  const [state, setState] = useState<ImgState>("loading");
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // Зображення могло завантажитися з кешу ще до гідрації
    const img = ref.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? "ok" : "error");
  }, []);

  return (
    <div className="absolute inset-0">
      <ViceSunset className="absolute inset-0 h-full w-full" />
      {state !== "error" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={ref}
          src={GTA6_IMAGE}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          onLoad={() => setState("ok")}
          onError={() => setState("error")}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
            state === "ok" ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
    </div>
  );
}

function Shimmer() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 animate-shimmer mix-blend-overlay"
      style={{
        backgroundImage: "linear-gradient(110deg, transparent 35%, rgba(255,255,255,.35) 50%, transparent 65%)",
        backgroundSize: "250% 100%",
      }}
    />
  );
}

const FRAME =
  "rounded-3xl bg-[linear-gradient(120deg,#FF2A85,#8A2BE2_50%,#00F5D4)] p-[2px] shadow-[0_0_40px_-6px_rgba(255,42,133,.65),0_0_80px_-20px_rgba(0,245,212,.5)]";

export default function Gta6Card({ variant }: { variant: "hero" | "catalog" }) {
  if (variant === "hero") {
    return (
      <motion.div whileHover={{ y: -4, scale: 1.01 }} transition={{ type: "spring", stiffness: 300, damping: 22 }} className={FRAME}>
        <button
          type="button"
          onClick={() => scrollToId("booking")}
          className="group relative block h-44 w-full overflow-hidden rounded-[22px] text-left sm:h-52"
        >
          <CoverBackground />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07010F] via-[#07010F]/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07010F]/70 to-transparent" />
          <Shimmer />

          <div className="relative flex h-full flex-col justify-end p-5 sm:p-6">
            <span className="mb-2 inline-flex w-max items-center gap-1.5 rounded-full bg-[#00F5D4] px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-[#07010F] shadow-[0_0_18px_rgba(0,245,212,.8)]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#07010F]" /> В наявності
            </span>
            <h3 className="font-display text-2xl font-bold leading-tight text-white drop-shadow-[0_2px_12px_rgba(255,42,133,.8)] sm:text-3xl">
              GTA 6 <span className="text-[#FF2A85]">ВЖЕ</span> В НАЯВНОСТІ
            </h3>
            <p className="mt-1.5 flex items-center gap-2 text-sm text-white/85">
              Встановлена на консолі — запускай і грай одразу
              <ArrowRight className="h-4 w-4 shrink-0 text-[#00F5D4] transition group-hover:translate-x-1" />
            </p>
          </div>
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className={`${FRAME} mb-6`}
    >
      <div className="relative min-h-[280px] overflow-hidden rounded-[22px] sm:min-h-[320px]">
        <CoverBackground />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07010F] via-[#07010F]/55 to-[#07010F]/10" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07010F]/85 via-[#07010F]/30 to-transparent" />
        <Shimmer />

        <div className="relative flex min-h-[280px] flex-col justify-end gap-4 p-6 sm:min-h-[320px] sm:p-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex animate-pulse-glow items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF2A85] to-[#8A2BE2] px-3 py-1.5 text-[11px] font-black uppercase tracking-widest text-white shadow-[0_0_24px_rgba(255,42,133,.85)]">
              <Flame className="h-3.5 w-3.5" /> ТОП ЗАПИТ ОРЕНДАРІВ
            </span>
            <h3 className="mt-4 font-display text-4xl font-black leading-none text-white drop-shadow-[0_2px_18px_rgba(255,42,133,.7)] sm:text-6xl">
              GTA 6
            </h3>
            <p className="mt-3 text-base text-white/85 sm:text-lg">
              Встановлена на консолі — запускай і грай одразу. Головна причина, чому PS5 беруть в оренду цього сезону.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              {["Вже встановлена", "Без завантажень", "Повна версія"].map((t) => (
                <span key={t} className="rounded-full border border-[#00F5D4]/50 bg-[#00F5D4]/10 px-3 py-1 text-[#9ffcec]">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => scrollToId("booking")}
            className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#FF2A85] px-6 font-semibold text-white shadow-[0_10px_40px_-10px_rgba(255,42,133,.9)] transition hover:bg-[#ff4797] hover:shadow-[0_0_30px_rgba(255,42,133,.8)] active:scale-[0.98]"
          >
            <Sparkles className="h-5 w-5" /> Забронювати PS5 з GTA 6
          </button>
        </div>
      </div>
    </motion.div>
  );
}
