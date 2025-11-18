<template>
  <div class="exercise-answer-page">
    <el-card class="box-card" shadow="hover">
      <div slot="header" class="clearfix">
        <span>作答页面</span>
        <span v-if="exercise" style="margin-left:12px;color:#606266">{{ exercise.name }}</span>
      </div>

      <div v-if="exercise" class="answer-header">
        <div class="answer-meta">
          <span class="progress-text">题目总数：{{ exercise.equations.length }}</span>
          <span class="progress-text">已作答：{{ answeredCount }} / {{ exercise.equations.length }}</span>
          <span class="progress-text">用时：{{ elapsedText }}</span>
        </div>
        <div class="answer-progress">
          <el-progress 
            :percentage="answerProgress" 
            :text-inside="true" 
            :stroke-width="18"
            :format="percent => `${percent}%`"
          />
        </div>
        <div class="answer-actions">
          <el-button size="mini" type="success" :disabled="!exercise || exercise.equations.length === 0" @click="submitAnswers">提交作业</el-button>
          <el-button size="mini" @click="goBack">返回</el-button>
        </div>
      </div>

      <div v-if="exercise" class="scroll-area">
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
                @keyup.enter.native="handleEnterOnAnswer(idx)"
              />
            </el-card>
          </el-col>
        </el-row>
      </div>

      <el-pagination
        v-if="exercise && exercise.equations.length"
        class="pager"
        background
        layout="prev, pager, next"
        :total="exercise.equations.length"
        :page-size="36"
        :current-page="answerCurrentPage"
        @current-change="handleAnswerPageChange"
      />
    </el-card>
  </div>
</template>

<script>
import { getExercise } from '@/utils/api/exercises'
import { saveAnswerProgress, submitAnswers as apiSubmitAnswers, getSavedAnswers } from '@/utils/api/answers'

export default {
  name: 'ExerciseAnswerView',
  data() {
    return {
      exercise: null,
      workingAnswers: [],
      answerCurrentPage: 1,
      elapsedSeconds: 0,
      timerId: null
    }
  },
  created() {
    this.loadExercise()
    this.timerId = setInterval(() => { this.elapsedSeconds++ }, 1000)
  },
  beforeDestroy() {
    if (this.timerId) clearInterval(this.timerId)
  },
  methods: {
    parseEquations(val) {
      if (Array.isArray(val)) return val
      if (val && typeof val === 'object') return val
      if (typeof val === 'string') {
        try { const j = JSON.parse(val); return Array.isArray(j) ? j : [] } catch (_) { return [] }
      }
      return []
    },
    parseSaved(val, length) {
      // 支持 JSON 字符串或对象数组 [{index, value}]
      let arr = []
      if (!val) return Array(length).fill('')
      if (typeof val === 'string') {
        try { const j = JSON.parse(val); arr = Array.isArray(j) ? j : [] } catch (_) { arr = [] }
      } else if (Array.isArray(val)) {
        arr = val
      } else if (typeof val === 'object') {
        try { arr = Array.isArray(val) ? val : [] } catch (_) { arr = [] }
      }
      const res = Array(length).fill('')
      arr.forEach(item => {
        if (!item) return
        const idx = Number(item.index)
        const val = item.value != null ? String(item.value) : ''
        if (!isNaN(idx) && idx >= 0 && idx < length) res[idx] = val
      })
      return res
    },
    async loadExercise() {
      try {
        const id = Number(this.$route.params.id)
        if (!id) return
        const data = await getExercise(id)
        const ex = {
          id: data.id,
          name: data.name,
          range: { min: data.range_min, max: data.range_max },
          equations: this.parseEquations(data.equations)
        }
        this.exercise = ex
        const len = ex.equations.length
        // 预取已保存答案
        const sid = (this.$store.state.currentStudent && this.$store.state.currentStudent.id) || null
        let saved = null
        try {
          saved = await getSavedAnswers({ studentId: sid, exerciseSetId: id })
        } catch (_) { saved = null }
        this.workingAnswers = this.parseSaved(saved && saved.answers, len)
        this.elapsedSeconds = saved && saved.duration_seconds != null ? Number(saved.duration_seconds) || 0 : 0
        this.answerCurrentPage = 1
      } catch (e) {
        this.$message.error('加载作业失败：' + e.message)
      }
    },
    handleAnswerPageChange(page) {
      this.answerCurrentPage = page
    },
    handleEnterOnAnswer(localIdx) {
      if (!this.exercise) return
      const inputs = this.$refs.ansInput || []
      const isArray = Array.isArray(inputs)
      const pageSize = 36
      const globalIdx = this.answerPageStart + Number(localIdx)
      const nextGlobal = globalIdx + 1
      const total = this.exercise.equations.length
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
    submitAnswers() {
      if (!this.exercise) return
      const sid = (this.$store.state.currentStudent && this.$store.state.currentStudent.id) || null
      const answers = this.exercise.equations.map((eq, i) => ({ index: i, value: this.workingAnswers[i] }))
      apiSubmitAnswers({ studentId: sid, exerciseSetId: this.exercise.id, answers, durationSeconds: this.elapsedSeconds })
        .then(() => {
          this.$message.success('提交成功，等待老师批改')
          this.$router.push('/exercise')
        })
        .catch(e => {
          this.$message.error(e.message || '提交失败')
        })
    }
    ,
    async goBack() {
      try {
        await this.$confirm('是否保存当前做题进度（状态仍为未提交）？', '提示', { type: 'warning' })
        const sid = (this.$store.state.currentStudent && this.$store.state.currentStudent.id) || null
        const answers = this.exercise.equations.map((eq, i) => ({ index: i, value: this.workingAnswers[i] }))
        await saveAnswerProgress({ studentId: sid, exerciseSetId: this.exercise.id, answers, durationSeconds: this.elapsedSeconds })
        this.$message.success('进度已保存')
      } catch (e) {
        if (e !== 'cancel') this.$message.error(e.message || '保存失败')
      } finally {
        this.$router.back()
      }
    }
  },
  computed: {
    answeredCount() {
      if (!this.exercise) return 0
      return this.workingAnswers.filter(a => a !== '' && a !== null && a !== undefined).length
    },
    answerPageStart() {
      return (this.answerCurrentPage - 1) * 36
    },
    answerPageSlice() {
      if (!this.exercise) return []
      return this.exercise.equations.slice(this.answerPageStart, this.answerPageStart + 36)
    },
    answerProgress() {
      if (!this.exercise) return 0
      const total = this.exercise.equations.length
      if (!total) return 0
      return Math.round((this.answeredCount / total) * 100)
    },
    elapsedText() {
      const s = this.elapsedSeconds || 0
      const h = Math.floor(s / 3600)
      const m = Math.floor((s % 3600) / 60)
      const sec = s % 60
      const pad = n => String(n).padStart(2, '0')
      return (h > 0 ? `${pad(h)}:` : '') + `${pad(m)}:${pad(sec)}`
    }
  }
}
</script>

<style scoped>
.exercise-answer-page { padding: 20px; }
.progress-text { color: #606266; }
.answer-header { margin-bottom: 12px; }
.answer-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.answer-progress { max-width: 520px; width: 100%; margin: 8px 0 12px; }
.answer-actions { display: flex; gap: 12px; }
.scroll-area { max-height: 420px; overflow-y: auto; padding-right: 6px; }
.equations-grid { margin-top: 10px; }
.equation-card { text-align: center; padding: 8px 8px 4px; margin-bottom: 12px; }
.equation-text { margin-bottom: 6px; font-size: 16px; }
.equation-text .op { margin: 0 6px; }
.result-area { margin-top: 6px; }
.correct { margin-left: 6px; color: #909399; font-size: 12px; }
.pager { margin-top: 10px; text-align: right; }
</style>