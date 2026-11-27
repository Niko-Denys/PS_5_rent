/**
 * Власний векторний знак сайту «PS5 RENT»: неонова рамка + типографічний напис.
 * size: "sm" — для шапки, "lg" — для карток.
 */
export default function BrandMark({ size = "sm", className = "" }: { size?: "sm" | "lg"; className?: string }) {
  const h = size === "sm" ? 40 : 64;
  return (
    <svg
      viewBox="0 0 150 40"
      height={h}
      width={(h * 150) / 40}
      className={className}
      role="img"
      aria-label="PS5 Rent Київ"
    >
      <defs>
        <linearGradient id={`bm-g-${size}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#0070D1" />
          <stop offset="1" stopColor="#00D4FF" />
        </linearGradient>
        <filter id={`bm-glow-${size}`} x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Неонова плитка з «5» */}
      <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill="#0B0F19" stroke={`url(#bm-g-${size})`} strokeWidth="2.5" filter={`url(#bm-glow-${size})`} />
      <text
        x="20"
        y="28.5"
        textAnchor="middle"
        fontFamily="Unbounded Variable, system-ui, sans-serif"
        fontWeight="800"
        fontSize="22"
        fill={`url(#bm-g-${size})`}
      >
        5
      </text>
      <circle cx="31" cy="9" r="2" fill="#00D4FF" filter={`url(#bm-glow-${size})`} />

      {/* Напис */}
      <text x="48" y="19" fontFamily="Unbounded Variable, system-ui, sans-serif" fontWeight="700" fontSize="15" fill="#fff" letterSpacing="0.5">
        PS5
        <tspan fill="#00D4FF"> RENT</tspan>
      </text>
      <text x="48.5" y="33" fontFamily="Manrope Variable, system-ui, sans-serif" fontWeight="700" fontSize="8.5" fill="#00D4FF" fillOpacity=".8" letterSpacing="3.2">
        КИЇВ · ОРЕНДА
      </text>
    </svg>
  );
}
