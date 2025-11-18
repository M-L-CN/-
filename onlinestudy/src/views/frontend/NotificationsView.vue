<template>
  <div class="notifications-page">
    <el-card class="box-card" shadow="hover">
      <div slot="header" class="clearfix">
        <span>通知中心</span>
        <div style="float:right">
          <el-button size="mini" @click="markAllRead" :disabled="!unreadCount">标记全部已读</el-button>
        </div>
      </div>
      <div class="filter-bar">
        <el-tabs v-model="tab" class="filter-tabs">
          <el-tab-pane label="未读" name="unread" />
          <el-tab-pane label="已读" name="read" />
        </el-tabs>
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          unlink-panels
          size="small"
          style="width: 360px"
        />
        <el-button size="mini" @click="dateRange = null">清空日期</el-button>
      </div>
      <div class="notif-list">
        <div v-for="n in filtered" :key="n.id" class="notif-item" :class="{ unread: !n.read }">
          <div class="notif-title">
            <i :class="iconClass(n)" />
            <span>{{ n.title }}</span>
            <span class="notif-time">{{ n.time }}</span>
          </div>
          <div class="notif-msg">{{ n.message }}</div>
          <div class="notif-actions">
            <el-button size="mini" @click="markRead(n)">{{ n.read ? '已读' : '标记已读' }}</el-button>
          </div>
        </div>
        <el-empty v-if="!filtered.length" description="暂无通知" />
      </div>
    </el-card>
  </div>
</template>

<script>
export default {
  name: 'NotificationsView',
  data() { return { tab: 'unread', dateRange: null } },
  created() {
    if (this.$store && this.$store.dispatch) this.$store.dispatch('LOAD_NOTIFICATIONS')
  },
  computed: {
    list() { return this.$store.state.notifications || [] },
    unreadCount() { return this.list.filter(n => !n.read).length },
    filtered() {
      const byTab = this.list.filter(n => this.tab === 'unread' ? !n.read : !!n.read)
      if (!this.dateRange || this.dateRange.length !== 2) return byTab
      const [start, end] = this.dateRange
      const startTs = start ? new Date(start).getTime() : null
      const endTs = end ? new Date(end).getTime() : null
      return byTab.filter(n => {
        const ts = new Date(n.time).getTime()
        if (startTs && ts < startTs) return false
        if (endTs && ts > endTs) return false
        return true
      })
    }
  },
  methods: {
    markRead(n) { this.$store.dispatch('MARK_NOTIFICATION_READ_REMOTE', n.id) },
    markAllRead() { this.$store.dispatch('MARK_ALL_NOTIFICATIONS_READ_REMOTE') },
    iconClass(n) {
      switch (n.type) {
        case 'publish': return 'el-icon-s-promotion'
        case 'deadline_soon': return 'el-icon-time'
        case 'deadline': return 'el-icon-warning'
        case 'class_all_submitted': return 'el-icon-s-flag'
        default: return 'el-icon-message'
      }
    },
    // 已移除测试插入逻辑
  }
}
</script>

<style scoped>
.notifications-page { padding: 20px; }
.filter-bar { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; background: #f9fbff; border: 1px solid #ebeef5; border-radius: 8px; padding: 8px 12px; }
.filter-tabs ::v-deep(.el-tabs__header) { margin: 0; }
.filter-tabs ::v-deep(.el-tabs__nav-wrap::after) { height: 0; }
.filter-tabs ::v-deep(.el-tabs__item) { padding: 0 10px; line-height: 32px; height: 32px; }
.filter-tabs ::v-deep(.el-tabs__active-bar) { height: 2px; background: var(--primary-color); }
.notif-list { margin-top: 8px; }
.notif-item { border-bottom: 1px solid #ebeef5; padding: 8px 0; }
.notif-item.unread .notif-title span:first-child { font-weight: 600; }
.notif-title { display: flex; align-items: center; justify-content: space-between; }
.notif-title i { margin-right: 6px; }
.notif-time { color: #909399; font-size: 12px; }
.notif-msg { margin: 4px 0 6px 22px; }
.notif-actions { display: flex; gap: 8px; margin-left: 22px; }
</style>