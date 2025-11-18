<template>
  <div class="grading-page">
    <el-card class="box-card" shadow="hover">
      <div slot="header" class="clearfix">
        <span>批改习题</span>
      </div>

      <div style="margin-bottom:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <el-input v-model="filter.name" placeholder="搜索习题名称" clearable style="width:220px" />
        <el-select v-model="filter.classId" clearable placeholder="按班级筛选" style="width:200px">
          <el-option v-for="c in classes" :key="c.value" :label="c.label" :value="c.value" />
        </el-select>
        <el-select v-model="filter.deadlineStatus" placeholder="截止状态" style="width:160px">
          <el-option label="全部" value="all" />
          <el-option label="进行中" value="ongoing" />
          <el-option label="已截止" value="expired" />
        </el-select>
        <el-select v-model="filter.timeRange" placeholder="时间范围" style="width:160px">
          <el-option label="近7天" value="7" />
          <el-option label="近30天" value="30" />
          <el-option label="全部" value="all" />
        </el-select>
        <el-checkbox v-model="filter.onlyUngraded">仅有待批改</el-checkbox>
      </div>

      <el-table :data="filteredExercises" style="width: 100%" ref="exTable" row-key="id" border @row-click="toggleExpand">
        <el-table-column type="expand">
          <template slot-scope="{ row }">
            <div v-if="row.classes && row.classes.length" class="class-list">
              <div v-for="cid in row.classes" :key="cid" class="class-item">
              <div class="class-head">
                <span class="class-name">{{ getClassName(cid) }}</span>
                <el-tag size="mini" type="info" style="margin-left:8px">{{ getClassSummaryText(row.id, cid) }}</el-tag>
                <el-progress :percentage="getClassProgress(row.id, cid)" :stroke-width="6" style="width:120px;margin-left:8px" />
                <el-tag size="mini" type="success" style="margin-left:8px">平均分：{{ getClassAvgScoreText(row.id, cid) }}</el-tag>
                <el-button size="mini" type="primary" style="margin-left:16px" @click="goClassPage(row, cid)">查看作答详情</el-button>
              </div>
            </div>
          </div>
          <div v-else class="empty-hint">该习题尚未推断出下发班级或未分配。若刚发布，请稍后刷新。</div>
          </template>
        </el-table-column>
        <el-table-column label="习题名称" min-width="280">
          <template slot-scope="{ row }">
            <span class="ex-name">{{ row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column label="题目数量" width="120">
          <template slot-scope="{ row }">
            <el-tag size="small">{{ row.quantity }}题</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="范围" width="180">
          <template slot-scope="{ row }">
            <span class="muted">{{ row.range.min }} - {{ row.range.max }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="deadline" label="截止时间" width="200" />
        <el-table-column label="提交进度" width="220">
          <template slot-scope="{ row }">
            <div style="display:flex;align-items:center;gap:8px;">
              <el-progress :percentage="getExerciseProgress(row)" :stroke-width="8" style="width:140px" />
              <span class="muted">{{ getExerciseSubmitted(row) }}/{{ getExerciseTotal(row) }}</span>
            </div>
          </template>
        </el-table-column>
        
      </el-table>
    </el-card>

    
  </div>
</template>

<script>
import { listExercises } from '@/utils/api/teachers'
import { gradeAnswers } from '@/utils/api/answers'
import { listClasses } from '@/utils/api/classes'

export default {
  name: 'GradingView',
  data() {
    return {
      classes: this.$store.state.classes || [],
      classNameMap: {},
      publishedExercises: [],
      classTabs: {},
      openClassKeys: {},
      classStudentCache: {},
      classSummaryCache: {},
      classMetricsCache: {},
      filter: { name: '', classId: '', deadlineStatus: 'all', timeRange: '30', onlyUngraded: false }
    }
  },
  created() {
    this.loadClasses().then(() => this.loadPublished())
  },
  methods: {
    async loadClasses() {
      try {
        const list = await listClasses()
        const arr = Array.isArray(list) ? list : []
        // 构建名称映射，兼容 id 与 class_id 两种键
        const map = {}
        arr.forEach(c => {
          const name = c.class_name || String(c.class_id || c.id)
          if (c.id != null) map[String(c.id)] = name
          if (c.class_id != null) map[String(c.class_id)] = name
        })
        this.classNameMap = map
        // 本地 classes 也更新为 {label, value}
        this.classes = arr.map(c => ({ label: c.class_name || String(c.class_id || c.id), value: c.class_id || String(c.id) }))
        // 同步到 store（可选）
        try { this.$store.commit('SET_CLASSES', arr) } catch (_) {}
      } catch (e) {
        // 保持空映射
        this.classNameMap = {}
      }
    },
    getClassName(cid) {
      const sid = String(cid)
      return this.classNameMap[sid] || sid
    },
    async loadPublished() {
      try {
        const auth = this.$store && this.$store.state && this.$store.state.auth
        const empNo = auth && auth.user && auth.user.employee_no
        const rows = await listExercises(empNo, 'published')
        this.publishedExercises = (rows || []).map(r => ({
          id: r.id,
          name: r.name,
          quantity: r.quantity,
          range: { min: r.range_min, max: r.range_max },
          classes: (() => { try { return JSON.parse(r.classes || '[]') } catch (_) { return [] } })(),
          deadline: r.deadline ? new Date(r.deadline).toLocaleString() : '',
          deadlineTs: r.deadline ? new Date(r.deadline).getTime() : null,
          publishTime: r.publish_time ? new Date(r.publish_time).toLocaleString() : '',
          publishTs: r.publish_time ? new Date(r.publish_time).getTime() : null
        }))
        // 回补无班级的数据：从后端按分配推断
        await Promise.all(this.publishedExercises.map(async ex => {
          if (!Array.isArray(ex.classes) || ex.classes.length === 0) {
            try {
              const resp = await fetch(`http://localhost:3001/exercises/${ex.id}/classes`)
              const ids = await resp.json()
              ex.classes = Array.isArray(ids) ? ids : []
            } catch (_) { /* ignore */ }
          }
          // 预加载每个班级的汇总数据，避免初次显示 0/0
          (ex.classes || []).forEach(cid => {
            this.loadClassSummary(ex.id, cid)
            this.loadClassMetrics(ex.id, cid)
          })
        }))
      } catch (e) {
        // ignore
      }
    },
    getClassKey(exId, cid) { return `${exId}::${cid}` },
    goClassPage(ex, cid) {
      this.$router.push(`/grading/${ex.id}/class/${cid}`)
    },
    async loadClassSummary(exId, cid) {
      try {
        const resp = await fetch(`http://localhost:3001/exercises/${exId}/class/${cid}/summary`)
        const data = await resp.json()
        const key = this.getClassKey(exId, cid)
        this.$set(this.classSummaryCache, key, { total: Number(data.total || 0), submitted: Number(data.submitted || 0) })
      } catch (_) {}
    },
    async loadClassMetrics(exId, cid) {
      try {
        const resp = await fetch(`http://localhost:3001/exercises/${exId}/class/${cid}/students`)
        const arr = await resp.json()
        const gradedScores = (arr || []).filter(s => s && s.status === 'graded' && s.score != null).map(s => Number(s.score)).filter(n => !isNaN(n))
        const gradedCount = gradedScores.length
        const avg = gradedCount ? Math.round(gradedScores.reduce((a,b)=>a+b,0) / gradedCount) : null
        const key = this.getClassKey(exId, cid)
        this.$set(this.classMetricsCache, key, { gradedCount, avg })
        const sumResp = await fetch(`http://localhost:3001/exercises/${exId}/class/${cid}/summary`)
        const sum = await sumResp.json()
        if (sum && Number(sum.total) && Number(sum.submitted) >= Number(sum.total)) {
          this.$store.dispatch('ADD_NOTIFICATION_REMOTE', {
            type: 'class_all_submitted',
            title: '班级已全部提交',
            message: `${this.getClassName(cid)} 已全部提交 ${this.filteredExercises.find(e=>e.id===exId)?.name || ''}`,
            payload: { exerciseId: exId, classId: cid },
            exercise_set_id: exId,
            class_id: cid,
            dedupe_key: `class_all_submitted:${exId}:${cid}:teacher:${this.$store.state.auth && this.$store.state.auth.user && this.$store.state.auth.user.id}`
          })
        }
      } catch (_) {}
    },
    getClassSummaryText(exId, cid) {
      const key = this.getClassKey(exId, cid)
      const v = this.classSummaryCache[key]
      if (!v) return '加载中'
      return `已提交 ${v.submitted}/${v.total}`
    },
    getClassProgress(exId, cid) {
      const v = this.classSummaryCache[this.getClassKey(exId, cid)]
      if (!v || !v.total) return 0
      return Math.round((v.submitted / v.total) * 100)
    },
    getClassAvgScoreText(exId, cid) {
      const m = this.classMetricsCache[this.getClassKey(exId, cid)]
      if (!m || m.avg == null) return '—'
      return String(m.avg)
    },
    getExerciseTotal(ex) {
      const idsRaw = ex && ex.classes
      const ids = Array.isArray(idsRaw)
        ? idsRaw
        : (typeof idsRaw === 'string'
            ? (() => { try { const j = JSON.parse(idsRaw); return Array.isArray(j) ? j : [] } catch (_) { return [] } })()
            : [])
      return ids.reduce((acc, cid) => {
        const v = this.classSummaryCache[this.getClassKey(ex.id, cid)]
        return acc + (v && v.total ? v.total : 0)
      }, 0)
    },
    getExerciseSubmitted(ex) {
      const idsRaw = ex && ex.classes
      const ids = Array.isArray(idsRaw)
        ? idsRaw
        : (typeof idsRaw === 'string'
            ? (() => { try { const j = JSON.parse(idsRaw); return Array.isArray(j) ? j : [] } catch (_) { return [] } })()
            : [])
      return ids.reduce((acc, cid) => {
        const v = this.classSummaryCache[this.getClassKey(ex.id, cid)]
        return acc + (v && v.submitted ? v.submitted : 0)
      }, 0)
    },
    getExerciseProgress(ex) {
      const total = this.getExerciseTotal(ex)
      const submitted = this.getExerciseSubmitted(ex)
      if (!total) return 0
      return Math.round((submitted / total) * 100)
    },
    toggleExpand(row) {
      const t = this.$refs.exTable
      if (t && typeof t.toggleRowExpansion === 'function') {
        t.toggleRowExpansion(row)
      }
    }
    
  },
  computed: {
    filteredExercises() {
      const arr = this.publishedExercises || []
      const name = String(this.filter.name || '').trim().toLowerCase()
      const cid = String(this.filter.classId || '')
      const status = String(this.filter.deadlineStatus || 'all')
      const range = String(this.filter.timeRange || '30')
      const onlyUngraded = !!this.filter.onlyUngraded
      const now = Date.now()
      const startTs = range === '7' ? now - 7*86400000 : (range === '30' ? now - 30*86400000 : null)
      return arr.filter(ex => {
        if (name && !String(ex.name || '').toLowerCase().includes(name)) return false
        if (cid && (!Array.isArray(ex.classes) || !ex.classes.includes(cid))) return false
        if (status === 'ongoing' && ex.deadlineTs && Date.now() > ex.deadlineTs) return false
        if (status === 'expired' && ex.deadlineTs && Date.now() <= ex.deadlineTs) return false
        if (startTs && ex.publishTs && ex.publishTs < startTs) return false
        if (onlyUngraded) {
          const ids = ex.classes || []
          let pending = false
          for (const k of ids) {
            const sum = this.classSummaryCache[this.getClassKey(ex.id, k)]
            const met = this.classMetricsCache[this.getClassKey(ex.id, k)]
            if (sum && sum.submitted > 0) {
              const gradedCount = met && met.gradedCount ? met.gradedCount : 0
              if (gradedCount < sum.submitted) { pending = true; break }
            }
          }
          if (!pending) return false
        }
        return true
      })
    }
  }
}
</script>

<style scoped>
.grading-page { padding: 20px; }
.title-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.title-left { flex: 1; min-width: 0; }
.ex-name { display: inline-block; max-width: 60%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; color: #409EFF; cursor: pointer; }
.title-right { display: flex; align-items: center; gap: 8px; }
.title-right .muted { color: #909399; }
.exercise-summary { display: flex; align-items: center; gap: 8px; margin: 8px 0; }
.class-list { margin-top: 8px; }
.class-item { padding: 8px 0; border-top: 1px solid #ebeef5; }
.class-head { display: flex; align-items: center; }
.class-name { font-weight: 600; }
.class-details { margin-top: 12px; }
.empty-hint { color: #909399; margin-top: 8px; }
</style>