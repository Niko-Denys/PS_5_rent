"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CircleCheck, Copy, CreditCard, X } from "lucide-react";
import { TELEGRAM_URL, botDeepLink } from "@/lib/data";
import { TelegramIcon } from "./ui";
import NeonSymbol from "./NeonSymbol";

export interface PrepayInfo {
  amount: number;
  card: string | null;
  holder: string | null;
  bank: string | null;
}

function PrepayBlock({ prepay, orderId }: { prepay: PrepayInfo; orderId: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!prepay.card) return;
    try {
      await navigator.clipboard.writeText(prepay.card.replace(/\s/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* буфер обміну недоступний — номер видно на екрані */
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-left">
      <p className="flex items-center gap-2 font-semibold text-amber-200">
        <CreditCard className="h-5 w-5 shrink-0" /> Потрібна передоплата 50%
      </p>
      <p className="mt-1 text-xs text-amber-100/80">
        Ви бронюєте більш ніж за 10 днів, тому для закріплення дат потрібна передоплата.
      </p>
      <p className="mt-3 font-display text-2xl font-bold text-white">
        {prepay.amount.toLocaleString("uk-UA").replace(/\u00a0/g, " ")} грн
      </p>
      {prepay.card ? (
        <>
          <button
            type="button"
            onClick={copy}
            className="mt-2 flex w-full items-center justify-between gap-2 rounded-xl border border-white/15 bg-space-900/70 px-3 py-3 font-mono text-[15px] tracking-wide text-white whitespace-nowrap sm:px-4 sm:text-base transition hover:border-amber-300/60"
          >
            {prepay.card}
            <span className="flex shrink-0 items-center gap-1 font-sans text-xs text-amber-200">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Скопійовано" : "Копіювати"}
            </span>
          </button>
          {(prepay.holder || prepay.bank) && (
            <p className="mt-1.5 text-xs text-slate-400">{[prepay.holder, prepay.bank].filter(Boolean).join(" · ")}</p>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-slate-300">Реквізити для оплати надішле менеджер.</p>
      )}
      <p className="mt-2 text-xs text-slate-400">Призначення: передоплата оренди PS5 #{orderId}</p>
      <p className="mt-3 text-xs font-medium text-amber-100">
        Після оплати натисніть «✅ Я оплатив(ла)» у боті — кнопка нижче відкриє його.
      </p>
    </div>
  );
}

export default function SuccessModal({
  orderId,
  botLinked = false,
  prepay = null,
  onClose,
}: {
  orderId: string | null;
  botLinked?: boolean;
  prepay?: PrepayInfo | null;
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

            {orderId && prepay && <PrepayBlock prepay={prepay} orderId={orderId} />}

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
