import api from './client'

export const carsApi = {
  list: (params) => api.get('/cars', { params }).then((r) => r.data),
  get: (id) => api.get(`/cars/${id}`).then((r) => r.data),
  availability: (id) => api.get(`/cars/${id}/availability`).then((r) => r.data),
}
