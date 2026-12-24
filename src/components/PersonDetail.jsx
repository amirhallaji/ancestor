import { useEffect } from 'react'
import {
  X,
  Pencil,
  Trash2,
  Plus,
  CalendarDays,
  MapPin,
  Briefcase,
  Users,
  HeartHandshake,
  Baby,
  UserRound,
  Unlink,
  ImageOff,
} from 'lucide-react'
import {
  fullName,
  initials,
  lifespan,
  formatDate,
  ageLabel,
  relatedTo,
  relationLabel,
  personText,
  localizeNumber,
} from '../lib/format.js'
import { useDictionary, translate } from '../lib/i18n.js'

const GROUP_META = [
  { key: 'parents', icon: UserRound, add: 'addParent' },
  { key: 'spouses', icon: HeartHandshake, add: 'addSpouse' },
  { key: 'siblings', icon: Users, add: null },
  { key: 'children', icon: Baby, add: 'addChild' },
]

export default function PersonDetail({
  person,
  people,
  onClose,
  onEdit,
  onDelete,
  onAddRelative,
  onUnlink,
  onSelectPerson,
}) {
  const { lang, t } = useDictionary()
  const tr = (key, vars) => translate(t, key, vars)
  const groups = relatedTo(person, people)
  const life = lifespan(person, lang)
  const age = ageLabel(person, lang, t)
  const birthPlace = personText(person, 'birthPlace', lang)
  const occupation = personText(person, 'occupation', lang)
  const bio = personText(person, 'bio', lang)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <div className="drawer-scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={fullName(person, lang)}>
        <div className="drawer-hero">
          <button type="button" className="icon-btn ghost drawer-close" onClick={onClose} aria-label={t.drawer.close}>
            <X size={18} />
          </button>
          <div className="drawer-hero-row">
            <div className="drawer-avatar">
              {person.photo ? (
                <img src={person.photo} alt="" />
              ) : (
                <div className="fallback" dir="auto">
                  {initials(person, lang)}
                </div>
              )}
            </div>
            <div className="drawer-heading">
              <span className="drawer-kicker">
                {person.deathDate ? t.drawer.inMemory : t.drawer.member}
              </span>
              <h2 className="drawer-name" dir="auto">
                {fullName(person, lang)}
              </h2>
              {(life || age) && (
                <p className="drawer-life">
                  {life}
                  {life && age ? ' · ' : ''}
                  {age}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="drawer-body">
          {(person.birthDate || birthPlace || occupation) && (
            <div className="fact-grid">
              {person.birthDate && (
                <div className="fact">
                  <CalendarDays size={16} />
                  <div>
                    <div className="fact-label">{t.drawer.born}</div>
                    <div className="fact-value">{formatDate(person.birthDate, lang)}</div>
                  </div>
                </div>
              )}
              {person.deathDate && (
                <div className="fact">
                  <CalendarDays size={16} />
                  <div>
                    <div className="fact-label">{t.drawer.died}</div>
                    <div className="fact-value">{formatDate(person.deathDate, lang)}</div>
                  </div>
                </div>
              )}
              {birthPlace && (
                <div className="fact">
                  <MapPin size={16} />
                  <div>
                    <div className="fact-label">{t.drawer.birthPlace}</div>
                    <div className="fact-value" dir="auto">
                      {birthPlace}
                    </div>
                  </div>
                </div>
              )}
              {occupation && (
                <div className="fact">
                  <Briefcase size={16} />
                  <div>
                    <div className="fact-label">{t.drawer.occupation}</div>
                    <div className="fact-value" dir="auto">
                      {occupation}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {bio && (
            <>
              <div className="section-label">{t.drawer.story}</div>
              <p className="story" dir="auto">
                {bio}
              </p>
            </>
          )}

          <div className="section-label" style={{ marginTop: 24 }}>
            {t.drawer.ties}
          </div>

          {GROUP_META.map(({ key, icon: Icon, add }) => {
            const list = groups[key]
            const canAdd = add && (key !== 'parents' || list.length < 2)
            if (!list.length && !canAdd) return null
            return (
              <div key={key} className="rel-group">
                <div className="rel-group-title">
                  <Icon size={14} />
                  {t.drawer[key]}
                  {list.length > 0 && <span className="count">{localizeNumber(list.length, lang)}</span>}
                </div>
                {list.length > 0 && (
                  <div className="rel-list">
                    {list.map((rel) => (
                      <div key={rel.id} className="rel-row">
                        <button type="button" className="rel-main" onClick={() => onSelectPerson(rel.id)}>
                          {rel.photo ? (
                            <img className="rel-avatar" src={rel.photo} alt="" />
                          ) : (
                            <span className="rel-avatar fallback" dir="auto">
                              {initials(rel, lang)}
                            </span>
                          )}
                          <span style={{ minWidth: 0 }}>
                            <span className="rel-name" style={{ display: 'block' }} dir="auto">
                              {fullName(rel, lang)}
                            </span>
                            <span className="rel-meta">
                              {lifespan(rel, lang) || relationLabel(person, rel, lang, t)}
                            </span>
                          </span>
                        </button>
                        <span className="rel-tag">{relationLabel(person, rel, lang, t)}</span>
                        {key !== 'siblings' && (
                          <button
                            type="button"
                            className="rel-unlink"
                            title={tr('drawer.unlink', { name: relationLabel(person, rel, lang, t) })}
                            aria-label={tr('drawer.unlink', { name: fullName(rel, lang) })}
                            onClick={() => onUnlink(person.id, rel.id, key)}
                          >
                            <Unlink size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {canAdd && (
                  <button
                    type="button"
                    className="add-rel-btn"
                    style={{ marginTop: list.length ? 7 : 0 }}
                    onClick={() => onAddRelative(person.id, key)}
                  >
                    <Plus size={15} /> {t.drawer[add]}
                  </button>
                )}
              </div>
            )
          })}

          {!person.photo && (
            <button
              type="button"
              className="add-rel-btn"
              style={{ marginTop: 18 }}
              onClick={() => onEdit(person.id)}
            >
              <ImageOff size={15} /> {t.drawer.addPortrait}
            </button>
          )}
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn btn-soft" onClick={() => onEdit(person.id)}>
            <Pencil size={15} /> {t.editDetails}
          </button>
          <div className="spacer" />
          <button type="button" className="btn btn-danger-soft" onClick={() => onDelete(person)}>
            <Trash2 size={15} /> {t.drawer.remove}
          </button>
        </div>
      </aside>
    </>
  )
}
