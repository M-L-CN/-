import { get } from './http'

export function getQBankSample({ min = 0, max = 100, count = 30, op = 'mixed' }) {
  return get('/qbank/sample', { min, max, count, op })
}