import {
  PRODUCTS,
  PRODUCT_MAP,
  STAGE_DEMAND,
  STAGE_LABEL,
  STORE_TEMPLATES,
  isStageAtLeast,
  productsForStage,
} from './catalog'
import { clamp, mulberry32, round3 } from './rng'
import type {
  AdaptationEvent,
  AdaptationParams,
  AutomationEvent,
  AutomationRule,
  Category,
  DayPoint,
  GameState,
  LedgerEntry,
  LedgerItem,
  LedgerType,
  Product,
  Stage,
  Store,
} from './types'

export const START_CAPITAL = 7000
export const STORE_COST = 15000
export const UPGRADE_COST: Record<'shop' | 'chain', number> = { shop: 12000, chain: 25000 }
export const DEFAULT_PARAMS: AdaptationParams = { alpha: 0.15, minWeight: 0.5, maxWeight: 1.8 }
export const MAX_STORES: Record<Stage, number> = { stall: 1, shop: 2, chain: 3 }
export const MAX_BULK: Record<Stage, number> = { stall: 7, shop: 14, chain: 30 }
export const DEMO_SEED = 42
export const AUTOMATION_FROM: Stage = 'shop'

const STARTING_STOCK: Record<string, number> = {
  water: 12,
  bread: 10,
  apples: 5,
  choco: 6,
}

export function stockKey(storeId: string, productId: string): string {
  return `${storeId}:${productId}`
}

export function money(value: number): string {
  return `${new Intl.NumberFormat('ru-RU').format(Math.round(value))} ₽`
}

/** Множитель дня: выходные по-разному влияют на категории. */
export function dayFactor(category: Category, day: number): number {
  const dow = day % 7
  const weekend = dow === 5 || dow === 6
  const table: Record<Category, [number, number]> = {
    food: [1, 1.08],
    drink: [1, 1.25],
    home: [1.05, 0.9],
    fun: [0.9, 1.35],
  }
  const pair = table[category]
  return weekend ? pair[1] : pair[0]
}

function addEntry(
  s: GameState,
  data: {
    day: number
    type: LedgerType
    storeId: string | null
    items?: LedgerItem[]
    note: string
    delta: number
  },
): LedgerEntry {
  s.cash = Math.round(s.cash + data.delta)
  const entry: LedgerEntry = {
    id: s.nextEntryId++,
    day: data.day,
    type: data.type,
    storeId: data.storeId,
    items: data.items ?? [],
    amount: data.delta,
    note: data.note,
    balanceAfter: s.cash,
  }
  s.ledger.push(entry)
  return entry
}

function pushAuto(
  s: GameState,
  rule: AutomationRule,
  result: AutomationEvent['result'],
  message: string,
  amount: number,
): void {
  s.autoLog.unshift({
    id: s.nextEventId++,
    day: s.day,
    ruleId: rule.id,
    result,
    message,
    amount,
  })
  if (s.autoLog.length > 60) s.autoLog.length = 60
}

function pushAdapt(s: GameState, event: Omit<AdaptationEvent, 'id'>): void {
  s.adaptLog.unshift({ id: s.nextEventId++, ...event })
  if (s.adaptLog.length > 60) s.adaptLog.length = 60
}

export function initialState(seed: number = DEMO_SEED): GameState {
  const rng = mulberry32(seed)
  const state: GameState = {
    day: 1,
    cash: 0,
    withdrawn: 0,
    stage: 'stall',
    stores: [{ id: 'store-1', ...STORE_TEMPLATES[0] }],
    stock: {},
    weights: {},
    trends: {},
    params: { ...DEFAULT_PARAMS },
    rules: [],
    ledger: [],
    autoLog: [],
    adaptLog: [],
    history: [],
    rngSeed: seed,
    nextEntryId: 1,
    nextEventId: 1,
  }

  for (const product of PRODUCTS) {
    state.weights[product.id] = 1
    state.trends[product.id] = round3(0.9 + rng() * 0.2)
  }

  const store = state.stores[0]
  let stockCost = 0
  for (const product of productsForStage('stall')) {
    const qty = STARTING_STOCK[product.id] ?? 0
    if (qty <= 0) continue
    state.stock[stockKey(store.id, product.id)] = qty
    stockCost += qty * product.cost
  }

  // Стартовый запас — часть капитала, а не расход первого дня: иначе
  // «прибыль от продаж» на старте выглядела бы отрицательной. Поэтому в кассу
  // вносится капитал за вычетом товара, а товар сразу стоит на полке.
  addEntry(state, {
    day: 1,
    type: 'capital',
    storeId: null,
    note: `Стартовый капитал ${money(START_CAPITAL)}: ${money(START_CAPITAL - stockCost)} в кассе + ${money(stockCost)} товара на полке`,
    delta: START_CAPITAL - stockCost,
  })
  state.history.push({
    day: 1,
    cash: state.cash,
    revenue: 0,
    expenses: 0,
    withdrawn: 0,
  })

  return state
}

function clone(s: GameState): GameState {
  return {
    ...s,
    stores: s.stores.map((store) => ({ ...store })),
    stock: { ...s.stock },
    weights: { ...s.weights },
    trends: { ...s.trends },
    params: { ...s.params },
    rules: s.rules.map((rule) => ({ ...rule })),
    ledger: [...s.ledger],
    autoLog: [...s.autoLog],
    adaptLog: [...s.adaptLog],
    history: [...s.history],
  }
}

export function tickDay(state: GameState): GameState {
  const s = clone(state)
  s.day += 1
  const day = s.day
  const rng = mulberry32(s.rngSeed)
  const { alpha, minWeight, maxWeight } = s.params
  const stageMult = STAGE_DEMAND[s.stage]
  let expenses = 0

  // 1. Автозаказ в начале дня, до продаж.
  if (isStageAtLeast(s.stage, AUTOMATION_FROM)) {
    for (const rule of s.rules) {
      if (!rule.enabled) continue
      const product = PRODUCT_MAP[rule.productId]
      if (!product) continue
      const key = stockKey(rule.storeId, rule.productId)
      const have = s.stock[key] ?? 0
      if (have >= rule.threshold) continue
      const cost = product.cost * rule.qty
      if (s.cash < cost) {
        pushAuto(
          s,
          rule,
          'no_money',
          `${product.name}: остаток ${have} < ${rule.threshold}, нужно ${money(cost)}, в кассе ${money(s.cash)}`,
          0,
        )
        continue
      }
      s.stock[key] = have + rule.qty
      expenses += cost
      addEntry(s, {
        day,
        type: 'automation',
        storeId: rule.storeId,
        items: [{ productId: product.id, qty: rule.qty, unitPrice: product.cost }],
        note: `Автозаказ: остаток ${have} < ${rule.threshold}, заказано ${rule.qty} шт`,
        delta: -cost,
      })
      pushAuto(
        s,
        rule,
        'ordered',
        `${product.name}: остаток ${have} < ${rule.threshold} → заказ ${rule.qty} шт за ${money(cost)}`,
        -cost,
      )
    }
  }

  // 2. Продажи по каждому магазину.
  const observations = new Map<string, { expected: number; actual: number; censored: boolean }>()
  let revenue = 0

  for (const store of s.stores) {
    for (const product of PRODUCTS) {
      if (!isStageAtLeast(s.stage, product.minStage)) continue
      const key = stockKey(store.id, product.id)
      const stock = s.stock[key] ?? 0
      const weight = s.weights[product.id] ?? 1
      const trend = s.trends[product.id] ?? 1
      const factor = dayFactor(product.category, day)
      const noise = 0.75 + rng() * 0.5

      const expected = product.baseDemand * weight * stageMult * store.traffic * factor
      // Дробный спрос разыгрываем как «сколько целых покупок + бросок на остаток»,
      // иначе редкие товары (велосипед) не продавались бы вообще.
      const rawDemand = product.baseDemand * trend * stageMult * store.traffic * factor * noise
      const demand = Math.floor(rawDemand) + (rng() < rawDemand % 1 ? 1 : 0)
      const sold = Math.min(demand, stock)

      if (sold > 0) {
        const amount = sold * product.price
        s.stock[key] = stock - sold
        revenue += amount
        addEntry(s, {
          day,
          type: 'sale',
          storeId: store.id,
          items: [{ productId: product.id, qty: sold, unitPrice: product.price }],
          note: `Продажа: ${product.name} × ${sold}`,
          delta: amount,
        })
      }

      const obs = observations.get(product.id) ?? { expected: 0, actual: 0, censored: false }
      obs.expected += expected
      obs.actual += sold
      // Если товар распродан, фактический спрос неизвестен: такие данные нельзя
      // использовать для адаптации, иначе вес будет падать из-за пустой полки.
      if (stock === 0 || demand > stock) obs.censored = true
      observations.set(product.id, obs)
    }
  }

  // 3. Адаптация веса спроса по наблюдениям.
  for (const product of PRODUCTS) {
    const before = s.weights[product.id] ?? 1
    const obs = observations.get(product.id)
    if (!obs || obs.expected <= 0) continue

    if (obs.censored) {
      pushAdapt(s, {
        day,
        productId: product.id,
        expected: obs.expected,
        actual: obs.actual,
        before,
        after: before,
        reason: 'skip_stockout',
      })
      continue
    }

    // Сглаживание (псевдосчёт +1) не даёт редким товарам скатывать вес
    // из-за одного дня без продаж.
    const ratio = (obs.actual + 1) / (obs.expected + 1)
    const after = round3(clamp(before * (1 + alpha * (ratio - 1)), minWeight, maxWeight))
    s.weights[product.id] = after
    if (Math.abs(after - before) >= 0.002) {
      pushAdapt(s, {
        day,
        productId: product.id,
        expected: obs.expected,
        actual: obs.actual,
        before,
        after,
        reason: 'adjust',
      })
    }
  }

  // 4. Рынок живёт своей жизнью: скрытый тренд дрейфует каждый день.
  for (const product of PRODUCTS) {
    const trend = s.trends[product.id] ?? 1
    s.trends[product.id] = round3(clamp(trend * (1 + (rng() - 0.5) * 0.14), 0.7, 1.45))
  }

  s.history.push({
    day,
    cash: s.cash,
    revenue,
    expenses,
    withdrawn: s.withdrawn,
  })
  s.rngSeed = Math.floor(rng() * 4294967296)
  return s
}

export function advanceDays(state: GameState, days: number): GameState {
  const safeDays = Math.max(1, Math.min(Math.floor(days), 60))
  let next = state
  for (let i = 0; i < safeDays; i += 1) next = tickDay(next)
  return next
}

export function forecastDemand(state: GameState, storeId: string, productId: string): number {
  const product = PRODUCT_MAP[productId]
  const store = state.stores.find((item) => item.id === storeId)
  if (!product || !store) return 0
  const weight = state.weights[productId] ?? 1
  return (
    product.baseDemand * weight * STAGE_DEMAND[state.stage] * store.traffic *
    dayFactor(product.category, state.day + 1)
  )
}

export function suggestedOrder(
  state: GameState,
  storeId: string,
  productId: string,
  days = 3,
): number {
  const forecast = forecastDemand(state, storeId, productId)
  const key = stockKey(storeId, productId)
  const stock = state.stock[key] ?? 0
  return Math.max(1, Math.ceil(forecast * days - stock))
}

export interface ActionResult {
  state: GameState
  error?: string
}

export function buyStock(
  state: GameState,
  storeId: string,
  productId: string,
  qty: number,
): ActionResult {
  const product = PRODUCT_MAP[productId]
  const store = state.stores.find((item) => item.id === storeId)
  if (!product || !store) return { state, error: 'Товар или точка не найдены' }
  if (!isStageAtLeast(state.stage, product.minStage)) {
    return { state, error: `«${product.name}» появится на этапе «${STAGE_LABEL[product.minStage]}»` }
  }
  const count = Math.floor(qty)
  if (!Number.isFinite(count) || count <= 0) return { state, error: 'Укажите количество больше нуля' }
  const total = product.cost * count
  if (state.cash < total) return { state, error: `Не хватает денег: нужно ${money(total)}` }

  const next = clone(state)
  const key = stockKey(storeId, productId)
  next.stock[key] = (next.stock[key] ?? 0) + count
  addEntry(next, {
    day: next.day,
    type: 'delivery',
    storeId,
    items: [{ productId, qty: count, unitPrice: product.cost }],
    note: `Закупка: ${product.name} × ${count}`,
    delta: -total,
  })
  return { state: next }
}

export function withdrawCash(state: GameState, amount: number): ActionResult {
  const sum = Math.floor(amount)
  if (!Number.isFinite(sum) || sum <= 0) return { state, error: 'Укажите сумму больше нуля' }
  if (state.cash < sum) return { state, error: `В кассе только ${money(state.cash)}` }

  const next = clone(state)
  next.withdrawn += sum
  addEntry(next, {
    day: next.day,
    type: 'withdraw',
    storeId: null,
    note: 'Вывод прибыли владельцу',
    delta: -sum,
  })
  return { state: next }
}

export interface StageGate {
  next: Stage
  cost: number
  requirements: Array<{ label: string; hint: string; ok: boolean }>
  ready: boolean
}

export function nextStageInfo(state: GameState): StageGate | null {
  if (state.stage === 'chain') return null
  const next: Stage = state.stage === 'stall' ? 'shop' : 'chain'
  const cost = UPGRADE_COST[next as 'shop' | 'chain']
  const requirements: StageGate['requirements'] = []

  if (next === 'shop') {
    requirements.push({
      label: 'Проработать 5 дней',
      hint: `${Math.min(state.day, 5)} / 5`,
      ok: state.day >= 5,
    })
  } else {
    requirements.push({
      label: 'Открыть вторую точку',
      hint: `${state.stores.length} / 2`,
      ok: state.stores.length >= 2,
    })
    requirements.push({
      label: 'Проработать 12 дней',
      hint: `${Math.min(state.day, 12)} / 12`,
      ok: state.day >= 12,
    })
  }
  requirements.push({
    label: `Накопить ${money(cost)} в кассе`,
    hint: `${money(Math.min(state.cash, cost))} / ${money(cost)}`,
    ok: state.cash >= cost,
  })

  return { next, cost, requirements, ready: requirements.every((item) => item.ok) }
}

export function upgradeStage(state: GameState): ActionResult {
  const info = nextStageInfo(state)
  if (!info) return { state, error: 'Это максимальный этап развития' }
  if (!info.ready) return { state, error: 'Условия перехода ещё не выполнены' }

  const next = clone(state)
  addEntry(next, {
    day: next.day,
    type: 'upgrade',
    storeId: null,
    note: `Переход: ${STAGE_LABEL[state.stage]} → ${STAGE_LABEL[info.next]}`,
    delta: -info.cost,
  })
  next.stage = info.next
  return { state: next }
}

export function openStore(state: GameState): ActionResult {
  if (state.stage === 'stall') {
    return { state, error: 'Вторую точку можно открыть на этапе «Магазин»' }
  }
  if (state.stores.length >= MAX_STORES[state.stage]) {
    return { state, error: `На этапе «${STAGE_LABEL[state.stage]}» доступно точек: ${MAX_STORES[state.stage]}` }
  }
  if (state.cash < STORE_COST) {
    return { state, error: `Открытие точки стоит ${money(STORE_COST)}` }
  }

  const next = clone(state)
  const template = STORE_TEMPLATES[next.stores.length]
  if (!template) return { state, error: 'Нет свободных площадок' }
  const store: Store = {
    id: `store-${next.stores.length + 1}`,
    name: template.name,
    city: template.city,
    traffic: template.traffic,
  }
  next.stores.push(store)
  addEntry(next, {
    day: next.day,
    type: 'open_store',
    storeId: store.id,
    note: `Открыта точка: ${store.name}`,
    delta: -STORE_COST,
  })
  return { state: next }
}

function sanitizeRule(rule: AutomationRule): AutomationRule {
  return {
    ...rule,
    threshold: Math.max(0, Math.min(999, Math.floor(rule.threshold))),
    qty: Math.max(1, Math.min(999, Math.floor(rule.qty))),
  }
}

export function addRule(
  state: GameState,
  storeId: string,
  productId: string,
  options?: { threshold?: number; qty?: number },
): { state: GameState; error?: string } {
  if (!isStageAtLeast(state.stage, AUTOMATION_FROM)) {
    return { state, error: 'Автоматизация доступна на этапе «Магазин»' }
  }
  const product = PRODUCT_MAP[productId]
  if (!product) return { state, error: 'Товар не найден' }
  if (!isStageAtLeast(state.stage, product.minStage)) {
    return { state, error: `«${product.name}» ещё не продаётся` }
  }
  if (state.rules.some((rule) => rule.storeId === storeId && rule.productId === productId)) {
    return { state, error: 'Правило для этого товара уже есть' }
  }

  const next = clone(state)
  const threshold =
    options?.threshold ?? Math.max(2, Math.round(forecastDemand(next, storeId, productId) * 2))
  const qty = options?.qty ?? suggestedOrder(next, storeId, productId, 3)
  const rule: AutomationRule = {
    id: `rule-${Date.now().toString(36)}-${next.rules.length}`,
    storeId,
    productId,
    threshold,
    qty,
    enabled: true,
  }
  next.rules.push(sanitizeRule(rule))
  return { state: next }
}

export function updateRule(
  state: GameState,
  ruleId: string,
  patch: Partial<Pick<AutomationRule, 'threshold' | 'qty' | 'enabled'>>,
): GameState {
  const next = clone(state)
  next.rules = next.rules.map((rule) =>
    rule.id === ruleId ? sanitizeRule({ ...rule, ...patch }) : rule,
  )
  return next
}

export function removeRule(state: GameState, ruleId: string): GameState {
  const next = clone(state)
  next.rules = next.rules.filter((rule) => rule.id !== ruleId)
  return next
}

export function setAdaptationParam(
  state: GameState,
  key: keyof AdaptationParams,
  value: number,
): GameState {
  const next = clone(state)
  if (!Number.isFinite(value)) return next
  if (key === 'alpha') next.params.alpha = clamp(value, 0.02, 0.5)
  if (key === 'minWeight') next.params.minWeight = clamp(value, 0.3, 1)
  if (key === 'maxWeight') next.params.maxWeight = clamp(value, 1, 3)
  if (next.params.minWeight > next.params.maxWeight) {
    if (key === 'minWeight') next.params.maxWeight = next.params.minWeight
    else next.params.minWeight = next.params.maxWeight
  }
  next.params.alpha = round3(next.params.alpha)
  next.params.minWeight = round3(next.params.minWeight)
  next.params.maxWeight = round3(next.params.maxWeight)
  return next
}

export function resetAdaptation(state: GameState): GameState {
  const next = clone(state)
  for (const product of PRODUCTS) next.weights[product.id] = 1
  next.adaptLog = []
  next.params = { ...DEFAULT_PARAMS }
  return next
}

export interface Reconciliation {
  capital: number
  revenue: number
  purchases: number
  other: number
  taken: number
  expectedCash: number
  cash: number
  ok: boolean
  operations: number
}

export function reconcile(state: GameState): Reconciliation {
  let capital = 0
  let revenue = 0
  let purchases = 0
  let other = 0
  let taken = 0

  for (const entry of state.ledger) {
    switch (entry.type) {
      case 'capital':
        capital += entry.amount
        break
      case 'sale':
        revenue += entry.amount
        break
      case 'delivery':
      case 'automation':
        purchases -= entry.amount
        break
      case 'upgrade':
      case 'open_store':
        other -= entry.amount
        break
      case 'withdraw':
        taken -= entry.amount
        break
    }
  }

  const expectedCash = Math.round(capital + revenue - purchases - other - taken)
  return {
    capital,
    revenue,
    purchases,
    other,
    taken,
    expectedCash,
    cash: state.cash,
    ok: expectedCash === state.cash,
    operations: state.ledger.length,
  }
}

export function totalStock(state: GameState): number {
  return Object.values(state.stock).reduce((sum, qty) => sum + qty, 0)
}

export function lastDay(state: GameState): DayPoint | null {
  return state.history[state.history.length - 1] ?? null
}

export function entryProducts(entry: LedgerEntry): Product[] {
  return entry.items
    .map((item) => PRODUCT_MAP[item.productId])
    .filter((product): product is Product => Boolean(product))
}

export interface DaySeries {
  day: number
  revenue: number
  expenses: number
  cash: number
  taken: number
}

/** Дневная динамика по журналу: учитывает и ручные закупки, и автозаказы. */
export function dailySeries(state: GameState): DaySeries[] {
  const days = new Map<number, DaySeries>()
  let taken = 0

  for (const entry of state.ledger) {
    const point = days.get(entry.day) ?? {
      day: entry.day,
      revenue: 0,
      expenses: 0,
      cash: entry.balanceAfter,
      taken: 0,
    }
    if (entry.type === 'sale') point.revenue += entry.amount
    if (
      entry.type === 'delivery' ||
      entry.type === 'automation' ||
      entry.type === 'upgrade' ||
      entry.type === 'open_store'
    ) {
      point.expenses -= entry.amount
    }
    if (entry.type === 'withdraw') taken += -entry.amount
    point.cash = entry.balanceAfter
    point.taken = taken
    days.set(entry.day, point)
  }

  // Заполняем дни без операций, чтобы графики не «прыгали» по оси X.
  const result: DaySeries[] = []
  let cash = state.ledger[0]?.balanceAfter ?? 0
  let lastTaken = 0
  for (let day = 1; day <= state.day; day += 1) {
    const point = days.get(day)
    if (point) {
      cash = point.cash
      lastTaken = point.taken
      result.push(point)
    } else {
      result.push({ day, revenue: 0, expenses: 0, cash, taken: lastTaken })
    }
  }
  return result
}
