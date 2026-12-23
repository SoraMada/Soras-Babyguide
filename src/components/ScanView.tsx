import { useRef } from 'react'
import type { AgeGroup, Entry, FoodStatus } from '../data/schema'
import { AGE_GROUPS } from '../lib/age'
import { getKey } from '../services/geminiService'
import type { ScanResult } from '../services/labelScan'
import { STATUS } from './EntryCard'
import { Icon, IconButton } from './ui'

export type ScanState =
  | { status: 'nokey' }
  | { status: 'loading' }
  /** `image` bleibt nur für den zweiten Versuch im Arbeitsspeicher */
  | { status: 'error'; message: string; image: string | null }
  | { status: 'done'; result: ScanResult; group: AgeGroup }

/** Kamera und Galerie sind getrennt: Capacitor öffnet die Kamera nur bei gesetztem `capture`. */
export function ScanButtons({ onFile, onNoKey, disabled, again = false }: { onFile: (file: File) => void; onNoKey: () => void; disabled: boolean; again?: boolean }) {
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const open = (input: HTMLInputElement | null) => (getKey() ? input?.click() : onNoKey())
  const field = (ref: typeof camera, capture?: 'environment') => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      capture={capture}
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0]
        // Sonst löst dasselbe Bild beim zweiten Mal kein change-Ereignis aus.
        e.target.value = ''
        if (file) onFile(file)
      }}
    />
  )
  return (
    <div>
      {field(camera, 'environment')}
      {field(gallery)}
      <button type="button" disabled={disabled} onClick={() => open(camera.current)} className="tap flex w-full items-center justify-center gap-2 rounded-xl border border-ki/40 px-4 font-medium text-ki disabled:opacity-50">
        <Icon name="camera" /> {again ? 'Neues Foto' : 'Zutatenliste fotografieren'}
      </button>
      <p className="mt-1 text-center text-sm text-soft">
        <button type="button" disabled={disabled} onClick={() => open(gallery.current)} className="tap px-2 underline underline-offset-2">
          Vorhandenes Bild wählen
        </button>
        <span className="block">Das Foto geht zur Auswertung an Google.</span>
      </p>
    </div>
  )
}

type Props = {
  state: ScanState
  group: AgeGroup
  match: (ingredient: string) => Entry | null
  onOpen: (entry: Entry) => void
  onRetry: () => void
  onSettings: () => void
  onClose: () => void
}

export function ScanView({ state, group, match, onOpen, onRetry, onSettings, onClose }: Props) {
  const link = 'tap font-medium text-ki underline underline-offset-2'
  return (
    <section className="rounded-2xl border border-line bg-card p-5" aria-label="Zutatenliste" aria-live="polite" aria-busy={state.status === 'loading'}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-2xl font-semibold leading-tight">{(state.status === 'done' && state.result.product) || 'Zutatenliste'}</h2>
        <IconButton icon="close" label="Zutatenliste schließen" onClick={onClose} className="-mr-2 -mt-2 text-soft" />
      </div>
      {state.status === 'loading' && <p className="mt-2 text-soft">Die KI liest die Zutatenliste. Das dauert einen Moment …</p>}
      {state.status === 'nokey' && (
        <div className="mt-2">
          <p>Zum Lesen von Fotos brauchst du einen eigenen Gemini-Key. Einzelne Zutaten und E-Nummern kannst du ohne Key oben ins Suchfeld eintippen.</p>
          <button type="button" onClick={onSettings} className={link}>Einstellungen öffnen</button>
        </div>
      )}
      {state.status === 'error' && (
        <div className="mt-2">
          <p>{state.message}</p>
          {state.image && <button type="button" onClick={onRetry} className={link}>Mit demselben Foto noch einmal versuchen</button>}
        </div>
      )}
      {state.status === 'done' && <Result {...state} scanned={state.group} group={group} match={match} onOpen={onOpen} />}
    </section>
  )
}

const COUNTED: [FoodStatus, string][] = [['avoid', 'nicht geeignet'], ['limited', 'eingeschränkt'], ['ok', 'geeignet']]

function Result({ result, scanned, group, match, onOpen }: { result: ScanResult; scanned: AgeGroup; group: AgeGroup; match: Props['match']; onOpen: Props['onOpen'] }) {
  // Vor dem Beikostalter wäre jede Zutat rot, auch in Säuglingsmilch. Das hilft niemandem.
  const newborn = group === 'm0_3'
  const rows = result.lines.map((line) => {
    const entry = match(line.name)
    const rated = entry?.category === 'food' ? entry.ages[group].status : scanned === group ? line.status : null
    return { ...line, entry, status: newborn ? null : rated, note: entry ? entry.summary : scanned === group ? line.note : '' }
  })
  const counts = COUNTED.map(([status, label]) => [status, label, rows.filter((r) => r.status === status).length] as const).filter(([, , n]) => n > 0)

  return (
    <div className="mt-3 space-y-4">
      {newborn ? (
        <p className="rounded-xl bg-wait-soft p-4 text-wait">
          In den ersten Monaten braucht dein Baby nur Muttermilch oder Säuglingsmilch. Fertige Säuglingsmilch ist streng geregelt und muss nicht Zutat für Zutat geprüft werden.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-1.5" aria-label="Zusammenfassung">
          {counts.map(([status, label, n]) => (
            <li key={status} className={`flex items-center gap-2 rounded-full px-2.5 py-1 text-sm font-medium ${STATUS[status].pill}`}>
              <span className={`size-2.5 rounded-full ${STATUS[status].dot}`} aria-hidden="true" /> {n} {label}
            </li>
          ))}
        </ul>
      )}
      {result.allergens && (
        <p>
          <strong>Allergene laut Packung:</strong> {result.allergens}
        </p>
      )}
      {scanned !== group && !newborn && (
        <p className="rounded-xl bg-wait-soft p-4 text-wait">
          Das Alter hat sich geändert. Die KI-Einschätzungen galten für {AGE_GROUPS[scanned].range} und sind ausgeblendet. Die geprüften Einträge passen sich an.
        </p>
      )}
      {result.truncated && <p className="text-wait">Die Liste war sehr lang und ist hinten abgeschnitten.</p>}

      <ol className="-mx-5 divide-y divide-line border-y border-line">
        {rows.map(({ name, entry, status, note }) => {
          const content = (
            <>
              <span className={`mt-2 size-3 shrink-0 rounded-full ${status ? STATUS[status].dot : 'border border-soft'}`} role="img" aria-label={status ? STATUS[status].label : 'Ohne Bewertung'} />
              <span className="min-w-0 grow">
                <span className="block text-lg font-medium leading-snug">{name}</span>
                {note && <span className="block text-soft">{note}</span>}
                {!entry && <span className="block text-sm text-ki">KI-Einschätzung, ungeprüft</span>}
              </span>
              {entry && <Icon name="chevron" className="mt-1.5 size-5 shrink-0 -rotate-90 text-soft" />}
            </>
          )
          const row = 'flex w-full items-start gap-3 px-5 py-3 text-left'
          return (
            <li key={name}>
              {entry ? (
                <button type="button" onClick={() => onOpen(entry)} className={row}>{content}</button>
              ) : (
                <div className={row}>{content}</div>
              )}
            </li>
          )
        })}
      </ol>
      <p className="text-sm text-soft">
        Je weiter oben, desto mehr ist drin. Die KI hat die Liste abgelesen und kann etwas übersehen oder falsch lesen: Bei Allergien immer selbst auf die Packung schauen. Zeilen mit Pfeil
        führen zum Eintrag mit Quellen.
      </p>
    </div>
  )
}
