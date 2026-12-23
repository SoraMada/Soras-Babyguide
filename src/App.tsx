import { useMemo, useRef, useState } from 'react'
import { entries } from './data'
import type { Entry } from './data/schema'
import { AGE_GROUPS, DEFAULT_MONTHS, MAX_MONTHS, ageGroup, currentMonths, formatAge, textsFor, type StoredAge } from './lib/age'
import { createMatcher, createSearch } from './lib/search'
import { readJson, write } from './lib/storage'
import { AiError, MIN_QUERY, askGemini, cacheKey, getCached, getKey, suggestedIds, type AiAnswer, type AiRequest } from './services/geminiService'
import { scanLabel, toJpeg } from './services/labelScan'
import { AiBox, type AiState } from './components/AiBox'
import { EntryCard, STATUS } from './components/EntryCard'
import { ScanButtons, ScanView, type ScanState } from './components/ScanView'
import { AgeForm, AiInfo, Poison, Settings, Sources } from './components/sheets'
import { EmergencyActions, Icon, IconButton, Sheet } from './components/ui'

const AGE_KEY = 'babyguide:age'
const APK_URL = 'https://github.com/SoraMada/Soras-Babyguide/releases/latest/download/babyguide.apk'
const { find, isQuestion } = createSearch(entries)
const matchIngredient = createMatcher(entries)
const byId = new Map(entries.map((e) => [e.id, e]))
/** Ohne die einzelnen Mitglieder der Lebensmittelgruppen, die findet nur die Suche */
const topics = entries.filter((e) => e.category !== 'food' || (!e.memberOf && !e.dish))
const dishes = entries.filter((e) => e.category === 'food' && e.dish).sort((a, b) => a.title.localeCompare(b.title, 'de'))
/** Helfen beim Einschätzen, wenn es zu einem Begriff keinen Eintrag gibt */
const GENERAL = ['grundregeln-essen', 'grundregeln-beschwerden'].map((id) => byId.get(id)!)
const MAX_OTHERS = 12

/** Stehen auch auf der Packung, sind aber normale Lebensmitteleinträge */
const ALSO_INGREDIENT = ['suessstoffe', 'zucker', 'salz']
const isIngredient = (e: Entry) => e.category === 'food' && !!e.ingredient

const FILTERS: Record<string, (e: Entry) => boolean> = {
  Essen: (e) => e.category === 'food',
  Gerichte: (e) => e.category === 'food' && !!e.dish,
  Zutaten: (e) => isIngredient(e) || ALSO_INGREDIENT.includes(e.id),
  Symptome: (e) => e.category !== 'food',
  Hausmittel: (e) => e.category !== 'food' && e.remedies.length > 0,
  Notfall: (e) => e.category !== 'food' && e.emergency,
}

type SheetState =
  | { type: 'age' | 'settings' | 'poison' }
  | { type: 'sources'; entry: Entry }
  | { type: 'ai'; answer: AiAnswer; cached: boolean; entry: Entry | null }

const SHEET_TITLES = { age: 'Wie alt ist dein Kind?', settings: 'Einstellungen', poison: 'Giftnotruf', sources: 'Woher kommt das?', ai: 'Über diese KI-Antwort' }

function Row({ entry, months, remedy, onOpen }: { entry: Entry; months: number; remedy: boolean; onOpen: () => void }) {
  const status = entry.category === 'food' ? STATUS[entry.ages[ageGroup(months)].status] : null
  const hint = remedy && entry.category !== 'food' ? textsFor(entry.remedies, months)[0] : undefined
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-5 py-3.5 text-left">
      {status && <span className={`size-3 shrink-0 rounded-full ${status.dot}`} role="img" aria-label={status.label} />}
      <span className="min-w-0">
        <span className="block text-lg font-medium leading-snug">{entry.title}</span>
        <span className="line-clamp-2 text-soft">{hint ?? entry.summary}</span>
      </span>
    </button>
  )
}

export function App() {
  const [storedAge, setStoredAge] = useState(() => readJson<StoredAge>(AGE_KEY))
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  /** Gericht, von dem aus eine Zutat geöffnet wurde */
  const [fromDish, setFromDish] = useState<Entry | null>(null)
  // KI-Knopf gedrückt: frei fragen, statt die KI auf den ersten Treffer festzulegen
  const [direct, setDirect] = useState(false)
  const [scan, setScan] = useState<ScanState | null>(null)
  const [sheet, setSheet] = useState<SheetState | null>(storedAge ? null : { type: 'age' })
  const [ai, setAi] = useState<{ key: string; state: AiState } | null>(null)
  const running = useRef(false)
  const [, refresh] = useState(0)

  const age = storedAge ?? { months: DEFAULT_MONTHS }
  const months = currentMonths(age)
  const group = ageGroup(months)
  const searching = query.trim().length >= MIN_QUERY

  const results = useMemo(() => {
    const list = searching ? find(query) : filter === 'Gerichte' ? dishes : filter ? topics.filter((e) => filter === 'Zutaten' || !isIngredient(e)) : []
    return filter ? list.filter(FILTERS[filter]!) : list
  }, [query, searching, filter])

  const sentence = useMemo(() => searching && isQuestion(query), [query, searching])
  /** Hier führt die KI, die geprüften Einträge stehen als Vorschläge darunter. */
  const question = sentence || (searching && direct)

  // Beim Suchen ist der beste Treffer sofort offen, beim Stöbern und bei ganzen Sätzen erst nach Antippen.
  const open = (openId && byId.get(openId)) || (searching && !question ? results[0] : undefined) || null

  // Allgemeine Grundregeln sind keine Grundlage, auf die sich die KI beschränken soll.
  const aiEntry = open && !GENERAL.includes(open) ? open : null
  const catalogFor = () => [...new Set([...results.slice(0, 8), ...topics])]
  const request: AiRequest = {
    query,
    group,
    entry: aiEntry,
    catalog: question && !aiEntry ? catalogFor() : undefined,
  }
  const requestKey = cacheKey(request)
  const aiState: AiState = (() => {
    if (!searching) return { status: 'idle' }
    if (ai?.key === requestKey) return ai.state
    const answer = getCached(request)
    return answer ? { status: 'done', answer, cached: true } : { status: 'idle' }
  })()

  const suggested =
    question && !open && aiState.status === 'done' ? suggestedIds(aiState.answer.text).flatMap((id) => byId.get(id) ?? []) : []
  const noHit = searching && results.length === 0 && !filter
  const others = [...new Set([...suggested, ...results, ...(noHit || question ? GENERAL : [])])]
    .filter((e) => e !== open)
    .slice(0, searching ? (question ? 6 : MAX_OTHERS) : undefined)

  /** Einziger Weg zu askGemini: Button oder (bei ganzen Sätzen) Enter, niemals beim Tippen. */
  async function ask(force = false, req: AiRequest = request) {
    if (!searching || running.current) return
    const show = (state: AiState) => setAi({ key: cacheKey(req), state })
    const cached = force ? null : getCached(req)
    if (cached) return show({ status: 'done', answer: cached, cached: true })
    if (!getKey()) return show({ status: 'nokey' })
    running.current = true
    show({ status: 'loading' })
    try {
      show({ status: 'done', answer: await askGemini(req), cached: false })
    } catch (e) {
      show({ status: 'error', message: e instanceof AiError ? e.message : 'Die KI-Anfrage ist fehlgeschlagen.' })
    } finally {
      running.current = false
    }
  }

  function show(id: string | null, dish: Entry | null = null) {
    setOpenId(id)
    setFromDish(dish)
    scrollTo({ top: 0 })
  }

  function askDirect() {
    show(null)
    setDirect(true)
    void ask(false, { query, group, entry: null, catalog: catalogFor() })
  }

  /** Einziger Weg zu scanLabel: ein Foto, das gerade aufgenommen oder ausgewählt wurde. */
  async function readLabel(photo: File | string) {
    if (running.current) return
    running.current = true
    let image = typeof photo === 'string' ? photo : null
    show(null)
    setFilter(null)
    setQuery('')
    setScan({ status: 'loading' })
    try {
      image ??= await toJpeg(photo as File)
      setScan({ status: 'done', result: await scanLabel(image, group), group })
    } catch (e) {
      setScan({ status: 'error', message: e instanceof AiError ? e.message : 'Das Foto konnte nicht ausgewertet werden.', image })
    } finally {
      running.current = false
    }
  }

  function saveAge(value: StoredAge) {
    write(AGE_KEY, JSON.stringify(value))
    setStoredAge(value)
    if (sheet) history.back()
  }
  function reset() {
    setOpenId(null)
    setFromDish(null)
    setDirect(false)
  }
  const skipAge = () => saveAge({ months: DEFAULT_MONTHS })

  const poison = () => setSheet({ type: 'poison' })
  const aiBox = searching && (
    <AiBox
      state={aiState}
      grounded={aiEntry !== null}
      question={request.catalog !== undefined}
      onAsk={ask}
      onSettings={() => setSheet({ type: 'settings' })}
      onPoison={poison}
      onInfo={() => aiState.status === 'done' && setSheet({ type: 'ai', answer: aiState.answer, cached: aiState.cached, entry: aiEntry })}
    />
  )
  const browsing = !searching && !filter
  const idle = browsing && !scan
  const scanButtons = <ScanButtons onFile={readLabel} onNoKey={() => setScan({ status: 'nokey' })} disabled={scan?.status === 'loading'} again={scan?.status === 'done'} />

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between">
        <button type="button" onClick={() => setSheet({ type: 'age' })} className="tap -ml-1 flex items-center gap-1 rounded-full px-1 text-soft" aria-label={`Alter ändern, aktuell ${formatAge(months)}`}>
          <span className="font-medium text-ink">{months >= MAX_MONTHS ? 'Ab 3 Jahre' : AGE_GROUPS[group].label}</span>
          <span>{months >= MAX_MONTHS ? '' : AGE_GROUPS[group].range}</span>
          <Icon name="chevron" className="size-4" />
        </button>
        <IconButton icon="gear" label="Einstellungen" onClick={() => setSheet({ type: 'settings' })} className="-mr-2 text-soft" />
      </header>

      <main className={idle ? 'flex grow flex-col justify-center pb-[18dvh]' : 'pt-2'}>
        <h1 className={idle ? 'mb-5 text-3xl font-semibold tracking-tight' : 'sr-only'}>Was möchtest du nachschlagen?</h1>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            // Einzelne Begriffe beantwortet die lokale Suche, nur ganze Sätze gehen mit Enter an die KI.
            if (question && !open) void ask()
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
          }}
          className={`flex items-center gap-2 rounded-2xl border border-line bg-card pl-4 focus-within:border-accent ${query ? '' : 'pr-4'}`}
        >
          <Icon name="search" className="size-6 shrink-0 text-soft" />
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              reset()
            }}
            maxLength={200}
            placeholder="Suchen: z. B. Honig, Pizza, E 471"
            aria-label="Suchen"
            autoComplete="off"
            className="h-16 min-w-0 grow bg-transparent text-ellipsis text-xl outline-none placeholder:text-base placeholder:text-soft"
          />
          {searching && (
            <button type="button" onClick={askDirect} aria-label="Direkt mit KI suchen" title="Direkt mit KI suchen" className="tap flex shrink-0 items-center gap-1 rounded-xl bg-ki-soft px-3 font-semibold text-ki">
              <Icon name="spark" /> KI
            </button>
          )}
          {query && (
            <IconButton
              icon="close"
              label="Suche leeren"
              className="text-soft"
              onClick={() => {
                setQuery('')
                reset()
              }}
            />
          )}
        </form>

        <div className="mt-3 grid grid-cols-3 gap-1.5" role="group" aria-label="Schnellfilter">
          {Object.keys(FILTERS).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={filter === name}
              onClick={() => {
                setFilter(filter === name ? null : name)
                reset()
              }}
              className={`tap rounded-full px-2.5 text-[0.9rem] ${filter === name ? 'bg-accent font-medium text-card' : 'bg-accent-soft text-accent'}`}
            >
              {name}
            </button>
          ))}
        </div>

        {idle && <div className="mt-4">{scanButtons}</div>}

        {!idle && (
          <div className="mt-5 space-y-4">
            {!searching && filter === 'Zutaten' && !open && scanButtons}
            {browsing && scan && !open && (
              <>
                <ScanView
                  state={scan}
                  group={group}
                  match={matchIngredient}
                  onOpen={(entry) => show(entry.id)}
                  onRetry={() => scan.status === 'error' && scan.image && void readLabel(scan.image)}
                  onSettings={() => setSheet({ type: 'settings' })}
                  onClose={() => setScan(null)}
                />
                {scan.status !== 'loading' && scanButtons}
              </>
            )}
            {fromDish && open && (
              <button type="button" onClick={() => show(fromDish.id)} className="tap px-1 text-left text-soft underline underline-offset-2">
                Zurück zu {fromDish.title}
              </button>
            )}
            {browsing && scan && open && !fromDish && (
              <button type="button" onClick={() => show(null)} className="tap px-1 text-left text-soft underline underline-offset-2">
                Zurück zur Zutatenliste
              </button>
            )}
            {(filter === 'Notfall' || (question && !open && results.slice(0, 3).some((e) => e.category !== 'food' && e.emergency))) && <EmergencyActions actions={['112', '116117', 'gift']} onPoison={poison} />}

            {open && (
              <EntryCard entry={open} months={months} onInfo={() => setSheet({ type: 'sources', entry: open })} onPoison={poison} lookup={(id) => byId.get(id)} onOpen={(entry) => show(entry.id, open)}>
                {aiBox}
              </EntryCard>
            )}

            {question && open && !fromDish && (
              <button type="button" onClick={() => show(null)} className="tap px-1 text-left text-soft underline underline-offset-2">
                Zurück zu allen Vorschlägen
              </button>
            )}

            {question && !open && aiBox}

            {searching && !open && !question && (
              <div className="space-y-4">
                <p className="text-lg" role="status">
                  {filter
                    ? `Dazu gibt es unter „${filter}“ keinen geprüften Eintrag.`
                    : `„${query.trim()}“ steht noch nicht im Verzeichnis. So kannst du es trotzdem einschätzen:`}
                </p>
                {filter ? (
                  <button type="button" onClick={() => setFilter(null)} className="tap font-medium text-accent underline underline-offset-2">
                    In allen Themen suchen
                  </button>
                ) : (
                  aiBox
                )}
              </div>
            )}

            {searching && aiEntry && !question && (
              <button
                type="button"
                onClick={askDirect}
                className="tap px-1 text-left text-soft underline underline-offset-2"
              >
                Nichts Passendes dabei? Direkt mit KI suchen
              </button>
            )}

            {others.length > 0 && (
              <section aria-label={open ? 'Weitere Treffer' : 'Themen'}>
                {(open || question) && (
                  <h2 className="mb-2 px-1 text-soft">{question && !open ? 'Geprüfte Einträge dazu' : searching ? 'Weitere Treffer' : 'Weitere Themen'}</h2>
                )}
                <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
                  {others.map((e) => (
                    <Row
                      key={e.id}
                      entry={e}
                      months={months}
                      remedy={filter === 'Hausmittel'}
                      onOpen={() => show(e.id)}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <footer className="mt-auto pt-6 text-center text-sm text-soft">
        {/* Nicht @capacitor/core importieren: Das setzt window.Capacitor auch im Web, und main.tsx ließe den Service Worker weg. */}
        {idle && !('Capacitor' in window) && (
          <a href={APK_URL} className="tap mb-2 inline-flex items-center font-medium text-accent underline underline-offset-2">
            Android-App laden (APK)
          </a>
        )}
        <p>Ersetzt keine ärztliche Beratung. Im Notfall 112.</p>
      </footer>

      {sheet && (
        <Sheet
          title={SHEET_TITLES[sheet.type]}
          onClose={() => {
            // Erste Altersabfrage weggewischt: wie „Überspringen“, damit sie nicht bei jedem Start kommt.
            if (sheet.type === 'age' && !readJson(AGE_KEY)) {
              write(AGE_KEY, JSON.stringify({ months: DEFAULT_MONTHS }))
              setStoredAge({ months: DEFAULT_MONTHS })
            }
            setSheet(null)
          }}
        >
          {sheet.type === 'age' && <AgeForm months={months} first={!storedAge} onSave={(m) => saveAge({ months: m, since: new Date().toISOString() })} onSkip={skipAge} />}
          {sheet.type === 'settings' && <Settings onChange={() => { setAi(null); refresh((n) => n + 1) }} />}
          {sheet.type === 'poison' && <Poison />}
          {sheet.type === 'sources' && <Sources entry={sheet.entry} />}
          {sheet.type === 'ai' && <AiInfo answer={sheet.answer} cached={sheet.cached} entry={sheet.entry} />}
        </Sheet>
      )}
    </div>
  )
}
