// Simple HTTP client wrapping fetch with base URL and JSON handling
const API_BASE = process.env.VUE_APP_API_BASE || 'http://localhost:3001'

function buildQuery(params) {
  if (!params) return ''
  const usp = new URLSearchParams()
  Object.keys(params).forEach(k => {
    const v = params[k]
    if (v !== undefined && v !== null) usp.append(k, String(v))
  })
  const qs = usp.toString()
  return qs ? `?${qs}` : ''
}

async function handleResponse(resp) {
  const ct = resp.headers.get('content-type') || ''
  let data = null
  if (ct.includes('application/json')) {
    data = await resp.json()
  } else {
    const txt = await resp.text()
    try { data = JSON.parse(txt) } catch (_) { data = txt }
  }
  if (!resp.ok) {
    const msg = data && data.error ? data.error : (typeof data === 'string' ? data : '请求失败')
    throw new Error(msg)
  }
  return data
}

export async function get(path, params) {
  const url = `${API_BASE}/${path.replace(/^\//,'')}${buildQuery(params)}`
  const resp = await fetch(url, { method: 'GET' })
  return handleResponse(resp)
}

export async function post(path, body) {
  const url = `${API_BASE}/${path.replace(/^\//,'')}`
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  })
  return handleResponse(resp)
}

export async function put(path, body) {
  const url = `${API_BASE}/${path.replace(/^\//,'')}`
  const resp = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  })
  return handleResponse(resp)
}

export async function del(path) {
  const url = `${API_BASE}/${path.replace(/^\//,'')}`
  const resp = await fetch(url, { method: 'DELETE' })
  return handleResponse(resp)
}

export const apiBase = API_BASE