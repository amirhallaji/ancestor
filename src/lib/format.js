export function fullName(p) {
  return [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Unnamed'
}

export function initials(p) {
  const a = (p.firstName || '').trim()[0] || ''
  const b = (p.lastName || '').trim()[0] || ''
  return (a + b).toUpperCase() || '?'
}

export function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  const date = new Date(y, m - 1, d)
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function yearOf(iso) {
  return iso ? iso.slice(0, 4) : ''
}

export function lifespan(p) {
  const b = yearOf(p.birthDate)
  const d = yearOf(p.deathDate)
  if (b && d) return `${b} – ${d}`
  if (b) return `b. ${b}`
  if (d) return `d. ${d}`
  return ''
}

export function ageOf(p) {
  if (!p.birthDate) return null
  const [y, m, d] = p.birthDate.split('-').map(Number)
  const end = p.deathDate ? p.deathDate.split('-').map(Number) : null
  const now = end ? new Date(end[0], end[1] - 1, end[2]) : new Date()
  let age = now.getFullYear() - y
  const beforeBirthday =
    now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)
  if (beforeBirthday) age -= 1
  return age >= 0 && age < 130 ? age : null
}

export function ageLabel(p) {
  const age = ageOf(p)
  if (age == null) return ''
  return p.deathDate ? `lived ${age} ${age === 1 ? 'year' : 'years'}` : `${age} years old`
}

export function relationGroup(person, relative) {
  if (relative.parentIds.includes(person.id)) return 'parents'
  if (person.parentIds.includes(relative.id)) return 'children'
  if (person.spouseIds.includes(relative.id)) return 'spouses'
  if (person.parentIds.some((pid) => relative.parentIds.includes(pid))) return 'siblings'
  return 'other'
}

export function relationLabel(person, relative) {
  const g = relationGroup(person, relative)
  const fem = relative.gender === 'female'
  const male = relative.gender === 'male'
  if (g === 'parents') return fem ? 'Mother' : male ? 'Father' : 'Parent'
  if (g === 'children') return fem ? 'Daughter' : male ? 'Son' : 'Child'
  if (g === 'spouses') return fem ? 'Wife' : male ? 'Husband' : 'Spouse'
  if (g === 'siblings') return fem ? 'Sister' : male ? 'Brother' : 'Sibling'
  return 'Relative'
}

export function relatedTo(person, all) {
  const groups = { parents: [], children: [], spouses: [], siblings: [] }
  for (const other of all) {
    if (other.id === person.id) continue
    const g = relationGroup(person, other)
    if (g !== 'other') groups[g].push(other)
  }
  const byBirth = (a, b) => (a.birthDate || '9999').localeCompare(b.birthDate || '9999')
  groups.siblings.sort(byBirth)
  groups.children.sort(byBirth)
  return groups
}
