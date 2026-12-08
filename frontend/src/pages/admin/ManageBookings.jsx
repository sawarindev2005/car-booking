import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { adminApi } from '../../api/admin'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import PlateBadge from '../../components/PlateBadge'
import StatusBadge from '../../components/StatusBadge'
import { Alert, EmptyState, ErrorState, Loading } from '../../components/States'
import { BOOKING_STATUS, PAYMENT_STATUS, formatDate, formatPrice } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'
import SlipReviewModal from './SlipReviewModal'

// ปุ่มเปลี่ยนสถานะที่ทำได้ในแต่ละสถานะ (ตรงกับ flow ใน backend: ห้ามข้ามขั้น)
const ACTIONS = {
  PENDING: [['CONFIRMED', 'ยืนยัน', 'btn-primary'], ['CANCELLED', 'ยกเลิก', 'btn-danger']],
  CONFIRMED: [['ACTIVE', 'ส่งมอบรถ', 'btn-primary'], ['CANCELLED', 'ยกเลิก', 'btn-danger']],
  ACTIVE: [['COMPLETED', 'รับคืนรถ', 'btn-primary']],
}

export default function ManageBookings() {
  usePageTitle('จัดการการจอง | ผู้ดูแลระบบ')
  const [params, setParams] = useSearchParams()
  const statusFilter = params.get('status') || ''
  const [page, setPage] = useState(0)

  const [data, setData] = useState(null)
  const [waiting, setWaiting] = useState([])
  const [state, setState] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [cancelTarget, setCancelTarget] = useState(null)
  const [slip, setSlip] = useState(null)   // { paymentId, status, amount, subtitle }

  useEffect(() => {
    let ignore = false
    setState('loading')
    Promise.all([
      adminApi.bookings.list({ ...(statusFilter && { status: statusFilter }), page, size: 10 }),
      adminApi.payments.list({ status: 'WAITING', size: 20 }),
    ])
      .then(([b, p]) => { if (!ignore) { setData(b); setWaiting(p.content); setState('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setState('error') } })
    return () => { ignore = true }
  }, [statusFilter, page, reload])

  const refresh = () => setReload((n) => n + 1)

  const change = async (b, next) => {
    setBusyId(b.id)
    setActionError('')
    try {
      await adminApi.bookings.setStatus(b.id, next)
      refresh()
    } catch (e) {
      setActionError(getErrorMessage(e))
      refresh()
    } finally {
      setBusyId(null)
      setCancelTarget(null)
    }
  }

  const setFilter = (v) => {
    setPage(0)
    setParams(v ? { status: v } : {})
  }

  return (
    <div className="space-y-8">
      {actionError && <Alert>{actionError}</Alert>}

      {waiting.length > 0 && (
        <section id="slips" aria-labelledby="waiting-title" className="rounded-sm border-2 border-brass-dark bg-brass/10 p-4">
          <h2 id="waiting-title" className="text-lg">สลิปรอตรวจสอบ ({waiting.length})</h2>
          <ul className="mt-3 divide-y divide-brass-dark/30">
            {waiting.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div className="text-sm">
                  <p className="font-medium">การจอง #{p.bookingId} · {p.carName}</p>
                  <p className="text-muted">{p.userName} · {formatPrice(p.amount)}</p>
                </div>
                <button type="button" className="btn-accent py-2"
                  onClick={() => setSlip({ paymentId: p.id, status: p.status, amount: p.amount, subtitle: `การจอง #${p.bookingId} · ${p.userName}` })}>
                  ตรวจสลิป
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="bookings-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 id="bookings-title" className="text-xl">การจองทั้งหมด</h2>
          <div>
            <label htmlFor="status" className="label">กรองตามสถานะ</label>
            <select id="status" className="input" value={statusFilter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">ทุกสถานะ</option>
              {Object.entries(BOOKING_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
        </div>

        {state === 'loading' && <Loading />}
        {state === 'error' && <ErrorState message={error} onRetry={refresh} />}
        {state === 'done' && data.content.length === 0 && (
          <EmptyState title="ไม่มีการจองตามเงื่อนไขนี้" hint={statusFilter ? 'ลองดูสถานะอื่น' : 'เมื่อมีลูกค้าจองรถ รายการจะแสดงที่นี่'}>
            {statusFilter && <button type="button" className="btn-primary" onClick={() => setFilter('')}>ดูทุกสถานะ</button>}
          </EmptyState>
        )}
        {state === 'done' && data.content.length > 0 && (
          <>
            <div className="panel relative overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm">
                <caption className="sr-only">รายการการจอง</caption>
                <thead className="border-b border-line bg-paper text-muted">
                  <tr>
                    <th scope="col" className="p-3 font-medium">เลขที่</th>
                    <th scope="col" className="p-3 font-medium">ผู้จอง</th>
                    <th scope="col" className="p-3 font-medium">รถ</th>
                    <th scope="col" className="p-3 font-medium">วันที่</th>
                    <th scope="col" className="p-3 text-right font-medium">ราคารวม</th>
                    <th scope="col" className="p-3 font-medium">สถานะ</th>
                    <th scope="col" className="p-3 font-medium">การชำระเงิน</th>
                    <th scope="col" className="p-3 font-medium"><span className="sr-only">จัดการ</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.content.map((b) => (
                    <tr key={b.id} className="align-top">
                      <td className="p-3 font-medium">#{b.id}</td>
                      <td className="p-3"><p>{b.userName}</p><p className="text-xs text-muted">{b.userEmail}</p></td>
                      <td className="p-3"><p>{b.carName}</p><div className="mt-1"><PlateBadge plate={b.plateNumber} /></div></td>
                      <td className="p-3 whitespace-nowrap">{formatDate(b.startDate)}<br />ถึง {formatDate(b.endDate)}<span className="text-xs text-muted"> ({b.days} วัน)</span></td>
                      <td className="p-3 text-right font-medium">{formatPrice(b.totalPrice)}</td>
                      <td className="p-3"><StatusBadge status={b.status} /></td>
                      <td className="p-3">
                        {b.paymentStatus ? (
                          <div className="flex flex-col items-start gap-1.5">
                            <Badge map={PAYMENT_STATUS} value={b.paymentStatus} />
                            <button type="button" className="text-xs font-medium text-forest hover:underline"
                              onClick={() => setSlip({ paymentId: b.paymentId, status: b.paymentStatus, amount: b.totalPrice, subtitle: `การจอง #${b.id} · ${b.userName}` })}>
                              ดูสลิป
                            </button>
                          </div>
                        ) : <span className="text-muted">ยังไม่ส่งสลิป</span>}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap justify-end gap-2">
                          {(ACTIONS[b.status] || []).map(([next, label, cls]) => (
                            <button key={next} type="button" className={`${cls} px-3 py-1.5`} disabled={busyId === b.id}
                              onClick={() => (next === 'CANCELLED' ? setCancelTarget(b) : change(b, next))}>
                              {label}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} totalPages={data.totalPages} onPage={setPage} />
          </>
        )}
      </section>

      {cancelTarget && (
        <Modal title="ยกเลิกการจองนี้?" onClose={() => setCancelTarget(null)}>
          <p>การจอง #{cancelTarget.id} ของ {cancelTarget.userName} ({cancelTarget.carName}) จะถูกยกเลิกและส่งอีเมลแจ้งลูกค้า</p>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn-primary bg-rose-700 hover:bg-rose-800" disabled={busyId === cancelTarget.id}
              onClick={() => change(cancelTarget, 'CANCELLED')}>ยกเลิกการจอง</button>
            <button type="button" className="btn-outline" onClick={() => setCancelTarget(null)}>ไม่ยกเลิก</button>
          </div>
        </Modal>
      )}

      {slip && <SlipReviewModal {...slip} onClose={() => setSlip(null)} onDone={refresh} />}
    </div>
  )
}
