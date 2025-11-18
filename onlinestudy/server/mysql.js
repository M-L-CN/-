const mysql = require('mysql2/promise')
const fs = require('fs')
const path = require('path')
require('dotenv').config()

const DB_HOST = process.env.DB_HOST || 'localhost'
const DB_USER = process.env.DB_USER || 'root'
const DB_PASSWORD = process.env.DB_PASSWORD || ''
const DB_NAME = process.env.DB_NAME || 'onlinestudy'

let pool

async function createPoolWithDb() {
  pool = mysql.createPool({
    host: DB_HOST,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    charset: 'utf8mb4',
    multipleStatements: true,
  })
  try {
    await pool.query('SET NAMES utf8mb4')
    await pool.query("SET character_set_client = 'utf8mb4'")
    await pool.query("SET character_set_results = 'utf8mb4'")
    await pool.query("SET character_set_connection = 'utf8mb4'")
    await pool.query("SET collation_connection = 'utf8mb4_general_ci'")
  } catch (e) {
    // ignore if not supported
  }
  return pool
}

async function getPool() {
  if (!pool) {
    // lazily create pool with database; assumes initSchema has created DB
    await createPoolWithDb()
  }
  return pool
}

async function initSchema() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.mysql.sql'), 'utf8')
  // Use a connection WITHOUT selecting a database to allow CREATE DATABASE
  const conn = await mysql.createConnection({
    host: DB_HOST,
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true,
  })
  try {
    await conn.query(schema)
  } finally {
    await conn.end()
  }
  // After schema is ensured, (re)create pool bound to DB_NAME
  await createPoolWithDb()

  // Run lightweight migrations to add newly introduced columns if the table already existed
  await ensureExerciseSetsColumns()
  await ensureStudentExercisesColumns()
  await ensureStudentAnswersColumns()
}

module.exports = { getPool, initSchema, DB_NAME }

// Ensure new columns exist on exercise_sets for published workflow
async function ensureExerciseSetsColumns() {
  const p = await getPool()
  try {
    const [rows] = await p.query(
      'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [DB_NAME, 'exercise_sets']
    )
    const cols = new Set(rows.map(r => r.COLUMN_NAME))
    // Add status
    if (!cols.has('status')) {
      await p.query("ALTER TABLE `exercise_sets` ADD COLUMN `status` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT '状态：pending/已下发(published)'")
      try { await p.query('CREATE INDEX idx_exercise_status ON `exercise_sets`(`status`)') } catch (_) {}
    }
    // Add classes (JSON)
    if (!cols.has('classes')) {
      await p.query("ALTER TABLE `exercise_sets` ADD COLUMN `classes` JSON NULL DEFAULT NULL COMMENT '下发班级ID列表'")
    }
    // Add publish_time
    if (!cols.has('publish_time')) {
      await p.query("ALTER TABLE `exercise_sets` ADD COLUMN `publish_time` TIMESTAMP NULL DEFAULT NULL COMMENT '下发时间'")
    }
    // Add deadline
    if (!cols.has('deadline')) {
      await p.query("ALTER TABLE `exercise_sets` ADD COLUMN `deadline` DATETIME NULL DEFAULT NULL COMMENT '截止时间'")
    }
  } catch (e) {
    // Do not crash app; log to console
    console.warn('[DB migration] ensureExerciseSetsColumns failed:', e.message)
  }
}

// Ensure new columns on student_exercises (denormalized teacher name)
async function ensureStudentExercisesColumns() {
  const p = await getPool()
  try {
    const [rows] = await p.query(
      'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [DB_NAME, 'student_exercises']
    )
    const cols = new Set(rows.map(r => r.COLUMN_NAME))
    if (!cols.has('teacher_name')) {
      await p.query("ALTER TABLE `student_exercises` ADD COLUMN `teacher_name` VARCHAR(64) NULL DEFAULT NULL COMMENT '发布教师名称'")
    }
  } catch (e) {
    console.warn('[DB migration] ensureStudentExercisesColumns failed:', e.message)
  }
}

async function ensureStudentAnswersColumns() {
  const p = await getPool()
  try {
    const [rows] = await p.query(
      'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [DB_NAME, 'student_answers']
    )
    const cols = new Set(rows.map(r => r.COLUMN_NAME))
    if (!cols.has('duration_seconds')) {
      await p.query("ALTER TABLE `student_answers` ADD COLUMN `duration_seconds` INT NULL DEFAULT NULL COMMENT '作答时长(秒)'")
    }
  } catch (e) {
    console.warn('[DB migration] ensureStudentAnswersColumns failed:', e.message)
  }
}