import Vue from 'vue'
import Vuex from 'vuex'

Vue.use(Vuex)

// 从 sessionStorage 读取已持久化的登录态（当前标签页）
let persistedAuth = null
try {
  const raw = sessionStorage.getItem('auth')
  if (raw) persistedAuth = JSON.parse(raw)
} catch (e) {
  persistedAuth = null
}

export default new Vuex.Store({
  state: {
    notifications: [],
    historyExercises: [],
    assignedExercises: [],
    currentStudent: (persistedAuth && persistedAuth.userType === 'student' && persistedAuth.user) ?
      { id: persistedAuth.user.id, name: persistedAuth.user.name, classId: persistedAuth.user.class_id, className: persistedAuth.user.class_name } :
      { id: 'stu1', name: '张三', classId: 'class1' },
    studentSubmissions: [
      // 示例数据：将根据已下发作业关联，status: graded|pending
      // { exerciseId: 'example-id', studentId: 'stu1', status: 'graded', score: 95, submittedAt: '2024-04-01 12:00', detail: { correct: 28, total: 30 } }
    ],
    auth: persistedAuth && typeof persistedAuth === 'object' ? persistedAuth : {
      isAuthenticated: false,
      userType: null, // 'student' | 'teacher' | 'admin'
      user: null
    },
    // 初始示例数据；将通过 SET_CLASSES 替换为后端真实数据
    classes: [],
    classSizes: {
      class1: 40,
      class2: 38,
      class3: 42,
      class4: 41
    }
  },
  getters: {
  },
  mutations: {
    ADD_NOTIFICATION(state, n) {
      state.notifications.unshift({ ...n })
    },
    MARK_NOTIFICATION_READ(state, id) {
      const n = state.notifications.find(x => x.id === id)
      if (n) n.read = true
    },
    MARK_ALL_NOTIFICATIONS_READ(state) {
      state.notifications.forEach(n => { n.read = true })
    },
    ADD_HISTORY_EXERCISE(state, ex) {
      state.historyExercises.unshift({ ...ex })
    },
    MARK_EXERCISE_DEADLINE_NOTIFIED(state, id) {
      const e = state.historyExercises.find(x => x.id === id)
      if (e) e.deadlineNotified = true
    },
    UPDATE_HISTORY_EXERCISE_FLAGS(state, { id, flag, value }) {
      const e = state.historyExercises.find(x => x.id === id)
      if (e) e[flag] = value
    },
    ADD_STUDENT_SUBMISSION(state, payload) {
      state.studentSubmissions.unshift({ ...payload })
    },
    UPDATE_STUDENT_SUBMISSION(state, payload) {
      const idx = state.studentSubmissions.findIndex(s => s.exerciseId === payload.exerciseId && s.studentId === payload.studentId)
      if (idx !== -1) state.studentSubmissions.splice(idx, 1, { ...state.studentSubmissions[idx], ...payload })
    },
    SET_AUTH(state, { userType, user }) {
      state.auth.isAuthenticated = true
      state.auth.userType = userType
      state.auth.user = user
      if (userType === 'student') {
        state.currentStudent = { id: user.id, name: user.name, classId: user.class_id, className: user.class_name }
      }
    },
    LOGOUT(state) {
      state.auth.isAuthenticated = false
      state.auth.userType = null
      state.auth.user = null
    },
    SET_CLASSES(state, classes) {
      // 期望 classes 为后端返回的数组：{ id, class_id, class_name, grade_year }
      // 转换为 { label, value } 以兼容现有组件使用
      const mapped = (Array.isArray(classes) ? classes : []).map(c => ({
        label: c.class_name || c.class_id || String(c.id),
        value: c.class_id || String(c.id)
      }))
      state.classes = mapped
    },
    UPDATE_STUDENT_PASSWORD(state, { id, newPassword }) {
      if (state.auth.userType === 'student' && state.auth.user && state.auth.user.id === id) {
        state.auth.user.password = newPassword
      }
    },
    UPDATE_TEACHER_PASSWORD(state, { id, newPassword }) {
      if (state.auth.userType === 'teacher' && state.auth.user && state.auth.user.id === id) {
        state.auth.user.password = newPassword
      }
    },
    SET_ASSIGNED_EXERCISES(state, list) {
      state.assignedExercises = Array.isArray(list) ? list.map(x => ({ ...x })) : []
    },
    UPDATE_ASSIGNED_EXERCISE_FLAGS(state, { id, flag, value }) {
      const e = state.assignedExercises.find(x => x.id === id)
      if (e) e[flag] = value
    }
  },
  actions: {
    async LOAD_NOTIFICATIONS({ commit, state }, { read, start, end } = {}) {
      try {
        const { listNotifications } = await import('@/utils/api/notifications')
        const userType = state.auth && state.auth.userType
        const userId = state.auth && state.auth.user && state.auth.user.id
        if (!userType || !userId) return
        const rows = await listNotifications({ userType, userId, read, start, end })
        commit('SET_ASSIGNED_EXERCISES', state.assignedExercises)
        state.notifications = Array.isArray(rows) ? rows.map(r => ({
          id: r.id,
          type: r.type,
          title: r.title,
          message: r.message,
          time: new Date(r.created_at).toLocaleString(),
          read: !!r.read,
          payload: r.payload || (r.exercise_set_id ? { exerciseId: r.exercise_set_id } : null)
        })) : []
      } catch (_) {}
    },
    async MARK_NOTIFICATION_READ_REMOTE({ commit, state }, id) {
      try {
        const { markRead } = await import('@/utils/api/notifications')
        await markRead(id)
        commit('MARK_NOTIFICATION_READ', id)
      } catch (_) {}
    },
    async MARK_ALL_NOTIFICATIONS_READ_REMOTE({ state, commit }) {
      try {
        const { markAllRead } = await import('@/utils/api/notifications')
        const userType = state.auth && state.auth.userType
        const userId = state.auth && state.auth.user && state.auth.user.id
        if (!userType || !userId) return
        await markAllRead({ userType, userId })
        commit('MARK_ALL_NOTIFICATIONS_READ')
      } catch (_) {}
    },
    async ADD_NOTIFICATION_REMOTE({ state, dispatch }, payload) {
      try {
        const { addNotification } = await import('@/utils/api/notifications')
        const userType = state.auth && state.auth.userType
        const userId = state.auth && state.auth.user && state.auth.user.id
        if (!userType || !userId) return
        await addNotification({ user_type: userType, user_id: userId, ...payload })
        await dispatch('LOAD_NOTIFICATIONS')
      } catch (_) {}
    }
  },
  modules: {
  }
})
