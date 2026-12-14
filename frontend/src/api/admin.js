import api from './client'

// ---------- ฝั่ง admin ----------
export const adminApi = {
  fleet: (params) => api.get('/admin/fleet', { params }).then((r) => r.data),
  fleetSummary: (params) => api.get('/admin/fleet/summary', { params }).then((r) => r.data),
  dashboard: () => api.get('/admin/dashboard').then((r) => r.data),

  cars: {
    list: (params) => api.get('/admin/cars', { params }).then((r) => r.data),
    create: (body) => api.post('/admin/cars', body).then((r) => r.data),
    update: (id, body) => api.put(`/admin/cars/${id}`, body).then((r) => r.data),
    remove: (id) => api.delete(`/admin/cars/${id}`),
    // อัปโหลดหลายรูปพร้อมกัน: ส่งเป็น multipart field "files" ซ้ำหลายครั้ง
    addImages: (id, files) => {
      const fd = new FormData()
      files.forEach((f) => fd.append('files', f))
      return api.post(`/admin/cars/${id}/images`, fd).then((r) => r.data)
    },
    setPrimary: (id, imageId) => api.put(`/admin/cars/${id}/images/${imageId}/primary`).then((r) => r.data),
    removeImage: (id, imageId) => api.delete(`/admin/cars/${id}/images/${imageId}`).then((r) => r.data),
  },

  bookings: {
    list: (params) => api.get('/admin/bookings', { params }).then((r) => r.data),
    counts: (params) => api.get('/admin/bookings/counts', { params }).then((r) => r.data),
    get: (id) => api.get(`/admin/bookings/${id}`).then((r) => r.data),
    setStatus: (id, status) => api.patch(`/admin/bookings/${id}/status`, { status }).then((r) => r.data),
  },

  payments: {
    list: (params) => api.get('/admin/payments', { params }).then((r) => r.data),
    approve: (id) => api.patch(`/admin/payments/${id}/approve`).then((r) => r.data),
    reject: (id) => api.patch(`/admin/payments/${id}/reject`).then((r) => r.data),
  },

  users: (params) => api.get('/admin/users', { params }).then((r) => r.data),
  revenue: (year) => api.get('/admin/reports/revenue', { params: { year } }).then((r) => r.data),
  popularCars: (limit = 5) => api.get('/admin/reports/popular-cars', { params: { limit } }).then((r) => r.data),
}

// ---------- สลิป (ต้องแนบ token จึงโหลดเป็น blob แล้วสร้าง URL ชั่วคราว) ----------
export const paymentsApi = {
  uploadSlip: (bookingId, file) => {
    const fd = new FormData()
    fd.append('slip', file)
    return api.post(`/bookings/${bookingId}/payment`, fd).then((r) => r.data)
  },
  slipBlob: (paymentId) => api.get(`/payments/${paymentId}/slip`, { responseType: 'blob' }).then((r) => r.data),
}

export const reviewsApi = {
  forCar: (carId) => api.get(`/cars/${carId}/reviews`).then((r) => r.data),
  create: (bookingId, body) => api.post(`/bookings/${bookingId}/review`, body).then((r) => r.data),
}
