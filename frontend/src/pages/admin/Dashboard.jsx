import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import { ErrorState, Loading } from '../../components/States'
import { addDays, formatPrice, parseISO, todayISO } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'
import FleetTimeline from './FleetTimeline'
import { firstName, loadOpenBookings } from './openBookings'

function TaskCard({ to, step, title, lines, cta, tone }) {
  const tones = {
    brass: 'bg-brass text-ink hover:bg-brass-dark',
    ink: 'bg-ink text-white hover:bg-ink/90',
    mist: 'bg-mist text-ink hover:bg-mist/70',
    idle: 'border border-line bg-white text-muted hover:border-forest',
  }
  return (
    <Link to={to} className={`flex flex-col gap-2 rounded-2xl p-5 transition-colors ${tones[tone]}`}>
      <span className="text-sm font-semibold opacity-80">{step}</span>
      <span className="font-display text-2xl font-semibold leading-snug">{title}</span>
      {lines.map((l) => <span key={l} className="text-sm opacity-90">{l}</span>)}
      <span className="mt-auto pt-2 text-sm font-semibold">{cta} →</span>
    </Link>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-sm bg-paper px-5 py-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-0.5 truncate font-display text-2xl font-semibold">{value}</p>
    </div>
  )
}

export default function Dashboard() {
  usePageTitle('ภาพรวม | ผู้ดูแลระบบ')
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    const year = new Date().getFullYear()
    Promise.all([
      adminApi.dashboard(),
      adminApi.payments.list({ status: 'WAITING', size: 20 }),
      loadOpenBookings(),
      adminApi.cars.list({ size: 100 }),
      adminApi.revenue(year),
      adminApi.popularCars(1),
    ])
      .then(([dash, waiting, open, cars, revenue, popular]) => {
        if (!ignore) { setData({ dash, waiting, open, cars: cars.content, revenue, popular }); setStatus('done') }
      })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [reload])

  if (status === 'loading') return <Loading />
  if (status === 'error') return <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />

  const { dash, waiting, open, cars, revenue, popular } = data
  const today = todayISO()
  const tomorrow = addDays(today, 1)
  // ส่งมอบ: ยืนยันแล้วและถึงวันรับ (รวมที่เลยกำหนด), คืนรถ: กำลังใช้และครบกำหนดภายในพรุ่งนี้
  const pickups = open.CONFIRMED.filter((b) => b.startDate <= today).sort((a, b) => a.startDate.localeCompare(b.startDate))
  const returns = open.ACTIVE.filter((b) => b.endDate <= tomorrow).sort((a, b) => a.endDate.localeCompare(b.endDate))
  const slips = waiting.content
  const taskCount = waiting.totalElements + pickups.length + returns.length

  const month = new Date().getMonth() + 1
  const monthRevenue = revenue.months.find((m) => m.month === month)?.revenue ?? 0
  const totalBookings = Object.values(dash.bookingsByStatus).reduce((a, b) => a + b, 0)
  const dateLabel = parseISO(today).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const more = (n) => (n > 0 ? [`และอีก ${n} รายการ`] : [])

  return (
    <div className="space-y-8">
      <section aria-labelledby="today" className="space-y-4">
        <div>
          <h2 id="today" className="text-3xl">{taskCount > 0 ? `วันนี้มี ${taskCount} เรื่องรอคุณ` : 'วันนี้ไม่มีงานค้าง'}</h2>
          <p className="mt-1 text-muted">{dateLabel} · รายได้เดือนนี้ {formatPrice(monthRevenue)} · ทั้งปี {formatPrice(revenue.total)}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {slips.length > 0 ? (
            <TaskCard to="/admin/bookings" tone="brass" step="1 · ตรวจสลิป" title={`${waiting.totalElements} สลิปรออนุมัติ`}
              lines={[slips.slice(0, 2).map((p) => `${firstName(p.userName)} ${formatPrice(p.amount)}`).join(' · '), ...more(waiting.totalElements - 2)]}
              cta="ตรวจเลย" />
          ) : (
            <TaskCard to="/admin/bookings" tone="idle" step="1 · ตรวจสลิป" title="ไม่มีสลิปค้าง" lines={[]} cta="ดูการจอง" />
          )}
          {pickups.length > 0 ? (
            <TaskCard to="/admin/bookings" tone="ink" step="2 · ส่งมอบรถวันนี้" title={pickups[0].carName}
              lines={[`${pickups[0].userName} · ${pickups[0].plateNumber}`, ...more(pickups.length - 1)]} cta="บันทึกส่งมอบ" />
          ) : (
            <TaskCard to="/admin/bookings" tone="idle" step="2 · ส่งมอบรถวันนี้" title="ไม่มีรถต้องส่งมอบ" lines={[]} cta="ดูการจอง" />
          )}
          {returns.length > 0 ? (
            <TaskCard to="/admin/bookings" tone="mist" step={`3 · ${returns[0].endDate <= today ? 'คืนรถวันนี้' : 'คืนรถพรุ่งนี้'}`} title={returns[0].carName}
              lines={[`${returns[0].userName} · ${returns[0].plateNumber}`, ...more(returns.length - 1)]} cta="ดูรายละเอียด" />
          ) : (
            <TaskCard to="/admin/bookings" tone="idle" step="3 · คืนรถ" title="ไม่มีรถครบกำหนดคืน" lines={[]} cta="ดูการจอง" />
          )}
        </div>
      </section>

      <section aria-labelledby="fleet">
        <h2 id="fleet" className="mb-3 text-xl">ตารางรถ 2 สัปดาห์</h2>
        <FleetTimeline cars={cars} bookings={[...open.PENDING, ...open.CONFIRMED, ...open.ACTIVE]} start={today} />
      </section>

      <section aria-label="สรุปตัวเลข" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="รถว่างวันนี้" value={`${dash.availableCarsToday} / ${dash.totalCars} คัน`} />
        <Stat label="การจองทั้งหมด" value={totalBookings} />
        <Stat label="รายได้ทั้งปี" value={formatPrice(revenue.total)} />
        <Stat label="รถยอดนิยม" value={popular[0]?.carName ?? '-'} />
      </section>
    </div>
  )
}
