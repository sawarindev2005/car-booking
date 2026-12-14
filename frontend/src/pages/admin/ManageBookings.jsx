import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import { ErrorState, Loading } from '../../components/States'
import { CAR_TYPES, addDays, formatPrice, todayISO } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'
import BookingPanel from './BookingPanel'
import { dateRange, relativeDay, stageOf } from './bookingHelpers'

const PAGE_SIZE = 25
const TASKS = ['NEEDS_ACTION', 'SLIP', 'PICKUP', 'RETURN']
const STATUS_TABS = [
  ['PENDING', 'รอยืนยัน'], ['CONFIRMED', 'ยืนยันแล้ว'], ['ACTIVE', 'กำลังใช้'],
  ['COMPLETED', 'คืนแล้ว'], ['CANCELLED', 'ยกเลิก'],
]
const SUBTASKS = [['NEEDS_ACTION', 'ทั้งหมด', 'needsAction'], ['SLIP', 'ตรวจสลิป', 'slips'], ['PICKUP', 'ส่งมอบรถ', 'pickups'], ['RETURN', 'รับคืนรถ', 'returns']]
const PICKUPS = [['', 'วันรับรถ: ทุกวัน'], ['today', 'รับวันนี้'], ['tomorrow', 'รับพรุ่งนี้'], ['7d', 'รับใน 7 วัน'], ['past', 'วันรับผ่านมาแล้ว']]
const SLIPS = [['', 'สลิป: ทั้งหมด'], ['WAITING', 'สลิปรอตรวจ'], ['REJECTED', 'สลิปไม่ผ่าน'], ['NONE', 'ยังไม่ส่งสลิป'], ['APPROVED', 'สลิปอนุมัติแล้ว']]

function pickupRange(p) {
  const t = todayISO()
  if (p === 'today') return { pickupFrom: t, pickupTo: t }
  if (p === 'tomorrow') return { pickupFrom: addDays(t, 1), pickupTo: addDays(t, 1) }
  if (p === '7d') return { pickupFrom: t, pickupTo: addDays(t, 6) }
  if (p === 'past') return { pickupTo: addDays(t, -1) }
  return {}
}

const isWide = () => window.matchMedia('(min-width: 1024px)').matches

/**
 * หน้าการจอง (แบบ C): แท็บตามงาน/สถานะพร้อมตัวเลข + ตัวกรอง + ตาราง + แผงรายละเอียดด้านขวา
 * สถานะหน้าอยู่ใน URL ทั้งหมด (แท็บ ตัวกรอง หน้า รายการที่เลือก) จึงลิงก์/รีเฟรชได้
 */
export default function ManageBookings() {
  usePageTitle('การจอง | ผู้ดูแลระบบ')
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'NEEDS_ACTION'
  const q = params.get('q') || ''
  const type = params.get('type') || ''
  const slip = params.get('slip') || ''
  const pickup = params.get('pickup') || ''
  const page = Number(params.get('page')) || 0
  const selectedId = Number(params.get('id')) || null
  const isTask = TASKS.includes(tab)
  const sort = params.get('sort') || (tab === 'RETURN' ? 'endDate' : isTask ? 'startDate' : '')

  const [search, setSearch] = useState(q)
  const [list, setList] = useState(null)
  const [counts, setCounts] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [single, setSingle] = useState(null)   // รายการที่เลือกแต่ไม่อยู่ในหน้านี้ (เช่น ลิงก์จากตารางรถ)
  const afterLoad = useRef(null)               // { prefer: id } หรือ 'first' / 'last' หลังโหลดรายการ
  const panelRef = useRef(null)

  useEffect(() => { setSearch(q) }, [q])

  const update = useCallback((patch, { replace = false, keepPage = false } = {}) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (!keepPage && !('page' in patch)) next.delete('page')
      Object.entries(patch).forEach(([k, v]) => (v === '' || v == null || v === 0 ? next.delete(k) : next.set(k, String(v))))
      return next
    }, { replace })
  }, [setParams])

  const filters = { ...(q && { keyword: q }), ...(type && { type }), ...(slip && { slip }), ...pickupRange(pickup) }
  const filterKey = JSON.stringify(filters)
  const listKey = JSON.stringify({ filters, tab, sort, page })

  useEffect(() => {
    let ignore = false
    adminApi.bookings.counts(JSON.parse(filterKey))
      .then((c) => { if (!ignore) setCounts(c) })
      .catch(() => {})   // ตัวเลขบนแท็บไม่สำคัญพอจะแสดง error แยก
    return () => { ignore = true }
  }, [filterKey, reload])

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    const { filters: f, tab: t, sort: s, page: p } = JSON.parse(listKey)
    adminApi.bookings.list({
      ...f, ...(TASKS.includes(t) ? { task: t } : t !== 'ALL' && { status: t }), ...(s && { sort: s }), page: p, size: PAGE_SIZE,
    })
      .then((d) => { if (!ignore) { setList(d); setStatus('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [listKey, reload])

  const rows = list?.content ?? []
  const index = rows.findIndex((b) => b.id === selectedId)

  // หลังโหลดรายการ: เลือกตามที่ขอไว้ หรือเลือกรายการแรกอัตโนมัติบนจอกว้าง
  useEffect(() => {
    if (status !== 'done' || !list) return
    const want = afterLoad.current
    afterLoad.current = null
    const ids = list.content.map((b) => b.id)
    let id = selectedId
    if (want === 'first') id = ids[0]
    else if (want === 'last') id = ids[ids.length - 1]
    else if (want?.prefer && ids.includes(want.prefer)) id = want.prefer
    else if (want && !ids.includes(selectedId)) id = want.fallback ?? ids[0]
    else if (!selectedId && isWide()) id = ids[0]
    if (id !== selectedId) update({ id: id ?? '' }, { replace: true, keepPage: true })
  }, [status, list]) // eslint-disable-line react-hooks/exhaustive-deps

  // รายการที่เลือกไม่อยู่ในหน้านี้ → โหลดแยก
  useEffect(() => {
    if (!selectedId || index >= 0 || status !== 'done') { setSingle(null); return undefined }
    let ignore = false
    adminApi.bookings.get(selectedId).then((b) => { if (!ignore) setSingle(b) }).catch(() => { if (!ignore) setSingle(null) })
    return () => { ignore = true }
  }, [selectedId, index, status, reload])

  const selected = index >= 0 ? rows[index] : single

  const select = (id) => {
    update({ id }, { keepPage: true })
    if (!isWide()) setTimeout(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }
  const goPage = (p, then) => { afterLoad.current = then; update({ page: p, id: '' }, { keepPage: true }) }
  const hasNext = index >= 0 && (index + 1 < rows.length || page + 1 < (list?.totalPages ?? 0))
  const hasPrev = index > 0 || (index === 0 && page > 0)
  const onNext = hasNext ? () => (index + 1 < rows.length ? update({ id: rows[index + 1].id }, { keepPage: true }) : goPage(page + 1, 'first')) : undefined
  const onPrev = hasPrev ? () => (index > 0 ? update({ id: rows[index - 1].id }, { keepPage: true }) : goPage(page - 1, 'last')) : undefined

  const onDone = async (kind) => {
    const after = rows[index + 1]?.id ?? rows[index - 1]?.id
    // อนุมัติ/ปฏิเสธสลิป = ทำคิวต่อ ไปรายการถัดไปเลย; อย่างอื่นอยู่ที่รายการเดิมถ้ายังอยู่ในแท็บนี้
    afterLoad.current = kind === 'approve' || kind === 'reject' ? { prefer: after ?? selectedId, fallback: after } : { prefer: selectedId, fallback: after }
    setReload((n) => n + 1)
  }

  const tabCount = (key) => counts && (key === 'ALL' ? counts.all : key === 'NEEDS_ACTION' ? counts.needsAction : counts.byStatus[key])
  const setTab = (t) => update({ tab: t === 'NEEDS_ACTION' ? '' : t, sort: '', id: '' })
  const filtered = q || type || slip || pickup
  const toggleSort = () => update({ sort: sort === 'startDate' ? '-startDate' : 'startDate' }, { keepPage: false })
  const from = list ? list.page * list.size + 1 : 0
  const to = list ? list.page * list.size + rows.length : 0
  const queueLabel = tab === 'SLIP' ? 'คิวตรวจสลิป' : isTask ? 'คิวงาน' : 'รายการ'

  const tabBtn = (key, label) => {
    const active = key === 'NEEDS_ACTION' ? isTask : tab === key
    const n = tabCount(key)
    return (
      <button key={key} type="button" role="tab" aria-selected={active} onClick={() => setTab(key)}
        className={`-mb-px inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3 text-sm ${
          active ? 'border-brass font-semibold text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
        {label}
        {n != null && (key === 'NEEDS_ACTION'
          ? <span className={`rounded-full px-2 text-xs font-semibold ${n > 0 ? 'bg-brass text-ink' : 'bg-paper text-muted'}`}>{n}</span>
          : <span className="text-xs">{n}</span>)}
      </button>
    )
  }

  return (
    <div className="space-y-4">
      <h2 className="text-3xl">การจอง</h2>

      <div role="tablist" aria-label="สถานะการจอง" className="flex gap-1 overflow-x-auto border-b border-line">
        {tabBtn('NEEDS_ACTION', 'ต้องจัดการ')}
        {STATUS_TABS.map(([k, l]) => tabBtn(k, l))}
        {tabBtn('ALL', 'ทั้งหมด')}
      </div>

      {isTask && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="ประเภทงาน">
          {SUBTASKS.map(([k, l, c]) => (
            <button key={k} type="button" aria-pressed={tab === k} onClick={() => update({ tab: k === 'NEEDS_ACTION' ? '' : k, id: '' })}
              className={`min-h-9 rounded-full border px-3 text-sm ${tab === k ? 'border-ink bg-ink font-semibold text-white' : 'border-line bg-white hover:border-forest'}`}>
              {l} {counts ? counts[c] : ''}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <form role="search" aria-label="ค้นหาการจอง" className="flex min-w-60 flex-1 gap-2 sm:max-w-96"
          onSubmit={(e) => { e.preventDefault(); update({ q: search.trim(), id: '' }) }}>
          <label htmlFor="bq" className="sr-only">ค้นหาการจอง</label>
          <input id="bq" className="input min-h-9 rounded-full py-1.5" placeholder="เลขที่ ชื่อลูกค้า อีเมล ทะเบียน รุ่นรถ" value={search}
            onChange={(e) => { setSearch(e.target.value); if (!e.target.value && q) update({ q: '', id: '' }) }} />
          <button type="submit" className="btn-outline rounded-full px-4 py-1.5">ค้นหา</button>
        </form>
        {[['bp', pickup, 'pickup', PICKUPS, 'วันรับรถ'], ['bs', slip, 'slip', SLIPS, 'สถานะสลิป']].map(([id, value, key, opts, label]) => (
          <div key={id}>
            <label htmlFor={id} className="sr-only">{label}</label>
            <select id={id} value={value} onChange={(e) => update({ [key]: e.target.value, id: '' })}
              className={`min-h-9 rounded-full border px-3 text-sm ${value ? 'border-amber-400 bg-amber-50 font-semibold' : 'border-line bg-white'}`}>
              {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        ))}
        <div>
          <label htmlFor="bt" className="sr-only">ประเภทรถ</label>
          <select id="bt" value={type} onChange={(e) => update({ type: e.target.value, id: '' })}
            className={`min-h-9 rounded-full border px-3 text-sm ${type ? 'border-amber-400 bg-amber-50 font-semibold' : 'border-line bg-white'}`}>
            <option value="">ประเภทรถ: ทั้งหมด</option>
            {Object.entries(CAR_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {filtered && (
          <button type="button" className="text-sm font-semibold text-forest hover:underline"
            onClick={() => update({ q: '', type: '', slip: '', pickup: '', id: '' })}>ล้างตัวกรอง</button>
        )}
        {list && <span className="ml-auto text-sm text-muted" role="status">{list.totalElements} รายการ</span>}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          {status === 'loading' && !list && <Loading />}
          {status === 'error' && <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />}
          {list && status !== 'error' && (rows.length === 0 ? (
            <div className="panel p-8 text-center">
              <p className="font-display text-lg font-semibold">{isTask && !filtered ? 'ไม่มีงานค้าง 🎉' : 'ไม่มีการจองตามเงื่อนไขนี้'}</p>
              {filtered && <button type="button" className="btn-outline mt-3" onClick={() => update({ q: '', type: '', slip: '', pickup: '' })}>ล้างตัวกรอง</button>}
            </div>
          ) : (
            <div className={`overflow-hidden rounded-2xl border border-line bg-white ${status === 'loading' ? 'opacity-60' : ''}`} aria-busy={status === 'loading'}>
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[44rem] border-separate border-spacing-0 text-left text-sm">
                  <caption className="sr-only">รายการการจอง กดที่แถวเพื่อดูรายละเอียด</caption>
                  <thead>
                    <tr className="bg-paper text-xs text-muted">
                      <th scope="col" className="w-[10%] border-b border-line px-4 py-2.5 font-medium">เลขที่</th>
                      <th scope="col" className="w-[21%] border-b border-line px-2 py-2.5 font-medium">ลูกค้า</th>
                      <th scope="col" className="w-[25%] border-b border-line px-2 py-2.5 font-medium">รถ</th>
                      <th scope="col" className="w-[16%] border-b border-line px-2 py-2.5 font-medium"
                        aria-sort={sort === 'startDate' ? 'ascending' : sort === '-startDate' ? 'descending' : 'none'}>
                        <button type="button" onClick={toggleSort} className={`inline-flex items-center gap-1 hover:text-ink ${sort.includes('startDate') ? 'font-semibold text-ink' : ''}`}>
                          วันรับรถ <span aria-hidden="true">{sort === 'startDate' ? '↑' : sort === '-startDate' ? '↓' : '↕'}</span>
                        </button>
                      </th>
                      <th scope="col" className="w-[11%] border-b border-line px-2 py-2.5 text-right font-medium">ยอด</th>
                      <th scope="col" className="w-[17%] border-b border-line px-4 py-2.5 font-medium">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((b) => {
                      const sel = b.id === selectedId
                      const st = stageOf(b)
                      const rel = relativeDay(b.startDate)
                      // เน้น "วันนี้/เลยมา" เฉพาะการจองที่ยังไม่ได้รับรถ (รับไปแล้วไม่ใช่เรื่องเร่ง)
                      const live = b.status === 'PENDING' || b.status === 'CONFIRMED'
                      const cell = `border-b border-line/70 py-2.5 ${sel ? 'bg-mist' : 'group-hover:bg-paper'}`
                      return (
                        <tr key={b.id} className="group cursor-pointer" onClick={() => select(b.id)}>
                          <th scope="row" className={`${cell} px-4 font-semibold ${sel ? 'shadow-[inset_3px_0_0_#0f6b6b]' : ''}`}>
                            <button type="button" aria-pressed={sel} onClick={(e) => { e.stopPropagation(); select(b.id) }}
                              className="hover:underline" aria-label={`เปิดรายละเอียดการจอง #${b.id}`}>#{b.id}</button>
                          </th>
                          <td className={`${cell} px-2`}><span className="line-clamp-1">{b.userName}</span></td>
                          <td className={`${cell} px-2`}>
                            <span className="line-clamp-1">{b.carName}</span>
                            <span className="text-xs text-muted">{b.plateNumber}</span>
                          </td>
                          <td className={`${cell} px-2 whitespace-nowrap`}>
                            {live && rel.urgent ? <span className="font-semibold text-amber-800">{rel.text}</span> : dateRange(b)}
                            {live && rel.urgent && <span className="block text-xs text-muted">{dateRange(b)}</span>}
                          </td>
                          <td className={`${cell} px-2 text-right`}>{formatPrice(b.totalPrice)}</td>
                          <td className={`${cell} px-4`}>
                            <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <nav aria-label="เปลี่ยนหน้า" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-sm text-muted">
                <span>{from}–{to} จาก {list.totalElements}</span>
                {list.totalPages > 1 && (
                  <div className="flex gap-2">
                    <button type="button" className="btn-outline px-3 py-1.5" disabled={page <= 0} onClick={() => goPage(page - 1, 'first')}>ก่อนหน้า</button>
                    <button type="button" className="btn-outline px-3 py-1.5" disabled={page + 1 >= list.totalPages} onClick={() => goPage(page + 1, 'first')}>ถัดไป</button>
                  </div>
                )}
              </nav>
            </div>
          ))}
        </div>

        <aside ref={panelRef} aria-label="รายละเอียดการจอง"
          className="scroll-mt-4 rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          {selected ? (
            <BookingPanel booking={selected} onDone={onDone} shortcuts
              onNext={index >= 0 ? onNext : undefined} onPrev={index >= 0 ? onPrev : undefined}
              position={index >= 0 ? `${queueLabel} ${page * PAGE_SIZE + index + 1} / ${list.totalElements}` : 'รายการนี้ไม่อยู่ในแท็บที่เปิดอยู่'} />
          ) : (
            <p className="py-10 text-center text-sm text-muted">เลือกการจองจากตารางเพื่อดูรายละเอียด สลิป และปุ่มจัดการ</p>
          )}
        </aside>
      </div>
    </div>
  )
}
