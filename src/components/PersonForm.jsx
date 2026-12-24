import { useEffect, useRef, useState } from 'react'
import {
  X,
  Camera,
  ImageOff,
  Sparkles,
  AlertTriangle,
  UserRound,
  HeartHandshake,
  Baby,
} from 'lucide-react'
import { fullName, initials } from '../lib/format.js'
import { portraitFor } from '../lib/portraits.js'

const MAX_DIM = 640

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('That file is not an image. Please choose a JPG, PNG or WebP.'))
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('That image is larger than 15 MB. Please choose a smaller one.'))
      return
    }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height))
      const w = Math.max(1, Math.round(img.width * scale))
      const h = Math.max(1, Math.round(img.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#efe8da'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(img, 0, 0, w, h)
      resolve(canvas.toDataURL('image/jpeg', 0.86))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('We couldn’t read that image. Please try another file.'))
    }
    img.src = url
  })
}

function emptyFields(initial) {
  return {
    firstName: initial?.firstName || '',
    lastName: initial?.lastName || '',
    gender: initial?.gender || '',
    birthDate: initial?.birthDate || '',
    deathDate: initial?.deathDate || '',
    birthPlace: initial?.birthPlace || '',
    occupation: initial?.occupation || '',
    photo: initial?.photo || '',
    bio: initial?.bio || '',
  }
}

function RelPicker({ label, hint, icon, options, value, onChange, emptyText, limit }) {
  const available = options.filter((o) => !value.includes(o.id))
  return (
    <div className="field full">
      <label>
        {icon} {label}
      </label>
      {hint && <span className="rel-hint">{hint}</span>}
      {value.length > 0 && (
        <div className="rel-chips">
          {value.map((id) => {
            const p = options.find((o) => o.id === id)
            if (!p) return null
            return (
              <span key={id} className="rel-chip">
                {p.photo ? (
                  <img src={p.photo} alt="" />
                ) : (
                  <span className="chip-fallback">{initials(p)}</span>
                )}
                <span>{fullName(p)}</span>
                <button
                  type="button"
                  aria-label={`Remove ${fullName(p)}`}
                  onClick={() => onChange(value.filter((x) => x !== id))}
                >
                  <X size={12} />
                </button>
              </span>
            )
          })}
        </div>
      )}
      {available.length > 0 && (!limit || value.length < limit) ? (
        <select
          className="select rel-select"
          value=""
          onChange={(e) => {
            if (e.target.value) onChange([...value, e.target.value])
          }}
        >
          <option value="">{emptyText}</option>
          {available
            .slice()
            .sort((a, b) => fullName(a).localeCompare(fullName(b)))
            .map((o) => (
              <option key={o.id} value={o.id}>
                {fullName(o)}
                {o.birthDate ? ` · ${o.birthDate.slice(0, 4)}` : ''}
              </option>
            ))}
        </select>
      ) : (
        <p className="rel-none">
          {limit && value.length >= limit ? 'Both parents are already linked.' : 'No one else is in the tree yet.'}
        </p>
      )}
    </div>
  )
}

export default function PersonForm({
  mode,
  person,
  people,
  initialRels,
  relationHint,
  onSubmit,
  onClose,
}) {
  const [fields, setFields] = useState(() => emptyFields(person))
  const [rels, setRels] = useState(() => ({
    parentIds: initialRels?.parentIds || [],
    spouseIds: initialRels?.spouseIds || [],
    childIds: initialRels?.childIds || [],
  }))
  const [error, setError] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const fileRef = useRef(null)
  const firstRef = useRef(null)
  const dialogRef = useRef(null)

  const editingId = person?.id || null
  const options = people.filter((p) => p.id !== editingId)
  const isEdit = mode === 'edit'

  useEffect(() => {
    const t = setTimeout(() => firstRef.current?.focus(), 80)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const set = (key, value) => {
    setFields((f) => ({ ...f, [key]: value }))
    if (error) setError('')
  }

  const handleFile = async (file) => {
    if (!file) return
    setPhotoError('')
    setPhotoBusy(true)
    try {
      const data = await readPhoto(file)
      setFields((f) => ({ ...f, photo: data }))
    } catch (err) {
      setPhotoError(err.message)
    } finally {
      setPhotoBusy(false)
    }
  }

  const generatePortrait = () => {
    const name = `${fields.firstName} ${fields.lastName}`.trim() || 'Portrait'
    const variant = fields.gender === 'female' ? 1 : fields.gender === 'male' ? 0 : 2
    setFields((f) => ({ ...f, photo: portraitFor(name, Math.floor(Math.random() * 40), variant) }))
    setPhotoError('')
  }

  const submit = (e) => {
    e.preventDefault()
    if (!fields.firstName.trim() && !fields.lastName.trim()) {
      setError('Please give this person a name — at least a first name.')
      firstRef.current?.focus()
      return
    }
    if (fields.birthDate && fields.deathDate && fields.deathDate < fields.birthDate) {
      setError('The date of passing can’t be earlier than the date of birth.')
      return
    }
    if (fields.birthDate) {
      const d = new Date()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      if (fields.birthDate > `${d.getFullYear()}-${m}-${day}`) {
        setError('The date of birth can’t be in the future.')
        return
      }
    }
    onSubmit(fields, isEdit ? rels : { parents: rels.parentIds, spouses: rels.spouseIds, children: rels.childIds })
  }

  return (
    <div
      className="modal-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <form
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="person-form-title"
        onSubmit={submit}
        noValidate
      >
        <div className="modal-head">
          <div className="modal-title-wrap">
            <p className="modal-kicker">{isEdit ? 'Edit person' : 'New person'}</p>
            <h2 id="person-form-title" className="modal-title">
              {isEdit ? fullName(person) : 'Add someone to the family'}
            </h2>
            {!isEdit && relationHint && <p className="modal-sub">{relationHint}</p>}
          </div>
          <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {error && (
            <div className="form-error" role="alert">
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="form-top">
            <label className="photo-picker" title="Upload a photo">
              {fields.photo ? (
                <img src={fields.photo} alt="Portrait preview" />
              ) : (
                <span className="ph-empty">
                  {photoBusy ? <span className="spinner" /> : <Camera size={22} />}
                  {photoBusy ? 'Reading…' : 'Add photo'}
                </span>
              )}
              {fields.photo && (
                <span className="ph-overlay">
                  <Camera size={12} /> Change
                </span>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  handleFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
            <div className="photo-side">
              <p className="photo-side-title">Portrait</p>
              <p className="photo-side-text">
                Upload a photo from your device — it’s resized and stored privately in this browser.
              </p>
              <div className="photo-side-actions">
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => fileRef.current?.click()}
                  disabled={photoBusy}
                >
                  <Camera size={14} /> Upload
                </button>
                <button type="button" className="btn btn-soft btn-sm" onClick={generatePortrait}>
                  <Sparkles size={14} /> {fields.photo ? 'New illustrated' : 'Illustrated'}
                </button>
                {fields.photo && (
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    onClick={() => setFields((f) => ({ ...f, photo: '' }))}
                  >
                    <ImageOff size={14} /> Remove
                  </button>
                )}
              </div>
              {photoError && <p className="field-error" style={{ marginTop: 8 }}>{photoError}</p>}
            </div>
          </div>

          <div className="field-grid">
            <div className="field">
              <label htmlFor="pf-first">First name</label>
              <input
                id="pf-first"
                ref={firstRef}
                className="input"
                value={fields.firstName}
                onChange={(e) => set('firstName', e.target.value)}
                placeholder="e.g. Eleanor"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="pf-last">Last name</label>
              <input
                id="pf-last"
                className="input"
                value={fields.lastName}
                onChange={(e) => set('lastName', e.target.value)}
                placeholder="e.g. Whitmore"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="pf-gender">Gender</label>
              <select
                id="pf-gender"
                className="select"
                value={fields.gender}
                onChange={(e) => set('gender', e.target.value)}
              >
                <option value="">Prefer not to say</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="pf-occupation">
                Occupation <span className="optional">· optional</span>
              </label>
              <input
                id="pf-occupation"
                className="input"
                value={fields.occupation}
                onChange={(e) => set('occupation', e.target.value)}
                placeholder="e.g. Botanist"
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="pf-birth">Date of birth</label>
              <input
                id="pf-birth"
                className="input"
                type="date"
                value={fields.birthDate}
                onChange={(e) => set('birthDate', e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="pf-death">
                Date of passing <span className="optional">· if applicable</span>
              </label>
              <input
                id="pf-death"
                className="input"
                type="date"
                value={fields.deathDate}
                onChange={(e) => set('deathDate', e.target.value)}
              />
            </div>
            <div className="field full">
              <label htmlFor="pf-place">
                Place of birth <span className="optional">· optional</span>
              </label>
              <input
                id="pf-place"
                className="input"
                value={fields.birthPlace}
                onChange={(e) => set('birthPlace', e.target.value)}
                placeholder="e.g. Bath, England"
                autoComplete="off"
              />
            </div>
            <div className="field full">
              <label htmlFor="pf-bio">
                A short story <span className="optional">· optional</span>
              </label>
              <textarea
                id="pf-bio"
                className="textarea"
                value={fields.bio}
                onChange={(e) => set('bio', e.target.value)}
                placeholder="A memory, a habit, something they were known for…"
                rows={3}
              />
            </div>
          </div>

          <div className="form-section-title">
            <span>Family ties</span>
            <small>{isEdit ? 'Changes update both people automatically' : 'Link this person to the tree'}</small>
          </div>

          <div className="field-grid">
            <RelPicker
              label="Parents"
              icon={<UserRound size={13} />}
              options={options}
              value={rels.parentIds}
              limit={2}
              onChange={(v) => setRels((r) => ({ ...r, parentIds: v }))}
              emptyText="Choose a parent…"
              hint="Up to two parents. Siblings are recognised automatically when they share a parent."
            />
            <RelPicker
              label="Spouse or partner"
              icon={<HeartHandshake size={13} />}
              options={options}
              value={rels.spouseIds}
              onChange={(v) => setRels((r) => ({ ...r, spouseIds: v }))}
              emptyText="Choose a spouse or partner…"
            />
            <RelPicker
              label="Children"
              icon={<Baby size={13} />}
              options={options}
              value={rels.childIds}
              onChange={(v) => setRels((r) => ({ ...r, childIds: v }))}
              emptyText="Choose a child…"
              hint="Only add children who already exist in the tree — or save, then add a new child from their profile."
            />
          </div>
        </div>

        <div className="modal-foot">
          <span className="foot-note">
            {isEdit ? 'Your changes are saved locally.' : 'You can add more details any time.'}
          </span>
          <button type="button" className="btn btn-soft" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={photoBusy}>
            {isEdit ? 'Save changes' : 'Add to family'}
          </button>
        </div>
      </form>
    </div>
  )
}


