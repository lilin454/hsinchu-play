/** Original key visual for the home page: East Gate, rice-noodle bus, meatball knight, kite and the wind. */
export function HeroArt() {
  return (
    <svg viewBox="0 0 800 580" role="img" aria-label="Hsinchu illustration: East Gate, rice noodle bus, meatball knight and a kite" className="hero-svg">
      <defs>
        <radialGradient id="h-ball" cx="0.36" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#f8dcb2" />
          <stop offset="0.55" stopColor="#e1b383" />
          <stop offset="1" stopColor="#b3804a" />
        </radialGradient>
        <linearGradient id="h-hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd6c0" />
          <stop offset="1" stopColor="#bfe9d7" />
        </linearGradient>
        <linearGradient id="h-road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3d4b5a" />
          <stop offset="1" stopColor="#2a3744" />
        </linearGradient>
        <linearGradient id="h-roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a5d59" />
          <stop offset="1" stopColor="#2c3a37" />
        </linearGradient>
      </defs>

      {/* clouds */}
      <g className="h-cloud c1" fill="#fff" opacity=".92">
        <ellipse cx="120" cy="90" rx="62" ry="20" />
        <ellipse cx="160" cy="76" rx="44" ry="20" />
        <ellipse cx="96" cy="78" rx="30" ry="14" />
      </g>
      <g className="h-cloud c2" fill="#fff" opacity=".85">
        <ellipse cx="430" cy="52" rx="54" ry="15" />
        <ellipse cx="462" cy="42" rx="34" ry="15" />
      </g>
      <g className="h-cloud c3" fill="#fff" opacity=".8">
        <ellipse cx="690" cy="205" rx="48" ry="14" />
        <ellipse cx="716" cy="196" rx="30" ry="13" />
      </g>

      {/* distant hills + wind turbines */}
      <path d="M0 360q80-60 170-30t160-30 150 20 160-34 160 40v120H0z" fill="url(#h-hill)" />
      {[
        [560, 330, 0.8],
        [630, 316, 1],
        [715, 330, 0.7],
      ].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M-2 0L-1 -64h2l1 64z" fill="#f4f7f9" />
          <g className="h-spin" style={{ transformOrigin: '0px -64px', animationDuration: `${5 + i}s` }}>
            <path d="M0 -64l-3-34h6zM0 -64l30 18-3 5zM0 -64l-30 18 3 5z" fill="#fff" stroke="#dfe7ec" strokeWidth=".6" />
          </g>
        </g>
      ))}

      {/* East Gate */}
      <g transform="translate(-10 12)">
        <ellipse cx="270" cy="470" rx="190" ry="16" fill="rgba(31,51,71,.18)" />
        <path d="M118 470V318h304v152h-96v-60a56 56 0 00-112 0v60z" fill="#b79b7a" />
        <path d="M118 318h304v14H118z" fill="#9a8062" />
        {[...Array(11)].map((_, i) => (
          <rect key={i} x={122 + i * 27.6} y="300" width="18" height="20" fill="#b79b7a" />
        ))}
        {[...Array(6)].map((_, r) => (
          <path key={r} d={`M118 ${340 + r * 20}h304`} stroke="rgba(80,55,35,.18)" strokeWidth="2" />
        ))}
        <path d="M214 470v-60a56 56 0 01112 0v60" fill="#33261c" opacity=".55" />
        <rect x="152" y="234" width="236" height="66" fill="#a4402f" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={160 + i * 40} y="234" width="10" height="66" fill="#7a2a1f" />
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={176 + i * 40} y="250" width="20" height="30" rx="3" fill="#ffd98a" opacity=".85" />
        ))}
        <path d="M96 238q36 0 56-18l118-92 118 92q20 18 56 18v10H96z" fill="url(#h-roof)" />
        <path d="M132 224q138-70 276 0" stroke="#657a75" strokeWidth="3" fill="none" opacity=".7" />
        <circle cx="270" cy="118" r="7" fill="#d9a441" />
        <path d="M270 112v-12" stroke="#d9a441" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* road */}
      <rect y="468" width="800" height="112" fill="url(#h-road)" />
      <rect y="462" width="800" height="10" fill="#b7c2cc" />
      <path d="M0 528h800" stroke="#ffd25e" strokeWidth="5" strokeDasharray="34 26" />

      {/* rice noodle bus */}
      <g className="h-bus">
        <ellipse cx="610" cy="486" rx="190" ry="10" fill="rgba(0,0,0,.28)" />
        {[0, 1].map((i) => (
          <g key={i} transform={`translate(${440 + i * 112} 392)`}>
            <rect width="108" height="84" rx="20" fill="#fff4d8" stroke="#e9d9b0" strokeWidth="2" />
            <rect x="8" y="12" width="92" height="30" rx="9" fill="#25465f" />
            {[0, 1, 2].map((w) => (
              <rect key={w} x={13 + w * 30} y="16" width="25" height="22" rx="5" fill="#7fc8ee" />
            ))}
            <path d="M0 58q13-8 27 0t27 0 27 0 27 0" stroke="#ffb82e" strokeWidth="5" fill="none" />
            <path d="M0 68q13-8 27 0t27 0 27 0 27 0" stroke="#ffd25e" strokeWidth="5" fill="none" />
            <rect y="76" width="108" height="8" rx="3" fill="#ff7a2f" />
            <circle cx="26" cy="86" r="11" fill="#1d2733" />
            <circle cx="26" cy="86" r="4.5" fill="#d8dde2" />
            <circle cx="84" cy="86" r="11" fill="#1d2733" />
            <circle cx="84" cy="86" r="4.5" fill="#d8dde2" />
          </g>
        ))}
        <g transform="translate(664 380)">
          <path d="M0 14q0-14 14-14h74q14 0 20 14l12 30v40H0z" fill="#fff4d8" stroke="#e9d9b0" strokeWidth="2" />
          <path d="M70 12h32l14 32H70z" fill="#25465f" />
          <path d="M78 18h20l8 20H78z" fill="#7fc8ee" />
          <rect x="8" y="12" width="52" height="30" rx="8" fill="#25465f" />
          {[0, 1].map((w) => (
            <rect key={w} x={12 + w * 25} y="16" width="21" height="22" rx="5" fill="#7fc8ee" />
          ))}
          <path d="M0 58q13-8 27 0t27 0 27 0 27 0" stroke="#ffb82e" strokeWidth="5" fill="none" />
          <rect y="76" width="120" height="8" rx="3" fill="#ff7a2f" />
          <circle cx="30" cy="86" r="11" fill="#1d2733" />
          <circle cx="30" cy="86" r="4.5" fill="#d8dde2" />
          <circle cx="94" cy="86" r="11" fill="#1d2733" />
          <circle cx="94" cy="86" r="4.5" fill="#d8dde2" />
          <circle cx="116" cy="70" r="5" fill="#fff2b0" />
          {/* noodle-bowl roof sign */}
          <path d="M26 -2a26 16 0 0052 0z" fill="#ff7a2f" />
          <path d="M34 -2q18-16 36 0" stroke="#ffd25e" strokeWidth="5" fill="none" />
          <path d="M62 -12l16-34M70 -10l16-32" stroke="#7a4a28" strokeWidth="3.5" strokeLinecap="round" />
          <path className="steam" d="M42 -22q-6-10 0-20M54 -22q-6-10 0-20" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".85" />
        </g>
      </g>

      {/* kite string + kite */}
      <path className="h-string" d="M232 388Q420 280 612 118" stroke="#ffffff" strokeWidth="2.4" fill="none" opacity=".9" />
      <g className="h-kite">
        <g transform="translate(626 106) rotate(24)">
          <path d="M0 -56l44 40-44 22-44-22z" fill="#ff7a2f" />
          <path d="M0 -56l44 40-44 22z" fill="#ffcb4f" />
          <path d="M0 -56v68" stroke="#2b3b4f" strokeWidth="2" />
          <path d="M0 8q-12 26 6 44t-8 44t10 40" stroke="#2ea4e0" strokeWidth="4" fill="none" />
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(${i % 2 ? 6 : -6} ${30 + i * 26}) rotate(${i % 2 ? 24 : -24})`}>
              <rect x="-7" y="-4" width="16" height="8" rx="3" fill={['#fff', '#ff7a2f', '#2ea4e0', '#ffcb4f'][i]} />
            </g>
          ))}
        </g>
      </g>

      {/* meatball knight */}
      <g className="h-knight">
        <ellipse cx="226" cy="520" rx="78" ry="11" fill="rgba(0,0,0,.28)" />
        <g transform="translate(226 450)">
          <g className="h-roll">
            <circle r="70" fill="url(#h-ball)" />
            {[...Array(30)].map((_, i) => (
              <circle key={i} cx={Math.cos(i * 2.399) * 52 * (0.35 + (i % 5) / 7)} cy={Math.sin(i * 1.713) * 50 * (0.35 + (i % 4) / 6)} r={1.8 + (i % 3)} fill="rgba(140,90,50,.38)" />
            ))}
          </g>
          <circle r="76" fill="none" stroke="#dbe5ec" strokeWidth="5" />
          <ellipse cx="-24" cy="-30" rx="22" ry="12" fill="rgba(255,255,255,.3)" transform="rotate(-30)" />
          {/* rider */}
          <g transform="translate(0 -78)">
            <rect x="-17" y="-8" width="34" height="42" rx="15" fill="#2ea4e0" />
            <path d="M-17 4q-36 14-62 0 22 16 62 14z" fill="#ffcb4f" className="h-scarf" />
            <circle cx="0" cy="-22" r="17" fill="#fad2b4" />
            <path d="M-19 -26a19 19 0 0138 0z" fill="#ff7a2f" />
            <rect x="-15" y="-27" width="30" height="8" rx="4" fill="#1c2b3a" />
            <rect x="-12" y="-25" width="24" height="3.5" rx="1.5" fill="#9fe3ff" />
            <path d="M12 6q18-6 30-26" stroke="#2ea4e0" strokeWidth="9" strokeLinecap="round" fill="none" />
            <circle cx="43" cy="-22" r="5" fill="#fad2b4" />
          </g>
        </g>
      </g>

      {/* wind ribbons */}
      <g fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round">
        <path className="h-wind w1" d="M20 170h160a16 16 0 10-16-16" />
        <path className="h-wind w2" d="M60 232h110a12 12 0 11-12 12" />
        <path className="h-wind w3" d="M480 150h160a14 14 0 10-14-14" />
        <path className="h-wind w4" d="M590 262h150a12 12 0 11-12 12" />
      </g>
    </svg>
  )
}
