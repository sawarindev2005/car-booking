import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { paymentsApi, reviewsApi } from '../api/admin'
import { bookingsApi } from '../api/bookings'
import Badge from '../components/Badge'
import CarImage from '../components/CarImage'
import Modal from '../components/Modal'
import PlateBadge from '../components/PlateBadge'
import SlipViewer from '../components/SlipViewer'
import { StarInput } from '../components/StarRating'
import StatusBadge from '../components/StatusBadge'
import { Alert, EmptyState, ErrorState, Loading } from '../components/States'
import { PAYMENT_STATUS, formatDate, formatPrice, validateImageFile } from '../utils/format'
import { getErrorMessage } from '../utils/errors'
import { usePageTitle } from '../utils/usePageTitle'

// ---------- ส่วนชำระเงิน (เฉพาะการจองที่ยังรอยืนยัน) ----------
function PaymentSection({ booking, onChanged }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [viewing, setViewing] = useState(false)
  const st = booking.paymentStatus

  const onPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const bad = validateImageFile(file)
    if (bad) return setError(bad)
    setBusy(true)
    setError('')
    try {
      await paymentsApi.uploadSlip(booking.id, file)
      onChanged()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-2 rounded-sm bg-paper p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">การชำระเงิน</span>
        {st ? <Badge map={PAYMENT_STATUS} value={st} /> : <span className="text-muted">ยังไม่ได้ส่งสลิป</span>}
        {booking.paymentId && (
          <button type="button" className="text-xs font-medium text-forest hover:underline" onClick={() => setViewing(true)}>ดูสลิปที่ส่ง</button>
        )}
      </div>

      {(!st || st === 'REJECTED') && (
        <>
          {st === 'REJECTED' && <p className="mt-2 text-rose-800">สลิปไม่ผ่านการตรวจสอบ กรุณาตรวจยอดโอนแล้วส่งสลิปใหม่</p>}
          {!st && <p className="mt-1 text-muted">โอนตามยอด {formatPrice(booking.totalPrice)} เข้าบัญชีที่ร้านแจ้ง แล้วแนบสลิปเพื่อให้ผู้ดูแลระบบยืนยันการจอง</p>}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onPick} />
          <button type="button" className="btn-accent mt-2 py-2" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'กำลังอัปโหลด...' : st === 'REJECTED' ? 'ส่งสลิปใหม่' : 'แนบสลิปโอนเงิน'}
          </button>
          <p className="mt-1 text-xs text-muted">ไฟล์ jpg, png หรือ webp ไม่เกิน 5MB</p>
        </>
      )}
      {st === 'WAITING' && <p className="mt-1 text-muted">ส่งสลิปแล้ว รอผู้ดูแลระบบตรวจสอบ</p>}
      {error && <div className="mt-2"><Alert>{error}</Alert></div>}

      {viewing && <Modal title="สลิปที่ส่ง" onClose={() => setViewing(false)} wide><SlipViewer paymentId={booking.paymentId} /></Modal>}
    </div>
  )
}

// ---------- ส่วนรีวิว (เฉพาะการจองที่คืนรถแล้ว) ----------
function ReviewSection({ booking, onChanged }) {
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (booking.reviewed) return <p className="mt-2 text-sm text-muted">คุณรีวิวรถคันนี้แล้ว ขอบคุณที่ใช้บริการ</p>
  if (!open) {
    return <div className="mt-2"><button type="button" className="btn-outline py-1.5" onClick={() => setOpen(true)}>รีวิวรถคันนี้</button></div>
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!rating) return setError('กรุณาเลือกคะแนน 1-5 ดาว')
    setBusy(true)
    setError('')
    try {
      await reviewsApi.create(booking.id, { rating, comment: comment.trim() || null })
      onChanged()
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-2 space-y-3 rounded-sm bg-paper p-3">
      <div>
        <p className="label">ให้คะแนนรถคันนี้</p>
        <StarInput value={rating} onChange={setRating} />
      </div>
      <div>
        <label htmlFor={`c-${booking.id}`} className="label">ความเห็น (ไม่บังคับ)</label>
        <textarea id={`c-${booking.id}`} rows="3" maxLength={1000} className="input" value={comment} onChange={(e) => setComment(e.target.value)} />
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary py-2" disabled={busy}>{busy ? 'กำลังส่ง...' : 'ส่งรีวิว'}</button>
        <button type="button" className="btn-outline py-2" onClick={() => setOpen(false)}>ยกเลิก</button>
      </div>
    </form>
  )
}

export default function MyBookings() {
  usePageTitle('การจองของฉัน')
  const location = useLocation()
  const justBooked = location.state?.justBooked

  const [items, setItems] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [confirmId, setConfirmId] = useState(null)   // booking ที่กำลังถามยืนยันการยกเลิก
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let ignore = false
    bookingsApi.my()
      .then((d) => { if (!ignore) { setItems(d); setStatus('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [reload])

  const refresh = () => setReload((n) => n + 1)   // โหลดซ้ำเงียบ ๆ (ไม่กระพริบเป็น loading)

  const cancel = async (id) => {
    setBusyId(id)
    setActionError('')
    try {
      const updated = await bookingsApi.cancel(id)
      setItems((list) => list.map((b) => (b.id === id ? { ...b, ...updated } : b)))
      setConfirmId(null)
    } catch (e) {
      setActionError(getErrorMessage(e))
      refresh()   // สถานะอาจเปลี่ยนไปแล้ว โหลดใหม่ให้ตรง
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <h1 className="text-3xl">การจองของฉัน</h1>
      <div className="mt-4 space-y-3">
        {justBooked && <Alert kind="success">จองสำเร็จ (เลขที่ #{justBooked}) สถานะ "รอยืนยัน" แนบสลิปโอนเงินด้านล่างเพื่อให้ผู้ดูแลระบบยืนยัน เราส่งอีเมลสรุปการจองให้แล้ว</Alert>}
        {actionError && <Alert>{actionError}</Alert>}
      </div>

      <div className="mt-6">
        {status === 'loading' && <Loading />}
        {status === 'error' && <ErrorState message={error} onRetry={() => { setStatus('loading'); refresh() }} />}
        {status === 'done' && items.length === 0 && (
          <EmptyState title="ยังไม่มีการจอง" hint="เลือกรถและวันที่ แล้วการจองของคุณจะแสดงที่นี่">
            <Link to="/cars" className="btn-primary">ดูรถทั้งหมด</Link>
          </EmptyState>
        )}
        {status === 'done' && items.length > 0 && (
          <ul className="space-y-4">
            {items.map((b) => {
              const cancellable = b.status === 'PENDING' || b.status === 'CONFIRMED'
              return (
                <li key={b.id} className={`panel flex flex-col gap-4 p-4 sm:flex-row ${b.id === justBooked ? 'border-forest' : ''}`}>
                  <CarImage url={b.carImageUrl} alt={b.carName} className="h-28 w-full shrink-0 rounded-sm sm:w-40" />
                  <div className="flex flex-1 flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-lg"><Link to={`/cars/${b.carId}`} className="hover:text-forest">{b.carName}</Link></h2>
                      <StatusBadge status={b.status} />
                    </div>
                    <PlateBadge plate={b.plateNumber} />
                    <p className="text-sm text-muted">
                      {formatDate(b.startDate)} ถึง {formatDate(b.endDate)} ({b.days} วัน)
                    </p>
                    <p className="font-display text-lg font-semibold">{formatPrice(b.totalPrice)}</p>
                    <p className="text-xs text-muted">เลขที่การจอง #{b.id}</p>

                    {b.status === 'PENDING' && <PaymentSection booking={b} onChanged={refresh} />}
                    {b.status === 'COMPLETED' && <ReviewSection booking={b} onChanged={refresh} />}

                    {cancellable && (
                      <div className="mt-1">
                        {confirmId === b.id ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm">ยกเลิกการจองนี้ใช่ไหม?</span>
                            <button type="button" className="btn-danger py-1.5" onClick={() => cancel(b.id)} disabled={busyId === b.id}>
                              {busyId === b.id ? 'กำลังยกเลิก...' : 'ยกเลิกการจอง'}
                            </button>
                            <button type="button" className="btn-outline py-1.5" onClick={() => setConfirmId(null)}>ไม่ยกเลิก</button>
                          </div>
                        ) : (
                          <button type="button" className="btn-outline py-1.5" onClick={() => setConfirmId(b.id)}>ยกเลิกการจอง</button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
