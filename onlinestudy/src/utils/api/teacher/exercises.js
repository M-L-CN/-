import { get, post, put, del } from '../http'

// List exercises, optionally by teacher employee number
export async function listExercises(teacherEmployeeNo, status) {
  const params = {}
  if (teacherEmployeeNo) params.teacher = teacherEmployeeNo
  if (status) params.status = status
  const data = await get('exercises', Object.keys(params).length ? params : undefined)
  return Array.isArray(data) ? data : []
}

// Get a single exercise by id
export async function getExercise(id) {
  return get(`exercises/${id}`)
}

// Create a new exercise set
export async function createExercise({ name, range, equations, teacherEmployeeNo, quantity }) {
  if (!name || !range || !Array.isArray(equations) || !teacherEmployeeNo) {
    throw new Error('缺少必要字段')
  }
  const payload = {
    name,
    quantity: quantity || equations.length,
    range_min: Number(range.min),
    range_max: Number(range.max),
    equations,
    teacher_employee_no: teacherEmployeeNo
  }
  return post('exercises', payload)
}

// Publish an existing exercise set
export async function publishExercise(id, { classes, deadline }) {
  if (!id || !Array.isArray(classes) || !classes.length || !deadline) {
    throw new Error('缺少必要字段')
  }
  return put(`exercises/${id}/publish`, { classes, deadline })
}

// Update an existing exercise set (pending only)
export async function updateExercise(id, { name, range, equations, quantity }) {
  if (!id || !name || !range || !Array.isArray(equations) || !equations.length) {
    throw new Error('缺少必要字段')
  }
  const payload = {
    name,
    quantity: quantity || equations.length,
    range_min: Number(range.min),
    range_max: Number(range.max),
    equations
  }
  return put(`exercises/${id}`, payload)
}

// Delete an existing exercise set (pending only)
export async function deleteExercise(id) {
  if (!id) throw new Error('缺少必要字段')
  return del(`exercises/${id}`)
}