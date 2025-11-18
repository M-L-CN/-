<template>
  <el-container style="height: 100vh">
    <el-header height="56px" class="app-header">
      <div class="brand">{{ isAdminSection ? '后台管理' : '在线学习平台' }}</div>
      <div class="header-right">
        <el-popover placement="bottom" width="360" trigger="click" v-model="notifPopoverVisible">
          <div class="notif-header" style="display:flex;justify-content:space-between;align-items:center;">
            <span>通知</span>
            <el-button size="mini" @click="markAllRead" :disabled="unreadCount === 0">一键已读</el-button>
          </div>
          <div v-if="!notifications.length" class="notif-empty">暂无通知</div>
          <div v-else class="notif-list">
            <div v-for="n in notifications" :key="n.id" class="notif-item" :class="{ unread: !n.read }">
              <div class="notif-title">
                <i :class="n.type === 'publish' ? 'el-icon-s-promotion' : 'el-icon-time'"></i>
                <span>{{ n.title }}</span>
                <span class="notif-time">{{ n.time }}</span>
              </div>
              <div class="notif-msg">{{ n.message }}</div>
              <div class="notif-actions">
                <el-button v-if="n.type === 'deadline'" type="primary" size="mini" @click="openDeadlineDetails(n)">查看答题详情</el-button>
                <el-button size="mini" @click="markRead(n)">{{ n.read ? '已读' : '标记已读' }}</el-button>
              </div>
            </div>
          </div>
          <el-badge slot="reference" :value="unreadCount" class="notif-badge" :hidden="unreadCount === 0">
            <i class="el-icon-bell"></i>
          </el-badge>
        </el-popover>
        <el-button v-if="isAuthenticated" type="text" icon="el-icon-switch-button" @click="logout" style="margin-left:12px;">退出登录</el-button>
      </div>
    </el-header>
    <el-container>
      <el-aside v-if="!isLoginRoute" width="200px" class="app-aside">
        <template v-if="isAdminSection">
          <el-menu :default-active="$route.path" router class="side-menu">
            <el-menu-item index="/admin/students">
              <i class="el-icon-user"></i>
              <span>学生账号管理</span>
            </el-menu-item>
            <el-menu-item index="/admin/teachers">
              <i class="el-icon-s-custom"></i>
              <span>教师账号管理</span>
            </el-menu-item>
            <el-menu-item index="/admin/classes">
              <i class="el-icon-s-grid"></i>
              <span>班级管理</span>
            </el-menu-item>
          </el-menu>
        </template>
        <template v-else>
          <!-- 学生菜单 -->
          <el-menu v-if="isStudent" :default-active="$route.path" router class="side-menu">
            <el-menu-item index="/">
              <i class="el-icon-house"></i>
              <span>首页</span>
            </el-menu-item>
            <el-menu-item index="/exercise">
              <i class="el-icon-edit"></i>
              <span>做题</span>
            </el-menu-item>
            <el-menu-item index="/score">
              <i class="el-icon-data-line"></i>
              <span>成绩查看</span>
            </el-menu-item>
            <el-menu-item index="/practice-self">
              <i class="el-icon-edit"></i>
              <span>自主练习</span>
            </el-menu-item>
            <el-menu-item index="/notifications">
              <el-badge :value="unreadCount" :hidden="unreadCount === 0" class="menu-badge">
                <i class="el-icon-bell"></i>
              </el-badge>
              <span>通知</span>
            </el-menu-item>
            <el-menu-item index="/about">
              <i class="el-icon-info"></i>
              <span>关于</span>
            </el-menu-item>
          </el-menu>
          <!-- 教师菜单 -->
          <el-menu v-else-if="isTeacher" :default-active="$route.path" router class="side-menu">
            <el-menu-item index="/">
              <i class="el-icon-house"></i>
              <span>首页</span>
            </el-menu-item>
            <el-menu-item index="/teacher">
              <i class="el-icon-edit-outline"></i>
              <span>教师出题</span>
            </el-menu-item>
            <el-menu-item index="/grading">
              <i class="el-icon-s-check"></i>
              <span>批改习题</span>
            </el-menu-item>
            <el-menu-item index="/notifications">
              <el-badge :value="unreadCount" :hidden="unreadCount === 0" class="menu-badge">
                <i class="el-icon-bell"></i>
              </el-badge>
              <span>通知</span>
            </el-menu-item>
            <el-menu-item index="/about">
              <i class="el-icon-info"></i>
              <span>关于</span>
            </el-menu-item>
          </el-menu>
        </template>
      </el-aside>
      <el-main class="app-main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
  
</template>

<script>
export default {
  name: 'AppRoot',
  data() {
    return {
      notifPopoverVisible: false,
      deadlineTimer: null,
      assignedTimer: null,
      detailsDialogVisible: false,
      detailsExercise: null,
      detailsStats: []
    }
  },
  computed: {
    isLoginRoute() {
      const p = this.$route && this.$route.path
      return p === '/login' || p === '/admin/login'
    },
    isAdminSection() {
      const matched = this.$route && this.$route.matched || []
      return matched.some(r => r.meta && r.meta.requiresAdmin)
    },
    isStudent() {
      const s = this.$store && this.$store.state && this.$store.state.auth
      return !!(s && s.isAuthenticated && s.userType === 'student')
    },
    isTeacher() {
      const s = this.$store && this.$store.state && this.$store.state.auth
      return !!(s && s.isAuthenticated && s.userType === 'teacher')
    },
    isAuthenticated() {
      const s = this.$store && this.$store.state && this.$store.state.auth
      return !!(s && s.isAuthenticated)
    },
    notifications() {
      return this.$store.state.notifications || []
    },
    unreadCount() {
      return this.notifications.filter(n => !n.read).length
    },
    historyExercises() {
      return this.$store.state.historyExercises || []
    },
    classSizes() {
      return this.$store.state.classSizes || {}
    }
  },
  methods: {
    logout() {
      // 退出登录并跳转到对应登录页
      this.$store.commit('LOGOUT')
      this.notifPopoverVisible = false
      this.$message.success('已退出登录')
      if (this.isAdminSection) {
        this.$router.push('/admin/login')
      } else {
        this.$router.push('/login')
      }
    },
    markRead(n) {
      this.$store.dispatch('MARK_NOTIFICATION_READ_REMOTE', n.id)
    },
    markAllRead() {
      this.$store.dispatch('MARK_ALL_NOTIFICATIONS_READ_REMOTE')
    },
    openDeadlineDetails(n) {
      const ex = this.historyExercises.find(e => e.id === (n.payload && n.payload.exerciseId))
      if (!ex) {
        this.$message.warning('未找到习题详情')
        return
      }
      this.detailsExercise = ex
      this.detailsStats = this.computeClassStats(ex)
      this.$alert(
        this.renderDetailsHtml(this.detailsExercise, this.detailsStats),
        '截止答题详情',
        { dangerouslyUseHTMLString: true, confirmButtonText: '关闭' }
      )
    },
    computeClassStats(exercise) {
      const stats = []
      const classes = exercise.classes || []
      classes.forEach(cid => {
        const total = this.classSizes[cid] || 40
        const submitted = Math.floor(total * (0.5 + Math.random() * 0.5))
        const unsubmitted = total - submitted
        stats.push({
          classId: cid,
          className: this.getClassName(cid),
          total,
          submitted,
          unsubmitted
        })
      })
      return stats
    },
    renderDetailsHtml(ex, stats) {
      const rows = stats.map(s => `<tr><td>${s.className}</td><td>${s.total}</td><td style="color:#67c23a">${s.submitted}</td><td style="color:#f56c6c">${s.unsubmitted}</td></tr>`).join('')
      return `
        <div>
          <div style="margin-bottom:8px;">习题：${ex.name}（截止：${ex.deadline || '未设置'}）</div>
          <table style="width:100%;border-collapse:collapse;">
            <thead>
              <tr><th style="text-align:left;">班级</th><th style="text-align:left;">总人数</th><th style="text-align:left;">已提交</th><th style="text-align:left;">未提交</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `
    },
    getClassName(cid) {
      const classes = this.$store.state.classes || []
      const found = classes.find(c => c.value === cid)
      return found ? found.label : cid
    },
    checkDeadlines() {
      const now = Date.now()
      this.historyExercises.forEach(ex => {
        if (!ex.deadline) return
        const deadlineTs = new Date(ex.deadline).getTime()
        // 即将截止提醒（提前5分钟）
        if (!ex.deadlineSoonNotified && deadlineTs && now >= (deadlineTs - 5 * 60 * 1000) && now < deadlineTs) {
          this.$store.dispatch('ADD_NOTIFICATION_REMOTE', {
            type: 'deadline_soon',
            title: '作业即将截止',
            message: `作业名称：${ex.name}，将在5分钟后截止，请尽快提交`,
            payload: { exerciseId: ex.id, exerciseName: ex.name },
            exercise_set_id: ex.id,
            dedupe_key: `deadline_soon:${ex.id}:student:${this.$store.state.currentStudent && this.$store.state.currentStudent.id}`
          })
          this.$store.commit('UPDATE_HISTORY_EXERCISE_FLAGS', { id: ex.id, flag: 'deadlineSoonNotified', value: true })
        }
        // 到期提醒
        if (!ex.deadlineNotified && deadlineTs && now >= deadlineTs) {
          this.$store.dispatch('ADD_NOTIFICATION_REMOTE', {
            type: 'deadline',
            title: '作业已截止',
            message: `作业名称：${ex.name}，已到提交截止时间`,
            payload: { exerciseId: ex.id, exerciseName: ex.name },
            exercise_set_id: ex.id,
            dedupe_key: `deadline:${ex.id}:student:${this.$store.state.currentStudent && this.$store.state.currentStudent.id}`
          })
          this.$store.commit('MARK_EXERCISE_DEADLINE_NOTIFIED', ex.id)
        }
      })
    },
    async checkAssigned() {
      if (!this.isStudent) return
      try {
        const sid = this.$store && this.$store.state && this.$store.state.currentStudent && this.$store.state.currentStudent.id
        if (!sid) return
        const { listAssignedExercises } = await import('@/utils/api/exercises')
        const rows = await listAssignedExercises(sid)
        const mapped = (rows || []).map(r => ({
          id: r.exercise_set_id,
          name: r.name,
          quantity: r.quantity,
          range: { min: r.range_min, max: r.range_max },
          publishTime: r.publish_time ? new Date(r.publish_time).toLocaleString() : '',
          deadline: r.deadline ? new Date(r.deadline).toLocaleString() : ''
        }))
        const prev = this.$store.state.assignedExercises || []
        const prevIds = new Set(prev.map(x => x.id))
        mapped.forEach(ex => {
          if (!prevIds.has(ex.id)) {
            this.$store.dispatch('ADD_NOTIFICATION_REMOTE', {
              type: 'publish',
              title: '老师下发了新作业',
              message: `作业名称：${ex.name}，请按时完成并提交`,
              payload: { exerciseId: ex.id, exerciseName: ex.name },
              exercise_set_id: ex.id,
              dedupe_key: `publish:${ex.id}:student:${sid}`
            })
          }
        })
        try { this.$store.commit('SET_ASSIGNED_EXERCISES', mapped) } catch (_) {}
      } catch (_) {}
    }
  },
  mounted() {
    this.deadlineTimer = setInterval(this.checkDeadlines, 5000)
    this.assignedTimer = setInterval(this.checkAssigned, 5000)
    if (this.$store && this.$store.dispatch) this.$store.dispatch('LOAD_NOTIFICATIONS')
  },
  beforeDestroy() {
    if (this.deadlineTimer) clearInterval(this.deadlineTimer)
    if (this.assignedTimer) clearInterval(this.assignedTimer)
  }
}
</script>

<style>
:root {
  --primary-color: #67C23A; /* 绿色 */
  --accent-color: #E6A23C;  /* 暖色系橙 */
  --hover-bg: #FFF7E6;      /* 暖色悬浮底 */
  --active-bg: #F0F9EB;     /* 绿色激活底 */
  --active-shadow: rgba(103, 194, 58, 0.15);
}
html, body, #app {
  height: 100%;
}
.app-header {
  display: flex;
  align-items: center;
  padding: 0 16px;
  justify-content: space-between;
}
.brand {
  font-size: 16px;
  font-weight: 600;
}
.app-aside {
  border-right: 1px solid #ebeef5;
  background: linear-gradient(180deg, #FFFDF7 0%, #FFFFFF 100%);
  padding-top: 8px;
  padding-bottom: 8px;
}
.side-menu {
  border-right: none;
  background: transparent;
  padding: 4px 0;
}
.side-menu .el-menu-item {
  height: 44px;
  line-height: 44px;
  border-radius: 8px;
  margin: 6px 10px;
  transition: all .2s ease;
}
.side-menu .el-menu-item i {
  margin-right: 8px;
  color: #909399;
  transition: color .2s ease;
}
.side-menu .el-menu-item:hover {
  background: var(--hover-bg);
  transform: translateX(2px);
}
.side-menu .el-menu-item.is-active {
  background: var(--active-bg);
  color: var(--primary-color);
  border-left: 3px solid var(--primary-color);
  box-shadow: 0 2px 8px var(--active-shadow);
}
.side-menu .el-menu-item.is-active i {
  color: var(--primary-color);
}
.side-menu .el-menu-item:focus {
  outline: none;
}
.side-menu .el-menu-item .el-icon {
  font-size: 18px;
}
.app-main {
  background: #fff;
}
.header-right { display: flex; align-items: center; }
.notif-badge i { font-size: 18px; cursor: pointer; }
.menu-badge { margin-right: 8px; }
.notif-header { font-weight: 600; margin-bottom: 8px; }
.notif-empty { color: #909399; }
.notif-list { max-height: 320px; overflow-y: auto; }
.notif-item { border-bottom: 1px solid #ebeef5; padding: 6px 0; }
.notif-item.unread .notif-title span:first-child { font-weight: 600; }
.notif-title { display: flex; align-items: center; justify-content: space-between; }
.notif-title i { margin-right: 6px; }
.notif-time { color: #909399; font-size: 12px; }
.notif-msg { margin: 4px 0 6px 22px; }
.notif-actions { display: flex; gap: 8px; margin-left: 22px; }
</style>
