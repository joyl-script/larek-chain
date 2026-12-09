import { PRODUCT_MAP } from '../game/catalog'
import type { AdaptationEvent, LedgerType } from '../game/types'

export type Tone = 'neutral' | 'brand' | 'amber' | 'danger'

export const TYPE_LABEL: Record<LedgerType, string> = {
  capital: 'Капитал',
  delivery: 'Закупка',
  sale: 'Продажа',
  withdraw: 'Вывод',
  automation: 'Автозаказ',
  upgrade: 'Апгрейд',
  open_store: 'Новая точка',
}

export const TYPE_TONE: Record<LedgerType, Tone> = {
  capital: 'neutral',
  delivery: 'amber',
  sale: 'brand',
  withdraw: 'danger',
  automation: 'brand',
  upgrade: 'amber',
  open_store: 'amber',
}

export function signedMoney(value: number): string {
  const abs = new Intl.NumberFormat('ru-RU').format(Math.abs(Math.round(value)))
  return `${value >= 0 ? '+' : '−'}${abs} ₽`
}

export function number(value: number, digits = 0): string {
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function weightLabel(weight: number): string {
  return weight.toFixed(2)
}

export function csvEscape(value: string): string {
  if (/[";\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`
  return value
}

export function describeAdaptEvent(event: AdaptationEvent): string {
  const name = PRODUCT_MAP[event.productId]?.name ?? event.productId
  if (event.reason === 'skip_stockout') {
    return `${name}: день пропущен — товар распродан, фактический спрос неизвестен`
  }
  return `${name}: факт ${event.actual.toFixed(1)} / прогноз ${event.expected.toFixed(1)} → вес ${event.before.toFixed(2)} → ${event.after.toFixed(2)}`
}
