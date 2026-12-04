// ดึงข้อความ error ที่อ่านรู้เรื่องจาก response ของ backend ({ message, fieldErrors })
export function getErrorMessage(err, fallback = 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง') {
  if (!err.response) return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
  return err.response.data?.message || fallback
}
