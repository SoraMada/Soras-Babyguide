import Fuse from 'fuse.js'
import type { Entry } from '../data/schema'

type Word = { word: string; entry: Entry; weight: number }

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const words = (s: string) => normalize(s).split(/[^a-z0-9]+/).filter(Boolean)

// Füllwörter aus ganzen Fragen („darf mein Baby Honig essen“)
const STOP = new Set(
  words(
    `ab aber als am an auf aus baby babys bei beim bekommen bin bis da darf das dem den der die ein eine einem einen einer er es essen
    fur gegen geben gibt habe haben hat hilft ich im in ist jahr jahre jahren kann kind kinder kindern kleinkind kleinkinder konnen man
    mein meine meinem meinen mit monat monate monaten nach nicht oder ob schon sein sich sie sind so tun uber um und unser unsere unter
    vom von vor wann warum was welche wenn wie wieviel wird zu zum zur alt alter`,
  ),
)

export function createSearch(entries: Entry[]) {
  const index: Word[] = entries.flatMap((entry) => {
    const list = (texts: string[], weight: number) =>
      texts.flatMap((t) => words(t).filter((w) => !STOP.has(w)).map((word) => ({ word, entry, weight })))
    return [...list([entry.title], 3), ...list(entry.synonyms, 2.4), ...list(entry.keywords, 1)]
  })

  // Einzelne Wörter statt ganzer Einträge durchsuchen: So lässt sich die
  // Fehlertoleranz an die Wortlänge koppeln („Reis“ darf nicht „Reizhusten“ finden).
  const fuse = new Fuse(index, {
    keys: ['word'],
    includeScore: true,
    ignoreLocation: true,
    ignoreFieldNorm: true,
    threshold: 0.25,
  })

  function hits(token: string): Map<Entry, number> {
    const best = new Map<Entry, number>()
    const add = (w: Word, quality: number) => {
      const score = w.weight * quality
      if (score > (best.get(w.entry) ?? 0)) best.set(w.entry, score)
    }
    for (const w of index) {
      if (w.word === token) add(w, 1.5)
      else if (w.word.startsWith(token)) add(w, 1.1)
      else if (token.length >= 4 && w.word.includes(token)) add(w, 0.9)
      else if (w.word.length >= 4 && token.startsWith(w.word)) add(w, 0.7)
    }
    if (token.length >= 5 && best.size === 0) {
      for (const { item, score = 1 } of fuse.search(token)) {
        // Nur Wörter ähnlicher Länge: sonst passt jedes lange Wort irgendwie.
        if (Math.abs(item.word.length - token.length) <= 2) add(item, 0.8 - score)
      }
    }
    return best
  }

  return (query: string): Entry[] => {
    const tokens = [...new Set(words(query))].filter((t) => !STOP.has(t))
    const total = new Map<Entry, number>()
    for (const token of tokens) {
      for (const [entry, score] of hits(token)) total.set(entry, (total.get(entry) ?? 0) + score)
    }
    return [...total].sort((a, b) => b[1] - a[1]).map(([entry]) => entry)
  }
}
