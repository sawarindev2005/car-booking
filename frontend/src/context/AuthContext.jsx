import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi, usersApi } from '../api/auth'
import { TOKEN_KEY } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // ถ้ามี token ค้างอยู่ ต้องรอตรวจสอบกับ backend ก่อนว่ายังใช้ได้ (กันหน้า flash)
  const [loading, setLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY))

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    usersApi
      .me()
      .then(setUser)
      .catch((err) => {
        // ลบ token เฉพาะเมื่อ backend ยืนยันว่าใช้ไม่ได้ (401) — ถ้าแค่เซิร์ฟเวอร์ล่ม/เน็ตหลุดชั่วคราวให้เก็บไว้
        if (err.response?.status === 401) localStorage.removeItem(TOKEN_KEY)
      })
      .finally(() => setLoading(false))
  }, [])

  const saveSession = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token)
    setUser(data.user)
    return data.user
  }, [])

  const login = useCallback(async (email, password) => saveSession(await authApi.login(email, password)), [saveSession])
  const register = useCallback(async (payload) => saveSession(await authApi.register(payload)), [saveSession])
  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, isAdmin: user?.role === 'ADMIN', login, register, logout, setUser }),
    [user, loading, login, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
