import { get } from './http'
import { post } from './http'

export function listNotifications({ userType, userId, read, start, end }) {
  const params = {}
  if (userType) params.user_type = userType
  if (userId) params.user_id = userId
  if (read !== undefined) params.read = read ? '1' : '0'
  if (start) params.start = start
  if (end) params.end = end
  return get('/notifications', params)
}

export function addNotification(payload) {
  return post('/notifications', payload)
}

export function markRead(id) {
  return post('/notifications/mark-read', { id })
}

export function markAllRead({ userType, userId }) {
  return post('/notifications/mark-all-read', { user_type: userType, user_id: userId })
}