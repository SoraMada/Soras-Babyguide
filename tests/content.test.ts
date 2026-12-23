import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { entries } from '../src/data'
import foods from '../src/data/foods.json'
import groups from '../src/data/groups.json'
import ingredients from '../src/data/ingredients.json'
import dishes from '../src/data/dishes.json'
import health from '../src/data/health.json'
import care from '../src/data/care.json'
import { careSchema, dishSchema, foodSchema, groupSchema, healthSchema, type Food, type Health } from '../src/data/schema'

const files = [
  ['foods.json', foods, foodSchema],
  ['groups.json', groups, groupSchema],
  ['ingredients.json', ingredients, groupSchema],
  ['dishes.json', dishes, dishSchema],
  ['health.json', health, healthSchema],
  ['care.json', care, careSchema],
] as const

describe.each(files)('%s', (_name, data, schema) => {
  it('entspricht dem Schema', () => {
    const result = z.array(schema as z.ZodType).safeParse(data)
    expect(result.success ? '' : z.prettifyError(result.error)).toBe('')
  })
})

// Einschließlich der einzelnen Mitglieder der Lebensmittelgruppen
const all = entries
const allFoods = all.filter((e): e is Food => e.category === 'food')

it('hat eindeutige ids', () => {
  const ids = all.map((e) => e.id)
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
})

// Eine Prüfung über alle Einträge: Bei über 600 wäre ein Test pro Eintrag und Regel nur Rauschen.
const failing = (ok: (e: (typeof all)[number]) => boolean) => all.filter((e) => !ok(e)).map((e) => e.id)

describe('Alle Einträge', () => {
  it('nennen keine Medikamentendosierungen', () => {
    expect(failing((e) => !/\d\s*(mg|µg|mcg|I\.?E\.?)\b|\/\s*kg\b|pro Kilogramm/i.test(JSON.stringify(e)))).toEqual([])
  })

  it('erklären, was bei needsVerification noch offen ist', () => {
    expect(failing((e) => !e.needsVerification || !!e.verificationNote)).toEqual([])
  })

  it('verlinken keine Quelle doppelt', () => {
    expect(failing((e) => new Set(e.sources.map((s) => s.url)).size === e.sources.length)).toEqual([])
  })

  it('haben keine Quelle mit Prüfdatum in der Zukunft', () => {
    const today = new Date(Date.now() + 864e5).toISOString().slice(0, 10)
    expect(failing((e) => e.sources.every((s) => s.lastChecked <= today))).toEqual([])
  })

  it('belegen Homöopathie und die Einordnung dazu getrennt', () => {
    expect(
      failing((e) => {
        const types = e.sources.map((s) => s.evidenceType)
        const usesHomeopathy = e.category !== 'food' && e.homeopathy !== null
        return types.includes('evidenzbasiert') && types.includes('homoeopathie') === usesHomeopathy
      }),
    ).toEqual([])
  })

  it('verweisen nur auf Einträge, die es gibt', () => {
    const titles = all.map((e) => e.title)
    const missing = all.flatMap((e) =>
      [...JSON.stringify(e).matchAll(/(?:Eintrag|siehe(?: auch)?) „([^“]+)“(?: und „([^“]+)“)?/gi)].flatMap((m) =>
        [m[1], m[2]].filter((t) => t && !titles.some((title) => title.startsWith(t))).map((t) => `${e.id}: ${t}`),
      ),
    )
    expect(missing).toEqual([])
  })
})

// Sicherheitskritische Aussagen, die nie versehentlich kippen dürfen.
describe('Sicherheitsregeln', () => {
  const food = (id: string) => allFoods.find((f) => f.id === id)!
  const inGroup = (id: string) => allFoods.filter((f) => f.id === id || f.memberOf?.id === id)
  const allowed = (list: Food[], bad: string[]) =>
    list.flatMap((f) => Object.entries(f.ages).filter(([, r]) => bad.includes(r.status)).map(([age]) => `${f.id} ${age}`))
  const topic = (id: string) => ([...health, ...care] as unknown as Health[]).find((h) => h.id === id)!

  it('Honig ist vor dem ersten Geburtstag tabu', () => {
    expect(food('honig').ages.m0_3.status).toBe('avoid')
    expect(food('honig').ages.m4_11.status).toBe('avoid')
  })

  it('vor dem Beikostalter ist nichts freigegeben', () => {
    const milk = inGroup('saeuglingsmilch')
    expect(allFoods.filter((f) => f.ages.m0_3.status !== 'avoid' && !milk.includes(f)).map((f) => f.id)).toEqual([])
  })

  it('Rohmilchkäse und Fencheltee sind in jeder Altersstufe rot', () => {
    for (const id of ['rohmilchkaese', 'fencheltee'])
      for (const r of Object.values(food(id).ages)) expect(r.status).toBe('avoid')
  })

  it('Verschluckbares ist nie uneingeschränkt grün', () => {
    const risky = [...['weintrauben', 'nuesse', 'apfel'].map(food), ...['kleine-fruechte', 'trockenobst', 'samen-kerne', 'wurst'].flatMap(inGroup)]
    expect(allowed(risky, ['ok'])).toEqual([])
  })

  it('Giftiges, Rohes, Alkohol, Koffein und Erstickungsgefahr sind in jedem Alter rot', () => {
    // Gegart, erhitzt oder ohne Koffein gelten eigene Regeln
    const except = ['speck', 'mayonnaise', 'mehl', 'koffeinfreier-kaffee']
    const never = ['rohes-fleisch', 'roher-fisch', 'rohes-ei', 'roher-teig', 'obstkerne', 'alkohol', 'koffein', 'bonbons-gruppe', 'suessstoffe', 'algen']
    expect(allowed(never.flatMap(inGroup).filter((f) => !except.includes(f.id)), ['ok', 'limited'])).toEqual([])
    expect(except.filter((id) => !food(id))).toEqual([])
  })

  it('Künstliche Farbstoffe, Slush-Eis und Konjak sind in jedem Alter rot, Pökelsalz und Konservierungsstoffe fürs Baby', () => {
    expect(allowed([...inGroup('azofarbstoffe'), food('slush-eis'), food('konjak-e-425')], ['ok', 'limited'])).toEqual([])
    const baby = ['konservierungsstoffe', 'nitritpoekelsalz-gruppe', 'geschmacksverstaerker', 'phosphate', 'kritische-antioxidationsmittel', 'suessstoffe'].flatMap(inGroup)
    expect(baby.filter((f) => f.ages.m4_11.status !== 'avoid').map((f) => f.id)).toEqual([])
  })

  it('Gerichte verweisen nur auf Lebensmittel, die es gibt', () => {
    expect(allFoods.flatMap((f) => (f.dish ?? []).filter((i) => i.entry && !food(i.entry)).map((i) => `${f.id}: ${i.entry}`))).toEqual([])
    expect(allFoods.filter((f) => f.dish && f.members)).toEqual([])
    expect(dishes.length).toBe(new Set(dishes.map((d) => d.name)).size)
  })

  it('kein Gericht ist günstiger bewertet als eine rote Zutat', () => {
    const wrong = allFoods.flatMap((f) =>
      (f.dish ?? []).filter((i) => !i.skip && i.entry).flatMap((i) =>
        (['m4_11', 'm12_23', 'm24_35'] as const).filter((age) => food(i.entry!).ages[age].status === 'avoid' && f.ages[age].status !== 'avoid').map((age) => `${f.id} ${age}: ${i.name}`),
      ),
    )
    expect(wrong).toEqual([])
  })

  it('Gerichte mit rohem Ei, rohem Fisch oder Alkohol sind in jedem Alter rot', () => {
    const list = ['tiramisu', 'carbonara', 'mousse-au-chocolat', 'zabaione', 'caesar-salad', 'vitello-tonnato', 'sushi', 'poke-bowl', 'coq-au-vin', 'boeuf-bourguignon', 'kaesefondue', 'schwarzwaelder-kirschtorte', 'sauerbraten']
    expect(allowed(list.map(food), ['ok', 'limited'])).toEqual([])
  })

  it('nennt Allergene, die in den Zutaten stecken', () => {
    const allergens = (id: string) => String(food(id).tolerance[0])
    expect(allergens('bruschetta')).toBe('Enthält meistens: Gluten. Je nach Rezept und Fertigprodukt kommt mehr dazu.')
    expect(allergens('lasagne')).toMatch(/Gluten, Milch/)
    expect(allergens('pad-thai')).toMatch(/Ei, Krebstiere, Nüsse oder Erdnüsse, Soja, Fisch/)
    expect(allergens('hummus')).toMatch(/Sesam/)
  })

  it('Honig-Regel gilt auch in den Grundregeln', () => {
    expect(JSON.stringify(food('grundregeln-essen'))).toMatch(/Honig drin\? Vor dem ersten Geburtstag nie/)
  })

  it('Honig als Hausmittel erscheint erst ab 12 Monaten', () => {
    for (const h of [...health, ...care] as unknown as Health[])
      for (const i of h.remedies) {
        const t = typeof i === 'string' ? i : i.text
        if (/honig/i.test(t)) expect(typeof i === 'string' ? 0 : (i.minMonths ?? 0)).toBeGreaterThanOrEqual(12)
      }
  })

  it('akute Notfälle bieten keine Homöopathie an', () => {
    for (const id of ['pseudokrupp', 'verschlucken', 'vergiftung', 'atemnot', 'bewusstlosigkeit', 'krampfanfall', 'hirnhautentzuendung', 'verbrennung', 'ertrinken']) {
      expect(topic(id).homeopathy).toBeNull()
      expect(topic(id).emergency).toBe(true)
    }
  })

  it('Fieber unter 3 Monaten ist ein eigenes Warnzeichen', () => {
    const items = topic('fieber').redFlags.doctor
    expect(items.some((i) => typeof i !== 'string' && i.maxMonths === 3 && /38/.test(i.text))).toBe(true)
  })
})
