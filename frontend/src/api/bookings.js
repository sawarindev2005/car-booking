import api from './client'

export const bookingsApi = {
  create: (payload) => api.post('/bookings', payload).then((r) => r.data),
  my: () => api.get('/bookings/my').then((r) => r.data),
  cancel: (id) => api.patch(`/bookings/${id}/cancel`).then((r) => r.data),
}
