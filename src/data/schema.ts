/**
 * Verbindliches Schema für alle Einträge in src/data/*.json.
 *
 * Wird nur von Tests und Skripten ausgeführt. Die App importiert daraus
 * ausschließlich Typen, damit zod nicht im Bundle landet.
 */
import { z } from 'zod'

const text = z.string().trim().min(3)

/** Punkt in einer Liste, optional auf ein Alter in vollendeten Monaten begrenzt. */
const item = z.union([
  text,
  z
    .strictObject({
      text,
      minMonths: z.number().int().min(0).max(35).optional(),
      /** exklusiv: maxMonths 12 heißt „vor dem ersten Geburtstag“ */
      maxMonths: z.number().int().min(1).max(36).optional(),
    })
    .refine((i) => i.minMonths !== undefined || i.maxMonths !== undefined, {
      message: 'Ohne Altersgrenze bitte einen einfachen Text verwenden.',
    }),
])

const source = z.strictObject({
  title: text,
  organization: text,
  url: z.url({ protocol: /^https$/ }),
  evidenceType: z.enum(['evidenzbasiert', 'erfahrungsheilkunde', 'homoeopathie']),
  lastChecked: z.iso.date(),
})

const base = {
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: text,
  // Suchbegriffe dürfen kurz sein („Ei“)
  synonyms: z.array(z.string().trim().min(2)),
  keywords: z.array(z.string().trim().min(2)),
  summary: text.max(170),
  sources: z.array(source).min(1),
  needsVerification: z.boolean(),
  verificationNote: text.optional(),
}

const rating = z.strictObject({
  status: z.enum(['ok', 'limited', 'avoid']),
  note: text,
})

export const foodSchema = z.strictObject({
  ...base,
  category: z.literal('food'),
  ages: z.strictObject({
    m0_3: rating,
    m4_11: rating,
    m12_23: rating,
    m24_35: rating,
  }),
  preparation: z.array(item).min(1),
  tolerance: z.array(item).min(1),
  tips: z.array(item).min(1),
})

/**
 * Lebensmittelgruppe: Jedes Mitglied wird in index.ts zu einem eigenen Eintrag
 * und erbt alles, was es nicht selbst angibt.
 */
export const groupSchema = foodSchema.extend({
  members: z
    .array(
      z.strictObject({
        name: text,
        synonyms: z.array(z.string().trim().min(2)).optional(),
        /** Ersetzt bei diesem Mitglied die Kurzbeschreibung der Gruppe. */
        note: text.max(200).optional(),
        ages: foodSchema.shape.ages.partial().optional(),
        /** zusätzlich zu den Quellen der Gruppe */
        sources: z.array(source).optional(),
      }),
    )
    .min(1),
})

/** Gericht mit Grundzutaten. Ampel, Allergene und Hinweise leitet dishes.ts daraus ab. */
export const dishSchema = z.strictObject({
  name: text,
  synonyms: z.array(z.string().trim().min(2)).optional(),
  note: text.max(170),
  /** Meist salzig, süß oder fettig: höchstens gelb */
  rare: z.literal(true).optional(),
  /** So passt es fürs Kind */
  tip: text.max(200),
  ingredients: z
    .array(
      z.strictObject({
        name: z.string().trim().min(2),
        /** id des Eintrags, dessen Bewertung gilt */
        entry: base.id.optional(),
        /** Für Kinder weglassen; zählt nicht für die Ampel */
        skip: z.literal(true).optional(),
      }),
    )
    .min(2),
})

const healthFields = {
  ...base,
  /** Erscheint unter dem Filter „Notfall“. */
  emergency: z.boolean(),
  /** Sofortmaßnahmen; stehen vor allem anderen. */
  firstSteps: z.array(item),
  redFlags: z.strictObject({
    call112: z.array(item).min(1),
    doctor: z.array(item).min(1),
  }),
  actions: z.array(z.enum(['112', '116117', 'gift'])).min(1),
  remedies: z.array(item),
  taboos: z.array(item).min(1),
  homeopathy: z
    .strictObject({
      remedies: z.array(z.strictObject({ name: text, traditional: text })).min(1),
      note: text.optional(),
    })
    .nullable(),
  medical: z.array(item).min(1),
}

export const healthSchema = z.strictObject({ category: z.literal('health'), ...healthFields })
export const careSchema = z.strictObject({ category: z.literal('care'), ...healthFields })

export type Item = z.infer<typeof item>
export type Source = z.infer<typeof source>
export type EvidenceType = Source['evidenceType']
export type Dish = z.infer<typeof dishSchema>
export type DishIngredient = Dish['ingredients'][number]
export type FoodGroup = z.infer<typeof groupSchema>
export type Food = z.infer<typeof foodSchema> & {
  /** nur bei Mitgliedern einer Gruppe */
  memberOf?: { id: string; title: string }
  /** nur bei der Gruppe selbst: Namen der Mitglieder */
  members?: string[]
  /** aus ingredients.json: Zutat von der Packung statt eines Lebensmittels */
  ingredient?: boolean
  /** nur bei Gerichten: Grundzutaten */
  dish?: DishIngredient[]
}
export type FoodStatus = Food['ages']['m0_3']['status']
export type AgeGroup = keyof Food['ages']
export type Health = z.infer<typeof healthSchema> | z.infer<typeof careSchema>
export type Entry = Food | Health
