export const LANGS = ['en', 'fa']
export const DEFAULT_LANG = 'fa'
export const persianDigits = '۰۱۲۳۴۵۶۷۸۹'

export function isPersian(lang) {
  return lang === 'fa'
}

export function toPersianDigits(value) {
  return String(value).replace(/\d/g, (d) => persianDigits[Number(d)])
}

export function localizeNumber(value, lang) {
  return isPersian(lang) ? toPersianDigits(value) : String(value)
}

export function personName(p, lang) {
  const faFirst = (p.firstNameFa || '').trim()
  const faLast = (p.lastNameFa || '').trim()
  const enFirst = (p.firstName || '').trim()
  const enLast = (p.lastName || '').trim()
  if (isPersian(lang) && (faFirst || faLast)) {
    return [faFirst, faLast].filter(Boolean).join(' ') || enLast
  }
  return [enFirst, enLast].filter(Boolean).join(' ') || (p.firstNameFa || p.lastNameFa ? [p.firstNameFa, p.lastNameFa].filter(Boolean).join(' ') : '')
}

export function personText(p, field, lang) {
  const faValue = isPersian(lang) ? (p[`${field}Fa`] || '').trim() : ''
  return faValue || (p[field] || '').trim()
}

export function fieldLabel(lang) {
  return lang
}

export function fullName(p, lang = 'en') {
  return personName(p, lang) || ''
}

export function initials(p, lang = 'en') {
  const name = personName(p, lang)
  if (!name) return '?'
  if (isPersian(lang) || /[\u0600-\u06FF]/.test(name)) return name.trim().charAt(0)
  const parts = name.split(/\s+/)
  return (parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : '')).toUpperCase()
}

export function formatDate(iso, lang = 'en') {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  const date = new Date(y, m - 1, d)
  if (isPersian(lang)) {
    const month = date.toLocaleDateString('fa-IR-u-ca-gregory', { month: 'long' })
    return `${toPersianDigits(d)} ${month} ${toPersianDigits(y)}`
  }
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function yearOf(iso, lang = 'en') {
  const y = iso ? iso.slice(0, 4) : ''
  return y && isPersian(lang) ? toPersianDigits(y) : y
}

export function lifespan(p, lang = 'en') {
  const b = yearOf(p.birthDate, lang)
  const d = yearOf(p.deathDate, lang)
  if (isPersian(lang)) {
    if (b) return d ? `${b} – ${d}` : `زادهٔ ${b}`
    if (d) return `درگذشت ${d}`
    return ''
  }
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

export function ageLabel(p, lang = 'en', t = null) {
  const age = ageOf(p)
  if (age == null) return ''
  if (!t) {
    return p.deathDate ? `lived ${age} ${age === 1 ? 'year' : 'years'}` : `${age} years old`
  }
  const fill = (tpl) => tpl.replace('{count}', localizeNumber(age, lang))
  return p.deathDate
    ? fill(age === 1 ? t.age.livedOne : t.age.lived)
    : fill(age === 1 ? t.age.aliveOne : t.age.alive)
}

export function relationGroup(person, relative) {
  if (relative.parentIds.includes(person.id)) return 'parents'
  if (person.parentIds.includes(relative.id)) return 'children'
  if (person.spouseIds.includes(relative.id)) return 'spouses'
  if (person.parentIds.some((pid) => relative.parentIds.includes(pid))) return 'siblings'
  return 'other'
}

export function relationKey(person, relative) {
  const g = relationGroup(person, relative)
  const fem = relative.gender === 'female'
  const male = relative.gender === 'male'
  if (g === 'parents') return fem ? 'mother' : male ? 'father' : 'parent'
  if (g === 'children') return fem ? 'daughter' : male ? 'son' : 'child'
  if (g === 'spouses') return fem ? 'wife' : male ? 'husband' : 'spouse'
  if (g === 'siblings') return fem ? 'sister' : male ? 'brother' : 'sibling'
  return 'relative'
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
export function relationLabel(person, relative, lang = 'en', t = null) {
  if (!t) return relationKey(person, relative)
  return t.relations[relationKey(person, relative)]
}
