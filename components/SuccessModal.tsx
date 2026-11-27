"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CircleCheck, X } from "lucide-react";
import { TELEGRAM_URL, botDeepLink } from "@/lib/data";
import { TelegramIcon } from "./ui";
import NeonSymbol from "./NeonSymbol";

export default function SuccessModal({
  orderId,
  botLinked = false,
  onClose,
}: {
  orderId: string | null;
  botLinked?: boolean;
  onClose: () => void;
}) {
  const open = orderId !== null;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-end justify-center bg-space-900/80 p-4 backdrop-blur-md sm:items-center"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="success-title"
            initial={{ opacity: 0, y: 60, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92svh] w-full max-w-md overflow-y-auto rounded-3xl border border-ps-neon/40 bg-space-800 p-6 text-center shadow-neon sm:p-8"
          >
            <button
              onClick={onClose}
              aria-label="Закрити"
              className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Конфеті із символів */}
            {(["triangle", "circle", "cross", "square"] as const).map((k, i) => (
              <motion.span
                key={k}
                initial={{ opacity: 0, y: 0, x: 0, scale: 0.4 }}
                animate={{ opacity: [0, 1, 0], y: -90 - i * 12, x: (i - 1.5) * 70, scale: 1, rotate: 120 }}
                transition={{ duration: 1.6, delay: 0.25 + i * 0.06, ease: "easeOut" }}
                className="pointer-events-none absolute left-1/2 top-28 -ml-3 h-6 w-6"
              >
                <NeonSymbol kind={k} className="h-6 w-6" glow={2} />
              </motion.span>
            ))}

            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 15, delay: 0.1 }}
              className="mx-auto mt-4 grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-ps-blue to-ps-neon shadow-neon"
            >
              <Check className="h-10 w-10 text-white" strokeWidth={3} />
            </motion.div>

            <h3 id="success-title" className="mt-6 font-display text-2xl font-bold text-white">
              Заявку прийнято!
            </h3>
            {orderId && (
              <p className="mt-2 inline-block rounded-lg bg-white/5 px-3 py-1 font-mono text-sm text-ps-neon">#{orderId}</p>
            )}
            <p className="mt-4 text-slate-300">Я вже отримав сповіщення і зв&apos;яжуся з вами найближчим часом.</p>

            {orderId && (
              <div className="mt-6 rounded-2xl border border-[#00F5D4]/30 bg-[#00F5D4]/5 p-4 text-left">
                {botLinked && (
                  <p className="mb-3 flex items-start gap-2 text-sm text-[#9ffcec]">
                    <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    Статус заявки вже надіслано вам у бот.
                  </p>
                )}
                <motion.a
                  href={botDeepLink(orderId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  animate={{
                    boxShadow: [
                      "0 0 0px rgba(0,245,212,0)",
                      "0 0 28px rgba(0,245,212,.65)",
                      "0 0 0px rgba(0,245,212,0)",
                    ],
                  }}
                  transition={{ duration: 2.2, repeat: Infinity }}
                  className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#00F5D4] to-ps-neon px-4 text-center text-[15px] font-bold leading-tight text-space-900 transition active:scale-[0.98]"
                >
                  🔔 Отримувати сповіщення та таймер оренди в Telegram
                </motion.a>
                <p className="mt-2 text-xs text-slate-400">
                  Бот надішле підтвердження, покаже залишок часу оренди та дозволить продовжити її в один клік.
                </p>
              </div>
            )}

            <a
              href={TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost mt-4 w-full text-base"
            >
              <TelegramIcon className="h-5 w-5 text-ps-neon" /> Написати в Telegram зараз (t.me/denle)
            </a>
            <button onClick={onClose} className="mt-3 min-h-[44px] w-full text-sm font-medium text-slate-400 hover:text-white">
              Закрити
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
