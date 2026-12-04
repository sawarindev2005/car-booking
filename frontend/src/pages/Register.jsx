import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Alert } from '../components/States'
import { getErrorMessage } from '../utils/errors'
import { usePageTitle } from '../utils/usePageTitle'
import { safeRedirect } from './Login'

export default function Register() {
  usePageTitle('สมัครสมาชิก')
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = safeRedirect(params.get('redirect'))
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={redirect} replace />
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const validate = () => {
    if (!form.name.trim()) return 'กรุณากรอกชื่อ'
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return 'รูปแบบอีเมลไม่ถูกต้อง'
    if (form.phone && !/^[0-9+\-\s]{8,20}$/.test(form.phone)) return 'เบอร์โทรไม่ถูกต้อง'
    if (form.password.length < 8) return 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'
    if (form.password !== form.confirm) return 'ยืนยันรหัสผ่านไม่ตรงกัน'
    return ''
  }

  const submit = async (e) => {
    e.preventDefault()
    const v = validate()
    if (v) return setError(v)
    setSubmitting(true)
    setError('')
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), phone: form.phone || null, password: form.password })
      navigate(redirect, { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl">สมัครสมาชิก</h1>
      <form onSubmit={submit} noValidate className="panel mt-6 space-y-4 p-5">
        <div>
          <label htmlFor="name" className="label">ชื่อ-นามสกุล</label>
          <input id="name" autoComplete="name" className="input" value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label htmlFor="email" className="label">อีเมล</label>
          <input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label htmlFor="phone" className="label">เบอร์โทร (ไม่บังคับ)</label>
          <input id="phone" type="tel" autoComplete="tel" className="input" value={form.phone} onChange={set('phone')} />
        </div>
        <div>
          <label htmlFor="password" className="label">รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)</label>
          <input id="password" type="password" autoComplete="new-password" className="input" value={form.password} onChange={set('password')} />
        </div>
        <div>
          <label htmlFor="confirm" className="label">ยืนยันรหัสผ่าน</label>
          <input id="confirm" type="password" autoComplete="new-password" className="input" value={form.confirm} onChange={set('confirm')} />
        </div>
        {error && <Alert>{error}</Alert>}
        <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
          {submitting ? 'กำลังสมัคร...' : 'สมัครสมาชิก'}
        </button>
      </form>
      <p className="mt-4 text-sm text-muted">
        มีบัญชีอยู่แล้ว? <Link to="/login" className="font-medium text-forest hover:underline">เข้าสู่ระบบ</Link>
      </p>
    </div>
  )
}
