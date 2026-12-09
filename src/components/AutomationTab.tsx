import { useState } from 'react'
import { CATEGORY_LABEL, PRODUCT_MAP, isStageAtLeast, productsForStage } from '../game/catalog'
import { money, suggestedOrder } from '../game/engine'
import { useGame } from '../store/useGame'
import {
  Empty,
  Panel,
  PanelHead,
  Pill,
  Toggle,
  btnGhost,
  btnSmallGhost,
  chipInput,
} from './ui'

export function AutomationTab() {
  const state = useGame((store) => store.state)
  const addRule = useGame((store) => store.addAutomationRule)
  const updateRule = useGame((store) => store.updateAutomationRule)
  const removeRule = useGame((store) => store.removeAutomationRule)

  const products = productsForStage(state.stage)
  const [storeId, setStoreId] = useState(state.stores[0]?.id ?? '')
  const [productId, setProductId] = useState(products[0]?.id ?? '')
  const [threshold, setThreshold] = useState('8')
  const [qty, setQty] = useState('10')

  const unlocked = isStageAtLeast(state.stage, 'shop')

  if (!unlocked) {
    return (
      <Panel>
        <PanelHead title="Автоматизация" hint="Правила закупки без ручного контроля" />
        <div className="p-4">
          <Empty
            icon="🔒"
            title="Доступно на этапе «Магазин»"
            text="Накопите 12 000 ₽ и проработайте 5 дней, затем перейдите на следующий этап. После этого здесь появится автозаказ по порогу остатка."
          />
        </div>
      </Panel>
    )
  }

  const activeProduct = PRODUCT_MAP[productId] ?? products[0]
  const store = state.stores.find((item) => item.id === storeId) ?? state.stores[0]
  const suggestion =
    store && activeProduct ? suggestedOrder(state, store.id, activeProduct.id, 3) : 10

  const thresholdValue = Math.max(0, Math.floor(Number(threshold) || 0))
  const qtyValue = Math.max(0, Math.floor(Number(qty) || 0))
  const canAdd = Boolean(store && activeProduct && qtyValue > 0)

  const handleAdd = () => {
    if (!canAdd || !store || !activeProduct) return
    addRule(store.id, activeProduct.id, thresholdValue, qtyValue)
  }

  const storeName = (id: string) => state.stores.find((item) => item.id === id)?.name ?? '—'

  return (
    <Panel>
      <PanelHead
        title="Автоматизация"
        hint="Правило срабатывает в начале дня, до продаж"
        action={<Pill tone="brand">правил: {state.rules.length}</Pill>}
      />

      <div className="space-y-4 p-4">
        <div className="rounded-xl border border-line bg-paper/50 p-3">
          <div className="text-xs font-semibold">Новое правило</div>
          <p className="mt-0.5 text-[11px] text-muted">
            Если остаток ниже порога — система закажет указанное количество, но только если в кассе
            хватает денег.
          </p>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="text-[11px] font-medium text-muted">
              Точка
              <select
                value={store?.id ?? ''}
                onChange={(event) => setStoreId(event.target.value)}
                className={`${chipInput} mt-1 w-full`}
              >
                {state.stores.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-[11px] font-medium text-muted">
              Товар
              <select
                value={activeProduct?.id ?? ''}
                onChange={(event) => setProductId(event.target.value)}
                className={`${chipInput} mt-1 w-full`}
              >
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.emoji} {product.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-[11px] font-medium text-muted">
              Порог остатка, шт
              <input
                type="number"
                min={0}
                value={threshold}
                onChange={(event) => setThreshold(event.target.value)}
                className={`${chipInput} mt-1 w-full`}
              />
            </label>

            <label className="text-[11px] font-medium text-muted">
              Заказывать, шт
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(event) => setQty(event.target.value)}
                className={`${chipInput} mt-1 w-full`}
              />
            </label>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              className="text-[11px] text-muted underline decoration-dotted underline-offset-2 hover:text-brand"
              onClick={() => setQty(String(Math.max(1, suggestion)))}
            >
              подставить запас на 3 дня: {suggestion} шт
            </button>
            <button type="button" className={btnGhost} disabled={!canAdd} onClick={handleAdd}>
              + Добавить правило
            </button>
          </div>

          {activeProduct ? (
            <p className="mt-2 text-[11px] text-muted">
              {activeProduct.emoji} {activeProduct.name} · {CATEGORY_LABEL[activeProduct.category]} ·
              закупка {money(activeProduct.cost)} за шт
            </p>
          ) : null}
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Правила
          </h3>
          {state.rules.length === 0 ? (
            <Empty
              icon="⚙️"
              title="Правил пока нет"
              text="Добавьте правило — и автозаказ начнёт работать при следующем дне."
            />
          ) : (
            <ul className="space-y-2">
              {state.rules.map((rule) => {
                const product = PRODUCT_MAP[rule.productId]
                const stock = state.stock[`${rule.storeId}:${rule.productId}`] ?? 0
                return (
                  <li
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white/60 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-lg" aria-hidden>
                        {product?.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{product?.name}</div>
                        <div className="text-[11px] text-muted">
                          {storeName(rule.storeId)} · остаток {stock} шт → заказ{' '}
                          <span className="text-ink">{rule.qty} шт</span> при остатке ниже{' '}
                          <span className="text-ink">{rule.threshold}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Toggle
                        checked={rule.enabled}
                        onChange={(next) => updateRule(rule.id, { enabled: next })}
                        label={`Включить автозаказ: ${product?.name ?? 'товар'}`}
                      />
                      <button
                        type="button"
                        className={btnSmallGhost}
                        aria-label={`Удалить правило для ${product?.name ?? 'товара'}`}
                        onClick={() => removeRule(rule.id)}
                      >
                        ×
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Журнал автозаказа
          </h3>
          {state.autoLog.length === 0 ? (
            <Empty icon="🧾" title="Срабатываний пока не было" text="Прокрутите день — записи появятся здесь." />
          ) : (
            <ul className="divide-y divide-line/70 overflow-hidden rounded-xl border border-line">
              {state.autoLog.slice(0, 12).map((event) => (
                <li key={event.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2 text-xs">
                  <span className="text-muted">
                    <span className="tabular-nums">День {event.day}</span> ·{' '}
                    <span className="text-ink">{event.message}</span>
                  </span>
                  <Pill tone={event.result === 'ordered' ? 'brand' : 'danger'}>
                    {event.result === 'ordered' ? 'заказ' : 'нет денег'}
                  </Pill>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Panel>
  )
}
