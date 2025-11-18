const fs = require('fs')
const path = require('path')

const DATA_DIR = path.join(__dirname, 'data')
const FILE_NAME = 'qbank_0_100.csv'
const FILE_PATH = path.join(DATA_DIR, FILE_NAME)

let QBANK = null

function ensureDir(dir) {
  try { fs.mkdirSync(dir, { recursive: true }) } catch (_) {}
}

function generateQBank(min = 0, max = 100) {
  const lines = ['a,op,b,result']
  for (let a = min; a <= max; a++) {
    for (let b = min; b <= max; b++) {
      const sum = a + b
      if (sum >= min && sum <= max) {
        lines.push(`${a},+,${b},${sum}`)
      }
      const diff = a - b
      if (diff >= min && diff <= max) {
        lines.push(`${a},-,${b},${diff}`)
      }
    }
  }
  return lines.join('\n')
}

function ensureQBank() {
  ensureDir(DATA_DIR)
  if (!fs.existsSync(FILE_PATH)) {
    const csv = generateQBank(0, 100)
    fs.writeFileSync(FILE_PATH, csv, 'utf-8')
  }
  // load into memory
  const content = fs.readFileSync(FILE_PATH, 'utf-8')
  const rows = content.split(/\r?\n/).filter(Boolean)
  // skip header
  const dataRows = rows.slice(1)
  QBANK = dataRows.map(line => {
    const [a, op, b, result] = line.split(',')
    return { a: Number(a), op: op.trim(), b: Number(b), result: Number(result) }
  })
}

function sampleFromBank({ min = 0, max = 100, count = 30, op = 'mixed' }) {
  if (!QBANK) ensureQBank()
  const ops = op === 'mixed' ? new Set(['+', '-']) : new Set([op === 'plus' ? '+' : '-'])
  const filtered = QBANK.filter(q => ops.has(q.op) && q.a >= min && q.a <= max && q.b >= min && q.b <= max && q.result >= min && q.result <= max)
  // shuffle + slice
  const arr = filtered.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr.slice(0, Math.min(count, arr.length))
}

function regenerateQBank(min = 0, max = 100) {
  ensureDir(DATA_DIR)
  const csv = generateQBank(min, max)
  fs.writeFileSync(FILE_PATH, csv, 'utf-8')
  QBANK = null
  ensureQBank()
  return QBANK.length
}

module.exports = { ensureQBank, sampleFromBank, regenerateQBank, FILE_PATH }