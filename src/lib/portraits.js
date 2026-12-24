const PALETTES = [
  { bg: '#b9c4b2', shirt: '#3d5a4c', hair: '#6f6a63', skin: '#e3b28f' },
  { bg: '#d8b4a0', shirt: '#8f5a4a', hair: '#5a3626', skin: '#efc3a0' },  // rose — warm
  { bg: '#c9b892', shirt: '#556b73', hair: '#3f3129', skin: '#d9a17c' },  // arthur
  { bg: '#c7b5c9', shirt: '#7a5468', hair: '#9a958d', skin: '#ecc0a0' },  // margaret/edward
  { bg: '#b7c6cf', shirt: '#c88a63', hair: '#7a4e34', skin: '#f0c5a4' },  // helen/james
  { bg: '#d6c3a0', shirt: '#8a5d3b', hair: '#4c3a2c', skin: '#e6b592' },  // thomas
  { bg: '#e0c1b5', shirt: '#a8644f', hair: '#3d2a22', skin: '#f1c8a8' },  // clara/emma
  { bg: '#c2d0c4', shirt: '#4c6b7a', hair: '#6a4a30', skin: '#e9bd98' },  // oliver/noah
]

function svgUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`
}

function portraitSvg({ bg, shirt, hair, skin }, variant = 0) {
  const longHair =
    variant === 1
      ? `<path d="M25 47c-2-15 6-26 19-26 14 0 21 11 19 26 1 10 0 20-3 27h-7c2-8 3-17 2-25-7-2-13-6-17-11-3 4-8 8-11 11-1 8 0 17 2 25h-7c-3-7-4-17-2-27Z" fill="${hair}"/>`
      : ''
  const shortHair =
    variant === 0
      ? `<path d="M26 44c0-13 8-22 19-22 12 0 20 8 20 21-2-5-5-8-8-10-6 4-15 5-22 4-3 2-6 4-9 7Z" fill="${hair}"/>`
      : ''
  const bun =
    variant === 2
      ? `<circle cx="63" cy="29" r="8" fill="${hair}"/>
         <path d="M26 45c0-14 8-23 19-23 12 0 20 8 20 22-3-5-7-8-11-9-5 3-12 4-18 3-4 2-7 4-10 7Z" fill="${hair}"/>`
      : ''
  const glasses =
    variant === 1
      ? `<g fill="none" stroke="#3a2f28" stroke-width="1.5" opacity=".75">
           <circle cx="37" cy="48" r="4.6"/><circle cx="52" cy="48" r="4.6"/>
           <path d="M41.6 48h5.8M32.4 46l-3-1M56.6 46l3.4-1"/>
         </g>`
      : ''
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 104">
    <rect width="88" height="104" fill="${bg}"/>
    <circle cx="44" cy="46" r="35" fill="#ffffff" opacity=".16"/>
    <path d="M10 104c2-22 15-33 34-33s32 11 34 33Z" fill="${shirt}"/>
    <path d="M38 61c1 7 4 11 6 11s5-4 6-11Z" fill="${skin}"/>
    <path d="M38 64l6 8 6-8" fill="none" stroke="#ffffff" stroke-opacity=".25" stroke-width="1.5"/>
    <rect x="27" y="26" width="34" height="41" rx="17" fill="${skin}"/>
    ${longHair}${shortHair}${bun}
    <circle cx="37" cy="47" r="2" fill="#2e2520"/><circle cx="52" cy="47" r="2" fill="#2e2520"/>
    <path d="M40 56c3 2.6 7 2.6 9 0" fill="none" stroke="#8a4b3a" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="30.5" cy="52" r="3" fill="#d9806a" opacity=".32"/>
    <circle cx="58.5" cy="52" r="3" fill="#d9806a" opacity=".32"/>
    ${glasses}
  </svg>`)
}

export const PORTRAITS = {
  arthur: portraitSvg(PALETTES[2], 0),
  rose: portraitSvg(PALETTES[1], 1),
  edward: portraitSvg(PALETTES[3], 0),
  margaret: portraitSvg(PALETTES[3], 2),
  helen: portraitSvg(PALETTES[4], 2),
  david: portraitSvg(PALETTES[7], 1),
  thomas: portraitSvg(PALETTES[5], 1),
  james: portraitSvg(PALETTES[4], 1),
  clara: portraitSvg(PALETTES[6], 2),
  sophie: portraitSvg(PALETTES[1], 2),
  emma: portraitSvg(PALETTES[6], 2),
  oliver: portraitSvg(PALETTES[0], 0),
  lily: portraitSvg(PALETTES[4], 2),
  noah: portraitSvg(PALETTES[7], 0),
}

export function portraitFor(name, seed = 0, variant = 0) {
  let h = 0
  for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 9973
  const n = h + seed * 7
  return portraitSvg(PALETTES[n % PALETTES.length], variant % 3)
}
