import { useState } from 'react'
import { usersApi } from '../api/auth'
import { useAuth } from '../context/AuthContext'
import { Alert } from '../components/States'
import { formatDate } from '../utils/format'
import { getErrorMessage } from '../utils/errors'
import { usePageTitle } from '../utils/usePageTitle'

export default function Profile() {
  usePageTitle('โปรไฟล์')
  const { user, setUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [phone, setPhone] = useState(user.phone || '')
  const [msg, setMsg] = useState(null)   // { kind, text }
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setMsg({ kind: 'error', text: 'กรุณากรอกชื่อ' })
    if (phone && !/^[0-9+\-\s]{8,20}$/.test(phone)) return setMsg({ kind: 'error', text: 'เบอร์โทรไม่ถูกต้อง' })
    setSaving(true)
    setMsg(null)
    try {
      setUser(await usersApi.updateMe({ name: name.trim(), phone: phone || null }))
      setMsg({ kind: 'success', text: 'บันทึกข้อมูลแล้ว' })
    } catch (err) {
      setMsg({ kind: 'error', text: getErrorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl">โปรไฟล์ของฉัน</h1>
      <form onSubmit={submit} noValidate className="panel mt-6 space-y-4 p-5">
        <div>
          <label htmlFor="email" className="label">อีเมล</label>
          <input id="email" className="input bg-paper" value={user.email} disabled />
          <p className="mt-1 text-xs text-muted">เปลี่ยนอีเมลไม่ได้</p>
        </div>
        <div>
          <label htmlFor="name" className="label">ชื่อ-นามสกุล</label>
          <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="phone" className="label">เบอร์โทร</label>
          <input id="phone" type="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <button type="submit" className="btn-primary w-full py-3" disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}</button>
      </form>
      <p className="mt-3 text-sm text-muted">สมัครเมื่อ {formatDate(user.createdAt?.slice(0, 10))}</p>
    </div>
  )
}
