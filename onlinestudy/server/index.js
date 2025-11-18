const express = require('express')
const cors = require('cors')
const { getPool, initSchema, DB_NAME } = require('./mysql')
const { ensureQBank, sampleFromBank, regenerateQBank } = require('./qbank')

const app = express()
app.use(cors())
app.use(express.json())

app.get('/health', async (req, res) => {
  try {
    const p = await getPool()
    await p.query('SELECT 1')
    res.json({ ok: true, database: DB_NAME })
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message })
  }
})

app.get('/notifications', async (req, res) => {
  try {
    const user_type = String(req.query.user_type || '')
    const user_id = Number(req.query.user_id || 0)
    const read = req.query.read
    const start = req.query.start ? new Date(req.query.start).getTime() : null
    const end = req.query.end ? new Date(req.query.end).getTime() : null
    if (!user_type || !user_id) return res.status(400).json({ error: 'missing user' })
    const p = await getPool()
    let sql = 'SELECT * FROM `notifications` WHERE `user_type` = ? AND `user_id` = ?'
    const params = [user_type, user_id]
    if (read === '0' || read === '1') { sql += ' AND `read` = ?'; params.push(Number(read)) }
    if (start) { sql += ' AND created_at >= FROM_UNIXTIME(?)'; params.push(Math.floor(start / 1000)) }
    if (end) { sql += ' AND created_at <= FROM_UNIXTIME(?)'; params.push(Math.floor(end / 1000)) }
    sql += ' ORDER BY created_at DESC'
    const [rows] = await p.query(sql, params)
    res.json(rows || [])
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/notifications', async (req, res) => {
  try {
    const b = req.body || {}
    const user_type = String(b.user_type || '')
    const user_id = Number(b.user_id || 0)
    const type = String(b.type || '')
    const title = String(b.title || '')
    const message = String(b.message || '')
    const payload = b.payload || null
    const exercise_set_id = b.exercise_set_id != null ? Number(b.exercise_set_id) : null
    const class_id = b.class_id != null ? String(b.class_id) : null
    const dedupe_key = b.dedupe_key || [type, exercise_set_id || '', class_id || '', user_type, user_id].join(':')
    if (!user_type || !user_id || !type || !title) return res.status(400).json({ error: 'missing fields' })
    const p = await getPool()
    await p.query(
      'INSERT INTO `notifications` (`user_type`, `user_id`, `type`, `title`, `message`, `payload`, `exercise_set_id`, `class_id`, `dedupe_key`, `read`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0) ON DUPLICATE KEY UPDATE `title`=VALUES(`title`), `message`=VALUES(`message`), `payload`=VALUES(`payload`), `created_at`=CURRENT_TIMESTAMP',
      [user_type, user_id, type, title, message, payload ? JSON.stringify(payload) : null, exercise_set_id, class_id, dedupe_key]
    )
    res.json({ ok: true })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/notifications/mark-read', async (req, res) => {
  try {
    const id = Number(req.body && req.body.id)
    if (!id) return res.status(400).json({ error: 'missing id' })
    const p = await getPool()
    await p.query('UPDATE `notifications` SET `read` = 1 WHERE `id` = ?', [id])
    res.json({ ok: true })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

app.post('/notifications/mark-all-read', async (req, res) => {
  try {
    const user_type = String(req.body && req.body.user_type || '')
    const user_id = Number(req.body && req.body.user_id || 0)
    if (!user_type || !user_id) return res.status(400).json({ error: 'missing user' })
    const p = await getPool()
    await p.query('UPDATE `notifications` SET `read` = 1 WHERE `user_type` = ? AND `user_id` = ?', [user_type, user_id])
    res.json({ ok: true })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

// 认证接口：学生登录
app.post('/auth/student', async (req, res) => {
  const { student_no, password } = req.body
  if (!student_no || !password) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    const [rows] = await p.query('SELECT * FROM students WHERE student_no = ? LIMIT 1', [student_no])
    if (!rows.length) return res.status(401).json({ error: '学号不存在' })
    const stu = rows[0]
    if (stu.password !== password) return res.status(401).json({ error: '密码错误' })
    res.json({ id: stu.id, student_no: stu.student_no, name: stu.name, gender: stu.gender, class_id: stu.class_id, class_name: stu.class_name, password: stu.password })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 认证接口：教师登录（简单示例）
app.post('/auth/teacher', async (req, res) => {
  const { employee_no, password } = req.body
  if (!employee_no || !password) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    const [rows] = await p.query('SELECT * FROM teachers WHERE employee_no = ? LIMIT 1', [employee_no])
    if (!rows.length) return res.status(401).json({ error: '工号不存在' })
    const t = rows[0]
    if (t.password !== password) return res.status(401).json({ error: '密码错误' })
    res.json({ id: t.id, employee_no: t.employee_no, name: t.name, gender: t.gender, teaching_classes: t.teaching_classes, password: t.password })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 认证接口：管理员登录（admin/admin 或 ENV 配置）
app.post('/auth/admin', async (req, res) => {
  const { username, password } = req.body
  if (!username || !password) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const ADMIN_USER = process.env.ADMIN_USER || 'admin'
    const ADMIN_PASS = process.env.ADMIN_PASS || 'admin'
    if (username === ADMIN_USER && password === ADMIN_PASS) {
      return res.json({ username: ADMIN_USER, role: 'admin' })
    }
    return res.status(401).json({ error: '用户名或密码错误' })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 学生接口
app.post('/students', async (req, res) => {
  const { student_no, name, gender, class_id, class_name, password } = req.body
  if (!student_no || !name || !gender || (!class_id && !class_name)) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    // 班级存在性校验：优先按 class_id，其次按 class_name
    let targetClass = null
    if (class_id) {
      const [clsRows] = await p.query('SELECT * FROM classes WHERE class_id = ? LIMIT 1', [class_id])
      if (clsRows && clsRows.length) targetClass = clsRows[0]
    } else if (class_name) {
      const [clsRows] = await p.query('SELECT * FROM classes WHERE class_name = ? LIMIT 1', [class_name])
      if (clsRows && clsRows.length) targetClass = clsRows[0]
    }
    if (!targetClass) {
      return res.status(400).json({ error: `班级未创建，请先在班级管理中创建：${class_name || class_id}` })
    }
    // 获取学生默认密码设置
    const [settingRows] = await p.query('SELECT v FROM settings WHERE k = ? LIMIT 1', ['student_default_password'])
    const studentDefaultPass = (settingRows && settingRows[0] && settingRows[0].v) || '123@study'
    const [result] = await p.query(
      'INSERT INTO students (student_no, name, gender, class_name, class_id, password) VALUES (?, ?, ?, ?, ?, ?)',
      [student_no, name, gender, targetClass.class_name || '', targetClass.class_id || null, password || studentDefaultPass]
    )
    res.json({ id: result.insertId })
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

app.get('/students', async (req, res) => {
  try {
    const p = await getPool()
    const { class_id, class_name } = req.query
    let rows
    if (class_name) {
      ;[rows] = await p.query('SELECT * FROM students WHERE class_name = ? ORDER BY id DESC', [class_name])
    } else if (class_id) {
      ;[rows] = await p.query('SELECT * FROM students WHERE class_id = ? ORDER BY id DESC', [class_id])
    } else {
      ;[rows] = await p.query('SELECT * FROM students ORDER BY id DESC')
    }
    res.json(rows)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 学生改密
app.put('/students/:id/password', async (req, res) => {
  const id = Number(req.params.id)
  const { new_password } = req.body
  if (!id || !new_password) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [result] = await p.query('UPDATE students SET password = ? WHERE id = ?', [new_password, id])
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 学生重置为默认密码
app.post('/students/:id/reset_password', async (req, res) => {
  const id = Number(req.params.id)
  if (!id) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [settingRows] = await p.query('SELECT v FROM settings WHERE k = ? LIMIT 1', ['student_default_password'])
    const studentDefaultPass = (settingRows && settingRows[0] && settingRows[0].v) || '123@study'
    const [result] = await p.query('UPDATE students SET password = ? WHERE id = ?', [studentDefaultPass, id])
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 学生更新（不含密码）
app.put('/students/:id', async (req, res) => {
  const id = Number(req.params.id)
  const { student_no, name, gender, class_id, class_name } = req.body
  if (!id || !student_no || !name || !gender || (!class_id && !class_name)) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    // 班级存在性校验：优先按 class_id，其次按 class_name
    let targetClass = null
    if (class_id) {
      const [clsRows] = await p.query('SELECT * FROM classes WHERE class_id = ? LIMIT 1', [class_id])
      if (clsRows && clsRows.length) targetClass = clsRows[0]
    } else if (class_name) {
      const [clsRows] = await p.query('SELECT * FROM classes WHERE class_name = ? LIMIT 1', [class_name])
      if (clsRows && clsRows.length) targetClass = clsRows[0]
    }
    if (!targetClass) {
      return res.status(400).json({ error: `班级未创建，请先在班级管理中创建：${class_name || class_id}` })
    }
    const [result] = await p.query(
      'UPDATE students SET student_no = ?, name = ?, gender = ?, class_name = ?, class_id = ? WHERE id = ?',
      [student_no, name, gender, targetClass.class_name || '', targetClass.class_id || null, id]
    )
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 学生删除
app.delete('/students/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!id) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [result] = await p.query('DELETE FROM students WHERE id = ?', [id])
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 教师接口
app.post('/teachers', async (req, res) => {
  const { employee_no, name, gender, teaching_classes, password } = req.body
  if (!employee_no || !name || !gender || !teaching_classes) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    // 获取教师默认密码设置
    const [settingRows] = await p.query('SELECT v FROM settings WHERE k = ? LIMIT 1', ['teacher_default_password'])
    const teacherDefaultPass = (settingRows && settingRows[0] && settingRows[0].v) || 't!hs#gor'
    const [result] = await p.query(
      'INSERT INTO teachers (employee_no, name, gender, teaching_classes, password) VALUES (?, ?, ?, ?, ?)',
      [employee_no, name, gender, teaching_classes, password || teacherDefaultPass]
    )
    res.json({ id: result.insertId })
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

app.get('/teachers', async (req, res) => {
  try {
    const p = await getPool()
    const [rows] = await p.query('SELECT * FROM teachers ORDER BY id DESC')
    res.json(rows)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 获取某教师的授课班级（解析 teaching_classes 并返回 classes 表中对应行）
app.get('/teachers/:employee_no/classes', async (req, res) => {
  const employee_no = String(req.params.employee_no || '').trim()
  if (!employee_no) return res.status(400).json({ error: '缺少教师工号' })
  try {
    const p = await getPool()
    const [teaRows] = await p.query('SELECT teaching_classes FROM teachers WHERE employee_no = ? LIMIT 1', [employee_no])
    if (!teaRows || !teaRows.length) {
      return res.status(404).json({ error: '未找到教师信息' })
    }
    const raw = teaRows[0].teaching_classes || ''
    let ids = []
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) ids = parsed.map(x => String(x))
    } catch (_) {
      ids = String(raw).split(',').map(s => s.trim()).filter(Boolean).map(x => String(x))
    }
    if (!ids.length) return res.json([])
    const [classRows] = await p.query('SELECT * FROM classes ORDER BY id DESC')
    const idSet = new Set(ids.map(x => String(x)))
    const filtered = (classRows || []).filter(c => idSet.has(String(c.class_id)) || idSet.has(String(c.id)))
    res.json(filtered)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 教师重置密码为默认值
app.post('/teachers/:id/reset_password', async (req, res) => {
  const id = Number(req.params.id)
  if (!id) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [settingRows] = await p.query('SELECT v FROM settings WHERE k = ? LIMIT 1', ['teacher_default_password'])
    const teacherDefaultPass = (settingRows && settingRows[0] && settingRows[0].v) || 't!hs#gor'
    const [result] = await p.query('UPDATE teachers SET password = ? WHERE id = ?', [teacherDefaultPass, id])
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 教师改密
app.put('/teachers/:id/password', async (req, res) => {
  const id = Number(req.params.id)
  const { new_password } = req.body
  if (!id || !new_password) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [result] = await p.query('UPDATE teachers SET password = ? WHERE id = ?', [new_password, id])
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 默认密码设置：查看
app.get('/settings/default_passwords', async (req, res) => {
  try {
    const p = await getPool()
    const [[stu]] = await p.query('SELECT v FROM settings WHERE k = ? LIMIT 1', ['student_default_password'])
    const [[tea]] = await p.query('SELECT v FROM settings WHERE k = ? LIMIT 1', ['teacher_default_password'])
    res.json({ student_default_password: (stu && stu.v) || '123@study', teacher_default_password: (tea && tea.v) || 't!hs#gor' })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 默认密码设置：修改（同时更新表默认值）
app.put('/settings/default_passwords', async (req, res) => {
  const { student_default_password, teacher_default_password } = req.body || {}
  if (!student_default_password && !teacher_default_password) {
    return res.status(400).json({ error: '请至少提供一个默认密码字段' })
  }
  try {
    const p = await getPool()
    if (student_default_password) {
      await p.query('INSERT INTO settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)', ['student_default_password', student_default_password])
      await p.query('ALTER TABLE `students` MODIFY COLUMN `password` VARCHAR(128) NOT NULL DEFAULT ?', [student_default_password])
    }
    if (teacher_default_password) {
      await p.query('INSERT INTO settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)', ['teacher_default_password', teacher_default_password])
      await p.query('ALTER TABLE `teachers` MODIFY COLUMN `password` VARCHAR(128) NOT NULL DEFAULT ?', [teacher_default_password])
    }
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 教师更新（不含密码）
app.put('/teachers/:id', async (req, res) => {
  const id = Number(req.params.id)
  const { employee_no, name, gender, teaching_classes } = req.body
  if (!id || !employee_no || !name || !gender || !teaching_classes) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    const [result] = await p.query(
      'UPDATE teachers SET employee_no = ?, name = ?, gender = ?, teaching_classes = ? WHERE id = ?',
      [employee_no, name, gender, teaching_classes, id]
    )
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 教师删除
app.delete('/teachers/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!id) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [result] = await p.query('DELETE FROM teachers WHERE id = ?', [id])
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 班级接口
app.get('/classes', async (req, res) => {
  try {
    const p = await getPool()
    const [rows] = await p.query('SELECT * FROM classes ORDER BY id DESC')
    res.json(rows)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

app.post('/classes', async (req, res) => {
  const { class_id, class_name, grade_year } = req.body
  if (!class_name) return res.status(400).json({ error: '缺少班级名称' })
  try {
    const p = await getPool()
    const [result] = await p.query(
      'INSERT INTO classes (class_id, class_name, grade_year) VALUES (?, ?, ?)',
      [class_id || null, class_name, grade_year || '']
    )
    res.json({ id: result.insertId })
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

app.put('/classes/:id', async (req, res) => {
  const id = Number(req.params.id)
  const { class_id, class_name, grade_year } = req.body
  if (!id || !class_name) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [[oldRow]] = await p.query('SELECT class_id, class_name FROM classes WHERE id = ? LIMIT 1', [id])
    const [result] = await p.query(
      'UPDATE classes SET class_id = ?, class_name = ?, grade_year = ? WHERE id = ?',
      [class_id || null, class_name, grade_year || '', id]
    )
    // 同步更新学生与教师绑定的班级
    try {
      const oldCid = oldRow && oldRow.class_id ? String(oldRow.class_id) : null
      const oldCname = oldRow && oldRow.class_name ? String(oldRow.class_name) : null
      const newCid = class_id != null ? String(class_id) : null
      const newCname = String(class_name)
      // 学生：按旧 class_id 或旧 class_name 更新为新值
      if (oldCid || oldCname) {
        await p.query('UPDATE students SET class_id = ?, class_name = ? WHERE (class_id = ? OR class_name = ?)', [newCid, newCname, oldCid, oldCname])
      }
      // 教师：逐行替换 teaching_classes 中的旧 class_id 为新 class_id（仅当使用字符串 class_id 绑定时）
      if (oldCid && newCid && oldCid !== newCid) {
        const [teachers] = await p.query('SELECT id, teaching_classes FROM teachers')
        for (const t of (teachers || [])) {
          const raw = (t.teaching_classes || '')
          const parts = raw.split(',').map(s => s.trim()).filter(Boolean)
          const replaced = parts.map(s => (s === oldCid ? newCid : s))
          const changed = replaced.some((v, idx) => v !== parts[idx])
          if (changed) {
            await p.query('UPDATE teachers SET teaching_classes = ? WHERE id = ?', [replaced.join(','), t.id])
          }
        }
      }
    } catch (syncErr) {
      // 同步失败不影响主更新，返回同步提示
      return res.json({ ok: true, affectedRows: result.affectedRows, syncWarning: syncErr.message })
    }
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

app.delete('/classes/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!id) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [result] = await p.query('DELETE FROM classes WHERE id = ?', [id])
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 习题库接口
// 创建习题集
app.post('/exercises', async (req, res) => {
  const body = req.body || {}
  const name = body.name
  const quantity = body.quantity || (Array.isArray(body.equations) ? body.equations.length : undefined)
  const range_min = body.range_min != null ? Number(body.range_min) : (body.range && body.range.min)
  const range_max = body.range_max != null ? Number(body.range_max) : (body.range && body.range.max)
  const equations = body.equations
  const teacher_employee_no = body.teacher_employee_no
  if (!name || !Array.isArray(equations) || equations.length === 0 || !teacher_employee_no || range_min == null || range_max == null) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    const [result] = await p.query(
      'INSERT INTO exercise_sets (name, quantity, range_min, range_max, equations, teacher_employee_no) VALUES (?, ?, ?, ?, ?, ?)',
      [name, quantity || equations.length, Number(range_min), Number(range_max), JSON.stringify(equations), teacher_employee_no]
    )
    res.json({ id: result.insertId })
  } catch (e) {
    res.status(400).json({ error: e.message })
  }
})

// 查询习题集（可按教师工号）
app.get('/exercises', async (req, res) => {
  try {
    const p = await getPool()
    const { teacher, status } = req.query
    let rows
    if (teacher && status) {
      ;[rows] = await p.query('SELECT * FROM exercise_sets WHERE teacher_employee_no = ? AND status = ? ORDER BY id DESC', [teacher, status])
    } else if (teacher) {
      ;[rows] = await p.query('SELECT * FROM exercise_sets WHERE teacher_employee_no = ? ORDER BY id DESC', [teacher])
    } else if (status) {
      ;[rows] = await p.query('SELECT * FROM exercise_sets WHERE status = ? ORDER BY id DESC', [status])
    } else {
      ;[rows] = await p.query('SELECT * FROM exercise_sets ORDER BY id DESC')
    }
    res.json(rows)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 获取单个习题集详情
app.get('/exercises/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!id) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [rows] = await p.query('SELECT * FROM exercise_sets WHERE id = ? LIMIT 1', [id])
    if (!rows.length) return res.status(404).json({ error: '未找到习题集' })
    res.json(rows[0])
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 修改习题集（仅允许修改未下发/pending 的习题）
app.put('/exercises/:id', async (req, res) => {
  const id = Number(req.params.id)
  const body = req.body || {}
  const name = body.name
  const range_min = body.range_min != null ? Number(body.range_min) : (body.range && body.range.min)
  const range_max = body.range_max != null ? Number(body.range_max) : (body.range && body.range.max)
  const equations = body.equations
  const quantity = body.quantity || (Array.isArray(equations) ? equations.length : undefined)
  if (!id || !name || !Array.isArray(equations) || equations.length === 0 || range_min == null || range_max == null) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    const [[ex]] = await p.query('SELECT status FROM exercise_sets WHERE id = ? LIMIT 1', [id])
    if (!ex) return res.status(404).json({ error: '未找到习题集' })
    if (String(ex.status) === 'published') {
      return res.status(400).json({ error: '已下发习题不可修改' })
    }
    const [result] = await p.query(
      'UPDATE exercise_sets SET name = ?, quantity = ?, range_min = ?, range_max = ?, equations = ? WHERE id = ?',
      [name, Number(quantity), Number(range_min), Number(range_max), JSON.stringify(equations), id]
    )
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 删除习题集（仅允许删除未下发/pending 的习题）
app.delete('/exercises/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!id) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [[ex]] = await p.query('SELECT status FROM exercise_sets WHERE id = ? LIMIT 1', [id])
    if (!ex) return res.status(404).json({ error: '未找到习题集' })
    if (String(ex.status) === 'published') {
      return res.status(400).json({ error: '已下发习题不可删除' })
    }
    const [result] = await p.query('DELETE FROM exercise_sets WHERE id = ?', [id])
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 下发习题：设置班级、截止时间并更新状态为已下发
app.put('/exercises/:id/publish', async (req, res) => {
  const id = Number(req.params.id)
  const { classes, deadline } = req.body || {}
  if (!id || !Array.isArray(classes) || !classes.length || !deadline) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    // 1) 获取待下发的习题，找到其创建教师工号
    const [exRows] = await p.query('SELECT id, teacher_employee_no FROM exercise_sets WHERE id = ? LIMIT 1', [id])
    if (!exRows || !exRows.length) {
      return res.status(404).json({ error: '未找到习题集' })
    }
    const exercise = exRows[0]
    const empNo = exercise.teacher_employee_no
    if (!empNo) {
      return res.status(400).json({ error: '习题集缺少创建教师信息，无法下发' })
    }

    // 2) 读取教师授课班级，并校验所选班级属于其授课班级
    const [teaRows] = await p.query('SELECT teaching_classes, name FROM teachers WHERE employee_no = ? LIMIT 1', [empNo])
    if (!teaRows || !teaRows.length) {
      return res.status(400).json({ error: '未找到创建教师信息，无法下发' })
    }
    const raw = teaRows[0].teaching_classes || ''
    let allowed = []
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        allowed = parsed.map(x => String(x))
      }
    } catch (_) {
      // 回退：逗号分隔的ID字符串
      allowed = String(raw).split(',').map(s => s.trim()).filter(Boolean).map(x => String(x))
    }
    if (!allowed.length) {
      return res.status(403).json({ error: '该教师未配置授课班级，无法下发' })
    }
    const requested = classes.map(x => String(x))
    const allAllowed = requested.every(cid => allowed.includes(cid))
    if (!allAllowed) {
      return res.status(403).json({ error: '不允许向非授课班级下发作业' })
    }

    // 3) 合法，执行下发更新
    const [result] = await p.query(
      'UPDATE exercise_sets SET status = ?, classes = ?, publish_time = NOW(), deadline = ? WHERE id = ?',
      ['published', JSON.stringify(requested), new Date(deadline), id]
    )

    // 4) 将作业分配到具体学生（根据所选班级）
    const placeholders = requested.map(() => '?').join(',')
    const [stuRows] = await p.query(`SELECT id, class_id FROM students WHERE class_id IN (${placeholders})`, requested)
    const [[exInfo]] = await p.query('SELECT name FROM exercise_sets WHERE id = ? LIMIT 1', [id])
    const exName = exInfo && exInfo.name ? String(exInfo.name) : ''
    if (Array.isArray(stuRows) && stuRows.length) {
      const teacherName = teaRows[0] && teaRows[0].name
      const values = stuRows.map(s => [s.id, id, new Date(deadline), teacherName || null])
      // 使用 INSERT IGNORE 防止重复分配（唯一键 student_id+exercise_set_id）
      await p.query('INSERT IGNORE INTO student_exercises (student_id, exercise_set_id, deadline, teacher_name) VALUES ?', [values])

      // 5) 为每位学生写入下发通知（去重）
      const notifValues = stuRows.map(s => [
        'student',                 // user_type
        Number(s.id),              // user_id
        'publish',                 // type
        '老师下发了新作业',           // title
        `作业名称：${exName}，请按时完成并提交`, // message
        JSON.stringify({ exerciseId: id, exerciseName: exName }), // payload
        Number(id),                // exercise_set_id
        String(s.class_id || ''),  // class_id
        `publish:${id}:student:${s.id}`, // dedupe_key
        0                          // read
      ])
      await p.query(
        'INSERT INTO `notifications` (`user_type`,`user_id`,`type`,`title`,`message`,`payload`,`exercise_set_id`,`class_id`,`dedupe_key`,`read`) VALUES ? ON DUPLICATE KEY UPDATE `title`=VALUES(`title`), `message`=VALUES(`message`), `payload`=VALUES(`payload`), `created_at`=CURRENT_TIMESTAMP',
        [notifValues]
      )
    }
    res.json({ ok: true, affectedRows: result.affectedRows })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 学生待完成习题：按学生查询其已分配的作业（含习题集信息）
app.get('/student_exercises', async (req, res) => {
  try {
    const p = await getPool()
    const { student_id, student_no, status } = req.query
    let sid = Number(student_id)
    if (!sid && student_no) {
      const [[stu]] = await p.query('SELECT id FROM students WHERE student_no = ? LIMIT 1', [String(student_no)])
      if (!stu) return res.json([])
      sid = Number(stu.id)
    }
    if (!sid) return res.status(400).json({ error: '缺少学生标识（student_id 或 student_no）' })

    let rows
    if (status) {
      ;[rows] = await p.query(
        'SELECT se.*, es.name, es.quantity, es.range_min, es.range_max, es.equations, es.publish_time, es.deadline, COALESCE(se.teacher_name, t.name) AS teacher_name FROM student_exercises se JOIN exercise_sets es ON se.exercise_set_id = es.id LEFT JOIN teachers t ON es.teacher_employee_no = t.employee_no WHERE se.student_id = ? AND se.status = ? ORDER BY se.assigned_at DESC',
        [sid, String(status)]
      )
    } else {
      ;[rows] = await p.query(
        'SELECT se.*, es.name, es.quantity, es.range_min, es.range_max, es.equations, es.publish_time, es.deadline, COALESCE(se.teacher_name, t.name) AS teacher_name FROM student_exercises se JOIN exercise_sets es ON se.exercise_set_id = es.id LEFT JOIN teachers t ON es.teacher_employee_no = t.employee_no WHERE se.student_id = ? ORDER BY se.assigned_at DESC',
        [sid]
      )
    }
    res.json(rows || [])
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

const PORT = process.env.PORT || 3001
;(async () => {
  try {
    await initSchema()
    ensureQBank()
    console.log(`Database schema initialized for ${DB_NAME}`)
  } catch (err) {
    console.error('Failed to initialize schema, continuing without DB:', err.message)
  }
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT} (db: ${DB_NAME})`)
  })
})()

// 学生答案接口：保存进度（未提交）
app.post('/answers/progress', async (req, res) => {
  const body = req.body || {}
  const exercise_set_id = Number(body.exercise_set_id)
  const answers = body.answers
  const student_id = body.student_id ? Number(body.student_id) : null
  const student_no = body.student_no ? String(body.student_no) : null
  const duration_seconds = body.duration_seconds != null ? Number(body.duration_seconds) : null
  if (!exercise_set_id || !Array.isArray(answers) || (!student_id && !student_no)) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    // 找学生ID与班级信息
    let sid = student_id
    if (!sid) {
      const [[stu]] = await p.query('SELECT id, name, class_id, class_name FROM students WHERE student_no = ? LIMIT 1', [student_no])
      if (!stu) return res.status(404).json({ error: '未找到学生信息' })
      sid = Number(stu.id)
    }
    const [[stuInfo]] = await p.query('SELECT id, name, class_id, class_name FROM students WHERE id = ? LIMIT 1', [sid])
    if (!stuInfo) return res.status(404).json({ error: '未找到学生信息' })
    const [[ex]] = await p.query('SELECT id, name, teacher_employee_no FROM exercise_sets WHERE id = ? LIMIT 1', [exercise_set_id])
    if (!ex) return res.status(404).json({ error: '未找到习题集' })
    const [[t]] = await p.query('SELECT name FROM teachers WHERE employee_no = ? LIMIT 1', [ex.teacher_employee_no])
    const teacher_name = (t && t.name) || null
    // 保存或更新为未提交状态
    await p.query(
      'INSERT INTO student_answers (exercise_set_id, exercise_name, teacher_name, student_id, student_name, class_id, class_name, answers, duration_seconds, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE answers = VALUES(answers), duration_seconds = VALUES(duration_seconds), status = VALUES(status), submitted_at = NULL',
      [exercise_set_id, ex.name, teacher_name, sid, stuInfo.name, stuInfo.class_id || null, stuInfo.class_name || null, JSON.stringify(answers), duration_seconds, 'unsubmitted']
    )
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 学生答案接口：提交作业（已提交）
app.post('/answers/submit', async (req, res) => {
  const body = req.body || {}
  const exercise_set_id = Number(body.exercise_set_id)
  const answers = body.answers
  const student_id = body.student_id ? Number(body.student_id) : null
  const student_no = body.student_no ? String(body.student_no) : null
  const duration_seconds = body.duration_seconds != null ? Number(body.duration_seconds) : null
  if (!exercise_set_id || !Array.isArray(answers) || (!student_id && !student_no)) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    // 找学生ID与班级信息
    let sid = student_id
    if (!sid) {
      const [[stu]] = await p.query('SELECT id, name, class_id, class_name FROM students WHERE student_no = ? LIMIT 1', [student_no])
      if (!stu) return res.status(404).json({ error: '未找到学生信息' })
      sid = Number(stu.id)
    }
    const [[stuInfo]] = await p.query('SELECT id, name, class_id, class_name FROM students WHERE id = ? LIMIT 1', [sid])
    if (!stuInfo) return res.status(404).json({ error: '未找到学生信息' })
    const [[ex]] = await p.query('SELECT id, name, teacher_employee_no FROM exercise_sets WHERE id = ? LIMIT 1', [exercise_set_id])
    if (!ex) return res.status(404).json({ error: '未找到习题集' })
    const [[t]] = await p.query('SELECT name FROM teachers WHERE employee_no = ? LIMIT 1', [ex.teacher_employee_no])
    const teacher_name = (t && t.name) || null
    await p.query(
      'INSERT INTO student_answers (exercise_set_id, exercise_name, teacher_name, student_id, student_name, class_id, class_name, answers, duration_seconds, status, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE answers = VALUES(answers), duration_seconds = VALUES(duration_seconds), status = VALUES(status), submitted_at = VALUES(submitted_at)',
      [exercise_set_id, ex.name, teacher_name, sid, stuInfo.name, stuInfo.class_id || null, stuInfo.class_name || null, JSON.stringify(answers), duration_seconds, 'submitted']
    )
    // 同步 student_exercises 状态为 submitted（可选）
    await p.query('UPDATE student_exercises SET status = ?, submitted_at = NOW() WHERE student_id = ? AND exercise_set_id = ?', ['submitted', sid, exercise_set_id])
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 获取学生某习题的已保存答案（进度或提交）
app.get('/answers', async (req, res) => {
  try {
    const p = await getPool()
    const exercise_set_id = Number(req.query.exercise_set_id)
    const student_id = req.query.student_id ? Number(req.query.student_id) : null
    const student_no = req.query.student_no ? String(req.query.student_no) : null
    if (!exercise_set_id || (!student_id && !student_no)) {
      return res.status(400).json({ error: '缺少必要字段' })
    }
    let sid = student_id
    if (!sid && student_no) {
      const [[stu]] = await p.query('SELECT id FROM students WHERE student_no = ? LIMIT 1', [student_no])
      if (!stu) return res.json(null)
      sid = Number(stu.id)
    }
    const [[row]] = await p.query('SELECT * FROM student_answers WHERE exercise_set_id = ? AND student_id = ? LIMIT 1', [exercise_set_id, sid])
    if (!row) return res.json(null)
    return res.json(row)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 学生成绩列表：按学生返回其作答记录（支持状态过滤）
app.get('/students/:id/answers', async (req, res) => {
  const student_id = Number(req.params.id)
  const status = req.query.status ? String(req.query.status) : null
  if (!student_id) return res.status(400).json({ error: '缺少学生标识' })
  try {
    const p = await getPool()
    let sql = 'SELECT sa.*, es.name AS exercise_name, es.equations FROM student_answers sa JOIN exercise_sets es ON es.id = sa.exercise_set_id WHERE sa.student_id = ?'
    const params = [student_id]
    if (status) { sql += ' AND sa.status = ?'; params.push(status) }
    sql += ' ORDER BY sa.submitted_at DESC, sa.created_at DESC'
    const [rows] = await p.query(sql, params)
    const mapOne = (row) => {
      let eqs = []
      if (Array.isArray(row.equations)) { eqs = row.equations } else { try { eqs = JSON.parse(row.equations || '[]') } catch (_) { eqs = [] } }
      let ans = []
      if (Array.isArray(row.answers)) { ans = row.answers } else { try { ans = JSON.parse(row.answers || '[]') } catch (_) { ans = [] } }
      const byIndex = new Map()
      ans.forEach(a => { if (a && a.index != null) byIndex.set(Number(a.index), a.value != null ? String(a.value) : '') })
      const details = eqs.map((eq, idx) => {
        const ua = byIndex.has(idx) ? String(byIndex.get(idx)) : ''
        const ca = String(eq.result)
        const isCorrect = ua !== '' && Number(ua) === Number(ca)
        return { equation: `${eq.a} ${eq.op} ${eq.b} = ${eq.result}`, userAnswer: ua, correctAnswer: ca, isCorrect }
      })
      const totalCount = eqs.length
      const correctCount = details.reduce((acc, d) => acc + (d.isCorrect ? 1 : 0), 0)
      const completionRate = (() => {
        if (row.status === 'graded' || row.status === 'submitted') return 100
        const answered = ans.filter(a => a && String(a.value || '').trim() !== '').length
        return totalCount ? Math.round((answered / totalCount) * 100) : 0
      })()
      return {
        id: row.exercise_set_id,
        name: row.exercise_name,
        date: row.submitted_at ? new Date(row.submitted_at).toLocaleString() : (row.created_at ? new Date(row.created_at).toLocaleString() : ''),
        status: row.status || 'unsubmitted',
        totalCount,
        correctCount,
        score: row.score != null ? Number(row.score) : (totalCount ? Math.round((correctCount / totalCount) * 100) : 0),
        completionRate,
        equations: details
      }
    }
    res.json((rows || []).map(mapOne))
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 获取某习题在指定班级的学生列表及作答状态与成绩
app.get('/exercises/:id/class/:classId/students', async (req, res) => {
  const exercise_set_id = Number(req.params.id)
  const classId = String(req.params.classId || '')
  if (!exercise_set_id || !classId) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [rows] = await p.query(
      'SELECT s.id AS student_id, s.name AS student_name, s.class_id, s.class_name, se.status AS assign_status, se.submitted_at, sa.status AS answer_status, sa.score FROM students s LEFT JOIN student_exercises se ON se.student_id = s.id AND se.exercise_set_id = ? LEFT JOIN student_answers sa ON sa.student_id = s.id AND sa.exercise_set_id = ? WHERE s.class_id = ? ORDER BY s.id ASC',
      [exercise_set_id, exercise_set_id, classId]
    )
    const mapped = (rows || []).map(r => ({
      student_id: r.student_id,
      student_name: r.student_name,
      class_id: r.class_id,
      class_name: r.class_name,
      status: r.answer_status || r.assign_status || 'assigned',
      submitted_at: r.submitted_at || null,
      score: r.score != null ? Number(r.score) : null
    }))
    res.json(mapped)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 获取某习题的下发班级（从分配表推断），用于前端回补
app.get('/exercises/:id/classes', async (req, res) => {
  const exercise_set_id = Number(req.params.id)
  if (!exercise_set_id) return res.status(400).json({ error: '缺少习题ID' })
  try {
    const p = await getPool()
    const [rows] = await p.query(
      'SELECT DISTINCT s.class_id FROM student_exercises se JOIN students s ON s.id = se.student_id WHERE se.exercise_set_id = ?',
      [exercise_set_id]
    )
    const ids = (rows || []).map(r => String(r.class_id)).filter(Boolean)
    res.json(ids)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 批改学生作答：根据答案与习题自动评分，写入成绩
app.post('/answers/grade', async (req, res) => {
  const body = req.body || {}
  const exercise_set_id = Number(body.exercise_set_id)
  const student_id = body.student_id ? Number(body.student_id) : null
  const student_no = body.student_no ? String(body.student_no) : null
  if (!exercise_set_id || (!student_id && !student_no)) {
    return res.status(400).json({ error: '缺少必要字段' })
  }
  try {
    const p = await getPool()
    let sid = student_id
    if (!sid && student_no) {
      const [[stu]] = await p.query('SELECT id FROM students WHERE student_no = ? LIMIT 1', [student_no])
      if (!stu) return res.status(404).json({ error: '未找到学生信息' })
      sid = Number(stu.id)
    }
    const [[ex]] = await p.query('SELECT name, equations FROM exercise_sets WHERE id = ? LIMIT 1', [exercise_set_id])
    if (!ex) return res.status(404).json({ error: '未找到习题集' })
    const [[ans]] = await p.query('SELECT answers FROM student_answers WHERE exercise_set_id = ? AND student_id = ? LIMIT 1', [exercise_set_id, sid])
    if (!ans) return res.status(404).json({ error: '未找到学生作答' })
    let equations = []
    if (Array.isArray(ex.equations)) {
      equations = ex.equations
    } else {
      try { equations = JSON.parse(ex.equations) } catch (_) { equations = [] }
    }
    let answers = []
    if (Array.isArray(ans.answers)) {
      answers = ans.answers
    } else {
      try { answers = JSON.parse(ans.answers) } catch (_) { answers = [] }
    }
    const byIndex = new Map()
    answers.forEach(a => {
      if (!a) return
      const idx = Number(a.index)
      if (isNaN(idx)) return
      const val = a.value != null ? String(a.value).trim() : ''
      byIndex.set(idx, val)
    })
    let correct = 0
    const total = equations.length
    for (let i = 0; i < total; i++) {
      const eq = equations[i]
      const val = byIndex.get(i)
      const isRight = String(val) !== '' && Number(val) === Number(eq.result)
      if (isRight) correct++
    }
    const score = total > 0 ? Math.round((correct / total) * 100) : 0
    // 写入成绩与状态
    await p.query('UPDATE student_answers SET status = ?, score = ?, submitted_at = IFNULL(submitted_at, NOW()) WHERE exercise_set_id = ? AND student_id = ?', ['graded', score, exercise_set_id, sid])
    await p.query('UPDATE student_exercises SET status = ? WHERE exercise_set_id = ? AND student_id = ?', ['graded', exercise_set_id, sid])

    // 写入学生端“作业已批改”通知（去重）
    await p.query(
      'INSERT INTO `notifications` (`user_type`,`user_id`,`type`,`title`,`message`,`payload`,`exercise_set_id`,`class_id`,`dedupe_key`,`read`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0) ON DUPLICATE KEY UPDATE `title`=VALUES(`title`), `message`=VALUES(`message`), `payload`=VALUES(`payload`), `created_at`=CURRENT_TIMESTAMP',
      ['student', sid, 'graded', '作业已批改', `作业名称：${ex && ex.name ? ex.name : '习题'}，成绩：${score}`, JSON.stringify({ exerciseId: exercise_set_id, exerciseName: ex && ex.name ? ex.name : undefined, score }), exercise_set_id, null, `graded:${exercise_set_id}:student:${sid}`]
    )

    res.json({ ok: true, score })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 班级作答汇总：总人数与已提交人数
app.get('/exercises/:id/class/:classId/summary', async (req, res) => {
  const exercise_set_id = Number(req.params.id)
  const classId = String(req.params.classId || '')
  if (!exercise_set_id || !classId) return res.status(400).json({ error: '缺少必要字段' })
  try {
    const p = await getPool()
    const [[tot]] = await p.query('SELECT COUNT(*) AS total FROM students WHERE class_id = ?', [classId])
    const [[sub]] = await p.query(
      "SELECT COUNT(*) AS submitted FROM student_answers sa JOIN students s ON s.id = sa.student_id WHERE sa.exercise_set_id = ? AND s.class_id = ? AND sa.status IN ('submitted','graded')",
      [exercise_set_id, classId]
    )
    res.json({ total: Number(tot.total || 0), submitted: Number(sub.submitted || 0) })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// 管理接口：清空与习题相关的数据表
app.post('/admin/purge_exercises', async (req, res) => {
  const { confirm } = req.body || {}
  if (confirm !== 'PURGE') {
    return res.status(400).json({ error: '请提供确认字段 confirm=PURGE 以执行清空操作' })
  }
  try {
    const p = await getPool()
    const conn = await p.getConnection()
    try {
      // 使用单连接确保外键检查设置生效
      await conn.query('SET FOREIGN_KEY_CHECKS = 0')
      // 先清空子表，再清空父表
      await conn.query('TRUNCATE TABLE `student_exercises`')
      await conn.query('TRUNCATE TABLE `student_answers`')
      await conn.query('TRUNCATE TABLE `exercise_sets`')
      await conn.query('SET FOREIGN_KEY_CHECKS = 1')
      res.json({ ok: true })
    } finally {
      conn.release()
    }
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})
// 题库采样接口
app.get('/qbank/sample', async (req, res) => {
  try {
    const min = req.query.min != null ? Number(req.query.min) : 0
    const max = req.query.max != null ? Number(req.query.max) : 100
    const count = req.query.count != null ? Number(req.query.count) : 30
    const op = String(req.query.op || 'mixed')
    const list = sampleFromBank({ min, max, count, op })
    res.json(list)
  } catch (e) { res.status(500).json({ error: e.message }) }
})

// 题库重建接口（默认生成 0-100 全量加减法）
app.post('/qbank/regenerate', async (req, res) => {
  try {
    const min = req.body && req.body.min != null ? Number(req.body.min) : 0
    const max = req.body && req.body.max != null ? Number(req.body.max) : 100
    const total = regenerateQBank(min, max)
    res.json({ ok: true, total, file: require('./qbank').FILE_PATH })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

// 学生自主练习：创建练习并返回题目
app.post('/practice/create', async (req, res) => {
  try {
    const body = req.body || {}
    const student_id = Number(body.student_id)
    const student_no = body.student_no ? String(body.student_no) : null
    let sid = student_id
    const min = body.min != null ? Number(body.min) : 0
    const max = body.max != null ? Number(body.max) : 100
    const count = body.count != null ? Number(body.count) : 30
    const op = String(body.op || 'mixed')
    const p = await getPool()
    if (!sid && student_no) {
      const [[stu]] = await p.query('SELECT id FROM students WHERE student_no = ? LIMIT 1', [student_no])
      if (!stu) return res.status(404).json({ error: '未找到学生' })
      sid = Number(stu.id)
    }
    if (!sid) return res.status(400).json({ error: '缺少学生标识' })
    const list = sampleFromBank({ min, max, count, op })
    if (!list || !list.length) return res.status(400).json({ error: '题库中无符合条件的题目' })
    const [ret] = await p.query(
      'INSERT INTO practice_sessions (student_id, range_min, range_max, op_mode, equations, status) VALUES (?, ?, ?, ?, ?, ?)',
      [sid, min, max, op, JSON.stringify(list), 'unsubmitted']
    )
    const id = ret && ret.insertId
    res.json({ id, equations: list })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

// 学生自主练习：获取练习详情
app.get('/practice/:id', async (req, res) => {
  try {
    const id = Number(req.params.id)
    const p = await getPool()
    const [[row]] = await p.query('SELECT * FROM practice_sessions WHERE id = ? LIMIT 1', [id])
    if (!row) return res.status(404).json({ error: '未找到练习' })
    res.json(row)
  } catch (e) { res.status(500).json({ error: e.message }) }
})

// 学生自主练习：提交并自动评分
app.post('/practice/:id/submit', async (req, res) => {
  try {
    const id = Number(req.params.id)
    const answers = Array.isArray(req.body && req.body.answers) ? req.body.answers : []
    const p = await getPool()
    const [[row]] = await p.query('SELECT equations FROM practice_sessions WHERE id = ? LIMIT 1', [id])
    if (!row) return res.status(404).json({ error: '未找到练习' })
    let eqs = []
    try { eqs = Array.isArray(row.equations) ? row.equations : JSON.parse(row.equations || '[]') } catch (_) { eqs = [] }
    const byIndex = new Map()
    answers.forEach(a => { if (a && a.index != null) byIndex.set(Number(a.index), a.value != null ? String(a.value) : '') })
    let correct = 0
    const total = eqs.length
    for (let i = 0; i < total; i++) {
      const eq = eqs[i]
      const ua = byIndex.has(i) ? String(byIndex.get(i)) : ''
      const isRight = ua !== '' && Number(ua) === Number(eq.result)
      if (isRight) correct++
    }
    const score = total > 0 ? Math.round((correct / total) * 100) : 0
    await p.query('UPDATE practice_sessions SET answers = ?, status = ?, score = ?, submitted_at = NOW() WHERE id = ?', [JSON.stringify(answers), 'graded', score, id])
    res.json({ ok: true, score, correct, total })
  } catch (e) { res.status(500).json({ error: e.message }) }
})

// 学生自主练习：列表
app.get('/practice', async (req, res) => {
  try {
    const student_id = Number(req.query.student_id)
    const p = await getPool()
    const [rows] = await p.query('SELECT * FROM practice_sessions WHERE student_id = ? ORDER BY created_at DESC', [student_id])
    res.json(rows || [])
  } catch (e) { res.status(500).json({ error: e.message }) }
})