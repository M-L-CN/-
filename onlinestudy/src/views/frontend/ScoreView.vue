<template>
  <div class="score-page">
    <el-card class="box-card" shadow="hover">
      <div slot="header" class="clearfix">
        <span>学生成绩查看</span>
      </div>

      <div class="filters">
        <el-select v-model="filter.status" placeholder="状态" style="width: 140px" @change="applyFilter">
          <el-option label="全部" value="all" />
          <el-option label="已批改" value="graded" />
          <el-option label="已提交" value="submitted" />
          <el-option label="未提交" value="unsubmitted" />
        </el-select>
        <el-select v-model="filter.timeRange" placeholder="时间范围" style="width: 160px" @change="applyFilter">
          <el-option label="近7天" value="7" />
          <el-option label="近30天" value="30" />
          <el-option label="全部" value="all" />
        </el-select>
        <el-button size="mini" @click="refresh">刷新</el-button>
      </div>

      <div class="summary">
        <el-card class="metric-card" shadow="never">
          <div class="metric-number">{{ stats.attempts }}</div>
          <div class="metric-label">作答次数</div>
        </el-card>
        <el-card class="metric-card" shadow="never">
          <div class="metric-number" :style="{ color: scoreColor(stats.avg) }">{{ stats.avg }}</div>
          <div class="metric-label">平均分</div>
        </el-card>
        <el-card class="metric-card" shadow="never">
          <div class="metric-number" :style="{ color: scoreColor(stats.max) }">{{ stats.max }}</div>
          <div class="metric-label">最高分</div>
        </el-card>
        <el-card class="metric-card" shadow="never">
          <div class="metric-number" :style="{ color: scoreColor(stats.min) }">{{ stats.min }}</div>
          <div class="metric-label">最低分</div>
        </el-card>
      </div>

      <div class="dist">
        <div class="bar-row" v-for="b in stats.buckets" :key="b.label">
          <span class="bar-label">{{ b.label }}</span>
          <div class="bar-track"><div class="bar-fill" :style="{ width: b.percent + '%'}"></div></div>
          <span class="bar-value">{{ b.count }}</span>
        </div>
      </div>

      <!-- 成绩列表 -->
      <el-table
        :data="filteredRecords"
        style="width: 100%"
        :default-sort="{ prop: 'date', order: 'descending' }"
      >
        <el-table-column
          prop="name"
          label="作业名称"
          width="220"
        />
        <el-table-column
          prop="date"
          label="做题日期"
          sortable
          width="180"
        />
        <el-table-column
          prop="totalCount"
          label="题目数量"
          width="120"
          align="center"
        />
        <el-table-column
          prop="correctCount"
          label="正确数量"
          width="120"
          align="center"
        />
        <el-table-column
          prop="score"
          label="得分"
          width="120"
          align="center"
        >
          <template slot-scope="scope">
            <el-tag :type="getScoreType(scope.row.score)">{{ scope.row.score }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column
          prop="status"
          label="状态"
          width="120"
          align="center"
        >
          <template slot-scope="scope">
            <el-tag :type="scope.row.status === 'graded' ? 'success' : (scope.row.status === 'submitted' ? 'info' : 'warning')">
              {{ scope.row.status === 'graded' ? '已批改' : (scope.row.status === 'submitted' ? '已提交' : '未提交') }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          label="完成情况"
          width="200"
          align="center"
        >
          <template slot-scope="scope">
            <el-progress
              :percentage="scope.row.completionRate"
              :status="getProgressStatus(scope.row.completionRate)"
            />
          </template>
        </el-table-column>
        <el-table-column
          label="操作"
          align="center"
        >
          <template slot-scope="scope">
            <el-button
              size="mini"
              type="primary"
              @click="viewDetail(scope.row)"
            >查看详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 详情对话框 -->
      <el-dialog
        title="做题详情"
        :visible.sync="dialogVisible"
        width="70%"
      >
        <div v-if="currentRecord">
          <div class="detail-header">
            <div class="detail-info">
              <p><strong>做题日期：</strong>{{ currentRecord.date }}</p>
              <p><strong>总题数：</strong>{{ currentRecord.totalCount }}</p>
              <p><strong>正确数：</strong>{{ currentRecord.correctCount }}</p>
              <p><strong>得分：</strong>{{ currentRecord.score }}</p>
            </div>
          </div>

          <el-table
            :data="currentRecord.equations"
            style="width: 100%"
          >
            <el-table-column
              prop="equation"
              label="算式"
              width="180"
              align="center"
            />
            <el-table-column
              prop="userAnswer"
              label="你的答案"
              width="120"
              align="center"
            />
            <el-table-column
              prop="correctAnswer"
              label="正确答案"
              width="120"
              align="center"
            />
            <el-table-column
              label="结果"
              width="120"
              align="center"
            >
              <template slot-scope="scope">
                <el-tag :type="scope.row.isCorrect ? 'success' : 'danger'">
                  {{ scope.row.isCorrect ? '正确' : '错误' }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-dialog>
    </el-card>
  </div>
</template>

<script>
export default {
  name: 'ScoreView',
  data() {
    return {
      scoreRecords: [],
      filter: { status: 'all', timeRange: '30' },
      dialogVisible: false,
      currentRecord: null
    }
  },
  async created() {
    await this.loadScores()
  },
  methods: {
    getProgressStatus(rate) {
      if (rate === 100) return 'success'
      if (rate >= 80) return ''
      if (rate >= 60) return 'warning'
      return 'exception'
    },
    getScoreType(score) {
      if (score >= 90) return 'success'
      if (score >= 60) return 'warning'
      return 'danger'
    },
    scoreColor(s) {
      if (s >= 90) return '#67c23a'
      if (s >= 60) return '#E6A23C'
      return '#F56C6C'
    },
    viewDetail(record) {
      this.currentRecord = record
      this.dialogVisible = true
    },
    async loadScores() {
      try {
        const sid = this.$store && this.$store.state && this.$store.state.currentStudent && this.$store.state.currentStudent.id
        if (!sid) return
        const { listStudentAnswers } = await import('@/utils/api/answers')
        const rows = await listStudentAnswers({ studentId: sid })
        this.scoreRecords = Array.isArray(rows) ? rows : []
      } catch (e) {
        this.$message && this.$message.error(e.message || '加载成绩失败')
      }
    },
    applyFilter() {},
    async refresh() { await this.loadScores() }
  }
  ,
  computed: {
    filteredRecords() {
      const status = this.filter.status
      const range = this.filter.timeRange
      const now = Date.now()
      const startTs = range === '7' ? now - 7*86400000 : (range === '30' ? now - 30*86400000 : null)
      return (this.scoreRecords || []).filter(r => {
        if (status !== 'all' && r.status !== status) return false
        if (startTs) {
          const ts = r.date ? new Date(r.date).getTime() : 0
          if (ts && ts < startTs) return false
        }
        return true
      })
    },
    stats() {
      const arr = this.filteredRecords || []
      const scores = arr.map(r => Number(r.score || 0)).filter(n => !isNaN(n))
      const attempts = arr.length
      const count = scores.length
      const avg = count ? Math.round(scores.reduce((a,b)=>a+b,0) / count) : 0
      const max = count ? Math.max(...scores) : 0
      const min = count ? Math.min(...scores) : 0
      const bucketsDef = [
        { label: '90-100', min: 90, max: 100 },
        { label: '80-89', min: 80, max: 89 },
        { label: '70-79', min: 70, max: 79 },
        { label: '60-69', min: 60, max: 69 },
        { label: '<60', min: 0, max: 59 }
      ]
      const buckets = bucketsDef.map(b => {
        const c = scores.filter(sc => sc >= b.min && sc <= b.max).length
        return { label: b.label, count: c, percent: count ? Math.round((c / count) * 100) : 0 }
      })
      return { attempts, avg, max, min, buckets }
    }
  }
}
</script>

<style scoped>
.score-page {
  padding: 20px;
}
.filters { margin-bottom: 12px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 12px; }
.metric-card { text-align: center; }
.metric-number { font-size: 24px; font-weight: 700; }
.metric-label { color: #909399; }
.dist { margin: 8px 0 16px; }
.bar-row { display: flex; align-items: center; margin-bottom: 6px; }
.bar-label { width: 72px; color: #606266; }
.bar-track { flex: 1; height: 12px; background: #f2f6fc; margin: 0 8px; border-radius: 6px; overflow: hidden; }
.bar-fill { height: 100%; background: #67c23a; }
.bar-value { width: 40px; text-align: right; color: #606266; }
.high-score {
  color: #67c23a;
  font-weight: bold;
}
.detail-header {
  margin-bottom: 20px;
  padding: 15px;
  background-color: #f5f7fa;
  border-radius: 4px;
}
.detail-info {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}
.detail-info p {
  margin: 0;
}
</style>