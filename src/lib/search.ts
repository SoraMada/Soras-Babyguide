import Fuse from 'fuse.js'
import type { Entry } from '../data/schema'

type Word = { word: string; entry: Entry; weight: number }

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/** Wortstamm ohne Mehrzahlendung, damit „Kirschkuchen“ die „Kirschen“ findet */
const stem = (w: string) => w.replace(/(en|n|e)$/, (end) => (w.length - end.length >= 6 ? '' : end))

/** „kaese“ → „kase“, so wie normalize() auch „Käse“ schreibt */
const plain = (s: string) => s.replace(/([aou])e/g, '$1')

/** „E 160 a“, „E-160a(ii)“ und „E160a“ sind dasselbe Wort; allein eingetippt reicht auch „160a“. */
const joinENumbers = (s: string) => s.replace(/\be[\s-]*(\d{3,4})(?:\s?([a-f])(?![a-z]))?(?:\s?\(?[iv]+\)?(?![a-z]))?/g, 'e$1$2').replace(/^\s*(\d{3,4}[a-f]?)\s*$/, 'e$1')
const E_NUMBER = /^e\d{3,4}[a-z]*$/

const words = (s: string) => joinENumbers(normalize(s)).split(/[^a-z0-9]+/).filter(Boolean)

// Füllwörter aus ganzen Fragen („darf mein Baby Honig essen“)
const STOP = new Set(
  words(
    `ab aber als am an auf aus baby babys bei beim bekommen bin bis da darf das dem den der die ein eine einem einen einer er es essen
    fur gegen geben gibt habe haben hat hilft ich im in ist jahr jahre jahren kann kind kinder kindern kleinkind kleinkinder konnen man
    mein meine meinem meinen mit monat monate monaten nach nicht oder ob schon sein sich sie sind so tun uber um und unser unsere unter
    vom von vor wann warum was welche wenn wie wieviel wird zu zum zur alt alter`,
  ),
)

// Typisch für ganze Sätze; bei nur drei Wörtern das Erkennungsmerkmal
const SENTENCE = /^(ich|er|sie|es|wir|mein|meine|unser|unsere|was|wie|warum|wieso|wann|wo|darf|kann|soll|muss|ist|hat|hilft|baby|kind|nicht|nichts|kein|keine)$/

/** Häufige kurze Grundwörter; andere vierbuchstabige Wortteile („Trotzphase“ → Hase) sind Zufall. */
const HEADS = new Set(['brot', 'brei', 'reis', 'wein', 'bier', 'kohl', 'obst', 'saft', 'salz', 'mehl'])

/** Zahl der Tippfehler zwischen zwei Wörtern (vertauschte Nachbarn zählen als einer) */
function typos(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1]
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (same ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1)
      d[i]![j] = v
    }
  return d[a.length]![b.length]!
}

/** Beim Weitertippen bleiben die meisten Wörter gleich, nur das letzte ändert sich. */
function memo(fn: (token: string) => Map<Entry, number>) {
  const cache = new Map<string, Map<Entry, number>>()
  return (token: string) => {
    const known = cache.get(token) ?? fn(token)
    cache.set(token, known)
    return known
  }
}

// Beschreiben eine Zutat nur näher („gemahlene Haselnüsse“)
const MODIFIER =
  /^(bio|frisch|getrocknet|gemahlen|gerostet|gehackt|gekocht|nativ|extra|raffiniert|jodiert|fein|ganz|entrahmt|fettarm|pasteurisiert|konzentriert|zugesetzt|rein|europaisch)(e|es|er|en|em)?$/

/** Zutaten, die in vielen Zusammensetzungen vorkommen („Meersalz“, „Reissirup“) */
const ENDINGS: [RegExp, string][] = [
  [/zucker$/, 'zucker'],
  [/(sirup|dicksaft|saftkonzentrat)$/, 'zuckerarten'],
  [/salz$/, 'salz'],
  [/aroma$/, 'aromen'],
]

/**
 * Ordnet eine Zutat von der Packung einem Eintrag zu. Bewusst viel strenger als
 * die Suche: Lieber kein Treffer als eine geprüfte Bewertung für den falschen Stoff.
 */
export function createMatcher(entries: Entry[]) {
  const names = new Map<string, Entry>()
  const singular = (p: string) => p.replace(/(?<=\w{4})(en|er|n|e|s)$/, '')
  // Zutaten zuerst: „Weizenmehl“ im Keks ist nicht der rohe Teig.
  // Tropfen und Kapseln werden anders bewertet als zugesetztes Eisen im Brei. Gerichte stehen auf keiner Zutatenliste.
  const other = (e: Entry) => e.category === 'food' && ([e.id, e.memberOf?.id].includes('nahrungsergaenzung') || e.id === 'grundregeln-essen' || (!!e.dish && !e.memberOf))
  const ordered = entries.filter((e) => !other(e)).sort((a, b) => +('ingredient' in b) - +('ingredient' in a))
  for (const entry of ordered)
    if (entry.category === 'food')
      for (const name of [entry.title, ...entry.synonyms]) {
        const all = words(name.replace(/ als (Zutat|Zusatz)$/, ''))
        const text = all.filter((w) => !E_NUMBER.test(w)).join(' ')
        for (const key of [...all.filter((w) => E_NUMBER.test(w)), text, singular(text)]) if (key && !names.has(key)) names.set(key, entry)
      }

  return (ingredient: string): Entry | null => {
    const number = words(ingredient).find((w) => E_NUMBER.test(w))
    if (number) return names.get(number) ?? null
    // „Lecithine (Soja)“: Die Klammer nennt nur die Herkunft.
    const all = words(ingredient.replace(/\(.*?\)/g, ' '))
    const core = all.filter((w) => !MODIFIER.test(w))
    for (const list of [words(ingredient), all, core]) {
      const p = list.join(' ')
      const found = names.get(p) ?? names.get(singular(p)) ?? names.get(plain(p))
      if (found) return found
    }
    // Honig zählt überall im Namen, weil er vor dem ersten Geburtstag gefährlich ist.
    const id = core.some((w) => /honig(?!melon)/.test(w)) ? 'honig' : ENDINGS.find(([pattern]) => pattern.test(core.at(-1) ?? ''))?.[1]
    return entries.find((e) => e.id === id) ?? null
  }
}

const isMember = (e: Entry) => e.category === 'food' && (!!e.memberOf || !!e.dish)

export function createSearch(entries: Entry[]) {
  const index: Word[] = entries.flatMap((entry) => {
    const list = (texts: string[], weight: number) =>
      texts.flatMap((t) => words(t).filter((w) => !STOP.has(w)).map((word) => ({ word, entry, weight })))
    // „Kirschen“ passt genauer als „Kirschen, Oliven und kleine runde Früchte“
    return [...list([entry.title], words(entry.title).length === 1 ? 3.1 : 3), ...list(entry.synonyms, 2.4), ...list(entry.keywords, 1)]
  })

  const phrase = (s: string) => words(s).join(' ')
  const phrases = new Map<string, Map<Entry, number>>()
  for (const entry of entries) {
    const add = (s: string, bonus: number) => {
      const p = phrase(s)
      const found = phrases.get(p) ?? new Map<Entry, number>()
      phrases.set(p, found.set(entry, Math.max(bonus, found.get(entry) ?? 0)))
    }
    entry.synonyms.forEach((s) => add(s, 2))
    add(entry.title, 3)
  }

  // Einzelne Wörter statt ganzer Einträge durchsuchen: So lässt sich die
  // Fehlertoleranz an die Wortlänge koppeln („Reis“ darf nicht „Reizhusten“ finden).
  const fuse = new Fuse(index, {
    keys: ['word'],
    includeScore: true,
    ignoreLocation: true,
    ignoreFieldNorm: true,
    threshold: 0.25,
  })

  function collect(quality: (word: string) => number): Map<Entry, number> {
    const best = new Map<Entry, number>()
    for (const w of index) {
      const score = w.weight * quality(w.word)
      if (score > (best.get(w.entry) ?? 0)) best.set(w.entry, score)
    }
    return best
  }

  /** Wort steht so (oder als Anfang bzw. Teil eines Wortes) in einem Eintrag. */
  const direct = memo((token) =>
    collect((word) => {
      if (word === token) return 1.5
      if (word.startsWith(token)) return 1.1
      // Kurze Wörter nur am Ende suchen: „Reis“ steckt auch in „Preiselbeeren“
      if (token.length >= 5 ? word.includes(token) : token.length === 4 && word.endsWith(token)) return 0.9
      return 0
    }),
  )

  /** Zusammengesetztes Wort: „Spinatlasagne“ findet Spinat und Lasagne. */
  const compound = (token: string) =>
    collect((word) => {
      if (word.length < 5 && !HEADS.has(word)) return 0
      if (token.startsWith(stem(word))) return 0.95
      const rest = token.slice(0, -word.length)
      return token.endsWith(word) && rest.length >= 3 && /[aeiou]/.test(rest) ? 0.7 : 0
    })

  function fuzzy(token: string): Map<Entry, number> {
    const best = new Map<Entry, number>()
    if (token.length < 5) return best
    for (const { item, score = 1 } of fuse.search(token)) {
      // Fuse schlägt vor, hier wird nachgezählt: Ein Tippfehler ist erlaubt, bei langen Wörtern zwei.
      if (typos(token, item.word) > (token.length >= 10 ? 2 : 1)) continue
      // Bei kurzen Wörtern muss der Anfang stimmen, sonst wird „Warzen“ zu „Würzen“
      if (token.length <= 6 && token.slice(0, 2) !== item.word.slice(0, 2)) continue
      const value = item.weight * (0.8 - score)
      if (value > (best.get(item.entry) ?? 0)) best.set(item.entry, value)
    }
    return best
  }

  /** Von genau nach ungenau: Die nächste Stufe läuft nur, wenn die vorige nichts findet. */
  const hits = memo((token) => {
    // Eine andere Ziffer ist ein anderer Stoff, deshalb hier keine Fehlertoleranz.
    if (E_NUMBER.test(token)) {
      const found = direct(token)
      return found.size ? found : direct(token.replace(/[a-z]+$/, ''))
    }
    // Tippfehler gehen vor Zerlegen: „Weintraubn“ ist kein Wein.
    for (const step of [() => direct(token), () => direct(plain(token)), () => fuzzy(token), () => compound(token)]) {
      const found = step()
      if (found.size) return found
    }
    return new Map()
  })

  const contentWords = (query: string) => {
    const list = [...new Set(words(query))].filter((t) => !STOP.has(t))
    // Einzelne Buchstaben („E-Nummern“) würden sonst jeden Wortanfang treffen.
    return list.some((t) => t.length > 1) ? list.filter((t) => t.length > 1) : list
  }

  function find(query: string): Entry[] {
    const whole = phrase(query)
    const total = new Map(phrases.get(whole) ?? phrases.get(plain(whole)))
    // Feste Wendung im Satz: „klingt als wäre Nase zu“ enthält „Nase zu“
    for (const [p, found] of phrases)
      if (p !== whole && p.includes(' ') && ` ${whole} `.includes(` ${p} `))
        for (const [entry, bonus] of found) total.set(entry, Math.max(bonus, total.get(entry) ?? 0))
    for (const token of contentWords(query))
      for (const [entry, score] of hits(token)) total.set(entry, (total.get(entry) ?? 0) + score)
    // Bei Gleichstand das Allgemeinere zuerst: „Käse“ vor „Harzer Käse“
    return [...total]
      .sort((a, b) => b[1] - a[1] || +isMember(a[0]) - +isMember(b[0]) || a[0].title.length - b[0].title.length)
      .map(([entry]) => entry)
  }

  /**
   * Unterscheidet ohne KI einen Suchbegriff von einer frei formulierten Frage.
   * Deckt ein Eintrag alle wichtigen Wörter ab („Darf mein Baby Honig essen?“),
   * reicht die lokale Suche, und es wird keine KI-Anfrage verbraucht.
   */
  function isQuestion(query: string): boolean {
    const all = words(query)
    const sentence = all.length >= 4 || (all.length === 3 && (query.includes('?') || all.some((w) => SENTENCE.test(w))))
    if (!sentence || phrases.has(all.join(' '))) return false
    const [first, ...rest] = contentWords(query).map(direct)
    return !first || ![...first.keys()].some((entry) => rest.every((found) => found.has(entry)))
  }

  return { find, isQuestion }
}
