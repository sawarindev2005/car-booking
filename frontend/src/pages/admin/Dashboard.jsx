import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import { ErrorState, Loading } from '../../components/States'
import { CAR_TYPES, addDays, formatPrice, parseISO, todayISO } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'
import { relativeDay } from './bookingHelpers'

const QUEUE_SIZE = 6
const HEAT_DAYS = 14
const QUEUES = [
  { key: 'SLIP', label: 'ตรวจสลิป', count: 'slips', badge: 'bg-brass text-ink', cta: 'ตรวจ', ctaCls: 'btn-accent', date: 'start' },
  { key: 'PICKUP', label: 'ส่งมอบรถ', count: 'pickups', badge: 'bg-blue-100 text-blue-900', cta: 'ส่งมอบ', ctaCls: 'btn-primary', date: 'start' },
  { key: 'RETURN', label: 'รับคืนรถ', count: 'returns', badge: 'bg-mist text-forest-dark', cta: 'รับคืน', ctaCls: 'btn-primary', date: 'end' },
]

// สีช่อง heatmap: ยิ่งว่างน้อย (ใกล้เต็ม) ยิ่งเข้ม — มีตัวเลขในช่องเสมอ ไม่พึ่งสีอย่างเดียว
function heatCls(free, usable) {
  if (usable <= 0) return 'bg-paper text-muted'
  const r = free / usable
  if (r <= 0.2) return 'bg-forest text-white font-semibold'
  if (r <= 0.4) return 'bg-[#6fb8ab] text-ink'
  if (r <= 0.6) return 'bg-[#9fd0c7] text-ink'
  if (r <= 0.8) return 'bg-[#cfe7e2] text-ink'
  return 'bg-mist text-ink'
}

const shortDate = (iso) => parseISO(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })

/** ช่วงที่รถเหลือน้อยที่สุดของทั้งตาราง เช่น { type: 'VAN', free: 1, from, to } */
function tightest(types, days) {
  let best = null
  for (const t of types) {
    const usable = t.total - t.maintenance
    if (usable <= 0) continue
    t.freeByDay.forEach((f, i) => {
      const r = f / usable
      if (r <= 0.2 && (!best || r < best.r || (r === best.r && f < best.free))) best = { type: t.type, free: f, r, i }
    })
  }
  if (!best) return null
  const t = types.find((x) => x.type === best.type)
  let end = best.i
  while (end + 1 < days.length && t.freeByDay[end + 1] === best.free) end++
  return { ...best, from: days[best.i], to: days[end] }
}

function Kpi({ label, value, accent, to }) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className={`font-display text-2xl font-semibold ${accent ? 'text-forest-dark' : ''}`}>{value}</p>
    </>
  )
  const cls = 'block border-line px-5 py-3.5 [&:not(:last-child)]:border-b sm:[&:not(:last-child)]:border-b-0 sm:[&:not(:last-child)]:border-r'
  return to ? <Link to={to} className={`${cls} transition-colors hover:bg-paper`}>{body}</Link> : <div className={cls}>{body}</div>
}

/** ภาพรวม (แบบ C): ตัวเลขวันนี้ + คิวงาน + รถว่างตามประเภท + รถที่ควรดู */
export default function Dashboard() {
  usePageTitle('ภาพรวม | ผู้ดูแลระบบ')
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [queue, setQueue] = useState(null)       // แท็บคิวงานที่เลือก (null = เลือกแท็บแรกที่มีงาน)
  const [queueRows, setQueueRows] = useState(null)

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    const year = new Date().getFullYear()
    Promise.all([
      adminApi.dashboard(),
      adminApi.bookings.counts(),
      adminApi.fleetSummary({ days: HEAT_DAYS }),
      adminApi.revenue(year),
    ])
      .then(([dash, counts, fleet, revenue]) => {
        if (!ignore) { setData({ dash, counts, fleet, revenue, at: new Date() }); setStatus('done') }
      })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [reload])

  const active = queue ?? (data ? (QUEUES.find((x) => data.counts[x.count] > 0) ?? QUEUES[0]).key : null)

  useEffect(() => {
    if (!active) return undefined
    let ignore = false
    setQueueRows(null)
    adminApi.bookings.list({ task: active, sort: active === 'RETURN' ? 'endDate' : 'startDate', size: QUEUE_SIZE })
      .then((d) => { if (!ignore) setQueueRows(d) })
      .catch(() => { if (!ignore) setQueueRows({ content: [], totalElements: 0, failed: true }) })
    return () => { ignore = true }
  }, [active, reload])

  if (status === 'loading' && !data) return <Loading />
  if (status === 'error') return <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />

  const { dash, counts, fleet, revenue, at } = data
  const today = todayISO()
  const days = Array.from({ length: HEAT_DAYS }, (_, i) => addDays(today, i))
  const usable = fleet.types.reduce((a, t) => a + t.total - t.maintenance, 0)
  const freeToday = fleet.types.reduce((a, t) => a + t.freeOnFirstDay, 0)
  const idle = fleet.types.reduce((a, t) => a + t.total - t.maintenance - t.busy, 0)
  const utilization = usable > 0 ? Math.round(((usable - freeToday) / usable) * 100) : 0
  const month = new Date().getMonth() + 1
  const monthRevenue = revenue.months.find((m) => m.month === month)?.revenue ?? 0
  const tight = tightest(fleet.types, days)
  const q = QUEUES.find((x) => x.key === active)
  const dateLabel = parseISO(today).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-3xl">ภาพรวม</h2>
        <p className="text-sm text-muted">
          {dateLabel} · อัปเดตเมื่อ {at.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}{' '}
          <button type="button" className="font-semibold text-forest hover:underline" onClick={() => setReload((n) => n + 1)}>
            {status === 'loading' ? 'กำลังโหลด...' : 'รีเฟรช'}
          </button>
        </p>
      </div>

      <section aria-label="ตัวเลขวันนี้" className="grid overflow-hidden rounded-2xl border border-line bg-white sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label="รถทั้งหมด" value={dash.totalCars} to="/admin/fleet" />
        <Kpi label="ว่างวันนี้" value={dash.availableCarsToday} accent to="/admin/fleet?state=FREE" />
        <Kpi label="กำลังเช่า" value={dash.bookingsByStatus.ACTIVE ?? 0} to="/admin/bookings?tab=ACTIVE" />
        <Kpi label="ซ่อมบำรุง" value={dash.maintenanceCars} to="/admin/fleet?state=MAINTENANCE" />
        <Kpi label="อัตราการใช้รถวันนี้" value={`${utilization}%`} />
        <Kpi label="รายได้เดือนนี้" value={formatPrice(monthRevenue)} to="/admin/reports" />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="queue" className="min-w-0 rounded-2xl border border-line bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
            <h3 id="queue" className="text-xl">คิวงานวันนี้ <span className="text-base font-medium text-muted">{counts.needsAction} รายการ</span></h3>
            <Link to="/admin/bookings" className="text-sm font-semibold text-forest hover:underline">เปิดในหน้าการจอง →</Link>
          </div>
          <div role="tablist" aria-label="ประเภทงาน" className="mt-2 flex gap-1 overflow-x-auto border-b border-line px-5">
            {QUEUES.map((x) => (
              <button key={x.key} type="button" role="tab" aria-selected={active === x.key} onClick={() => setQueue(x.key)}
                className={`-mb-px inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3 text-sm ${
                  active === x.key ? 'border-brass font-semibold' : 'border-transparent text-muted hover:text-ink'}`}>
                {x.label} <span className={`rounded-full px-2 text-xs font-semibold ${counts[x.count] > 0 ? x.badge : 'bg-paper text-muted'}`}>{counts[x.count]}</span>
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={q.label}>
            {!queueRows ? <Loading /> : queueRows.content.length === 0 ? (
              <p className="px-5 py-10 text-center text-muted">{queueRows.failed ? 'โหลดคิวงานไม่สำเร็จ' : `ไม่มีงาน${q.label}ค้าง`}</p>
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[38rem] border-separate border-spacing-0 text-left text-sm">
                  <thead>
                    <tr className="text-xs text-muted">
                      <th scope="col" className="w-[11%] border-b border-line px-5 py-2 font-medium">เลขที่</th>
                      <th scope="col" className="w-[22%] border-b border-line px-2 py-2 font-medium">ลูกค้า</th>
                      <th scope="col" className="w-[27%] border-b border-line px-2 py-2 font-medium">รถ</th>
                      <th scope="col" className="w-[14%] border-b border-line px-2 py-2 font-medium">{q.date === 'end' ? 'คืนรถ' : 'รับรถ'}</th>
                      <th scope="col" className="w-[12%] border-b border-line px-2 py-2 text-right font-medium">ยอด</th>
                      <th scope="col" className="w-[14%] border-b border-line px-5 py-2"><span className="sr-only">จัดการ</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {queueRows.content.map((b) => {
                      const rel = relativeDay(q.date === 'end' ? b.endDate : b.startDate)
                      return (
                        <tr key={b.id}>
                          <th scope="row" className="border-b border-line/70 px-5 py-2.5 font-semibold">#{b.id}</th>
                          <td className="border-b border-line/70 px-2 py-2.5"><span className="line-clamp-1">{b.userName}</span></td>
                          <td className="border-b border-line/70 px-2 py-2.5">
                            <span className="line-clamp-1">{b.carName}</span><span className="text-xs text-muted">{b.plateNumber}</span>
                          </td>
                          <td className={`border-b border-line/70 px-2 py-2.5 ${rel.urgent ? 'font-semibold text-amber-800' : ''}`}>{rel.text}</td>
                          <td className="border-b border-line/70 px-2 py-2.5 text-right">{formatPrice(b.totalPrice)}</td>
                          <td className="border-b border-line/70 px-5 py-2 text-right">
                            <Link to={`/admin/bookings?tab=${q.key}&id=${b.id}`} className={`${q.ctaCls} inline-block px-3.5 py-1.5 text-sm`}
                              aria-label={`${q.cta} การจอง #${b.id}`}>{q.cta}</Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {queueRows && queueRows.content.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm text-muted">
                <span>{q.date === 'end' ? 'เรียงตามกำหนดคืนใกล้สุดก่อน' : 'เรียงตามวันรับรถใกล้สุดก่อน'} · แสดง {queueRows.content.length} จาก {queueRows.totalElements}</span>
                <Link to={`/admin/bookings?tab=${q.key}`} className="font-semibold text-forest hover:underline">
                  {q.key === 'SLIP' ? 'ตรวจต่อเนื่องทีละใบ →' : 'ดูทั้งหมด →'}
                </Link>
              </div>
            )}
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby="heat" className="rounded-2xl border border-line bg-white px-5 py-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 id="heat" className="text-xl">รถว่างตามประเภท · {HEAT_DAYS} วัน</h3>
              <Link to="/admin/fleet" className="text-sm font-semibold text-forest hover:underline">ตารางรถ →</Link>
            </div>
            <p className="mb-3 mt-0.5 text-xs text-muted">ตัวเลข = จำนวนคันที่ยังว่าง · สีเข้ม = ใกล้เต็ม</p>
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[22rem] border-separate border-spacing-[2px] text-center text-xs">
                <caption className="sr-only">จำนวนรถว่างแยกตามประเภทรถ {HEAT_DAYS} วันข้างหน้า</caption>
                <thead>
                  <tr className="text-muted">
                    <th scope="col" className="w-[20%] text-left font-medium"><span className="sr-only">ประเภทรถ</span></th>
                    {days.map((d) => (
                      <th key={d} scope="col" aria-label={shortDate(d)} className={`font-medium ${d === today ? 'font-bold text-ink' : ''}`}>{parseISO(d).getDate()}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {fleet.types.map((t) => (
                    <tr key={t.type}>
                      <th scope="row" className="whitespace-nowrap pr-1 text-left text-[13px] font-semibold">
                        <Link to={`/admin/fleet?type=${t.type}`} className="hover:underline">{CAR_TYPES[t.type] ?? t.type}</Link>{' '}
                        <span className="font-normal text-muted">{t.total}</span>
                      </th>
                      {t.freeByDay.map((f, i) => (
                        <td key={days[i]} className={`h-7 rounded ${heatCls(f, t.total - t.maintenance)}`}
                          title={`${CAR_TYPES[t.type] ?? t.type} ${shortDate(days[i])}: ว่าง ${f} คัน`}>{f}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {tight ? (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-sm">
                <b>{CAR_TYPES[tight.type] ?? tight.type}เหลือ {tight.free} คัน</b>{' '}
                {tight.from === tight.to ? `วันที่ ${shortDate(tight.from)}` : `ช่วง ${shortDate(tight.from)} – ${shortDate(tight.to)}`} ·{' '}
                <Link to={`/admin/fleet?type=${tight.type}`} className="font-semibold text-forest hover:underline">ดู{CAR_TYPES[tight.type] ?? tight.type}ทั้งหมด</Link>
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted">ทุกประเภทยังมีรถว่างมากกว่า 20% ตลอด {HEAT_DAYS} วัน</p>
            )}
          </section>

          <section aria-labelledby="attn" className="rounded-2xl border border-line bg-white px-5 py-4">
            <h3 id="attn" className="mb-1 text-xl">รถที่ควรดู</h3>
            <ul className="divide-y divide-line text-sm">
              {[
                ['ซ่อมบำรุงอยู่', dash.maintenanceCars, '/admin/fleet?state=MAINTENANCE'],
                [`ว่างตลอด ${HEAT_DAYS} วัน (ไม่มีคนจอง)`, idle, '/admin/fleet?state=IDLE'],
                ['ยังไม่มีรูปรถ', dash.carsWithoutImages, '/admin/cars'],
              ].map(([label, n, to]) => (
                <li key={label} className="flex items-center justify-between gap-3 py-2.5">
                  <span>{label}</span>
                  {n > 0 ? <Link to={to} className="font-semibold text-forest hover:underline">{n} คัน →</Link> : <span className="text-muted">ไม่มี</span>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
