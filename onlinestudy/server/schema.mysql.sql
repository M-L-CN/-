-- 创建数据库（若不存在）
CREATE DATABASE IF NOT EXISTS `onlinestudy` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `onlinestudy`;

-- 统一数据库与表字符集，兼容 MySQL 5.7/8.0
ALTER DATABASE `onlinestudy` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE `students` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE `teachers` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;

-- 学生表
CREATE TABLE IF NOT EXISTS `students` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `student_no` VARCHAR(32) NOT NULL UNIQUE,
  `name` VARCHAR(64) NOT NULL,
  `gender` ENUM('男','女','其他') NOT NULL,
  `class_id` VARCHAR(32) NULL,
  `class_name` VARCHAR(64) NOT NULL DEFAULT '',
  `password` VARCHAR(128) NOT NULL DEFAULT '123@study',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_type` VARCHAR(16) NOT NULL,
  `user_id` INT NOT NULL,
  `type` VARCHAR(32) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `message` VARCHAR(1024) NOT NULL,
  `payload` JSON NULL,
  `exercise_set_id` INT NULL,
  `class_id` VARCHAR(64) NULL,
  `dedupe_key` VARCHAR(128) NULL,
  `read` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uniq_dedupe` (`dedupe_key`),
  KEY `idx_user` (`user_type`, `user_id`, `read`, `created_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `practice_sessions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `student_id` INT NOT NULL,
  `range_min` INT NOT NULL,
  `range_max` INT NOT NULL,
  `op_mode` VARCHAR(16) NOT NULL,
  `equations` JSON NOT NULL,
  `answers` JSON NULL,
  `status` VARCHAR(16) NOT NULL DEFAULT 'unsubmitted',
  `score` INT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `submitted_at` TIMESTAMP NULL DEFAULT NULL,
  KEY `idx_student` (`student_id`, `status`, `created_at`)
) ENGINE=InnoDB;

-- 班级表
CREATE TABLE IF NOT EXISTS `classes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `class_id` VARCHAR(32) NULL,
  `class_name` VARCHAR(64) NOT NULL,
  `grade_year` VARCHAR(16) DEFAULT '',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uniq_class_name` (`class_name`),
  UNIQUE KEY `uniq_class_id` (`class_id`)
) ENGINE=InnoDB;

-- 教师表
CREATE TABLE IF NOT EXISTS `teachers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `employee_no` VARCHAR(32) NOT NULL UNIQUE,
  `name` VARCHAR(64) NOT NULL,
  `gender` ENUM('男','女','其他') NOT NULL,
  `teaching_classes` TEXT NOT NULL,
  `password` VARCHAR(128) NOT NULL DEFAULT 't!hs#gor',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 统一性：将性别字段调整为通用文本，避免枚举值不匹配
ALTER TABLE `students` MODIFY COLUMN `gender` VARCHAR(16) NOT NULL;
ALTER TABLE `teachers` MODIFY COLUMN `gender` VARCHAR(16) NOT NULL;

-- 系统设置表：用于存储默认密码等配置
CREATE TABLE IF NOT EXISTS `settings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `k` VARCHAR(64) NOT NULL UNIQUE,
  `v` VARCHAR(256) NOT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 预置默认密码设置（如已存在则忽略）
INSERT INTO `settings` (`k`, `v`) VALUES
  ('student_default_password', '123@study'),
  ('teacher_default_password', 't!hs#gor')
ON DUPLICATE KEY UPDATE `v` = VALUES(`v`);

-- 习题库表：存储教师创建的习题集（题库）
CREATE TABLE IF NOT EXISTS `exercise_sets` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL COMMENT '习题名称',
  `quantity` INT NOT NULL COMMENT '题目数量',
  `range_min` INT NOT NULL COMMENT '数值范围最小值',
  `range_max` INT NOT NULL COMMENT '数值范围最大值',
  `equations` JSON NOT NULL COMMENT '题目明细，JSON 数组 [{a,b,op,result}]',
  `teacher_employee_no` VARCHAR(32) NULL COMMENT '创建教师工号',
  `status` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT '状态：pending/已下发(published)',
  `classes` JSON NULL COMMENT '下发班级 ID 列表，如 ["class1","class2"]',
  `publish_time` TIMESTAMP NULL DEFAULT NULL COMMENT '下发时间',
  `deadline` DATETIME NULL DEFAULT NULL COMMENT '截止时间',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_teacher_employee_no` (`teacher_employee_no`),
  INDEX `idx_exercise_status` (`status`),
  CONSTRAINT `fk_exercise_teacher_employee_no`
    FOREIGN KEY (`teacher_employee_no`) REFERENCES `teachers`(`employee_no`)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- 学生待完成习题表：记录已下发的作业分配到具体学生
CREATE TABLE IF NOT EXISTS `student_exercises` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `student_id` INT NOT NULL COMMENT '学生ID（关联 students.id）',
  `exercise_set_id` BIGINT NOT NULL COMMENT '习题集ID（关联 exercise_sets.id）',
  `teacher_name` VARCHAR(64) NULL DEFAULT NULL COMMENT '发布教师名称',
  `assigned_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '分配时间',
  `deadline` DATETIME NULL DEFAULT NULL COMMENT '截止时间',
  `status` VARCHAR(16) NOT NULL DEFAULT 'assigned' COMMENT '状态：assigned/submitted/graded',
  `submitted_at` DATETIME NULL DEFAULT NULL COMMENT '学生提交时间',
  `score` INT NULL DEFAULT NULL COMMENT '得分（可选）',
  `submission_detail` JSON NULL COMMENT '提交明细（如正确/总数等）',
  CONSTRAINT `fk_student_exercises_student`
    FOREIGN KEY (`student_id`) REFERENCES `students`(`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_student_exercises_set`
    FOREIGN KEY (`exercise_set_id`) REFERENCES `exercise_sets`(`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  UNIQUE KEY `uniq_student_exercise` (`student_id`, `exercise_set_id`),
  INDEX `idx_student_exercises_status` (`status`),
  INDEX `idx_student_exercises_deadline` (`deadline`)
) ENGINE=InnoDB;

-- 学生答案存储表：保存作答进度与提交记录
CREATE TABLE IF NOT EXISTS `student_answers` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `exercise_set_id` BIGINT NOT NULL COMMENT '习题集ID（关联 exercise_sets.id）',
  `exercise_name` VARCHAR(100) NOT NULL COMMENT '习题名称',
  `teacher_name` VARCHAR(64) NULL DEFAULT NULL COMMENT '习题所属教师名称',
  `student_id` INT NOT NULL COMMENT '作答学生ID（关联 students.id）',
  `student_name` VARCHAR(64) NOT NULL COMMENT '作答学生姓名',
  `class_id` VARCHAR(32) NULL COMMENT '学生班级ID',
  `class_name` VARCHAR(64) NULL COMMENT '学生班级名称',
  `answers` JSON NOT NULL COMMENT '学生作答答案（数组或对象）',
  `submitted_at` DATETIME NULL DEFAULT NULL COMMENT '提交时间（未提交为空）',
  `score` INT NULL DEFAULT NULL COMMENT '成绩（已批改时写入）',
  `duration_seconds` INT NULL DEFAULT NULL COMMENT '作答时长(秒)',
  `status` VARCHAR(16) NOT NULL DEFAULT 'unsubmitted' COMMENT '状态：未提交(unsubmitted)/已提交(submitted)/已批改(graded)',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_student_answers_student`
    FOREIGN KEY (`student_id`) REFERENCES `students`(`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_student_answers_set`
    FOREIGN KEY (`exercise_set_id`) REFERENCES `exercise_sets`(`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  UNIQUE KEY `uniq_answer_identity` (`exercise_set_id`, `student_id`),
  INDEX `idx_student_answers_status` (`status`)
) ENGINE=InnoDB;