import { get } from './http'

// 获取全部班级列表：返回数组 { id, class_id, class_name, grade_year }
export async function listClasses() {
  return await get('/classes')
}