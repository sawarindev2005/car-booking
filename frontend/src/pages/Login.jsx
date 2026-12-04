import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Alert } from '../components/States'
import { getErrorMessage } from '../utils/errors'
import { usePageTitle } from '../utils/usePageTitle'

// กันการ redirect ไปเว็บอื่น: อนุญาตเฉพาะ path ภายในเว็บ
export const safeRedirect = (p) => (p && p.startsWith('/') && !p.startsWith('//') ? p : '/')

export default function Login() {
  usePageTitle('เข้าสู่ระบบ')
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = safeRedirect(params.get('redirect'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={redirect} replace />

  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password) return setError('กรุณากรอกอีเมลและรหัสผ่าน')
    setSubmitting(true)
    setError('')
    try {
      await login(email.trim(), password)
      navigate(redirect, { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl">เข้าสู่ระบบ</h1>
      <form onSubmit={submit} noValidate className="panel mt-6 space-y-4 p-5">
        {params.get('expired') && <Alert kind="info">เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง</Alert>}
        {redirect !== '/' && !params.get('expired') && <Alert kind="info">กรุณาเข้าสู่ระบบเพื่อดำเนินการต่อ</Alert>}
        <div>
          <label htmlFor="email" className="label">อีเมล</label>
          <input id="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="label">รหัสผ่าน</label>
          <input id="password" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <Alert>{error}</Alert>}
        <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
          {submitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
        </button>
      </form>
      <p className="mt-4 text-sm text-muted">
        ยังไม่มีบัญชี? <Link to={`/register${params.get('redirect') ? `?redirect=${encodeURIComponent(redirect)}` : ''}`} className="font-medium text-forest hover:underline">สมัครสมาชิก</Link>
      </p>
    </div>
  )
}
