// Ruft jede Quellen-URL einmal ab und meldet alles, was nicht mit 200 antwortet.
import { readFileSync } from 'node:fs'

const urls = new Map()
for (const file of ['foods', 'groups', 'ingredients', 'health', 'care'])
  for (const entry of JSON.parse(readFileSync(`src/data/${file}.json`, 'utf8')))
    for (const { url } of [...entry.sources, ...(entry.members ?? []).flatMap((m) => m.sources ?? [])]) urls.set(url, [...(urls.get(url) ?? []), entry.id])

const queue = [...urls.keys()]
const bad = []
const retried = new Set()
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let url; (url = queue.pop()); ) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'Mozilla/5.0 (link check)' } })
        await r.body?.cancel()
        if (!r.ok) bad.push(`${r.status} ${url}`)
        else if (/\/404|fehler/i.test(new URL(r.url).pathname)) bad.push(`umgeleitet auf Fehlerseite ${url}`)
      } catch (e) {
        // Langsame Server bekommen einen zweiten Versuch
        if (retried.has(url)) bad.push(`${e.name} ${url}`)
        else {
          retried.add(url)
          queue.push(url)
        }
      }
    }
  }),
)
console.log(`${urls.size} Quellen geprüft, ${bad.length} mit Problem.`)
for (const line of bad) console.log(line, '→', urls.get(line.slice(line.indexOf('http'))).join(', '))
process.exitCode = bad.length ? 1 : 0
