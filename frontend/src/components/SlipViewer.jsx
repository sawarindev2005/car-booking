import { useEffect, useState } from 'react'
import { paymentsApi } from '../api/admin'
import { Loading } from './States'
import { getErrorMessage } from '../utils/errors'

// สลิปเป็นไฟล์ส่วนตัว (ต้องแนบ token) จึงโหลดเป็น blob แล้วสร้าง URL ชั่วคราวให้ <img>
export default function SlipViewer({ paymentId }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let objectUrl = ''
    let ignore = false
    paymentsApi.slipBlob(paymentId)
      .then((blob) => { if (!ignore) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl) } })
      .catch(async (e) => { if (!ignore) setError(getErrorMessage(e, 'โหลดสลิปไม่สำเร็จ')) })
    return () => { ignore = true; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [paymentId])

  if (error) return <p role="alert" className="text-sm text-rose-800">{error}</p>
  if (!url) return <Loading label="กำลังโหลดสลิป..." />
  return <img src={url} alt="สลิปโอนเงิน" className="mx-auto max-h-[70vh] w-auto rounded-sm border border-line" />
}
