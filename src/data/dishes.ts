import type { AgeGroup, Dish, DishIngredient, Food, FoodStatus } from './schema'

const NOTE =
  'Die Grundzutaten folgen gängigen Rezepten und nicht einer verlinkten Quelle, jedes Rezept kann abweichen. Ampel und Allergene leitet die App aus den Einträgen der Zutaten ab. Die Quellen belegen die allgemeinen Regeln für Familienkost.'

const SEVERITY: Record<FoodStatus, number> = { ok: 0, limited: 1, avoid: 2 }

/** Verschluckbares und rohes Festes macht auch ein sonst geeignetes Gericht gelb. */
const CHOKING = ['nuesse', 'nuss-soja-zutaten', 'haselnussmasse', 'weintrauben', 'kleine-fruechte', 'trockenobst', 'samen-kerne', 'wurst', 'gurke']

/** Je Allergen die Gruppen und Einträge, in denen es üblicherweise steckt */
const ALLERGENS: [string, string[]][] = [
  ['Gluten', ['nudeln-gruppe', 'brot-gruppe', 'weizenmehl-als-zutat', 'paniermehl', 'griess', 'bulgur', 'couscous', 'haferflocken', 'kinderkekse', 'sojasosse', 'falafel', 'bier', 'fischstaebchen']],
  ['Milch', ['kuhmilch', 'butter', 'milchprodukte', 'kaese', 'rohmilchkaese', 'tortellini', 'pesto', 'zaziki', 'nutella', 'kakaobutter', 'sauce-hollandaise']],
  ['Ei', ['eier', 'rohes-ei', 'spaetzle', 'schupfnudeln', 'tortellini', 'kinderkekse']],
  ['Fisch', ['fisch', 'roher-fisch']],
  ['Krebstiere', ['garnelen']],
  ['Weichtiere', ['muscheln']],
  ['Nüsse oder Erdnüsse', ['nuesse', 'nuss-soja-zutaten', 'haselnussmasse', 'erdnuesse-als-zutat', 'nutella', 'pesto']],
  ['Soja', ['tofu', 'edamame', 'sojasosse', 'nutella', 'kakaobutter']],
  ['Sesam', ['sesam', 'sesamoel', 'hummus']],
  ['Sellerie', ['sellerie', 'bruehe']],
  ['Senf', ['senf', 'mayonnaise']],
]
const GLUTEN_FREE = ['glasnudeln', 'reisnudeln', 'linsennudeln']
const BY_NAME: [RegExp, string][] = [[/^Fischsoße$/, 'Fisch'], [/^(Fischstäbchen|Misopaste)$/, 'Gluten'], [/^Sardellen$/, 'Fisch'], [/^Misopaste$/, 'Soja']]

const isIn = (food: Food | undefined, list: string[]) => !!food && (list.includes(food.id) || (!!food.memberOf && list.includes(food.memberOf.id)))
const names = (list: DishIngredient[]) => [...new Set(list.map((i) => i.name))].join(', ')

export const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')

/**
 * Ergänzt Gerichte. Ein Gericht, das es als Lebensmittel schon gibt („Lasagne“),
 * behält dessen Eintrag und bekommt nur die Zutaten dazu.
 */
export function withDishes(foods: Food[], dishes: Dish[]): Food[] {
  const byId = new Map(foods.map((f) => [f.id, f]))
  const template = byId.get('familiengerichte')!
  const result = new Map(byId)

  for (const dish of dishes) {
    const id = slug(dish.name)
    const existing = byId.get(id)
    const base = existing ?? template
    const food = (i: DishIngredient) => (i.entry ? byId.get(i.entry) : undefined)
    const used = dish.ingredients.filter((i) => !i.skip)

    const rate = (age: AgeGroup): Food['ages'][AgeGroup] => {
      if (age === 'm0_3') return template.ages.m0_3
      const baby = age === 'm4_11'
      const red = used.filter((i) => food(i)?.ages[age].status === 'avoid')
      // Was für Babys rot ist, bleibt auch später eine Zutat für kleine Mengen.
      const yellow = used.filter((i) => food(i)?.ages[age].status === 'limited' && (food(i)!.ages.m4_11.status === 'avoid' || isIn(food(i), CHOKING)))
      if (red.length) return { status: 'avoid', note: `Nicht geeignet wegen: ${names(red)}.` }
      if (baby) return dish.rare ? { status: 'avoid', note: 'Noch nicht: meist zu salzig, süß oder fettig.' } : template.ages.m4_11
      if (yellow.length) return { status: 'limited', note: `${dish.rare ? 'Nur ab und zu und in kleiner Menge' : 'Angepasst in Ordnung'}. Vorsicht bei: ${names(yellow)}.` }
      return dish.rare ? { status: 'limited', note: 'Nur ab und zu: meist salzig, süß oder fettig.' } : template.ages[age]
    }
    // Ein vorhandener Eintrag darf durch seine Zutaten strenger werden, nie lockerer.
    const strictest = (age: AgeGroup) => {
      const derived = rate(age)
      return existing && SEVERITY[existing.ages[age].status] >= SEVERITY[derived.status] ? existing.ages[age] : derived
    }

    const allergens = ALLERGENS.filter(([, list]) => dish.ingredients.some((i) => isIn(food(i), list) && i.name !== 'Fischsoße' && !(list.includes('nudeln-gruppe') && GLUTEN_FREE.includes(i.entry ?? '')))).map(([name]) => name)
    for (const i of dish.ingredients) for (const [pattern, name] of BY_NAME) if (pattern.test(i.name) && !allergens.includes(name)) allergens.push(name)

    const animal = used.some((i) => isIn(food(i), ['fleisch', 'fisch', 'eier', 'meeresfruechte']))
    result.set(id, {
      ...base,
      id,
      title: dish.name,
      synonyms: [...new Set([...(existing?.synonyms ?? []), ...(dish.synonyms ?? [])])],
      keywords: existing?.keywords ?? [],
      summary: dish.note,
      ages: { m0_3: strictest('m0_3'), m4_11: strictest('m4_11'), m12_23: strictest('m12_23'), m24_35: strictest('m24_35') },
      preparation: [
        dish.tip,
        ...(dish.ingredients.some((i) => i.skip && i.name === 'Salz') ? ['Die Portion fürs Kind abnehmen, bevor du salzt und würzt.'] : []),
        ...(animal ? ['Fleisch, Fisch und Eier ganz durchgaren.'] : []),
      ],
      tolerance: [
        allergens.length ? `Enthält meistens: ${allergens.join(', ')}. Je nach Rezept und Fertigprodukt kommt mehr dazu.` : 'Nach dem Grundrezept ist keines der häufigsten Allergene dabei. Wurst, Soßen und Fertigprodukte können trotzdem welche enthalten.',
        'Quaddeln, Schwellungen im Gesicht oder Erbrechen kurz nach dem Essen ärztlich abklären. Bei Atemnot sofort 112.',
      ],
      tips: ['Reste zügig in den Kühlschrank stellen. Warme Gerichte vor dem Essen vollständig erhitzen.', 'Tippe auf eine Zutat, um ihren Eintrag zu öffnen.'],
      needsVerification: true,
      verificationNote: [existing?.verificationNote, NOTE].filter(Boolean).join(' '),
      memberOf: existing?.memberOf,
      members: undefined,
      dish: dish.ingredients,
    })
  }
  return [...result.values()]
}
