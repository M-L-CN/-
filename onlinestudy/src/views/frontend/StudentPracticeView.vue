<template>
  <div class="practice-page">
    <el-card class="box-card" shadow="hover">
      <div slot="header" class="clearfix">
        <span>自主练习</span>
        <el-button type="text" style="margin-left:12px" @click="toggleHistory">{{ showHistory ? '返回练习' : '练习记录' }}</el-button>
      </div>

      <div v-if="!showHistory">
        <el-form label-width="90px" inline>
          <el-form-item label="数值范围">
            <el-input-number v-model="range.min" :min="0" :max="range.max" size="small" />
            <span style="margin:0 4px">-</span>
            <el-input-number v-model="range.max" :min="range.min" :max="100" size="small" />
          </el-form-item>
          <el-form-item label="运算类型">
            <el-radio-group v-model="opMode">
              <el-radio-button label="plus">只加法</el-radio-button>
              <el-radio-button label="minus">只减法</el-radio-button>
              <el-radio-button label="mixed">加减混合</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="题目数量">
            <el-input-number v-model="count" :min="1" :max="maxGeneratable" size="small" />
            <span style="margin-left:8px;color:#909399">最大可生成：{{ maxGeneratable }}</span>
          </el-form-item>
        </el-form>

        <div class="action-bar">
          <el-button type="primary" @click="create">抽题</el-button>
          <el-button @click="clear">清空</el-button>
          <el-button type="success" :disabled="!equations.length" @click="submit">提交并评分</el-button>
        </div>

        <div v-if="equations.length" class="scroll-area">
          <el-row :gutter="12" class="equations-grid">
            <el-col v-for="(eq, idx) in equations" :key="idx" :span="4">
              <el-card class="equation-card" shadow="never">
                <div class="equation-text">
                  <span>{{ eq.a }}</span><span class="op">{{ eq.op }}</span><span>{{ eq.b }}</span><span>=</span>
                </div>
                <el-input v-model="answers[idx]" size="small" placeholder="答案" @keyup.enter.native="focusNext(idx)" />
              </el-card>
            </el-col>
          </el-row>
        </div>

        <el-dialog title="评分结果" :visible.sync="scoreDialog" width="30%">
          <div style="text-align:center;padding:12px 0;">
            <div style="font-size:36px;font-weight:700;" :style="{ color: scoreColor(score) }">{{ score }}</div>
            <div style="margin-top:8px;color:#909399">分数（{{ correct }}/{{ equations.length }}）</div>
          </div>
          <span slot="footer" class="dialog-footer">
            <el-button @click="scoreDialog=false">关闭</el-button>
          </span>
        </el-dialog>
      </div>

      <div v-else style="margin-bottom:12px;">
        <el-divider content-position="left">练习记录</el-divider>
        <div class="record-header">
          <el-row :gutter="12">
            <el-col :span="6">
              <el-card shadow="never" class="stats-card">
                <div class="stats-main"><i class="el-icon-s-grid stats-icon"></i>{{ historyStats.total }}</div>
                <div class="stats-label">总次数</div>
              </el-card>
            </el-col>
            <el-col :span="6">
              <el-card shadow="never" class="stats-card">
                <div class="stats-main"><i class="el-icon-s-check stats-icon"></i>{{ historyStats.graded }}</div>
                <div class="stats-label">已评分</div>
              </el-card>
            </el-col>
            <el-col :span="6">
              <el-card shadow="never" class="stats-card">
                <div class="stats-circle">
                  <el-progress type="circle" :percentage="historyStats.avg || 0" :width="80" :stroke-width="8" :color="scoreColor(historyStats.avg || 0)" :format="progressFormat" />
                </div>
                <div class="stats-label">平均分</div>
              </el-card>
            </el-col>
            <el-col :span="6">
              <el-card shadow="never" class="stats-card">
                <div class="stats-circle">
                  <el-progress type="circle" :percentage="historyStats.max || 0" :width="80" :stroke-width="8" :color="scoreColor(historyStats.max || 0)" :format="progressFormat" />
                </div>
                <div class="stats-label">最高分</div>
              </el-card>
            </el-col>
          </el-row>
        </div>

        <el-table :data="practiceHistory" size="medium" style="width:100%">
          <el-table-column label="时间" width="180">
            <template v-slot="{ row }">{{ formatDate(row.created_at) }}</template>
          </el-table-column>
          <el-table-column label="范围" width="160">
            <template v-slot="{ row }">{{ row.range_min }} - {{ row.range_max }}</template>
          </el-table-column>
          <el-table-column label="题目数量" width="120">
            <template v-slot="{ row }">{{ getCount(row.equations) }}</template>
          </el-table-column>
          <el-table-column label="得分" width="120" align="right">
            <template v-slot="{ row }">
              <span :style="{ color: scoreColor(row.score || 0), fontWeight: 700 }">{{ row.score != null ? row.score : '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="180" align="center">
            <template v-slot="{ row }">
              <el-button type="text" @click="viewPractice(row)">查看</el-button>
              <el-button type="text" @click="redoPractice(row)">重做</el-button>
            </template>
          </el-table-column>
        </el-table>

        <el-dialog title="练习记录详情" :visible.sync="historyDialog" width="60%">
          <div style="margin-bottom:8px;color:#909399">时间：{{ historyMeta.time }}，范围：{{ historyMeta.range }}，题目数量：{{ historyMeta.count }}，得分：{{ historyMeta.scoreText }}</div>
          <div class="scroll-area">
            <el-row :gutter="12" class="equations-grid">
              <el-col v-for="(eq, idx) in historyEquations" :key="idx" :span="4">
                <el-card class="equation-card" shadow="never" :class="{ 'answered-card': historyAnswersMap[idx] && historyAnswersMap[idx] !== '' }">
                  <div class="equation-text">
                    <span>{{ eq.a }}</span><span class="op">{{ eq.op }}</span><span>{{ eq.b }}</span><span>=</span>
                  </div>
                  <div style="height:24px; line-height:24px;">
                    <template v-if="historyAnswersMap[idx] && historyAnswersMap[idx] !== ''">
                      <span style="color:#67c23a;font-weight:700">{{ historyAnswersMap[idx] }}</span>
                    </template>
                    <template v-else>
                      <el-tag type="danger" size="mini">未答</el-tag>
                    </template>
                  </div>
                </el-card>
              </el-col>
            </el-row>
          </div>
          <span slot="footer" class="dialog-footer">
            <el-button @click="historyDialog=false">关闭</el-button>
          </span>
        </el-dialog>
      </div>
    </el-card>
  </div>
</template>

<script>
import { createPractice, submitPractice } from '@/utils/api/practice'

export default {
  name: 'StudentPracticeView',
  data() {
    return {
      range: { min: 0, max: 100 },
      opMode: 'mixed',
      count: 20,
      practiceId: null,
      equations: [],
      answers: [],
      scoreDialog: false,
      score: 0,
      correct: 0,
      showHistory: false,
      practiceHistory: [],
      historyDialog: false,
      historyEquations: [],
      historyAnswersMap: {},
      historyMeta: { time: '', range: '', count: 0, scoreText: '' }
    }
  },
  computed: {
    maxGeneratable() {
      const rmin = Math.max(0, Math.min(100, Number(this.range.min) || 0))
      const rmax = Math.max(rmin + 1, Math.min(100, Number(this.range.max) || 100))
      let countPlus = 0
      let countMinus = 0
      for (let a = rmin; a <= rmax; a++) {
        const bminPlus = Math.max(rmin, rmin - a)
        const bmaxPlus = Math.min(rmax, rmax - a)
        if (bmaxPlus >= bminPlus) countPlus += (bmaxPlus - bminPlus + 1)
        const bminMinus = Math.max(rmin, a - rmax)
        const bmaxMinus = Math.min(rmax, a - rmin)
        if (bmaxMinus >= bminMinus) countMinus += (bmaxMinus - bminMinus + 1)
      }
      if (this.opMode === 'plus') return countPlus
      if (this.opMode === 'minus') return countMinus
      return countPlus + countMinus
    }
    ,
    historyStats() {
      const rows = Array.isArray(this.practiceHistory) ? this.practiceHistory : []
      const gradedRows = rows.filter(r => r && (r.status === 'graded' || r.score != null))
      const scores = gradedRows
        .map(r => Number(r.score))
        .filter(s => !isNaN(s))
      const total = rows.length
      const graded = gradedRows.length
      const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null
      const max = scores.length ? Math.max(...scores) : null
      return { total, graded, avg, max }
    }
  },
  methods: {
    async toggleHistory() { this.showHistory = !this.showHistory; if (this.showHistory) await this.loadHistory() },
    async loadHistory() {
      try {
        const sidRaw = (this.$store.state.auth && this.$store.state.auth.user && this.$store.state.auth.user.id) || (this.$store.state.currentStudent && this.$store.state.currentStudent.id)
        const sid = Number(sidRaw)
        if (!sid) return
        const { listPractices } = await import('@/utils/api/practice')
        const rows = await listPractices({ studentId: sid })
        this.practiceHistory = Array.isArray(rows) ? rows : []
      } catch (_) {}
    },
    async create() {
      const sidRaw = (this.$store.state.auth && this.$store.state.auth.user && this.$store.state.auth.user.id) || (this.$store.state.currentStudent && this.$store.state.currentStudent.id)
      const sid = Number(sidRaw)
      if (!sid) { this.$message.error('未检测到学生登录'); return }
      const desired = Math.min(Number(this.count) || 0, this.maxGeneratable)
      if (desired <= 0) { this.$message.warning('请输入有效数量'); return }
      try {
        const ret = await createPractice({ studentId: sid, min: this.range.min, max: this.range.max, count: desired, op: this.opMode })
        this.practiceId = ret.id
        this.equations = ret.equations || []
        this.answers = Array(this.equations.length).fill('')
      } catch (e) {
        this.$message.error(e.message || '抽题失败')
      }
    },
    clear() { this.equations = []; this.answers = []; this.practiceId = null },
    async submit() {
      if (!this.practiceId) { this.$message.warning('请先抽题'); return }
      try {
        const payload = this.answers.map((v, i) => ({ index: i, value: v }))
        const ret = await submitPractice({ id: this.practiceId, answers: payload })
        this.score = ret.score
        this.correct = ret.correct
        this.scoreDialog = true
        await this.loadHistory()
      } catch (e) {
        this.$message.error(e.message || '提交失败')
      }
    },
    async viewPractice(row) {
      try {
        const { getPractice } = await import('@/utils/api/practice')
        const detail = await getPractice(row.id)
        let eqs = []
        let answersArr = []
        try { eqs = Array.isArray(detail.equations) ? detail.equations : JSON.parse(detail.equations || '[]') } catch (_) { eqs = [] }
        try { answersArr = Array.isArray(detail.answers) ? detail.answers : JSON.parse(detail.answers || '[]') } catch (_) { answersArr = [] }
        const map = {}
        (answersArr || []).forEach(a => { if (a && a.index != null) map[Number(a.index)] = a.value != null ? String(a.value) : '' })
        this.historyEquations = eqs
        this.historyAnswersMap = map
        const count = Array.isArray(eqs) ? eqs.length : 0
        const scoreText = detail.score != null ? String(detail.score) : '—'
        this.historyMeta = {
          time: this.formatDate(detail.created_at),
          range: `${detail.range_min} - ${detail.range_max}`,
          count,
          scoreText
        }
        this.historyDialog = true
      } catch (e) {
        this.$message.error(e.message || '加载详情失败')
      }
    },
    async redoPractice(row) {
      this.showHistory = false
      this.range = { min: row.range_min, max: row.range_max }
      this.opMode = row.op_mode || this.opMode
      this.count = this.getCount(row.equations)
      await this.create()
    },
    focusNext(idx) {
      const next = idx + 1
      if (next < this.answers.length) {
        const inputs = this.$el.querySelectorAll('.equation-card input')
        if (inputs && inputs[next] && inputs[next].focus) inputs[next].focus()
      }
    },
    scoreColor(s) { if (s >= 90) return '#67c23a'; if (s >= 60) return '#E6A23C'; return '#F56C6C' },
    getCount(eqs) { try { const arr = Array.isArray(eqs) ? eqs : JSON.parse(eqs || '[]'); return Array.isArray(arr) ? arr.length : 0 } catch (_) { return 0 } }
    ,
    formatDate(val) {
      if (!val) return ''
      const d = typeof val === 'number' ? new Date(val) : new Date(val)
      if (isNaN(d.getTime())) return String(val)
      const pad = n => String(n).padStart(2, '0')
      const Y = d.getFullYear()
      const M = pad(d.getMonth() + 1)
      const D = pad(d.getDate())
      const h = pad(d.getHours())
      const m = pad(d.getMinutes())
      const s = pad(d.getSeconds())
      return `${Y}-${M}-${D} ${h}:${m}:${s}`
    }
    ,
    progressFormat(p) { return p == null ? '—' : String(Math.round(p)) }
  }
}
</script>

<style scoped>
.practice-page { padding: 20px; }
.scroll-area { max-height: 420px; overflow-y: auto; padding-right: 6px; }
.equations-grid { margin-top: 10px; }
.equation-card { text-align: center; padding: 8px 8px 4px; margin-bottom: 12px; }
.equation-text { margin-bottom: 6px; font-size: 16px; }
.equation-text .op { margin: 0 6px; }
.equation-card.answered-card { background: #f0fff4; }
.action-bar { margin-top: 8px; }
.action-bar .el-button { margin-right: 8px; }
.record-header { margin: 8px 0 12px; }
.stats-card { text-align: center; }
.stats-main { font-size: 28px; font-weight: 700; line-height: 34px; }
.stats-label { color: #909399; margin-top: 6px; }
.stats-icon { margin-right: 6px; color: #67c23a; }
.stats-circle { display: flex; align-items: center; justify-content: center; height: 90px; }
</style>