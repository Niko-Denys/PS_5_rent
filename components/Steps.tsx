"use client";

import { motion } from "framer-motion";
import { CalendarCheck, FileSignature, PartyPopper, Undo2, Video, Wallet } from "lucide-react";
import { TELEGRAM_URL } from "@/lib/data";
import { SectionHeading } from "./ui";

const STEPS = [
  {
    icon: CalendarCheck,
    title: "Бронювання",
    text: (
      <>
        Ви залишаєте заявку на сайті або пишете в Telegram (
        <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className="text-ps-neon hover:underline">
          t.me/denle
        </a>
        ) та бронюєте дати.
      </>
    ),
  },
  {
    icon: FileSignature,
    title: "Зустріч та договір",
    text: "При зустрічі підписуємо простий договір оренди (перевірка займає всього 5 хвилин).",
  },
  {
    icon: Video,
    title: "Відеофіксація",
    text: "Весь процес передачі та перевірки техніки фіксується на камеру для безпеки обох сторін.",
  },
  {
    icon: Wallet,
    title: "Оплата",
    text: "Ви оплачуєте обрані дні оренди та залишаєте обраний варіант застави.",
  },
  {
    icon: PartyPopper,
    title: "Максимум емоцій",
    text: "Отримуєте PS5, 2 геймпади DualSense та доступ до 400+ ігор (PS Plus Deluxe + GTA 6).",
  },
  {
    icon: Undo2,
    title: "Повернення",
    text: "Після закінчення терміну повертаєте консоль, а ми одразу повертаємо вашу заставу.",
  },
];

export default function Steps() {
  return (
    <section id="steps" className="section">
      <SectionHeading
        eyebrow="Як усе відбувається"
        title={
          <>
            6 прозорих кроків <span className="text-gradient">до гри</span>
          </>
        }
        subtitle="Жодних прихованих умов — усе просто, швидко та чесно."
      />

      <div className="relative">
        {/* Лінія таймлайну (десктоп) */}
        <div className="absolute left-0 right-0 top-8 hidden h-px bg-gradient-to-r from-transparent via-ps-neon/40 to-transparent lg:block" />
        {/* Лінія таймлайну (мобільні) */}
        <div className="absolute bottom-6 left-8 top-6 w-px bg-gradient-to-b from-ps-neon/60 via-ps-blue/40 to-transparent md:hidden" />

        <ol className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            return (
              <motion.li
                key={s.title}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.55, delay: (i % 3) * 0.1 }}
                className="group relative flex gap-5 md:flex-col md:gap-0"
              >
                <div className="relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-ps-neon/40 bg-space-800 shadow-neon-sm transition group-hover:shadow-neon md:mb-5">
                  <Icon className="h-7 w-7 text-ps-neon" />
                  <span className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-ps-blue font-display text-xs font-bold text-white">
                    {i + 1}
                  </span>
                </div>
                <div className="glass flex-1 rounded-2xl p-5 transition group-hover:border-ps-neon/30 sm:p-6">
                  <h3 className="font-display text-lg font-semibold text-white">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-base">{s.text}</p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
