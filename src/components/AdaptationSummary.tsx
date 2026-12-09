import { productsForStage } from '../game/catalog'
import { useGame } from '../store/useGame'
import { describeAdaptEvent } from '../lib/format'
import { Bar, Panel, PanelHead, Pill, btnSmallGhost } from './ui'

export function AdaptationSummary({ onOpen }: { onOpen: () => void }) {
  const state = useGame((store) => store.state)
  const resetAdaptation = useGame((store) => store.resetAdaptation)

  const changed = productsForStage(state.stage)
    .map((product) => ({ product, weight: state.weights[product.id] ?? 1 }))
    .filter((item) => Math.abs(item.weight - 1) >= 0.02)
    .sort((a, b) => Math.abs(b.weight - 1) - Math.abs(a.weight - 1))

  const lastEvent = state.adaptLog[0]
  const span = state.params.maxWeight - state.params.minWeight

  return (
    <Panel>
      <PanelHead
        title="Адаптация спроса"
        hint="Веса обновляются по фактическим продажам"
        action={<Pill tone="neutral">α {state.params.alpha.toFixed(2)}</Pill>}
      />
      <div className="space-y-2.5 p-4">
        {changed.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line bg-paper/40 px-3 py-4 text-center text-xs text-muted">
            Пока все веса 1.00 — система ждёт первые продажи.
          </p>
        ) : (
          changed.slice(0, 3).map(({ product, weight }) => (
            <div key={product.id}>
              <div className="flex items-center justify-between text-xs">
                <span className="truncate">
                  <span aria-hidden>{product.emoji}</span> {product.name}
                </span>
                <span
                  className={`tabular-nums font-semibold ${
                    weight > 1 ? 'text-brand' : 'text-danger'
                  }`}
                >
                  {weight.toFixed(2)}
                </span>
              </div>
              <div className="mt-1">
                <Bar
                  ratio={(weight - state.params.minWeight) / span}
                  tone={weight > 1 ? 'brand' : 'danger'}
                />
              </div>
            </div>
          ))
        )}

        {lastEvent ? (
          <p className="line-clamp-2 text-[11px] leading-snug text-muted" title={describeAdaptEvent(lastEvent)}>
            День {lastEvent.day}: {describeAdaptEvent(lastEvent)}
          </p>
        ) : null}

        <div className="flex gap-1.5 pt-0.5">
          <button type="button" className={`${btnSmallGhost} flex-1`} onClick={onOpen}>
            Настроить
          </button>
          <button type="button" className={btnSmallGhost} onClick={resetAdaptation}>
            Сбросить
          </button>
        </div>
      </div>
    </Panel>
  )
}
