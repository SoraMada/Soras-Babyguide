import { useState } from 'react'
import type { Entry, EvidenceType } from '../data/schema'
import { POISON_CENTERS, POISON_SOURCE } from '../data/poison'
import { AGE_GROUPS, MAX_MONTHS, ageGroup, formatAge } from '../lib/age'
import {
  AiError, DEFAULT_MODEL, cacheCount, clearCache, deleteKey, getKey, getModel, saveKey, saveModel, testConnection, type AiAnswer,
} from '../services/geminiService'
import { ExternalLink, Icon } from './ui'

const primary = 'tap w-full rounded-xl bg-accent px-4 font-semibold text-card disabled:opacity-50'
const secondary = 'tap rounded-xl border border-line px-4 font-medium disabled:opacity-50'

const date = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })

// --- Alter -----------------------------------------------------------------

export function AgeForm({ months, first, onSave, onSkip }: { months: number; first: boolean; onSave: (months: number) => void; onSkip: () => void }) {
  const [value, setValue] = useState(months)
  const { label, range } = AGE_GROUPS[ageGroup(value)]
  const step = (d: number) => setValue((v) => Math.min(MAX_MONTHS, Math.max(0, v + d)))
  const stepper = 'grid size-14 shrink-0 place-items-center rounded-full border border-line text-2xl disabled:opacity-40'
  return (
    <div className="space-y-5">
      <p className="text-soft">Alle Einträge richten sich nach dem Alter. Es zählt ab heute automatisch weiter und bleibt nur auf diesem Gerät.</p>
      <div className="flex items-center justify-between gap-3">
        <button type="button" className={stepper} onClick={() => step(-1)} disabled={value === 0} aria-label="Einen Monat jünger">−</button>
        <p className="text-center" aria-live="polite">
          <span className="block text-2xl font-semibold">{formatAge(value)}</span>
          <span className="text-soft">{value >= MAX_MONTHS ? 'Angaben gelten bis zum 3. Geburtstag' : `${label}, ${range}`}</span>
        </p>
        <button type="button" className={stepper} onClick={() => step(1)} disabled={value === MAX_MONTHS} aria-label="Einen Monat älter">+</button>
      </div>
      <input type="range" min={0} max={MAX_MONTHS} value={value} onChange={(e) => setValue(Number(e.target.value))} aria-label="Alter in Monaten" aria-valuetext={formatAge(value)} className="h-11 w-full" />
      <button type="button" className={primary} onClick={() => onSave(value)}>
        {first ? 'Los geht’s' : 'Übernehmen'}
      </button>
      {first && (
        <button type="button" className="tap w-full text-soft" onClick={onSkip}>
          Überspringen und mit 1 Jahr starten
        </button>
      )}
    </div>
  )
}

// --- Quellen ---------------------------------------------------------------

const EVIDENCE: Record<EvidenceType, { label: string; style: string }> = {
  evidenzbasiert: { label: 'Evidenzbasiert', style: 'bg-go-soft text-go' },
  erfahrungsheilkunde: { label: 'Erfahrungsheilkunde', style: 'bg-wait-soft text-wait' },
  homoeopathie: { label: 'Homöopathie', style: 'bg-ki-soft text-ki' },
}

export function Sources({ entry }: { entry: Entry }) {
  return (
    <div className="space-y-5">
      <ul className="space-y-4">
        {entry.sources.map((s) => (
          <li key={s.url} className="border-b border-line pb-4">
            <ExternalLink href={s.url}>{s.title}</ExternalLink>
            <p className="text-soft">{s.organization}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-soft">
              <span className={`rounded-md px-2 py-0.5 font-medium ${EVIDENCE[s.evidenceType].style}`}>{EVIDENCE[s.evidenceType].label}</span>
              Geprüft am {date(s.lastChecked)}
            </p>
          </li>
        ))}
      </ul>
      {entry.category === 'food' && entry.memberOf && (
        <p className="text-soft">Die Quellen gelten für die Gruppe „{entry.memberOf.title}“. Dass „{entry.title}“ dazugehört, haben wir selbst zugeordnet.</p>
      )}
      {entry.verificationNote && (
        <div className="rounded-xl bg-wait-soft p-4">
          <h3 className="font-semibold text-wait">Noch offen</h3>
          <p>{entry.verificationNote}</p>
        </div>
      )}
      <div className="space-y-2 text-soft">
        <h3 className="font-semibold text-ink">Was die Einstufung bedeutet</h3>
        <p><strong className="text-ink">Evidenzbasiert:</strong> Empfehlungen von Behörden, Fachgesellschaften und Leitlinien auf Grundlage von Studien.</p>
        <p><strong className="text-ink">Erfahrungsheilkunde:</strong> bewährte Hausmittel. Sie gelten als sanft, sind aber oft nicht durch Studien abgesichert.</p>
        <p><strong className="text-ink">Homöopathie:</strong> traditionelle Zuordnung. Eine Wirkung über den Placebo-Effekt hinaus ist nicht belegt.</p>
        <p>Die Texte sind eigene Zusammenfassungen und ersetzen keine ärztliche Beratung.</p>
      </div>
    </div>
  )
}

export function AiInfo({ answer, cached, entry }: { answer: AiAnswer; cached: boolean; entry: Entry | null }) {
  const rows = [
    ['Modell', answer.model],
    ['Erstellt', date(answer.createdAt)],
    ['Abruf', cached ? 'Aus dem Speicher dieses Geräts, keine neue Anfrage' : 'Gerade neu von Google Gemini abgerufen'],
    ['Grundlage', entry ? `Geprüfter Eintrag „${entry.title}“, von der KI zusammengefasst` : 'Frei von der KI erstellt, ohne geprüften Eintrag'],
  ]
  return (
    <div className="space-y-5">
      <dl className="space-y-3">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-sm text-soft">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div>
        <h3 className="mb-2 font-semibold">Hier kannst du nachprüfen</h3>
        <ul className="space-y-2">
          <li><ExternalLink href="https://www.kindergesundheit-info.de">kindergesundheit-info.de</ExternalLink></li>
          <li><ExternalLink href="https://www.gesund-ins-leben.de">gesund-ins-leben.de</ExternalLink></li>
          <li><ExternalLink href="https://www.dgkj.de">dgkj.de</ExternalLink></li>
        </ul>
      </div>
      <p className="text-soft">KI-Texte sind nicht medizinisch geprüft und können falsch sein. Sie ersetzen keine ärztliche Beratung.</p>
    </div>
  )
}

// --- Giftnotruf ------------------------------------------------------------

export function Poison() {
  return (
    <div className="space-y-4">
      <p>Bei Bewusstlosigkeit, Krampf oder Atemnot zuerst die <a href="tel:112" className="font-semibold text-stop underline">112</a> rufen.</p>
      <ul className="divide-y divide-line">
        {POISON_CENTERS.map((c) => (
          <li key={c.city}>
            <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="flex items-center justify-between gap-4 py-3">
              <span>
                <span className="font-medium">{c.city}</span>
                <span className="block text-sm text-soft">{c.region}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2 font-semibold text-accent">
                <Icon name="phone" className="size-4" /> {c.phone}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-soft">Jede Zentrale hilft auch Anrufenden aus anderen Regionen, wenn deine nicht erreichbar ist. <ExternalLink href={POISON_SOURCE}>Quelle</ExternalLink></p>
    </div>
  )
}

// --- Einstellungen ---------------------------------------------------------

export function Settings({ onChange }: { onChange: () => void }) {
  const [key, setKey] = useState(getKey)
  const [model, setModel] = useState(getModel)
  const [count, setCount] = useState(cacheCount)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  function save() {
    const ok = saveKey(key) && saveModel(model)
    onChange()
    setMessage(ok ? { ok, text: key.trim() ? 'Gespeichert, nur auf diesem Gerät.' : 'Gespeichert. Ohne Key bleibt die KI aus.' } : { ok, text: 'Speichern nicht möglich. Ist der private Modus aktiv?' })
  }

  async function test() {
    setBusy(true)
    setMessage(null)
    try {
      await testConnection(key, model)
      setMessage({ ok: true, text: 'Verbindung klappt.' })
    } catch (e) {
      setMessage({ ok: false, text: e instanceof AiError ? e.message : 'Der Test ist fehlgeschlagen.' })
    }
    setBusy(false)
  }

  const field = 'mt-1 w-full rounded-xl border border-line bg-bg px-4 py-3'
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <p className="text-soft">Die KI ist freiwillig. Suche und geprüfte Einträge funktionieren ohne Key und offline.</p>
      <label className="block font-medium">
        Gemini API-Key
        <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} className={field} />
      </label>
      <label className="block font-medium">
        Modell
        <input type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder={DEFAULT_MODEL} autoCapitalize="off" autoCorrect="off" spellCheck={false} className={field} />
      </label>
      <button type="submit" className={primary}>Speichern</button>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={test} disabled={busy} className={secondary}>{busy ? 'Wird getestet …' : 'Verbindung testen'}</button>
        <button
          type="button"
          className={secondary}
          disabled={!key}
          onClick={() => {
            deleteKey()
            setKey('')
            onChange()
            setMessage({ ok: true, text: 'Key gelöscht.' })
          }}
        >
          Key löschen
        </button>
        <button
          type="button"
          className={secondary}
          disabled={count === 0}
          onClick={() => {
            clearCache()
            setCount(cacheCount())
            onChange()
          }}
        >
          KI-Cache leeren ({count})
        </button>
      </div>
      <p role="status" className={message ? (message.ok ? 'text-go' : 'text-stop') : 'sr-only'}>{message?.text}</p>
      <div className="space-y-2 text-sm text-soft">
        <p><ExternalLink href="https://aistudio.google.com/api-keys">Key im Google AI Studio erstellen</ExternalLink></p>
        <p>Der Key bleibt unverschlüsselt im Speicher dieses Geräts und geht nur an Google. An Google gehen auch deine Suchanfrage, die Altersgruppe und Fotos, die du auswerten lässt. Die App bewahrt die Fotos nicht auf. Gib keine Namen oder persönlichen Daten ein und fotografiere nur die Packung.</p>
      </div>
    </form>
  )
}
