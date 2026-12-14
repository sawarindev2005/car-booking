import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import Modal from '../../components/Modal'
import { ErrorState, Loading } from '../../components/States'
import { CAR_TYPES, addDays, daysBetween, formatDate, parseISO, todayISO } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'
import BookingPanel from './BookingPanel'
import { firstName } from './bookingHelpers'

const RANGES = [7, 14, 30]
const GROUP_PAGE = 8          // รถที่โหลดต่อครั้งในแต่ละกลุ่ม
const TIGHT = 0.2             // ว่างไม่เกิน 20% ของรถที่ใช้งานได้ = "เกือบเต็ม"

// สีแถบตามสถานะ: ใช้ทั้งสีและข้อความกำกับ (ไม่พึ่งสีอย่างเดียว)
function barStyle(b) {
  if (b.status === 'ACTIVE') return { cls: 'bg-forest text-white', label: 'กำลังใช้' }
  if (b.status === 'CONFIRMED') return { cls: 'bg-blue-700 text-white', label: 'ยืนยันแล้ว' }
  if (b.paymentStatus === 'WAITING') return { cls: 'bg-brass text-ink', label: 'รอตรวจสลิป' }
  if (b.paymentStatus === 'REJECTED') return { cls: 'border-2 border-rose-700 bg-white text-rose-800', label: 'สลิปไม่ผ่าน' }
  return { cls: 'border-2 border-dashed border-slate-400 bg-white text-slate-700', label: 'รอชำระ' }
}

const LEGEND = [
  ['bg-forest', 'กำลังใช้งาน'],
  ['bg-blue-700', 'ยืนยันแล้ว'],
  ['bg-brass', 'รอตรวจสลิป'],
  ['border-2 border-rose-700 bg-white', 'สลิปไม่ผ่าน'],
  ['border-2 border-dashed border-slate-400 bg-white', 'รอชำระ'],
  ['bg-[repeating-linear-gradient(135deg,#eef2f1_0_6px,#d9e2e0_6px_12px)]', 'ซ่อมบำรุง'],
]

const MAINT_BG = 'bg-[repeating-linear-gradient(135deg,#eef2f1_0_8px,#d9e2e0_8px_16px)]'
const shortDate = (iso) => parseISO(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
const sum = (list, pick) => list.reduce((a, x) => a + pick(x), 0)

function Chip({ pressed, onClick, children }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick}
      className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm transition-colors ${
        pressed ? 'border-ink bg-ink font-semibold text-white' : 'border-line bg-white hover:border-forest'}`}>
      {children}
    </button>
  )
}

/** ช่วงวันแรกที่รถว่างเหลือน้อย เช่น "26–27 ธ.ค." (null ถ้าไม่มี) */
function tightRange(type, days) {
  const usable = type.total - type.maintenance
  if (usable <= 0) return null
  const idx = type.freeByDay.findIndex((f) => f / usable <= TIGHT)
  if (idx < 0) return null
  let end = idx
  while (end + 1 < days.length && type.freeByDay[end + 1] / usable <= TIGHT) end++
  return idx === end ? shortDate(days[idx]) : `${parseISO(days[idx]).getDate()}–${shortDate(days[end])}`
}

/** แถวรถหนึ่งคัน: ชื่อ + แถบการจองบนตาราง */
function CarRow({ car, start, days, grid, onOpen }) {
  const n = days.length
  const end = days[n - 1]
  const dense = n > 14
  return (
    <div role="row" className="grid min-h-10 items-center border-b border-line/70" style={grid}>
      <div role="rowheader" className="min-w-0 truncate px-4 text-sm" title={`${car.carName} · ${car.plateNumber}`}>
        <span className={`font-semibold ${car.status === 'MAINTENANCE' ? 'text-muted' : ''}`}>{car.carName}</span>{' '}
        <span className="text-xs text-muted">{car.plateNumber}</span>
      </div>
      <div role="cell" className="contents">
        {car.status === 'MAINTENANCE' ? (
          <div className={`mx-px flex h-6 items-center rounded-md px-2.5 text-xs font-semibold text-slate-700 ${MAINT_BG}`}
            style={{ gridColumn: `2 / ${n + 2}`, gridRow: 1 }}>ซ่อมบำรุง</div>
        ) : car.bookings.length === 0 ? (
          <span className="sr-only">ว่างทั้งช่วง</span>
        ) : car.bookings.map((b) => {
          const from = Math.max(0, daysBetween(start, b.startDate))
          const to = Math.min(n - 1, daysBetween(start, b.endDate))
          const cutLeft = b.startDate < start
          const cutRight = b.endDate > end
          const s = barStyle(b)
          const full = `#${b.bookingId} ${b.userName} · ${s.label} · ${formatDate(b.startDate)} – ${formatDate(b.endDate)}`
          const text = dense ? `#${b.bookingId}` : `#${b.bookingId} ${firstName(b.userName)}`
          return (
            <button key={b.bookingId} type="button" title={`${full} · คลิกเพื่อดูรายละเอียด`} aria-label={`เปิดการจอง ${full}`}
              onClick={() => onOpen(b.bookingId)}
              className={`flex h-6 items-center overflow-hidden whitespace-nowrap px-2 text-left text-[11px] font-semibold hover:brightness-110 hover:ring-2 hover:ring-ink/30 focus-visible:ring-2 focus-visible:ring-ink ${s.cls} ${
                cutLeft && cutRight ? '' : cutLeft ? 'rounded-r-md' : cutRight ? 'rounded-l-md' : 'rounded-md'} ${cutLeft ? '' : 'ml-px'} ${cutRight ? '' : 'mr-px'}`}
              style={{ gridColumn: `${from + 2} / ${to + 3}`, gridRow: 1 }}>
              {cutLeft && '← '}{text}{cutRight && ' →'}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** กลุ่มรถหนึ่งประเภท: พับ/กางได้ โหลดรถทีละ GROUP_PAGE คันเมื่อกางเท่านั้น */
function TypeGroup({ type, query, start, days, grid, open, onToggle, firstDayLabel, onOpen }) {
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(null)
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!open) return undefined
    let ignore = false
    setStatus('loading')
    const { reload: _ignored, ...q } = JSON.parse(query)   // reload อยู่ใน query เพื่อบังคับโหลดใหม่หลังจัดการการจอง
    adminApi.fleet({ ...q, type: type.type, page, size: GROUP_PAGE })
      .then((d) => {
        if (ignore) return
        setRows((prev) => (page === 0 ? d.rows : [...prev, ...d.rows]))
        setTotal(d.totalElements)
        setStatus('done')
      })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [open, query, page, type.type, retry])

  const tight = tightRange(type, days)
  const label = CAR_TYPES[type.type] ?? type.type
  const bodyId = `fleet-group-${type.type}`
  const remaining = total != null ? total - rows.length : 0

  return (
    <div role="rowgroup">
      <div role="row" className="border-b border-line bg-paper">
        <div role="rowheader">
          <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}
            className="flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-left text-sm hover:bg-mist/60">
            <span aria-hidden="true" className="w-3 text-muted">{open ? '▾' : '▸'}</span>
            <span className="font-semibold">{label}</span>
            <span className="text-muted">
              {type.total} คัน · {firstDayLabel} {type.freeOnFirstDay}
              {type.maintenance > 0 && ` · ซ่อม ${type.maintenance}`}
            </span>
            {tight && (
              <span className="ml-auto rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                เกือบเต็ม {tight}
              </span>
            )}
          </button>
        </div>
      </div>
      {open && (
        <div id={bodyId} aria-busy={status === 'loading'}>
          {rows.map((car) => <CarRow key={car.carId} car={car} start={start} days={days} grid={grid} onOpen={onOpen} />)}
          {status === 'loading' && rows.length === 0 && <p className="px-4 py-3 text-sm text-muted">กำลังโหลด...</p>}
          {status === 'error' && (
            <p role="alert" className="px-4 py-3 text-sm text-rose-800">
              {error} <button type="button" className="font-semibold underline" onClick={() => setRetry((n) => n + 1)}>ลองอีกครั้ง</button>
            </p>
          )}
          {status === 'done' && total === 0 && <p className="border-b border-line/70 px-4 py-3 text-sm text-muted">ไม่มีรถตามเงื่อนไขในกลุ่มนี้</p>}
          {remaining > 0 && (
            <button type="button" disabled={status === 'loading'} onClick={() => setPage((p) => p + 1)}
              className="block min-h-10 w-full border-b border-line px-4 text-left text-sm font-semibold text-forest hover:bg-mist/40 disabled:opacity-60">
              {status === 'loading' ? 'กำลังโหลด...' : `แสดงอีก ${Math.min(remaining, GROUP_PAGE)} คัน (เหลือ ${remaining})`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * ตารางรถ (แบบ C): จัดกลุ่มตามประเภท พับได้ + ชิปกรองพร้อมจำนวน + แถว "ว่างรวม" ต่อวัน
 * แต่ละกลุ่มโหลดรถเองทีละหน้า จึงใช้ได้ไม่ว่ามีรถกี่คัน
 */
export default function FleetTimeline() {
  usePageTitle('ตารางรถ | ผู้ดูแลระบบ')
  const today = todayISO()
  // ตัวกรองอยู่ใน URL เพื่อให้หน้าอื่นลิงก์มาได้ เช่น /admin/fleet?type=VAN หรือ ?state=MAINTENANCE
  const [params, setParams] = useSearchParams()
  const type = params.get('type') || ''
  const state = params.get('state') || ''
  const keyword = params.get('q') || ''
  const setParam = (key, value) => setParams((prev) => {
    const next = new URLSearchParams(prev)
    if (value) next.set(key, value)
    else next.delete(key)
    return next
  }, { replace: true })
  const setType = (v) => setParam('type', v)
  const setState = (v) => setParam('state', v)
  const setKeyword = (v) => setParam('q', v)

  const [start, setStart] = useState(today)
  const [range, setRange] = useState(14)
  const [keywordInput, setKeywordInput] = useState(keyword)
  const [closed, setClosed] = useState({})
  const [summary, setSummary] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [openId, setOpenId] = useState(null)
  const [openBooking, setOpenBooking] = useState(null)
  const [openError, setOpenError] = useState('')

  useEffect(() => {
    if (!openId) return undefined
    let ignore = false
    setOpenBooking(null)
    setOpenError('')
    adminApi.bookings.get(openId)
      .then((b) => { if (!ignore) setOpenBooking(b) })
      .catch((e) => { if (!ignore) setOpenError(getErrorMessage(e)) })
    return () => { ignore = true }
  }, [openId])

  const afterAction = async () => {
    setReload((n) => n + 1)
    try { setOpenBooking(await adminApi.bookings.get(openId)) } catch { setOpenId(null) }
  }

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    adminApi.fleetSummary({ from: start, days: range, ...(keyword && { keyword }) })
      .then((d) => { if (!ignore) { setSummary(d); setStatus('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [start, range, keyword, reload])

  const days = Array.from({ length: range }, (_, i) => addDays(start, i))
  const end = days[range - 1]
  const colMin = range > 14 ? '2.1rem' : '0'
  const grid = { gridTemplateColumns: `14rem repeat(${range}, minmax(${colMin}, 1fr))` }
  const minWidth = range > 14 ? `${14 + range * 2.2}rem` : range > 7 ? '62rem' : '44rem'

  // query เดียวกันทุกกลุ่ม (ส่งเป็น string เพื่อให้ useEffect เทียบค่าได้)
  const query = JSON.stringify({ from: start, days: range, ...(keyword && { keyword }), ...(state && { state }), reload })

  const types = summary?.types ?? []
  const shown = type ? types.filter((t) => t.type === type) : types
  const firstDayLabel = start === today ? 'ว่างวันนี้' : `ว่าง ${shortDate(start)}`
  const freeByDay = days.map((_, i) => sum(shown, (t) => t.freeByDay[i] ?? 0))
  const usable = sum(shown, (t) => t.total - t.maintenance)
  const allCars = sum(types, (t) => t.total)
  const filtered = keyword || type || state

  const search = (e) => { e.preventDefault(); setKeyword(keywordInput.trim()) }
  const clear = () => { setKeywordInput(''); setParams({}, { replace: true }) }
  const step = range === 30 ? 14 : 7

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-2xl">
          ตารางรถ {summary && <span className="text-base font-medium text-muted">{allCars} คัน</span>}
        </h2>
        <div className="flex items-center gap-1.5" role="group" aria-label="เลื่อนช่วงวันที่">
          <button type="button" className="btn-outline px-3 py-1.5" aria-label={`ย้อนไป ${step} วัน`} onClick={() => setStart(addDays(start, -step))}>‹</button>
          <span className="min-w-36 px-1 text-center text-sm font-semibold" aria-live="polite">{shortDate(start)} – {formatDate(end)}</span>
          <button type="button" className="btn-outline px-3 py-1.5" aria-label={`ไปข้างหน้า ${step} วัน`} onClick={() => setStart(addDays(start, step))}>›</button>
          {start !== today && <button type="button" className="ml-1 text-sm font-semibold text-forest hover:underline" onClick={() => setStart(today)}>กลับวันนี้</button>}
        </div>
        <div className="flex rounded-full border border-line bg-white p-0.5" role="group" aria-label="จำนวนวันที่แสดง">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}
              className={`min-h-8 rounded-full px-3 text-sm ${range === r ? 'bg-ink font-semibold text-white' : 'text-muted hover:text-ink'}`}>
              {r} วัน
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={search} role="search" aria-label="ค้นหารถในตาราง" className="flex min-w-56 flex-1 gap-2 sm:max-w-80 sm:flex-none">
          <label htmlFor="fleet-q" className="sr-only">ค้นหารถ</label>
          <input id="fleet-q" className="input min-h-9 rounded-full py-1.5" placeholder="ค้นหายี่ห้อ รุ่น ทะเบียน" value={keywordInput}
            onChange={(e) => { setKeywordInput(e.target.value); if (!e.target.value) setKeyword('') }} />
          <button type="submit" className="btn-outline rounded-full px-4 py-1.5">ค้นหา</button>
        </form>
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="ประเภทรถ">
          <Chip pressed={!type} onClick={() => setType('')}>ทุกประเภท {allCars}</Chip>
          {types.map((t) => (
            <Chip key={t.type} pressed={type === t.type} onClick={() => setType(type === t.type ? '' : t.type)}>
              {CAR_TYPES[t.type] ?? t.type} {t.total}
            </Chip>
          ))}
        </div>
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="สถานะรถ">
          <Chip pressed={state === 'FREE'} onClick={() => setState(state === 'FREE' ? '' : 'FREE')}>{firstDayLabel} {sum(shown, (t) => t.freeOnFirstDay)}</Chip>
          <Chip pressed={state === 'BOOKED'} onClick={() => setState(state === 'BOOKED' ? '' : 'BOOKED')}>มีการจอง {sum(shown, (t) => t.busy)}</Chip>
          <Chip pressed={state === 'IDLE'} onClick={() => setState(state === 'IDLE' ? '' : 'IDLE')}>ไม่มีคนจอง {sum(shown, (t) => t.total - t.maintenance - t.busy)}</Chip>
          <Chip pressed={state === 'MAINTENANCE'} onClick={() => setState(state === 'MAINTENANCE' ? '' : 'MAINTENANCE')}>ซ่อม {sum(shown, (t) => t.maintenance)}</Chip>
        </div>
        {filtered && <button type="button" className="text-sm font-semibold text-forest hover:underline" onClick={clear}>ล้างตัวกรอง</button>}
      </div>

      {status === 'loading' && !summary && <Loading />}
      {status === 'error' && <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />}
      {summary && status !== 'error' && (
        shown.length === 0 ? (
          <p className="panel p-6 text-center text-muted">{keyword ? 'ไม่พบรถตามคำค้น' : 'ยังไม่มีรถในระบบ'}</p>
        ) : (
          <div className={`relative overflow-x-auto rounded-2xl border border-line bg-white ${status === 'loading' ? 'opacity-60' : ''}`}>
            <div role="table" aria-label={`ตารางรถ ${formatDate(start)} ถึง ${formatDate(end)}`} style={{ minWidth }}>
              <div role="rowgroup">
                <div role="row" className="grid min-h-10 items-center border-b border-line bg-paper text-center text-xs text-muted" style={grid}>
                  <div role="columnheader" className="px-4 text-left font-semibold">รถ</div>
                  {days.map((d) => {
                    const date = parseISO(d)
                    const weekend = date.getDay() === 0 || date.getDay() === 6
                    return (
                      <div key={d} role="columnheader" aria-label={formatDate(d)}
                        className={`mx-px rounded-md py-1 leading-tight ${d === today ? 'bg-ink font-semibold text-white' : weekend ? 'text-amber-800' : ''}`}>
                        {range <= 14 && <>{date.toLocaleDateString('th-TH', { weekday: 'narrow' })} </>}{date.getDate()}
                      </div>
                    )
                  })}
                </div>
                <div role="row" className="grid min-h-9 items-center border-b border-line bg-white text-center text-xs font-semibold" style={grid}>
                  <div role="rowheader" className="px-4 text-left font-medium text-muted">ว่างรวม <span className="font-normal">(ใช้งานได้ {usable} คัน)</span></div>
                  {freeByDay.map((f, i) => {
                    const low = usable > 0 && f / usable <= TIGHT
                    return (
                      <div key={days[i]} role="cell" aria-label={`${formatDate(days[i])} ว่าง ${f} คัน`}
                        className={`mx-px rounded py-0.5 ${low ? 'bg-amber-100 text-amber-900' : ''}`}>{f}</div>
                    )
                  })}
                </div>
              </div>

              {shown.map((t) => (
                // key รวม query: ตัวกรอง/ช่วงวันเปลี่ยน = เริ่มกลุ่มใหม่ตั้งแต่หน้าแรก
                <TypeGroup key={`${t.type}|${query}`} type={t} query={query} start={start} days={days} grid={grid}
                  firstDayLabel={firstDayLabel} open={!closed[t.type]} onOpen={setOpenId}
                  onToggle={() => setClosed((c) => ({ ...c, [t.type]: !c[t.type] }))} />
              ))}
            </div>
          </div>
        )
      )}

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="คำอธิบายสี">
        {LEGEND.map(([cls, label]) => (
          <li key={label} className="inline-flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-[3px] ${cls}`} aria-hidden="true" />{label}
          </li>
        ))}
        <li className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-amber-100" aria-hidden="true" />ว่างไม่เกิน 20% (เกือบเต็ม)</li>
        <li className="ml-auto">คลิกแถบการจองเพื่อดูรายละเอียดและจัดการ</li>
      </ul>

      {openId && (
        <Modal title="รายละเอียดการจอง" onClose={() => setOpenId(null)} wide>
          {openError ? <ErrorState message={openError} /> : !openBooking ? <Loading /> : (
            <>
              <BookingPanel booking={openBooking} onDone={afterAction} headingLevel={3} />
              <Link to={`/admin/bookings?tab=ALL&id=${openBooking.id}`} className="mt-4 inline-block text-sm font-semibold text-forest hover:underline">
                เปิดในหน้าการจอง →
              </Link>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
