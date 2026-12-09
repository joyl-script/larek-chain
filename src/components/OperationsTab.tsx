import { useMemo, useState } from 'react'
import { PRODUCT_MAP } from '../game/catalog'
import { money, reconcile } from '../game/engine'
import type { LedgerEntry, LedgerType } from '../game/types'
import { useGame } from '../store/useGame'
import { TYPE_LABEL, TYPE_TONE, csvEscape, signedMoney } from '../lib/format'
import { Empty, Panel, PanelHead, Pill, Stat, btnGhost, chipInput } from './ui'

const PAGE_SIZE = 20
const TYPES: LedgerType[] = [
  'capital',
  'delivery',
  'sale',
  'withdraw',
  'automation',
  'upgrade',
  'open_store',
]

function composition(entry: LedgerEntry): string {
  if (entry.items.length === 0) return entry.note
  return entry.items
    .map((item) => `${PRODUCT_MAP[item.productId]?.name ?? item.productId} × ${item.qty}`)
    .join(' · ')
}

export function OperationsTab() {
  const state = useGame((store) => store.state)
  const [query, setQuery] = useState('')
  const [type, setType] = useState<'all' | LedgerType>('all')
  const [storeFilter, setStoreFilter] = useState('all')
  const [page, setPage] = useState(0)

  const storeNames = useMemo(
    () => new Map(state.stores.map((store) => [store.id, store.name] as const)),
    [state.stores],
  )
  const storeName = (id: string | null) => (id ? (storeNames.get(id) ?? '—') : '—')
  const check = reconcile(state)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return state.ledger
      .filter((entry) => {
        if (type !== 'all' && entry.type !== type) return false
        if (storeFilter !== 'all' && entry.storeId !== storeFilter) return false
        if (!needle) return true
        const haystack = [
          entry.note,
          TYPE_LABEL[entry.type],
          entry.storeId ? (storeNames.get(entry.storeId) ?? '') : '—',
          ...entry.items.map((item) => PRODUCT_MAP[item.productId]?.name ?? ''),
        ]
          .join(' ')
          .toLowerCase()
        return haystack.includes(needle)
      })
      .slice()
      .sort((a, b) => b.day - a.day || b.id - a.id)
  }, [state.ledger, storeNames, query, type, storeFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages - 1)
  const rows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const exportCsv = () => {
    const header = ['День', 'Тип', 'Точка', 'Состав', 'Сумма', 'Остаток']
    const lines = filtered.map((entry) => [
      String(entry.day),
      TYPE_LABEL[entry.type],
      storeName(entry.storeId),
      composition(entry),
      String(entry.amount),
      String(entry.balanceAfter),
    ])
    const csv =
      '\uFEFF' +
      [header, ...lines]
        .map((row) => row.map((cell) => csvEscape(cell)).join(';'))
        .join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filtered.length === state.ledger.length ? 'larek-operations.csv' : 'larek-operations-filtered.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Panel>
      <PanelHead
        title="Журнал операций"
        hint="Каждая запись меняет кассу и остатки; итог можно сверить"
        action={
          <button type="button" className={btnGhost} onClick={exportCsv}>
            ⤓ CSV
          </button>
        }
      />

      <div className="space-y-3 p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Капитал" value={money(check.capital)} />
          <Stat label="Выручка" value={money(check.revenue)} />
          <Stat label="Закупки" value={money(check.purchases)} />
          <Stat label="Прочее" value={money(check.other)} />
          <Stat label="Забрано" value={money(check.taken)} />
          <Stat label="В кассе" value={money(check.cash)} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper/50 px-3 py-2">
          <span className="text-xs text-muted">
            Проверено операций: <span className="tabular-nums text-ink">{check.operations}</span>
          </span>
          {check.ok ? (
            <Pill tone="brand" title={`Ожидаемый остаток ${money(check.expectedCash)}`}>
              ✓ Сверка сходится
            </Pill>
          ) : (
            <Pill tone="danger" title={`Ожидался остаток ${money(check.expectedCash)}`}>
              ✕ Расхождение: {money(check.expectedCash)} ≠ {money(check.cash)}
            </Pill>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <input
            type="search"
            placeholder="Поиск: товар, точка, заметка…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(0)
            }}
            aria-label="Поиск по журналу операций"
            className={chipInput}
          />
          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value as 'all' | LedgerType)
              setPage(0)
            }}
            aria-label="Фильтр по типу операции"
            className={chipInput}
          >
            <option value="all">Все типы</option>
            {TYPES.map((item) => (
              <option key={item} value={item}>
                {TYPE_LABEL[item]}
              </option>
            ))}
          </select>
          <select
            value={storeFilter}
            onChange={(event) => {
              setStoreFilter(event.target.value)
              setPage(0)
            }}
            aria-label="Фильтр по точке"
            className={chipInput}
          >
            <option value="all">Все точки</option>
            {state.stores.map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </select>
        </div>

        {rows.length === 0 ? (
          <Empty
            icon="🔍"
            title="Операции не найдены"
            text="Измените фильтры или проживите ещё один день."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="bg-paper/60 text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="px-3 py-2 font-semibold">День</th>
                  <th className="px-3 py-2 font-semibold">Тип</th>
                  <th className="px-3 py-2 font-semibold">Точка</th>
                  <th className="px-3 py-2 font-semibold">Состав</th>
                  <th className="px-3 py-2 text-right font-semibold">Сумма</th>
                  <th className="px-3 py-2 text-right font-semibold">Остаток</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((entry) => (
                  <tr key={entry.id} className="border-t border-line/70 hover:bg-paper/30">
                    <td className="px-3 py-2 tabular-nums text-muted">{entry.day}</td>
                    <td className="px-3 py-2">
                      <Pill tone={TYPE_TONE[entry.type]}>{TYPE_LABEL[entry.type]}</Pill>
                    </td>
                    <td className="px-3 py-2 text-xs text-muted">{storeName(entry.storeId)}</td>
                    <td className="px-3 py-2">
                      <div className="max-w-[360px] truncate" title={composition(entry)}>
                        {composition(entry)}
                      </div>
                      {entry.items.length > 0 ? (
                        <div className="max-w-[360px] truncate text-[11px] text-muted" title={entry.note}>
                          {entry.note}
                        </div>
                      ) : null}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-semibold tabular-nums ${
                        entry.amount >= 0 ? 'text-brand' : 'text-danger'
                      }`}
                    >
                      {signedMoney(entry.amount)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-muted">
                      {money(entry.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            Показано {filtered.length === 0 ? 0 : safePage * PAGE_SIZE + 1}–
            {Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} из {filtered.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className={btnGhost}
              disabled={safePage === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
            >
              ← Назад
            </button>
            <span className="tabular-nums">
              {safePage + 1} / {totalPages}
            </span>
            <button
              type="button"
              className={btnGhost}
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
            >
              Вперёд →
            </button>
          </div>
        </div>
      </div>
    </Panel>
  )
}
