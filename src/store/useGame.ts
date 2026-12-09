import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  MAX_BULK,
  addRule,
  advanceDays,
  buyStock,
  initialState,
  money,
  openStore,
  removeRule,
  resetAdaptation,
  setAdaptationParam,
  updateRule,
  upgradeStage,
  withdrawCash,
} from '../game/engine'
import { PRODUCT_MAP } from '../game/catalog'
import type { AdaptationParams, AutomationRule, GameState } from '../game/types'

export interface Notice {
  kind: 'ok' | 'error'
  text: string
}

interface GameStore {
  state: GameState
  notice: Notice | null
  advance: (days: number) => void
  buy: (storeId: string, productId: string, qty: number) => void
  withdraw: (amount: number) => void
  upgrade: () => void
  openStore: () => void
  addAutomationRule: (storeId: string, productId: string, threshold: number, qty: number) => void
  updateAutomationRule: (
    ruleId: string,
    patch: Partial<Pick<AutomationRule, 'threshold' | 'qty' | 'enabled'>>,
  ) => void
  removeAutomationRule: (ruleId: string) => void
  setParam: (key: keyof AdaptationParams, value: number) => void
  resetAdaptation: () => void
  resetGame: () => void
  dismissNotice: () => void
}

function sum(points: Array<{ revenue: number; expenses: number }>): { revenue: number; expenses: number } {
  return points.reduce(
    (acc, point) => ({
      revenue: acc.revenue + point.revenue,
      expenses: acc.expenses + point.expenses,
    }),
    { revenue: 0, expenses: 0 },
  )
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
      state: initialState(),
      notice: null,

      advance: (days) => {
        const current = get().state
        const safeDays = Math.max(1, Math.min(Math.floor(days), MAX_BULK[current.stage]))
        const next = advanceDays(current, safeDays)
        const passed = next.history.filter((point) => point.day > current.day)
        const { revenue, expenses } = sum(passed)
        set({
          state: next,
          notice: {
            kind: 'ok',
            text: `Прошло ${safeDays} дн. Выручка ${money(revenue)}, расходы ${money(expenses)}.`,
          },
        })
      },

      buy: (storeId, productId, qty) => {
        const product = PRODUCT_MAP[productId]
        const result = buyStock(get().state, storeId, productId, qty)
        if (result.error) {
          set({ notice: { kind: 'error', text: result.error } })
          return
        }
        set({
          state: result.state,
          notice: product
            ? {
                kind: 'ok',
                text: `Закуплено: ${product.name} × ${qty} за ${money(product.cost * qty)}.`,
              }
            : null,
        })
      },

      withdraw: (amount) => {
        const result = withdrawCash(get().state, amount)
        if (result.error) {
          set({ notice: { kind: 'error', text: result.error } })
          return
        }
        set({
          state: result.state,
          notice: { kind: 'ok', text: `Вы забрали ${money(amount)} из кассы.` },
        })
      },

      upgrade: () => {
        const before = get().state.stage
        const result = upgradeStage(get().state)
        if (result.error) {
          set({ notice: { kind: 'error', text: result.error } })
          return
        }
        set({
          state: result.state,
          notice: { kind: 'ok', text: `Новый этап: ${before === 'stall' ? 'магазин' : 'торговая сеть'}.` },
        })
      },

      openStore: () => {
        const result = openStore(get().state)
        if (result.error) {
          set({ notice: { kind: 'error', text: result.error } })
          return
        }
        set({
          state: result.state,
          notice: { kind: 'ok', text: 'Открыта новая точка. Загляните в её полки.' },
        })
      },

      addAutomationRule: (storeId, productId, threshold, qty) => {
        const result = addRule(get().state, storeId, productId, { threshold, qty })
        if (result.error) {
          set({ notice: { kind: 'error', text: result.error } })
          return
        }
        set({
          state: result.state,
          notice: { kind: 'ok', text: 'Правило автоматизации добавлено.' },
        })
      },

      updateAutomationRule: (ruleId, patch) => {
        set({ state: updateRule(get().state, ruleId, patch) })
      },

      removeAutomationRule: (ruleId) => {
        set({ state: removeRule(get().state, ruleId) })
      },

      setParam: (key, value) => {
        set({ state: setAdaptationParam(get().state, key, value) })
      },

      resetAdaptation: () => {
        set({
          state: resetAdaptation(get().state),
          notice: { kind: 'ok', text: 'Адаптация сброшена: веса вернулись к 1.00.' },
        })
      },

      resetGame: () => {
        set({
          state: initialState(),
          notice: { kind: 'ok', text: 'Новая игра: прогресс, журнал и адаптация сброшены.' },
        })
      },

      dismissNotice: () => set({ notice: null }),
    }),
    {
      name: 'larek-chain-v1',
      version: 1,
      partialize: (store) => ({ state: store.state }),
    },
  ),
)
