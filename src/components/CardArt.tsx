/** Original glyph illustrations for Explorer Cards (used when no photo is available). */
const glyph = (id: string) => {
  switch (id) {
    case 'jiujiang-wind':
      return <path d="M10 26h34a7 7 0 10-7-7M10 36h46a8 8 0 11-8 8M10 46h22" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
    case 'rice-noodle':
      return (
        <g fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round">
          <path d="M10 32h44a22 20 0 01-44 0z" fill="rgba(255,255,255,.25)" />
          <path d="M18 28q4-8 8 0t8 0 8 0M24 20q3-6 6 0" />
        </g>
      )
    case 'gongwan':
      return (
        <g>
          <circle cx="32" cy="32" r="17" fill="#fff" opacity=".92" />
          {[[26, 26], [37, 30], [30, 38], [40, 40], [25, 35]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1.8" fill="#b9854f" />
          ))}
        </g>
      )
    case 'zhuqian-city':
    case 'yingxi-gate':
      return (
        <g fill="#fff">
          <path d="M8 52V34h48v18zM6 34l26-14 26 14z" />
          <path d="M26 52v-12a6 6 0 0112 0v12z" fill="rgba(0,0,0,.28)" />
          <path d="M14 20h36l-4-8H18z" opacity=".85" />
        </g>
      )
    case 'city-god-temple':
      return (
        <g fill="#fff">
          <path d="M6 28q26-14 52 0l-4 6H10zM14 34h36v18H14z" />
          <path d="M22 22q10-12 20 0" stroke="#fff" strokeWidth="3" fill="none" />
          <rect x="28" y="40" width="8" height="12" fill="rgba(0,0,0,.28)" />
        </g>
      )
    case 'hsinchu-station':
      return (
        <g fill="#fff">
          <path d="M8 52V30h48v22zM22 30V16l10-6 10 6v14z" />
          <circle cx="32" cy="22" r="4" fill="rgba(0,0,0,.28)" />
          <path d="M8 56h48" stroke="#fff" strokeWidth="3" />
        </g>
      )
    case 'east-market':
      return (
        <g fill="#fff">
          <path d="M8 26h48l-4 10H12z" />
          <path d="M12 36v16h40V36" opacity=".9" />
          <path d="M20 26l-2 10M32 26v10M44 26l2 10" stroke="rgba(0,0,0,.25)" strokeWidth="3" />
        </g>
      )
    case 'hsinchu-park':
      return (
        <g fill="#fff">
          <circle cx="24" cy="26" r="12" />
          <circle cx="42" cy="30" r="9" opacity=".85" />
          <rect x="22" y="36" width="4" height="16" />
          <rect x="40" y="36" width="4" height="14" />
        </g>
      )
    case 'hsinchu-zoo':
      return (
        <g fill="#fff">
          <path d="M14 44q0-18 18-18t18 18z" />
          <circle cx="20" cy="22" r="5" />
          <circle cx="44" cy="22" r="5" />
          <circle cx="27" cy="37" r="2.2" fill="rgba(0,0,0,.4)" />
          <circle cx="37" cy="37" r="2.2" fill="rgba(0,0,0,.4)" />
        </g>
      )
    case 'glass-museum':
      return (
        <g fill="#fff">
          <path d="M22 10h20l-4 16q8 6 4 22H22q-4-16 4-22z" opacity=".92" />
          <path d="M26 40q6 4 12 0" stroke="rgba(0,0,0,.28)" strokeWidth="3" fill="none" />
        </g>
      )
    case 'eighteen-peaks':
      return (
        <g fill="#fff">
          <path d="M4 52l16-26 10 14 10-22 20 34z" />
        </g>
      )
    case 'nanliao-harbor':
      return (
        <g fill="#fff">
          <path d="M8 40h48l-8 12H16z" />
          <path d="M30 40V14l16 22z" opacity=".9" />
          <path d="M4 56q8-6 14 0t14 0 14 0 14 0" stroke="#fff" strokeWidth="3" fill="none" />
        </g>
      )
    case 'coast-17km':
      return (
        <g stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M8 22q12-8 24 0t24 0M8 34q12-8 24 0t24 0M8 46q12-8 24 0t24 0" />
        </g>
      )
    case 'siangshan-wetland':
      return (
        <g fill="#fff">
          <path d="M8 46q24-8 48 0v8H8z" opacity=".85" />
          <path d="M20 46c0-14 3-22 6-30M32 46c0-12 0-20 2-28M44 46c0-14-2-20-5-26" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </g>
      )
    case 'green-grass-lake':
      return (
        <g fill="#fff">
          <ellipse cx="32" cy="38" rx="24" ry="10" opacity=".9" />
          <path d="M8 38q10-18 24-6 14-12 24 6z" opacity=".7" />
        </g>
      )
    default:
      return <circle cx="32" cy="32" r="14" fill="#fff" />
  }
}

export function CardArt({ id, size = 56, color = '#2EA4E0' }: { id: string; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" style={{ flex: 'none', borderRadius: size * 0.28, background: color }} aria-hidden="true">
      {glyph(id)}
    </svg>
  )
}
