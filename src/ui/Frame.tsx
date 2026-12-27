// Portrait frames, one per rarity. Each tier keeps the ornaments of the one below and adds its own.
// Drawn in a 120 unit square whose inner 100 units cover the portrait.
const tiers = [
  { metal: ['#eef0f2', '#8d939c', '#3d424b'], gem: ['#ffffff', '#9aa3b0'], enamel: '#59606c' },
  { metal: ['#f3d9a8', '#a8703a', '#452512'], gem: ['#d3ffd9', '#219a53'], enamel: '#1f6b43' },
  { metal: ['#ffffff', '#93a9c4', '#33435e'], gem: ['#d5f1ff', '#1c78de'], enamel: '#1b56a5' },
  { metal: ['#fff0b8', '#cf9440', '#5c3010'], gem: ['#f6dcff', '#9130e6'], enamel: '#6a24b0' },
  { metal: ['#fffbd6', '#f2b431', '#7d4008'], gem: ['#fff3c4', '#ff8a00'], enamel: '#b4540a' },
  { metal: ['#ffe2b0', '#d9622c', '#54091a'], gem: ['#ffd0c4', '#f0132f'], enamel: '#9c0c26' },
  { metal: ['#ffffff', '#a5e6ef', '#3a63a8'], gem: ['#ffffff', '#1fd3e8'], enamel: '#157fa6' },
]
const corners = [0, 90, 180, 270]
const band = 'M20 10H100L110 20V100L100 110H20L10 100V20Z'

export function FrameDefs() {
  return (
    <svg className="framedefs" aria-hidden="true">
      <defs>
        {tiers.map(({ metal, gem }, i) => (
          <g key={i}>
            <linearGradient
              id={'metal' + i}
              gradientUnits="userSpaceOnUse"
              x1="10"
              y1="0"
              x2="80"
              y2="120"
            >
              {[metal[0], metal[1], metal[2], metal[1], metal[0], metal[1], metal[2]].map((color, k) => (
                <stop key={k} offset={k / 6} stopColor={color} />
              ))}
            </linearGradient>
            <radialGradient id={'gem' + i} cx="38%" cy="28%" r="80%">
              <stop offset="0" stopColor={gem[0]} />
              <stop offset="0.6" stopColor={gem[1]} />
              <stop offset="1" stopColor="#12081c" />
            </radialGradient>
          </g>
        ))}
      </defs>
    </svg>
  )
}
export function Frame({ tier }: { tier: number }) {
  const metal = 'url(#metal' + tier + ')',
    gem = 'url(#gem' + tier + ')',
    { enamel } = tiers[tier]
  const mirrored = (d: string, key?: string) =>
    ['', 'matrix(-1 0 0 1 120 0)'].map((transform) => (
      <path key={key + transform} d={d} transform={transform} />
    ))
  return (
    <svg className={'frame frame' + tier} viewBox="0 0 120 120" aria-hidden="true">
      {tier === 6 && (
        <g className="halo" fill="none" stroke="#c9fbff" strokeWidth="1.2">
          <circle cx="60" cy="60" r="68" strokeDasharray="2 5" />
          {Array.from({ length: 16 }, (_, i) => (
            <path
              key={i}
              d="M60 -4L62 -13L60 -19L58 -13Z"
              fill="#e8ffff"
              transform={'rotate(' + i * 22.5 + ' 60 60)'}
            />
          ))}
        </g>
      )}
      <g fill={metal} stroke="#1b0d10" strokeWidth="1.3" strokeLinejoin="round">
        {/* Feathered wings */}
        {tier >= 4 && (
          <>
            {mirrored(
              'M12 78C-4 72 -13 58 -12 38C-7 48 -1 52 6 54C-2 46 -6 36 -4 24C1 36 7 41 12 44Z',
              'wing',
            )}
            {mirrored('M12 84C2 84 -6 79 -10 69C-3 74 4 74 12 72Z', 'plume')}
          </>
        )}
        {/* Flame horns */}
        {tier === 5 &&
          corners.map((r) => (
            <path
              key={r}
              transform={'rotate(' + r + ' 60 60)'}
              d="M28 8C16 6 6 0 3 -11C-2 -5 -2 1 1 6C-6 3 -12 -3 -13 -12C-17 4 -8 19 8 28Z"
            />
          ))}
        <path d={band} fill="none" stroke="#1b0d10" strokeWidth={tier < 2 ? 9 : 12} />
        <path d={band} fill="none" stroke={metal} strokeWidth={tier < 2 ? 6.5 : 9.5} />
        {tier >= 1 && <path d={band} fill="none" stroke="#1b0d10" strokeWidth="3.8" />}
        {tier >= 1 && <path d={band} fill="none" stroke={enamel} strokeWidth="2.6" />}
        {corners.map((r) => (
          <g key={r} transform={'rotate(' + r + ' 60 60)'}>
            {tier < 2 ? (
              <path d="M7 30L7 17L17 7L30 7L24 14L19 14L14 19L14 24Z" />
            ) : (
              <>
                <path d="M1 1L17 5Q33 2 46 9Q33 10 27 16Q19 15 18 18Q15 19 16 27Q10 33 9 46Q2 33 5 17Z" />
                {tier >= 3 && <path d="M30 6Q38 -4 48 2Q42 1 41 7ZM6 30Q-4 38 2 48Q1 42 7 41Z" />}
              </>
            )}
            <circle cx="14.5" cy="14.5" r={tier < 2 ? 2.6 : 4.6} fill={tier ? gem : metal} />
          </g>
        ))}
        {/* Crest */}
        {tier >= 2 && mirrored('M54 14Q44 15 36 8Q43 9 47 5Q51 1 58 4V14Z', 'crest')}
        {tier >= 4 && <path d="M41 5L36 -11L48 -4L60 -19L72 -4L84 -11L79 5Q60 -1 41 5Z" />}
        {tier >= 4 &&
          [
            [36, -12, 2.4],
            [60, -20, 3.2],
            [84, -12, 2.4],
          ].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={gem} />)}
        {tier >= 2 && (
          <path className="jewel" d="M60 -2L69 8L60 19L51 8Z" fill={gem} strokeWidth="1.8" />
        )}
        {tier >= 3 && <path d="M60 1L65 7L60 8L55 7Z" fill="#fffc" stroke="none" />}
      </g>
    </svg>
  )
}
