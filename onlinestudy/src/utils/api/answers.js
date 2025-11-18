import { post } from './http'
import { get } from './http'

// 保存作答进度（未提交）
export async function saveAnswerProgress({ studentId, studentNo, exerciseSetId, answers, durationSeconds }) {
  const payload = {
    student_id: studentId,
    student_no: studentNo,
    exercise_set_id: exerciseSetId,
    answers,
    duration_seconds: durationSeconds
  }
  return post('/answers/progress', payload)
}

// 提交作业（已提交）
export async function submitAnswers({ studentId, studentNo, exerciseSetId, answers, durationSeconds }) {
  const payload = {
    student_id: studentId,
    student_no: studentNo,
    exercise_set_id: exerciseSetId,
    answers,
    duration_seconds: durationSeconds
  }
  return post('/answers/submit', payload)
}

// 获取已保存答案（未提交或已提交）
export async function getSavedAnswers({ studentId, studentNo, exerciseSetId }) {
  const params = {}
  if (studentId) params.student_id = studentId
  if (studentNo) params.student_no = studentNo
  params.exercise_set_id = exerciseSetId
  return get('/answers', params)
}

// 批改学生作答
export async function gradeAnswers({ exerciseSetId, studentId, studentNo }) {
  const payload = {
    exercise_set_id: exerciseSetId,
    student_id: studentId,
    student_no: studentNo
  }
  return post('/answers/grade', payload)
}

// 列出学生的作答成绩记录（可选按状态过滤）
export async function listStudentAnswers({ studentId, studentNo, status }) {
  if (studentId) return get(`/students/${studentId}/answers`, status ? { status } : undefined)
  return []
}