import { Suspense, lazy, useEffect, useState } from 'react'
import { AdaptationSummary } from './components/AdaptationSummary'
import { AdaptationTab } from './components/AdaptationTab'
import { AutomationTab } from './components/AutomationTab'
import { EconomyCard } from './components/EconomyCard'
import { GrowthCard } from './components/GrowthCard'
import { Header } from './components/Header'
import { OperationsTab } from './components/OperationsTab'
import { Storefront } from './components/Storefront'
import { useGame } from './store/useGame'

const DynamicsTab = lazy(() =>
  import('./components/DynamicsTab').then((module) => ({ default: module.DynamicsTab })),
)

type TabId = 'operations' | 'dynamics' | 'adaptation' | 'automation'

const TABS: Array<{ id: TabId; label: string; icon: string }> = [
  { id: 'operations', label: 'Операции', icon: '📒' },
  { id: 'dynamics', label: 'Динамика', icon: '📈' },
  { id: 'adaptation', label: 'Адаптация', icon: '🎛️' },
  { id: 'automation', label: 'Автоматизация', icon: '⚙️' },
]

export default function App() {
  const notice = useGame((store) => store.notice)
  const dismissNotice = useGame((store) => store.dismissNotice)
  const operations = useGame((store) => store.state.ledger.length)
  const [tab, setTab] = useState<TabId>('operations')

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(dismissNotice, 5000)
    return () => window.clearTimeout(timer)
  }, [notice, dismissNotice])

  return (
    <div className="min-h-dvh pb-10">
      <Header />

      <main className="mx-auto max-w-[1400px] px-3 pt-4 sm:px-5">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
          <div className="order-1 min-w-0 xl:col-start-1 xl:row-start-1">
            <Storefront />
          </div>

          <aside className="order-2 space-y-4 xl:col-start-2 xl:row-span-2 xl:row-start-1">
            <GrowthCard />
            <EconomyCard />
            <AdaptationSummary onOpen={() => setTab('adaptation')} />
          </aside>

          <div className="order-3 min-w-0 space-y-4 xl:col-start-1 xl:row-start-2">
            <div
              role="tablist"
              aria-label="Разделы игры"
              className="panel flex gap-1 overflow-x-auto p-1"
            >
              {TABS.map((item) => {
                const active = tab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls={`panel-${item.id}`}
                    onClick={() => setTab(item.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-brand text-white shadow-sm'
                        : 'text-muted hover:bg-paper hover:text-brand'
                    }`}
                  >
                    <span aria-hidden>{item.icon}</span>
                    {item.label}
                    {item.id === 'operations' ? (
                      <span
                        className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                          active ? 'bg-white/20 text-white' : 'bg-paper text-muted'
                        }`}
                      >
                        {operations}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>

            <div id={`panel-${tab}`} role="tabpanel">
              {tab === 'operations' ? <OperationsTab /> : null}
              {tab === 'dynamics' ? (
                <Suspense
                  fallback={
                    <div className="panel p-6 text-sm text-muted">Загрузка графиков…</div>
                  }
                >
                  <DynamicsTab />
                </Suspense>
              ) : null}
              {tab === 'adaptation' ? <AdaptationTab /> : null}
              {tab === 'automation' ? <AutomationTab /> : null}
            </div>
          </div>
        </div>

        <details className="panel mt-4 p-4">
          <summary className="cursor-pointer text-sm font-semibold">
            Сценарий проверки за 2 минуты
          </summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-muted">
            <li>Закупите товар на полке и нажмите «День +1» — в журнале появятся продажи.</li>
            <li>
              На вкладке «Операции» сравните «В кассе» со строкой сверки: сумма всех операций должна
              совпадать.
            </li>
            <li>
              Откройте «Адаптацию»: там видно, сколько продано, каким был прогноз и как изменился вес.
            </li>
            <li>
              Доработайте до «Магазина», добавьте правило автозаказа и прокрутите 14 дней — журнал
              вырастет до сотен записей.
            </li>
            <li>
              Нажмите «Сбросить адаптацию»: веса вернутся к 1.00, а журнал и касса останутся прежними.
            </li>
          </ol>
        </details>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
          Прототип для тестового задания. Прогресс сохраняется в браузере (localStorage), сброс — ⟲ в
          шапке. Внешние сервисы не используются, поэтому проверка не требует ключей и интернета.
        </p>
      </main>

      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 left-1/2 z-50 flex w-[min(92vw,28rem)] -translate-x-1/2 items-start gap-2 rounded-xl border px-3 py-2.5 text-sm shadow-lg backdrop-blur ${
            notice.kind === 'error'
              ? 'border-danger/30 bg-danger-soft text-danger'
              : 'border-brand/30 bg-brand-soft text-brand'
          }`}
        >
          <span aria-hidden>{notice.kind === 'error' ? '⚠️' : '✅'}</span>
          <p className="min-w-0 flex-1 leading-snug">{notice.text}</p>
          <button
            type="button"
            aria-label="Закрыть уведомление"
            className="shrink-0 text-xs opacity-70 hover:opacity-100"
            onClick={dismissNotice}
          >
            ✕
          </button>
        </div>
      ) : null}
    </div>
  )
}
