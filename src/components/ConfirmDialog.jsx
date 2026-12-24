import { useEffect, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'

export default function ConfirmDialog({
  title,
  kicker,
  children,
  confirmLabel = 'Confirm',
  cancelLabel,
  closeLabel = 'Close',
  danger = false,
  onConfirm,
  onClose,
}) {
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="modal-scrim"
      style={{ zIndex: 120 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="modal modal-sm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <div className="modal-head">
          <div className="modal-title-wrap">
            {kicker && <p className="modal-kicker">{kicker}</p>}
            <h2 id="confirm-title" className="modal-title">
              {title}
            </h2>
          </div>
          <button type="button" className="icon-btn ghost" onClick={onClose} aria-label={closeLabel}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <div className="confirm-body">{children}</div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-soft" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await onConfirm()
            }}
          >
            {danger && <AlertTriangle size={15} />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

