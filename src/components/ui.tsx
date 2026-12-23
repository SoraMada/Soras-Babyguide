import { useEffect, useRef, type ReactNode } from 'react'

const PATHS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 4.5 4.5',
  close: 'M6 6l12 12M18 6 6 18',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 8v5m0-8.5v.01',
  gear: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Zm0 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0-7v3.5m0 11V21m9-9h-3.5m-11 0H3m15.4-6.4-2.5 2.5m-7.8 7.8-2.5 2.5m12.8 0-2.5-2.5M8.1 8.1 5.6 5.6',
  reload: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.4M20 4.5v4.9h-4.9',
  phone: 'M6 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 6 6l1.5-2 4.5 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.7a2 2 0 0 1 2-2.2Z',
  chevron: 'm6 9 6 6 6-6',
  spark: 'M11 4l1.7 5.3L18 11l-5.3 1.7L11 18l-1.7-5.3L4 11l5.3-1.7L11 4Zm7.5 11 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z',
  camera: 'M4 7.5h3.5L9 5h6l1.5 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1Zm8 2.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
}

export function Icon({ name, className = 'size-5' }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

export function IconButton({ icon, label, onClick, disabled, className = '' }: { icon: keyof typeof PATHS; label: string; onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} className={`grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-40 ${className}`}>
      <Icon name={icon} />
    </button>
  )
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline underline-offset-2">
      {children}
    </a>
  )
}

/** Bottom-Sheet. Legt einen Verlaufseintrag an, damit die Zurück-Taste es schließt statt die App. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    history.pushState({ sheet: true }, '')
    const onPop = () => close.current()
    addEventListener('popstate', onPop)
    return () => {
      removeEventListener('popstate', onPop)
      dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        history.back()
      }}
      onClick={(e) => e.target === e.currentTarget && history.back()}
    >
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{title}</h2>
          <IconButton icon="close" label="Schließen" onClick={() => history.back()} className="-mr-2 text-soft" />
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((t) => (
        <li key={t} className="relative pl-4 before:absolute before:left-0 before:top-[0.65em] before:size-1.5 before:rounded-full before:bg-current before:opacity-45">
          {t}
        </li>
      ))}
    </ul>
  )
}

export type Action = '112' | '116117' | 'gift'

export function EmergencyActions({ actions, onPoison }: { actions: Action[]; onPoison: () => void }) {
  const base = 'tap flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 font-semibold'
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((a) =>
        a === '112' ? (
          <a key={a} href="tel:112" className={`${base} bg-stop-solid text-white`}>
            <Icon name="phone" className="size-4" /> 112 Notruf
          </a>
        ) : a === '116117' ? (
          <a key={a} href="tel:116117" className={`${base} border border-stop text-stop`}>
            <Icon name="phone" className="size-4" /> 116117
          </a>
        ) : (
          <button key={a} type="button" onClick={onPoison} className={`${base} border border-stop text-stop`}>
            Giftnotruf
          </button>
        ),
      )}
    </div>
  )
}

export function HomeopathyNote() {
  return (
    <p>
      Eine Wirkung über den Placebo-Effekt hinaus ist wissenschaftlich nicht belegt. Homöopathie ersetzt keine ärztliche Behandlung.
    </p>
  )
}
