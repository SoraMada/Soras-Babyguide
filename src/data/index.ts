import type { Entry, Food, FoodGroup, Health } from './schema'
import foods from './foods.json'
import groups from './groups.json'
import ingredients from './ingredients.json'
import health from './health.json'
import care from './care.json'

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')

/** Macht aus einer Gruppe ihren eigenen Eintrag und je einen pro Mitglied. */
function expand({ members, ...group }: FoodGroup): Food[] {
  return [
    { ...group, members: members.map((m) => m.name) },
    ...members.map((m) => ({
      ...group,
      id: slug(m.name),
      title: m.name,
      synonyms: m.synonyms ?? [],
      keywords: [],
      summary: m.note ?? group.summary,
      ages: { ...group.ages, ...m.ages },
      sources: [...(m.sources ?? []), ...group.sources.filter((s) => !m.sources?.some((x) => x.url === s.url))],
      memberOf: { id: group.id, title: group.title },
    })),
  ]
}

// Die JSON-Dateien werden von tests/content.test.ts gegen schema.ts geprüft
// (läuft als Teil von `npm run build`), deshalb ist der Cast hier sicher.
export const entries: Entry[] = [
  ...(foods as unknown as Food[]),
  ...(groups as unknown as FoodGroup[]).flatMap(expand),
  ...(ingredients as unknown as FoodGroup[]).flatMap(expand).map((e) => ({ ...e, ingredient: true })),
  ...(health as unknown as Health[]),
  ...(care as unknown as Health[]),
]
