"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { TELEGRAM_URL } from "@/lib/data";
import { TelegramIcon } from "./ui";
import BrandMark from "./BrandMark";
import { scrollToId } from "./BookingContext";

const NAV = [
  { id: "tariffs", label: "Тарифи" },
  { id: "deposit", label: "Застава" },
  { id: "games", label: "Ігри" },
  { id: "steps", label: "Як це працює" },
  { id: "delivery", label: "Доставка" },
];

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const go = (id: string) => {
    setOpen(false);
    scrollToId(id);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled ? "border-b border-white/10 bg-space-900/75 backdrop-blur-xl" : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 md:h-20">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="На початок сторінки"
          className="rounded-xl transition hover:drop-shadow-[0_0_12px_rgba(0,212,255,.6)]"
        >
          <BrandMark size="sm" />
        </button>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => go(n.id)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              {n.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-ps-neon/50 hover:shadow-neon-sm sm:inline-flex"
          >
            <TelegramIcon className="h-4 w-4 text-ps-neon" /> @denle
          </a>
          <button
            onClick={() => go("booking")}
            className="hidden rounded-xl bg-ps-blue px-4 py-2.5 text-sm font-semibold text-white shadow-blue transition hover:shadow-neon md:inline-flex"
          >
            Забронювати
          </button>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Меню"
            aria-expanded={open}
            className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-white/5 text-white lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-white/10 bg-space-900/95 backdrop-blur-xl lg:hidden"
          >
            <div className="grid gap-1 px-4 py-4">
              {NAV.map((n) => (
                <button
                  key={n.id}
                  onClick={() => go(n.id)}
                  className="min-h-[48px] rounded-xl px-4 text-left text-base font-medium text-slate-200 hover:bg-white/5"
                >
                  {n.label}
                </button>
              ))}
              <button onClick={() => go("booking")} className="btn-primary mt-2">
                Забронювати
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
