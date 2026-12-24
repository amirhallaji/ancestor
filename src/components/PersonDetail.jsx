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
} from '../lib/format.js'

const GROUP_META = [
  { key: 'parents', title: 'Parents', icon: UserRound, addLabel: 'Add parent' },
  { key: 'spouses', title: 'Spouse & partner', icon: HeartHandshake, addLabel: 'Add spouse' },
  { key: 'siblings', title: 'Siblings', icon: Users, addLabel: null },
  { key: 'children', title: 'Children', icon: Baby, addLabel: 'Add child' },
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
  const groups = relatedTo(person, people)
  const life = lifespan(person)
  const age = ageLabel(person)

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
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={`${fullName(person)} details`}>
        <div className="drawer-hero">
          <button type="button" className="icon-btn ghost drawer-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
          <div className="drawer-hero-row">
            <div className="drawer-avatar">
              {person.photo ? (
                <img src={person.photo} alt="" />
              ) : (
                <div className="fallback">{initials(person)}</div>
              )}
            </div>
            <div className="drawer-heading">
              <span className="drawer-kicker">
                {person.deathDate ? 'In loving memory' : 'Family member'}
              </span>
              <h2 className="drawer-name">{fullName(person)}</h2>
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
          {(person.birthDate || person.birthPlace || person.occupation) && (
            <div className="fact-grid">
              {person.birthDate && (
                <div className="fact">
                  <CalendarDays size={16} />
                  <div>
                    <div className="fact-label">Born</div>
                    <div className="fact-value">{formatDate(person.birthDate)}</div>
                  </div>
                </div>
              )}
              {person.deathDate && (
                <div className="fact">
                  <CalendarDays size={16} />
                  <div>
                    <div className="fact-label">Passed away</div>
                    <div className="fact-value">{formatDate(person.deathDate)}</div>
                  </div>
                </div>
              )}
              {person.birthPlace && (
                <div className="fact">
                  <MapPin size={16} />
                  <div>
                    <div className="fact-label">Birthplace</div>
                    <div className="fact-value">{person.birthPlace}</div>
                  </div>
                </div>
              )}
              {person.occupation && (
                <div className="fact">
                  <Briefcase size={16} />
                  <div>
                    <div className="fact-label">Occupation</div>
                    <div className="fact-value">{person.occupation}</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {person.bio && (
            <>
              <div className="section-label">A short story</div>
              <p className="story">{person.bio}</p>
            </>
          )}

          <div className="section-label" style={{ marginTop: 24 }}>
            Family ties
          </div>

          {GROUP_META.map(({ key, title, icon: Icon, addLabel }) => {
            const list = groups[key]
            const canAdd = addLabel && (key !== 'parents' || list.length < 2)
            if (!list.length && !canAdd) return null
            return (
              <div key={key} className="rel-group">
                <div className="rel-group-title">
                  <Icon size={14} />
                  {title}
                  {list.length > 0 && <span className="count">{list.length}</span>}
                </div>
                {list.length > 0 && (
                  <div className="rel-list">
                    {list.map((rel) => (
                      <div key={rel.id} className="rel-row">
                        <button
                          type="button"
                          className="rel-main"
                          onClick={() => onSelectPerson(rel.id)}
                        >
                          {rel.photo ? (
                            <img className="rel-avatar" src={rel.photo} alt="" />
                          ) : (
                            <span className="rel-avatar fallback">{initials(rel)}</span>
                          )}
                          <span style={{ minWidth: 0 }}>
                            <span className="rel-name" style={{ display: 'block' }}>
                              {fullName(rel)}
                            </span>
                            <span className="rel-meta">
                              {lifespan(rel) || relationLabel(person, rel)}
                            </span>
                          </span>
                        </button>
                        <span className="rel-tag">{relationLabel(person, rel)}</span>
                        {key !== 'siblings' && (
                          <button
                            type="button"
                            className="rel-unlink"
                            title={`Remove ${relationLabel(person, rel).toLowerCase()} link`}
                            aria-label={`Unlink ${fullName(rel)}`}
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
                    <Plus size={15} /> {addLabel}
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
              <ImageOff size={15} /> Add a portrait
            </button>
          )}
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn btn-soft" onClick={() => onEdit(person.id)}>
            <Pencil size={15} /> Edit details
          </button>
          <div className="spacer" />
          <button
            type="button"
            className="btn btn-danger-soft"
            onClick={() => onDelete(person)}
          >
            <Trash2 size={15} /> Remove
          </button>
        </div>
      </aside>
    </>
  )
}
