"use client";

export type SymbolKind = "triangle" | "circle" | "cross" | "square";

export const SYMBOL_COLORS: Record<SymbolKind, string> = {
  triangle: "#00F5D4",
  circle: "#FF5C8A",
  cross: "#00D4FF",
  square: "#C77DFF",
};

/**
 * Неонова SVG-іконка кнопки (△ ○ × □): подвійний контур — розмитий «ореол» + яскрава лінія.
 * glow: 0 — без світіння, 1 — звичайне, 2 — сильне.
 */
export default function NeonSymbol({
  kind,
  className = "h-8 w-8",
  glow = 1,
  color,
}: {
  kind: SymbolKind;
  className?: string;
  glow?: 0 | 1 | 2;
  color?: string;
}) {
  const c = color ?? SYMBOL_COLORS[kind];
  const blur = glow === 2 ? 10 : glow === 1 ? 5 : 0;

  const shape = (stroke: string, width: number, opacity = 1) => {
    const p = { fill: "none", stroke, strokeWidth: width, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, opacity };
    switch (kind) {
      case "triangle":
        return <path d="M24 9 39.5 36h-31Z" {...p} />;
      case "circle":
        return <circle cx="24" cy="24" r="13" {...p} />;
      case "cross":
        return <path d="M12.5 12.5l23 23M35.5 12.5l-23 23" {...p} />;
      case "square":
        return <rect x="11.5" y="11.5" width="25" height="25" rx="2.5" {...p} />;
    }
  };

  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      style={blur ? { filter: `drop-shadow(0 0 ${blur / 2}px ${c}) drop-shadow(0 0 ${blur}px ${c}99)` } : undefined}
    >
      {glow > 0 && shape(c, 7, 0.18)}
      {shape(c, 3.2)}
      {shape("#ffffff", 1.1, 0.55)}
    </svg>
  );
}
