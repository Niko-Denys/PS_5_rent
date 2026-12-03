"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TELEGRAM_URL, formatUAH, getTariff } from "@/lib/data";
import { TelegramIcon } from "./ui";
import { scrollToId, useBooking } from "./BookingContext";

/** Фіксована нижня панель швидкого бронювання (лише мобільні) */
export default function MobileBar() {
  const { tariff, tariffs } = useBooking();
  const t = getTariff(tariff, tariffs)!;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const form = document.getElementById("booking");
    let formInView = false;
    let pastHero = false;
    const update = () => setVisible(pastHero && !formInView);

    const io = new IntersectionObserver(
      ([entry]) => {
        formInView = entry.isIntersecting;
        update();
      },
      { threshold: 0.15 },
    );
    if (form) io.observe(form);

    const onScroll = () => {
      pastHero = window.scrollY > 320;
      update();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 120 }}
          animate={{ y: 0 }}
          exit={{ y: 120 }}
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
          className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-space-900/85 px-4 pt-3 backdrop-blur-xl md:hidden"
        >
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-slate-400">{t.title}</p>
              <p className="font-display text-lg font-bold leading-tight text-white">{formatUAH(t.price)}</p>
            </div>
            <a
              href={TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Написати в Telegram"
              className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/5 text-ps-neon"
            >
              <TelegramIcon className="h-6 w-6" />
            </a>
            <button onClick={() => scrollToId("booking")} className="btn-primary flex-1 px-4 text-[15px]">
              Забронювати
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
