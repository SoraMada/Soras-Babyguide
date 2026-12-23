import type { Entry, Food, Health } from './schema'
import foods from './foods.json'
import health from './health.json'
import care from './care.json'

// Die JSON-Dateien werden von tests/content.test.ts gegen schema.ts geprüft
// (läuft als Teil von `npm run build`), deshalb ist der Cast hier sicher.
export const entries: Entry[] = [
  ...(foods as unknown as Food[]),
  ...(health as unknown as Health[]),
  ...(care as unknown as Health[]),
]
