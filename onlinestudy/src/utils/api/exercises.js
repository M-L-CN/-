import { get } from './http'

// 获取某学生的待完成习题（含习题集详情），可选 status 过滤
export async function listAssignedExercises(studentIdOrNo, status) {
  const params = {}
  if (typeof studentIdOrNo === 'number') params.student_id = studentIdOrNo
  else if (typeof studentIdOrNo === 'string') params.student_no = studentIdOrNo
  if (status) params.status = status
  const data = await get('student_exercises', params)
  return Array.isArray(data) ? data : []
}

// 获取单个习题集详情（供学生端按需拉取）
export async function getExercise(id) {
  return get(`exercises/${id}`)
}