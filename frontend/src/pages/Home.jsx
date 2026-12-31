import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { carsApi } from '../api/cars'
import CarRow from '../components/CarRow'
import CarSelector from '../components/CarSelector'
import { EmptyState, ErrorState, Loading } from '../components/States'
import { showroomOf } from '../data/showroom'
import { CAR_TYPES, FUELS, TRANSMISSIONS, addDays, daysBetween, formatPrice, lastEndISO, lastStartISO, todayISO } from '../utils/format'
import { getErrorMessage } from '../utils/errors'
import { usePageTitle } from '../utils/usePageTitle'

const SELECTOR_SIZE = 5
const LATEST_SIZE = 4
const STEPS = [
  ['เลือกวันและรถ', 'กรอกวันรับ-คืน ระบบกรองรถที่ว่างให้ทันที'],
  ['ยืนยันการจอง', <>ตรวจสรุปราคา แล้วกดจอง <span className="whitespace-nowrap">สถานะเริ่มที่ "รอยืนยัน"</span></>],
  ['รอผู้ดูแลยืนยัน', 'ติดตามสถานะได้ที่หน้า "การจองของฉัน"'],
]

// รถในแถบเลือก: เอาคันที่มีรูปตัดพื้นหลังก่อน ถ้าไม่พอค่อยเติมด้วยคันอื่น
const pickForSelector = (cars) =>
  [...cars.filter(showroomOf), ...cars.filter((c) => !showroomOf(c))].slice(0, SELECTOR_SIZE)

export default function Home() {
  usePageTitle()
  const navigate = useNavigate()
  const [start, setStart] = useState(addDays(todayISO(), 1))
  const [end, setEnd] = useState(addDays(todayISO(), 4))
  const [formError, setFormError] = useState('')

  const [cars, setCars] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    // หน้านี้เน้นรูป จึงเอารถที่มีรูปก่อน ถ้ายังไม่มีคันไหนมีรูปเลยค่อยแสดงรถทั้งหมด
    carsApi.list({ size: 12, withPhoto: true })
      .then((d) => (d.content.length > 0 ? d : carsApi.list({ size: 12 })))
      .then((d) => { if (!ignore) { setCars(d.content); setStatus('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [reload])

  const choices = pickForSelector(cars)
  // ยังไม่ได้กดเลือก = คันกลาง (แถบเฉียงจะสมดุลที่สุด)
  const active = choices.find((c) => c.id === activeId) ?? choices[Math.floor(choices.length / 2)]
  const validDates = start && end && end > start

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
    <div className="font-display">
      <section className="overflow-hidden bg-ink text-white">
        <h1 className="mx-auto max-w-7xl px-5 pb-4.5 text-[min(8.4vw,3.1rem)] font-bold italic leading-[1.18] md:px-8 md:pb-6.5 lg:text-[min(5vw,4.125rem)]">
          <span className="whitespace-nowrap">เช่ารถง่าย</span>{' '}
          <span className="whitespace-nowrap">เห็นราคาชัด</span>{' '}
          <span className="whitespace-nowrap">ก่อนกดจอง</span>
        </h1>

        {status === 'loading' && <div className="car-select-wait" aria-hidden="true" />}
        {active && <CarSelector cars={choices} activeId={active.id} onSelect={setActiveId} />}

        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-4.5 px-5 pb-6.5 pt-5 md:px-8 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.9fr)] lg:gap-x-11 lg:pb-8.5 lg:pt-6.5">
          {active && (
            <>
              <div aria-live="polite">
                <p className="text-[1.4rem] font-bold leading-tight lg:text-[2rem]">{active.brand} {active.model}</p>
                <p className="mt-1 font-medium leading-normal text-white/80">
                  {CAR_TYPES[active.type]} ปี {active.year}<br />
                  {active.seats} ที่นั่ง {TRANSMISSIONS[active.transmission]} {FUELS[active.fuelType]}
                </p>
                <Link
                  to={`/cars/${active.id}${validDates ? `?startDate=${start}&endDate=${end}` : ''}`}
                  className="mt-1 inline-block py-1 font-semibold underline underline-offset-4 hover:no-underline"
                >
                  ดูรถคันนี้
                </Link>
              </div>
              <p className="pb-1 text-right font-medium text-white/80">
                <span className="block text-[2.6rem] font-bold italic leading-none tabular-nums text-white lg:text-6xl">{formatPrice(active.pricePerDay)}</span>
                ต่อวัน
              </p>
            </>
          )}
          <form
            onSubmit={search}
            noValidate
            aria-label="ค้นหารถว่าง"
            className={`col-span-2 grid grid-cols-2 items-end gap-4 sm:grid-cols-[1fr_1fr_1.1fr] lg:gap-6 ${active ? 'lg:col-span-1' : 'lg:col-span-3'}`}
          >
            <div className="min-w-0">
              <label htmlFor="start" className="block text-[0.95rem] font-semibold text-white/80">วันรับรถ</label>
              <input id="start" type="date" className="date-line" min={todayISO()} max={lastStartISO()} value={start}
                onChange={(e) => onStartChange(e.target.value)} required />
            </div>
            <div className="min-w-0">
              <label htmlFor="end" className="block text-[0.95rem] font-semibold text-white/80">วันคืนรถ</label>
              <input id="end" type="date" className="date-line" min={start ? addDays(start, 1) : todayISO()} max={start ? lastEndISO(start) : undefined} value={end}
                onChange={(e) => setEnd(e.target.value)} required />
            </div>
            <button type="submit" className="col-span-2 min-h-16 bg-white px-4 text-xl font-bold text-ink transition-colors hover:bg-mist sm:col-span-1">
              {validDates ? `ดูรถว่าง ${daysBetween(start, end)} วันนี้` : 'ดูรถว่าง'}
            </button>
            {formError && <p role="alert" className="col-span-full bg-white px-4 py-3 font-semibold text-rose-800">{formError}</p>}
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-22 px-5 py-20 md:px-8">
        <section aria-labelledby="featured">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
            <h2 id="featured" className="text-4xl font-bold md:text-5xl">รถใหม่ล่าสุด</h2>
            <Link to="/cars" className="py-1 text-lg font-semibold underline underline-offset-4 hover:no-underline">ดูรถทั้งหมด</Link>
          </div>
          {status === 'loading' && <Loading label="กำลังโหลดรถ..." />}
          {status === 'error' && <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />}
          {status === 'done' && cars.length === 0 && (
            <EmptyState title="ยังไม่มีรถในระบบ" hint="กลับมาดูใหม่เร็ว ๆ นี้" />
          )}
          {status === 'done' && cars.length > 0 && (
            <div className="space-y-3">
              {cars.slice(0, LATEST_SIZE).map((c) => <CarRow key={c.id} car={c} />)}
            </div>
          )}
        </section>

        <section aria-labelledby="types">
          <h2 id="types" className="mb-6 text-4xl font-bold md:text-5xl">เลือกตามประเภทรถ</h2>
          <ul className="flex flex-wrap gap-3 px-2">
            {Object.entries(CAR_TYPES).map(([key, label]) => (
              <li key={key} className="flex-[1_1_40%] md:flex-[1_1_9rem]">
                <Link to={`/cars?type=${key}`} className="block -skew-x-[11deg] bg-ink px-6 py-5 text-center text-white transition-colors hover:bg-forest-dark">
                  <span className="block skew-x-[11deg] whitespace-nowrap text-[1.4rem] font-bold leading-tight">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how">
          <h2 id="how" className="mb-7 text-4xl font-bold md:text-5xl">จองง่ายใน 3 ขั้นตอน</h2>
          <ol className="grid gap-9 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-4.5">
                <span aria-hidden="true" className="w-14 shrink-0 text-[5.5rem] font-bold italic leading-[0.85]">{i + 1}</span>
                <div>
                  <p className="text-[1.4rem] font-bold leading-snug">{title}</p>
                  <p className="mt-1 text-[1.05rem] font-medium leading-relaxed text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
