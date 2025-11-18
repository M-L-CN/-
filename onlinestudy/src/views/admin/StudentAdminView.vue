<template>
  <div class="student-admin">
    <el-row :gutter="16">
      <el-col :span="6">
        <el-card shadow="hover">
          <div slot="header" class="clearfix">
            <span>班级列表</span>
          </div>
          <el-input
            v-model="classSearch"
            size="mini"
            clearable
            placeholder="搜索班级"
            prefix-icon="el-icon-search"
            class="class-search-input"
          />
          <el-menu :default-active="activeClassName" @select="onSelectClass">
            <el-menu-item v-for="c in filteredClasses" :key="c.label" :index="c.label">{{ c.label }}</el-menu-item>
          </el-menu>
        </el-card>
      </el-col>
      <el-col :span="18">
        <el-card shadow="hover">
          <div slot="header" class="clearfix header-actions">
            <span>学生列表（{{ currentClassName }}）</span>
            <div>
              <el-button type="primary" size="mini" @click="openCreate">新增学生</el-button>
              <el-button type="danger" size="mini" :disabled="!selectedRows.length" @click="removeSelected">批量删除</el-button>
              <el-button size="mini" @click="reload">刷新</el-button>
              <el-button size="mini" @click="$router.push('/admin/default-passwords')">默认密码</el-button>
            </div>
          </div>
          <el-table :data="filteredStudents" style="width: 100%" @selection-change="onSelectionChange" :default-sort="{ prop: 'student_no', order: 'ascending' }">
            <el-table-column type="selection" width="48" />
            <el-table-column prop="student_no" label="学号" width="160" sortable />
            <el-table-column prop="name" label="姓名" width="120" />
            <el-table-column prop="gender" label="性别" width="100" />
            <el-table-column prop="class_name" label="班级" width="160">
              <template v-slot="{ row }">
                {{ row.class_name || getClassName(row.class_id) }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="280">
              <template v-slot="{ row }">
                <el-button type="primary" size="mini" @click="openEdit(row)">编辑</el-button>
                <el-button type="warning" size="mini" @click="resetPassword(row)">恢复默认密码</el-button>
                <el-button type="danger" size="mini" @click="removeStudent(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-dialog :title="dialogMode === 'create' ? '新增学生' : '编辑学生'" :visible.sync="dialogVisible" width="560px">
      <el-form :model="editForm" label-width="100px">
        <!-- 编辑模式：保留学号与性别；新增模式：改为入学年份+班级+姓名 -->
        <el-form-item v-if="dialogMode === 'edit'" label="学号">
          <el-input v-model="editForm.student_no" placeholder="例如：2510229" />
        </el-form-item>
        <el-form-item label="姓名">
          <el-input v-model="editForm.name" />
        </el-form-item>
        <el-form-item v-if="dialogMode === 'edit'" label="性别">
          <el-radio-group v-model="editForm.gender">
            <el-radio label="男">男</el-radio>
            <el-radio label="女">女</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="dialogMode === 'create'" label="入学年份">
          <el-select v-model="editForm.entry_year" placeholder="选择年份">
            <el-option v-for="y in yearOptions" :key="y" :label="String(y)" :value="y" />
          </el-select>
        </el-form-item>
        <el-form-item label="班级">
          <el-select v-model="editForm.class_name" placeholder="选择班级">
            <el-option v-for="c in classes" :key="c.label" :label="c.label" :value="c.label" />
          </el-select>
        </el-form-item>
      </el-form>
      <div class="form-tip">新增学生：学号将由入学年份与班级自动生成（YY+N+XX+LL），默认密码为 `123@study`。</div>
      <span slot="footer" class="dialog-footer">
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="loading" @click="submitEdit">确定</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
export default {
  name: 'StudentAdminView',
  data() {
    return {
      activeClassName: '',
      students: [],
      loading: false,
      dialogVisible: false,
      dialogMode: 'create', // create | edit
      editForm: { id: null, student_no: '', name: '', gender: '男', class_name: '', entry_year: null },
      selectedRows: [],
      classSearch: ''
    }
  },
  computed: {
    classes() {
      return this.$store.state.classes || []
    },
    filteredClasses() {
      const q = (this.classSearch || '').trim().toLowerCase()
      if (!q) return this.classes
      return this.classes.filter(c => (c.label || '').toLowerCase().includes(q))
    },
    currentClassName() {
      return this.activeClassName
    },
    filteredStudents() {
      const list = Array.isArray(this.students) ? this.students : []
      const filtered = list.filter(s => {
        if (!this.activeClassName) return true
        // 优先匹配中文班级字段
        if (s.class_name) return s.class_name === this.activeClassName
        // 兼容旧数据：根据 class_id 映射中文名再匹配
        return this.getClassName(s.class_id) === this.activeClassName
      })
      // 按学号升序排序（数值优先，回退字符串比较）
      return filtered.slice().sort((a, b) => {
        const av = a && a.student_no != null ? String(a.student_no) : ''
        const bv = b && b.student_no != null ? String(b.student_no) : ''
        const ai = parseInt(av, 10)
        const bi = parseInt(bv, 10)
        if (Number.isFinite(ai) && Number.isFinite(bi)) return ai - bi
        return av.localeCompare(bv)
      })
    },
    yearOptions() {
      const now = new Date().getFullYear()
      const list = []
      for (let y = now - 6; y <= now + 1; y++) list.push(y)
      return list
    }
  },
  methods: {
    // 从 class_id (N+XX) 提取年级与班级序号
    parseGradeAndSeqByClassId(classId) {
      if (!classId || typeof classId !== 'string') return { gradeNum: null, classSeq: null }
      const m = classId.match(/^([1-9])(\d{2})$/)
      if (!m) return { gradeNum: null, classSeq: null }
      return { gradeNum: m[1], classSeq: m[2] }
    },
    getClassName(cid) {
      const found = (this.$store.state.classes || []).find(c => c.value === cid)
      return found ? found.label : cid
    },
    onSelectClass(cn) {
      this.activeClassName = cn
      this.reload()
    },
    onSelectionChange(val) {
      this.selectedRows = Array.isArray(val) ? val : []
    },
    computeClassFromStudentNo(no) {
      // 解析格式：YY + N + XX + LL
      const res = { yearSuffix: '', gradeNum: '', classSeq: '', localSeq: '', class_name: '', class_id: null, grade_year: '' }
      if (!no || typeof no !== 'string') return res
      const m = no.match(/^([0-9]{2})([1-9])([0-9]{2})([0-9]{2})$/)
      if (!m) return res
      const [_, yy, n, xx, ll] = m
      res.yearSuffix = yy
      res.gradeNum = n
      res.classSeq = xx
      res.localSeq = ll
      // 年份：默认 20YY
      res.grade_year = `20${yy}`
      // 年级中文映射（1-9）
      const numerals = { '1': '一', '2': '二', '3': '三', '4': '四', '5': '五', '6': '六', '7': '七', '8': '八', '9': '九' }
      const gradeLabel = numerals[n] ? `${numerals[n]}年级` : `${n}年级`
      // 班级中文序号（01->一班）
      const toCn = (numStr) => {
        const num = parseInt(numStr, 10)
        const map = {1:'一',2:'二',3:'三',4:'四',5:'五',6:'六',7:'七',8:'八',9:'九',10:'十',11:'十一',12:'十二',13:'十三',14:'十四',15:'十五',16:'十六',17:'十七',18:'十八',19:'十九',20:'二十'}
        return map[num] ? map[num] : String(num)
      }
      const classCn = toCn(xx)
      res.class_name = `${gradeLabel}${classCn}班`
      // 如果 Store 中存在匹配的班级名称，则取其 class_id
      const found = (this.$store.state.classes || []).find(c => c.label === res.class_name)
      if (found) res.class_id = found.value || null
      return res
    },
    async reload() {
      try {
        const url = this.activeClassName ? `http://localhost:3001/students?class_name=${encodeURIComponent(this.activeClassName)}` : 'http://localhost:3001/students'
        const resp = await fetch(url)
        const list = await resp.json()
        this.students = Array.isArray(list) ? list : []
      } catch (e) {
        this.$message.error('加载学生列表失败')
        this.students = []
      }
    },
    async loadClasses() {
      try {
        const resp = await fetch('http://localhost:3001/classes')
        const list = await resp.json()
        const arr = Array.isArray(list) ? list : []
        this.$store.commit('SET_CLASSES', arr)
        // 若当前未选择班级，则默认选中第一个
        if (!this.activeClassName && this.$store.state.classes.length) {
          this.activeClassName = this.$store.state.classes[0].label
        }
      } catch (e) {
        // 保持静默，仅在需要时提示
        console.warn('加载班级列表失败', e)
      }
    },
    openCreate() {
      this.dialogMode = 'create'
      const now = new Date().getFullYear()
      this.editForm = { id: null, student_no: '', name: '', gender: '男', class_name: this.activeClassName || '', entry_year: now }
      this.dialogVisible = true
    },
    openEdit(row) {
      this.dialogMode = 'edit'
      this.editForm = { id: row.id, student_no: row.student_no, name: row.name, gender: row.gender, class_name: row.class_name || this.getClassName(row.class_id) }
      this.dialogVisible = true
    },
    async submitEdit() {
      if (this.dialogMode === 'edit') {
        if (!this.editForm.student_no || !this.editForm.name || !this.editForm.gender) {
          this.$message.warning('请完整填写信息')
          return
        }
        if (!this.editForm.class_name) {
          this.$message.warning('请为编辑的学生选择班级')
          return
        }
      } else {
        // create 模式：姓名、入学年份、班级必填
        if (!this.editForm.name || !this.editForm.entry_year || !this.editForm.class_name) {
          this.$message.warning('请填写姓名、入学年份与班级')
          return
        }
      }
      this.loading = true
      try {
        let payload
        if (this.dialogMode === 'create') {
          // 由年份与班级生成学号（YY+N+XX+LL）
          const cls = (this.$store.state.classes || []).find(c => c.label === this.editForm.class_name)
          if (!cls) throw new Error(`班级未创建，请先在班级管理中创建：${this.editForm.class_name}`)
          const { gradeNum, classSeq } = this.parseGradeAndSeqByClassId(String(cls.value))
          if (!gradeNum || !classSeq) throw new Error('班级ID格式不正确，无法生成学号')
          const yy = String(this.editForm.entry_year).slice(-2)
          // 获取该班级现有学生数量以确定 LL（进入次序）
          const respCount = await fetch(`http://localhost:3001/students?class_name=${encodeURIComponent(this.editForm.class_name)}`)
          const listInClass = await respCount.json()
          const llNum = (Array.isArray(listInClass) ? listInClass.length : 0) + 1
          const ll = String(llNum).padStart(2, '0')
          const studentNo = `${yy}${gradeNum}${classSeq}${ll}`
          payload = { name: this.editForm.name, gender: '男', student_no: studentNo, class_name: this.editForm.class_name, class_id: cls.value, password: '123@study' }
        } else {
          // 编辑模式：兼容后端与其他功能：同时提交 class_id（根据中文名映射）
          const mapped = (this.$store.state.classes || []).find(c => c.label === this.editForm.class_name)
          payload = { ...this.editForm, class_id: mapped ? mapped.value : null }
        }
        if (this.dialogMode === 'create') {
          const resp = await fetch('http://localhost:3001/students', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
          })
          if (!resp.ok) throw new Error((await resp.json()).error || '新增失败')
          this.$message.success('新增成功')
        } else {
          const resp = await fetch(`http://localhost:3001/students/${this.editForm.id}`, {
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
    async resetPassword(row) {
      try {
        const resp = await fetch(`http://localhost:3001/students/${row.id}/reset_password`, { method: 'POST' })
        if (!resp.ok) throw new Error((await resp.json()).error || '重置失败')
        this.$message.success('已恢复默认密码')
      } catch (e) {
        this.$message.error(e.message)
      }
    },
    async removeStudent(row) {
      try {
        await this.$confirm(`确定删除学生【${row.name}】吗？`, '提示', { type: 'warning' })
        const resp = await fetch(`http://localhost:3001/students/${row.id}`, { method: 'DELETE' })
        if (!resp.ok) throw new Error((await resp.json()).error || '删除失败')
        this.$message.success('删除成功')
        await this.reload()
      } catch (e) {
        if (e !== 'cancel') this.$message.error(e.message || '删除取消')
      }
    },
    async removeSelected() {
      if (!this.selectedRows.length) return
      try {
        const names = this.selectedRows.map(r => r.name || r.student_no).join('、')
        await this.$confirm(`确定批量删除以下${this.selectedRows.length}名学生吗？\n${names}`, '提示', { type: 'warning' })
        this.loading = true
        const errors = []
        for (const r of this.selectedRows) {
          try {
            const resp = await fetch(`http://localhost:3001/students/${r.id}`, { method: 'DELETE' })
            if (!resp.ok) throw new Error((await resp.json()).error || '删除失败')
          } catch (e) {
            errors.push(`${r.name || r.student_no}: ${e.message}`)
          }
        }
        if (errors.length) {
          this.$message.error(`部分删除失败：${errors.join('；')}`)
        } else {
          this.$message.success('批量删除成功')
        }
        this.selectedRows = []
        await this.reload()
      } catch (e) {
        if (e !== 'cancel') this.$message.error(e.message || '批量删除取消')
      } finally {
        this.loading = false
      }
    }
  },
  mounted() {
    // 先加载班级列表，确保不显示示例数据，再加载学生
    this.loadClasses().then(() => this.reload())
  }
}
</script>

<style scoped>
.header-actions { display: flex; align-items: center; justify-content: space-between; }
.student-admin { padding: 8px; }
.form-tip { color: #909399; margin: 8px 0 0 100px; font-size: 12px; }
</style>