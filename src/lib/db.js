import { openDB } from 'idb'
import { createSampleState, emptyState, SCHEMA_VERSION } from '../data/sample.js'

const DB_NAME = 'kinship-family-tree'
const STORE = 'state'
const KEY = 'tree'

let dbPromise
function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        db.createObjectStore(STORE)
      },
    })
  }
  return dbPromise
}

export function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return `p-${crypto.randomUUID()}`
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

export function normalizeState(raw) {
  if (!raw || !Array.isArray(raw.people)) return null
  const seen = new Set()
  const people = []
  for (const p of raw.people) {
    if (!p || typeof p !== 'object') continue
    const pid = typeof p.id === 'string' && p.id ? p.id : newId()
    if (seen.has(pid)) continue
    seen.add(pid)
    people.push({
      id: pid,
      firstName: str(p.firstName) || str(p.name),
      lastName: str(p.lastName),
      firstNameFa: str(p.firstNameFa),
      lastNameFa: str(p.lastNameFa),
      gender: ['male', 'female', 'other'].includes(p.gender) ? p.gender : '',
      birthDate: validDate(p.birthDate),
      deathDate: validDate(p.deathDate),
      birthPlace: str(p.birthPlace),
      birthPlaceFa: str(p.birthPlaceFa),
      occupation: str(p.occupation),
      occupationFa: str(p.occupationFa),
      photo: typeof p.photo === 'string' ? p.photo : '',
      bio: str(p.bio),
      bioFa: str(p.bioFa),
      parentIds: [],
      spouseIds: [],
    })
  }
  const byId = new Map(people.map((p) => [p.id, p]))
  const clean = (list) => [
    ...new Set((Array.isArray(list) ? list : []).filter((x) => byId.has(x))),
  ]
  for (const src of raw.people) {
    const p = byId.get(src.id)
    if (!p) continue
    p.parentIds = clean(src.parentIds).filter((x) => x !== p.id)
    p.spouseIds = clean(src.spouseIds).filter((x) => x !== p.id)
  }
  for (const p of people) {
    for (const sp of p.spouseIds) {
      const other = byId.get(sp)
      if (other && !other.spouseIds.includes(p.id)) other.spouseIds.push(p.id)
    }
  }
  return {
    version: SCHEMA_VERSION,
    people,
    meta: {
      familyName: str(raw.meta?.familyName),
      familyNameFa: str(raw.meta?.familyNameFa),
      isSample: raw.meta?.isSample === true,
      sampleDismissed: raw.meta?.sampleDismissed === true,
    },
  }
}

function str(v) {
  return typeof v === 'string' ? v.trim() : ''
}
function validDate(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''
}

export async function loadState() {
  try {
    const db = await getDB()
    const saved = await db.get(STORE, KEY)
    if (saved) {
      const normalized = normalizeState(saved)
      if (normalized) return { state: normalized, firstRun: false }
    }
    return { state: createSampleState(), firstRun: true }
  } catch {
    return { state: createSampleState(), firstRun: true }
  }
}

export async function saveState(state) {
  try {
    const db = await getDB()
    await db.put(STORE, state, KEY)
    return true
  } catch {
    return false
  }
}

export async function clearState() {
  try {
    const db = await getDB()
    await db.delete(STORE, KEY)
  } catch {
    /* ignore */
  }
}

export { emptyState, createSampleState }
