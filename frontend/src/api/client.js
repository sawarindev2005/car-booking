import axios from 'axios'

export const TOKEN_KEY = 'carbooking_token'

// baseURL = /api (dev: vite proxy, production: nginx proxy) หรือกำหนดเองด้วย VITE_API_URL
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' })

// แนบ JWT ทุก request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// ถ้า token หมดอายุ/ไม่ถูกต้อง (401) → ล้าง token แล้วพาไปหน้า login
// (ยกเว้นหน้า login/register เอง ที่ 401 หมายถึงรหัสผ่านผิด)
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || ''
    if (err.response?.status === 401 && !url.startsWith('/auth/')) {
      localStorage.removeItem(TOKEN_KEY)
      if (!window.location.pathname.startsWith('/login')) {
        const back = encodeURIComponent(window.location.pathname + window.location.search)
        window.location.assign(`/login?redirect=${back}&expired=1`)
      }
    }
    return Promise.reject(err)
  },
)

export default api
