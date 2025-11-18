<template>
  <div class="about-page">
    <el-card class="box-card" shadow="hover">
      <div slot="header" class="clearfix">
        <span>关于在线学习平台</span>
      </div>
      <div class="intro">
        <p>本平台面向中小学数学口算练习，支持教师出题下发、学生在线作答与成绩查看，提升课堂与家庭练习效率。</p>
      </div>
      <el-divider>主要功能</el-divider>
      <div class="features">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-card shadow="never" class="feature-card">
              <div class="feature-title"><i class="el-icon-edit-outline"></i><span>教师出题与下发</span></div>
              <p>支持自动生成/文件导入题目，按班级下发并设置截止时间，系统跟踪提交与批改进度。</p>
            </el-card>
          </el-col>
          <el-col :span="12">
            <el-card shadow="never" class="feature-card">
              <div class="feature-title"><i class="el-icon-edit"></i><span>学生在线作答</span></div>
              <p>学生在题目页集中作答，支持进度保存与作答计时，提交后由老师批改评分。</p>
            </el-card>
          </el-col>
          <el-col :span="12">
            <el-card shadow="never" class="feature-card">
              <div class="feature-title"><i class="el-icon-data-line"></i><span>成绩统计与查看</span></div>
              <p>学生可查看历史成绩与每题详情，教师掌握班级作答进度、平均分与分布统计。</p>
            </el-card>
          </el-col>
          <el-col :span="12">
            <el-card shadow="never" class="feature-card">
              <div class="feature-title"><i class="el-icon-time"></i><span>截止与提醒</span></div>
              <p>平台提供下发与截止提醒，帮助按时完成练习，保障课堂节奏。</p>
            </el-card>
          </el-col>
        </el-row>
      </div>
      <el-divider>设计理念</el-divider>
      <div class="philosophy">
        <p>我们希望以简洁、友好的交互提升学习体验：绿色主色体现鼓励与成长，暖色系强调提示与状态，帮助师生高效完成练习与教学。</p>
      </div>
    </el-card>
  </div>
  </template>

<style scoped>
.about-page { padding: 20px; }
.intro { margin-bottom: 12px; color: #606266; }
.features { margin-bottom: 12px; }
.feature-card { min-height: 120px; }
.feature-title { display: flex; align-items: center; gap: 8px; font-weight: 600; margin-bottom: 6px; }
.philosophy { color: #606266; }
</style>
