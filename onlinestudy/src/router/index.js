import Vue from 'vue'
import VueRouter from 'vue-router'
import HomeView from '../views/frontend/HomeView.vue'
import store from '../store'

Vue.use(VueRouter)

const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView
  },
  {
    path: '/login',
    name: 'login',
    component: () => import(/* webpackChunkName: "login" */ '../views/frontend/LoginView.vue')
  },
  {
    path: '/admin/students',
    name: 'admin-students',
    meta: { requiresAdmin: true },
    component: () => import(/* webpackChunkName: "admin-students" */ '../views/admin/StudentAdminView.vue')
  },
  {
    path: '/admin/teachers',
    name: 'admin-teachers',
    meta: { requiresAdmin: true },
    component: () => import(/* webpackChunkName: "admin-teachers" */ '../views/admin/TeacherAdminView.vue')
  },
  {
    path: '/admin/classes',
    name: 'admin-classes',
    meta: { requiresAdmin: true },
    component: () => import(/* webpackChunkName: "admin-classes" */ '../views/admin/ClassAdminView.vue')
  },
  {
    path: '/admin/default-passwords',
    name: 'admin-default-passwords',
    meta: { requiresAdmin: true },
    component: () => import(/* webpackChunkName: "admin-default-passwords" */ '../views/admin/DefaultPasswordAdminView.vue')
  },
  {
    path: '/admin/login',
    name: 'admin-login',
    component: () => import(/* webpackChunkName: "admin-login" */ '../views/admin/AdminLoginView.vue')
  },
  {
    path: '/admin/exercises',
    name: 'admin-exercises',
    meta: { requiresAdmin: true },
    component: () => import(/* webpackChunkName: "admin-exercises" */ '../views/admin/ExerciseAdminView.vue')
  },
  {
    path: '/about',
    name: 'about',
    // route level code-splitting
    // this generates a separate chunk (about.[hash].js) for this route
    // which is lazy-loaded when the route is visited.
    component: () => import(/* webpackChunkName: "about" */ '../views/frontend/AboutView.vue')
  },
  {
    path: '/exercise',
    name: 'exercise',
    component: () => import(/* webpackChunkName: "exercise" */ '../views/frontend/ExerciseView.vue')
  },
  {
    path: '/exercise/:id/answer',
    name: 'exercise-answer',
    component: () => import(/* webpackChunkName: "exercise-answer" */ '../views/frontend/ExerciseAnswerView.vue')
  },
  {
    path: '/score',
    name: 'score',
    component: () => import(/* webpackChunkName: "score" */ '../views/frontend/ScoreView.vue')
  },
  {
    path: '/teacher',
    name: 'teacher',
    component: () => import(/* webpackChunkName: "teacher" */ '../views/frontend/TeacherView.vue')
  },
  {
    path: '/grading',
    name: 'grading',
    component: () => import(/* webpackChunkName: "grading" */ '../views/frontend/GradingView.vue')
  }
  ,
  {
    path: '/grading/:exerciseId/student/:studentId',
    name: 'grading-detail',
    component: () => import(/* webpackChunkName: "grading-detail" */ '../views/frontend/GradingDetailView.vue')
  }
  ,
  {
    path: '/grading/:exerciseId/class/:classId',
    name: 'grading-class',
    component: () => import(/* webpackChunkName: "grading-class" */ '../views/frontend/GradingClassView.vue')
  }
  ,
  {
    path: '/notifications',
    name: 'notifications',
    component: () => import(/* webpackChunkName: "notifications" */ '../views/frontend/NotificationsView.vue')
  }
  ,
  {
    path: '/practice-self',
    name: 'practice-self',
    component: () => import(/* webpackChunkName: "practice-self" */ '../views/frontend/StudentPracticeView.vue')
  }
]

const router = new VueRouter({
  mode: 'history',
  base: process.env.BASE_URL,
  routes
})

// 路由守卫：未登录时强制进入登录页
router.beforeEach((to, from, next) => {
  const publicPaths = ['/login', '/admin/login']
  const isPublic = publicPaths.includes(to.path)
  // 直接使用引入的 store，避免刷新早期 router.app.$store 为空
  const authed = store && store.state && store.state.auth && store.state.auth.isAuthenticated
  if (!isPublic && !authed) {
    next('/login')
  } else {
    // 仅管理员可访问后台管理路由
    if (to.matched.some(r => r.meta && r.meta.requiresAdmin)) {
      const isAdmin = store && store.state && store.state.auth && store.state.auth.userType === 'admin'
      if (!isAdmin) {
        return next('/admin/login')
      }
    }
    next()
  }
})

export default router
