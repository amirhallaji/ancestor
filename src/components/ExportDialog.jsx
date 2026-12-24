import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Image, PenTool, FileText, FileImage, Shapes, FileJson, LoaderCircle } from 'lucide-react'
import { downloadBlob, exportDimensions, exportTree } from '../lib/export.js'
import { localizeNumber } from '../lib/format.js'
import { useDictionary, translate } from '../lib/i18n.js'

const FORMATS = [
  { id: 'png', icon: Image, raster: true, alpha: true },
  { id: 'svg', icon: PenTool, raster: false, alpha: true },
  { id: 'pdf', icon: FileText, raster: true, alpha: false },
  { id: 'jpeg', icon: FileImage, raster: true, alpha: false, lossy: true },
  { id: 'webp', icon: Shapes, raster: true, alpha: true, lossy: true },
  { id: 'json', icon: FileJson, data: true },
]

const SCALES = [1, 2, 3, 4]
const QUALITIES = [85, 92, 100]

function webpSupported() {
  try {
    return document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp')
  } catch {
    return false
  }
}

export default function ExportDialog({ people, state, lang, familyName, onClose, onToast }) {
  const { t } = useDictionary()
  const tr = (key, vars) => translate(t, key, vars)
  const dialogRef = useRef(null)
  const [format, setFormat] = useState('png')
  const [scale, setScale] = useState(3)
  const [quality, setQuality] = useState(100)
  const [background, setBackground] = useState('paper')
  const [withTitle, setWithTitle] = useState(true)
  const [busy, setBusy] = useState(false)

  const formats = useMemo(() => {
    const list = webpSupported() ? FORMATS : FORMATS.filter((f) => f.id !== 'webp')
    return list
  }, [])
  const active = formats.find((f) => f.id === format) || formats[0]
  const copy = t.exportDialog

  const dims = useMemo(() => {
    if (!active?.raster || !people.length) return null
    return exportDimensions(people, { scale, title: withTitle })
  }, [active, people, scale, withTitle])

  const empty = people.length === 0
  const blocked = busy || (empty && active?.id !== 'json')

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  const run = async () => {
    if (blocked) return
    setBusy(true)
    try {
      const date = new Date().toISOString().slice(0, 10)
      const name = tr('exportDialog.formats.' + active.id + '.name')
      if (active.id === 'json') {
        const payload = JSON.stringify(
          { app: 'kinship', exportedAt: new Date().toISOString(), ...state },
          null,
          2,
        )
        downloadBlob(new Blob([payload], { type: 'application/json' }), `family-tree-${date}.json`)
      } else {
        const { blob } = await exportTree(people, lang, {
          format: active.id,
          scale,
          quality,
          background: active.alpha ? background : 'paper',
          title: withTitle ? familyName : '',
          inMemory: t.canvas.inMemory,
        })
        const ext = active.id === 'jpeg' ? 'jpg' : active.id
        downloadBlob(blob, `family-tree-${date}.${ext}`)
      }
      onToast(tr('messages.exportedAs', { format: name }))
      onClose()
    } catch {
      onToast(t.messages.exportFailed, { type: 'error' })
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-scrim"
      style={{ zIndex: 120 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className="modal modal-export"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        tabIndex={-1}
      >
        <div className="modal-head">
          <div className="modal-title-wrap">
            <p className="modal-kicker">{copy.kicker}</p>
            <h2 id="export-title" className="modal-title">
              {copy.title}
            </h2>
            <p className="modal-sub">{copy.sub}</p>
          </div>
          <button
            type="button"
            className="icon-btn ghost"
            onClick={onClose}
            disabled={busy}
            aria-label={t.common.close}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="export-section">
            <p className="export-label">{copy.formatsLabel}</p>
            <div className="export-formats" role="group" aria-label={copy.formatsLabel}>
              {formats.map((f) => {
                const Icon = f.icon
                const chosen = f.id === active.id
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={`export-format${chosen ? ' is-active' : ''}`}
                    aria-pressed={chosen}
                    disabled={busy}
                    onClick={() => setFormat(f.id)}
                  >
                    <span className="export-format-icon">
                      <Icon size={18} />
                    </span>
                    <span className="export-format-copy">
                      <span className="export-format-name">
                        {tr('exportDialog.formats.' + f.id + '.name')}
                      </span>
                      <span className="export-format-hint">
                        {tr('exportDialog.formats.' + f.id + '.hint')}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {active?.id === 'json' ? (
            <p className="export-note">{copy.jsonNote}</p>
          ) : (
            <>
              {active?.raster && (
                <div className="export-section">
                  <p className="export-label">{copy.resolution}</p>
                  <div className="segmented" role="group" aria-label={copy.resolution}>
                    {SCALES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={scale === s ? 'is-active' : ''}
                        aria-pressed={scale === s}
                        disabled={busy}
                        onClick={() => setScale(s)}
                      >
                        {localizeNumber(s, lang)}×
                      </button>
                    ))}
                  </div>
                  {dims && (
                    <p className="export-meta">
                      {dims.clamped
                        ? tr('exportDialog.clamped', {
                            width: localizeNumber(dims.pixelWidth, lang),
                            height: localizeNumber(dims.pixelHeight, lang),
                          })
                        : tr('exportDialog.pixels', {
                            width: localizeNumber(dims.pixelWidth, lang),
                            height: localizeNumber(dims.pixelHeight, lang),
                          })}
                    </p>
                  )}
                </div>
              )}

              {active?.lossy && (
                <div className="export-section">
                  <p className="export-label">{copy.quality}</p>
                  <div className="segmented" role="group" aria-label={copy.quality}>
                    {QUALITIES.map((q) => (
                      <button
                        key={q}
                        type="button"
                        className={quality === q ? 'is-active' : ''}
                        aria-pressed={quality === q}
                        disabled={busy}
                        onClick={() => setQuality(q)}
                      >
                        {localizeNumber(q, lang)}%
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {active?.alpha && (
                <div className="export-section">
                  <p className="export-label">{copy.background}</p>
                  <div className="segmented" role="group" aria-label={copy.background}>
                    {['paper', 'transparent'].map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        className={background === bg ? 'is-active' : ''}
                        aria-pressed={background === bg}
                        disabled={busy}
                        onClick={() => setBackground(bg)}
                      >
                        {copy[bg]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="export-section">
                <label className="export-switch">
                  <input
                    type="checkbox"
                    checked={withTitle}
                    disabled={busy}
                    onChange={(e) => setWithTitle(e.target.checked)}
                  />
                  <span className="export-switch-track" aria-hidden="true" />
                  <span className="export-switch-text">{copy.includeTitle}</span>
                </label>
              </div>

              {empty && <p className="export-warn">{copy.empty}</p>}
            </>
          )}
        </div>

        <div className="modal-foot">
          <button type="button" className="btn btn-soft" onClick={onClose} disabled={busy}>
            {t.common.cancel}
          </button>
          <button type="button" className="btn btn-primary" onClick={run} disabled={blocked}>
            {busy && <LoaderCircle size={15} className="spin" />}
            {busy ? copy.exporting : copy.export}
          </button>
        </div>
      </div>
    </div>
  )
}
