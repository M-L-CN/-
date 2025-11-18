<template>
  <div class="default-password-admin">
    <el-card shadow="hover">
      <div slot="header" class="clearfix header-actions">
        <span>默认密码管理</span>
        <div>
          <el-button size="mini" @click="load">刷新</el-button>
        </div>
      </div>
      <el-form :model="form" label-width="160px">
        <el-form-item label="学生默认密码">
          <el-input v-model="form.student_default_password" placeholder="例如：123@study" show-password />
        </el-form-item>
        <el-form-item label="教师默认密码">
          <el-input v-model="form.teacher_default_password" placeholder="例如：t!hs#gor" show-password />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="saving" @click="save">保存</el-button>
        </el-form-item>
        <div class="form-tip">说明：修改后将影响“重置密码”为默认值的行为，并更新数据库列的默认值，后续新增用户的默认密码也会使用新值。</div>
      </el-form>
    </el-card>
  </div>
  
</template>

<script>
export default {
  name: 'DefaultPasswordAdminView',
  data() {
    return {
      form: { student_default_password: '', teacher_default_password: '' },
      saving: false
    }
  },
  methods: {
    async load() {
      try {
        const resp = await fetch('http://localhost:3001/settings/default_passwords')
        const data = await resp.json()
        if (!resp.ok) throw new Error(data.error || '加载失败')
        this.form = { ...this.form, ...data }
      } catch (e) {
        this.$message.error(e.message || '加载失败')
      }
    },
    async save() {
      if (!this.form.student_default_password && !this.form.teacher_default_password) {
        this.$message.warning('请至少填写一个默认密码')
        return
      }
      this.saving = true
      try {
        const resp = await fetch('http://localhost:3001/settings/default_passwords', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            student_default_password: this.form.student_default_password,
            teacher_default_password: this.form.teacher_default_password
          })
        })
        const data = await resp.json()
        if (!resp.ok) throw new Error(data.error || '保存失败')
        this.$message.success('默认密码已更新')
      } catch (e) {
        this.$message.error(e.message || '保存失败')
      } finally {
        this.saving = false
      }
    }
  },
  mounted() {
    this.load()
  }
}
</script>

<style scoped>
.header-actions { display: flex; align-items: center; justify-content: space-between; }
.default-password-admin { padding: 8px; }
.form-tip { color: #909399; margin-top: 6px; font-size: 12px; }
</style>