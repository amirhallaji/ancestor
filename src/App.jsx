import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Search,
  X,
  Plus,
  Sprout,
  Download,
  Upload,
  RotateCcw,
  TreePine,
  Users,
  Check,
  AlertTriangle,
  Leaf,
  Menu,
} from 'lucide-react'
import FamilyTree from './components/FamilyTree.jsx'
import PersonDetail from './components/PersonDetail.jsx'
import PersonForm from './components/PersonForm.jsx'
import ConfirmDialog from './components/ConfirmDialog.jsx'
import ExportDialog from './components/ExportDialog.jsx'
import { loadState, saveState, normalizeState, emptyState, createSampleState } from './lib/db.js'
import { addPerson, updatePerson, deletePerson, unlink, effectiveRels } from './lib/treeOps.js'
import { fullName, initials, lifespan, relatedTo, relationLabel, localizeNumber, personText } from './lib/format.js'
import { LanguageContext, useDictionary, useLanguage, translate } from './lib/i18n.js'

let toastSeq = 0

export default function App() {
  const language = useLanguage()
  return (
    <LanguageContext.Provider value={language}>
      <Shell />
    </LanguageContext.Provider>
  )
}

function Shell() {
  const { lang, isFa, t, setLang } = useDictionary()
  const [state, setState] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [form, setForm] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [toasts, setToasts] = useState([])
  const importRef = useRef(null)
  const searchRef = useRef(null)
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    let alive = true
    loadState().then(({ state: loaded }) => {
      if (!alive) return
      setState(loaded)
    })
    return () => {
      alive = false
    }
  }, [])

  const commit = (next, message, opts = {}) => {
    setState(next)
    stateRef.current = next
    saveState(next).catch(() => {})
    if (message) pushToast(message, opts)
  }

  const pushToast = (message, opts = {}) => {
    const id = ++toastSeq
    setToasts((t) => [...t.slice(-2), { id, message, ...opts }])
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id))
    }, opts.duration || 3600)
  }

  const dismissToast = (id) => setToasts((t) => t.filter((x) => x.id !== id))

  const people = useMemo(() => state?.people || [], [state])
  const selected = selectedId ? people.find((p) => p.id === selectedId) || null : null

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return null
    const terms = q.split(/\s+/)
    const ids = new Set()
    for (const p of people) {
      const hay = [
        p.firstName,
        p.lastName,
        p.firstNameFa,
        p.lastNameFa,
        p.birthPlace,
        p.occupation,
        p.birthPlaceFa,
        p.occupationFa,
        p.bio,
        p.bioFa,
        p.birthDate,
        p.deathDate,
      ]
        .join(' ')
        .toLowerCase()
      if (terms.every((t) => hay.includes(t))) ids.add(p.id)
    }
    return ids
  }, [people, query])

  const searchResults = useMemo(() => {
    if (!matches) return []
    return people.filter((p) => matches.has(p.id)).slice(0, 8)
  }, [people, matches])

  const openEdit = (id) => {
    const p = stateRef.current.people.find((x) => x.id === id)
    if (!p) return
    const rels = effectiveRels(p, stateRef.current.people)
    setSelectedId(id)
    setForm({ mode: 'edit', person: p, initialRels: rels })
  }

  const tr = (key, vars) => translate(t, key, vars)

  const listLinks = (groups) => {
    const out = []
    if (groups.parents.length) out.push(tr(groups.parents.length === 1 ? 'links.parents_one' : 'links.parents', { count: localizeNumber(groups.parents.length, lang) }))
    if (groups.spouses.length) out.push(tr(groups.spouses.length === 1 ? 'links.spouses_one' : 'links.spouses', { count: localizeNumber(groups.spouses.length, lang) }))
    if (groups.children.length) out.push(tr(groups.children.length === 1 ? 'links.children_one' : 'links.children', { count: localizeNumber(groups.children.length, lang) }))
    return out
  }

  const openAddRelative = (personId, group) => {
    const p = stateRef.current.people.find((x) => x.id === personId)
    if (!p) return
    const initialRels = { parentIds: [], spouseIds: [], childIds: [] }
    const name = fullName(p, lang)
    let relationHint = ''
    if (group === 'parents') {
      initialRels.childIds = [p.id]
      relationHint = tr('form.newParentOf', { name })
    } else if (group === 'spouses') {
      initialRels.spouseIds = [p.id]
      relationHint = tr('form.newSpouseOf', { name })
    } else if (group === 'children') {
      initialRels.parentIds = [p.id]
      if (p.spouseIds.length === 1) initialRels.parentIds.push(p.spouseIds[0])
      relationHint = tr('form.newChildOf', { name, andSpouse: p.spouseIds.length === 1 ? t.form.andSpouse : '' })
    }
    setForm({ mode: 'add', initialRels, relationHint })
  }

  const submitForm = (fields, relsOrLinks) => {
    const current = stateRef.current
    if (form?.mode === 'edit') {
      const res = updatePerson(current, form.person.id, fields, relsOrLinks)
      if (res.error) {
        pushToast(t.loop, { type: 'error' })
        return
      }
      setForm(null)
      commit(res.state, t.messages.saved)
    } else {
      const res = addPerson(current, fields, relsOrLinks)
      const created = res.state.people.find((x) => x.id === res.id)
      setForm(null)
      setSelectedId(res.id)
      commit(res.state, tr('messages.added', { name: fullName(created, lang) }))
    }
  }

  const requestDelete = (person) => {
    const groups = relatedTo(person, people)
    const name = fullName(person, lang)
    const links = listLinks(groups).join(isFa ? '، ' : ', ')
    setConfirm({
      kicker: t.confirm.removeKicker,
      title: tr('confirm.removeTitle', { name }),
      body: (
        <>
          <p style={{ margin: 0 }}>{tr('confirm.removeBody', { name })}</p>
          {links && <div className="confirm-list">{tr('confirm.removeLinks', { links })}</div>}
        </>
      ),
      confirmLabel: t.confirm.removePerson,
      danger: true,
      onConfirm: () => {
        setConfirm(null)
        setSelectedId((cur) => (cur === person.id ? null : cur))
        commit(deletePerson(stateRef.current, person.id), tr('messages.removed', { name }))
      },
    })
  }

  const requestUnlink = (personId, otherId, group) => {
    const person = stateRef.current.people.find((p) => p.id === personId)
    const other = stateRef.current.people.find((p) => p.id === otherId)
    if (!person || !other) return
    setConfirm({
      kicker: t.confirm.unlinkKicker,
      title: tr('confirm.unlinkTitle', { a: fullName(person, lang), b: fullName(other, lang) }),
      body: <p style={{ margin: 0 }}>{tr('confirm.unlinkBody', { role: relationLabel(person, other, lang, t) })}</p>,
      confirmLabel: t.confirm.removeLink,
      danger: true,
      onConfirm: () => {
        setConfirm(null)
        commit(unlink(stateRef.current, personId, otherId, group), t.messages.linkRemoved)
      },
    })
  }

  const importFile = async (file) => {
    if (!file) return
    try {
      const text = await file.text()
      const raw = JSON.parse(text)
      const normalized = normalizeState(raw)
      if (!normalized) throw new Error('bad shape')
      const count = normalized.people.length
      setConfirm({
        kicker: t.confirm.importKicker,
        title: t.confirm.importTitle,
        body: (
          <p style={{ margin: 0 }}>
            {count === 1 ? t.confirm.importBodyOne : tr('confirm.importBody', { count: localizeNumber(count, lang) })}
          </p>
        ),
        confirmLabel: t.confirm.importConfirm,
        onConfirm: () => {
          setConfirm(null)
          setSelectedId(null)
          setQuery('')
          commit(normalized, tr('messages.imported', { count: localizeNumber(count, lang) }))
        },
      })
    } catch {
      pushToast(t.messages.badImport, { type: 'error' })
    }
  }

  const loadSample = () => {
    const run = () => {
      setConfirm(null)
      setSelectedId(null)
      setQuery('')
      commit(createSampleState(), t.messages.sampleLoaded)
    }
    if (people.length) {
      setConfirm({
        kicker: t.confirm.sampleKicker,
        title: t.confirm.sampleTitle,
        body: <p style={{ margin: 0 }}>{t.confirm.sampleBody}</p>,
        confirmLabel: t.confirm.sampleConfirm,
        onConfirm: run,
      })
    } else run()
  }

  const startOwnTree = () => {
    setConfirm({
      kicker: t.confirm.ownKicker,
      title: t.confirm.ownTitle,
      body: <p style={{ margin: 0 }}>{t.confirm.ownBody}</p>,
      confirmLabel: t.confirm.ownConfirm,
      onConfirm: () => {
        setConfirm(null)
        setSelectedId(null)
        setQuery('')
        commit(emptyState(), t.messages.treeCleared)
      },
    })
  }

  const onKeyDownGlobal = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      searchRef.current?.focus()
      setSearchOpen(true)
    }
    if (
      e.key === '/' &&
      !document.querySelector('.modal-scrim') &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault()
      searchRef.current?.focus()
    }
    if (e.key === 'Escape') setMenuOpen(false)
  }

  useEffect(() => {
    const onPointerDown = (e) => {
      if (!e.target.closest('.topbar-menu')) setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDownGlobal)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDownGlobal)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [])

  if (!state) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
      </div>
    )
  }

  const isSearching = query.trim().length > 0
  const meta = state.meta || {}
  const familyName = (isFa && meta.familyNameFa) || meta.familyName || t.defaultFamilyName
  const showSampleNotice = meta.isSample === true && people.length > 0 && !meta.sampleDismissed

  const dismissSampleNotice = () => {
    const next = { ...state, meta: { ...meta, sampleDismissed: true } }
    commit(next)
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Sprout size={21} strokeWidth={2} />
          </div>
          <div className="brand-copy">
            <h1 className="brand-title">{familyName}</h1>
            <p className="brand-sub">{t.app.tagline}</p>
          </div>
        </div>

        <div className="search-wrap">
          <Search size={16} className="search-icon" />
          <input
            ref={searchRef}
            className="search-input"
            placeholder={t.app.searchPlaceholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSearchOpen(true)
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 140)}
            aria-label={t.app.searchLabel}
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => {
                setQuery('')
                searchRef.current?.focus()
              }}
              aria-label={t.app.clearSearch}
            >
              <X size={14} />
            </button>
          )}
          {searchOpen && isSearching && (
            <div className="search-results" role="listbox">
              {searchResults.length === 0 ? (
                <div className="search-empty">{tr('app.noMatches', { q: query.trim() })}</div>
              ) : (
                searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="search-result"
                    role="option"
                    aria-selected="false"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSelectedId(p.id)
                      setSearchOpen(false)
                    }}
                  >
                    {p.photo ? (
                      <img src={p.photo} alt="" />
                    ) : (
                      <span className="mini-avatar" style={{ display: 'grid', placeItems: 'center', fontSize: 12 }}>
                        {initials(p, lang)}
                      </span>
                    )}
                    <span>
                      <span className="search-result-name" style={{ display: 'block' }}>
                        {fullName(p, lang)}
                      </span>
                      <span className="search-result-meta">
                        {[lifespan(p, lang), personText(p, 'occupation', lang)].filter(Boolean).join(' · ') || t.app.familyMember}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="topbar-actions">
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              importFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <button
            type="button"
            className="icon-btn lang-btn topbar-secondary"
            title={t.app.language}
            aria-label={t.app.language}
            onClick={() => setLang(isFa ? 'en' : 'fa')}
          >
            <span className="lang-text">{isFa ? 'EN' : 'فا'}</span>
          </button>
          <button
            type="button"
            className="icon-btn topbar-secondary"
            title={t.app.export}
            aria-label={t.app.export}
            onClick={() => setExportOpen(true)}
          >
            <Download size={17} />
          </button>
          <button
            type="button"
            className="icon-btn topbar-secondary"
            title={t.app.import}
            aria-label={t.app.import}
            onClick={() => importRef.current?.click()}
          >
            <Upload size={17} />
          </button>
          <button
            type="button"
            className="icon-btn topbar-secondary"
            title={t.app.loadSample}
            aria-label={t.app.loadSample}
            onClick={loadSample}
          >
            <RotateCcw size={16} />
          </button>
          <div className="topbar-menu">
            <button
              type="button"
              className={`icon-btn topbar-menu-btn${menuOpen ? ' is-open' : ''}`}
              title={t.app.menu}
              aria-label={t.app.menu}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <Menu size={19} />
            </button>
            {menuOpen && (
              <div className="topbar-menu-list" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-menu-item"
                  onClick={() => {
                    setMenuOpen(false)
                    setLang(isFa ? 'en' : 'fa')
                  }}
                >
                  <span className="lang-text">{isFa ? 'EN' : 'فا'}</span>
                  <span>{t.app.language}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-menu-item"
                  onClick={() => {
                    setMenuOpen(false)
                    setExportOpen(true)
                  }}
                >
                  <Download size={17} />
                  <span>{t.app.export}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-menu-item"
                  onClick={() => {
                    setMenuOpen(false)
                    importRef.current?.click()
                  }}
                >
                  <Upload size={17} />
                  <span>{t.app.import}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="topbar-menu-item"
                  onClick={() => {
                    setMenuOpen(false)
                    loadSample()
                  }}
                >
                  <RotateCcw size={16} />
                  <span>{t.app.loadSample}</span>
                </button>
              </div>
            )}
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setForm({ mode: 'add' })}>
            <Plus size={17} />
            <span className="btn-label">{t.app.addPerson}</span>
          </button>
        </div>
      </header>

      <main className="stage">
        {people.length === 0 ? (
          <div className="empty-state">
            <div className="empty-inner">
              <div className="empty-emblem">
                <TreePine size={38} strokeWidth={1.6} />
              </div>
              <p className="empty-kicker">{t.empty.kicker}</p>
              <h2 className="empty-title">{t.empty.title}</h2>
              <p className="empty-text">
                {t.empty.text}
              </p>
              <div className="empty-actions">
                <button type="button" className="btn btn-primary" onClick={() => setForm({ mode: 'add' })}>
                  <Plus size={17} /> {t.empty.addFirst}
                </button>
                <button type="button" className="btn btn-soft" onClick={loadSample}>
                  <Users size={16} /> {t.empty.sample}
                </button>
              </div>
              <p className="empty-foot">{t.empty.foot}</p>
            </div>
          </div>
        ) : (
          <>
            <FamilyTree
              people={people}
              lang={lang}
              selectedId={selectedId}
              matchedIds={matches}
              onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))}
              onEdit={openEdit}
              onBackgroundClick={() => setSelectedId(null)}
              banner={showSampleNotice}
            />

            {isSearching && (
              <div className="zoom-badge" style={{ left: 'auto', right: 20, bottom: 20 }}>
                <strong>{localizeNumber(matches.size, lang)}</strong>
                <span>{matches.size === 1 ? t.badge.oneMatch : tr('badge.matches', { count: localizeNumber(matches.size, lang) })}</span>
              </div>
            )}

            {showSampleNotice && (
              <div className="sample-banner" role="status">
                <span className="sample-banner-icon" aria-hidden="true">
                  <Leaf size={16} />
                </span>
                <span className="sample-banner-text">{t.banner.text}</span>
                <button type="button" className="btn btn-primary btn-sm sample-banner-action" onClick={startOwnTree}>
                  {t.banner.startFresh}
                </button>
                <button
                  type="button"
                  className="hint-close"
                  onClick={dismissSampleNotice}
                  aria-label={t.banner.dismiss}
                >
                  <X size={13} />
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {selected && !form && (
        <PersonDetail
          lang={lang}
          person={selected}
          people={people}
          onClose={() => setSelectedId(null)}
          onEdit={openEdit}
          onDelete={requestDelete}
          onAddRelative={openAddRelative}
          onUnlink={requestUnlink}
          onSelectPerson={(id) => setSelectedId(id)}
        />
      )}

      {form && (
        <PersonForm
          lang={lang}
          mode={form.mode}
          person={form.person}
          people={people}
          initialRels={form.initialRels}
          relationHint={form.relationHint}
          onSubmit={submitForm}
          onClose={() => setForm(null)}
        />
      )}

      {confirm && (
        <ConfirmDialog
          kicker={confirm.kicker}
          title={confirm.title}
          confirmLabel={confirm.confirmLabel}
          danger={confirm.danger}
          cancelLabel={t.common.cancel}
          closeLabel={t.common.close}
          onConfirm={confirm.onConfirm}
          onClose={() => setConfirm(null)}
        >
          {confirm.body}
        </ConfirmDialog>
      )}

      {exportOpen && (
        <ExportDialog
          people={people}
          state={state}
          lang={lang}
          familyName={familyName}
          onToast={pushToast}
          onClose={() => setExportOpen(false)}
        />
      )}

      <div className="toasts" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type === 'error' ? 'is-error' : ''}`}>
            {toast.type === 'error' ? <AlertTriangle size={15} /> : <Check size={15} />}
            <span>{toast.message}</span>
            <button type="button" onClick={() => dismissToast(toast.id)} aria-label={t.common.close}>
              <X size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

