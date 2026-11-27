/**
 * Оригінальні векторні ілюстрації: ігрова консоль і бездротовий геймпад
 * з неоновою підсвіткою (#0070D1 → #00D4FF) по краях корпусу.
 */

export function ConsoleSvg({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 300" className={className} role="img" aria-label="Ігрова консоль з неоновою підсвіткою">
      <defs>
        <linearGradient id="c-edge" x1="0" x2="1">
          <stop offset="0" stopColor="#0070D1" />
          <stop offset=".5" stopColor="#00D4FF" />
          <stop offset="1" stopColor="#0070D1" />
        </linearGradient>
        <linearGradient id="c-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1B2338" />
          <stop offset="1" stopColor="#090C15" />
        </linearGradient>
        <linearGradient id="c-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A3550" />
          <stop offset="1" stopColor="#151C2D" />
        </linearGradient>
        <linearGradient id="c-shine" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="c-floor" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#00D4FF" stopOpacity=".55" />
          <stop offset=".6" stopColor="#0070D1" stopOpacity=".15" />
          <stop offset="1" stopColor="#0070D1" stopOpacity="0" />
        </radialGradient>
        <filter id="c-glow" x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="7" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Світло під консоллю */}
      <ellipse cx="260" cy="262" rx="230" ry="26" fill="url(#c-floor)" />

      {/* Верхня грань (перспектива) */}
      <path d="M96 92 L424 92 L466 132 L54 132 Z" fill="url(#c-top)" />
      {/* Вентиляційні прорізи */}
      {Array.from({ length: 13 }, (_, i) => (
        <path
          key={i}
          d={`M${150 + i * 18} 102 L${144 + i * 18.9} 122`}
          stroke="#0B0F19"
          strokeWidth="5"
          strokeLinecap="round"
          opacity=".75"
        />
      ))}
      <path d="M96 92 L424 92" stroke="url(#c-shine)" strokeWidth="2" />

      {/* Передня панель */}
      <rect x="54" y="132" width="412" height="104" rx="18" fill="url(#c-front)" />
      {/* Неоновий кант по периметру */}
      <rect
        x="54"
        y="132"
        width="412"
        height="104"
        rx="18"
        fill="none"
        stroke="url(#c-edge)"
        strokeWidth="2.5"
        filter="url(#c-glow)"
      />
      <path d="M96 92 L424 92 L466 132 M54 132 L96 92" fill="none" stroke="url(#c-edge)" strokeWidth="2" opacity=".8" filter="url(#c-glow)" />

      {/* Світлова смуга */}
      <rect x="92" y="180" width="336" height="5" rx="2.5" fill="#00D4FF" filter="url(#c-glow)" className="animate-pulse-glow" />

      {/* Слот для диска та порти */}
      <rect x="92" y="153" width="150" height="4" rx="2" fill="#05070D" />
      <rect x="92" y="207" width="16" height="8" rx="2" fill="#05070D" stroke="#00D4FF" strokeOpacity=".5" />
      <rect x="114" y="207" width="16" height="8" rx="2" fill="#05070D" stroke="#00D4FF" strokeOpacity=".5" />

      {/* Кнопка живлення */}
      <circle cx="420" cy="155" r="7" fill="#05070D" stroke="#00D4FF" strokeWidth="2" filter="url(#c-glow)" />
      <circle cx="420" cy="155" r="2.5" fill="#00D4FF" />

      {/* Ніжки */}
      <rect x="92" y="236" width="56" height="10" rx="4" fill="#0B0F19" stroke="#0070D1" strokeOpacity=".6" />
      <rect x="372" y="236" width="56" height="10" rx="4" fill="#0B0F19" stroke="#0070D1" strokeOpacity=".6" />
    </svg>
  );
}

export function GamepadSvg({ className = "" }: { className?: string }) {
  const body =
    "M150 80 C150 50 185 35 215 38 L305 38 C335 35 370 50 370 80 L392 160 C400 190 375 208 352 190 L322 155 C315 148 305 145 295 145 L225 145 C215 145 205 148 198 155 L168 190 C145 208 120 190 128 160 Z";
  return (
    <svg viewBox="100 20 320 200" className={className} role="img" aria-label="Бездротовий геймпад з неоновою підсвіткою">
      <defs>
        <linearGradient id="g-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A3550" />
          <stop offset=".55" stopColor="#141B2C" />
          <stop offset="1" stopColor="#0A0E18" />
        </linearGradient>
        <linearGradient id="g-edge" x1="0" x2="1">
          <stop offset="0" stopColor="#00D4FF" />
          <stop offset=".5" stopColor="#0070D1" />
          <stop offset="1" stopColor="#00D4FF" />
        </linearGradient>
        <radialGradient id="g-stick" cx=".4" cy=".35" r=".7">
          <stop offset="0" stopColor="#3A4766" />
          <stop offset="1" stopColor="#0B0F19" />
        </radialGradient>
        <filter id="g-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Корпус */}
      <path d={body} fill="url(#g-body)" />
      <path d={body} fill="none" stroke="url(#g-edge)" strokeWidth="2.5" filter="url(#g-glow)" />
      {/* Блік зверху */}
      <path d="M178 52 C200 44 320 44 342 52" stroke="#fff" strokeOpacity=".25" strokeWidth="2" fill="none" strokeLinecap="round" />

      {/* Курки */}
      <path d="M170 44 C176 30 205 26 222 32" stroke="#00D4FF" strokeWidth="5" strokeLinecap="round" fill="none" filter="url(#g-glow)" />
      <path d="M350 44 C344 30 315 26 298 32" stroke="#00D4FF" strokeWidth="5" strokeLinecap="round" fill="none" filter="url(#g-glow)" />

      {/* Центральна світлова смуга */}
      <rect x="236" y="56" width="48" height="5" rx="2.5" fill="#00D4FF" filter="url(#g-glow)" className="animate-pulse-glow" />
      <circle cx="245" cy="78" r="3" fill="#0070D1" />
      <circle cx="275" cy="78" r="3" fill="#0070D1" />

      {/* Хрестовина */}
      <g fill="#0B0F19" stroke="#00D4FF" strokeOpacity=".6" strokeWidth="1.2">
        <rect x="192" y="72" width="16" height="42" rx="4" />
        <rect x="179" y="85" width="42" height="16" rx="4" />
      </g>

      {/* Кнопки дій — неонові точки */}
      {[
        [328, 72],
        [346, 90],
        [328, 108],
        [310, 90],
      ].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r="8.5" fill="#0B0F19" stroke="#00D4FF" strokeOpacity=".7" strokeWidth="1.5" />
          <circle cx={cx} cy={cy} r="3" fill="#00D4FF" filter="url(#g-glow)" />
        </g>
      ))}

      {/* Стіки */}
      {[230, 290].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="120" r="17" fill="#05070D" stroke="#0070D1" strokeWidth="1.5" />
          <circle cx={cx} cy="120" r="12" fill="url(#g-stick)" stroke="#00D4FF" strokeOpacity=".5" />
        </g>
      ))}
    </svg>
  );
}
