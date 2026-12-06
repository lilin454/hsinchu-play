import type { GameId } from '../stores/useStore'

/** Original SVG key art for each game poster (no emoji, no external images). */
function Defs({ id, a, b }: { id: string; a: string; b: string }) {
  return (
    <defs>
      <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={a} />
        <stop offset="1" stopColor={b} />
      </linearGradient>
      <radialGradient id={`ball-${id}`} cx="0.38" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#f6d6a8" />
        <stop offset="0.6" stopColor="#e1b383" />
        <stop offset="1" stopColor="#b9854f" />
      </radialGradient>
    </defs>
  )
}

const Rider = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-9" y="-6" width="18" height="22" rx="8" fill="#2ea4e0" />
    <circle cx="0" cy="-14" r="9" fill="#fad2b4" />
    <path d="M-10 -16a10 10 0 0120 0z" fill="#ff7a2f" />
    <rect x="-8" y="-15" width="16" height="4" rx="2" fill="#1c2b3a" />
    <path d="M-9 -3q-12 4-20 0 6 6 20 4z" fill="#ffcb4f" />
  </g>
)

const Meatball = ({ id, x, y, r }: { id: string; x: number; y: number; r: number }) => (
  <g>
    <ellipse cx={x} cy={y + r * 0.95} rx={r * 1.1} ry={r * 0.18} fill="rgba(0,0,0,.22)" />
    <circle cx={x} cy={y} r={r} fill={`url(#ball-${id})`} />
    {[...Array(14)].map((_, i) => (
      <circle key={i} cx={x + Math.cos(i * 2.4) * r * 0.62} cy={y + Math.sin(i * 1.7) * r * 0.55} r={r * 0.05} fill="rgba(140,90,50,.45)" />
    ))}
    <circle cx={x} cy={y} r={r * 1.07} fill="none" stroke="#dbe5ec" strokeWidth={r * 0.07} strokeDasharray={`${r * 2.2} ${r * 0.5}`} />
  </g>
)

function Driving() {
  const id = 'drv'
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
      <Defs id={id} a="#5fc3f2" b="#d6f0fb" />
      <rect width="320" height="200" fill={`url(#sky-${id})`} />
      <circle cx="262" cy="42" r="22" fill="#fff4bd" opacity=".9" />
      <path d="M0 120l50-34 40 24 60-48 70 52 60-30 40 20v76H0z" fill="#9fdcc4" />
      <path d="M0 200V132q80-14 160-6t160-10v84z" fill="#6fbf88" />
      <path d="M-20 200L120 118h80L350 200z" fill="#33414f" />
      <path d="M160 118l-6 82M166 118l10 82" stroke="#ffd25e" strokeWidth="3" strokeDasharray="10 12" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${108 + i * 52} ${142 + i * 8}) scale(${0.7 + i * 0.25})`}>
          <path d="M0 0l7 22H-7z" fill="#ff7a2f" />
          <rect x="-4" y="9" width="8" height="4" fill="#fff" />
        </g>
      ))}
      <Meatball id={id} x={168} y={150} r={30} />
      <Rider x={168} y={104} s={1.15} />
      <g stroke="#fff" strokeWidth="2" opacity=".7" strokeLinecap="round">
        <path d="M20 40h40M40 58h50M250 80h46M270 98h30" />
      </g>
    </svg>
  )
}

function Bus() {
  const id = 'bus'
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
      <Defs id={id} a="#ffd88a" b="#fff1d0" />
      <rect width="320" height="200" fill={`url(#sky-${id})`} />
      <g opacity=".9">
        <rect x="14" y="62" width="44" height="90" fill="#e6a981" />
        <rect x="64" y="40" width="40" height="112" fill="#c8553d" />
        <rect x="224" y="52" width="46" height="100" fill="#d9a441" />
        <rect x="276" y="76" width="40" height="76" fill="#7b5ea7" />
        {[0, 1, 2, 3, 4].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={72 + c * 16} y={50 + r * 18} width="9" height="9" fill="#ffe9a8" />))}
      </g>
      <rect y="148" width="320" height="52" fill="#3a4654" />
      <path d="M0 176h320" stroke="#ffd25e" strokeWidth="3" strokeDasharray="14 12" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${34 + i * 96} 106)`}>
          <rect x="0" y="0" width="92" height="42" rx="12" fill="#fff4d8" stroke="#e8d8b0" />
          <rect x="6" y="6" width="80" height="16" rx="6" fill="#25465f" />
          {[0, 1, 2, 3].map((w) => (
            <rect key={w} x={10 + w * 19} y="9" width="14" height="10" rx="3" fill="#7fc8ee" />
          ))}
          <path d="M0 30q12-8 24 0t24 0 24 0 20 0" stroke="#ffb82e" strokeWidth="4" fill="none" />
          <rect x="0" y="36" width="92" height="6" fill="#ff7a2f" />
          <circle cx="20" cy="44" r="7" fill="#1d2733" />
          <circle cx="72" cy="44" r="7" fill="#1d2733" />
        </g>
      ))}
      <g transform="translate(262 82)">
        <path d="M0 0a20 12 0 0040 0z" fill="#ff7a2f" />
        <path d="M6 0q14-14 28 0" stroke="#ffd25e" strokeWidth="4" fill="none" />
        <path d="M28 -20l10-24M34 -18l10-22" stroke="#7a4a28" strokeWidth="3" />
      </g>
      <circle cx="26" cy="146" r="4" fill="#2ea4e0" />
      <rect x="25" y="150" width="2" height="28" fill="#2ea4e0" />
    </svg>
  )
}

function Wind() {
  const id = 'wnd'
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
      <Defs id={id} a="#2ea4e0" b="#bfe9fb" />
      <rect width="320" height="200" fill={`url(#sky-${id})`} />
      {[[40, 34, 26], [120, 60, 20], [250, 36, 30]].map(([x, y, r], i) => (
        <g key={i} fill="#fff" opacity=".85">
          <ellipse cx={x} cy={y} rx={r * 1.6} ry={r * 0.5} />
          <ellipse cx={x + r * 0.7} cy={y - r * 0.3} rx={r} ry={r * 0.5} />
        </g>
      ))}
      <path d="M0 150q80-14 160-4t160-8v62H0z" fill="#19b5a5" />
      <path d="M0 176q60-10 120-2t110 0 90-6v32H0z" fill="#efe2c1" />
      {[60, 150, 250].map((x, i) => (
        <g key={i} transform={`translate(${x} ${140 - i * 4})`}>
          <rect x="-1.5" y="-40" width="3" height="40" fill="#f2f5f7" />
          <g className="spin" transform="translate(0 -40)">
            <path d="M0 0l-3-24h6zM0 0l21 12-4 5zM0 0l-21 12 4 5z" fill="#fff" />
          </g>
        </g>
      ))}
      <g transform="translate(190 76) rotate(-18)">
        <path d="M0 -34l30 26-30 10-30-10z" fill="#ff7a2f" />
        <path d="M0 -34l30 26-30 10z" fill="#ffcb4f" />
        <path d="M0 2q-6 18 6 30t-4 30" stroke="#2ea4e0" strokeWidth="3" fill="none" />
        {[0, 1, 2].map((i) => (
          <rect key={i} x={-4 + (i % 2) * 6} y={14 + i * 14} width="10" height="6" rx="2" fill={['#ff7a2f', '#fff', '#2ea4e0'][i]} />
        ))}
      </g>
      <g stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".9">
        <path d="M20 90h70a8 8 0 100-8M30 110h110a10 10 0 11-10 10M230 120h60a7 7 0 10-7-7" />
      </g>
    </svg>
  )
}

function Food() {
  const id = 'fd'
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
      <Defs id={id} a="#ffb26b" b="#ffe3b8" />
      <rect width="320" height="200" fill={`url(#sky-${id})`} />
      <rect x="0" y="0" width="320" height="62" fill="#c8553d" />
      {[...Array(9)].map((_, i) => (
        <rect key={i} x={i * 36} y="0" width="18" height="62" fill="#e07a54" />
      ))}
      <path d="M0 62q20 14 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v-8H0z" fill="#ffcb4f" />
      <rect y="150" width="320" height="50" fill="#8a5a36" />
      <rect y="146" width="320" height="10" fill="#b17a4d" />
      {/* pot */}
      <g transform="translate(70 100)">
        <path d="M-40 0h80v36a14 14 0 01-14 14h-52a14 14 0 01-14-14z" fill="#8fa3b3" />
        <ellipse cx="0" cy="0" rx="40" ry="9" fill="#dbe5ec" />
        <ellipse cx="0" cy="1" rx="34" ry="6" fill="#e9b45c" />
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={-14 + i * 14} cy="-2" r="6" fill="#e1b383" stroke="#b9854f" />
        ))}
        <path d="M-20 -14q-6-12 0-22M0 -14q-6-12 0-22M20 -14q-6-12 0-22" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" fill="none" />
      </g>
      {/* bowl */}
      <g transform="translate(206 112)">
        <path d="M-52 0h104a52 44 0 01-104 0z" fill="#fff" stroke="#2ea4e0" strokeWidth="4" />
        <path d="M-52 10h104" stroke="#2ea4e0" strokeWidth="4" />
        <ellipse cx="0" cy="0" rx="50" ry="9" fill="#ffd25e" />
        {[...Array(8)].map((_, i) => (
          <path key={i} d={`M${-40 + i * 11} 0q6 -12 12 0`} stroke="#fff3c4" strokeWidth="4" fill="none" />
        ))}
        <circle cx="-20" cy="-4" r="9" fill="#e1b383" stroke="#b9854f" />
        <path d="M18 -4l8-10 6 6z" fill="#4c9a52" />
        <path d="M-6 -8l40-48M2 -8l42-46" stroke="#7a4a28" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  )
}

function Bounce() {
  const id = 'bnc'
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
      <Defs id={id} a="#f6a6c1" b="#ffe9c9" />
      <rect width="320" height="200" fill={`url(#sky-${id})`} />
      <path d="M0 134l50-30 36 18 46-38 60 40 62-34 66 36v70H0z" fill="#d8a6d0" opacity=".7" />
      <path d="M0 170h110l50-24 50 24h110v30H0z" fill="#6b8f5a" />
      <path d="M0 170h110l50-24 50 24" stroke="#4c6f3c" strokeWidth="4" fill="none" />
      <rect x="132" y="148" width="56" height="9" rx="4" fill="#ff7a2f" />
      <path d="M40 160q40-120 90-8" stroke="#fff" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
      <path d="M150 60q36-30 60 70" stroke="#fff" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
      <Meatball id={id} x={160} y={52} r={22} />
      <ellipse cx="160" cy="166" rx="26" ry="5" fill="rgba(0,0,0,.18)" />
      <Meatball id={id} x={44} y={150} r={14} />
      <g transform="translate(258 150)">
        <path d="M0 0h50a25 25 0 01-50 0z" fill="#fff" stroke="#2ea4e0" strokeWidth="3" />
        <ellipse cx="25" cy="0" rx="24" ry="5" fill="#ffd25e" />
      </g>
    </svg>
  )
}

function Kite() {
  const id = 'kt'
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
      <Defs id={id} a="#19b5a5" b="#c8f3ea" />
      <rect width="320" height="200" fill={`url(#sky-${id})`} />
      <rect y="132" width="320" height="68" fill="#2e8fc7" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M0 ${146 + i * 14}q20-8 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0`} stroke="#bfe9fb" strokeWidth="3" fill="none" opacity={0.7 - i * 0.12} />
      ))}
      <path d="M0 132q60-10 130-4l30 14H0z" fill="#efe2c1" />
      <g transform="translate(236 96)">
        <rect x="-20" y="12" width="40" height="22" rx="4" fill="#fff" />
        <path d="M-24 12l24-14 24 14z" fill="#e05a3a" />
      </g>
      {[
        [76, 60, '#ff7a2f', '#ffcb4f', -14],
        [158, 36, '#2ea4e0', '#fff', 8],
        [240, 62, '#e86a92', '#ffcb4f', 20],
      ].map(([x, y, c1, c2, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M0 -20l26 20-26 12-26-12z" fill={c1 as string} />
          <path d="M0 -20l26 20-26 12z" fill={c2 as string} />
          <path d="M0 -8q-6 14 4 26t-4 24t6 22" stroke="#fff" strokeWidth="3" fill="none" />
          {[0, 1, 2].map((k) => (
            <rect key={k} x={-5 + (k % 2) * 7} y={20 + k * 12} width="9" height="5" rx="2" fill={['#fff', '#ff7a2f', '#ffcb4f'][k]} />
          ))}
        </g>
      ))}
    </svg>
  )
}

export function GameArt({ id }: { id: GameId }) {
  switch (id) {
    case 'driving':
      return <Driving />
    case 'bus':
      return <Bus />
    case 'wind':
      return <Wind />
    case 'food':
      return <Food />
    case 'bounce':
      return <Bounce />
    case 'kite':
      return <Kite />
  }
}
