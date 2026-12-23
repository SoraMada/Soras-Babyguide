import type { AgeGroup, Item } from '../data/schema'

export const MAX_MONTHS = 36
export const DEFAULT_MONTHS = 12

/** Bereiche in vollendeten Monaten, `to` ist exklusiv. */
export const AGE_GROUPS: Record<AgeGroup, { label: string; range: string; from: number; to: number }> = {
  m0_3: { label: 'Neugeborenes', range: '0–3 Monate', from: 0, to: 4 },
  m4_11: { label: 'Baby', range: '4–11 Monate', from: 4, to: 12 },
  m12_23: { label: '1 Jahr', range: '12–23 Monate', from: 12, to: 24 },
  m24_35: { label: '2 Jahre', range: '24–35 Monate', from: 24, to: 36 },
}

/** Ohne `since` (Abfrage übersprungen) bleibt das Alter stehen. */
export type StoredAge = { months: number; since?: string }

export function currentMonths(age: StoredAge, now = new Date()): number {
  if (!age.since) return age.months
  const since = new Date(age.since)
  let passed = (now.getFullYear() - since.getFullYear()) * 12 + now.getMonth() - since.getMonth()
  if (now.getDate() < since.getDate()) passed--
  return Math.min(MAX_MONTHS, age.months + Math.max(0, passed))
}

export function ageGroup(months: number): AgeGroup {
  if (months < 4) return 'm0_3'
  if (months < 12) return 'm4_11'
  if (months < 24) return 'm12_23'
  return 'm24_35'
}

export function formatAge(months: number): string {
  if (months >= MAX_MONTHS) return '3 Jahre oder älter'
  if (months < 1) return 'unter 1 Monat'
  if (months < 12) return months === 1 ? '1 Monat' : `${months} Monate`
  const years = Math.floor(months / 12)
  const rest = months % 12
  return `${years} ${years === 1 ? 'Jahr' : 'Jahre'}${rest ? `, ${rest} ${rest === 1 ? 'Monat' : 'Monate'}` : ''}`
}

export function textsFor(items: Item[], months: number): string[] {
  const m = Math.min(months, MAX_MONTHS - 1)
  return items.flatMap((i) => {
    if (typeof i === 'string') return [i]
    return m >= (i.minMonths ?? 0) && m < (i.maxMonths ?? Infinity) ? [i.text] : []
  })
}
