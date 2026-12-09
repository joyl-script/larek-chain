import type { ReactNode } from 'react'
import type { Tone } from '../lib/format'

const TONE_CLASS: Record<Tone, string> = {
  neutral: 'border-line bg-paper text-muted',
  brand: 'border-brand/25 bg-brand-soft text-brand',
  amber: 'border-amber/30 bg-amber-soft text-amber',
  danger: 'border-danger/25 bg-danger-soft text-danger',
}

const BAR_CLASS: Record<Tone, string> = {
  neutral: 'bg-muted/60',
  brand: 'bg-brand',
  amber: 'bg-amber',
  danger: 'bg-danger',
}

export const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#18493f] disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none'

export const btnGhost =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-panel px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-brand/40 hover:text-brand disabled:cursor-not-allowed disabled:opacity-50'

export const btnDanger =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger hover:text-white'

export const chipInput =
  'h-9 rounded-xl border border-line bg-panel px-2.5 text-sm tabular-nums text-ink transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15'

export const btnSmall =
  'inline-flex items-center justify-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#18493f] disabled:cursor-not-allowed disabled:bg-line disabled:text-muted'

export const btnSmallGhost =
  'inline-flex items-center justify-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-brand/40 hover:text-brand disabled:cursor-not-allowed disabled:opacity-50'

export function Pill({
  children,
  tone = 'neutral',
  title,
  className = '',
}: {
  children: ReactNode
  tone?: Tone
  title?: string
  className?: string
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-5 ${TONE_CLASS[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{children}</section>
}

export function PanelHead({
  title,
  hint,
  action,
}: {
  title: ReactNode
  hint?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5">
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: 'brand' | 'danger'
}) {
  const valueTone = tone === 'brand' ? 'text-brand' : tone === 'danger' ? 'text-danger' : 'text-ink'
  return (
    <div className="rounded-xl border border-line bg-panel px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-[0.09em] text-muted">{label}</div>
      <div className={`mt-0.5 text-lg font-semibold tabular-nums leading-6 ${valueTone}`}>{value}</div>
      {sub ? <div className="text-[11px] text-muted">{sub}</div> : null}
    </div>
  )
}

export function Bar({ ratio, tone = 'brand' }: { ratio: number; tone?: Tone }) {
  const width = Math.max(0, Math.min(1, ratio)) * 100
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line/70">
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${BAR_CLASS[tone]}`}
        style={{ width: `${width}%` }}
      />
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
        checked ? 'border-brand bg-brand' : 'border-line bg-line/80'
      }`}
    >
      <span
        className={`absolute size-3.5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  )
}

export function Empty({
  icon = '🗂️',
  title,
  text,
}: {
  icon?: string
  title: string
  text?: string
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-paper/40 px-4 py-8 text-center">
      <div className="text-2xl" aria-hidden>
        {icon}
      </div>
      <div className="text-sm font-medium">{title}</div>
      {text ? <div className="max-w-sm text-xs text-muted">{text}</div> : null}
    </div>
  )
}
