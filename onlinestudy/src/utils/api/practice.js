import { get, post } from './http'

export function createPractice({ studentId, min, max, count, op }) {
  return post('/practice/create', { student_id: studentId, min, max, count, op })
}

export function getPractice(id) { return get(`/practice/${id}`) }

export function submitPractice({ id, answers }) {
  return post(`/practice/${id}/submit`, { answers })
}

export function listPractices({ studentId }) { return get('/practice', { student_id: studentId }) }