<template>
  <div class="exercise-page">
    <el-card class="box-card" shadow="hover">
      <div slot="header" class="clearfix">
        <span>学生在线做题</span>
      </div>

      <!-- 通知区域（接收作业发布、截止预警） -->
      <div class="notice-area">
        <el-alert
          v-for="n in pageNotifications"
          :key="n.id"
          :title="n.title + ' - ' + n.time"
          :type="n.type === 'publish' ? 'success' : (n.type === 'deadline_soon' ? 'warning' : 'info')"
          :closable="false"
          show-icon
          class="notice-item"
        >
          <template #description>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span>{{ n.message }}</span>
              <el-button v-if="n.type === 'deadline' || n.type === 'deadline_soon'" type="primary" size="mini" @click="openDeadlineDetails(n)">查看答题详情</el-button>
            </div>
          </template>
        </el-alert>
      </div>

      <!-- 老师发布的作业列表（按学生班级过滤） -->
      <el-divider content-position="left">老师发布的作业</el-divider>
      <el-table :data="assignedListSlice" class="assigned-table" style="width: 100%">
        <el-table-column prop="name" label="作业名称" min-width="180" />
        <el-table-column label="题目数量" min-width="100">
          <template v-slot="{ row }">
            <el-tag size="medium">{{ row.quantity }}题</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="数值范围" min-width="140">
          <template v-slot="{ row }">
            <span>{{ row.range.min }} - {{ row.range.max }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="teacherName" label="发布教师" min-width="100" />
        <el-table-column prop="publishTime" label="下发时间" min-width="160" />
        <el-table-column prop="deadline" label="截止时间" min-width="160" />
        <el-table-column label="操作" min-width="200">
          <template v-slot="{ row }">
            <el-button type="primary" size="mini" @click="viewAssignedDetail(row)">查看详情</el-button>
            <el-button 
              type="success" 
              size="mini" 
              style="margin-left:8px" 
              :disabled="isActionDisabled(row)" 
              @click="handleAction(row)"
            >{{ getActionLabel(row) }}</el-button>
          </template>
        </el-table-column>
        <el-table-column label="倒计时" min-width="120">
          <template v-slot="{ row }">
            <span :class="{ 'deadline-over': isOverdueByTs(row) }">{{ formatCountdown(row) }}</span>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-if="assignedExercises && assignedExercises.length"
        class="pager"
        background
        layout="prev, pager, next"
        :total="assignedExercises.length"
        :page-size="8"
        :current-page="assignedListPage"
        @current-change="handleAssignedListPageChange"
      />

      <!-- 历史答题（已批改、待批改、未提交） -->
      <el-divider content-position="left">历史答题</el-divider>
      <el-tabs v-model="historyTab">
        <el-tab-pane label="已批改" name="graded">
          <el-table :data="gradedSubmissions" style="width: 100%">
            <el-table-column prop="exerciseName" label="作业名称" width="220" />
            <el-table-column prop="submittedAt" label="提交时间" width="180" />
            <el-table-column label="成绩" width="120">
              <template v-slot="{ row }">
                <span style="color:#67c23a;font-weight:600;">{{ row.score }}</span>
              </template>
            </el-table-column>
            <el-table-column label="正确/总数" width="120">
              <template v-slot="{ row }">
                <span>{{ row.detail.correct }}/{{ row.detail.total }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160">
              <template v-slot="{ row }">
                <el-button size="mini" @click="viewSubmissionDetail(row)">查看详情</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="待批改" name="pending">
          <el-table :data="pendingSubmissions" style="width: 100%">
            <el-table-column prop="exerciseName" label="作业名称" width="220" />
            <el-table-column prop="submittedAt" label="提交时间" width="180" />
            <el-table-column label="正确/总数" width="120">
              <template v-slot="{ row }">
                <span>{{ row.detail.correct }}/{{ row.detail.total }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160">
              <template v-slot="{ row }">
                <el-button size="mini" @click="viewSubmissionDetail(row)">查看详情</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="未提交" name="not">
          <el-table :data="notSubmittedExercises" style="width: 100%">
            <el-table-column prop="name" label="作业名称" width="220" />
            <el-table-column prop="deadline" label="截止时间" width="180" />
            <el-table-column label="状态" width="160">
              <template v-slot="{ row }">
                <el-tag :type="isOverdue(row) ? 'danger' : 'warning'">{{ isOverdue(row) ? '已过期' : '待提交' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160">
              <template v-slot="{ row }">
                <el-button size="mini" @click="viewAssignedDetail(row)">查看详情</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>

      <!-- 详情对话框：作业与提交 -->
      <el-dialog title="详情" :visible.sync="detailDialogVisible" width="60%">
        <div v-if="detailData">
          <el-descriptions :column="3" border>
            <el-descriptions-item label="作业名称">{{ detailData.name || detailData.exerciseName }}</el-descriptions-item>
            <el-descriptions-item label="题目数量">{{ detailData.quantity || (detailData.detail && detailData.detail.total) }}</el-descriptions-item>
            <el-descriptions-item label="数值范围" v-if="detailData.range">{{ detailData.range.min }} - {{ detailData.range.max }}</el-descriptions-item>
            <el-descriptions-item label="下发时间" v-if="detailData.publishTime">{{ detailData.publishTime }}</el-descriptions-item>
            <el-descriptions-item label="截止时间" v-if="detailData.deadline">{{ detailData.deadline }}</el-descriptions-item>
            <el-descriptions-item label="提交时间" v-if="detailData.submittedAt">{{ detailData.submittedAt }}</el-descriptions-item>
            <el-descriptions-item label="成绩" v-if="detailData.score !== undefined">
              <span style="color:#67c23a;font-weight:600;">{{ detailData.score }}</span>
            </el-descriptions-item>
          </el-descriptions>
          <div class="preview-area" style="margin-top:12px;">
            <el-row :gutter="12" class="equations-grid">
              <el-col v-for="(eq, idx) in (detailData.equations || [])" :key="idx" :span="4">
                <el-card :class="['equation-card', getDetailStudentAnswer(idx) !== '' ? 'answered-card' : 'unanswered-card']" shadow="never">
                  <div class="equation-text">
                    <span>{{ eq.a }}</span>
                    <span class="op">{{ eq.op }}</span>
                    <span>{{ eq.b }}</span>
                    <span>=</span>
                    <span v-if="getDetailStudentAnswer(idx) !== ''" class="answer">{{ getDetailStudentAnswer(idx) }}</span>
                    <el-tag v-else type="danger" size="mini">未答</el-tag>
                  </div>
                </el-card>
              </el-col>
            </el-row>
          </div>
        </div>
        <span slot="footer" class="dialog-footer">
          <el-button @click="detailDialogVisible = false">关闭</el-button>
        </span>
      </el-dialog>

      

      <!-- 作答面板 -->
      <el-divider v-if="selectedExercise" content-position="left">当前作答</el-divider>
      <div v-if="selectedExercise" class="answer-panel">
        <div class="answer-header">
          <span class="progress-text">作业：{{ selectedExercise.name }}</span>
          <span style="margin-left:12px">已作答：{{ answeredCount }} / {{ selectedExercise.equations.length }}</span>
          <el-progress 
            :percentage="answerProgress" 
            :text-inside="true" 
            :stroke-width="18"
            :format="percent => `${percent}%`"
            style="width: 300px; margin-left: 10px"
          />
          <div class="answer-actions">
            <el-button size="mini" type="success" :disabled="selectedExercise.equations.length === 0" @click="submitAnswers">提交作业</el-button>
          </div>
        </div>

        <div class="scroll-area">
          <el-row :gutter="12" class="equations-grid">
            <el-col v-for="(eq, idx) in answerPageSlice" :key="answerPageStart + idx" :span="4">
              <el-card class="equation-card" shadow="never">
                <div class="equation-text">
                  <span>{{ eq.a }}</span>
                  <span class="op">{{ eq.op }}</span>
                  <span>{{ eq.b }}</span>
                  <span>=</span>
                </div>
                <el-input
                  v-model="workingAnswers[answerPageStart + idx]"
                  size="small"
                  placeholder="答案"
                  ref="ansInput"
                  @keyup.enter.native="handleEnterOnPanel(idx)"
                />
              </el-card>
            </el-col>
          </el-row>
        </div>

        <el-pagination
          v-if="selectedExercise && selectedExercise.equations.length"
          class="pager"
          background
          layout="prev, pager, next"
          :total="selectedExercise.equations.length"
          :page-size="36"
          :current-page="answerCurrentPage"
          @current-change="handleAnswerPageChange"
        />
      </div>
    </el-card>
  </div>
</template>

<script>
import { listAssignedExercises, getExercise } from '@/utils/api/exercises'
import { getSavedAnswers, listStudentAnswers } from '@/utils/api/answers'

export default {
  name: 'ExerciseView',
  data() {
    return {
      historyTab: 'graded',
      detailDialogVisible: false,
      detailData: null,
      detailAnswers: [],
      selectedExercise: null,
      workingAnswers: [],
      answerCurrentPage: 1,
      assignedExercisesData: [],
      assignedListPage: 1,
      studentAnswersRecords: [],
      savedAnswerStatuses: {},
      nowTs: Date.now(),
      countdownTimer: null
    }
  },
  created() {
    this.loadAssigned()
    this.loadStudentAnswers()
    this.countdownTimer = setInterval(() => { this.nowTs = Date.now() }, 1000)
  },
  beforeDestroy() {
    if (this.countdownTimer) clearInterval(this.countdownTimer)
  },
  methods: {
    // 解析后端返回的时间为时间戳，兼容 'YYYY-MM-DD HH:mm:ss' 与 ISO 字符串
    parseTs(val) {
      if (!val) return null
      if (typeof val === 'number') return val
      if (val instanceof Date) return val.getTime()
      if (typeof val === 'string') {
        // 将空格替换为 T，提升在各浏览器中的解析兼容性
        const iso = val.replace(' ', 'T')
        const dt = new Date(iso)
        const ts = dt.getTime()
        if (!isNaN(ts)) return ts
        const parsed = Date.parse(iso)
        return isNaN(parsed) ? null : parsed
      }
      return null
    },
    parseEquations(val) {
      if (Array.isArray(val)) return val
      if (val && typeof val === 'object') return val
      if (typeof val === 'string') {
        try { const j = JSON.parse(val); return Array.isArray(j) ? j : [] } catch (_) { return [] }
      }
      return []
    },
    async loadAssigned() {
      try {
        const sid = (this.$store.state.currentStudent && this.$store.state.currentStudent.id)
        if (!sid) return
        const rows = await listAssignedExercises(sid)
        const mapped = (rows || []).map(r => ({
          id: r.exercise_set_id,
          name: r.name,
          quantity: r.quantity,
          range: { min: r.range_min, max: r.range_max },
          publishTime: r.publish_time ? new Date(r.publish_time).toLocaleString() : '',
          deadline: r.deadline ? new Date(this.parseTs(r.deadline)).toLocaleString() : '',
          deadlineTs: this.parseTs(r.deadline),
          status: r.status,
          teacherName: r.teacher_name || '未知教师',
          equations: this.parseEquations(r.equations)
        }))
        this.assignedExercisesData = mapped
        const tasks = mapped.map(async ex => {
          try {
            const saved = await getSavedAnswers({ studentId: sid, exerciseSetId: ex.id })
            if (saved && saved.status) this.$set(this.savedAnswerStatuses, ex.id, String(saved.status))
          } catch (_) {}
        })
        await Promise.all(tasks)
      } catch (e) {
        // 静默失败，保留本地占位
      }
    },
    isOverdueByTs(row) {
      const ts = row && row.deadlineTs
      return !ts ? false : (this.nowTs >= ts)
    },
    formatCountdown(row) {
      const ts = row && row.deadlineTs
      if (!ts || isNaN(ts)) return '—'
      const diff = ts - (this.nowTs || Date.now())
      if (diff <= 0) return '已截止'
      const totalSec = Math.floor(diff / 1000)
      const d = Math.floor(totalSec / 86400)
      const h = Math.floor((totalSec % 86400) / 3600)
      const m = Math.floor((totalSec % 3600) / 60)
      const s = totalSec % 60
      const pad = n => String(n).padStart(2, '0')
      return (d > 0 ? `${d}天 ` : '') + `${pad(h)}:${pad(m)}:${pad(s)}`
    },
    async viewAssignedDetail(ex) {
      this.detailData = ex
      const sid = (this.$store.state.currentStudent && this.$store.state.currentStudent.id) || null
      try {
        const saved = await getSavedAnswers({ studentId: sid, exerciseSetId: ex.id })
        this.detailAnswers = this.parseAnswers(saved && saved.answers)
      } catch (_) {
        this.detailAnswers = []
      }
      this.detailDialogVisible = true
    },
    viewSubmissionDetail(sub) {
      this.detailData = sub
      this.detailDialogVisible = true
    },
    isOverdue(ex) {
      if (!ex.deadline) return false
      const ts = new Date(ex.deadline).getTime()
      return Date.now() > ts
    },
    openDeadlineDetails(n) {
      const exerciseId = n.payload && n.payload.exerciseId
      const ex = this.assignedExercises.find(e => e.id === exerciseId)
      if (!ex) {
        this.$message.warning('未找到作业详情')
        return
      }
      this.viewAssignedDetail(ex)
    },
    async loadStudentAnswers() {
      try {
        const sid = (this.$store.state.currentStudent && this.$store.state.currentStudent.id)
        if (!sid) return
        const rows = await listStudentAnswers({ studentId: sid })
        this.studentAnswersRecords = Array.isArray(rows) ? rows : []
      } catch (_) {
        this.studentAnswersRecords = []
      }
    },
    parseAnswers(val) {
      if (!val) return []
      if (typeof val === 'string') {
        try { const j = JSON.parse(val); return Array.isArray(j) ? j : [] } catch (_) { return [] }
      }
      if (Array.isArray(val)) return val
      return []
    },
    getDetailStudentAnswer(idx) {
      const a = this.detailAnswers && this.detailAnswers.find(x => Number(x.index) === idx)
      return a ? String(a.value || '') : ''
    },
    startAnswer(ex) {
      // 已截止则不允许作答
      if (this.isOverdueByTs(ex)) {
        this.$message.warning('该作业已截止，无法作答')
        return
      }
      // 跳转到独立作答页面
      this.$router.push(`/exercise/${ex.id}/answer`)
    },
    getActionLabel(row) {
      const s1 = row && row.status
      const s2 = this.savedAnswerStatuses[row && row.id]
      if (s1 === 'submitted' || s1 === 'graded' || s2 === 'submitted' || s2 === 'graded') return '查看'
      if (this.isOverdueByTs(row)) {
        if (s2 !== 'unsubmitted' && s1 !== 'submitted' && s1 !== 'graded') return '未作答'
      }
      if (s2 === 'unsubmitted') return '继续作答'
      return '去作答'
    },
    isActionDisabled(row) {
      const label = this.getActionLabel(row)
      if (label === '查看') return false
      return this.isOverdueByTs(row)
    },
    handleAction(row) {
      const label = this.getActionLabel(row)
      if (label === '查看') {
        this.viewAssignedDetail(row)
      } else {
        this.startAnswer(row)
      }
    },
    handleAnswerPageChange(page) {
      this.answerCurrentPage = page
    },
    handleEnterOnPanel(localIdx) {
      if (!this.selectedExercise) return
      const inputs = this.$refs.ansInput || []
      const isArray = Array.isArray(inputs)
      const pageSize = 36
      const globalIdx = this.answerPageStart + Number(localIdx)
      const nextGlobal = globalIdx + 1
      const total = this.selectedExercise.equations.length
      if (nextGlobal >= total) return
      const nextPage = Math.floor(nextGlobal / pageSize) + 1
      const currPage = this.answerCurrentPage
      if (nextPage === currPage) {
        if (isArray && inputs[localIdx + 1] && inputs[localIdx + 1].focus) inputs[localIdx + 1].focus()
      } else {
        this.answerCurrentPage = nextPage
        this.$nextTick(() => {
          const arr = this.$refs.ansInput || []
          if (Array.isArray(arr) && arr[0] && arr[0].focus) arr[0].focus()
        })
      }
    },
    checkOneAnswer(idx) {
      return
    },
    checkAllAnswers() {
      return
    },
    submitAnswers() {
      if (!this.selectedExercise) return
      const total = this.selectedExercise.equations.length
      const correct = this.selectedExercise.equations.reduce((acc, eq, i) => acc + (Number(this.workingAnswers[i]) === eq.result ? 1 : 0), 0)
      const score = Math.round((correct / total) * 100)
      const payload = {
        exerciseId: this.selectedExercise.id,
        exerciseName: this.selectedExercise.name,
        studentId: (this.$store.state.currentStudent && this.$store.state.currentStudent.id) || 'stu1',
        status: 'pending',
        score,
        submittedAt: new Date().toLocaleString(),
        detail: { correct, total }
      }
      if (this.$store) {
        this.$store.commit('ADD_STUDENT_SUBMISSION', payload)
      }
      this.$message.success('提交成功，等待老师批改')
      // 清空当前作答
      this.selectedExercise = null
      this.workingAnswers = []
      this.answerCurrentPage = 1
    }
  },
  computed: {
    currentStudent() {
      return this.$store.state.currentStudent || { classId: 'class1' }
    },
    pageNotifications() {
      const raw = (this.$store.state.notifications || []).filter(n => n.type === 'publish' || n.type === 'deadline' || n.type === 'deadline_soon')
      const seen = new Set()
      let publishAdded = false
      const result = []
      for (const n of raw) {
        const key = `${n.type}:${n.payload && n.payload.exerciseId || ''}`
        if (seen.has(key)) continue
        seen.add(key)
        if (n.type === 'publish') {
          if (publishAdded) continue
          publishAdded = true
          result.push(n)
          continue
        }
        result.push(n)
      }
      return result
    },
    assignedExercises() {
      // 优先使用后端拉取到的学生作业
      if (this.assignedExercisesData && this.assignedExercisesData.length) return this.assignedExercisesData
      // 回退到本地store（仅用于占位与调试）
      const all = this.$store.state.historyExercises || []
      return all.filter(ex => Array.isArray(ex.classes) && ex.classes.includes(this.currentStudent.classId))
    },
    assignedListSlice() {
      const list = this.assignedExercises || []
      const start = (this.assignedListPage - 1) * 8
      return list.slice(start, start + 8)
    },
    submissions() {
      return (this.studentAnswersRecords || []).map(r => ({
        exerciseId: r.id,
        exerciseName: r.name,
        status: r.status,
        score: r.score,
        submittedAt: r.status !== 'unsubmitted' ? r.date : '',
        detail: { correct: r.correctCount, total: r.totalCount }
      }))
    },
    gradedSubmissions() {
      return this.submissions.filter(s => s.status === 'graded')
    },
    pendingSubmissions() {
      return this.submissions.filter(s => s.status === 'submitted')
    },
    notSubmittedExercises() {
      const statusMap = new Map()
      ;(this.submissions || []).forEach(s => { statusMap.set(s.exerciseId, s.status) })
      return this.assignedExercises.filter(ex => {
        const st = statusMap.get(ex.id)
        return st !== 'submitted' && st !== 'graded'
      })
    },
    answeredCount() {
      if (!this.selectedExercise) return 0
      return this.workingAnswers.filter(a => a !== '' && a !== null && a !== undefined).length
    },
    answerPageStart() {
      return (this.answerCurrentPage - 1) * 36
    },
    answerPageSlice() {
      if (!this.selectedExercise) return []
      return this.selectedExercise.equations.slice(this.answerPageStart, this.answerPageStart + 36)
    },
    answerProgress() {
      if (!this.selectedExercise) return 0
      const total = this.selectedExercise.equations.length
      if (!total) return 0
      return Math.round((this.answeredCount / total) * 100)
    }
  }
}
</script>

<style scoped>
.exercise-page {
  padding: 20px;
}
.progress-row {
  margin-bottom: 8px;
  align-items: center;
}
.progress-text {
  color: #606266;
}
.scroll-area {
  max-height: 420px;
  overflow-y: auto;
  padding-right: 6px;
  -ms-overflow-style: none; /* IE and Edge */
  scrollbar-width: none; /* Firefox */
}
.scroll-area::-webkit-scrollbar {
  width: 0;
  height: 0;
}
.equations-grid {
  margin-top: 10px;
}
.equation-card {
  text-align: center;
  padding: 8px 8px 4px;
  margin-bottom: 12px;
}
.equation-text {
  margin-bottom: 6px;
  font-size: 16px;
}
.equation-text .op {
  margin: 0 6px;
}
.answer { color: #67c23a; font-weight: 700; margin-left: 4px; }
/* 对话框中的题目列表统一高度与对齐，避免不整齐 */
.preview-area .equation-card { height: 88px; display: flex; align-items: center; justify-content: center; }
.preview-area .equation-text { display: flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; }
.preview-area .equation-text .el-tag { vertical-align: middle; }
.answered-card { background-color: #f0f9eb; border-color: #e1f3d8; }
.unanswered-card { background-color: #fff; }
.result-area {
  margin-top: 6px;
}
.correct {
  margin-left: 6px;
  color: #909399;
  font-size: 12px;
}
.pager {
  margin-top: 10px;
  text-align: right;
}
.empty-hint {
  color: #909399;
}
.assigned-table .el-table__body-wrapper,
.assigned-table .el-table__header-wrapper {
  overflow-x: hidden !important;
}
.notice-area { margin-bottom: 12px; }
.notice-item { margin-bottom: 8px; }
.deadline-over { color: #F56C6C; font-weight: 600; }
</style>
    handleAssignedListPageChange(page) { this.assignedListPage = page },