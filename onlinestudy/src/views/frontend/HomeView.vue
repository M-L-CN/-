<template>
  <div class="home">
    <el-card class="welcome-card" shadow="always">
      <div slot="header" class="clearfix">
        <span>{{ headerTitle }}</span>
      </div>

      <div v-if="isStudent">
        <p>欢迎，{{ userName }} 同学！这是在线学习平台学生首页。</p>
        <ul class="feature-list">
          <li>在线做题与练习。</li>
          <li>查看成绩与排名。</li>
          <li>了解课程与平台介绍。</li>
        </ul>
        <div class="actions">
          <el-button type="primary" @click="$router.push('/exercise')">开始练习</el-button>
          <el-button @click="$router.push('/score')">查看成绩</el-button>
          <el-button @click="$router.push('/about')">了解更多</el-button>
        </div>
      </div>

      <div v-else-if="isTeacher">
        <p>欢迎，{{ userName }} 老师！这是在线学习平台教师首页。</p>
        <ul class="feature-list">
          <li>发布与管理练习题目。</li>
          <li>批改学生作答并反馈。</li>
          <li>查看班级成绩与统计。</li>
        </ul>
        <div class="actions">
          <el-button type="primary" @click="$router.push('/teacher')">前往出题</el-button>
          <el-button @click="$router.push('/grading')">前往批改</el-button>
          <el-button @click="$router.push('/about')">平台介绍</el-button>
        </div>
      </div>

      <div v-else>
        <img alt="Vue logo" src="@/assets/logo.png" class="logo">
        <p>欢迎访问在线学习平台。请登录以开始学习或教学。</p>
        <div class="actions">
          <el-button type="primary" @click="$router.push('/login')">登录</el-button>
          <el-button @click="$router.push('/about')">了解更多</el-button>
        </div>
      </div>
    </el-card>
  </div>
  
</template>

<script>
export default {
  name: 'HomeView',
  computed: {
    isStudent() { return this.$store.state.auth && this.$store.state.auth.userType === 'student' },
    isTeacher() { return this.$store.state.auth && this.$store.state.auth.userType === 'teacher' },
    userName() {
      const u = this.$store.state.auth && this.$store.state.auth.user
      return (u && (u.name || u.student_name || u.teacher_name)) || ''
    },
    headerTitle() {
      if (this.isStudent) return '学生首页'
      if (this.isTeacher) return '教师首页'
      return '在线学习平台'
    }
  }
}
</script>

<style scoped>
.home { padding: 24px; }
.welcome-card { max-width: 900px; margin: 0 auto; }
.logo { width: 120px; display: block; margin: 16px auto; }
.feature-list { margin: 12px 0 16px; }
.feature-list li { line-height: 1.8; }
.actions { display: flex; gap: 12px; flex-wrap: wrap; }
</style>
