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
import { fullName, initials, isPersian } from '../lib/format.js'
import { portraitFor } from '../lib/portraits.js'
import { useDictionary, translate } from '../lib/i18n.js'

const MAX_DIM = 640

const TEXT_FIELDS = ['firstName', 'lastName', 'birthPlace', 'occupation', 'bio']

function photoErrorKey(err) {
  const message = String(err?.message || '')
  if (message === 'not-image') return 'notImage'
  if (message === 'too-large') return 'tooLarge'
  return 'unreadable'
}

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('not-image'))
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('too-large'))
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
      reject(new Error('unreadable'))
    }
    img.src = url
  })
}

function emptyFields(initial) {
  const out = {}
  for (const key of TEXT_FIELDS) {
    out[key] = initial?.[key] || ''
    out[`${key}Fa`] = initial?.[`${key}Fa`] || ''
  }
  return {
    ...out,
    gender: initial?.gender || '',
    birthDate: initial?.birthDate || '',
    deathDate: initial?.deathDate || '',
    photo: initial?.photo || '',
  }
}

function RelPicker({ labelKey, hintKey, icon, options, value, onChange, emptyKey, limit, lang, t }) {
  const { lang: activeLang, t: dict } = useDictionary()
  const language = lang ?? activeLang
  const text = t ?? dict
  const available = options.filter((o) => !value.includes(o.id))
  const full = limit && value.length >= limit
  return (
    <div className="field full">
      <label>
        {icon} {text.form[labelKey]}
      </label>
      {hintKey && <span className="rel-hint">{text.form[hintKey]}</span>}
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
                  <span className="chip-fallback" dir="auto">
                    {initials(p, language)}
                  </span>
                )}
                <span dir="auto">{fullName(p, language)}</span>
                <button
                  type="button"
                  aria-label={translate(text, 'form.remove', { name: fullName(p, language) })}
                  onClick={() => onChange(value.filter((x) => x !== id))}
                >
                  <X size={12} />
                </button>
              </span>
            )
          })}
        </div>
      )}
      {available.length > 0 && !full ? (
        <select
          className="select rel-select"
          value=""
          onChange={(e) => {
            if (e.target.value) onChange([...value, e.target.value])
          }}
        >
          <option value="">{text.form[emptyKey]}</option>
          {available
            .slice()
            .sort((a, b) => fullName(a, language).localeCompare(fullName(b, language), isPersian(language) ? 'fa' : 'en'))
            .map((o) => (
              <option key={o.id} value={o.id}>
                {fullName(o, language)}
                {o.birthDate ? ` · ${o.birthDate.slice(0, 4)}` : ''}
              </option>
            ))}
        </select>
      ) : (
        <p className="rel-none">{full ? text.form.parentsFull : text.form.noPeople}</p>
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
  const { lang, t } = useDictionary()
  const [fields, setFields] = useState(() => emptyFields(person))
  const [rels, setRels] = useState(() => ({
    parentIds: initialRels?.parentIds || [],
    spouseIds: initialRels?.spouseIds || [],
    childIds: initialRels?.childIds || [],
  }))
  const [error, setError] = useState('')
  const [errorKey, setErrorKey] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoErrorKeyState, setPhotoErrorKeyState] = useState('')
  const fileRef = useRef(null)
  const firstRef = useRef(null)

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
    if (errorKey) setErrorKey('')
    if (error) setError('')
  }

  const handleFile = async (file) => {
    if (!file) return
    setPhotoErrorKeyState('')
    setPhotoBusy(true)
    try {
      const data = await readPhoto(file)
      setFields((f) => ({ ...f, photo: data }))
    } catch (err) {
      setPhotoErrorKeyState(photoErrorKey(err))
    } finally {
      setPhotoBusy(false)
    }
  }

  const generatePortrait = () => {
    const name = fullName(fields, lang) || 'Portrait'
    const variant = fields.gender === 'female' ? 1 : fields.gender === 'male' ? 0 : 2
    setFields((f) => ({ ...f, photo: portraitFor(name, Math.floor(Math.random() * 40), variant) }))
    setPhotoErrorKeyState('')
  }

  const submit = (e) => {
    e.preventDefault()
    if (!fields.firstName.trim() && !fields.lastName.trim() && !fields.firstNameFa.trim() && !fields.lastNameFa.trim()) {
      setErrorKey('nameRequired')
      firstRef.current?.focus()
      return
    }
    if (fields.birthDate && fields.deathDate && fields.deathDate < fields.birthDate) {
      setErrorKey('deathBeforeBirth')
      return
    }
    if (fields.birthDate) {
      const d = new Date()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      if (fields.birthDate > `${d.getFullYear()}-${m}-${day}`) {
        setErrorKey('birthInFuture')
        return
      }
    }
    onSubmit(fields, isEdit ? rels : { parents: rels.parentIds, spouses: rels.spouseIds, children: rels.childIds })
  }

  const errorText = errorKey ? t.form[errorKey] : error

  return (
    <div
      className="modal-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="person-form-title"
        onSubmit={submit}
        noValidate
      >
        <div className="modal-head">
          <div className="modal-title-wrap">
            <p className="modal-kicker">{isEdit ? t.form.editKicker : t.form.addKicker}</p>
            <h2 id="person-form-title" className="modal-title" dir="auto">
              {isEdit ? fullName(person, lang) : t.form.addTitle}
            </h2>
            {!isEdit && relationHint && <p className="modal-sub">{relationHint}</p>}
          </div>
          <button type="button" className="icon-btn ghost" onClick={onClose} aria-label={t.common.close}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {errorText && (
            <div className="form-error" role="alert">
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{errorText}</span>
            </div>
          )}

          <div className="form-top">
            <label className="photo-picker" title={t.form.addPhoto}>
              {fields.photo ? (
                <img src={fields.photo} alt={t.form.portraitPreview} />
              ) : (
                <span className="ph-empty">
                  {photoBusy ? <span className="spinner" /> : <Camera size={22} />}
                  {photoBusy ? t.form.reading : t.form.addPhoto}
                </span>
              )}
              {fields.photo && (
                <span className="ph-overlay">
                  <Camera size={12} /> {t.form.change}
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
              <p className="photo-side-title">{t.form.portrait}</p>
              <p className="photo-side-text">{t.form.portraitHint}</p>
              <div className="photo-side-actions">
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => fileRef.current?.click()}
                  disabled={photoBusy}
                >
                  <Camera size={14} /> {t.form.upload}
                </button>
                <button type="button" className="btn btn-soft btn-sm" onClick={generatePortrait}>
                  <Sparkles size={14} /> {fields.photo ? t.form.newIllustrated : t.form.illustrated}
                </button>
                {fields.photo && (
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    onClick={() => setFields((f) => ({ ...f, photo: '' }))}
                  >
                    <ImageOff size={14} /> {t.form.removePhoto}
                  </button>
                )}
              </div>
              {photoErrorKeyState && (
                <p className="field-error" style={{ marginTop: 8 }}>
                  {t.form[photoErrorKeyState]}
                </p>
              )}
            </div>
          </div>

          <div className="field-grid">
            <div className="field full">
              <label htmlFor="pf-first">
                {t.form.firstName} <span className="lang-tag">EN</span>
              </label>
              <input
                id="pf-first"
                ref={firstRef}
                className="input"
                dir="auto"
                value={fields.firstName}
                onChange={(e) => set('firstName', e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="field full">
              <label htmlFor="pf-last">
                {t.form.lastName} <span className="lang-tag">EN</span>
              </label>
              <input
                id="pf-last"
                className="input"
                dir="auto"
                value={fields.lastName}
                onChange={(e) => set('lastName', e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="field full">
              <label htmlFor="pf-first-fa">
                {t.form.firstName} <span className="lang-tag">فا</span>
              </label>
              <input
                id="pf-first-fa"
                className="input"
                dir="rtl"
                lang="fa"
                value={fields.firstNameFa}
                onChange={(e) => set('firstNameFa', e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="field full">
              <label htmlFor="pf-last-fa">
                {t.form.lastName} <span className="lang-tag">فا</span>
              </label>
              <input
                id="pf-last-fa"
                className="input"
                dir="rtl"
                lang="fa"
                value={fields.lastNameFa}
                onChange={(e) => set('lastNameFa', e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="pf-gender">{t.form.gender}</label>
              <select
                id="pf-gender"
                className="select"
                value={fields.gender}
                onChange={(e) => set('gender', e.target.value)}
              >
                <option value="">{t.form.unspecified}</option>
                <option value="female">{t.form.female}</option>
                <option value="male">{t.form.male}</option>
                <option value="other">{t.form.other}</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="pf-occupation">
                {t.form.occupation} <span className="optional">· {t.form.optional}</span>{' '}
                <span className="lang-tag">EN</span>
              </label>
              <input
                id="pf-occupation"
                className="input"
                dir="auto"
                value={fields.occupation}
                onChange={(e) => set('occupation', e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="pf-occupation-fa">
                {t.form.occupation} <span className="lang-tag">فا</span>
              </label>
              <input
                id="pf-occupation-fa"
                className="input"
                dir="rtl"
                lang="fa"
                value={fields.occupationFa}
                onChange={(e) => set('occupationFa', e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="pf-birth">{t.form.birthDate}</label>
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
                {t.form.deathDate} <span className="optional">· {t.form.ifApplicable}</span>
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
                {t.form.birthPlace} <span className="optional">· {t.form.optional}</span>{' '}
                <span className="lang-tag">EN</span>
              </label>
              <input
                id="pf-place"
                className="input"
                dir="auto"
                value={fields.birthPlace}
                onChange={(e) => set('birthPlace', e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="field full">
              <label htmlFor="pf-place-fa">
                {t.form.birthPlace} <span className="lang-tag">فا</span>
              </label>
              <input
                id="pf-place-fa"
                className="input"
                dir="rtl"
                lang="fa"
                value={fields.birthPlaceFa}
                onChange={(e) => set('birthPlaceFa', e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="field full">
              <label htmlFor="pf-bio">
                {t.form.bio} <span className="optional">· {t.form.optional}</span>{' '}
                <span className="lang-tag">EN</span>
              </label>
              <textarea
                id="pf-bio"
                className="textarea"
                dir="auto"
                value={fields.bio}
                onChange={(e) => set('bio', e.target.value)}
                rows={3}
              />
            </div>
            <div className="field full">
              <label htmlFor="pf-bio-fa">
                {t.form.bio} <span className="lang-tag">فا</span>
              </label>
              <textarea
                id="pf-bio-fa"
                className="textarea"
                dir="rtl"
                lang="fa"
                value={fields.bioFa}
                onChange={(e) => set('bioFa', e.target.value)}
                rows={3}
              />
            </div>
          </div>

          <div className="form-section-title">
            <span>{t.form.familyTies}</span>
            <small>{isEdit ? t.form.editTiesHint : t.form.addTiesHint}</small>
          </div>

          <div className="field-grid">
            <RelPicker
              labelKey="parents"
              hintKey="parentsHint"
              icon={<UserRound size={13} />}
              options={options}
              value={rels.parentIds}
              limit={2}
              onChange={(v) => setRels((r) => ({ ...r, parentIds: v }))}
              emptyKey="pickParent"
            />
            <RelPicker
              labelKey="spouse"
              icon={<HeartHandshake size={13} />}
              options={options}
              value={rels.spouseIds}
              onChange={(v) => setRels((r) => ({ ...r, spouseIds: v }))}
              emptyKey="pickSpouse"
            />
            <RelPicker
              labelKey="children"
              hintKey="childrenHint"
              icon={<Baby size={13} />}
              options={options}
              value={rels.childIds}
              onChange={(v) => setRels((r) => ({ ...r, childIds: v }))}
              emptyKey="pickChild"
            />
          </div>
        </div>

        <div className="modal-foot">
          <span className="foot-note">{isEdit ? t.savedLocally : t.moreLater}</span>
          <button type="button" className="btn btn-soft" onClick={onClose}>
            {t.form.cancel}
          </button>
          <button type="submit" className="btn btn-primary" disabled={photoBusy}>
            {isEdit ? t.form.saveChanges : t.form.addToFamily}
          </button>
        </div>
      </form>
    </div>
  )
}
