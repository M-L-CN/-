import { get, post, put, del } from './http'

// 获取某教师的授课班级
export async function listTeacherClasses(employeeNo) {
  return await get(`/teachers/${employeeNo}/classes`)
}

// 习题库相关（教师侧）
// 列出习题集（可按教师和状态过滤）
export async function listExercises(teacherEmployeeNo, status) {
  const params = {}
  if (teacherEmployeeNo) params.teacher = teacherEmployeeNo
  if (status) params.status = status
  const data = await get('exercises', Object.keys(params).length ? params : undefined)
  return Array.isArray(data) ? data : []
}

// 获取单个习题详情
export async function getExercise(id) {
  return get(`exercises/${id}`)
}

// 创建习题集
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

// 下发习题集
export async function publishExercise(id, { classes, deadline }) {
  if (!id || !Array.isArray(classes) || !classes.length || !deadline) {
    throw new Error('缺少必要字段')
  }
  return put(`exercises/${id}/publish`, { classes, deadline })
}

// 更新习题集（仅 pending）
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

// 删除习题集（仅 pending）
export async function deleteExercise(id) {
  if (!id) throw new Error('缺少必要字段')
  return del(`exercises/${id}`)
}