export class EquationValidator {
  static MAX = 100;

  validate(eq) {
    if (!eq || typeof eq !== 'string' || eq.trim() === '') {
      return '算式不能为空';
    }

    eq = eq.trim();

    // 检查基本格式：必须有且只有一个主要运算符
    const plusCount = (eq.match(/\+/g) || []).length;
    const minusCount = (eq.match(/-/g) || []).length;
    let totalOperators = plusCount + minusCount;

    // 处理负数开头的情况
    const startsWithMinus = eq.startsWith('-');
    if (startsWithMinus) {
      totalOperators--;
    }

    if (totalOperators === 0) {
      return "算式必须包含 '+' 或 '-' 运算符";
    } else if (totalOperators > 1) {
      return '算式只进行一次加减';
    }

    let parts;
    if (eq.includes('+')) {
      parts = eq.split('+', 2);
      if (parts.length !== 2) {
        return '加法算式格式错误';
      }
    } else {
      // 对于减法，需要找到第一个不是开头的减号
      let minusIndex = -1;
      for (let i = startsWithMinus ? 1 : 0; i < eq.length; i++) {
        if (eq[i] === '-') {
          minusIndex = i;
          break;
        }
      }

      if (minusIndex === -1) {
        return '减法算式格式错误';
      }

      parts = [
        eq.substring(0, minusIndex).trim(),
        eq.substring(minusIndex + 1).trim()
      ];
    }

    try {
      const a = parseInt(parts[0].trim(), 10);
      const b = parseInt(parts[1].trim(), 10);

      if (isNaN(a) || isNaN(b)) {
        return '算式包含非数字字符';
      }

      if (a < 0 || a > EquationValidator.MAX) return '第一个数字超出范围';
      if (b < 0 || b > EquationValidator.MAX) return '第二个数字超出范围';

      if (eq.includes('+')) {
        if (a + b > EquationValidator.MAX) return '加法结果超过100';
      } else {
        if (a - b < 0) return '减法结果小于0';
      }
    } catch (e) {
      return '算式包含非数字字符';
    }

    return null;
  }

  calculate(eq) {
    const check = this.validate(eq);
    if (check !== null) {
      throw new Error('算式校验失败: ' + check);
    }

    eq = eq.trim();

    if (eq.includes('+')) {
      const parts = eq.split('+', 2);
      return parseInt(parts[0].trim(), 10) + parseInt(parts[1].trim(), 10);
    } else {
      let minusIndex = -1;
      for (let i = 1; i < eq.length; i++) {
        if (eq[i] === '-') {
          minusIndex = i;
          break;
        }
      }

      if (minusIndex === -1) {
        throw new Error('无效的减法算式: ' + eq);
      }

      const num1 = eq.substring(0, minusIndex).trim();
      const num2 = eq.substring(minusIndex + 1).trim();

      return parseInt(num1, 10) - parseInt(num2, 10);
    }
  }
}