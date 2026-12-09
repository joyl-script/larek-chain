import { productsForStage } from '../game/catalog'
import { forecastDemand, money, stockKey } from '../game/engine'
import { describeAdaptEvent } from '../lib/format'
import { useGame } from '../store/useGame'
import { Bar, Empty, Panel, PanelHead, Pill, btnDanger, chipInput } from './ui'

export function AdaptationTab() {
  const state = useGame((store) => store.state)
  const setParam = useGame((store) => store.setParam)
  const resetAdaptation = useGame((store) => store.resetAdaptation)

  const products = productsForStage(state.stage)
  const store = state.stores[0]
  const span = state.params.maxWeight - state.params.minWeight
  const events = state.adaptLog.slice(0, 20)

  return (
    <Panel>
      <PanelHead
        title="Адаптация спроса"
        hint="Показывает, какие продажи изменили поведение системы"
        action={
          <button type="button" className={btnDanger} onClick={resetAdaptation}>
            Сбросить адаптацию
          </button>
        }
      />

      <div className="space-y-4 p-4">
        <div className="rounded-xl border border-line bg-paper/50 p-3 text-xs leading-relaxed">
          <p>
            У каждого товара есть вес — множитель базового спроса. Он влияет на прогноз, подсказку
            закупки и порог автозаказа. После каждого дня продаж вес обновляется:
          </p>
          <code className="mt-1.5 block overflow-x-auto rounded-lg bg-white/80 px-2.5 py-1.5 font-mono text-[11px] text-brand">
            вес ← clamp(вес × (1 + α × (факт / прогноз − 1)), min, max)
          </code>
          <p className="mt-2 text-muted">
            Если товар распродан, день не используется: фактический спрос неизвестен, иначе вес падал
            бы из-за пустой полки. Для редких товаров применяется сглаживание «+1».
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="rounded-xl border border-line bg-white/60 p-3">
            <span className="flex items-center justify-between text-[11px] font-medium text-muted">
              Скорость обучения α
              <span className="tabular-nums text-brand">{state.params.alpha.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0.02}
              max={0.5}
              step={0.01}
              value={state.params.alpha}
              onChange={(event) => setParam('alpha', Number(event.target.value))}
              className="mt-2 w-full accent-[#1f5b4e]"
              aria-label="Скорость обучения альфа"
            />
            <span className="mt-1 block text-[10px] text-muted">
              Больше α — быстрее реакция на новые данные.
            </span>
          </label>

          <label className="rounded-xl border border-line bg-white/60 p-3">
            <span className="block text-[11px] font-medium text-muted">Нижняя граница веса</span>
            <input
              type="number"
              min={0.3}
              max={1}
              step={0.05}
              value={state.params.minWeight}
              onChange={(event) => setParam('minWeight', Number(event.target.value))}
              className={`${chipInput} mt-2 w-full`}
            />
          </label>

          <label className="rounded-xl border border-line bg-white/60 p-3">
            <span className="block text-[11px] font-medium text-muted">Верхняя граница веса</span>
            <input
              type="number"
              min={1}
              max={3}
              step={0.05}
              value={state.params.maxWeight}
              onChange={(event) => setParam('maxWeight', Number(event.target.value))}
              className={`${chipInput} mt-2 w-full`}
            />
          </label>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Веса и прогноз на завтра
          </h3>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="bg-paper/60 text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="px-3 py-2 font-semibold">Товар</th>
                  <th className="w-[38%] px-3 py-2 font-semibold">Вес</th>
                  <th className="px-3 py-2 text-right font-semibold">Прогноз</th>
                  <th className="px-3 py-2 text-right font-semibold">Остаток</th>
                  <th className="px-3 py-2 text-right font-semibold">Последнее изменение</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const weight = state.weights[product.id] ?? 1
                  const forecast = store ? forecastDemand(state, store.id, product.id) : 0
                  const stock = store ? (state.stock[stockKey(store.id, product.id)] ?? 0) : 0
                  const last = state.adaptLog.find((event) => event.productId === product.id)
                  return (
                    <tr key={product.id} className="border-t border-line/70">
                      <td className="px-3 py-2">
                        <span aria-hidden>{product.emoji}</span>{' '}
                        <span className="font-medium">{product.name}</span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <Bar
                            ratio={(weight - state.params.minWeight) / span}
                            tone={weight >= 1 ? 'brand' : 'danger'}
                          />
                          <span
                            className={`w-10 shrink-0 text-right text-xs font-semibold tabular-nums ${
                              weight > 1 ? 'text-brand' : weight < 1 ? 'text-danger' : 'text-ink'
                            }`}
                          >
                            {weight.toFixed(2)}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-ink/80">
                        ~{forecast.toFixed(1)}/день
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted">{stock} шт</td>
                      <td className="px-3 py-2 text-right text-[11px] text-muted">
                        {last ? `День ${last.day}` : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Журнал изменений
          </h3>
          {events.length === 0 ? (
            <Empty
              icon="🎛️"
              title="Изменений пока нет"
              text="Проживите день с товаром на полке — здесь появится расчёт «факт / прогноз → новый вес»."
            />
          ) : (
            <ul className="divide-y divide-line/70 overflow-hidden rounded-xl border border-line">
              {events.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <span className="text-muted">
                    <span className="tabular-nums">День {event.day}</span> ·{' '}
                    <span className="text-ink">{describeAdaptEvent(event)}</span>
                  </span>
                  <Pill tone={event.reason === 'adjust' ? 'brand' : 'neutral'}>
                    {event.reason === 'adjust'
                      ? `${event.before.toFixed(2)} → ${event.after.toFixed(2)}`
                      : 'пропуск'}
                  </Pill>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="text-[11px] text-muted">
          Пример влияния: вес 1.20 поднимает прогноз воды с ~7 до ~8.4 шт/день и увеличивает
          рекомендуемый запас. Сброс адаптации не меняет уже проведённые операции — журнал и касса
          остаются прежними. Сейчас в кассе: {money(state.cash)}.
        </p>
      </div>
    </Panel>
  )
}
