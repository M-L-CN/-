<template>
  <div class="teacher-admin">
    <el-card shadow="hover">
      <div slot="header" class="clearfix header-actions">
        <span>教师账号管理</span>
        <div>
          <el-button type="primary" size="mini" @click="openCreate">新增教师</el-button>
          <el-button size="mini" @click="reload">刷新</el-button>
          <el-button size="mini" @click="$router.push('/admin/default-passwords')">默认密码</el-button>
          <el-button type="danger" size="mini" @click="$router.push('/admin/exercises')">题库维护</el-button>
        </div>
      </div>
      <el-table :data="teachers" style="width: 100%">
        <el-table-column prop="employee_no" label="工号" width="160" />
        <el-table-column prop="name" label="姓名" width="120" />
        <el-table-column prop="gender" label="性别" width="100" />
        <el-table-column label="授课班级">
          <template v-slot="{ row }">
            {{ displayTeachingClasses(row) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="280">
          <template v-slot="{ row }">
            <el-button type="primary" size="mini" @click="openEdit(row)">编辑</el-button>
            <el-button type="warning" size="mini" @click="resetPassword(row)">恢复默认密码</el-button>
            <el-button type="danger" size="mini" @click="removeTeacher(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog :title="dialogMode === 'create' ? '新增教师' : '编辑教师'" :visible.sync="dialogVisible" width="560px">
      <el-form :model="editForm" label-width="100px">
        <el-form-item label="工号">
          <el-input v-model="editForm.employee_no" placeholder="例如：20150221" />
        </el-form-item>
        <el-form-item label="姓名">
          <el-input v-model="editForm.name" />
        </el-form-item>
        <el-form-item label="性别">
          <el-radio-group v-model="editForm.gender">
            <el-radio label="男">男</el-radio>
            <el-radio label="女">女</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="授课年级">
          <el-select v-model="editForm.teach_grade" placeholder="选择年级">
            <el-option v-for="g in gradeLevels" :key="g" :label="g" :value="g" />
          </el-select>
        </el-form-item>
        <el-form-item label="授课班级">
          <el-select v-model="editForm.teach_class_ids" multiple placeholder="选择班级" :disabled="!editForm.teach_grade">
            <el-option
              v-for="c in classesInSelectedGrade"
              :key="c.class_id || c.id"
              :label="c.class_name"
              :value="String(c.class_id || c.id)"
            />
          </el-select>
          <div class="form-tip">先选择授课年级，再选择该年级下的班级。</div>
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
  name: 'TeacherAdminView',
  data() {
    return {
      teachers: [],
      loading: false,
      dialogVisible: false,
      dialogMode: 'create',
      gradeLevels: ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'],
      editForm: { id: null, employee_no: '', name: '', gender: '男', teach_grade: '', teach_class_ids: [] },
      classesRaw: []
    }
  },
  computed: {
    classesInSelectedGrade() {
      const grade = this.editForm.teach_grade
      if (!grade) return []
      return this.classesRaw.filter(c => this.getGradeLabel(c) === grade)
    }
  },
  methods: {
    getGradeLabel(row) {
      const validGrades = this.gradeLevels
      const fromName = (row.class_name || '').match(/(一|二|三|四|五|六)年级/)
      if (fromName && fromName[0]) return fromName[0]
      const gy = (row.grade_year || '').trim()
      if (validGrades.includes(gy)) return gy
      return ''
    },
    findClassById(id) {
      const sid = String(id)
      return this.classesRaw.find(c => String(c.class_id) === sid || String(c.id) === sid)
    },
    displayTeachingClasses(row) {
      const raw = (row.teaching_classes || '')
      const ids = raw.split(',').map(s => s.trim()).filter(Boolean)
      if (!ids.length) return '-'
      const names = ids.map(id => {
        const c = this.findClassById(id)
        if (c && (c.class_name && c.class_name.trim())) return c.class_name
        if (c) {
          const grade = this.getGradeLabel(c)
          const label = grade ? `${grade}${(c.class_name || '')}` : ''
          return label || String(c.class_id || c.id)
        }
        return String(id)
      })
      return names.join('、')
    },
    async reload() {
      try {
        const resp = await fetch('http://localhost:3001/teachers')
        const list = await resp.json()
        this.teachers = list
      } catch (e) {
        this.$message.error('加载教师列表失败')
      }
    },
  async loadClasses() {
    try {
      const resp = await fetch('http://localhost:3001/classes')
      const list = await resp.json()
      const arr = Array.isArray(list) ? list : []
      this.classesRaw = arr
      this.$store.commit('SET_CLASSES', arr)
    } catch (e) {
      console.warn('加载班级列表失败', e)
    }
  },
    openCreate() {
      this.dialogMode = 'create'
      this.editForm = { id: null, employee_no: '', name: '', gender: '男', teach_grade: '', teach_class_ids: [] }
      this.dialogVisible = true
    },
  openEdit(row) {
    this.dialogMode = 'edit'
    // 将后端的逗号分隔字符串映射为多选选项
    const ids = (row.teaching_classes || '').split(',').map(s => s.trim()).filter(Boolean)
    // 尝试根据第一个班级推断授课年级
    let teachGrade = ''
    if (ids.length) {
      const first = this.classesRaw.find(c => String(c.class_id) === String(ids[0]) || String(c.id) === String(ids[0]))
      if (first) teachGrade = this.getGradeLabel(first)
    }
    this.editForm = { id: row.id, employee_no: row.employee_no, name: row.name, gender: row.gender, teach_grade: teachGrade, teach_class_ids: ids }
    this.dialogVisible = true
  },
    async submitEdit() {
      if (!this.editForm.employee_no || !this.editForm.name || !this.editForm.gender) {
        this.$message.warning('请完整填写工号、姓名与性别')
        return
      }
      if (!this.editForm.teach_grade) {
        this.$message.warning('请选择授课年级')
        return
      }
      if (!this.editForm.teach_class_ids || !this.editForm.teach_class_ids.length) {
        this.$message.warning('请至少选择一个授课班级')
        return
      }
      this.loading = true
      try {
        const teachingClassesStr = this.editForm.teach_class_ids.join(',')
        if (this.dialogMode === 'create') {
          const resp = await fetch('http://localhost:3001/teachers', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ employee_no: this.editForm.employee_no, name: this.editForm.name, gender: this.editForm.gender, teaching_classes: teachingClassesStr })
          })
          if (!resp.ok) throw new Error((await resp.json()).error || '新增失败')
          this.$message.success('新增成功')
        } else {
          const resp = await fetch(`http://localhost:3001/teachers/${this.editForm.id}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ employee_no: this.editForm.employee_no, name: this.editForm.name, gender: this.editForm.gender, teaching_classes: teachingClassesStr })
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
        const resp = await fetch(`http://localhost:3001/teachers/${row.id}/reset_password`, { method: 'POST' })
        if (!resp.ok) throw new Error((await resp.json()).error || '重置失败')
        this.$message.success('已恢复默认密码')
      } catch (e) {
        this.$message.error(e.message)
      }
    },
    async removeTeacher(row) {
      try {
        await this.$confirm(`确定删除教师【${row.name}】吗？`, '提示', { type: 'warning' })
        const resp = await fetch(`http://localhost:3001/teachers/${row.id}`, { method: 'DELETE' })
        if (!resp.ok) throw new Error((await resp.json()).error || '删除失败')
        this.$message.success('删除成功')
        await this.reload()
      } catch (e) {
        if (e !== 'cancel') this.$message.error(e.message || '删除取消')
      }
    }
  },
  mounted() {
    // 加载班级供授课选择使用，再加载教师
    this.loadClasses().then(() => this.reload())
  }
}
</script>

<style scoped>
.header-actions { display: flex; align-items: center; justify-content: space-between; }
.teacher-admin { padding: 8px; }
.form-tip { color: #909399; margin-top: 6px; font-size: 12px; }
</style>