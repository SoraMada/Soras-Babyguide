import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import foods from '../src/data/foods.json'
import health from '../src/data/health.json'
import care from '../src/data/care.json'
import { careSchema, foodSchema, healthSchema, type Entry, type Food, type Health } from '../src/data/schema'

const files = [
  ['foods.json', foods, foodSchema],
  ['health.json', health, healthSchema],
  ['care.json', care, careSchema],
] as const

describe.each(files)('%s', (_name, data, schema) => {
  it('entspricht dem Schema', () => {
    const result = z.array(schema as z.ZodType).safeParse(data)
    expect(result.success ? '' : z.prettifyError(result.error)).toBe('')
  })
})

const all = [...foods, ...health, ...care] as unknown as Entry[]

it('hat eindeutige ids', () => {
  const ids = all.map((e) => e.id)
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
})

describe.each(all.map((e) => [e.id, e] as const))('%s', (_id, entry) => {
  it('nennt keine Medikamentendosierungen', () => {
    expect(JSON.stringify(entry)).not.toMatch(/\d\s*(mg|µg|mcg|I\.?E\.?)\b|\/\s*kg\b|pro Kilogramm/i)
  })

  it('erklärt, was bei needsVerification noch offen ist', () => {
    if (entry.needsVerification) expect(entry.verificationNote).toBeTruthy()
  })

  it('verlinkt keine Quelle doppelt', () => {
    const urls = entry.sources.map((s) => s.url)
    expect(new Set(urls).size).toBe(urls.length)
  })

  it('hat keine Quelle mit Prüfdatum in der Zukunft', () => {
    const today = new Date(Date.now() + 864e5).toISOString().slice(0, 10)
    for (const s of entry.sources) expect(s.lastChecked <= today).toBe(true)
  })

  it('belegt Homöopathie und die Einordnung dazu getrennt', () => {
    const types = entry.sources.map((s) => s.evidenceType)
    expect(types).toContain('evidenzbasiert')
    const usesHomeopathy = entry.category !== 'food' && entry.homeopathy !== null
    expect(types.includes('homoeopathie')).toBe(usesHomeopathy)
  })
})

// Sicherheitskritische Aussagen, die nie versehentlich kippen dürfen.
describe('Sicherheitsregeln', () => {
  const food = (id: string) => (foods as unknown as Food[]).find((f) => f.id === id)!
  const topic = (id: string) => ([...health, ...care] as unknown as Health[]).find((h) => h.id === id)!

  it('Honig ist vor dem ersten Geburtstag tabu', () => {
    expect(food('honig').ages.m0_3.status).toBe('avoid')
    expect(food('honig').ages.m4_11.status).toBe('avoid')
  })

  it('vor dem Beikostalter ist nichts freigegeben', () => {
    for (const f of foods as unknown as Food[]) expect([f.id, f.ages.m0_3.status]).toEqual([f.id, 'avoid'])
  })

  it('Rohmilchkäse und Fencheltee sind in jeder Altersstufe rot', () => {
    for (const id of ['rohmilchkaese', 'fencheltee'])
      for (const r of Object.values(food(id).ages)) expect(r.status).toBe('avoid')
  })

  it('Verschluckbares ist nie uneingeschränkt grün', () => {
    for (const id of ['weintrauben', 'nuesse', 'apfel'])
      for (const r of Object.values(food(id).ages)) expect(r.status).not.toBe('ok')
  })

  it('Honig als Hausmittel erscheint erst ab 12 Monaten', () => {
    for (const h of [...health, ...care] as unknown as Health[])
      for (const i of h.remedies) {
        const t = typeof i === 'string' ? i : i.text
        if (/honig/i.test(t)) expect(typeof i === 'string' ? 0 : (i.minMonths ?? 0)).toBeGreaterThanOrEqual(12)
      }
  })

  it('akute Notfälle bieten keine Homöopathie an', () => {
    for (const id of ['pseudokrupp', 'verschlucken', 'vergiftung']) {
      expect(topic(id).homeopathy).toBeNull()
      expect(topic(id).emergency).toBe(true)
    }
  })

  it('Fieber unter 3 Monaten ist ein eigenes Warnzeichen', () => {
    const items = topic('fieber').redFlags.doctor
    expect(items.some((i) => typeof i !== 'string' && i.maxMonths === 3 && /38/.test(i.text))).toBe(true)
  })
})
