import { TELEGRAM_URL } from "@/lib/data";

export default function Footer() {
  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 text-sm text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div>
          <p className="font-display text-base font-semibold text-white">PS5 Rent · Київ</p>
          <p className="mt-1">Оренда PlayStation 5 з PS Plus Deluxe та GTA 6. Самовивіз — Печерський район.</p>
        </div>
        <div className="flex flex-col gap-1 md:items-end">
          <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-ps-neon hover:underline">
            Telegram: @denle
          </a>
          <p className="text-xs">
            © {new Date().getFullYear()} PS5 Rent. PlayStation та DualSense — торгові марки Sony Interactive Entertainment.
            Сайт не пов&apos;язаний із Sony.
          </p>
        </div>
      </div>
    </footer>
  );
}
