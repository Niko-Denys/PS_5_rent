"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, AtSign, CalendarDays, Clock, Loader2, MessageSquare, Phone, Send, ShieldCheck, Truck, User } from "lucide-react";
import {
  DELIVERY_OPTIONS,
  DEPOSITS,
  TELEGRAM_URL,
  formatUAH,
  calcPrepay,
  needsPrepay,
  PREPAY_PERCENT,
  PREPAY_THRESHOLD_DAYS,
  getDelivery,
  getDeposit,
  getTariff,
  type DeliveryId,
  type DepositId,
  type TariffId,
} from "@/lib/data";
import { SectionHeading, TelegramIcon } from "./ui";
import { useBooking } from "./BookingContext";
import SuccessModal, { type PrepayInfo } from "./SuccessModal";

type FieldErrors = Partial<Record<"name" | "phone" | "telegram" | "date", string>>;

const TG_RE = /^[A-Za-z0-9_]{5,32}$/;
const PHONE_RE = /^\+?[\d\s()\-]{9,20}$/;

/** Прибирає @ та посилання t.me/ — лишає чистий нікнейм */
const cleanTelegram = (v: string) =>
  v
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, "")
    .replace(/^@+/, "")
    .replace(/[/?#].*$/, "");

/** Дата у форматі YYYY-MM-DD за київським часом */
function kyivToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv" }).format(new Date());
}

function Segmented<T extends string>({
  name,
  value,
  options,
  onChange,
  highlight,
}: {
  name: string;
  value: T;
  options: { id: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  highlight?: number;
}) {
  return (
    <motion.div
      key={highlight}
      initial={highlight ? { boxShadow: "0 0 0 2px rgba(0,212,255,.9), 0 0 30px rgba(0,212,255,.5)" } : false}
      animate={{ boxShadow: "0 0 0 0px rgba(0,212,255,0), 0 0 0px rgba(0,212,255,0)" }}
      transition={{ duration: 1.4 }}
      role="radiogroup"
      aria-label={name}
      className={`grid gap-2 rounded-2xl ${options.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.id)}
            className={`min-h-[52px] rounded-xl border px-4 py-3 text-left text-sm transition ${
              active
                ? "border-ps-neon/70 bg-ps-neon/10 text-white shadow-neon-sm"
                : "border-white/10 bg-space-900/60 text-slate-300 hover:border-white/25"
            }`}
          >
            <span className="flex items-center gap-2 font-semibold">
              <span
                className={`h-4 w-4 shrink-0 rounded-full border-2 transition ${
                  active ? "border-ps-neon bg-ps-neon shadow-[inset_0_0_0_2px_#0B0F19]" : "border-white/30"
                }`}
              />
              {o.label}
            </span>
            {o.hint && <span className="mt-1 block pl-6 text-xs text-slate-500">{o.hint}</span>}
          </button>
        );
      })}
    </motion.div>
  );
}

export default function BookingForm() {
  const { tariffs, tariff, deposit, delivery, setTariff, setDeposit, setDelivery, pulse } = useBooking();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [telegram, setTelegram] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [comment, setComment] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [botLinked, setBotLinked] = useState(false);
  const [prepay, setPrepay] = useState<PrepayInfo | null>(null);
  const [minDate, setMinDate] = useState<string>("");

  useEffect(() => {
    const today = kyivToday();
    setMinDate(today);
    setDate((d) => d || today);
  }, []);

  const t = getTariff(tariff, tariffs)!;
  const d = getDeposit(deposit)!;

  const endDate = useMemo(() => {
    if (!date) return null;
    const start = new Date(`${date}T${time || "12:00"}:00`);
    if (Number.isNaN(start.getTime())) return null;
    start.setDate(start.getDate() + t.days);
    return `${start.toLocaleDateString("uk-UA", { day: "2-digit", month: "long" })}, ${time || "12:00"}`;
  }, [date, time, t.days]);

  const prepayNeeded = Boolean(date && minDate && needsPrepay(minDate, date));

  const validate = (): FieldErrors => {
    const e: FieldErrors = {};
    if (name.trim().length < 2) e.name = "Вкажіть ваше ім'я";
    const p = phone.trim();
    if (!p) e.phone = "Вкажіть номер телефону";
    else if (!PHONE_RE.test(p) || p.replace(/\D/g, "").length < 9) e.phone = "Перевірте номер телефону";
    const tg = cleanTelegram(telegram);
    if (tg && !TG_RE.test(tg)) e.telegram = "Нікнейм: 5–32 символи (латиниця, цифри, _)";
    if (!date) e.date = "Оберіть дату";
    else if (minDate && date < minDate) e.date = "Дата не може бути в минулому";
    return e;
  };

  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setServerError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      document.getElementById(`f-${first}`)?.focus();
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          telegram: cleanTelegram(telegram),
          tariff,
          date,
          time,
          deposit,
          delivery,
          comment: comment.trim(),
          website,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        orderId?: string;
        botLinked?: boolean;
        prepay?: PrepayInfo | null;
        error?: string;
        fields?: FieldErrors;
      };
      if (!res.ok || !data.ok) {
        if (data.fields) setErrors(data.fields);
        throw new Error(data.error || "Не вдалося надіслати заявку");
      }
      setBotLinked(Boolean(data.botLinked));
      setPrepay(data.prepay ?? null);
      setOrderId(data.orderId ?? "");
      setComment("");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Сталася помилка. Спробуйте ще раз.");
    } finally {
      setLoading(false);
    }
  };

  const fieldClass = (k: keyof FieldErrors) =>
    `input pl-12 ${errors[k] ? "border-rose-500/70 focus:border-rose-400 focus:ring-rose-500/20" : ""}`;

  return (
    <section id="booking" className="section">
      <SectionHeading
        eyebrow="Бронювання"
        title={
          <>
            Залишилось лише <span className="text-gradient">заповнити заявку</span>
          </>
        }
        subtitle="Ваш вибір тарифу та застави вже підставлено — за потреби змініть його прямо тут. Відповідаю протягом кількох хвилин."
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:gap-8">
        <motion.form
          noValidate
          onSubmit={onSubmit}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="glass space-y-6 rounded-3xl p-5 sm:p-8"
        >
          {/* Honeypot (прихований від людей) */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Website
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="f-name" className="label">
                Ваше ім&apos;я <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                <input
                  id="f-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="given-name"
                  placeholder="Олександр"
                  maxLength={80}
                  aria-invalid={Boolean(errors.name)}
                  className={fieldClass("name")}
                />
              </div>
              {errors.name && <p className="mt-1.5 text-xs text-rose-400">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="f-phone" className="label">
                Номер телефону <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                <input
                  id="f-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="+380 (XX) XXX-XX-XX"
                  maxLength={24}
                  aria-invalid={Boolean(errors.phone)}
                  className={fieldClass("phone")}
                />
              </div>
              {errors.phone && <p className="mt-1.5 text-xs text-rose-400">{errors.phone}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="f-telegram" className="label">
              Ваш Telegram нікнейм <span className="font-normal text-slate-500">(необов&apos;язково)</span>
            </label>
            <div className="relative">
              <AtSign className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input
                id="f-telegram"
                value={telegram}
                onChange={(e) => setTelegram(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="@username"
                maxLength={64}
                aria-invalid={Boolean(errors.telegram)}
                aria-describedby="f-telegram-hint"
                className={fieldClass("telegram")}
              />
            </div>
            {errors.telegram ? (
              <p className="mt-1.5 text-xs text-rose-400">{errors.telegram}</p>
            ) : (
              <p id="f-telegram-hint" className="mt-1.5 text-xs text-slate-500">
                Вкажіть нік, щоб я міг миттєво написати вам у Telegram
              </p>
            )}
          </div>

          <div>
            <span className="label">Обраний тариф</span>
            <Segmented<TariffId>
              name="Тариф"
              value={tariff}
              onChange={setTariff}
              highlight={pulse.field === "tariff" ? pulse.n : undefined}
              options={tariffs.map((x) => ({ id: x.id, label: x.formLabel }))}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-[1.4fr_1fr]">
            <div>
              <label htmlFor="f-date" className="label">
                Бажана дата початку оренди <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                <input
                  id="f-date"
                  type="date"
                  value={date}
                  min={minDate || undefined}
                  onChange={(e) => setDate(e.target.value)}
                  aria-invalid={Boolean(errors.date)}
                  className={`${fieldClass("date")} [color-scheme:dark]`}
                />
              </div>
              {errors.date ? (
                <p className="mt-1.5 text-xs text-rose-400">{errors.date}</p>
              ) : (
                endDate && <p className="mt-1.5 text-xs text-slate-500">Повернення: {endDate}</p>
              )}
              {prepayNeeded && (
                <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                  💳 Бронювання більш ніж за {PREPAY_THRESHOLD_DAYS} днів — потрібна передоплата {PREPAY_PERCENT}% (
                  {formatUAH(calcPrepay(t.price))}). Реквізити з&apos;являться після відправки заявки.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="f-time" className="label">
                Орієнтовний час отримання
              </label>
              <div className="relative">
                <Clock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                <input
                  id="f-time"
                  type="time"
                  value={time}
                  step={900}
                  onChange={(e) => setTime(e.target.value)}
                  className="input pl-12 [color-scheme:dark]"
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">Від нього рахується таймер оренди</p>
            </div>
          </div>

          <div>
            <span className="label">Варіант застави</span>
            <Segmented<DepositId>
              name="Застава"
              value={deposit}
              onChange={setDeposit}
              highlight={pulse.field === "deposit" ? pulse.n : undefined}
              options={DEPOSITS.map((x) => ({ id: x.id, label: x.formLabel }))}
            />
          </div>

          <div>
            <span className="label">Спосіб отримання</span>
            <Segmented<DeliveryId>
              name="Отримання"
              value={delivery}
              onChange={setDelivery}
              options={DELIVERY_OPTIONS.map((x) => ({
                id: x.id,
                label: x.formLabel,
                hint: x.hint,
              }))}
            />
          </div>

          <div>
            <label htmlFor="f-comment" className="label">
              Коментар <span className="font-normal text-slate-500">(необов&apos;язково)</span>
            </label>
            <div className="relative">
              <MessageSquare className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-slate-500" />
              <textarea
                id="f-comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                maxLength={800}
                placeholder="Наприклад: які ігри встановити заздалегідь, зручний час зустрічі…"
                className="input min-h-[104px] resize-y py-3.5 pl-12"
              />
            </div>
          </div>

          <AnimatePresence>
            {serverError && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  {serverError}{" "}
                  <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                    t.me/denle
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <button type="submit" disabled={loading} className="btn-primary w-full text-base">
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" /> Надсилаємо…
              </>
            ) : (
              <>
                <Send className="h-5 w-5" /> Надіслати заявку
              </>
            )}
          </button>
          <p className="text-center text-xs text-slate-500">
            Натискаючи кнопку, ви погоджуєтесь на обробку контактних даних для зв&apos;язку щодо оренди.
          </p>
        </motion.form>

        {/* Підсумок */}
        <motion.aside
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="lg:sticky lg:top-28 lg:self-start"
        >
          <div className="relative overflow-hidden rounded-3xl border border-ps-neon/30 bg-gradient-to-b from-ps-blue/20 to-white/[0.03] p-6 shadow-neon-sm backdrop-blur-md sm:p-8">
            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-ps-neon/20 blur-3xl" />
            <h3 className="relative font-display text-xl font-semibold text-white">Підсумок</h3>

            <dl className="relative mt-6 space-y-4 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-slate-400">Тариф</dt>
                <dd className="text-right font-medium text-white">{t.title}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-slate-400">Оренда</dt>
                <dd className="text-right">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={t.price}
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="block font-display text-2xl font-bold text-white"
                    >
                      {formatUAH(t.price)}
                    </motion.span>
                  </AnimatePresence>
                  {t.oldPrice && (
                    <span className="text-xs text-emerald-400">економія {formatUAH(t.oldPrice - t.price)}</span>
                  )}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-t border-white/10 pt-4">
                <dt className="flex items-center gap-1.5 text-slate-400">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" /> Застава
                </dt>
                <dd className="text-right">
                  <span className="block font-semibold text-white">{d.amountLabel}</span>
                  <span className="text-xs text-slate-500">
                    {d.id === "contract" ? "+ договір і фото ID" : "без документів"} · повертається
                  </span>
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="flex items-center gap-1.5 text-slate-400">
                  <Truck className="h-4 w-4 text-amber-300" /> Отримання
                </dt>
                <dd className="text-right">
                  <span className="block text-white">{getDelivery(delivery)?.summary}</span>
                  {delivery === "taxi" && (
                    <span className="text-xs text-slate-500">{getDelivery(delivery)?.hint}</span>
                  )}
                </dd>
              </div>
            </dl>

            <div className="relative mt-6 rounded-2xl border border-white/10 bg-space-900/60 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-500">При отриманні</p>
              <p className="mt-1 font-display text-lg font-semibold text-white">
                {formatUAH(t.price)} <span className="text-slate-500">+</span>{" "}
                <span className="text-ps-neon">{d.amountLabel}</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatUAH(t.price)} — оплата оренди, {d.amountLabel} — застава, яку ви отримаєте назад.
              </p>
            </div>

            {prepayNeeded && (
              <div className="relative mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm">
                <p className="font-semibold text-amber-200">
                  💳 Передоплата {PREPAY_PERCENT}%: {formatUAH(calcPrepay(t.price))}
                </p>
                <p className="mt-1 text-xs text-amber-100/70">
                  Для бронювань більш ніж за {PREPAY_THRESHOLD_DAYS} днів. Решту — при отриманні консолі.
                </p>
              </div>
            )}

            <a
              href={TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="relative mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-ps-neon hover:underline"
            >
              <TelegramIcon className="h-4 w-4" /> Є питання? Пишіть у Telegram
            </a>
          </div>
        </motion.aside>
      </div>

      <SuccessModal orderId={orderId} botLinked={botLinked} prepay={prepay} onClose={() => setOrderId(null)} />
    </section>
  );
}
