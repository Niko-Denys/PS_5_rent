"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Crosshair, Flame, Gamepad2, Info, Search, Swords, Trophy, Users, X } from "lucide-react";
import { FEATURED_GAME, GAME_CATEGORIES, type CategoryId } from "@/lib/data";
import { SectionHeading } from "./ui";
import Gta6Card from "./Gta6Card";

type Filter = "all" | CategoryId;

const CAT_STYLE: Record<CategoryId, { icon: typeof Flame; grad: string }> = {
  top: { icon: Flame, grad: "from-orange-500/30 to-rose-500/20" },
  action: { icon: Swords, grad: "from-violet-500/30 to-indigo-500/20" },
  coop: { icon: Users, grad: "from-emerald-500/30 to-teal-500/20" },
  sport: { icon: Trophy, grad: "from-sky-500/30 to-blue-500/20" },
  shooter: { icon: Crosshair, grad: "from-red-500/30 to-zinc-500/20" },
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’'`"]/g, "")
    .replace(/[^a-z0-9а-яіїєґё]+/gi, " ")
    .trim();

const ALL_GAMES = GAME_CATEGORIES.flatMap((c) =>
  c.games.map((name) => ({ name, category: c.id, key: `${c.id}-${name}`, search: normalize(name) })),
);

function initials(name: string) {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  return (words[0]?.[0] ?? "") + (words[1]?.[0] ?? "");
}

export default function Games() {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const q = normalize(query);
  const matches = useMemo(
    () => ALL_GAMES.filter((g) => (filter === "all" || g.category === filter) && (!q || g.search.includes(q))),
    [filter, q],
  );
  /* GTA 6 завжди закріплена окремою великою карткою зверху списку */
  const showFeatured =
    (filter === "all" || filter === "top") && (!q || "gta 6 gta6 grand theft auto vi vice city".includes(q));
  const results = matches.filter((g) => g.name !== FEATURED_GAME);

  const tabs: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "Усі", count: ALL_GAMES.length },
    ...GAME_CATEGORIES.map((c) => ({ id: c.id, label: c.short, count: c.games.length })),
  ];

  const activeCategory = GAME_CATEGORIES.find((c) => c.id === filter);

  return (
    <section id="games" className="section">
      <SectionHeading
        eyebrow="Каталог ігор"
        title={
          <>
            У що будемо <span className="text-gradient">грати?</span>
          </>
        }
        subtitle="Знайди улюблену гру за назвою або обери категорію. Усі ігри доступні одразу після отримання консолі."
      />

      {/* Пошук */}
      <div className="relative mb-5">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Пошук гри: наприклад, Spider-Man, FC, Resident Evil…"
          aria-label="Пошук гри"
          className="input h-14 pl-12 pr-12 text-base"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            aria-label="Очистити пошук"
            className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Таби: горизонтальний скрол на мобільних */}
      <div className="-mx-4 mb-8 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0">
        <div role="tablist" className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {tabs.map((t) => {
            const active = filter === t.id;
            const Icon = t.id === "all" ? Gamepad2 : CAT_STYLE[t.id].icon;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(t.id)}
                className={`relative flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
                  active ? "text-space-900" : "border border-white/10 bg-white/5 text-slate-300 hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="games-tab"
                    className="absolute inset-0 rounded-xl bg-ps-neon shadow-neon-sm"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}
                <Icon className="relative h-4 w-4" />
                <span className="relative">{t.label}</span>
                <span
                  className={`relative rounded-md px-1.5 text-xs ${active ? "bg-space-900/15" : "bg-white/10 text-slate-400"}`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {activeCategory && (
        <p className="mb-4 font-display text-lg font-semibold text-white">{activeCategory.name}</p>
      )}

      {showFeatured && <Gta6Card variant="catalog" />}

      <motion.div layout className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {results.map((g) => {
            const featured = g.name === FEATURED_GAME;
            const style = CAT_STYLE[g.category];
            const Icon = style.icon;
            return (
              <motion.div
                layout
                key={g.key}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.2 }}
                className={`group relative flex items-center gap-3 overflow-hidden rounded-2xl border p-3 pr-4 transition ${
                  featured
                    ? "border-fuchsia-400/60 bg-fuchsia-500/10 shadow-[0_0_30px_-6px_rgba(217,70,239,.6)] sm:col-span-2 lg:col-span-1"
                    : "border-white/10 bg-white/[0.04] hover:border-ps-neon/40 hover:bg-white/[0.07]"
                }`}
              >
                <span
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${style.grad} font-display text-sm font-bold uppercase text-white`}
                >
                  {featured ? "VI" : initials(g.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white" title={g.name}>
                    {g.name}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <Icon className="h-3 w-3" />
                    {GAME_CATEGORIES.find((c) => c.id === g.category)?.short}
                  </p>
                </div>
                {featured && (
                  <span className="shrink-0 rounded-full bg-gradient-to-r from-fuchsia-500 to-orange-400 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-white shadow-[0_0_16px_rgba(236,72,153,.8)]">
                    ТОП НОВИНКА
                  </span>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </motion.div>

      {results.length === 0 && !showFeatured && (
        <div className="glass rounded-2xl p-8 text-center">
          <p className="text-white">Цієї гри немає в списку популярних 🤔</p>
          <p className="mt-2 text-sm text-slate-400">
            Але вона може бути серед 400+ ігор PS Plus Deluxe — напишіть назву в коментарі до заявки, і ми перевіримо.
          </p>
        </div>
      )}

      <p className="mt-8 flex items-start gap-2.5 rounded-2xl border border-ps-neon/20 bg-ps-neon/5 p-4 text-sm text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-ps-neon" />
        Це список лише найпопулярніших ігор, у підписці PS Plus Deluxe доступно понад 400 ігор.
      </p>
    </section>
  );
}
