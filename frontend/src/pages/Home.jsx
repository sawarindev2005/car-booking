import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { carsApi } from '../api/cars'
import CarCard from '../components/CarCard'
import { Alert, EmptyState, ErrorState, Loading } from '../components/States'
import { CAR_TYPES, addDays, daysBetween, todayISO } from '../utils/format'
import { getErrorMessage } from '../utils/errors'
import { usePageTitle } from '../utils/usePageTitle'

export default function Home() {
  usePageTitle()
  const navigate = useNavigate()
  const [start, setStart] = useState(addDays(todayISO(), 1))
  const [end, setEnd] = useState(addDays(todayISO(), 4))
  const [formError, setFormError] = useState('')

  const [cars, setCars] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    carsApi.list({ size: 4 })
      .then((d) => { if (!ignore) { setCars(d.content); setStatus('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [reload])

  const onStartChange = (v) => {
    setStart(v)
    if (v && end <= v) setEnd(addDays(v, 1))   // ให้วันคืนตามหลังวันรับเสมอ
  }

  const search = (e) => {
    e.preventDefault()
    if (!start || !end) return setFormError('กรุณาเลือกทั้งวันรับรถและวันคืนรถ')
    if (start < todayISO()) return setFormError('วันรับรถต้องไม่เป็นวันที่ผ่านมาแล้ว')
    if (end <= start) return setFormError('วันคืนรถต้องหลังวันรับรถ')
    setFormError('')
    navigate(`/cars?startDate=${start}&endDate=${end}`)
  }

  return (
    <div className="space-y-14">
      <section className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <h1 className="text-4xl leading-tight sm:text-5xl">เลือกวันรับรถ<br />แล้วดูว่าคันไหนว่าง</h1>
          <p className="mt-4 max-w-md text-lg text-muted">
            ระบบแสดงเฉพาะรถที่ว่างตลอดช่วงที่คุณเลือก ราคาคิดตามจำนวนวันจริง ไม่มีค่าใช้จ่ายแฝง
          </p>
        </div>

        <form onSubmit={search} noValidate className="rounded-lg border-2 border-ink bg-road p-5 text-white" aria-label="ค้นหารถว่าง">
          <h2 className="font-display text-xl">ค้นหารถว่างตามวัน</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="start" className="label">วันรับรถ</label>
              <input id="start" type="date" className="input text-ink" min={todayISO()} value={start}
                onChange={(e) => onStartChange(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="end" className="label">วันคืนรถ</label>
              <input id="end" type="date" className="input text-ink" min={start ? addDays(start, 1) : todayISO()} value={end}
                onChange={(e) => setEnd(e.target.value)} required />
            </div>
          </div>
          {start && end && end > start && (
            <p className="mt-3 text-sm text-white/85">เช่านาน {daysBetween(start, end)} วัน</p>
          )}
          {formError && <div className="mt-3"><Alert>{formError}</Alert></div>}
          <button type="submit" className="btn-accent mt-4 w-full py-3 text-base">ค้นหารถว่าง</button>
        </form>
      </section>

      <section aria-labelledby="types">
        <h2 id="types" className="mb-4 text-2xl">เลือกตามประเภทรถ</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {Object.entries(CAR_TYPES).map(([key, label]) => (
            <li key={key}>
              <Link to={`/cars?type=${key}`} className="panel block px-4 py-4 text-center font-display font-medium transition-colors hover:border-road hover:text-road">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="featured">
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 id="featured" className="text-2xl">รถใหม่ล่าสุด</h2>
          <Link to="/cars" className="text-sm font-medium text-road hover:underline">ดูรถทั้งหมด</Link>
        </div>
        {status === 'loading' && <Loading label="กำลังโหลดรถ..." />}
        {status === 'error' && <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />}
        {status === 'done' && cars.length === 0 && (
          <EmptyState title="ยังไม่มีรถในระบบ" hint="กลับมาดูใหม่เร็ว ๆ นี้" />
        )}
        {status === 'done' && cars.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {cars.map((c) => <CarCard key={c.id} car={c} />)}
          </div>
        )}
      </section>

      <section aria-labelledby="how" className="panel p-6">
        <h2 id="how" className="text-2xl">จองง่ายใน 3 ขั้นตอน</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          <li><p className="font-display font-semibold">1. เลือกวันและรถ</p><p className="text-sm text-muted">กรอกวันรับ-คืน ระบบกรองรถที่ว่างให้ทันที</p></li>
          <li><p className="font-display font-semibold">2. ยืนยันการจอง</p><p className="text-sm text-muted">ตรวจสรุปราคา แล้วกดจอง สถานะเริ่มที่ "รอยืนยัน"</p></li>
          <li><p className="font-display font-semibold">3. รอผู้ดูแลยืนยัน</p><p className="text-sm text-muted">ติดตามสถานะได้ที่หน้า "การจองของฉัน"</p></li>
        </ol>
      </section>
    </div>
  )
}
