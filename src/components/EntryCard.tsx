import type { ReactNode } from 'react'
import type { Entry, Food, FoodStatus, Health } from '../data/schema'
import { ageGroup, textsFor } from '../lib/age'
import type { AgeGroup, DishIngredient } from '../data/schema'
import { Bullets, EmergencyActions, HomeopathyNote, Icon, IconButton } from './ui'

export const STATUS: Record<FoodStatus, { label: string; pill: string; dot: string }> = {
  ok: { label: 'Geeignet', pill: 'bg-go-soft text-go', dot: 'bg-go' },
  limited: { label: 'Nur vorbereitet / eingeschränkt', pill: 'bg-wait-soft text-wait', dot: 'bg-wait' },
  avoid: { label: 'Nicht geeignet', pill: 'bg-stop-soft text-stop', dot: 'bg-stop' },
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-4">
      <h3 className="mb-2 font-semibold">{title}</h3>
      {children}
    </section>
  )
}

type Lookup = (id: string) => Entry | undefined

function Ingredients({ items, group, lookup, onOpen }: { items: DishIngredient[]; group: AgeGroup; lookup: Lookup; onOpen: (entry: Entry) => void }) {
  return (
    <ul className="-mx-5 divide-y divide-line border-y border-line">
      {items.map(({ name, entry: id }) => {
        const entry = id ? lookup(id) : undefined
        const status = entry?.category === 'food' ? STATUS[entry.ages[group].status] : null
        const content = (
          <>
            <span className={`size-3 shrink-0 rounded-full ${status?.dot ?? 'border border-soft'}`} role="img" aria-label={status?.label ?? 'Ohne eigenen Eintrag'} />
            <span className="min-w-0 grow">{name}</span>
          </>
        )
        const row = 'tap flex w-full items-center gap-3 px-5 text-left'
        return (
          <li key={name}>
            {entry ? (
              <button type="button" onClick={() => onOpen(entry)} className={row}>
                {content}
                <Icon name="chevron" className="size-5 shrink-0 -rotate-90 text-soft" />
              </button>
            ) : (
              <div className={row}>{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function FoodBody({ entry, months, lookup, onOpen }: { entry: Food; months: number; lookup: Lookup; onOpen: (entry: Entry) => void }) {
  const without = entry.dish?.filter((i) => i.skip) ?? []
  const { status, note } = entry.ages[ageGroup(months)]
  const s = STATUS[status]
  return (
    <>
      <div className={`rounded-xl p-4 ${s.pill}`}>
        <p className="flex items-center gap-2 text-lg font-semibold">
          <span className={`size-3 shrink-0 rounded-full ${s.dot}`} aria-hidden="true" />
          {entry.ingredient && status === 'limited' ? 'Eingeschränkt' : s.label}
        </p>
        <p className="mt-1">{note}</p>
      </div>
      {entry.dish && (
        <Section title="Grundzutaten">
          <Ingredients items={entry.dish.filter((i) => !i.skip)} group={ageGroup(months)} lookup={lookup} onOpen={onOpen} />
        </Section>
      )}
      {without.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold">Oft auch drin, für Kinder weglassen</h3>
          <Ingredients items={without} group={ageGroup(months)} lookup={lookup} onOpen={onOpen} />
        </section>
      )}
      {entry.dish && <p className="text-sm text-soft">Übliches Grundrezept. Deines kann abweichen, bei Allergien immer nachfragen oder auf die Packung schauen.</p>}
      {entry.memberOf && !entry.dish && <p className="text-sm text-soft">Einschätzung für die Gruppe „{entry.memberOf.title}“</p>}
      <Section title={entry.dish ? 'So passt es für dein Kind' : entry.ingredient ? 'Darauf achten' : 'Zubereitung und Sicherheit'}>
        <Bullets items={textsFor(entry.preparation, months)} />
      </Section>
      <Section title="Verträglichkeit und Allergene">
        <Bullets items={textsFor(entry.tolerance, months)} />
      </Section>
      <Section title={entry.dish ? 'Gut zu wissen' : entry.ingredient ? 'Bessere Wahl' : 'Natürliche und sanfte Tipps'}>
        <Bullets items={textsFor(entry.tips, months)} />
      </Section>
      {entry.members && (
        <Section title="Gehört dazu">
          <p>{entry.members.join(', ')}</p>
          <p className="mt-2 text-sm text-soft">Für einzelne davon gelten andere Regeln. Am besten direkt danach suchen.</p>
        </Section>
      )}
    </>
  )
}

function HealthBody({ entry, months, onPoison }: { entry: Health; months: number; onPoison: () => void }) {
  const first = textsFor(entry.firstSteps, months)
  const remedies = textsFor(entry.remedies, months)
  return (
    <>
      <section className="space-y-4 rounded-xl bg-stop-soft p-4">
        {first.length > 0 && (
          <div>
            <h3 className="mb-2 font-semibold">Sofort tun</h3>
            <ol className="list-decimal space-y-1.5 pl-5">
              {first.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </div>
        )}
        <div>
          <h3 className="mb-2 font-semibold text-stop">Sofort 112 rufen</h3>
          <Bullets items={textsFor(entry.redFlags.call112, months)} />
        </div>
        <div>
          <h3 className="mb-2 font-semibold text-stop">Ärztlich abklären</h3>
          <Bullets items={textsFor(entry.redFlags.doctor, months)} />
        </div>
        {!entry.emergency && <EmergencyActions actions={entry.actions} onPoison={onPoison} />}
      </section>

      {remedies.length > 0 && (
        <Section title="Bewährte natürliche Hausmittel">
          <Bullets items={remedies} />
        </Section>
      )}
      <Section title="Tabus">
        <Bullets items={textsFor(entry.taboos, months)} />
      </Section>
      <Section title="Kurz eingeordnet">
        <Bullets items={textsFor(entry.medical, months)} />
      </Section>
      {entry.homeopathy && (
        <details className="group rounded-xl border border-dashed border-line px-4">
          <summary className="tap flex list-none items-center justify-between gap-2 text-soft">
            <span>
              Homöopathie <span className="text-sm">(Traditionell / Alternativ)</span>
            </span>
            <Icon name="chevron" className="size-5 shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-3 pb-4">
            <HomeopathyNote />
            <Bullets items={entry.homeopathy.remedies.map((r) => `${r.name}: traditionell bei ${r.traditional}`)} />
            {entry.homeopathy.note && <p>{entry.homeopathy.note}</p>}
          </div>
        </details>
      )}
    </>
  )
}

type Props = { entry: Entry; months: number; onInfo: () => void; onPoison: () => void; lookup: Lookup; onOpen: (entry: Entry) => void; children?: ReactNode }

/** `children` ist der Platz für die KI-Box zwischen Kopf und geprüftem Inhalt. */
export function EntryCard({ entry, months, onInfo, onPoison, lookup, onOpen, children }: Props) {
  return (
    <article className="rounded-2xl border border-line bg-card p-5" aria-labelledby={`t-${entry.id}`}>
      <div className="flex items-start justify-between gap-2">
        <h2 id={`t-${entry.id}`} className="text-2xl font-semibold leading-tight">
          {entry.title}
        </h2>
        <IconButton icon="info" label={`Quellen zu ${entry.title}`} onClick={onInfo} className="-mr-2 -mt-2 text-accent" />
      </div>
      <p className="mt-1 text-soft">{entry.summary}</p>
      <div className="mt-4 space-y-4">
        {/* Im Notfall zählt der Anruf: vor KI-Box und Text */}
        {entry.category !== 'food' && entry.emergency && <EmergencyActions actions={entry.actions} onPoison={onPoison} />}
        {children}
        {entry.category === 'food' ? (
          <FoodBody entry={entry} months={months} lookup={lookup} onOpen={onOpen} />
        ) : (
          <HealthBody entry={entry} months={months} onPoison={onPoison} />
        )}
        {entry.needsVerification && (
          <button type="button" onClick={onInfo} className="tap text-left text-sm text-wait underline underline-offset-2">
            Teilweise noch nicht abschließend belegt. Details ansehen
          </button>
        )}
      </div>
    </article>
  )
}
