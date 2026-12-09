import { Fragment } from 'react'
import { PRODUCTS, STAGE_LABEL, STAGE_ORDER, stageRank } from '../game/catalog'
import {
  MAX_STORES,
  STORE_COST,
  money,
  nextStageInfo,
} from '../game/engine'
import type { Stage } from '../game/types'
import { useGame } from '../store/useGame'
import { Panel, PanelHead, btnGhost, btnPrimary } from './ui'

const STAGE_FEATURES: Record<Stage, string[]> = {
  stall: ['4 базовых товара', 'ручные закупки', 'до 7 дней за раз'],
  shop: ['автозаказ', '8 товаров', 'вторая точка', 'до 14 дней за раз'],
  chain: ['третья точка', 'дорогие товары', 'до 30 дней за раз'],
}

export function GrowthCard() {
  const state = useGame((store) => store.state)
  const upgrade = useGame((store) => store.upgrade)
  const openStore = useGame((store) => store.openStore)
  const info = nextStageInfo(state)

  const maxStores = MAX_STORES[state.stage]
  const canOpen = state.stage !== 'stall' && state.stores.length < maxStores
  const newProducts = info ? PRODUCTS.filter((product) => product.minStage === info.next) : []
  const canAffordStore = state.cash >= STORE_COST

  return (
    <Panel>
      <PanelHead title="Развитие" hint={`Точек: ${state.stores.length} / ${maxStores}`} />
      <div className="space-y-3 p-4">
        <div className="flex items-center gap-1">
          {STAGE_ORDER.map((stage, index) => {
            const current = state.stage === stage
            const done = stageRank(state.stage) > stageRank(stage)
            return (
              <Fragment key={stage}>
                <div
                  className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium ${
                    current
                      ? 'bg-brand text-white'
                      : done
                        ? 'bg-brand-soft text-brand'
                        : 'bg-paper text-muted'
                  }`}
                >
                  {done ? '✓' : null}
                  {STAGE_LABEL[stage]}
                </div>
                {index < STAGE_ORDER.length - 1 ? (
                  <div className={`h-px flex-1 ${done ? 'bg-brand' : 'bg-line'}`} />
                ) : null}
              </Fragment>
            )
          })}
        </div>

        <p className="text-[11px] text-muted">
          Сейчас: {STAGE_FEATURES[state.stage].join(' · ')}
        </p>

        {info ? (
          <>
            <div className="rounded-xl border border-line bg-paper/50 p-3">
              <div className="text-xs font-semibold">
                Условия перехода в «{STAGE_LABEL[info.next]}»
              </div>
              <ul className="mt-2 space-y-1.5">
                {info.requirements.map((requirement) => (
                  <li key={requirement.label} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5">
                      <span className={requirement.ok ? 'text-brand' : 'text-muted'} aria-hidden>
                        {requirement.ok ? '✓' : '○'}
                      </span>
                      <span className={requirement.ok ? 'text-ink' : 'text-muted'}>{requirement.label}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-muted">{requirement.hint}</span>
                  </li>
                ))}
              </ul>
            </div>

            {newProducts.length > 0 ? (
              <p className="text-[11px] text-muted">
                Откроются товары:{' '}
                {newProducts.map((product) => `${product.emoji} ${product.name}`).join(', ')}
              </p>
            ) : null}

            <button
              type="button"
              className={`${btnPrimary} w-full`}
              disabled={!info.ready}
              title={info.ready ? undefined : 'Сначала выполните все условия перехода'}
              onClick={upgrade}
            >
              Перейти в «{STAGE_LABEL[info.next]}» · {money(info.cost)}
            </button>
          </>
        ) : (
          <div className="rounded-xl border border-brand/20 bg-brand-soft p-3 text-xs text-brand">
            Максимальный этап. Открывайте точки, расширяйте ассортимент и сверяйте итоги.
          </div>
        )}

        {state.stage !== 'stall' ? (
          <div className="border-t border-line pt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Новые точки</span>
              <span className="tabular-nums text-muted">
                {state.stores.length} / {maxStores}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted">
              Каждая следующая точка приносит меньше: проходимость ×0.85 и ×0.75.
            </p>
            <button
              type="button"
              className={`${btnGhost} mt-2 w-full`}
              disabled={!canOpen || !canAffordStore}
              title={
                canOpen
                  ? canAffordStore
                    ? `Открыть точку за ${money(STORE_COST)}`
                    : `Нужно ${money(STORE_COST)} в кассе`
                  : 'Все точки для этапа уже открыты'
              }
              onClick={openStore}
            >
              {canOpen ? `Открыть точку · ${money(STORE_COST)}` : 'Все точки для этапа открыты'}
            </button>
          </div>
        ) : null}
      </div>
    </Panel>
  )
}
