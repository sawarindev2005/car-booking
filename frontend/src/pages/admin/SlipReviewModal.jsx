import { useState } from 'react'
import { adminApi } from '../../api/admin'
import Modal from '../../components/Modal'
import SlipViewer from '../../components/SlipViewer'
import { Alert } from '../../components/States'
import { formatPrice } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'

// admin ดูสลิป แล้วอนุมัติ (booking จะเป็น CONFIRMED อัตโนมัติ) หรือปฏิเสธ (ลูกค้าอัปโหลดใหม่ได้)
export default function SlipReviewModal({ paymentId, status, amount, subtitle, onClose, onDone }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const act = async (kind) => {
    setBusy(kind)
    setError('')
    try {
      await (kind === 'approve' ? adminApi.payments.approve(paymentId) : adminApi.payments.reject(paymentId))
      onDone()
      onClose()
    } catch (e) {
      setError(getErrorMessage(e))
      setBusy('')
    }
  }

  return (
    <Modal title="ตรวจสลิปโอนเงิน" onClose={onClose} wide>
      <p className="mb-3 text-sm text-muted">{subtitle} · ยอดที่ต้องชำระ <strong className="text-ink">{formatPrice(amount)}</strong></p>
      <SlipViewer paymentId={paymentId} />
      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
      {status === 'WAITING' ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={!!busy} onClick={() => act('approve')}>
            {busy === 'approve' ? 'กำลังอนุมัติ...' : 'อนุมัติและยืนยันการจอง'}
          </button>
          <button type="button" className="btn-danger" disabled={!!busy} onClick={() => act('reject')}>
            {busy === 'reject' ? 'กำลังปฏิเสธ...' : 'ปฏิเสธสลิป'}
          </button>
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">สลิปนี้ตรวจสอบแล้ว</p>
      )}
    </Modal>
  )
}
