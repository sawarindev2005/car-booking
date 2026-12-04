import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import { ErrorState, Loading } from '../../components/States'
import { BOOKING_STATUS } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'

export default function Dashboard() {
  usePageTitle('ภาพรวม | ผู้ดูแลระบบ')
  const [data, setData] = useState(null)
  const [waiting, setWaiting] = useState(0)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    Promise.all([adminApi.dashboard(), adminApi.payments.list({ status: 'WAITING', size: 1 })])
      .then(([d, p]) => { if (!ignore) { setData(d); setWaiting(p.totalElements); setStatus('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [reload])

  if (status === 'loading') return <Loading />
  if (status === 'error') return <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />

  const totalBookings = Object.values(data.bookingsByStatus).reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-8">
      <section className="grid gap-4 sm:grid-cols-3" aria-label="สรุปวันนี้">
        <div className="panel p-5">
          <p className="text-sm text-muted">รถว่างวันนี้</p>
          <p className="mt-1 font-display text-4xl font-semibold">{data.availableCarsToday}<span className="ml-2 text-base font-normal text-muted">จาก {data.totalCars} คัน</span></p>
        </div>
        <Link to="/admin/bookings?status=PENDING" className="panel p-5 transition-colors hover:border-forest">
          <p className="text-sm text-muted">การจองรอยืนยัน</p>
          <p className="mt-1 font-display text-4xl font-semibold">{data.bookingsByStatus.PENDING}</p>
        </Link>
        <Link to="/admin/bookings#slips" className={`panel p-5 transition-colors hover:border-forest ${waiting > 0 ? 'border-brass-dark bg-brass/10' : ''}`}>
          <p className="text-sm text-muted">สลิปรอตรวจสอบ</p>
          <p className="mt-1 font-display text-4xl font-semibold">{waiting}</p>
        </Link>
      </section>

      <section aria-labelledby="by-status">
        <h2 id="by-status" className="mb-3 text-xl">การจองแยกตามสถานะ <span className="text-base font-normal text-muted">(ทั้งหมด {totalBookings})</span></h2>
        <ul className="panel divide-y divide-line">
          {Object.entries(BOOKING_STATUS).map(([key, s]) => (
            <li key={key}>
              <Link to={`/admin/bookings?status=${key}`} className="flex items-center justify-between px-4 py-3 transition-colors hover:bg-paper">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>{s.label}</span>
                <span className="font-display text-xl font-semibold">{data.bookingsByStatus[key] ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
