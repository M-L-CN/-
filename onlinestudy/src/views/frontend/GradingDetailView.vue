<template>
  <div class="grading-detail-page">
    <el-card class="box-card" shadow="hover">
      <div slot="header" class="clearfix">
        <span>批改作业</span>
        <span v-if="exercise" style="margin-left:12px;color:#606266">{{ exercise.name }}</span>
        <span v-if="answerMeta" style="margin-left:12px;color:#909399">学生：{{ answerMeta.student_name }}（{{ answerMeta.class_name || answerMeta.class_id }}）</span>
      </div>

      <div v-if="exercise && answers" class="summary">
        <el-descriptions :column="3" border>
          <el-descriptions-item label="题目数量">{{ exercise.equations.length }}</el-descriptions-item>
          <el-descriptions-item label="答题耗时">{{ formatDuration(answerMeta && answerMeta.duration_seconds) }}</el-descriptions-item>
          <el-descriptions-item label="当前正确数">{{ correctCount }} / {{ exercise.equations.length }}</el-descriptions-item>
        </el-descriptions>
      </div>

      <div v-if="exercise" class="scroll-area" style="max-height: none; overflow: visible;">
        <el-row :gutter="12" class="equations-grid">
          <el-col v-for="(eq, idx) in exercise.equations" :key="idx" :span="6">
            <el-card class="equation-card" shadow="never">
              <div class="equation-text">
                <span>{{ eq.a }}</span>
                <span class="op">{{ eq.op }}</span>
                <span>{{ eq.b }}</span>
                <span>=</span>
                <span class="answer">{{ getStudentAnswer(idx) }}</span>
              </div>
              <div class="result-area">
                <el-tag :type="isCorrect(idx) ? 'success' : 'danger'" size="mini">
                  {{ isCorrect(idx) ? '正确' : '错误' }}
                </el-tag>
                <span v-if="!isCorrect(idx)" class="correct">正确答案：{{ eq.result }}</span>
              </div>
            </el-card>
          </el-col>
        </el-row>
      </div>

      <div class="actions">
        <el-button size="mini" @click="$router.back()">返回</el-button>
        <el-button size="mini" type="primary" :loading="grading" @click="confirmGrade">确认批改</el-button>
      </div>
    </el-card>

    <el-dialog title="批改结果" :visible.sync="scoreDialogVisible" width="30%">
      <div style="text-align:center;padding:12px 0;">
        <div style="font-size:36px;font-weight:700;" :style="{ color: scoreColor() }">{{ gradedScore }}</div>
        <div style="margin-top:8px;color:#909399">分数</div>
      </div>
      <span slot="footer" class="dialog-footer">
        <el-button @click="closeScoreDialog(false)">关闭</el-button>
        <el-button type="primary" @click="closeScoreDialog(true)">返回班级详情</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
import { getExercise } from '@/utils/api/exercises'
import { getSavedAnswers, gradeAnswers } from '@/utils/api/answers'

export default {
  name: 'GradingDetailView',
  data() {
    return {
      exercise: null,
      answers: [], // [{index, value}]
      grading: false,
      answerMeta: null,
      scoreDialogVisible: false,
      gradedScore: null,
      gradedClassId: null
    }
  },
  async created() {
    const exId = Number(this.$route.params.exerciseId)
    const studentId = Number(this.$route.params.studentId)
    await this.loadData(exId, studentId)
  },
  methods: {
    async loadData(exId, studentId) {
      try {
        const ex = await getExercise(exId)
        const eqs = (() => { try { return Array.isArray(ex.equations) ? ex.equations : JSON.parse(ex.equations) } catch (_) { return [] } })()
        this.exercise = { id: ex.id, name: ex.name, equations: eqs }
        const saved = await getSavedAnswers({ studentId, exerciseSetId: exId })
        const arr = (() => { try { return Array.isArray(saved.answers) ? saved.answers : JSON.parse(saved.answers || '[]') } catch (_) { return [] } })()
        this.answers = arr
        this.answerMeta = saved || null
      } catch (e) {
        this.$message.error(e.message || '加载批改数据失败')
      }
    },
    getStudentAnswer(idx) {
      const a = this.answers && this.answers.find(x => Number(x.index) === idx)
      return a ? String(a.value || '') : ''
    },
    isCorrect(idx) {
      const eq = this.exercise.equations[idx]
      const val = this.getStudentAnswer(idx)
      if (val === '') return false
      return Number(val) === Number(eq.result)
    },
    async confirmGrade() {
      if (!this.exercise || !this.answerMeta) return
      this.grading = true
      try {
        const res = await gradeAnswers({ exerciseSetId: this.exercise.id, studentId: this.answerMeta.student_id })
        this.gradedScore = Number(res && res.score != null ? res.score : 0)
        this.gradedClassId = this.answerMeta.class_id != null ? String(this.answerMeta.class_id) : null
        this.scoreDialogVisible = true
      } catch (e) {
        this.$message.error(e.message || '批改失败')
      } finally {
        this.grading = false
      }
    },
    scoreColor() {
      const s = Number(this.gradedScore || 0)
      if (s >= 90) return '#67c23a'
      if (s >= 60) return '#E6A23C'
      return '#F56C6C'
    },
    closeScoreDialog(goClass) {
      this.scoreDialogVisible = false
      const cid = this.gradedClassId
      if (goClass && cid) this.$router.push(`/grading/${this.exercise.id}/class/${cid}`)
      else this.$router.push('/grading')
    },
    formatDuration(sec) {
      const s = Number(sec || 0)
      const h = Math.floor(s / 3600)
      const m = Math.floor((s % 3600) / 60)
      const ss = s % 60
      const pad = n => String(n).padStart(2, '0')
      if (!s) return '—'
      return (h > 0 ? `${pad(h)}:` : '') + `${pad(m)}:${pad(ss)}`
    }
  },
  computed: {
    correctCount() {
      if (!this.exercise || !this.answers) return 0
      return this.exercise.equations.reduce((acc, _, idx) => acc + (this.isCorrect(idx) ? 1 : 0), 0)
    }
  }
}
</script>

<style scoped>
.grading-detail-page { padding: 20px; }
.scroll-area { max-height: 480px; overflow-y: auto; padding-right: 6px; }
.equations-grid { margin-top: 10px; }
.equation-card { text-align: center; padding: 8px 8px 4px; margin-bottom: 12px; }
.equation-text { margin-bottom: 6px; font-size: 16px; }
.equation-text .op { margin: 0 6px; }
.result-area { margin-top: 6px; }
.correct { margin-left: 6px; color: #909399; font-size: 12px; }
.actions { margin-top: 12px; display: flex; gap: 8px; }
</style>