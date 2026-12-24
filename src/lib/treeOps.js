import { newId } from './db.js'

const GENDERS = ['female', 'male', 'other']

function clean(v) {
  return typeof v === 'string' ? v.trim() : ''
}
function dateStr(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''
}

export function sanitizeFields(f = {}) {
  return {
    firstName: clean(f.firstName),
    lastName: clean(f.lastName),
    firstNameFa: clean(f.firstNameFa),
    lastNameFa: clean(f.lastNameFa),
    gender: GENDERS.includes(f.gender) ? f.gender : '',
    birthDate: dateStr(f.birthDate),
    deathDate: dateStr(f.deathDate),
    birthPlace: clean(f.birthPlace),
    birthPlaceFa: clean(f.birthPlaceFa),
    occupation: clean(f.occupation),
    occupationFa: clean(f.occupationFa),
    photo: typeof f.photo === 'string' ? f.photo : '',
    bio: clean(f.bio),
    bioFa: clean(f.bioFa),
  }
}

export function hasCycle(people) {
  const byId = new Map(people.map((p) => [p.id, p]))
  const color = new Map()
  for (const start of people) {
    if (color.get(start.id) === 2) continue
    color.set(start.id, 1)
    const stack = [[start.id, 0]]
    while (stack.length) {
      const frame = stack[stack.length - 1]
      const node = byId.get(frame[0])
      const parents = node.parentIds.filter((id) => byId.has(id))
      if (frame[1] < parents.length) {
        const next = parents[frame[1]++]
        const c = color.get(next)
        if (c === 1) return true
        if (!c) {
          color.set(next, 1)
          stack.push([next, 0])
        }
      } else {
        color.set(frame[0], 2)
        stack.pop()
      }
    }
  }
  return false
}

function uniqueIds(list, byId, excludeId) {
  return [
    ...new Set(
      (Array.isArray(list) ? list : []).filter(
        (id) => typeof id === 'string' && id !== excludeId && byId.has(id),
      ),
    ),
  ]
}

export function addPerson(state, fields, links = {}) {
  const people = state.people.map((p) => ({
    ...p,
    parentIds: [...p.parentIds],
    spouseIds: [...p.spouseIds],
  }))
  const byId = new Map(people.map((p) => [p.id, p]))
  const id = newId()
  const person = { id, ...sanitizeFields(fields), parentIds: [], spouseIds: [] }
  person.parentIds = uniqueIds(links.parents, byId, id)
  person.spouseIds = uniqueIds(links.spouses, byId, id)
  for (const sp of person.spouseIds) {
    const other = byId.get(sp)
    if (!other.spouseIds.includes(id)) other.spouseIds.push(id)
  }
  for (const childId of uniqueIds(links.children, byId, id)) {
    const child = byId.get(childId)
    if (!child.parentIds.includes(id)) child.parentIds.push(id)
  }
  people.push(person)
  return { state: { ...state, people }, id }
}

export function effectiveRels(person, people) {
  const ids = new Set(people.map((p) => p.id))
  return {
    parentIds: person.parentIds.filter((id) => ids.has(id)),
    spouseIds: person.spouseIds.filter((id) => ids.has(id)),
    childIds: people.filter((p) => p.parentIds.includes(person.id)).map((p) => p.id),
  }
}

export function updatePerson(state, id, fields, rels) {
  const people = state.people.map((p) => ({
    ...p,
    parentIds: [...p.parentIds],
    spouseIds: [...p.spouseIds],
  }))
  const byId = new Map(people.map((p) => [p.id, p]))
  const target = byId.get(id)
  if (!target) return { error: 'This person is no longer in the tree.' }
  Object.assign(target, sanitizeFields(fields))
  if (!rels) return { state: { ...state, people } }

  const oldSpouses = new Set(target.spouseIds)
  const oldChildren = new Set(
    people.filter((p) => p.id !== id && p.parentIds.includes(id)).map((p) => p.id),
  )
  const newParents = uniqueIds(rels.parentIds, byId, id)
  const newSpouses = uniqueIds(rels.spouseIds, byId, id)
  const newChildren = uniqueIds(rels.childIds, byId, id)

  target.parentIds = newParents
  target.spouseIds = newSpouses
  for (const p of people) {
    if (p.id === id) continue
    if (newSpouses.includes(p.id)) {
      if (!p.spouseIds.includes(id)) p.spouseIds.push(id)
    } else if (oldSpouses.has(p.id)) {
      p.spouseIds = p.spouseIds.filter((x) => x !== id)
    }
    if (newChildren.includes(p.id)) {
      if (!p.parentIds.includes(id)) p.parentIds.push(id)
    } else if (oldChildren.has(p.id)) {
      p.parentIds = p.parentIds.filter((x) => x !== id)
    }
    p.parentIds = p.parentIds.filter((x) => x !== p.id)
    p.spouseIds = p.spouseIds.filter((x) => x !== p.id)
  }
  target.parentIds = target.parentIds.filter((x) => x !== id)
  target.spouseIds = target.spouseIds.filter((x) => x !== id)

  if (hasCycle(people)) {
    return { error: 'That would create a loop — someone can’t become their own ancestor.' }
  }
  return { state: { ...state, people } }
}

export function deletePerson(state, id) {
  return {
    ...state,
    people: state.people
      .filter((p) => p.id !== id)
      .map((p) => ({
        ...p,
        parentIds: p.parentIds.filter((x) => x !== id),
        spouseIds: p.spouseIds.filter((x) => x !== id),
      })),
  }
}

export function unlink(state, personId, otherId, group) {
  return {
    ...state,
    people: state.people.map((p) => {
      if (p.id === personId) {
        if (group === 'parents') return { ...p, parentIds: p.parentIds.filter((x) => x !== otherId) }
        if (group === 'spouses') return { ...p, spouseIds: p.spouseIds.filter((x) => x !== otherId) }
      }
      if (p.id === otherId) {
        if (group === 'children') return { ...p, parentIds: p.parentIds.filter((x) => x !== personId) }
        if (group === 'spouses') return { ...p, spouseIds: p.spouseIds.filter((x) => x !== personId) }
      }
      return p
    }),
  }
}
