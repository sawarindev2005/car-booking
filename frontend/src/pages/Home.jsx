import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { carsApi } from '../api/cars'
import CarCard from '../components/CarCard'
import { Alert, EmptyState, ErrorState, Loading } from '../components/States'
import { CAR_TYPES, addDays, daysBetween, lastEndISO, lastStartISO, todayISO } from '../utils/format'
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
    if (v && (end <= v || end > lastEndISO(v))) setEnd(addDays(v, 1))   // ให้วันคืนตามหลังวันรับ และไม่เกินจำนวนวันเช่าสูงสุด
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
    <div>
      {/* Hero: พาดหัวเซอริฟขนาดใหญ่ + บัตรเลือกวัน เป็นจุดเด่นเดียวของหน้า */}
      <section className="bg-mist">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 lg:pt-16">
          <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl">
            เช่ารถง่าย เห็นราคาชัด<br />
            <span className="text-forest">ก่อนกดจอง</span>
          </h1>
          <p className="mt-4 text-lg text-muted">เลือกวันรับและวันคืน แล้วดูรถที่ว่างได้ทันที</p>

          <form
            onSubmit={search}
            noValidate
            aria-label="ค้นหารถว่าง"
            className="mt-8 rounded-2xl bg-white p-5 shadow-[0_12px_40px_-16px_rgba(15,107,107,0.35)]"
          >
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <div>
                <label htmlFor="start" className="label">วันรับรถ</label>
                <input id="start" type="date" className="input" min={todayISO()} max={lastStartISO()} value={start}
                  onChange={(e) => onStartChange(e.target.value)} required />
              </div>
              <div>
                <label htmlFor="end" className="label">วันคืนรถ</label>
                <input id="end" type="date" className="input" min={start ? addDays(start, 1) : todayISO()} max={start ? lastEndISO(start) : undefined} value={end}
                  onChange={(e) => setEnd(e.target.value)} required />
              </div>
              <button type="submit" className="btn-accent py-3 text-base sm:px-8">ค้นหารถว่าง</button>
            </div>
            {start && end && end > start && (
              <p className="mt-3 text-sm text-muted">เช่านาน {daysBetween(start, end)} วัน</p>
            )}
            {formError && <div className="mt-3"><Alert>{formError}</Alert></div>}
          </form>

          <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            {['ราคาคิดตามจำนวนวันจริง ไม่มีค่าใช้จ่ายแฝง', 'ยกเลิกได้ก่อนเริ่มเช่า', 'แจ้งยืนยันการจองทางอีเมล'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <svg viewBox="0 0 20 20" className="h-4 w-4 text-forest" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10.5l4 4 8-9" /></svg>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-4 py-16">
        <section aria-labelledby="featured">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 id="featured" className="text-3xl font-bold">รถใหม่ล่าสุด</h2>
              <p className="mt-1 text-muted">ดูข้อมูลสำคัญของแต่ละคันได้ในการ์ดเดียว</p>
            </div>
            <Link to="/cars" className="text-sm font-semibold text-forest hover:underline">ดูรถทั้งหมด</Link>
          </div>
          {status === 'loading' && <Loading label="กำลังโหลดรถ..." />}
          {status === 'error' && <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />}
          {status === 'done' && cars.length === 0 && (
            <EmptyState title="ยังไม่มีรถในระบบ" hint="กลับมาดูใหม่เร็ว ๆ นี้" />
          )}
          {status === 'done' && cars.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {cars.map((c) => <CarCard key={c.id} car={c} />)}
            </div>
          )}
        </section>

        <section aria-labelledby="types">
          <h2 id="types" className="text-3xl font-bold">เลือกตามประเภทรถ</h2>
          <ul className="mt-5 flex flex-wrap gap-3">
            {Object.entries(CAR_TYPES).map(([key, label]) => (
              <li key={key}>
                <Link to={`/cars?type=${key}`} className="block rounded-full border border-line bg-white px-6 py-2.5 font-medium transition-colors hover:border-forest hover:bg-mist hover:text-forest">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how" className="-mx-4 bg-paper px-4">
          <h2 id="how" className="text-3xl font-bold">จองง่ายใน 3 ขั้นตอน</h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            {[
              ['เลือกวันและรถ', 'กรอกวันรับ-คืน ระบบกรองรถที่ว่างให้ทันที'],
              ['ยืนยันการจอง', 'ตรวจสรุปราคา แล้วกดจอง สถานะเริ่มที่ "รอยืนยัน"'],
              ['รอผู้ดูแลยืนยัน', 'ติดตามสถานะได้ที่หน้า "การจองของฉัน"'],
            ].map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-forest font-display text-lg font-semibold text-white">{i + 1}</span>
                <div>
                  <p className="font-display text-lg font-semibold">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
