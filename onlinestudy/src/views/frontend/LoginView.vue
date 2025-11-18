<template>
  <div class="login-page">
    <el-card class="login-card" shadow="always">
      <div slot="header" class="clearfix">
        <span>登录</span>
      </div>
      <el-tabs v-model="activeTab">
        <el-tab-pane label="学生登录" name="student">
          <el-form :model="studentForm" label-width="100px" @keyup.enter.native="loginStudent">
            <el-form-item label="学生学号">
              <el-input v-model="studentForm.student_no" placeholder="请输入学生学号" />
            </el-form-item>
            <el-form-item label="密码">
              <el-input v-model="studentForm.password" type="password" placeholder="请输入密码" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="loading" @click="loginStudent">学生登录</el-button>
            </el-form-item>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="教职工登录" name="teacher">
          <el-form :model="teacherForm" label-width="100px" @keyup.enter.native="loginTeacher">
            <el-form-item label="工号">
              <el-input v-model="teacherForm.employee_no" placeholder="请输入工号" />
            </el-form-item>
            <el-form-item label="密码">
              <el-input v-model="teacherForm.password" type="password" placeholder="请输入密码" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="loading" @click="loginTeacher">教职工登录</el-button>
            </el-form-item>
          </el-form>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 学生首次登录改密弹窗 -->
    <el-dialog title="首次登录请修改密码" :visible.sync="changePwdVisible" width="400px" :close-on-click-modal="false">
      <el-form :model="changePwdForm" label-width="100px">
        <el-form-item label="新密码">
          <el-input v-model="changePwdForm.newPassword" type="password" placeholder="请输入新密码" />
        </el-form-item>
        <el-form-item label="确认密码">
          <el-input v-model="changePwdForm.confirmPassword" type="password" placeholder="请再次输入新密码" />
        </el-form-item>
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button @click="cancelChangePwd">取消</el-button>
        <el-button type="primary" :loading="loading" @click="confirmChangePwd">确定</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
export default {
  name: 'LoginView',
  data() {
    return {
      activeTab: 'student',
      loading: false,
      studentForm: { student_no: '', password: '' },
      teacherForm: { employee_no: '', password: '' },
      changePwdVisible: false,
      changePwdForm: { newPassword: '', confirmPassword: '' },
      tempStudent: null,
      tempTeacher: null,
      changeContext: null, // 'student' | 'teacher'
      defaultPasswords: { student: '123@study', teacher: 't!hs#gor' }
    }
  },
  methods: {
    async readErrorMessage(resp, fallback = '操作失败') {
      try {
        const j = await resp.json()
        if (j && j.error) return j.error
      } catch (_) {
        try {
          const t = await resp.text()
          if (t && t.trim()) return t
        } catch (__) {}
      }
      return fallback
    },
    async ensureDefaultPasswords() {
      try {
        const resp = await fetch('http://localhost:3001/settings/default_passwords')
        if (resp.ok) {
          const data = await resp.json()
          this.defaultPasswords.student = data.student_default_password || this.defaultPasswords.student
          this.defaultPasswords.teacher = data.teacher_default_password || this.defaultPasswords.teacher
        }
      } catch (e) {
        // 静默失败，保留本地默认值
      }
    },
    async loginStudent() {
      if (!this.studentForm.student_no || !this.studentForm.password) {
        this.$message.warning('请输入学号和密码')
        return
      }
      this.loading = true
      try {
        const resp = await fetch('http://localhost:3001/auth/student', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(this.studentForm)
        })
        if (!resp.ok) throw new Error((await resp.json()).error || '登录失败')
        const stu = await resp.json()
        // 设置登录态
        this.$store.commit('SET_AUTH', { userType: 'student', user: stu })
        // 首次登录需改密（根据设置的默认密码判断）
        await this.ensureDefaultPasswords()
        if (stu.password === this.defaultPasswords.student) {
          this.changeContext = 'student'
          this.tempStudent = stu
          this.changePwdVisible = true
        } else {
          this.$message.success('登录成功')
          this.$router.push('/')
        }
      } catch (e) {
        this.$message.error(e.message)
      } finally {
        this.loading = false
      }
    },
    async loginTeacher() {
      if (!this.teacherForm.employee_no || !this.teacherForm.password) {
        this.$message.warning('请输入工号和密码')
        return
      }
      this.loading = true
      try {
        const resp = await fetch('http://localhost:3001/auth/teacher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(this.teacherForm)
        })
        if (!resp.ok) throw new Error((await resp.json()).error || '登录失败')
        const teacher = await resp.json()
        this.$store.commit('SET_AUTH', { userType: 'teacher', user: teacher })
        // 首次登录需改密（根据设置的默认密码判断）
        await this.ensureDefaultPasswords()
        if (teacher.password === this.defaultPasswords.teacher) {
          this.changeContext = 'teacher'
          this.tempTeacher = teacher
          this.changePwdVisible = true
        } else {
          this.$message.success('登录成功')
          this.$router.push('/')
        }
      } catch (e) {
        this.$message.error(e.message)
      } finally {
        this.loading = false
      }
    },
    cancelChangePwd() {
      this.$message.info('已取消修改密码，请重新登录')
      this.$store.commit('LOGOUT')
      this.changePwdVisible = false
      if (this.changeContext === 'student') {
        this.tempStudent = null
        this.studentForm.password = ''
      } else if (this.changeContext === 'teacher') {
        this.tempTeacher = null
        this.teacherForm.password = ''
      }
      this.changeContext = null
    },
    async confirmChangePwd() {
      const { newPassword, confirmPassword } = this.changePwdForm
      if (!newPassword || !confirmPassword) {
        this.$message.warning('请输入新密码并确认密码')
        return
      }
      if (newPassword !== confirmPassword) {
        this.$message.error('两次输入的密码不一致')
        return
      }
      await this.ensureDefaultPasswords()
      const defaultPwd = this.changeContext === 'teacher' ? this.defaultPasswords.teacher : this.defaultPasswords.student
      if (newPassword === defaultPwd) {
        this.$message.error('新密码不能为默认密码')
        return
      }
      if (this.changeContext === 'student' && !this.tempStudent) return
      if (this.changeContext === 'teacher' && !this.tempTeacher) return
      this.loading = true
      try {
        if (this.changeContext === 'student') {
          const resp = await fetch(`http://localhost:3001/students/${this.tempStudent.id}/password`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ new_password: newPassword })
          })
          if (!resp.ok) throw new Error(await this.readErrorMessage(resp, '修改密码失败'))
          this.$store.commit('UPDATE_STUDENT_PASSWORD', { id: this.tempStudent.id, newPassword })
          this.$message.success('密码修改成功，已登录')
          this.changePwdVisible = false
          this.$router.push('/')
        } else if (this.changeContext === 'teacher') {
          const resp = await fetch(`http://localhost:3001/teachers/${this.tempTeacher.id}/password`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ new_password: newPassword })
          })
          if (!resp.ok) throw new Error(await this.readErrorMessage(resp, '修改密码失败'))
          this.$store.commit('UPDATE_TEACHER_PASSWORD', { id: this.tempTeacher.id, newPassword })
          this.$message.success('密码修改成功，已登录')
          this.changePwdVisible = false
          this.$router.push('/')
        }
      } catch (e) {
        this.$message.error(e.message)
      } finally {
        this.loading = false
      }
    }
  }
}
</script>

<style scoped>
.login-page { display: flex; justify-content: center; align-items: center; height: 80vh; }
.login-card { width: 480px; }
</style>