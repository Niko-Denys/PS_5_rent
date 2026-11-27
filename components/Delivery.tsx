"use client";

import { motion } from "framer-motion";
import { CarTaxiFront, MapPin, Repeat } from "lucide-react";
import { SectionHeading } from "./ui";

export default function Delivery() {
  return (
    <section id="delivery" className="section">
      <SectionHeading
        eyebrow="Київ"
        title={
          <>
            Доставка та <span className="text-gradient">самовивіз</span>
          </>
        }
        subtitle="Забирайте консоль самостійно в Печерському районі або замовте доставку по тарифу таксі."
      />

      <div className="grid gap-5 md:grid-cols-2 lg:gap-8">
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="glass relative overflow-hidden rounded-3xl p-6 sm:p-8"
        >
          <div className="absolute -left-16 -top-16 h-48 w-48 rounded-full bg-emerald-500/15 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <MapPin className="h-7 w-7" />
              </span>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-emerald-300">
                Безкоштовно
              </span>
            </div>
            <h3 className="mt-6 font-display text-2xl font-semibold text-white">Самовивіз</h3>
            <p className="mt-3 text-slate-300">м. Київ, Печерський район</p>
            <p className="mt-2 text-sm text-slate-400">За попередньою домовленістю — узгодимо зручний час і точне місце.</p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="glass relative overflow-hidden rounded-3xl p-6 sm:p-8"
        >
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-amber-400/15 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-amber-400/15 text-amber-300">
                <CarTaxiFront className="h-7 w-7" />
              </span>
              <span className="rounded-full bg-amber-400/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-amber-200">
                Швидко
              </span>
            </div>
            <h3 className="mt-6 font-display text-2xl font-semibold text-white">Доставка по тарифу таксі</h3>
            <p className="mt-3 text-slate-300">В обидва боки за рахунок орендаря.</p>
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-400">
              <Repeat className="h-4 w-4 text-amber-300" /> Повернення консолі відбувається так само.
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
