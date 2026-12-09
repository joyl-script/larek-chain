import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { dailySeries, money, reconcile } from '../game/engine'
import { useGame } from '../store/useGame'
import { Empty, Panel, PanelHead, Stat } from './ui'

const CASH = '#1f5b4e'
const REVENUE = '#1f5b4e'
const EXPENSE = '#a8432c'
const GRID = '#e3d8c4'
const MUTED = '#6f6657'

const tooltipStyle = {
  borderRadius: 12,
  border: '1px solid #e3d8c4',
  background: '#fffdf8',
  fontSize: 12,
  padding: '6px 10px',
}

function compact(value: number): string {
  if (Math.abs(value) >= 1000) return `${Math.round(value / 1000)}т`
  return String(Math.round(value))
}

export function DynamicsTab() {
  const state = useGame((store) => store.state)
  const data = dailySeries(state)
  const check = reconcile(state)

  const revenue = data.reduce((sum, point) => sum + point.revenue, 0)
  const expenses = data.reduce((sum, point) => sum + point.expenses, 0)
  const best = data.reduce(
    (acc, point) => (point.revenue > acc.revenue ? point : acc),
    data[0] ?? { day: 0, revenue: 0, expenses: 0, cash: 0, taken: 0 },
  )

  return (
    <Panel>
      <PanelHead
        title="Динамика"
        hint="Графики строятся из журнала операций, поэтому учитывают и ручные закупки"
      />
      <div className="space-y-4 p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Выручка" value={money(revenue)} />
          <Stat
            label="Все расходы"
            value={money(expenses)}
            sub={`включая инвестиции ${money(check.other)}`}
          />
          <Stat
            label="Прибыль от продаж"
            value={money(check.revenue - check.purchases)}
            tone="brand"
            sub={`выручка минус закупки ${money(check.purchases)}`}
          />
          <Stat label="Лучший день" value={best.day ? `День ${best.day}` : '—'} sub={money(best.revenue)} />
        </div>

        {data.length < 2 ? (
          <Empty
            icon="📈"
            title="Данных пока мало"
            text="Проживите пару дней — и здесь появятся графики кассы, выручки и расходов."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Деньги в кассе
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CASH} stopOpacity={0.32} />
                      <stop offset="100%" stopColor={CASH} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: MUTED }}
                    tickLine={false}
                    axisLine={{ stroke: GRID }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: MUTED }}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                    tickFormatter={compact}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(label) => `День ${label}`}
                    formatter={(value) => [money(Number(value)), 'Касса']}
                  />
                  <Area
                    type="monotone"
                    dataKey="cash"
                    name="Касса"
                    stroke={CASH}
                    strokeWidth={2}
                    fill="url(#cashFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Выручка и расходы за день
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: MUTED }}
                    tickLine={false}
                    axisLine={{ stroke: GRID }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: MUTED }}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                    tickFormatter={compact}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(label) => `День ${label}`}
                    formatter={(value, name) => [money(Number(value)), String(name)]}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="revenue" name="Выручка" fill={REVENUE} radius={[4, 4, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="expenses" name="Расходы" fill={EXPENSE} radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </Panel>
  )
}
