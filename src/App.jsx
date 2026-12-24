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
} from 'lucide-react'
import FamilyTree from './components/FamilyTree.jsx'
import PersonDetail from './components/PersonDetail.jsx'
import PersonForm from './components/PersonForm.jsx'
import ConfirmDialog from './components/ConfirmDialog.jsx'
import { loadState, saveState, normalizeState, emptyState, createSampleState } from './lib/db.js'
import { addPerson, updatePerson, deletePerson, unlink, effectiveRels } from './lib/treeOps.js'
import { fullName, initials, lifespan, relatedTo, relationLabel } from './lib/format.js'

let toastSeq = 0

export default function App() {
  const [state, setState] = useState(null)
  const [firstRun, setFirstRun] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [form, setForm] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [toasts, setToasts] = useState([])
  const importRef = useRef(null)
  const searchRef = useRef(null)
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    let alive = true
    loadState().then(({ state: loaded, firstRun: fr }) => {
      if (!alive) return
      setState(loaded)
      setFirstRun(fr)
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
        p.birthPlace,
        p.occupation,
        p.bio,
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

  const openAddRelative = (personId, group) => {
    const p = stateRef.current.people.find((x) => x.id === personId)
    if (!p) return
    const initialRels = { parentIds: [], spouseIds: [], childIds: [] }
    let relationHint = ''
    if (group === 'parents') {
      initialRels.childIds = [p.id]
      relationHint = `New parent of ${fullName(p)}.`
    } else if (group === 'spouses') {
      initialRels.spouseIds = [p.id]
      relationHint = `New spouse or partner of ${fullName(p)}.`
    } else if (group === 'children') {
      initialRels.parentIds = [p.id]
      if (p.spouseIds.length === 1) initialRels.parentIds.push(p.spouseIds[0])
      relationHint = `New child of ${fullName(p)}${p.spouseIds.length === 1 ? ' and their spouse' : ''}.`
    }
    setForm({ mode: 'add', initialRels, relationHint })
  }

  const submitForm = (fields, relsOrLinks) => {
    const current = stateRef.current
    if (form?.mode === 'edit') {
      const res = updatePerson(current, form.person.id, fields, relsOrLinks)
      if (res.error) {
        pushToast(res.error, { type: 'error' })
        return
      }
      setForm(null)
      commit(res.state, 'Changes saved')
    } else {
      const res = addPerson(current, fields, relsOrLinks)
      setForm(null)
      setSelectedId(res.id)
      commit(res.state, `${fullName({ ...fields, id: res.id }) || 'New person'} added to the family`)
    }
  }

  const requestDelete = (person) => {
    const groups = relatedTo(person, people)
    const links = [
      groups.parents.length && `${groups.parents.length} parent${groups.parents.length > 1 ? 's' : ''}`,
      groups.spouses.length && `${groups.spouses.length} spouse${groups.spouses.length > 1 ? 's' : ''}`,
      groups.children.length && `${groups.children.length} child${groups.children.length > 1 ? 'ren' : ''}`,
    ].filter(Boolean)
    setConfirm({
      kicker: 'Remove person',
      title: `Remove ${fullName(person)}?`,
      body: (
        <>
          <p style={{ margin: 0 }}>
            <strong>{fullName(person)}</strong> will be removed from the tree. This can’t be undone.
          </p>
          {links.length > 0 && (
            <div className="confirm-list">
              Their links to {links.join(', ')} will also be cleared. The other people stay in the tree.
            </div>
          )}
        </>
      ),
      confirmLabel: 'Remove person',
      danger: true,
      onConfirm: () => {
        const name = fullName(person)
        setConfirm(null)
        setSelectedId((cur) => (cur === person.id ? null : cur))
        commit(deletePerson(stateRef.current, person.id), `${name} was removed`)
      },
    })
  }

  const requestUnlink = (personId, otherId, group) => {
    const person = stateRef.current.people.find((p) => p.id === personId)
    const other = stateRef.current.people.find((p) => p.id === otherId)
    if (!person || !other) return
    const label = relationLabel(person, other).toLowerCase()
    setConfirm({
      kicker: 'Remove link',
      title: `Unlink ${fullName(person)} and ${fullName(other)}?`,
      body: (
        <p style={{ margin: 0 }}>
          This removes the {label} link between them. Both people stay in the tree.
        </p>
      ),
      confirmLabel: 'Remove link',
      danger: true,
      onConfirm: () => {
        setConfirm(null)
        commit(unlink(stateRef.current, personId, otherId, group), 'Link removed')
      },
    })
  }

  const exportData = () => {
    try {
      const payload = JSON.stringify({ app: 'kinship', exportedAt: new Date().toISOString(), ...state }, null, 2)
      const blob = new Blob([payload], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `family-tree-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      pushToast('Family tree exported as JSON')
    } catch {
      pushToast('Couldn’t export the tree', { type: 'error' })
    }
  }

  const importFile = async (file) => {
    if (!file) return
    try {
      const text = await file.text()
      const raw = JSON.parse(text)
      const normalized = normalizeState(raw)
      if (!normalized) throw new Error('bad shape')
      setConfirm({
        kicker: 'Import family tree',
        title: 'Replace the current tree?',
        body: (
          <p style={{ margin: 0 }}>
            This file contains <strong>{normalized.people.length}</strong>{' '}
            {normalized.people.length === 1 ? 'person' : 'people'}. Importing replaces the tree
            currently saved in this browser.
          </p>
        ),
        confirmLabel: 'Import and replace',
        onConfirm: () => {
          setConfirm(null)
          setSelectedId(null)
          setQuery('')
          commit(normalized, `Imported ${normalized.people.length} ${normalized.people.length === 1 ? 'person' : 'people'}`)
        },
      })
    } catch {
      pushToast('That file doesn’t look like a Kinship export.', { type: 'error' })
    }
  }

  const loadSample = () => {
    const run = () => {
      setConfirm(null)
      setSelectedId(null)
      setQuery('')
      setFirstRun(false)
      commit(createSampleState(), 'Sample family loaded')
    }
    if (people.length) {
      setConfirm({
        kicker: 'Sample family',
        title: 'Load the Whitmore family?',
        body: (
          <p style={{ margin: 0 }}>
            This replaces the tree currently in your browser with the sample family.
          </p>
        ),
        confirmLabel: 'Load sample',
        onConfirm: run,
      })
    } else run()
  }

  const clearAll = () => {
    setConfirm({
      kicker: 'Start over',
      title: 'Remove everyone from the tree?',
      body: (
        <p style={{ margin: 0 }}>
          All <strong>{people.length}</strong> {people.length === 1 ? 'person' : 'people'} will be
          removed from this browser. Export first if you’d like a copy.
        </p>
      ),
      confirmLabel: 'Clear everything',
      danger: true,
      onConfirm: () => {
        setConfirm(null)
        setFirstRun(false)
        setSelectedId(null)
        setQuery('')
        commit(emptyState(), 'The tree is empty again')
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
  }

  useEffect(() => {
    window.addEventListener('keydown', onKeyDownGlobal)
    return () => window.removeEventListener('keydown', onKeyDownGlobal)
  }, [])

  if (!state) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
      </div>
    )
  }

  const isSearching = query.trim().length > 0
  const familyName = state.meta?.familyName || 'Our family'

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Sprout size={21} strokeWidth={2} />
          </div>
          <div className="brand-copy">
            <h1 className="brand-title">{familyName}</h1>
            <p className="brand-sub">Kinship · Family tree</p>
          </div>
        </div>

        <div className="search-wrap">
          <Search size={16} className="search-icon" />
          <input
            ref={searchRef}
            className="search-input"
            placeholder="Search names, places, occupations…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSearchOpen(true)
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 140)}
            aria-label="Search family members"
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => {
                setQuery('')
                searchRef.current?.focus()
              }}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
          {searchOpen && isSearching && (
            <div className="search-results" role="listbox">
              {searchResults.length === 0 ? (
                <div className="search-empty">No one matches “{query.trim()}”.</div>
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
                        {initials(p)}
                      </span>
                    )}
                    <span>
                      <span className="search-result-name" style={{ display: 'block' }}>
                        {fullName(p)}
                      </span>
                      <span className="search-result-meta">
                        {[lifespan(p), p.occupation].filter(Boolean).join(' · ') || 'Family member'}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="topbar-actions">
          <button type="button" className="icon-btn" title="Export family tree" aria-label="Export family tree" onClick={exportData}>
            <Download size={17} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Import family tree"
            aria-label="Import family tree"
            onClick={() => importRef.current?.click()}
          >
            <Upload size={17} />
          </button>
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
            className="icon-btn"
            title="Load sample family"
            aria-label="Load sample family"
            onClick={loadSample}
          >
            <RotateCcw size={16} />
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setForm({ mode: 'add' })}>
            <Plus size={17} />
            <span className="btn-label">Add person</span>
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
              <p className="empty-kicker">Your family, remembered</p>
              <h2 className="empty-title">Every family starts with one name.</h2>
              <p className="empty-text">
                Add the first person to begin your tree. Then link parents, spouses and children,
                add photos, and watch the branches grow.
              </p>
              <div className="empty-actions">
                <button type="button" className="btn btn-primary" onClick={() => setForm({ mode: 'add' })}>
                  <Plus size={17} /> Add the first person
                </button>
                <button type="button" className="btn btn-soft" onClick={loadSample}>
                  <Users size={16} /> Explore the sample family
                </button>
              </div>
              <p className="empty-foot">Everything is stored privately in this browser.</p>
            </div>
          </div>
        ) : (
          <>
            <FamilyTree
              people={people}
              selectedId={selectedId}
              matchedIds={matches}
              onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))}
              onEdit={openEdit}
              onBackgroundClick={() => setSelectedId(null)}
              banner={firstRun}
            />

            {isSearching && (
              <div className="zoom-badge" style={{ left: 'auto', right: 20, bottom: 20 }}>
                <strong>{matches.size}</strong>
                <span>{matches.size === 1 ? 'match' : 'matches'}</span>
              </div>
            )}

            {firstRun && !selected && people.length > 0 && (
              <div className="hint-pill" style={{ bottom: 74 }}>
                <Leaf size={14} />
                <span>
                  A sample family is loaded — explore, edit, or start fresh with <strong>Add person</strong>.
                </span>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={clearAll}
                >
                  Start fresh
                </button>
                <button
                  type="button"
                  className="hint-close"
                  onClick={() => setFirstRun(false)}
                  aria-label="Dismiss"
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
          onConfirm={confirm.onConfirm}
          onClose={() => setConfirm(null)}
        >
          {confirm.body}
        </ConfirmDialog>
      )}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type === 'error' ? 'is-error' : ''}`}>
            {t.type === 'error' ? <AlertTriangle size={15} /> : <Check size={15} />}
            <span>{t.message}</span>
            <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss">
              <X size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

