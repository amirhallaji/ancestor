import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Plus, Minus, Maximize2, Pencil } from 'lucide-react'
import { CARD_W, CARD_H, layoutTree } from '../lib/layout.js'
import { fullName, initials, lifespan, localizeNumber, personText } from '../lib/format.js'
import { useDictionary, translate } from '../lib/i18n.js'

const MIN_SCALE = 0.25
const MAX_SCALE = 1.7
const FIT_SIDE = 28
const FIT_TOP = 18
const FIT_BOTTOM = 44
const FIT_BOTTOM_BANNER = 82

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export default function FamilyTree({
  people,
  selectedId,
  matchedIds,
  onSelect,
  onEdit,
  onBackgroundClick,
  banner,
}) {
  const { lang, t } = useDictionary()
  const tr = (key, vars) => translate(t, key, vars)
  const stageRef = useRef(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState({ x: 0, y: 0, k: 1 })
  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  }, [view])
  const [panning, setPanning] = useState(false)
  const [showHint, setShowHint] = useState(() => {
    try {
      return localStorage.getItem('kinship-hint-dismissed') !== '1'
    } catch {
      return true
    }
  })

  const layout = useMemo(() => layoutTree(people), [people])
  const links = layout.spouses
  const layoutRef = useRef(layout)
  useEffect(() => {
    layoutRef.current = layout
  }, [layout])
  const animRef = useRef(0)
  const pointersRef = useRef(new Map())
  const dragRef = useRef(null)
  const pinchRef = useRef(null)
  const movedRef = useRef(false)
  const initializedRef = useRef(false)
  const sizeRef = useRef(size)
  useEffect(() => {
    sizeRef.current = size
  }, [size])
  const bannerRef = useRef(banner)
  useEffect(() => {
    bannerRef.current = banner
  }, [banner])

  const nodeById = useMemo(() => new Map(layout.nodes.map((n) => [n.id, n])), [layout.nodes])

  const relatedIds = useMemo(() => {
    const ids = new Set()
    if (!selectedId) return ids
    const p = people.find((x) => x.id === selectedId)
    if (!p) return ids
    ids.add(p.id)
    for (const id of p.parentIds) ids.add(id)
    for (const id of p.spouseIds) ids.add(id)
    for (const other of people) {
      if (other.parentIds.includes(p.id)) ids.add(other.id)
      if (other.parentIds.some((pid) => p.parentIds.includes(pid))) ids.add(other.id)
    }
    return ids
  }, [people, selectedId])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect
      setSize({ w: r.width, h: r.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const animateTo = (target, ms = 480) => {
    cancelAnimationFrame(animRef.current)
    const from = { ...viewRef.current }
    const start = performance.now()
    const ease = (t) => 1 - Math.pow(1 - t, 3)
    const step = (now) => {
      const t = clamp((now - start) / ms, 0, 1)
      const e = ease(t)
      setView({
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
        k: from.k + (target.k - from.k) * e,
      })
      if (t < 1) animRef.current = requestAnimationFrame(step)
    }
    animRef.current = requestAnimationFrame(step)
  }

  const fitView = (animate = true) => {
    const b = layoutRef.current.bounds
    const { w, h } = sizeRef.current
    if (!b.width || !w || !h) return
    const pad = layoutRef.current.pad ?? 40
    const contentW = b.width - pad * 2
    const contentH = b.height - pad * 2
    const bottom = bannerRef.current ? FIT_BOTTOM_BANNER : FIT_BOTTOM
    const k = clamp(
      Math.min((w - FIT_SIDE * 2) / contentW, (h - FIT_TOP - bottom) / contentH, 1),
      MIN_SCALE,
      1,
    )
    const target = {
      k,
      x: (w - contentW * k) / 2 - pad * k,
      y: FIT_TOP + (h - FIT_TOP - bottom - contentH * k) / 2 - pad * k,
    }
    if (animate) animateTo(target)
    else {
      cancelAnimationFrame(animRef.current)
      setView(target)
    }
  }

  const focusOn = (id, k) => {
    const node = layoutRef.current.nodes.find((n) => n.id === id)
    const { w, h } = sizeRef.current
    if (!node || !w || !h) return
    const nk = clamp(k ?? Math.max(viewRef.current.k, 0.85), MIN_SCALE, MAX_SCALE)
    const cx = node.x + CARD_W / 2
    const cy = node.y + CARD_H / 2
    const target = { k: nk, x: w / 2 - cx * nk, y: h / 2 - cy * nk }
    animateTo(target)
  }

  useEffect(() => {
    if (initializedRef.current || !size.w || !size.h || !layout.bounds.width) return
    initializedRef.current = true
    fitView(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h, layout.bounds.width])

  useEffect(() => () => cancelAnimationFrame(animRef.current), [])

  useEffect(() => {
    if (!selectedId || !initializedRef.current) return
    const t = setTimeout(() => focusOn(selectedId), 80)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  const wasBanner = useRef(banner)
  useEffect(() => {
    if (wasBanner.current === banner) return
    wasBanner.current = banner
    if (initializedRef.current) fitView(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banner])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const onWheel = (e) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top
      const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
      const factor = Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0015))
      cancelAnimationFrame(animRef.current)
      const v = viewRef.current
      const k = clamp(v.k * clamp(factor, 0.72, 1.38), MIN_SCALE, MAX_SCALE)
      const ratio = k / v.k
      setView({ k, x: px - (px - v.x) * ratio, y: py - (py - v.y) * ratio })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const zoomBy = (factor) => {
    const { w, h } = sizeRef.current
    cancelAnimationFrame(animRef.current)
    const v = viewRef.current
    const k = clamp(v.k * factor, MIN_SCALE, MAX_SCALE)
    const ratio = k / v.k
    setView({ k, x: w / 2 - (w / 2 - v.x) * ratio, y: h / 2 - (h / 2 - v.y) * ratio })
  }

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (e.target.closest('button')) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    cancelAnimationFrame(animRef.current)
    if (pointersRef.current.size === 1) {
      dragRef.current = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        viewX: viewRef.current.x,
        viewY: viewRef.current.y,
        moved: false,
        captureTarget: e.currentTarget,
      }
      setPanning(true)
    } else if (pointersRef.current.size === 2) {
      const pts = [...pointersRef.current.values()]
      pinchRef.current = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
        cx: (pts[0].x + pts[1].x) / 2,
        cy: (pts[0].y + pts[1].y) / 2,
        k: viewRef.current.k,
        x: viewRef.current.x,
        y: viewRef.current.y,
      }
      dragRef.current = null
    }
  }

  const onPointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = [...pointersRef.current.values()]
      const p = pinchRef.current
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1
      const rect = stageRef.current.getBoundingClientRect()
      const cx = (pts[0].x + pts[1].x) / 2 - rect.left
      const cy = (pts[0].y + pts[1].y) / 2 - rect.top
      const k = clamp((p.k * dist) / p.dist, MIN_SCALE, MAX_SCALE)
      setView({
        k,
        x: cx - ((p.cx - rect.left - p.x) * k) / p.k,
        y: cy - ((p.cy - rect.top - p.y) * k) / p.k,
      })
      return
    }
    const d = dragRef.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.moved && Math.hypot(dx, dy) > 5) {
      d.moved = true
      movedRef.current = true
      try {
        d.captureTarget.setPointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
    }
    if (d.moved) setView((v) => ({ ...v, x: d.viewX + dx, y: d.viewY + dy }))
  }

  const endPointer = (e) => {
    const wasDrag = dragRef.current && dragRef.current.id === e.pointerId && dragRef.current.moved
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size < 2) pinchRef.current = null
    if (dragRef.current && dragRef.current.id === e.pointerId) {
      dragRef.current = null
      setPanning(false)
      if (wasDrag) {
        setTimeout(() => {
          movedRef.current = false
        }, 0)
      }
    }
    if (pointersRef.current.size === 0) setPanning(false)
  }

  const dismissHint = () => {
    setShowHint(false)
    try {
      localStorage.setItem('kinship-hint-dismissed', '1')
    } catch {
      /* ignore */
    }
  }

  const selected = selectedId ? people.find((p) => p.id === selectedId) : null
  const hasQuery = matchedIds !== null

  return (
    <>
      <div
        ref={stageRef}
        className={`canvas ${panning ? 'is-panning' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onClick={(e) => {
          if (movedRef.current) return
          if (!e.target.closest('.person-card')) onBackgroundClick?.()
        }}
        role="application"
        aria-label={t.canvas.aria}
      >
        <div
          className="world"
          style={{
            width: layout.bounds.width,
            height: layout.bounds.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
          }}
        >
          <svg
            className="edge-layer"
            width={layout.bounds.width}
            height={layout.bounds.height}
            viewBox={`0 0 ${layout.bounds.width} ${layout.bounds.height}`}
            aria-hidden="true"
          >
            {links.map((l) => {
              const active = selectedId && (selectedId === l.a || selectedId === l.b)
              return (
                <line key={l.id} x1={l.x1} y1={l.y} x2={l.x2} y2={l.y} className={`spouse-link ${active ? 'is-active' : ''}`} />
              )
            })}
            {layout.edges.map((edge) => {
              const active = selected && (edge.parentIds.includes(selected.id) || edge.childIds.includes(selected.id))
              return (
                <g key={edge.id}>
                  <path d={edgePath(edge)} className={`edge-path ${active ? 'is-active' : ''}`} />
                  <circle cx={edge.fromX} cy={edge.fromY} r={active ? 3.5 : 2.5} className="edge-dot" />
                  <circle cx={edge.toX} cy={edge.toY} r={active ? 3.5 : 2.5} className="edge-dot" />
                </g>
              )
            })}
          </svg>

          {people.map((person) => {
            const node = nodeById.get(person.id)
            if (!node) return null
            const isSelected = selectedId === person.id
            const related = relatedIds.has(person.id)
            const matched = hasQuery && matchedIds.has(person.id)
            const dimmed = hasQuery ? !matched : Boolean(selectedId) && !related
            const life = lifespan(person, lang)
            return (
              <div
                key={person.id}
                className={[
                  'person-card',
                  isSelected && 'is-selected',
                  selectedId && related && !isSelected && 'is-related',
                  matched && 'is-match',
                  dimmed && 'is-dimmed',
                  person.deathDate && 'is-deceased',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{ left: node.x, top: node.y, width: CARD_W }}
                role="button"
                tabIndex={0}
                aria-label={`${fullName(person, lang)}${life ? `, ${life}` : ''}`}
                onClick={() => {
                  if (movedRef.current) return
                  onSelect(person.id)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(person.id)
                  }
                }}
              >
                <div className="person-photo">
                  {person.photo ? (
                    <img src={person.photo} alt="" draggable={false} />
                  ) : (
                    <div className="fallback" dir="auto">{initials(person, lang)}</div>
                  )}
                  {person.deathDate && <span className="person-ribbon is-deceased">{t.canvas.inMemory}</span>}
                  {matched && !person.deathDate && <span className="person-ribbon">{t.canvas.found}</span>}
                </div>
                <button
                  type="button"
                  className="card-mini-btn card-edit-btn"
                  title={t.editDetails}
                  aria-label={tr('canvas.edit', { name: fullName(person, lang) })}
                  onClick={(e) => {
                    e.stopPropagation()
                    onEdit(person.id)
                  }}
                >
                  <Pencil size={13} />
                </button>
                <p className="person-name" dir="auto">{fullName(person, lang)}</p>
                <p className="person-meta" dir="auto">{life || personText(person, 'occupation', lang) || '—'}</p>
              </div>
            )
          })}
        </div>

        {showHint && !banner && (
          <div className="hint-pill" onClick={(e) => e.stopPropagation()}>
            <span>{t.canvas.hint}</span>
            <button type="button" className="hint-close" onClick={dismissHint} aria-label={t.canvas.dismissHint}>
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      <div className="canvas-tools" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="tool-btn" onClick={() => zoomBy(1.2)} title={t.canvas.zoomIn} aria-label={t.canvas.zoomIn}>
          <Plus size={18} />
        </button>
        <button type="button" className="tool-btn" onClick={() => zoomBy(1 / 1.2)} title={t.canvas.zoomOut} aria-label={t.canvas.zoomOut}>
          <Minus size={18} />
        </button>
        <div className="tool-sep" />
        <button type="button" className="tool-btn" onClick={() => fitView(true)} title={t.canvas.fit} aria-label={t.canvas.fit}>
          <Maximize2 size={17} />
        </button>
      </div>

      <div className="zoom-badge" aria-hidden="true">
        <strong>{Math.round(view.k * 100)}%</strong>
        <span>
          {people.length === 1 ? t.badge.onePerson : tr('badge.people', { count: localizeNumber(people.length, lang) })}
        </span>
      </div>
    </>
  )
}

function edgePath(edge) {
  const { fromX, fromY, toX, toY, midY } = edge
  const dx = toX - fromX
  if (Math.abs(dx) < 1) return `M ${fromX} ${fromY} L ${fromX} ${toY}`
  const dir = Math.sign(dx)
  const rad = Math.min(18, Math.abs(midY - fromY), Math.abs(toY - midY), Math.abs(dx) / 2)
  return [
    `M ${fromX} ${fromY}`,
    `L ${fromX} ${midY - rad}`,
    `Q ${fromX} ${midY} ${fromX + dir * rad} ${midY}`,
    `L ${toX - dir * rad} ${midY}`,
    `Q ${toX} ${midY} ${toX} ${midY + rad}`,
    `L ${toX} ${toY}`,
  ].join(' ')
}
