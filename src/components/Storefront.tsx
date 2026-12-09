import { useMemo, useState } from 'react'
import { CATEGORY_LABEL, productsForStage } from '../game/catalog'
import {
  forecastDemand,
  money,
  stockKey,
  suggestedOrder,
} from '../game/engine'
import { useGame } from '../store/useGame'
import type { GameState, Product, Store } from '../game/types'
import { Bar, Panel, PanelHead, Pill, btnSmall, chipInput } from './ui'

function ProductCard({
  state,
  store,
  product,
}: {
  state: GameState
  store: Store
  product: Product
}) {
  const buy = useGame((game) => game.buy)
  const stock = state.stock[stockKey(store.id, product.id)] ?? 0
  const weight = state.weights[product.id] ?? 1
  const forecast = forecastDemand(state, store.id, product.id)
  const suggested = suggestedOrder(state, store.id, product.id)
  const [manualQty, setManualQty] = useState<string | null>(null)
  // Пока пользователь не ввёл своё число, показываем актуальную подсказку:
  // после прокрутки дней прогноз меняется, и поле не должно «стухать».
  const qtyText = manualQty ?? String(suggested)
  const qty = Math.max(0, Math.floor(Number(qtyText) || 0))
  const total = product.cost * qty
  const affordable = total > 0 && state.cash >= total

  const weightTone = weight >= 1.04 ? 'brand' : weight <= 0.96 ? 'danger' : 'neutral'
  const weightArrow = weight >= 1.04 ? '↑' : weight <= 0.96 ? '↓' : '→'
  const stockRatio = Math.min(1, stock / Math.max(1, forecast * 3))
  const stockTone = stock === 0 ? 'danger' : stock < forecast * 2 ? 'amber' : 'brand'

  return (
    <article className="flex flex-col rounded-2xl border border-line bg-white/70 p-3 transition hover:border-brand/30 hover:shadow-md">
      <div className="flex items-start gap-2.5">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-paper text-xl" aria-hidden>
          {product.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1">
            <h3 className="truncate text-sm font-semibold leading-5" title={product.name}>
              {product.name}
            </h3>
            <Pill
              tone={weightTone}
              title={`Вес адаптации ${weight.toFixed(2)}: прогноз спроса умножается на это число и обновляется по фактическим продажам.`}
            >
              вес {weight.toFixed(2)} {weightArrow}
            </Pill>
          </div>
          <div className="text-[11px] text-muted">
            {CATEGORY_LABEL[product.category]} · закупка {money(product.cost)}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-2 text-xs">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-muted">Остаток</div>
          <div className="text-base font-semibold tabular-nums leading-6">{stock} шт</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wide text-muted">Прогноз</div>
          <div className="tabular-nums text-ink/80">~{forecast.toFixed(1)}/день</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wide text-muted">Цена</div>
          <div className="font-semibold tabular-nums text-brand">{money(product.price)}</div>
        </div>
      </div>

      <div className="mt-2">
        <Bar ratio={stockRatio} tone={stockTone} />
      </div>

      <div className="mt-2.5 flex items-center gap-1.5">
        <input
          type="number"
          min={1}
          inputMode="numeric"
          value={qtyText}
          onChange={(event) => {
            setManualQty(event.target.value)
          }}
          aria-label={`Количество для закупки: ${product.name}`}
          className={`${chipInput} w-16`}
        />
        <button
          type="button"
          className={`${btnSmall} flex-1`}
          disabled={!affordable}
          title={affordable ? `Закупить ${qty} шт` : 'Не хватает денег в кассе'}
          onClick={() => buy(store.id, product.id, qty)}
        >
          Закупить · {money(total)}
        </button>
      </div>
      <button
        type="button"
        className="mt-1 self-start text-[11px] text-muted underline decoration-dotted underline-offset-2 hover:text-brand"
        onClick={() => {
          setManualQty(null)
        }}
        title="Рассчитать запас на 3 дня по прогнозу"
      >
        подставить {suggested} шт (3 дня)
      </button>
    </article>
  )
}

export function Storefront() {
  const state = useGame((game) => game.state)
  const [activeStoreId, setActiveStoreId] = useState(state.stores[0]?.id ?? '')

  // Если сохранённая точка исчезла (например, после сброса), показываем первую.
  const store = state.stores.find((item) => item.id === activeStoreId) ?? state.stores[0]
  const products = useMemo(() => productsForStage(state.stage), [state.stage])
  if (!store) return null

  const stockOnShelf = products.reduce(
    (sum, product) => sum + (state.stock[stockKey(store.id, product.id)] ?? 0),
    0,
  )
  const today = state.ledger.filter(
    (entry) => entry.day === state.day && entry.type === 'sale' && entry.storeId === store.id,
  )
  const todayQty = today.reduce(
    (sum, entry) => sum + entry.items.reduce((acc, item) => acc + item.qty, 0),
    0,
  )
  const todayRevenue = today.reduce((sum, entry) => sum + entry.amount, 0)

  return (
    <Panel>
      <PanelHead
        title={
          <span className="flex items-center gap-2">
            {store.name}
            {state.stores.length > 1 ? (
              <div className="flex gap-1">
                {state.stores.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveStoreId(item.id)}
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      item.id === store.id
                        ? 'border-brand bg-brand text-white'
                        : 'border-line bg-panel text-muted hover:border-brand/40 hover:text-brand'
                    }`}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            ) : null}
          </span>
        }
        hint={`${store.city} · проходимость ×${store.traffic.toFixed(2)} · на полке ${stockOnShelf} шт`}
        action={
          <div className="text-right text-[11px] text-muted">
            <div>
              Сегодня: <span className="font-semibold text-ink">{todayQty} шт</span>
            </div>
            <div>
              Выручка: <span className="font-semibold text-brand">{money(todayRevenue)}</span>
            </div>
          </div>
        }
      />

      <div className="relative mt-3 h-7 overflow-hidden border-y border-dashed border-line/80 bg-paper/40" aria-hidden>
        <div className="strolling absolute inset-y-0 left-0 flex items-center gap-8 text-lg opacity-50">
          <span>🧍‍♀️</span>
          <span>🧍</span>
          <span>🧍‍♂️</span>
          <span>👩‍🦰</span>
        </div>
      </div>

      <div className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4 2xl:grid-cols-3">
        {products.map((product) => (
          <ProductCard key={product.id} state={state} store={store} product={product} />
        ))}
      </div>
    </Panel>
  )
}
