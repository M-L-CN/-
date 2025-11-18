<template>
  <div class="class-admin">
    <el-card shadow="hover">
      <div slot="header" class="clearfix header-actions">
        <span>班级管理</span>
        <div>
          <el-button type="primary" size="mini" @click="openCreate">新增班级</el-button>
          <el-button size="mini" @click="reload">刷新</el-button>
        </div>
      </div>
      <!-- 年级分级切换 -->
      <el-tabs v-model="activeGrade" @tab-click="onGradeTab">
        <el-tab-pane v-for="g in gradeLevels" :key="g" :label="g" :name="g" />
      </el-tabs>

      <!-- 当前年级下的班级列表 -->
      <el-table :data="filteredClasses" style="width: 100%">
        <el-table-column prop="class_id" label="班级ID" width="160" />
        <el-table-column prop="class_name" label="班级名称" width="200" />
        <el-table-column prop="grade_year" label="年级/年份" width="160">
          <template v-slot="{ row }">
            {{ displayGrade(row) }}
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="创建时间" width="200">
          <template v-slot="{ row }">
            {{ formatDate(row.created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="240">
          <template v-slot="{ row }">
            <el-button type="primary" size="mini" @click="openEdit(row)">编辑</el-button>
            <el-button type="danger" size="mini" @click="removeClass(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog :title="dialogMode === 'create' ? '新增班级' : '编辑班级'" :visible.sync="dialogVisible" width="520px">
      <el-form :model="editForm" label-width="100px">
        <el-form-item label="班级名称">
          <!-- 班级名称保持为空，仅展示灰色示例，不参与提交 -->
          <el-input
            :value="''"
            :placeholder="`示例：${activeGrade || '一年级'}${toCn(editForm.class_seq || 1)}班`"
            disabled
          />
        </el-form-item>
        <el-form-item label="年级">
          <el-select v-model="editForm.grade_year" placeholder="选择年级">
            <el-option v-for="g in gradeLevels" :key="g" :label="g" :value="g" />
          </el-select>
        </el-form-item>
        <el-form-item label="班级序号">
          <el-input-number v-model="editForm.class_seq" :min="1" :max="99" />
        </el-form-item>
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="loading" @click="submitEdit">确定</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
export default {
  name: 'ClassAdminView',
  data() {
    return {
      gradeLevels: ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'],
      activeGrade: '一年级',
      classes: [],
      loading: false,
      dialogVisible: false,
      dialogMode: 'create',
      editForm: { id: null, class_id: '', class_name: '', grade_year: '', class_seq: 1 }
    }
  },
  computed: {
    filteredClasses() {
      if (!Array.isArray(this.classes)) return []
      const filtered = this.classes.filter(c => this.getGradeLabel(c) === this.activeGrade)
      // 根据 class_id 升序排序
      return filtered.slice().sort((a, b) => {
        const av = a.class_id != null ? String(a.class_id) : ''
        const bv = b.class_id != null ? String(b.class_id) : ''
        const ai = parseInt(av, 10)
        const bi = parseInt(bv, 10)
        if (Number.isFinite(ai) && Number.isFinite(bi)) return ai - bi
        return av.localeCompare(bv)
      })
    }
  },
  methods: {
    gradeNumberFromLabel(label) {
      const map = { '一年级': 1, '二年级': 2, '三年级': 3, '四年级': 4, '五年级': 5, '六年级': 6 }
      return map[label] || null
    },
    toCn(num) {
      const dict = {1:'一',2:'二',3:'三',4:'四',5:'五',6:'六',7:'七',8:'八',9:'九',10:'十',11:'十一',12:'十二',13:'十三',14:'十四',15:'十五',16:'十六',17:'十七',18:'十八',19:'十九',20:'二十'}
      return dict[num] ? dict[num] : String(num)
    },
    parseClassSeqFromName(name) {
      const mDigit = (name || '').match(/([0-9]+)\s*班$/)
      if (mDigit) {
        const n = parseInt(mDigit[1], 10)
        return Number.isFinite(n) && n > 0 ? n : null
      }
      const mCn = (name || '').match(/(十[一二三四五六七八九]|[一二三四五六七八九]十|[一二三四五六七八九])班$/)
      if (mCn) {
        const cn = mCn[1]
        const dict = { '一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,'十一':11,'十二':12,'十三':13,'十四':14,'十五':15,'十六':16,'十七':17,'十八':18,'十九':19,'二十':20 }
        return dict[cn] || null
      }
      return null
    },
    onGradeTab() {
      // 切换年级时刷新列表（后端仍返回全量，本地过滤）
      // 若后续需要后端按年级拉取，可在此调用相应接口
    },
    getGradeLabel(row) {
      const validGrades = this.gradeLevels
      const fromName = (row.class_name || '').match(/(一|二|三|四|五|六)年级/)
      if (fromName && fromName[0]) return fromName[0]
      const gy = (row.grade_year || '').trim()
      if (validGrades.includes(gy)) return gy
      return ''
    },
    displayGrade(row) {
      return this.getGradeLabel(row) || (row.grade_year || '')
    },
    formatDate(val) {
      if (!val) return ''
      const d = new Date(val)
      if (isNaN(d.getTime())) {
        // 回退：替换分隔符，移除毫秒
        return String(val).replace(/:/g, '-').replace('T', ' ').split('.')[0]
      }
      const pad = n => String(n).padStart(2, '0')
      const Y = d.getFullYear()
      const M = pad(d.getMonth() + 1)
      const D = pad(d.getDate())
      const h = pad(d.getHours())
      const m = pad(d.getMinutes())
      const s = pad(d.getSeconds())
      return `${Y}-${M}-${D} ${h}-${m}-${s}`
    },
    async reload() {
      try {
        const resp = await fetch('http://localhost:3001/classes')
        const list = await resp.json()
        this.classes = Array.isArray(list) ? list : []
        // 同步到全局 store，供其他页面使用
        this.$store.commit('SET_CLASSES', this.classes)
        // 若当前年级在列表中没有数据，保持现状；否则使用已有 activeGrade
        if (!this.gradeLevels.includes(this.activeGrade)) {
          this.activeGrade = '一年级'
        }
      } catch (e) {
        this.$message.error('加载班级列表失败')
        this.classes = []
      }
    },
    openCreate() {
      this.dialogMode = 'create'
      // 默认将年级预填为当前选中的年级，名称保持空，仅用于示例；序号默认1
      this.editForm = { id: null, class_id: '', class_name: '', grade_year: this.activeGrade, class_seq: 1 }
      this.dialogVisible = true
    },
    openEdit(row) {
      this.dialogMode = 'edit'
      const seq = this.parseClassSeqFromName(row.class_name || '') || 1
      this.editForm = { id: row.id, class_id: row.class_id || '', class_name: row.class_name || '', grade_year: row.grade_year || '', class_seq: seq }
      this.dialogVisible = true
    },
    async submitEdit() {
      // 只要求选择年级与班级序号
      if (!this.editForm.grade_year) {
        this.$message.warning('请选择年级')
        return
      }
      if (!this.editForm.class_seq || this.editForm.class_seq < 1) {
        this.$message.warning('请填写有效的班级序号')
        return
      }
      this.loading = true
      try {
        if (this.dialogMode === 'create') {
          const gradeNum = this.gradeNumberFromLabel(this.activeGrade)
          if (!gradeNum) throw new Error('当前年级无效，请检查年级标签')
          const seq = parseInt(this.editForm.class_seq, 10)
          const classId = `${gradeNum}${String(seq).padStart(2, '0')}`
          // 班级名称由年级与序号生成，但在UI中保持空示例
          const autoName = `${this.editForm.grade_year}${this.toCn(seq)}班`
          // 前端重复校验：根据 class_id 检查是否已存在
          const exists = (this.classes || []).some(c => String(c.class_id) === String(classId))
          if (exists) {
            this.$message.warning(`该班级已存在：${autoName}（ID: ${classId}），请勿重复创建`)
            this.loading = false
            return
          }
          const payload = { ...this.editForm, class_id: classId, class_name: autoName, grade_year: this.editForm.grade_year || this.activeGrade }
          const resp = await fetch('http://localhost:3001/classes', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
          })
          if (!resp.ok) {
            let msg = '新增失败'
            try {
              const j = await resp.json()
              msg = j.error || j.message || msg
            } catch (_) {}
            if (resp.status === 409 || /已存在|重复|duplicate/i.test(String(msg))) {
              msg = `该班级已存在：${autoName}（ID: ${classId}），请勿重复创建`
            }
            throw new Error(msg)
          }
          this.$message.success('新增成功')
        } else {
          const gradeNum = this.gradeNumberFromLabel(this.editForm.grade_year)
          const seq = parseInt(this.editForm.class_seq, 10)
          const classId = gradeNum ? `${gradeNum}${String(seq).padStart(2, '0')}` : (this.editForm.class_id || '')
          const autoName = this.editForm.grade_year ? `${this.editForm.grade_year}${this.toCn(seq)}班` : (this.editForm.class_name || '')
          const payload = { ...this.editForm, class_id: classId, class_name: autoName }
          const resp = await fetch(`http://localhost:3001/classes/${this.editForm.id}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
          })
          if (!resp.ok) throw new Error((await resp.json()).error || '更新失败')
          this.$message.success('更新成功')
        }
        this.dialogVisible = false
        await this.reload()
      } catch (e) {
        this.$message.error(e.message)
      } finally {
        this.loading = false
      }
    },
    async removeClass(row) {
      try {
        await this.$confirm(`确定删除班级【${row.class_name || row.class_id}】吗？`, '提示', { type: 'warning' })
        const resp = await fetch(`http://localhost:3001/classes/${row.id}`, { method: 'DELETE' })
        if (!resp.ok) throw new Error((await resp.json()).error || '删除失败')
        this.$message.success('删除成功')
        await this.reload()
      } catch (e) {
        if (e !== 'cancel') this.$message.error(e.message || '删除取消')
      }
    }
  },
  mounted() {
    this.reload()
  }
}
</script>

<style scoped>
.header-actions { display: flex; align-items: center; justify-content: space-between; }
.class-admin { padding: 8px; }
</style>