import Vue from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'
import ElementUI from 'element-ui'
import 'element-ui/lib/theme-chalk/index.css'

Vue.config.productionTip = false

Vue.use(ElementUI)

// 持久化登录态到 sessionStorage（仅当前标签页有效）
try {
  // 监听所有 mutation，按需持久化/清理
  store.subscribe((mutation, state) => {
    const t = mutation.type
    if (t === 'SET_AUTH' || t === 'UPDATE_STUDENT_PASSWORD' || t === 'UPDATE_TEACHER_PASSWORD') {
      try { sessionStorage.setItem('auth', JSON.stringify(state.auth)) } catch (e) {}
    } else if (t === 'LOGOUT') {
      try { sessionStorage.removeItem('auth') } catch (e) {}
    }
  })
} catch (e) {
  // 非浏览器环境或 localStorage 不可用时忽略
}

new Vue({
  router,
  store,
  render: h => h(App)
}).$mount('#app')
