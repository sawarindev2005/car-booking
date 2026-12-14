import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { adminApi } from '../../api/admin'
import { EmptyState, ErrorState, Loading } from '../../components/States'
import { MONTHS_TH, formatPrice } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'

// สี: ซีรีส์เดียว ใช้ forest เป็นสีหลัก (เดือนปัจจุบัน/อันดับ 1) และ forest อ่อนสำหรับที่เหลือ
// ตัวอักษรใช้สีข้อความเสมอ ไม่ใช้สีของแท่ง
const ACCENT = '#0f6b6b'
const SOFT = '#8cc5bb'
const GRID = '#e8eeec'
const MUTED = '#5f6f6c'
const INK = '#14202b'

const nf = new Intl.NumberFormat('th-TH')
const compact = (v) => (Math.abs(v) >= 10000 ? `${nf.format(Math.round(v / 1000))}K` : nf.format(v))
// แกนเดียวใช้รูปแบบเดียว: ถ้าค่าสูงสุดถึงหลักหมื่น ทุกขีดเป็น K (0 / 5K / 10K) ไม่ปน 5,000 กับ 10K
const axisFormat = (max) => (v) => (max >= 10000 ? (v === 0 ? '0' : `${nf.format(v / 1000)}K`) : nf.format(v))
const MONTHS_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']
const POPULAR_LIMIT = 10

/** เปลี่ยนแปลงเทียบปีก่อน: null ถ้าปีก่อนไม่มีข้อมูล (หารศูนย์) */
const change = (now, before) => (before > 0 ? ((now - before) / before) * 100 : null)

function Delta({ value, label }) {
  if (value == null) return <p className="text-xs text-muted">{label}: ไม่มีข้อมูลให้เทียบ</p>
  const up = value >= 0
  return (
    <p className={`text-xs font-semibold ${up ? 'text-emerald-800' : 'text-rose-800'}`}>
      <span aria-hidden="true">{up ? '▲' : '▼'}</span> {up ? '+' : ''}{value.toFixed(1)}%{' '}
      <span className="font-normal text-muted">{label}</span>
    </p>
  )
}

function StatTile({ label, value, children }) {
  return (
    <div className="px-5 py-4 [&:not(:last-child)]:border-b sm:[&:not(:last-child)]:border-b-0 sm:[&:not(:last-child)]:border-r border-line">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-0.5 font-display text-2xl font-semibold">{value}</p>
      <div className="mt-0.5">{children}</div>
    </div>
  )
}

function RevenueTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const m = payload[0].payload
  const diff = change(m.revenue, m.prevRevenue)
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold">{m.fullName} {m.yearTh}</p>
      <p className="mt-1 font-display text-lg font-semibold">{formatPrice(m.revenue)}</p>
      <p className="text-muted">{m.bookings} การจองที่คืนรถแล้ว</p>
      <p className="mt-1 border-t border-line pt-1 text-xs text-muted">
        ปีก่อน {formatPrice(m.prevRevenue)}
        {diff != null && <span className={diff >= 0 ? 'text-emerald-800' : 'text-rose-800'}> ({diff >= 0 ? '+' : ''}{diff.toFixed(0)}%)</span>}
      </p>
    </div>
  )
}

// ป้ายค่าบนหัวแท่ง: เฉพาะเดือนที่รายได้สูงสุด (ไม่ใส่ตัวเลขทุกแท่ง)
function PeakLabel({ x, y, width, value, index, peak }) {
  if (index !== peak || !value) return null
  return (
    <text x={x + width / 2} y={y - 8} textAnchor="middle" fontSize={12} fontWeight={600} fill={INK}>
      {compact(value)}
    </text>
  )
}

export default function Reports() {
  usePageTitle('รายงาน | ผู้ดูแลระบบ')
  const thisYear = new Date().getFullYear()
  const thisMonth = new Date().getMonth() + 1
  const [year, setYear] = useState(thisYear)
  const [data, setData] = useState(null)
  const [state, setState] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let ignore = false
    setState('loading')
    Promise.all([adminApi.revenue(year), adminApi.revenue(year - 1), adminApi.popularCars(POPULAR_LIMIT)])
      .then(([revenue, prev, popular]) => { if (!ignore) { setData({ revenue, prev, popular }); setState('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setState('error') } })
    return () => { ignore = true }
  }, [year, reload])

  const years = [thisYear, thisYear - 1, thisYear - 2]
  const yearPicker = (
    <div role="group" aria-label="เลือกปี" className="flex rounded-full border border-line bg-white p-0.5">
      {years.map((y) => (
        <button key={y} type="button" aria-pressed={year === y} onClick={() => setYear(y)}
          className={`min-h-9 rounded-full px-4 text-sm ${year === y ? 'bg-ink font-semibold text-white' : 'text-muted hover:text-ink'}`}>
          {y + 543}
        </button>
      ))}
    </div>
  )

  if (state === 'loading' && !data) return <div className="space-y-6"><Header picker={yearPicker} /><Loading /></div>
  if (state === 'error') return <div className="space-y-6"><Header picker={yearPicker} /><ErrorState message={error} onRetry={() => setReload((n) => n + 1)} /></div>

  const { revenue, prev, popular } = data
  const prevByMonth = Object.fromEntries(prev.months.map((m) => [m.month, Number(m.revenue)]))
  const monthly = revenue.months.map((m) => ({
    ...m,
    name: MONTHS_TH[m.month - 1],
    fullName: MONTHS_FULL[m.month - 1],
    yearTh: year + 543,
    revenue: Number(m.revenue),
    prevRevenue: prevByMonth[m.month] ?? 0,
    future: year === thisYear && m.month > thisMonth,
  }))
  const total = Number(revenue.total)
  const prevTotal = Number(prev.total)
  const bookings = monthly.reduce((a, m) => a + m.bookings, 0)
  const prevBookings = prev.months.reduce((a, m) => a + m.bookings, 0)
  const withRevenue = monthly.filter((m) => m.revenue > 0)
  const average = withRevenue.length ? total / withRevenue.length : 0
  const peakIndex = monthly.reduce((best, m, i) => (m.revenue > monthly[best].revenue ? i : best), 0)
  const peak = monthly[peakIndex]
  const highlight = year === thisYear ? thisMonth : peak.month
  const perBooking = bookings > 0 ? total / bookings : 0
  const topBookings = popular[0]?.bookings ?? 0
  const allPopular = popular.reduce((a, p) => a + p.bookings, 0)

  return (
    <div className={`space-y-6 ${state === 'loading' ? 'opacity-60' : ''}`} aria-busy={state === 'loading'}>
      <Header picker={yearPicker} />

      <section aria-label={`สรุปปี ${year + 543}`} className="grid overflow-hidden rounded-2xl border border-line bg-white sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={`รายได้รวมปี ${year + 543}`} value={formatPrice(total)}>
          <Delta value={change(total, prevTotal)} label={`เทียบปี ${year + 542}`} />
        </StatTile>
        <StatTile label="การจองที่คืนรถแล้ว" value={`${nf.format(bookings)} รายการ`}>
          <Delta value={change(bookings, prevBookings)} label={`เทียบปี ${year + 542}`} />
        </StatTile>
        <StatTile label="รายได้เฉลี่ยต่อการจอง" value={formatPrice(Math.round(perBooking))}>
          <p className="text-xs text-muted">รายได้รวม ÷ จำนวนการจอง</p>
        </StatTile>
        <StatTile label="เดือนที่รายได้สูงสุด" value={peak.revenue > 0 ? peak.fullName : '-'}>
          <p className="text-xs text-muted">{peak.revenue > 0 ? formatPrice(peak.revenue) : 'ยังไม่มีรายได้'}</p>
        </StatTile>
      </section>

      <section aria-labelledby="rev-title" className="rounded-2xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 id="rev-title" className="text-xl">รายได้รายเดือน</h3>
            <p className="text-sm text-muted">นับจากการจองที่คืนรถแล้ว จัดเข้าเดือนที่คืนรถ · ชี้ที่แท่งเพื่อดูเทียบปีก่อน</p>
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="คำอธิบายกราฟ">
            <li className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px]" style={{ background: ACCENT }} aria-hidden="true" />{year === thisYear ? 'เดือนนี้' : 'เดือนสูงสุด'}</li>
            <li className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px]" style={{ background: SOFT }} aria-hidden="true" />เดือนอื่น</li>
            {average > 0 && <li className="inline-flex items-center gap-1.5"><span className="w-4 border-t-[1.5px] border-dashed" style={{ borderColor: MUTED }} aria-hidden="true" />ค่าเฉลี่ยต่อเดือน</li>}
          </ul>
        </div>

        {total === 0 ? (
          <div className="mt-4"><EmptyState title={`ยังไม่มีรายได้ในปี ${year + 543}`} hint="รายได้จะปรากฏเมื่อมีการจองที่เปลี่ยนเป็น “คืนรถแล้ว”" /></div>
        ) : (
          <>
            <div className="mt-4 h-80" role="img"
              aria-label={`กราฟแท่งรายได้รายเดือนปี ${year + 543} สูงสุดเดือน${peak.fullName} ${formatPrice(peak.revenue)} เฉลี่ยเดือนละ ${formatPrice(Math.round(average))}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly} margin={{ top: 24, right: 64, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: GRID }} fontSize={12} tick={{ fill: MUTED }} interval={0} />
                  <YAxis tickFormatter={axisFormat(peak.revenue)} width={48} tickLine={false} axisLine={false} fontSize={12} tick={{ fill: MUTED }} />
                  <Tooltip content={<RevenueTooltip />} cursor={{ fill: '#e8f5f2', opacity: 0.6 }} />
                  {average > 0 && (
                    // เส้นค่าเฉลี่ย: ชื่อ + ตัวเลขอยู่ที่ปลายขวานอกพื้นที่แท่ง จึงไม่ถูกแท่งบัง
                    <ReferenceLine y={average} stroke={MUTED} strokeWidth={1.5} strokeDasharray="6 4" ifOverflow="extendDomain"
                      label={{ value: `เฉลี่ย ${compact(Math.round(average))}`, position: 'right', fontSize: 11, fill: MUTED }} />
                  )}
                  <Bar dataKey="revenue" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
                    {monthly.map((m) => (
                      <Cell key={m.month} fill={m.month === highlight ? ACCENT : SOFT} fillOpacity={m.future ? 0.35 : 1} />
                    ))}
                    <LabelList dataKey="revenue" content={(p) => <PeakLabel {...p} peak={peakIndex} />} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium text-forest">ดูเป็นตาราง</summary>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[28rem] text-left tabular-nums">
                  <caption className="sr-only">รายได้รายเดือนปี {year + 543} เทียบปีก่อน</caption>
                  <thead className="text-muted">
                    <tr>
                      <th scope="col" className="py-1.5 font-medium">เดือน</th>
                      <th scope="col" className="py-1.5 text-right font-medium">การจอง</th>
                      <th scope="col" className="py-1.5 text-right font-medium">รายได้</th>
                      <th scope="col" className="py-1.5 text-right font-medium">ปีก่อน</th>
                    </tr>
                  </thead>
                  <tbody>{monthly.map((m) => (
                    <tr key={m.month} className="border-t border-line">
                      <th scope="row" className="py-1.5 font-normal">{m.fullName}</th>
                      <td className="py-1.5 text-right">{m.bookings}</td>
                      <td className="py-1.5 text-right">{formatPrice(m.revenue)}</td>
                      <td className="py-1.5 text-right text-muted">{formatPrice(m.prevRevenue)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </section>

      <section aria-labelledby="pop-title" className="rounded-2xl border border-line bg-white p-5">
        <h3 id="pop-title" className="text-xl">รถยอดนิยม {popular.length > 0 && <span className="text-base font-medium text-muted">{popular.length} อันดับแรก</span>}</h3>
        <p className="mb-4 text-sm text-muted">จำนวนการจองทั้งหมด (ไม่นับที่ยกเลิก) ทุกช่วงเวลา</p>
        {popular.length === 0 ? (
          <EmptyState title="ยังไม่มีข้อมูลการจอง" />
        ) : (
          <ol className="space-y-2.5" aria-label="อันดับรถยอดนิยม">
            {popular.map((p, i) => {
              const pct = topBookings > 0 ? (p.bookings / topBookings) * 100 : 0
              const share = allPopular > 0 ? Math.round((p.bookings / allPopular) * 100) : 0
              return (
                <li key={p.carId} className="grid grid-cols-[1.75rem_minmax(7rem,13rem)_1fr_3.5rem] items-center gap-3 text-sm"
                  title={`${p.carName}: ${p.bookings} การจอง (${share}% ของ ${popular.length} อันดับนี้)`}>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${i === 0 ? 'bg-brass text-ink' : 'bg-paper text-muted'}`}>{i + 1}</span>
                  <span className="truncate font-medium">{p.carName}</span>
                  <span className="h-3 rounded-r-[4px] bg-paper" aria-hidden="true">
                    <span className="block h-full rounded-r-[4px]" style={{ width: `${Math.max(pct, 2)}%`, background: i === 0 ? ACCENT : SOFT }} />
                  </span>
                  <span className="text-right font-semibold tabular-nums">{p.bookings}<span className="sr-only"> การจอง</span></span>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}

function Header({ picker }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-3xl">รายงาน</h2>
      {picker}
    </div>
  )
}
