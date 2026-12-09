import { useState } from 'react'
import { dailySeries, money, reconcile } from '../game/engine'
import { useGame } from '../store/useGame'
import { Panel, PanelHead, Pill, Stat, btnSmall, chipInput } from './ui'

export function EconomyCard() {
  const state = useGame((store) => store.state)
  const withdraw = useGame((store) => store.withdraw)
  const [amountText, setAmountText] = useState('')

  const check = reconcile(state)
  const operatingProfit = check.revenue - check.purchases
  const last = dailySeries(state).at(-1)
  const amount = Number(amountText)
  const validAmount = Number.isFinite(amount) && amount > 0 && amount <= state.cash

  const handleWithdraw = () => {
    if (!validAmount) return
    withdraw(amount)
    setAmountText('')
  }

  return (
    <Panel>
      <PanelHead title="Экономика" hint="Касса магазина и деньги владельца разделены" />
      <div className="grid grid-cols-2 gap-2 p-4 pb-0">
        <Stat label="В кассе" value={money(state.cash)} />
        <Stat label="Забрано" value={money(state.withdrawn)} />
        <Stat label="Выручка всего" value={money(check.revenue)} />
        <Stat
          label="Прибыль от продаж"
          value={money(operatingProfit)}
          tone={operatingProfit >= 0 ? 'brand' : 'danger'}
          sub={`выручка минус закупки ${money(check.purchases)}`}
        />
      </div>

      {check.other > 0 ? (
        <p className="px-4 pt-1 text-[11px] text-muted">
          Инвестиции в развитие: <span className="text-ink">{money(check.other)}</span> — они уменьшают
          кассу, но не относятся к убыткам от продаж.
        </p>
      ) : null}

      <div className="space-y-3 p-4 pt-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper/50 px-3 py-2 text-xs">
          <span className="text-muted" title={`Проверено записей: ${check.operations}`}>
            Сверка итогов с журналом
          </span>
          {check.ok ? (
            <Pill tone="brand" title="Сумма всех операций равна остатку в кассе">
              ✓ сходится
            </Pill>
          ) : (
            <Pill tone="danger" title={`Ожидалось ${money(check.expectedCash)}`}>
              ✕ расхождение
            </Pill>
          )}
        </div>

        <div>
          <label className="text-[11px] font-medium text-muted" htmlFor="withdraw-amount">
            Забрать прибыль себе
          </label>
          <div className="mt-1 flex gap-1.5">
            <input
              id="withdraw-amount"
              type="number"
              min={1}
              placeholder={`до ${money(state.cash)}`}
              value={amountText}
              onChange={(event) => setAmountText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleWithdraw()
              }}
              className={`${chipInput} min-w-0 flex-1`}
            />
            <button
              type="button"
              className={btnSmall}
              disabled={!validAmount}
              title={validAmount ? undefined : 'Сумма должна быть больше нуля и не больше кассы'}
              onClick={handleWithdraw}
            >
              Забрать
            </button>
          </div>
          <p className="mt-1 text-[11px] text-muted">
            Забранные деньги не возвращаются в кассу и не уменьшают прибыль магазина.
          </p>
        </div>

        {last ? (
          <div className="border-t border-line pt-2 text-[11px] text-muted">
            День {last.day}: выручка <span className="text-ink">{money(last.revenue)}</span>, расходы{' '}
            <span className="text-ink">{money(last.expenses)}</span>.
          </div>
        ) : null}
      </div>
    </Panel>
  )
}
