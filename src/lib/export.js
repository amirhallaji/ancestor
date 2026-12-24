import frauncesUrl from '@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2?url'
import frauncesExtUrl from '@fontsource-variable/fraunces/files/fraunces-latin-ext-full-normal.woff2?url'
import dmSansUrl from '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url'
import dmSansExtUrl from '@fontsource-variable/dm-sans/files/dm-sans-latin-ext-wght-normal.woff2?url'
import vazirmatn400Url from '@fontsource/vazirmatn/files/vazirmatn-arabic-400-normal.woff2?url'
import vazirmatn600Url from '@fontsource/vazirmatn/files/vazirmatn-arabic-600-normal.woff2?url'
import vazirmatn700Url from '@fontsource/vazirmatn/files/vazirmatn-arabic-700-normal.woff2?url'
import { CARD_H, CARD_W, edgePath, layoutTree } from './layout.js'
import { fullName, initials, lifespan, personText } from './format.js'

const MARGIN = 32
const TITLE_H = 72
const MAX_DIM = 16384
const MAX_PIXELS = 64e6
const PAGE_LIMIT = 14400
const PX_TO_PT = 0.75

const BORDER = 1
const PAD_X = 8
const PAD_TOP = 8
const PAD_BOTTOM = 10
const NAME_BLOCK = 8 + 34
const META_BLOCK = 2 + 16
const PHOTO_W = CARD_W - BORDER * 2 - PAD_X * 2
const PHOTO_H = CARD_H - BORDER * 2 - PAD_TOP - PAD_BOTTOM - NAME_BLOCK - META_BLOCK
const NAME_TOP = BORDER + PAD_TOP + PHOTO_H + 8
const META_TOP = NAME_TOP + 34 + 2
const NAME_SIZE = 15
const NAME_LINE_H = NAME_SIZE * 1.13
const NAME_MAX_LINES = 2
const META_SIZE = 11.5
const META_LINE_H = META_SIZE * 1.5

const PAPER = '#f6f1e7'
const SURFACE = '#fffdf8'
const LINE = '#e3dacb'
const INK = '#2a2622'
const INK_MUTED = '#8b8174'
const EDGE = '#b9ac97'
const TERRACOTTA = '#c26b45'
const FALLBACK_BG = '#efe8da'
const FALLBACK_INK = '#7a6e5e'

const DISPLAY = 'Fraunces Variable'
const BODY = 'DM Sans Variable'
const PERSIAN = 'Vazirmatn'
const DISPLAY_STACK = `'${DISPLAY}', '${PERSIAN}', Georgia, serif`
const BODY_STACK = `'${BODY}', system-ui, sans-serif`
const PERSIAN_STACK = `'${PERSIAN}', '${BODY}', Tahoma, sans-serif`

const RANGE_LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const RANGE_LATIN_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF'
const RANGE_ARABIC =
  'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC'

const RTL_CHAR = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/
const LTR_CHAR = /[A-Za-z\u00C0-\u02AF\u0370-\u058F]/

function num(value) {
  return Math.round(value * 100) / 100
}

function xmlEsc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function isRtl(text) {
  for (const ch of String(text)) {
    if (RTL_CHAR.test(ch)) return true
    if (LTR_CHAR.test(ch)) return false
  }
  return false
}

function textEl(cls, x, y, text) {
  const dir = isRtl(text) ? ' direction="rtl"' : ''
  return `<text class="${cls}" x="${num(x)}" y="${num(y)}" text-anchor="middle"${dir}>${xmlEsc(text)}</text>`
}

// Text is painted onto the canvas separately (see paintText), because some engines
// (WebKit on iOS) will not load fonts inside an SVG image.

function bytesToBase64(buf) {
  const bytes = new Uint8Array(buf)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

const fontCache = new Map()

function fontDataUrl(url) {
  let entry = fontCache.get(url)
  if (!entry) {
    entry = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('font')
        return res.arrayBuffer()
      })
      .then((buf) => `data:font/woff2;base64,${bytesToBase64(buf)}`)
      .catch(() => {
        fontCache.delete(url)
        return null
      })
    fontCache.set(url, entry)
  }
  return entry
}

function createMeasurer() {
  const ctx = document.createElement('canvas').getContext('2d')
  return {
    width(text, font) {
      ctx.font = font
      return ctx.measureText(text).width
    },
    box(font, size) {
      ctx.font = font
      const m = ctx.measureText('M')
      return {
        ascent: m.fontBoundingBoxAscent || size * 0.8,
        descent: m.fontBoundingBoxDescent || size * 0.22,
      }
    },
  }
}

async function readyFonts(text, persian) {
  if (typeof document === 'undefined' || !document.fonts) return
  const sample = String(text || '').slice(0, 200) || 'Aa1'
  const specs = [
    `560 ${NAME_SIZE}px "${DISPLAY}"`,
    `500 34px "${DISPLAY}"`,
    `560 28px "${DISPLAY}"`,
    `400 ${META_SIZE}px "${BODY}"`,
    `700 9.5px "${BODY}"`,
  ]
  if (persian) {
    specs.push(
      `600 ${NAME_SIZE}px "${PERSIAN}"`,
      `600 34px "${PERSIAN}"`,
      `400 ${META_SIZE}px "${PERSIAN}"`,
      `700 9.5px "${PERSIAN}"`,
      `700 26px "${PERSIAN}"`,
    )
  }
  try {
    await Promise.allSettled(specs.map((spec) => document.fonts.load(spec, sample)))
  } catch {
    /* fonts stay as fallbacks */
  }
}

async function collectFontCss(text, persian) {
  const latinExt = /[\u0100-\u02AF\u1E00-\u1EFF]/.test(text)
  const faces = [
    [DISPLAY, '100 900', frauncesUrl, RANGE_LATIN],
    [BODY, '100 1000', dmSansUrl, RANGE_LATIN],
  ]
  if (latinExt) {
    faces.push([DISPLAY, '100 900', frauncesExtUrl, RANGE_LATIN_EXT])
    faces.push([BODY, '100 1000', dmSansExtUrl, RANGE_LATIN_EXT])
  }
  if (persian) {
    faces.push([PERSIAN, '400', vazirmatn400Url, RANGE_ARABIC])
    faces.push([PERSIAN, '600', vazirmatn600Url, RANGE_ARABIC])
    faces.push([PERSIAN, '700', vazirmatn700Url, RANGE_ARABIC])
  }
  const css = await Promise.all(
    faces.map(async ([family, weight, url, range]) => {
      const data = await fontDataUrl(url)
      if (!data) return ''
      return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};src:url(${data}) format('woff2');unicode-range:${range}}`
    }),
  )
  return css.join('')
}

function ellipsize(measure, text, font, maxWidth) {
  if (measure.width(text, font) <= maxWidth) return text
  let out = ''
  for (const ch of text) {
    if (measure.width(`${out}${ch}…`, font) > maxWidth) break
    out += ch
  }
  return `${out}…`
}

function clampLine(measure, text, font, maxWidth) {
  let chars = Array.from(text)
  while (chars.length > 1 && measure.width(`${chars.join('')}…`, font) > maxWidth) chars.pop()
  return `${chars.join('').trimEnd()}…`
}

function wrapLines(measure, text, font, maxWidth, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const pieces = []
  for (const word of words) {
    if (measure.width(word, font) <= maxWidth) {
      pieces.push(word)
      continue
    }
    let chunk = ''
    for (const ch of word) {
      if (chunk && measure.width(`${chunk}${ch}`, font) > maxWidth) {
        pieces.push(chunk)
        chunk = ch
      } else {
        chunk += ch
      }
    }
    if (chunk) pieces.push(chunk)
  }
  const lines = []
  let line = ''
  for (const piece of pieces) {
    const next = line ? `${line} ${piece}` : piece
    if (!line || measure.width(next, font) <= maxWidth) line = next
    else {
      lines.push(line)
      line = piece
    }
  }
  if (line) lines.push(line)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  kept[maxLines - 1] = clampLine(measure, kept[maxLines - 1], font, maxWidth)
  return kept
}

function calcScale(width, height, scale) {
  return Math.max(
    0.1,
    Math.min(scale, MAX_DIM / width, MAX_DIM / height, Math.sqrt(MAX_PIXELS / (width * height))),
  )
}

function exportSize(people, title) {
  const layout = layoutTree(people)
  const pad = layout.pad ?? 40
  const width = Math.max(1, layout.bounds.width - 2 * (pad - MARGIN))
  const height = Math.max(1, layout.bounds.height - 2 * (pad - MARGIN) + (title ? TITLE_H : 0))
  return { layout, pad, width, height }
}

export function exportDimensions(people, { scale = 3, title = false } = {}) {
  const { width, height } = exportSize(people, title)
  const effective = calcScale(width, height, scale)
  return {
    width,
    height,
    scale: effective,
    clamped: effective < scale - 0.01,
    pixelWidth: Math.round(width * effective),
    pixelHeight: Math.round(height * effective),
  }
}

function matrixValues(amount) {
  const sepia = [0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131]
  const m = sepia.map((v, i) => amount * v + (i % 4 === 0 ? 1 - amount : 0))
  return `${m[0]} ${m[1]} ${m[2]} 0 0 ${m[3]} ${m[4]} ${m[5]} 0 0 ${m[6]} ${m[7]} ${m[8]} 0 0 0 0 0 1 0`
}

const SEPIA_MATRIX = matrixValues(0.12)

async function buildTreeSvg(people, lang, { background = 'paper', title = '', inMemory = '' } = {}) {
  const fa = lang === 'fa'
  const { layout, pad, width, height } = exportSize(people, Boolean(title))
  const ox = MARGIN - pad
  const oy = ox + (title ? TITLE_H : 0)
  const byId = new Map(people.map((p) => [p.id, p]))

  const cards = layout.nodes
    .map((node, index) => {
      const person = byId.get(node.id)
      if (!person) return null
      return {
        index,
        x: node.x + ox,
        y: node.y + oy,
        person,
        name: fullName(person, lang),
        meta: lifespan(person, lang) || personText(person, 'occupation', lang) || '—',
        initials: person.photo ? '' : initials(person, lang),
        ribbon: person.deathDate && inMemory ? String(inMemory).toUpperCase() : '',
      }
    })
    .filter(Boolean)

  const allText = [title, ...cards.map((c) => `${c.name} ${c.meta} ${c.initials} ${c.ribbon}`)].join(' ')
  const persian = fa || /[\u0600-\u06FF]/.test(allText)
  await readyFonts(allText, persian)
  const measure = createMeasurer()
  const fontCss = await collectFontCss(allText, persian)

  const nameFont = fa ? `600 ${NAME_SIZE}px "${PERSIAN}"` : `560 ${NAME_SIZE}px "${DISPLAY}"`
  const metaFont = fa ? `400 ${META_SIZE}px "${PERSIAN}"` : `400 ${META_SIZE}px "${BODY}"`
  const initialsFont = fa ? `600 34px "${PERSIAN}"` : '500 34px "Fraunces Variable"'
  const ribbonFont = fa ? '700 9.5px "Vazirmatn"' : '700 9.5px "DM Sans Variable"'
  const titleSize = fa ? 26 : 28
  const titleFont = fa ? `700 ${titleSize}px "${PERSIAN}"` : `560 ${titleSize}px "${DISPLAY}"`

  const nameBox = measure.box(nameFont, NAME_SIZE)
  const metaBox = measure.box(metaFont, META_SIZE)
  const initialsBox = measure.box(initialsFont, 34)
  const ribbonBox = measure.box(ribbonFont, 9.5)
  const titleBox = measure.box(titleFont, titleSize)

  // Every text item is recorded so it can be painted natively onto the canvas.
  const textItems = []
  const addText = (text, x, base, font, size, fill, rtl, extra = '') => {
    const box = measure.box(font, size)
    textItems.push({ text, x, base, font, size, fill, rtl, ascent: box.ascent, descent: box.descent, extra })
  }

  const defs = [
    '<filter id="card-shadow" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#2a2622" flood-opacity=".09"/></filter>',
    `<filter id="deceased" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values=".65"/><feColorMatrix type="matrix" values="${SEPIA_MATRIX}"/></filter>`,
    `<radialGradient id="glow-gold" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${num(width * 0.15)} ${num(-height * 0.1)}) scale(1200 500)"><stop offset="0" stop-color="#c99a4b" stop-opacity=".11"/><stop offset=".6" stop-color="#c99a4b" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="glow-forest" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${num(width)} 0) scale(900 500)"><stop offset="0" stop-color="#2f4a3c" stop-opacity=".09"/><stop offset=".55" stop-color="#2f4a3c" stop-opacity="0"/></radialGradient>`,
    '<pattern id="paper-dots" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#5f574d" fill-opacity=".16"/></pattern>',
  ]
  const layer = []

  if (background === 'paper') {
    layer.push(`<rect width="${num(width)}" height="${num(height)}" fill="${PAPER}"/>`)
    layer.push(`<rect width="${num(width)}" height="${num(height)}" fill="url(#glow-gold)"/>`)
    layer.push(`<rect width="${num(width)}" height="${num(height)}" fill="url(#glow-forest)"/>`)
    layer.push(`<rect width="${num(width)}" height="${num(height)}" fill="url(#paper-dots)"/>`)
  }

  for (const link of layout.spouses || []) {
    layer.push(
      `<line x1="${num(link.x1 + ox)}" y1="${num(link.y + oy)}" x2="${num(link.x2 + ox)}" y2="${num(link.y + oy)}" stroke="${TERRACOTTA}" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" opacity=".7"/>`,
    )
  }
  for (const edge of layout.edges) {
    const e = {
      ...edge,
      fromX: edge.fromX + ox,
      toX: edge.toX + ox,
      fromY: edge.fromY + oy,
      toY: edge.toY + oy,
      midY: edge.midY + oy,
    }
    layer.push(
      `<path d="${edgePath(e)}" fill="none" stroke="${EDGE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    layer.push(
      `<circle cx="${num(e.fromX)}" cy="${num(e.fromY)}" r="2.5" fill="${EDGE}"/><circle cx="${num(e.toX)}" cy="${num(e.toY)}" r="2.5" fill="${EDGE}"/>`,
    )
  }

  const cardLayer = []
  for (const card of cards) {
    const { x, y, person, index } = card
    const px = x + BORDER + PAD_X
    const py = y + BORDER + PAD_TOP
    const centerX = x + CARD_W / 2
    cardLayer.push(
      `<g filter="url(#card-shadow)"><rect x="${num(x + 0.5)}" y="${num(y + 0.5)}" width="${CARD_W - 1}" height="${CARD_H - 1}" rx="15.5" fill="${SURFACE}" stroke="${LINE}"/></g>`,
    )
    cardLayer.push(
      `<rect x="${num(px)}" y="${num(py)}" width="${PHOTO_W}" height="${PHOTO_H}" rx="10" fill="${FALLBACK_BG}"/>`,
    )
    if (person.photo) {
      const clip = `ph${index}`
      defs.push(
        `<clipPath id="${clip}"><rect x="${num(px)}" y="${num(py)}" width="${PHOTO_W}" height="${PHOTO_H}" rx="10"/></clipPath>`,
      )
      const filter = person.deathDate ? ' filter="url(#deceased)"' : ''
      cardLayer.push(
        `<image x="${num(px)}" y="${num(py)}" width="${PHOTO_W}" height="${PHOTO_H}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clip})"${filter} xlink:href="${xmlEsc(person.photo)}"/>`,
      )
    } else {
      const gradient = `fb${index}`
      const cx = px + PHOTO_W / 2
      const cy = py + PHOTO_H / 2
      const dx = Math.sin((140 * Math.PI) / 180)
      const dy = -Math.cos((140 * Math.PI) / 180)
      const half = (PHOTO_W * Math.abs(dx) + PHOTO_H * Math.abs(dy)) / 2
      defs.push(
        `<linearGradient id="${gradient}" gradientUnits="userSpaceOnUse" x1="${num(cx - dx * half)}" y1="${num(cy - dy * half)}" x2="${num(cx + dx * half)}" y2="${num(cy + dy * half)}"><stop offset="0" stop-color="#e9e1d1"/><stop offset="1" stop-color="#d9ceb9"/></linearGradient>`,
      )
      cardLayer.push(
        `<rect x="${num(px)}" y="${num(py)}" width="${PHOTO_W}" height="${PHOTO_H}" rx="10" fill="url(#${gradient})"/>`,
      )
      if (card.initials) {
        const base = cy + (initialsBox.ascent - initialsBox.descent) / 2
        cardLayer.push(textEl(fa ? 'initials fa' : 'initials', centerX, base, card.initials))
        addText(card.initials, centerX, base, initialsFont, 34, FALLBACK_INK, fa)
      }
    }

    const lines = wrapLines(measure, card.name, nameFont, PHOTO_W, NAME_MAX_LINES)
    lines.forEach((line, i) => {
      const top = y + NAME_TOP + i * NAME_LINE_H
      const base = top + (NAME_LINE_H - nameBox.ascent - nameBox.descent) / 2 + nameBox.ascent
      cardLayer.push(textEl(fa ? 'name fa' : 'name', centerX, base, line))
      addText(line, centerX, base, nameFont, NAME_SIZE, INK, fa)
    })

    if (card.meta) {
      const metaText = ellipsize(measure, card.meta, metaFont, PHOTO_W)
      const base = y + META_TOP + (META_LINE_H - metaBox.ascent - metaBox.descent) / 2 + metaBox.ascent
      cardLayer.push(textEl(fa ? 'meta fa' : 'meta', centerX, base, metaText))
      addText(metaText, centerX, base, metaFont, META_SIZE, INK_MUTED, fa)
    }

    if (card.ribbon) {
      const ribbonW = measure.width(card.ribbon, ribbonFont) + card.ribbon.length * 0.76 + 14
      const ribbonH = 20
      const rx = fa ? px + PHOTO_W - 6 - ribbonW : px + 6
      const ry = py + PHOTO_H - 6 - ribbonH
      cardLayer.push(
        `<rect x="${num(rx)}" y="${num(ry)}" width="${num(ribbonW)}" height="${ribbonH}" rx="10" fill="#2a2622" fill-opacity=".78"/>`,
      )
      const base = ry + 3 + (14.25 - ribbonBox.ascent - ribbonBox.descent) / 2 + ribbonBox.ascent
      cardLayer.push(textEl(fa ? 'ribbon fa' : 'ribbon', rx + ribbonW / 2, base, card.ribbon))
      addText(card.ribbon, rx + ribbonW / 2, base, ribbonFont, 9.5, '#f4eddf', fa)
    }
  }

  const heading = []
  if (title) {
    let size = titleSize
    const maxTitleW = Math.max(120, width - MARGIN * 2)
    const titleW = measure.width(title, titleFont)
    if (titleW > maxTitleW) size = Math.max(13, Math.floor((size * maxTitleW) / titleW))
    const base = TITLE_H / 2 + (titleBox.ascent - titleBox.descent) / 2
    const style = size !== titleSize ? ` style="font-size:${size}px"` : ''
    const dir = isRtl(title) ? ' direction="rtl"' : ''
    heading.push(
      `<text class="title${fa ? ' fa' : ''}" x="${num(width / 2)}" y="${num(base)}" text-anchor="middle"${dir}${style}>${xmlEsc(title)}</text>`,
    )
    addText(title, width / 2, base, size === titleSize ? titleFont : titleFont.replace(`${titleSize}px`, `${size}px`), size, INK, isRtl(title))
  }

  const css = [
    fontCss,
    `.name{font-family:${DISPLAY_STACK};font-size:${NAME_SIZE}px;font-weight:560;font-variation-settings:'SOFT' 40;fill:${INK}}`,
    `.name.fa{font-family:${PERSIAN_STACK};font-weight:600;font-variation-settings:normal}`,
    `.meta{font-family:${BODY_STACK};font-size:${META_SIZE}px;fill:${INK_MUTED}}`,
    `.meta.fa{font-family:${PERSIAN_STACK}}`,
    `.initials{font-family:${DISPLAY_STACK};font-size:34px;font-weight:500;fill:${FALLBACK_INK}}`,
    `.initials.fa{font-family:${PERSIAN_STACK};font-weight:600}`,
    `.ribbon{font-family:${BODY_STACK};font-size:9.5px;font-weight:700;letter-spacing:.08em;fill:#f4eddf}`,
    `.ribbon.fa{font-family:${PERSIAN_STACK}}`,
    `.title{font-family:${DISPLAY_STACK};font-size:${titleSize}px;font-weight:560;font-variation-settings:'SOFT' 60,'WONK' 1;letter-spacing:-.01em;fill:${INK}}`,
    `.title.fa{font-family:${PERSIAN_STACK};font-weight:700;font-variation-settings:normal}`,
  ].join('')

  return {
    svg: [
      '<?xml version="1.0" encoding="UTF-8"?>',
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${num(width)}" height="${num(height)}" viewBox="0 0 ${num(width)} ${num(height)}">`,
      `<title>${xmlEsc(title || 'Family tree')}</title>`,
      `<defs><style>${css}</style>${defs.join('')}</defs>`,
      ...layer,
      ...cardLayer,
      ...heading,
      '</svg>',
    ].join(''),
    textItems,
  }
}

// Draws the artwork with the SVG's own <text> removed, then paints text natively.
// Painting text on the canvas avoids relying on fonts inside an SVG image, which
// engines such as WebKit on iOS do not load (Persian text came out unshaped).
async function rasterize(svg, textItems, width, height, scale) {
  const art = svg.replace(/<text[\s\S]*?<\/text>/g, '')
  const url = URL.createObjectURL(new Blob([art], { type: 'image/svg+xml;charset=utf-8' }))
  let canvas
  try {
    const img = new Image()
    const loaded = new Promise((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('render'))
    })
    img.src = url
    await loaded
    try {
      await img.decode()
    } catch {
      /* already loaded */
    }
    canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('render')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  } finally {
    URL.revokeObjectURL(url)
  }
  paintText(canvas.getContext('2d'), textItems, scale)
  return canvas
}

function paintText(ctx, items, scale) {
  ctx.save()
  ctx.scale(scale, scale)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  for (const item of items) {
    ctx.direction = item.rtl ? 'rtl' : 'ltr'
    ctx.font = item.font
    ctx.fillStyle = item.fill
    if (item.extra) ctx.letterSpacing = item.extra
    ctx.fillText(item.text, item.x, item.base)
  }
  ctx.restore()
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode'))), type, quality)
  })
}

function pdfString(value) {
  const text = String(value)
  if (/^[\x20-\x7E]*$/.test(text)) return `(${text.replace(/[\\()]/g, '\\$&')})`
  let hex = 'FEFF'
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase()
  return `<${hex}>`
}

async function buildPdf(jpegBlob, pixelWidth, pixelHeight, cssWidth, cssHeight, title) {
  const image = new Uint8Array(await jpegBlob.arrayBuffer())
  const enc = new TextEncoder()
  let pageW = cssWidth * PX_TO_PT
  let pageH = cssHeight * PX_TO_PT
  const fit = Math.min(1, PAGE_LIMIT / pageW, PAGE_LIMIT / pageH)
  pageW = Math.round(pageW * fit * 100) / 100
  pageH = Math.round(pageH * fit * 100) / 100
  const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im1 Do Q`
  const contentLen = enc.encode(content).length

  const parts = [enc.encode('%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n')]
  const offsets = []
  let size = parts[0].length
  const push = (text) => {
    const bytes = enc.encode(text)
    parts.push(bytes)
    size += bytes.length
  }
  const add = (id, text) => {
    offsets[id] = size
    push(text)
  }

  add(1, '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  add(2, '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')
  add(
    3,
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  )
  add(
    4,
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`,
  )
  parts.push(image)
  size += image.length
  push('endstream\nendobj\n')
  add(
    5,
    `5 0 obj\n<< /Length ${contentLen} >>\nstream\n${content}\nendstream\nendobj\n`,
  )
  add(
    6,
    `6 0 obj\n<< /Title ${pdfString(title || 'Family tree')} /Producer (Kinship) >>\nendobj\n`,
  )

  const xrefOffset = size
  let xref = 'xref\n0 7\n0000000000 65535 f \n'
  for (let i = 1; i <= 6; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  push(`${xref}trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`)

  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let pos = 0
  for (const part of parts) {
    out.set(part, pos)
    pos += part.length
  }
  return out
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function exportTree(
  people,
  lang,
  { format, scale = 3, quality = 100, background = 'paper', title = '', inMemory = '' } = {},
) {
  if (!people.length) throw new Error('empty')
  const cssBackground = format === 'jpeg' || format === 'pdf' ? 'paper' : background
  const { svg, textItems } = await buildTreeSvg(people, lang, {
    background: cssBackground,
    title,
    inMemory,
  })
  const { width, height } = exportSize(people, Boolean(title))

  if (format === 'svg') {
    return {
      blob: new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      width,
      height,
      scale: 1,
    }
  }

  const effective = calcScale(width, height, scale)
  const canvas = await rasterize(svg, textItems, width, height, effective)

  if (format === 'pdf') {
    const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.95)
    const bytes = await buildPdf(jpeg, canvas.width, canvas.height, width, height, title)
    return {
      blob: new Blob([bytes], { type: 'application/pdf' }),
      width: canvas.width,
      height: canvas.height,
      scale: effective,
    }
  }

  const type = `image/${format}`
  const blob = await canvasToBlob(canvas, type, format === 'png' ? undefined : quality / 100)
  if (blob.type !== type) throw new Error('unsupported')
  return { blob, width: canvas.width, height: canvas.height, scale: effective }
}
