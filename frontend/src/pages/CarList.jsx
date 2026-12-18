import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { carsApi } from '../api/cars'
import CarCard from '../components/CarCard'
import { Alert, EmptyState, ErrorState, Loading } from '../components/States'
import { CAR_TYPES, addDays, formatDate, lastEndISO, lastStartISO, todayISO } from '../utils/format'
import { getErrorMessage } from '../utils/errors'
import { usePageTitle } from '../utils/usePageTitle'

const FILTER_KEYS = ['type', 'minPrice', 'maxPrice', 'seats', 'startDate', 'endDate', 'sort']

export default function CarList() {
  usePageTitle('รถทั้งหมด')
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(() => Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || ''])))
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [formError, setFormError] = useState('')

  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  const query = params.toString()
  const page = Number(params.get('page') || 0)

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    const q = Object.fromEntries(new URLSearchParams(query))
    carsApi.list({ ...q, size: 9 })
      .then((d) => { if (!ignore) { setData(d); setStatus('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [query, reload])

  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }))

  const apply = (e) => {
    e.preventDefault()
    if ((draft.startDate || draft.endDate) && !(draft.startDate && draft.endDate))
      return setFormError('กรุณาเลือกทั้งวันรับรถและวันคืนรถ')
    if (draft.startDate && draft.startDate < todayISO()) return setFormError('วันรับรถต้องไม่เป็นวันที่ผ่านมาแล้ว')
    if (draft.startDate && draft.endDate <= draft.startDate) return setFormError('วันคืนรถต้องหลังวันรับรถ')
    if (draft.minPrice && draft.maxPrice && Number(draft.minPrice) > Number(draft.maxPrice))
      return setFormError('ราคาต่ำสุดต้องไม่มากกว่าราคาสูงสุด')
    setFormError('')
    const next = {}
    FILTER_KEYS.forEach((k) => { if (draft[k]) next[k] = draft[k] })
    setParams(next)   // เปลี่ยนตัวกรอง = กลับไปหน้าแรกของผลลัพธ์
    setFiltersOpen(false)
  }

  const clear = () => {
    setDraft(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])))
    setFormError('')
    setParams({})
  }

  const goPage = (p) => {
    const next = new URLSearchParams(params)
    next.set('page', String(p))
    setParams(next)
    window.scrollTo({ top: 0 })
  }

  // ส่งวันที่ที่ค้นหาไปหน้ารายละเอียดด้วย
  const carSearch = params.get('startDate') && params.get('endDate')
    ? `?startDate=${params.get('startDate')}&endDate=${params.get('endDate')}` : ''
  const hasFilters = FILTER_KEYS.some((k) => params.get(k))

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">รถทั้งหมด</h1>
          {params.get('startDate') && (
            <p className="mt-1 text-muted">
              รถว่างวันที่ {formatDate(params.get('startDate'))} ถึง {formatDate(params.get('endDate'))}
            </p>
          )}
        </div>
        <button type="button" className="btn-outline lg:hidden" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((v) => !v)}>
          {filtersOpen ? 'ซ่อนตัวกรอง' : 'ตัวกรอง'}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
        <form onSubmit={apply} noValidate className={`panel h-fit space-y-4 p-4 ${filtersOpen ? '' : 'hidden'} lg:block`} aria-label="ตัวกรองรถ">
          <div>
            <label htmlFor="f-start" className="label">วันรับรถ</label>
            <input id="f-start" type="date" className="input" min={todayISO()} max={lastStartISO()} value={draft.startDate}
              onChange={(e) => setDraft((d) => ({ ...d, startDate: e.target.value, endDate: e.target.value && (d.endDate <= e.target.value || d.endDate > lastEndISO(e.target.value)) ? addDays(e.target.value, 1) : d.endDate }))} />
          </div>
          <div>
            <label htmlFor="f-end" className="label">วันคืนรถ</label>
            <input id="f-end" type="date" className="input" min={draft.startDate ? addDays(draft.startDate, 1) : todayISO()} max={draft.startDate ? lastEndISO(draft.startDate) : undefined}
              value={draft.endDate} onChange={set('endDate')} />
          </div>
          <div>
            <label htmlFor="f-type" className="label">ประเภทรถ</label>
            <select id="f-type" className="input" value={draft.type} onChange={set('type')}>
              <option value="">ทุกประเภท</option>
              {Object.entries(CAR_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="f-min" className="label">ราคาต่ำสุด</label>
              <input id="f-min" type="number" min="0" inputMode="numeric" className="input" placeholder="0" value={draft.minPrice} onChange={set('minPrice')} />
            </div>
            <div>
              <label htmlFor="f-max" className="label">ราคาสูงสุด</label>
              <input id="f-max" type="number" min="0" inputMode="numeric" className="input" placeholder="ไม่จำกัด" value={draft.maxPrice} onChange={set('maxPrice')} />
            </div>
          </div>
          <div>
            <label htmlFor="f-seats" className="label">จำนวนที่นั่งอย่างน้อย</label>
            <select id="f-seats" className="input" value={draft.seats} onChange={set('seats')}>
              <option value="">ไม่จำกัด</option>
              {[2, 4, 5, 7].map((n) => <option key={n} value={n}>{n} ที่นั่งขึ้นไป</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-sort" className="label">เรียงตาม</label>
            <select id="f-sort" className="input" value={draft.sort} onChange={set('sort')}>
              <option value="">ใหม่ล่าสุด</option>
              <option value="priceAsc">ราคาต่ำไปสูง</option>
              <option value="priceDesc">ราคาสูงไปต่ำ</option>
            </select>
          </div>
          {formError && <Alert>{formError}</Alert>}
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1">ใช้ตัวกรอง</button>
            <button type="button" onClick={clear} className="btn-outline">ล้าง</button>
          </div>
        </form>

        <section aria-live="polite">
          {status === 'loading' && <Loading label="กำลังค้นหารถ..." />}
          {status === 'error' && <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />}
          {status === 'done' && data.content.length === 0 && (
            <EmptyState
              title="ไม่พบรถตามเงื่อนไข"
              hint={hasFilters ? 'ลองเปลี่ยนวันที่ ขยายช่วงราคา หรือล้างตัวกรอง' : 'ยังไม่มีรถในระบบ'}
            >
              {hasFilters && <button type="button" onClick={clear} className="btn-primary">ล้างตัวกรอง</button>}
            </EmptyState>
          )}
          {status === 'done' && data.content.length > 0 && (
            <>
              <p className="mb-3 text-sm text-muted">พบ {data.totalElements} คัน</p>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.content.map((c) => <CarCard key={c.id} car={c} search={carSearch} />)}
              </div>
              {data.totalPages > 1 && (
                <nav className="mt-8 flex items-center justify-center gap-3" aria-label="เปลี่ยนหน้า">
                  <button type="button" className="btn-outline" disabled={page <= 0} onClick={() => goPage(page - 1)}>ก่อนหน้า</button>
                  <span className="text-sm text-muted">หน้า {page + 1} จาก {data.totalPages}</span>
                  <button type="button" className="btn-outline" disabled={page + 1 >= data.totalPages} onClick={() => goPage(page + 1)}>ถัดไป</button>
                </nav>
              )}
            </>
          )}
          {status === 'done' && <p className="mt-6 text-sm text-muted"><Link to="/" className="text-forest hover:underline">กลับหน้าแรก</Link></p>}
        </section>
      </div>
    </div>
  )
}
