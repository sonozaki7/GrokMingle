import { useId } from 'react'

// Clip only the outside of each 184 × 186 source tile. The light-colored eyes
// stay opaque, even on the cobblestones or a patterned banner.
const outlines = [
  'M92 12a80 80 0 1 0 0 160a80 80 0 1 0 0-160',
  'M12 94C12 58 55 20 96 20C138 20 171 61 171 99C171 139 143 164 105 164C59 164 12 140 12 94Z',
  'M92 12C157 12 171 27 171 92S157 171 92 171S12 157 12 92S27 12 92 12Z',
  'M64 41H120a51 51 0 0 1 0 102H64a51 51 0 0 1 0-102',
  'M66 42Q92 -3 117 42L162 121Q187 164 137 164H46Q-4 164 21 121Z',
  'M79 16Q92 9 104 16L151 43Q164 50 164 65V119Q164 134 151 141L104 168Q92 175 79 168L32 141Q20 134 20 119V65Q20 50 32 43Z',
  'M34 74C34 30 76 16 105 40C132 29 157 50 154 79C187 102 167 154 122 143Q95 167 62 144C15 157 -7 96 34 74Z',
  'M83 18Q92 7 100 18L140 67A63 63 0 1 1 43 67Z',
]

export default function Bot({ kind, x, y }: { kind: number; x?: number; y?: number }) {
  const clip = useId()
  const onBanner = x !== undefined
  return (
    <svg
      className={onBanner ? undefined : 'bot'}
      viewBox="0 0 184 186"
      x={x}
      y={y}
      width={onBanner ? 26 : 184}
      height={onBanner ? 26 : 186}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clip}>
          <path d={outlines[kind]} />
        </clipPath>
      </defs>
      <image
        href={'/grok-bot/icon-' + kind + '.png'}
        width="184"
        height="186"
        clipPath={'url(#' + clip + ')'}
      />
    </svg>
  )
}
