/**
 * Оригінальна SVG-ілюстрація у стилі «неонового Маямі»: захід сонця,
 * силуети пальм, міський горизонт і неонова сітка над водою.
 * Використовується як фон карток GTA 6 (і як запасний варіант, якщо зображення не завантажилось).
 */

function Palm({ x, y, scale = 1, flip = false }: { x: number; y: number; scale?: number; flip?: boolean }) {
  const leaves = [-160, -130, -100, -70, -40, -15, 15];
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`} fill="#12021F">
      {/* Стовбур */}
      <path d="M-6 0 C-2 -80 10 -160 34 -230 L42 -228 C20 -160 10 -80 8 0 Z" />
      {/* Листя */}
      <g transform="translate(38 -230)">
        {leaves.map((a) => (
          <path key={a} transform={`rotate(${a})`} d="M0 0 Q48 -26 104 8 Q70 -2 52 4 Q30 -6 0 0 Z" />
        ))}
        <circle r="9" />
      </g>
    </g>
  );
}

export default function ViceSunset({ className = "" }: { className?: string }) {
  const sunStripes = [0, 1, 2, 3, 4, 5];
  return (
    <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="vs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12022A" />
          <stop offset=".35" stopColor="#4B0F7A" />
          <stop offset=".62" stopColor="#8A2BE2" />
          <stop offset=".8" stopColor="#FF2A85" />
          <stop offset="1" stopColor="#FF8A3D" />
        </linearGradient>
        <linearGradient id="vs-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE66D" />
          <stop offset=".55" stopColor="#FF8A3D" />
          <stop offset="1" stopColor="#FF2A85" />
        </linearGradient>
        <linearGradient id="vs-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A0845" />
          <stop offset="1" stopColor="#07010F" />
        </linearGradient>
        <mask id="vs-sun-mask">
          <rect width="800" height="450" fill="#fff" />
          {sunStripes.map((i) => (
            <rect key={i} x="0" y={232 + i * 13} width="800" height={2 + i * 1.4} fill="#000" />
          ))}
        </mask>
        <radialGradient id="vs-halo" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FF2A85" stopOpacity=".7" />
          <stop offset="1" stopColor="#FF2A85" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="800" height="450" fill="url(#vs-sky)" />

      {/* Зорі */}
      {Array.from({ length: 40 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 197) % 800}
          cy={(i * 53) % 170}
          r={i % 5 === 0 ? 1.6 : 0.9}
          fill="#fff"
          opacity={0.25 + ((i * 7) % 10) / 20}
        />
      ))}

      {/* Сонце */}
      <circle cx="400" cy="300" r="190" fill="url(#vs-halo)" />
      <circle cx="400" cy="300" r="120" fill="url(#vs-sun)" mask="url(#vs-sun-mask)" />

      {/* Міський горизонт */}
      <g fill="#1A0530">
        {[
          [150, 40],
          [175, 70],
          [205, 52],
          [228, 96],
          [258, 64],
          [520, 58],
          [548, 104],
          [580, 72],
          [612, 88],
          [642, 46],
        ].map(([x, h], i) => (
          <rect key={i} x={x} y={300 - h} width="26" height={h} />
        ))}
      </g>

      {/* Вода з неоновою сіткою */}
      <rect y="300" width="800" height="150" fill="url(#vs-sea)" />
      <g stroke="#00F5D4" strokeOpacity=".35" strokeWidth="1">
        {[306, 316, 332, 356, 390, 436].map((y) => (
          <line key={y} x1="0" x2="800" y1={y} y2={y} />
        ))}
        {Array.from({ length: 17 }, (_, i) => {
          const x = i * 50;
          return <line key={i} x1={400 + (x - 400) * 0.08} y1="300" x2={400 + (x - 400) * 2.4} y2="450" />;
        })}
      </g>
      {/* Відблиск сонця на воді */}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={340 + i * 6}
          y={310 + i * 18}
          width={120 - i * 12}
          height="3"
          rx="1.5"
          fill="#FF8A3D"
          opacity={0.6 - i * 0.1}
        />
      ))}
      <line x1="0" x2="800" y1="300" y2="300" stroke="#FF2A85" strokeWidth="2" opacity=".8" />

      {/* Пальми */}
      <Palm x={70} y={460} scale={1.25} />
      <Palm x={150} y={470} scale={0.85} />
      <Palm x={740} y={465} scale={1.2} flip />
      <Palm x={660} y={475} scale={0.75} flip />
    </svg>
  );
}
