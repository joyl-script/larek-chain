import { describe, expect, it } from 'vitest'
import { PRODUCT_MAP } from './catalog'
import {
  DEFAULT_PARAMS,
  addRule,
  advanceDays,
  buyStock,
  dailySeries,
  forecastDemand,
  initialState,
  openStore,
  reconcile,
  resetAdaptation,
  stockKey,
  tickDay,
  upgradeStage,
  updateRule,
  withdrawCash,
} from './engine'
import type { GameState } from './types'

function withStock(state: GameState, qty: number): GameState {
  const next = { ...state, stock: { ...state.stock } }
  for (const productId of Object.keys(PRODUCT_MAP)) {
    next.stock[stockKey('store-1', productId)] = qty
  }
  return next
}

/** Легально пополняет кассу: добавляет запись в журнал, чтобы сверка оставалась верной. */
function fund(state: GameState, amount: number): GameState {
  const next: GameState = {
    ...state,
    cash: state.cash + amount,
    ledger: [
      ...state.ledger,
      {
        id: state.nextEntryId,
        day: state.day,
        type: 'capital',
        storeId: null,
        items: [],
        amount,
        note: 'Тестовое пополнение капитала',
        balanceAfter: state.cash + amount,
      },
    ],
    nextEntryId: state.nextEntryId + 1,
  }
  return next
}

function shopState(cash = 100000): GameState {
  const base = initialState(42)
  return { ...fund({ ...base, stage: 'shop' }, cash - base.cash), stock: { ...base.stock } }
}

describe('учёт денег', () => {
  it('стартовое состояние сходится с журналом операций', () => {
    const state = initialState(42)
    const check = reconcile(state)
    expect(check.ok).toBe(true)
    // 7 000 ₽ капитала: 5 764 ₽ в кассе и 1 236 ₽ стартового запаса на полке.
    expect(check.capital).toBe(5764)
    expect(check.cash).toBe(state.cash)
    expect(state.cash).toBe(5764)
    expect(check.operations).toBe(1)
    expect(check.purchases).toBe(0)
  })

  it('закупка уменьшает кассу, увеличивает остаток и не ломает сверку', () => {
    const state = initialState(42)
    const before = state.stock[stockKey('store-1', 'water')] ?? 0
    const result = buyStock(state, 'store-1', 'water', 10)
    expect(result.error).toBeUndefined()
    expect(result.state.stock[stockKey('store-1', 'water')]).toBe(before + 10)
    expect(result.state.cash).toBe(state.cash - PRODUCT_MAP.water.cost * 10)
    expect(reconcile(result.state).ok).toBe(true)
  })

  it('нельзя купить товар без денег', () => {
    const state = { ...initialState(42), cash: 10 }
    const result = buyStock(state, 'store-1', 'water', 10)
    expect(result.error).toMatch(/Не хватает денег/)
    expect(result.state).toBe(state)
  })

  it('нельзя продать товар, которого нет: касса не меняется', () => {
    const state = { ...initialState(42), stock: {} }
    const next = tickDay(state)
    expect(next.cash).toBe(state.cash)
    expect(next.ledger.filter((entry) => entry.type === 'sale')).toHaveLength(0)
  })

  it('выручка от продаж равна сумме проданных позиций', () => {
    const state = withStock(initialState(42), 100)
    const next = tickDay(state)
    const sales = next.ledger.filter((entry) => entry.type === 'sale' && entry.day === 2)
    expect(sales.length).toBeGreaterThan(0)
    for (const entry of sales) {
      const sum = entry.items.reduce((acc, item) => acc + item.qty * item.unitPrice, 0)
      expect(entry.amount).toBe(sum)
    }
    expect(reconcile(next).ok).toBe(true)
  })

  it('вывод прибыли переносит деньги в «забрано» и сохраняет сверку', () => {
    const state = initialState(42)
    const next = tickDay(withStock(state, 100))
    const result = withdrawCash(next, 1000)
    expect(result.error).toBeUndefined()
    expect(result.state.withdrawn).toBe(1000)
    expect(result.state.cash).toBe(next.cash - 1000)
    expect(reconcile(result.state).ok).toBe(true)
  })
})

describe('развитие', () => {
  it('переход в магазин требует условий и списывает деньги', () => {
    const poor = initialState(42)
    expect(upgradeStage(poor).error).toMatch(/условия/i)

    const ready = fund({ ...poor, day: 10 }, 20000 - poor.cash)
    const result = upgradeStage(ready)
    expect(result.error).toBeUndefined()
    expect(result.state.stage).toBe('shop')
    expect(result.state.cash).toBe(8000)
    expect(reconcile(result.state).ok).toBe(true)
  })

  it('вторую точку нельзя открыть из ларька', () => {
    const state = initialState(42)
    const result = openStore(state)
    expect(result.error).toMatch(/Магазин/)
    expect(result.state).toBe(state)
  })

  it('в магазине открывается вторая точка с меньшей проходимостью', () => {
    const state = shopState(20000)
    const result = openStore(state)
    expect(result.error).toBeUndefined()
    expect(result.state.stores).toHaveLength(2)
    expect(result.state.stores[1].traffic).toBeLessThan(1)
    expect(result.state.cash).toBe(5000)
    expect(reconcile(result.state).ok).toBe(true)
  })
})

describe('автоматизация', () => {
  it('автозаказ пополняет полку и списывает деньги', () => {
    const state = shopState()
    const withRule = addRule(state, 'store-1', 'water').state
    const before = withRule.stock[stockKey('store-1', 'water')] ?? 0
    const next = tickDay(withRule)
    expect(next.stock[stockKey('store-1', 'water')]).toBeGreaterThan(before)
    expect(next.autoLog[0]?.result).toBe('ordered')
    expect(reconcile(next).ok).toBe(true)
  })

  it('без денег автозаказ не выполняется и это видно в журнале', () => {
    const state = shopState()
    const withRule = addRule(state, 'store-1', 'water').state
    const broke = { ...withRule, cash: 0 }
    const next = tickDay(broke)
    expect(next.autoLog[0]?.result).toBe('no_money')
  })

  it('правило можно отключить и заказ не произойдёт', () => {
    const state = shopState()
    const withRule = addRule(state, 'store-1', 'water').state
    const ruleId = withRule.rules[0].id
    const disabled = updateRule(withRule, ruleId, { enabled: false })
    const before = disabled.stock[stockKey('store-1', 'water')] ?? 0
    const next = tickDay(disabled)
    expect(next.stock[stockKey('store-1', 'water')]).toBeLessThanOrEqual(before)
    expect(next.autoLog).toHaveLength(0)
  })
})

describe('адаптация', () => {
  it('вес спроса растёт, когда продажи выше прогноза', () => {
    const state = withStock(initialState(42), 500)
    state.trends = { ...state.trends, water: 1.45 }
    let next: GameState = state
    for (let i = 0; i < 8; i += 1) next = tickDay(next)
    expect(next.weights.water).toBeGreaterThan(1)
    expect(next.adaptLog.some((event) => event.productId === 'water' && event.reason === 'adjust')).toBe(true)
  })

  it('распроданный товар не понижает вес: день помечается как пропуск', () => {
    const state = withStock(initialState(42), 0)
    const next = tickDay(state)
    expect(next.weights.water).toBe(1)
    expect(next.adaptLog.some((event) => event.reason === 'skip_stockout')).toBe(true)
  })

  it('сброс возвращает веса и параметры по умолчанию', () => {
    const state = withStock(initialState(42), 500)
    state.trends = { ...state.trends, water: 1.45 }
    const grown = advanceDays(state, 8)
    expect(grown.weights.water).not.toBe(1)

    const reset = resetAdaptation(grown)
    expect(reset.weights.water).toBe(1)
    expect(reset.params).toEqual(DEFAULT_PARAMS)
    expect(reset.adaptLog).toHaveLength(0)
  })

  it('прогноз на завтра учитывает вес и не меньше нуля', () => {
    const state = initialState(42)
    const forecast = forecastDemand(state, 'store-1', 'water')
    expect(forecast).toBeGreaterThan(0)
    const heavy = { ...state, weights: { ...state.weights, water: 1.5 } }
    expect(forecastDemand(heavy, 'store-1', 'water')).toBeGreaterThan(forecast)
  })
})

describe('большой поток операций', () => {
  it('дневной ряд покрывает каждый день и заканчивается текущей кассой', () => {
    const state = advanceDays(withStock(initialState(42), 100), 3)
    const series = dailySeries(state)
    expect(series.map((point) => point.day)).toEqual([1, 2, 3, 4])
    expect(series.at(-1)?.cash).toBe(state.cash)
    expect(series.reduce((sum, point) => sum + point.revenue, 0)).toBeGreaterThan(0)
  })

  it('30 дней симуляции не ломают сверку и не теряют деньги', () => {
    const base = initialState(42)
    let state = withStock({ ...base, stage: 'shop' }, 200)
    state = fund(state, 500000 - state.cash)
    state = addRule(state, 'store-1', 'water').state
    const next = advanceDays(state, 30)
    expect(next.day).toBe(31)
    expect(reconcile(next).ok).toBe(true)
    expect(next.ledger.length).toBeGreaterThan(60)
    expect(next.cash).toBeGreaterThan(0)
  })
})
