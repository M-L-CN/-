<template>
  <div class="teacher-page">
    <!-- 标签页切换 -->
    <el-tabs v-model="activeListTab" @tab-click="handleListTabClick">
      <!-- 待发布习题列表 -->
      <el-tab-pane label="待发布习题" name="pending">
        <el-row :gutter="20" style="margin-bottom: 20px">
          <el-col :span="24">
            <el-button type="primary" @click="showCreateDialog">
              <i class="el-icon-plus"></i> 创建习题
            </el-button>
          </el-col>
        </el-row>

        <el-table :data="exerciseSets" style="width: 100%">
          <el-table-column prop="name" label="习题名称" width="200">
            <template v-slot="{ row }">
              <span>{{ row.name }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="quantity" label="题目数量" width="120">
            <template v-slot="{ row }">
              <el-tag size="medium">{{ row.quantity }}题</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="range" label="数值范围" width="180">
            <template v-slot="{ row }">
              <span>{{ row.range.min }} - {{ row.range.max }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="createTime" label="创建时间" width="180">
            <template v-slot="{ row }">
              <i class="el-icon-time"></i>
              <span style="margin-left: 5px">{{ row.createTime }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作">
            <template v-slot="{ row }">
              <el-button
                size="mini"
                type="primary"
                @click="previewExercise(row)"
                icon="el-icon-view"
              >
                预览
              </el-button>
              <el-button
                size="mini"
                type="success"
                @click="modifyExercise(row)"
                icon="el-icon-edit"
              >
                修改
              </el-button>
              <el-button
                size="mini"
                type="warning"
                @click="publishExercise(row)"
                icon="el-icon-s-promotion"
              >
                下发
              </el-button>
              <el-button
                size="mini"
                type="danger"
                @click="deleteExercise(row)"
                icon="el-icon-delete"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- 历史习题列表 -->
      <el-tab-pane label="历史习题" name="history">
        <el-table :data="historyExercises" style="width: 100%">
          <el-table-column prop="name" label="习题名称" width="200">
            <template v-slot="{ row }">
              <span>{{ row.name }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="quantity" label="题目数量" width="120">
            <template v-slot="{ row }">
              <el-tag size="medium">{{ row.quantity }}题</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="range" label="数值范围" width="180">
            <template v-slot="{ row }">
              <span>{{ row.range.min }} - {{ row.range.max }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="publishTime" label="下发时间" width="180">
            <template v-slot="{ row }">
              <i class="el-icon-time"></i>
              <span style="margin-left: 5px">{{ row.publishTime }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作">
            <template v-slot="{ row }">
              <el-button
                size="mini"
                type="primary"
                @click="previewExercise(row)"
                icon="el-icon-view"
              >
                预览
              </el-button>
              <el-button
                size="mini"
                type="info"
                @click="showPublishDetails(row)"
                icon="el-icon-document"
              >
                查看下发详情
              </el-button>
              <el-button
                size="mini"
                type="success"
                @click="saveAsNewExercise(row)"
                icon="el-icon-document-copy"
              >
                另存为新习题
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>

      <!-- 创建习题对话框 -->
      <el-dialog
        title="创建新习题"
        :visible.sync="createDialogVisible"
        width="65%"
        :close-on-click-modal="false"
      >
        <el-form :model="createForm" ref="createForm" :rules="createRules" label-width="100px">
          <el-form-item label="习题名称" prop="name">
            <el-input v-model="createForm.name" placeholder="请输入习题名称"></el-input>
          </el-form-item>

          <el-tabs v-model="createForm.mode">
            <el-tab-pane label="自动生成" name="generate">
              <el-form-item label="数值范围">
                <el-input-number v-model="range.min" :min="0" :max="range.max" size="small" style="width: 100px" placeholder="最小值" />
                <span style="margin: 0 4px">-</span>
                <el-input-number v-model="range.max" :min="range.min" :max="100" size="small" style="width: 100px" placeholder="最大值" />
              </el-form-item>
              <el-form-item label="运算类型">
                <el-radio-group v-model="opMode">
                  <el-radio-button label="plus">只加法</el-radio-button>
                  <el-radio-button label="minus">只减法</el-radio-button>
                  <el-radio-button label="mixed">加减混合</el-radio-button>
                </el-radio-group>
              </el-form-item>
              <el-form-item label="生成数量">
                <el-input-number v-model="count" :min="1" :max="maxGeneratable" size="small" />
                <span style="margin-left:8px;color:#909399">最大可生成：{{ maxGeneratable }}</span>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" @click="generate">生成习题</el-button>
                <el-button @click="clearAll">清空</el-button>
                <el-button type="success" :disabled="!equations.length" @click="togglePreview">
                  {{ isPreview ? '退出预览' : '预览' }}
                </el-button>
              </el-form-item>
            </el-tab-pane>
            
            <el-tab-pane label="文件导入" name="import">
              <el-upload
                class="upload-area"
                action="#"
                :auto-upload="false"
                :on-change="handleFileChange"
                :before-upload="beforeUpload"
                accept=".txt"
              >
                <el-button slot="trigger" size="small" type="primary">选择文件</el-button>
                <div slot="tip" class="el-upload__tip">支持 .txt 格式文件，每行一道算式</div>
              </el-upload>
            </el-tab-pane>
          </el-tabs>

      <!-- 习题预览区域 -->
      <div v-if="equations.length" class="preview-area" style="max-height: none; overflow: visible;">
        <el-row :gutter="12" class="equations-grid">
          <el-col v-for="(eq, idx) in pageSlice" :key="pageStart + idx" :span="4">
            <el-card class="equation-card" shadow="never">
              <div class="equation-text">
                <span>{{ eq.a }}</span>
                <span class="op">{{ eq.op }}</span>
                <span>{{ eq.b }}</span>
                <span>=</span>
                <template v-if="isPreview">
                  <span class="answer">{{ eq.result }}</span>
                </template>
              </div>
            </el-card>
          </el-col>
        </el-row>

        <el-pagination
          v-if="equations.length"
          class="pager"
          background
          layout="prev, pager, next"
          :total="equations.length"
          :page-size="24"
          :current-page="currentPage"
          @current-change="handlePageChange"
        />
      </div>
        </el-form>
        <span slot="footer" class="dialog-footer">
          <el-button @click="createDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="saveExercise" :disabled="!equations.length">保存习题</el-button>
        </span>
      </el-dialog>

      <!-- 预览习题对话框 -->
      <el-dialog
        :title="currentExercise ? currentExercise.name : '习题预览'"
        :visible.sync="previewDialogVisible"
        width="80%"
      >
        <div v-if="currentExercise" class="preview-info">
          <el-descriptions :column="3" border>
            <el-descriptions-item label="题目数量">{{ currentExercise.quantity }}题</el-descriptions-item>
            <el-descriptions-item label="数值范围">{{ currentExercise.range.min }} - {{ currentExercise.range.max }}</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ currentExercise.createTime }}</el-descriptions-item>
          </el-descriptions>
        </div>

        <div v-if="currentExercise" class="preview-area" style="max-height: none; overflow: visible;">
          <el-row :gutter="12" class="equations-grid">
            <el-col v-for="(eq, idx) in previewPageSlice" :key="previewPageStart + idx" :span="4">
              <el-card class="equation-card" shadow="never">
                <div class="equation-text">
                  <span>{{ eq.a }}</span>
                  <span class="op">{{ eq.op }}</span>
                  <span>{{ eq.b }}</span>
                  <span>=</span>
                  <span class="answer">{{ eq.result }}</span>
                </div>
              </el-card>
            </el-col>
          </el-row>
          <el-pagination
            v-if="currentExercise && currentExercise.equations && currentExercise.equations.length"
            class="pager"
            background
            layout="prev, pager, next"
            :total="currentExercise.equations.length"
            :page-size="24"
            :current-page="previewCurrentPage"
            @current-change="handlePreviewPageChange"
          />
        </div>
      </el-dialog>

      <!-- 下发习题对话框 -->
      <el-dialog
        title="下发习题"
        :visible.sync="publishDialogVisible"
        width="40%"
        :close-on-click-modal="false"
      >
        <el-form label-width="100px">
          <el-form-item label="选择班级">
            <el-select v-model="selectedClasses" multiple placeholder="请选择班级" style="width: 100%">
              <el-option v-for="c in classes" :key="c.value" :label="c.label" :value="c.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="截止时间">
            <el-date-picker
              v-model="selectedDeadline"
              type="datetime"
              placeholder="请选择提交截止时间"
              :disabled-date="disabledDate"
              style="width: 100%"
            />
          </el-form-item>
        </el-form>
        <span slot="footer" class="dialog-footer">
          <el-button @click="publishDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="confirmPublish">确定</el-button>
        </span>
      </el-dialog>

      <!-- 查看下发详情对话框 -->
      <el-dialog
        title="下发详情"
        :visible.sync="publishDetailsDialogVisible"
        width="50%"
      >
        <div v-if="currentPublishExercise" class="preview-info">
          <el-descriptions :column="3" border>
            <el-descriptions-item label="习题名称">{{ currentPublishExercise.name }}</el-descriptions-item>
            <el-descriptions-item label="题目数量">{{ currentPublishExercise.quantity }}题</el-descriptions-item>
            <el-descriptions-item label="数值范围">{{ currentPublishExercise.range.min }} - {{ currentPublishExercise.range.max }}</el-descriptions-item>
            <el-descriptions-item label="下发时间">{{ currentPublishExercise.publishTime }}</el-descriptions-item>
            <el-descriptions-item label="截止时间">{{ currentPublishExercise.deadline || '未设置' }}</el-descriptions-item>
            <el-descriptions-item label="下发班级">
              <template v-if="currentPublishExercise.classes && currentPublishExercise.classes.length">
                <el-tag v-for="cid in currentPublishExercise.classes" :key="cid" style="margin-right: 6px">{{ getClassName(cid) }}</el-tag>
              </template>
              <span v-else>无</span>
            </el-descriptions-item>
          </el-descriptions>
        </div>
      </el-dialog>
  </div>
</template>

<script>
import { EquationValidator } from '@/utils/EquationValidator'
import { listTeacherClasses, listExercises, getExercise, createExercise, publishExercise, updateExercise, deleteExercise as apiDeleteExercise } from '@/utils/api/teachers'
import { getQBankSample } from '@/utils/api/qbank'

export default {
  name: 'TeacherView',
  data() {
    return {
      // 当前激活的列表选项卡
      activeListTab: 'pending',
      // 历史习题列表（已下发）
      historyExercises: [],
      // 下发对话框相关
      publishDialogVisible: false,
      selectedClasses: [],
      selectedDeadline: null,
      classes: [],
      currentPublishExercise: null,
      publishDetailsDialogVisible: false,
      count: 30,
      range: {
        min: 0,
        max: 100
      },
      opMode: 'mixed',
      equations: [], // {a,b,op,result}
      currentPage: 1,
      previewCurrentPage: 1,
      importDialogVisible: false,
      importStats: {
        total: 0,
        valid: 0,
        invalid: 0,
        errors: [],
        validEquations: []
      },
      isPreview: false,
      // 新增字段
      exerciseSets: [], // 习题集列表
      createDialogVisible: false,
      previewDialogVisible: false,
      currentExercise: null,
      createForm: {
        name: '',
        mode: 'generate'
      },
      createRules: {
        name: [
          { required: true, message: '请输入习题名称', trigger: 'blur' },
          { min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }
        ]
      }
    }
  },
  created() {
    // 加载教师授课班级与习题集
    this.loadTeacherClasses().then(() => this.loadExercises())
  },
  watch: {
    'range.min'() {
      if (this.count > this.maxGeneratable) this.count = this.maxGeneratable
    },
    'range.max'() {
      if (this.count > this.maxGeneratable) this.count = this.maxGeneratable
    },
    opMode() {
      if (this.count > this.maxGeneratable) this.count = this.maxGeneratable
    }
  },
  methods: {
    // 兼容 MySQL JSON 列（驱动可能已解析为对象）或字符串存储
    parseEquations(val) {
      if (Array.isArray(val)) return val
      if (val && typeof val === 'object') return val
      if (typeof val === 'string') {
        try {
          const j = JSON.parse(val)
          return Array.isArray(j) ? j : []
        } catch (_) { return [] }
      }
      return []
    },
    parseClasses(val) {
      if (Array.isArray(val)) return val.map(x => String(x))
      if (val && typeof val === 'object') {
        try { return Array.isArray(val) ? val.map(x => String(x)) : [] } catch (_) { return [] }
      }
      if (typeof val === 'string') {
        try {
          const j = JSON.parse(val)
          if (Array.isArray(j)) return j.map(x => String(x))
        } catch (_) {
          return String(val).split(',').map(s => s.trim()).filter(Boolean).map(x => String(x))
        }
      }
      return []
    },
    async loadTeacherClasses() {
      try {
        const auth = this.$store && this.$store.state && this.$store.state.auth
        const isTeacher = auth && auth.userType === 'teacher'
        const empNo = isTeacher && auth.user && auth.user.employee_no
        if (!empNo) return
        const rows = await listTeacherClasses(empNo)
        this.classes = (Array.isArray(rows) ? rows : []).map(c => ({
          label: c.class_name || c.class_id || String(c.id),
          value: c.class_id || String(c.id)
        }))
      } catch (e) {
        this.classes = []
      }
    },
    async loadExercises() {
      try {
        const auth = this.$store && this.$store.state && this.$store.state.auth
        const isTeacher = auth && auth.userType === 'teacher'
        const empNo = isTeacher && auth.user && auth.user.employee_no
        const rows = await listExercises(empNo)
        const mapped = (rows || []).map(r => ({
          id: r.id,
          name: r.name,
          quantity: r.quantity,
          range: { min: r.range_min, max: r.range_max },
          createTime: r.created_at ? new Date(r.created_at).toLocaleString() : '',
          equations: this.parseEquations(r.equations),
          status: r.status,
          classes: this.parseClasses(r.classes || []),
          publishTime: r.publish_time ? new Date(r.publish_time).toLocaleString() : '',
          deadline: r.deadline ? new Date(r.deadline).toLocaleString() : ''
        }))
        this.exerciseSets = mapped.filter(x => x.status !== 'published')
        this.historyExercises = mapped.filter(x => x.status === 'published')
      } catch (e) {
        // 静默失败，保持现有本地列表
      }
    },
    showCreateDialog() {
      this.createDialogVisible = true
      this.createForm.name = ''
      this.createForm.mode = 'generate'
      this.clearAll()
    },
    saveExercise() {
      this.$refs.createForm.validate(async valid => {
        if (!valid || this.equations.length === 0) {
          this.$message.warning('请填写习题名称并确保已生成或导入习题')
          return
        }

        const auth = this.$store && this.$store.state && this.$store.state.auth
        const isTeacher = auth && auth.userType === 'teacher'
        const empNo = isTeacher && auth.user && auth.user.employee_no
        if (!empNo) {
          this.$message.error('未检测到教师登录信息，无法保存习题')
          return
        }

        try {
          if (this.isModifyMode && this.modifyExerciseId) {
            await updateExercise(this.modifyExerciseId, {
              name: this.createForm.name,
              range: { min: this.range.min, max: this.range.max },
              equations: this.equations,
              quantity: this.equations.length
            })
            this.$message.success('习题修改成功')
          } else {
            await createExercise({
              name: this.createForm.name,
              range: { min: this.range.min, max: this.range.max },
              equations: this.equations,
              teacherEmployeeNo: empNo,
              quantity: this.equations.length
            })
            this.$message.success('习题创建成功')
          }
          await this.loadExercises()
          this.createDialogVisible = false
          this.clearAll()
        } catch (e) {
          this.$message.error(e.message)
        } finally {
          this.isModifyMode = false
          this.modifyExerciseId = null
        }
      })
    },
    previewExercise(exercise) {
      // 通过接口获取完整详情
      getExercise(exercise.id).then(data => {
        const mapped = {
          id: data.id,
          name: data.name,
          quantity: data.quantity,
          range: { min: data.range_min, max: data.range_max },
          createTime: data.created_at ? new Date(data.created_at).toLocaleString() : '',
          equations: this.parseEquations(data.equations)
        }
        this.currentExercise = mapped
        this.previewDialogVisible = true
      }).catch(() => {
        // 回退使用已有行数据
        this.currentExercise = exercise
        this.previewDialogVisible = true
      })
    },
    handleListTabClick() {
      // 切换标签页时重置页码
      this.currentPage = 1
    },
    handlePreviewPageChange(page) {
      this.previewCurrentPage = page
    },
    modifyExercise(exercise) {
      // 设置修改模式，编辑原习题
      this.isModifyMode = true
      this.modifyExerciseId = exercise.id
      // 填充表单数据（不改名）
      this.createForm.name = exercise.name
      this.range.min = exercise.range.min
      this.range.max = exercise.range.max
      this.equations = [...exercise.equations]
      this.currentPage = 1
      this.createDialogVisible = true
    },
    publishExercise(exercise) {
      // 打开下发对话框，选择班级与截止时间
      this.currentPublishExercise = exercise
      this.selectedClasses = []
      this.selectedDeadline = null
      this.publishDialogVisible = true
    },
    async confirmPublish() {
      if (!this.selectedClasses || this.selectedClasses.length === 0) {
        this.$message.warning('请选择要下发的班级')
        return
      }
      if (!this.selectedDeadline) {
        this.$message.warning('请选择提交截止时间')
        return
      }
      const now = Date.now()
      const deadlineTs = new Date(this.selectedDeadline).getTime()
      if (deadlineTs <= now) {
        this.$message.warning('截止时间必须晚于当前时间')
        return
      }
      try {
        await publishExercise(this.currentPublishExercise.id, {
          classes: this.selectedClasses,
          deadline: this.selectedDeadline
        })
        await this.loadExercises()
        this.publishDialogVisible = false
        this.$message.success('习题下发成功')
      } catch (e) {
        this.$message.error(e.message)
      }
    },
    showPublishDetails(exercise) {
      this.currentPublishExercise = exercise
      this.publishDetailsDialogVisible = true
    },
    getClassName(classId) {
      const clazz = this.classes.find(c => c.value === classId)
      return clazz ? clazz.label : '未知班级'
    },
    disabledDate(date) {
      // 不允许选择今天之前的日期
      const today = new Date()
      return date.getTime() < today.getTime()
    },
    saveAsNewExercise(exercise) {
      // 另存为副本：进入创建流程
      this.isModifyMode = false
      this.modifyExerciseId = null
      this.createForm.name = `${exercise.name} - 副本`
      this.range.min = exercise.range.min
      this.range.max = exercise.range.max
      this.equations = [...exercise.equations]
      this.currentPage = 1
      this.createDialogVisible = true
    },
    async deleteExercise(exercise) {
      try {
        await this.$confirm(`确定删除习题【${exercise.name}】吗？`, '提示', { type: 'warning' })
        await apiDeleteExercise(exercise.id)
        await this.loadExercises()
        this.$message.success('删除成功')
      } catch (e) {
        if (e !== 'cancel') this.$message.error(e.message || '删除失败')
      }
    },
    generate() {
      const desired = Math.min(Number(this.count) || 0, this.maxGeneratable)
      if (desired <= 0) {
        this.$message.warning('请输入有效的生成数量')
        return
      }

      // 验证范围设置
      if (this.range.min >= this.range.max) {
        this.$message.warning('最小值必须小于最大值')
        return
      }

      getQBankSample({ min: this.range.min, max: this.range.max, count: desired, op: this.opMode })
        .then(list => {
          if (!list || !list.length) {
            this.$message.error('题库中无符合条件的题目，请调整范围或数量')
            return
          }
          this.equations = list
          this.currentPage = 1
          if (list.length < desired) {
            const range = `${this.range.min} 到 ${this.range.max}`
            const tip = `在 ${range} 范围内仅返回 ${list.length} 道题（少于预期 ${desired}）`
            this.$message({ type: 'warning', message: tip, duration: 5000 })
          }
        })
        .catch(e => this.$message.error(e.message || '题库抽题失败'))
    },
    clearAll() {
      this.equations = []
      this.currentPage = 1
      this.isPreview = false
    },
    handlePageChange(page) {
      this.currentPage = page
    },
    togglePreview() {
      this.isPreview = !this.isPreview
    },
    beforeUpload(file) {
      const isValidType = file.type === 'text/plain'
      if (!isValidType) {
        this.$message.error('请上传 .txt 格式的文件！')
        return false
      }
      return true
    },
    async handleFileChange(file) {
      if (!file) return
      try {
        const content = await this.readFileContent(file.raw)
        this.processFileContent(content)
      } catch (error) {
        this.$message.error('文件读取失败：' + error.message)
      }
    },
    readFileContent(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = (e) => resolve(e.target.result)
        reader.onerror = (e) => reject(new Error('文件读取失败'))
        reader.readAsText(file)
      })
    },
    processFileContent(content) {
      const lines = content.split(/\r?\n/).filter(line => line.trim())
      const validator = new EquationValidator()
      
      this.importStats = {
        total: lines.length,
        valid: 0,
        invalid: 0,
        errors: [],
        validEquations: []
      }
  
      const errorMap = new Map()
  
      lines.forEach(line => {
        const error = validator.validate(line.trim())
        if (error === null) {
          this.importStats.valid++
          this.importStats.validEquations.push({
            equation: line.trim(),
            result: validator.calculate(line.trim())
          })
        } else {
          this.importStats.invalid++
          if (errorMap.has(error)) {
            const existing = errorMap.get(error)
            existing.count++
            if (existing.examples.length < 3) {
              existing.examples.push(line.trim())
            }
          } else {
            errorMap.set(error, {
              type: error,
              count: 1,
              examples: [line.trim()]
            })
          }
        }
      })
  
      this.importStats.errors = Array.from(errorMap.values()).map(error => ({
        type: error.type,
        count: error.count,
        examples: error.examples.join(', ')
      }))
  
      this.importDialogVisible = true
    },
    confirmImport() {
      if (this.importStats.validEquations.length === 0) {
        this.$message.warning('没有可导入的有效算式')
        return
      }
  
      const result = []
  
      this.importStats.validEquations.forEach(({ equation, result: res }) => {
        const [a, b] = equation.split(/[+-]/).map(n => parseInt(n.trim(), 10))
        const op = equation.includes('+') ? '+' : '-'
        result.push({ a, b, op, result: res })
      })
  
      this.equations = result
      this.currentPage = 1
      this.importDialogVisible = false
      this.$message.success(`成功导入 ${result.length} 道算式`)
    }
  },
  computed: {
    pageStart() {
      return (this.currentPage - 1) * 24
    },
    pageSlice() {
      return this.equations.slice(this.pageStart, this.pageStart + 24)
    },
    previewPageStart() {
      return (this.previewCurrentPage - 1) * 24
    },
    previewPageSlice() {
      if (!this.currentExercise || !Array.isArray(this.currentExercise.equations)) return []
      return this.currentExercise.equations.slice(this.previewPageStart, this.previewPageStart + 24)
    },
    maxGeneratable() {
      const rmin = Math.max(0, Math.min(100, Number(this.range.min) || 0))
      const rmax = Math.max(rmin + 1, Math.min(100, Number(this.range.max) || 100))
      let countPlus = 0
      let countMinus = 0
      for (let a = rmin; a <= rmax; a++) {
        const bminPlus = Math.max(rmin, rmin - a)
        const bmaxPlus = Math.min(rmax, rmax - a)
        if (bmaxPlus >= bminPlus) countPlus += (bmaxPlus - bminPlus + 1)
        const bminMinus = Math.max(rmin, a - rmax)
        const bmaxMinus = Math.min(rmax, a - rmin)
        if (bmaxMinus >= bminMinus) countMinus += (bmaxMinus - bminMinus + 1)
      }
      if (this.opMode === 'plus') return countPlus
      if (this.opMode === 'minus') return countMinus
      return countPlus + countMinus
    }
  }
}
</script>

<style scoped>
.teacher-page {
  padding: 20px;
}
.scroll-area {
  max-height: 420px;
  overflow-y: auto;
  padding-right: 6px;
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.scroll-area::-webkit-scrollbar {
  width: 0;
  height: 0;
}
.equations-grid {
  margin-top: 10px;
}
.equation-card {
  text-align: center;
  padding: 8px 8px 4px;
  margin-bottom: 12px;
}
.equation-text {
  margin-bottom: 6px;
  font-size: 16px;
}
.equation-text .op {
  margin: 0 6px;
}
.answer {
  color: #67c23a;
  margin-left: 4px;
  font-weight: bold;
}
.pager {
  margin-top: 10px;
  text-align: right;
}
.empty-hint {
  color: #909399;
}
.upload-area {
  margin: 20px 0;
}
.stats-row {
  margin: 20px 0;
}
.stat-card {
  text-align: center;
}
.stat-card.success {
  background-color: #f0f9eb;
}
.stat-card.error {
  background-color: #fef0f0;
}
.stat-number {
  font-size: 24px;
  font-weight: bold;
  padding: 10px 0;
}
.error-details {
  margin-top: 20px;
}
.error-title {
  font-weight: bold;
  margin-bottom: 10px;
}
.preview-area {
  margin-top: 20px;
}
.preview-info {
  margin-bottom: 20px;
}
</style>