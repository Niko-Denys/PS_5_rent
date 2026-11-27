"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import NeonSymbol from "./NeonSymbol";

const SYMBOLS = [
  { kind: "triangle", top: "8%", left: "6%", size: 90, speed: -0.25, opacity: 0.09 },
  { kind: "circle", top: "22%", left: "88%", size: 120, speed: 0.18, opacity: 0.09 },
  { kind: "cross", top: "48%", left: "3%", size: 70, speed: 0.3, opacity: 0.09 },
  { kind: "square", top: "62%", left: "92%", size: 84, speed: -0.2, opacity: 0.09 },
  { kind: "circle", top: "78%", left: "12%", size: 56, speed: -0.35, opacity: 0.09 },
  { kind: "triangle", top: "90%", left: "80%", size: 110, speed: 0.22, opacity: 0.09 },
  { kind: "square", top: "35%", left: "45%", size: 40, speed: 0.4, opacity: 0.09 },
  { kind: "cross", top: "70%", left: "55%", size: 46, speed: -0.3, opacity: 0.09 },
] as const;

function FloatingSymbol({ s, index }: { s: (typeof SYMBOLS)[number]; index: number }) {
  const { scrollYProgress } = useScroll();
  const y = useTransform(scrollYProgress, [0, 1], [0, s.speed * 1200]);
  const rotate = useTransform(scrollYProgress, [0, 1], [0, s.speed * 180]);

  return (
    <motion.div
      style={{ top: s.top, left: s.left, y, rotate, width: s.size, height: s.size }}
      className="absolute"
    >
      <div className="h-full w-full animate-float" style={{ animationDelay: `${index * 0.8}s`, opacity: s.opacity }}>
        <NeonSymbol kind={s.kind} className="h-full w-full" glow={1} />
      </div>
    </motion.div>
  );
}

/** Ледь помітні символи △ ○ × □ з паралаксом на фоні всієї сторінки */
export default function BackgroundSymbols() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0 opacity-[0.15]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
        }}
      />
      {SYMBOLS.map((s, i) => (
        <FloatingSymbol key={i} s={s} index={i} />
      ))}
    </div>
  );
}
