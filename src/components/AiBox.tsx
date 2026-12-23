import { toSections, type AiAnswer } from '../services/geminiService'
import { Bullets, EmergencyActions, HomeopathyNote, IconButton } from './ui'

export type AiState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'nokey' }
  | { status: 'error'; message: string }
  | { status: 'done'; answer: AiAnswer; cached: boolean }

type Props = {
  state: AiState
  /** true: es gibt einen geprüften Eintrag, auf den sich die Antwort stützt */
  grounded: boolean
  /** Ganzer Satz erkannt: Die KI ist hier der Hauptweg und steht deutlicher da. */
  question: boolean
  onAsk: (force?: boolean) => void
  onInfo: () => void
  onSettings: () => void
  onPoison: () => void
}

function Answer({ answer, grounded }: { answer: AiAnswer; grounded: boolean }) {
  if (grounded) return <p className="whitespace-pre-line">{answer.text}</p>
  return (
    <div className="space-y-4">
      {toSections(answer.text).map((s, i) => (
        <section key={i} className={s.title === 'Warnzeichen' ? 'rounded-xl bg-stop-soft p-4' : ''}>
          {s.title && (
            <h3 className={`mb-1.5 font-semibold ${s.title === 'Warnzeichen' ? 'text-stop' : ''}`}>
              {s.title}
              {s.title === 'Homöopathie' && <span className="font-normal text-soft"> (Traditionell / Alternativ)</span>}
            </h3>
          )}
          {s.lines.length > 1 ? <Bullets items={s.lines} /> : <p>{s.lines[0]}</p>}
          {s.title === 'Homöopathie' && (
            <div className="mt-2 text-soft">
              <HomeopathyNote />
            </div>
          )}
        </section>
      ))}
    </div>
  )
}

export function AiBox({ state, grounded, question, onAsk, onInfo, onSettings, onPoison }: Props) {
  if (state.status === 'idle' && question)
    return (
      <div className="space-y-3 rounded-2xl border border-ki/30 bg-ki-soft p-4">
        <p>Das klingt nach einer ganzen Frage. Die KI kann passende Antworten vorschlagen.</p>
        <button type="button" onClick={() => onAsk()} className="tap w-full rounded-xl bg-ki px-4 font-semibold text-card">
          KI fragen
        </button>
      </div>
    )
  if (state.status === 'idle')
    return (
      <button type="button" onClick={() => onAsk()} className="tap rounded-xl border border-ki/40 px-4 font-medium text-ki">
        {grounded ? 'KI-Einordnung laden' : 'KI fragen'}
      </button>
    )

  const done = state.status === 'done'
  return (
    <section className="rounded-2xl border border-ki/30 bg-ki-soft p-4" aria-label="KI-Einordnung" aria-live="polite" aria-busy={state.status === 'loading'}>
      <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
        <h2 className="font-semibold text-ki">
          {question ? 'KI-Antwort (ungeprüft)' : done && !grounded ? 'KI-Antwort (nicht in lokaler Datenbank)' : 'KI-Einordnung'}
        </h2>
        {done && (
          <div className="-mr-2 flex text-ki">
            <IconButton icon="reload" label="KI-Antwort neu erstellen" onClick={() => onAsk(true)} />
            <IconButton icon="info" label="Herkunft der KI-Antwort" onClick={onInfo} />
          </div>
        )}
      </div>

      {state.status === 'loading' && <p className="text-soft">Wird erstellt …</p>}

      {state.status === 'nokey' && (
        <p>
          Dafür brauchst du einen eigenen Gemini-Key. Die geprüften Einträge funktionieren ohne.{' '}
          <button type="button" onClick={onSettings} className="font-medium text-ki underline underline-offset-2">
            Einstellungen öffnen
          </button>
        </p>
      )}

      {state.status === 'error' && (
        <div className="space-y-2">
          <p>{state.message}</p>
          <button type="button" onClick={() => onAsk()} className="tap font-medium text-ki underline underline-offset-2">
            Noch einmal versuchen
          </button>
        </div>
      )}

      {done && (
        <div className="space-y-3">
          <Answer answer={state.answer} grounded={grounded} />
          {state.answer.truncated && <p className="text-sm text-wait">Die Antwort wurde am Limit abgeschnitten und ist unvollständig.</p>}
          {!grounded && <EmergencyActions actions={['112', '116117', 'gift']} onPoison={onPoison} />}
          <p className="text-sm text-soft">
            {grounded ? 'KI kann Fehler machen. Es gilt der geprüfte Eintrag darunter.' : 'Ungeprüft. KI kann Fehler machen. Im Zweifel die Kinderarztpraxis fragen.'}
          </p>
        </div>
      )}
    </section>
  )
}
