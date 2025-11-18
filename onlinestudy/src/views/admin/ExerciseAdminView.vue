<template>
  <div class="exercise-admin">
    <el-card shadow="hover">
      <div slot="header" class="clearfix header-actions">
        <span>题库维护</span>
        <div>
          <el-button type="danger" size="mini" :loading="purgeLoading" @click="handlePurge">
            清空题库数据
          </el-button>
        </div>
      </div>

      <el-alert title="操作说明" type="warning" show-icon :closable="false" style="margin-bottom:12px">
        <p>本操作将清空以下数据表：</p>
        <ul>
          <li>习题集：exercise_sets</li>
          <li>学生待完成习题：student_exercises</li>
          <li>学生答案存储：student_answers</li>
        </ul>
        <p>清空后不可恢复，请谨慎操作。</p>
      </el-alert>

      <el-descriptions :column="2" border title="建议操作流程">
        <el-descriptions-item label="备份">
          建议先备份数据库或导出相关表数据
        </el-descriptions-item>
        <el-descriptions-item label="确认">
          点击「清空题库数据」并按提示输入确认码
        </el-descriptions-item>
      </el-descriptions>
    </el-card>
  </div>
  </template>

<script>
export default {
  name: 'ExerciseAdminView',
  data() {
    return {
      purgeLoading: false
    }
  },
  methods: {
    async handlePurge() {
      try {
        await this.$confirm('此操作将清空题库相关数据（不可恢复）。是否继续？', '警告', { type: 'warning' })
        const { value } = await this.$prompt('请输入确认码 PURGE 以继续', '二次确认', {
          confirmButtonText: '确定', cancelButtonText: '取消', inputPlaceholder: '输入 PURGE', inputValidator: v => v === 'PURGE' ? true : '确认码不正确'
        })
        if (value !== 'PURGE') return
        this.purgeLoading = true
        const resp = await fetch('http://localhost:3001/admin/purge_exercises', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'PURGE' })
        })
        if (!resp.ok) {
          let msg = '清空失败'
          try { const j = await resp.json(); if (j && j.error) msg = j.error } catch (_) {}
          throw new Error(msg)
        }
        this.$message.success('已清空题库相关数据')
      } catch (e) {
        if (e !== 'cancel') this.$message.error(e.message || '操作取消')
      } finally {
        this.purgeLoading = false
      }
    }
  }
}
</script>

<style scoped>
.exercise-admin { padding: 20px; }
.header-actions { display: flex; justify-content: space-between; align-items: center; }
.header-actions > div { display: flex; gap: 8px; }
ul { margin: 6px 0 0 18px; }
</style>