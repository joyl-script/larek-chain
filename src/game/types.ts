export type Stage = 'stall' | 'shop' | 'chain'
export type Category = 'food' | 'drink' | 'home' | 'fun'

export type LedgerType =
  | 'capital'
  | 'delivery'
  | 'sale'
  | 'withdraw'
  | 'automation'
  | 'upgrade'
  | 'open_store'

export interface Product {
  id: string
  name: string
  emoji: string
  category: Category
  /** закупочная цена за штуку */
  cost: number
  /** цена продажи за штуку */
  price: number
  /** базовый спрос в день до адаптации */
  baseDemand: number
  /** с какого этапа товар доступен */
  minStage: Stage
}

export interface Store {
  id: string
  name: string
  city: string
  /** коэффициент проходимости: у второй и третьей точки ниже из-за каннибализации */
  traffic: number
}

export interface LedgerItem {
  productId: string
  qty: number
  unitPrice: number
}

export interface LedgerEntry {
  id: number
  day: number
  type: LedgerType
  storeId: string | null
  items: LedgerItem[]
  /** + приход в кассу, − расход из кассы */
  amount: number
  note: string
  balanceAfter: number
}

export interface AutomationRule {
  id: string
  storeId: string
  productId: string
  threshold: number
  qty: number
  enabled: boolean
}

export type AutomationResult = 'ordered' | 'no_money'

export interface AutomationEvent {
  id: number
  day: number
  ruleId: string
  result: AutomationResult
  message: string
  amount: number
}

export type AdaptReason = 'adjust' | 'skip_stockout'

export interface AdaptationEvent {
  id: number
  day: number
  productId: string
  expected: number
  actual: number
  before: number
  after: number
  reason: AdaptReason
}

export interface AdaptationParams {
  /** скорость обучения: доля, на которую вес тянется к фактическому спросу */
  alpha: number
  minWeight: number
  maxWeight: number
}

export interface DayPoint {
  day: number
  cash: number
  revenue: number
  expenses: number
  withdrawn: number
}

export interface GameState {
  day: number
  cash: number
  withdrawn: number
  stage: Stage
  stores: Store[]
  /** остатки: ключ `${storeId}:${productId}` */
  stock: Record<string, number>
  /** вес спроса по товару: влияет на прогноз и рекомендации заказа */
  weights: Record<string, number>
  /** скрытый рыночный тренд (симуляция меняющегося спроса) */
  trends: Record<string, number>
  params: AdaptationParams
  rules: AutomationRule[]
  ledger: LedgerEntry[]
  autoLog: AutomationEvent[]
  adaptLog: AdaptationEvent[]
  history: DayPoint[]
  rngSeed: number
  nextEntryId: number
  nextEventId: number
}
