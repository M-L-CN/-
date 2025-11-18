<template>
  <div class="grading-class-page">
    <el-card class="box-card" shadow="hover">
      <div slot="header" class="clearfix">
        <span>班级作答详情</span>
        <span v-if="headerInfo" style="margin-left:12px;color:#606266">习题：{{ headerInfo.exerciseName }}</span>
        <span v-if="headerInfo" style="margin-left:12px;color:#909399">班级：{{ headerInfo.className }}</span>
        <div style="float:right">
          <el-button size="mini" @click="$router.back()">返回</el-button>
          <el-button size="mini" @click="reload">刷新</el-button>
        </div>
      </div>

      <div class="summary">
        <el-card class="metric-card" shadow="never">
          <div class="metric-number">{{ submitted.length }}</div>
          <div class="metric-label">已作答</div>
        </el-card>
        <el-card class="metric-card" shadow="never">
          <div class="metric-number">{{ unsubmitted.length }}</div>
          <div class="metric-label">未作答</div>
        </el-card>
        <el-card class="metric-card" shadow="never">
          <div class="metric-number">{{ graded.length }}</div>
          <div class="metric-label">已批改</div>
        </el-card>
        <el-card class="metric-card" shadow="never">
          <div class="metric-number" :style="{ color: scoreColor(gradedStats.avg) }">{{ gradedStats.avg }}</div>
          <div class="metric-label">平均分</div>
        </el-card>
      </div>

      <div class="progress-line">
        <el-progress :percentage="classProgress" :stroke-width="10" style="width: 100%" />
      </div>

      <el-tabs v-model="tab" @tab-click="handleTabChange">
        <el-tab-pane label="已作答" name="submitted">
          <el-table :data="submitted" size="small" style="width:100%">
            <el-table-column prop="student_name" label="学生" width="180" />
            <el-table-column label="成绩" width="120">
              <template v-slot="{ row }">
                <span>{{ row.score != null ? row.score : '—' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160">
              <template v-slot="{ row }">
                <el-button size="mini" type="success" :disabled="row.status !== 'submitted'" @click="goGrade(row)">批改</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-if="!submitted.length" description="暂无已作答" />
        </el-tab-pane>

        <el-tab-pane label="未作答" name="unsubmitted">
          <el-table :data="unsubmitted" size="small" style="width:100%">
            <el-table-column prop="student_name" label="学生" width="180" />
            <el-table-column label="状态" width="120">
              <template v-slot>
                <el-tag type="warning">未提交</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160">
              <template>
                <el-button size="mini" :disabled="true">批改</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-if="!unsubmitted.length" description="暂无未作答" />
        </el-tab-pane>

        <el-tab-pane label="已批改" name="graded">
          <div v-if="graded.length" class="graded-stats">
            <div class="metrics">
              <el-tag type="info">人数：{{ graded.length }}</el-tag>
              <el-tag type="success" style="margin-left:8px">平均分：{{ gradedStats.avg }}</el-tag>
              <el-tag type="primary" style="margin-left:8px">最高分：{{ gradedStats.max }}</el-tag>
              <el-tag type="warning" style="margin-left:8px">最低分：{{ gradedStats.min }}</el-tag>
            </div>
            <div class="bars">
              <div v-for="b in gradedStats.buckets" :key="b.label" class="bar-row">
                <span class="bar-label">{{ b.label }}</span>
                <div class="bar-track">
                  <div class="bar-fill" :style="{ width: b.percent + '%'}"></div>
                </div>
                <span class="bar-value">{{ b.count }}</span>
              </div>
            </div>
            <el-divider>分数排名</el-divider>
            <el-table :data="rankedGraded" size="small" style="width:100%">
              <el-table-column label="排名" width="100">
                <template v-slot="{ $index }">
                  <span>{{ $index + 1 }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="student_name" label="学生" />
              <el-table-column prop="score" label="成绩" width="120" />
            </el-table>
          </div>
          <div v-else class="empty-hint">暂无已批改数据</div>
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
  </template>

<script>
export default {
  name: 'GradingClassView',
  data() {
    return {
      tab: 'submitted',
      submitted: [],
      unsubmitted: [],
      graded: [],
      headerInfo: null
    }
  },
  created() {
    this.reload()
  },
  methods: {
    getClassName(cid) {
      const classes = this.$store.state.classes || []
      const found = classes.find(c => String(c.value) === String(cid))
      return found ? found.label : String(cid)
    },
    async reload() {
      try {
        const exId = Number(this.$route.params.exerciseId)
        const classId = String(this.$route.params.classId)
        // header info from exercise list in store if present
        const list = this.$store.state.historyExercises || []
        const ex = list.find(x => Number(x.id) === exId)
        this.headerInfo = { exerciseName: ex ? ex.name : `#${exId}`, className: this.getClassName(classId) }
        const resp = await fetch(`http://localhost:3001/exercises/${exId}/class/${classId}/students`)
        const arr = await resp.json()
        const submitted = []
        const unsubmitted = []
        const graded = []
        ;(arr || []).forEach(s0 => {
          const s = Object.assign({}, s0, { score: s0 && s0.score != null ? Number(s0.score) : null })
          const status = s.status || 'assigned'
          if (status === 'submitted') submitted.push(s)
          else if (status === 'graded') graded.push(s)
          else unsubmitted.push(s)
        })
        this.submitted = submitted
        this.unsubmitted = unsubmitted
        this.graded = graded
      } catch (e) {
        this.$message.error(e.message || '加载班级详情失败')
      }
    },
    handleTabChange() {},
    goGrade(row) {
      const exId = Number(this.$route.params.exerciseId)
      this.$router.push(`/grading/${exId}/student/${row.student_id}`)
    }
  }
  ,
  computed: {
    classProgress() {
      const total = this.submitted.length + this.unsubmitted.length + this.graded.length
      const submitted = this.submitted.length + this.graded.length
      if (!total) return 0
      return Math.round((submitted / total) * 100)
    },
    gradedStats() {
      const arr = this.graded || []
      const scores = arr.map(s => Number(s.score || 0)).filter(n => !isNaN(n))
      const count = scores.length
      const avg = count ? Math.round(scores.reduce((a,b)=>a+b,0) / count) : 0
      const max = count ? Math.max(...scores) : 0
      const min = count ? Math.min(...scores) : 0
      const buckets = [
        { label: '90-100', min: 90, max: 100 },
        { label: '80-89', min: 80, max: 89 },
        { label: '70-79', min: 70, max: 79 },
        { label: '60-69', min: 60, max: 69 },
        { label: '<60', min: 0, max: 59 }
      ].map(b => {
        const c = scores.filter(sc => sc >= b.min && sc <= b.max).length
        return { label: b.label, count: c, percent: count ? Math.round((c / count) * 100) : 0 }
      })
      return { avg, max, min, buckets }
    },
    rankedGraded() {
      return (this.graded || []).slice().sort((a,b) => Number(b.score || 0) - Number(a.score || 0))
    },
    scoreColor() {
      return s => {
        if (s >= 90) return '#67c23a'
        if (s >= 60) return '#E6A23C'
        return '#F56C6C'
      }
    }
  }
}
</script>

<style scoped>
.grading-class-page { padding: 20px; }
.summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 12px; }
.metric-card { text-align: center; }
.metric-number { font-size: 22px; font-weight: 700; }
.metric-label { color: #909399; }
.progress-line { margin-bottom: 12px; }
.graded-stats { margin-top: 8px; }
.metrics { margin-bottom: 8px; }
.bars { margin: 6px 0 12px; }
.bar-row { display: flex; align-items: center; margin-bottom: 6px; }
.bar-label { width: 72px; color: #606266; }
.bar-track { flex: 1; height: 12px; background: #f2f6fc; margin: 0 8px; border-radius: 6px; overflow: hidden; }
.bar-fill { height: 100%; background: #67c23a; }
.bar-value { width: 40px; text-align: right; color: #606266; }
.empty-hint { color: #909399; }
</style>