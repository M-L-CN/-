<template>
  <div class="admin-login-page">
    <el-card class="login-card" shadow="always">
      <div slot="header" class="clearfix">
        <span>管理员登录</span>
      </div>
      <el-form :model="form" label-width="100px" @keyup.enter.native="login">
        <el-form-item label="用户名">
          <el-input v-model="form.username" placeholder="admin" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="form.password" type="password" placeholder="" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="loading" @click="login">登录</el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script>
export default {
  name: 'AdminLoginView',
  data() {
    return {
      form: { username: '', password: '' },
      loading: false
    }
  },
  methods: {
    async login() {
      if (!this.form.username || !this.form.password) {
        this.$message.warning('请输入用户名和密码')
        return
      }
      this.loading = true
      try {
        const resp = await fetch('http://localhost:3001/auth/admin', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.form)
        })
        if (!resp.ok) throw new Error((await resp.json()).error || '登录失败')
        const admin = await resp.json()
        this.$store.commit('SET_AUTH', { userType: 'admin', user: admin })
        this.$message.success('管理员登录成功')
        this.$router.push('/admin/students')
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
.admin-login-page { display: flex; justify-content: center; align-items: center; height: 80vh; }
.login-card { width: 480px; }
</style>