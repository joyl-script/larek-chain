import { STAGE_LABEL } from '../game/catalog'
import { MAX_BULK, money } from '../game/engine'
import { useGame } from '../store/useGame'
import { btnGhost, btnPrimary } from './ui'

const STAGE_ICON = { stall: '🏪', shop: '🏬', chain: '🏙️' } as const

export function Header() {
  const state = useGame((store) => store.state)
  const advance = useGame((store) => store.advance)
  const resetGame = useGame((store) => store.resetGame)
  const bulk = MAX_BULK[state.stage]

  const handleReset = () => {
    if (window.confirm('Сбросить прогресс, журнал и адаптацию? Действие необратимо.')) {
      resetGame()
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand text-base text-white shadow-sm">
            {STAGE_ICON[state.stage]}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold leading-tight tracking-tight">
              От ларька до торговой сети
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-muted">
              <span>День {state.day}</span>
              <span aria-hidden>·</span>
              <span className="font-medium text-brand">{STAGE_LABEL[state.stage]}</span>
              <span aria-hidden>·</span>
              <span>{state.stores.length} точ.</span>
            </div>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <div className="rounded-xl border border-line bg-panel px-2.5 py-1">
            <div className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Касса</div>
            <div className="text-sm font-semibold tabular-nums leading-5">{money(state.cash)}</div>
          </div>
          <div className="rounded-xl border border-line bg-panel px-2.5 py-1">
            <div className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Забрано</div>
            <div className="text-sm font-semibold tabular-nums leading-5 text-amber">
              {money(state.withdrawn)}
            </div>
          </div>
          <div className="ml-1 flex items-center gap-1.5">
            <button type="button" className={btnPrimary} onClick={() => advance(1)}>
              День +1
            </button>
            <button
              type="button"
              className={btnGhost}
              title={`Симулировать ${bulk} дней подряд (максимум для этапа)`}
              onClick={() => advance(bulk)}
            >
              +{bulk} дн.
            </button>
            <button
              type="button"
              className={btnGhost}
              title="Сбросить игру"
              aria-label="Сбросить игру"
              onClick={handleReset}
            >
              ⟲
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
