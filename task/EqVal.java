package Study.class_251016;

public class EqVal {
    private static final int MAX = 100;

    public String validate(String eq) {
        if (eq == null || eq.trim().isEmpty()) {
            return "算式不能为空";
        }

        eq = eq.trim();

        // 先检查基本格式：必须有且只有一个主要运算符
        int plusCount = countOccurrences(eq, '+');
        int minusCount = countOccurrences(eq, '-');
        int totalOperators = plusCount + minusCount;

        // 如果算式以负号开头，需要特殊处理
        boolean startsWithMinus = eq.startsWith("-");
        if (startsWithMinus) {
            // 如果以负号开头，那么有效的运算符数量要减1（因为开头的负号是数字符号，不是运算符）
            totalOperators--;
        }

        if (totalOperators == 0) {
            return "算式必须包含 '+' 或 '-' 运算符";
        } else if (totalOperators > 1) {
            return "算式只进行一次加减";
        }

        // 原有的分割和解析逻辑
        String[] parts;
        if (eq.contains("+")) {
            parts = eq.split("\\+", 2);
            if (parts.length != 2) {
                return "加法算式格式错误";
            }
        } else {
            // 对于减法，需要找到第一个不是开头的减号
            int minusIndex = -1;
            for (int i = startsWithMinus ? 1 : 0; i < eq.length(); i++) {
                if (eq.charAt(i) == '-') {
                    minusIndex = i;
                    break;
                }
            }

            if (minusIndex == -1) {
                return "减法算式格式错误";
            }

            parts = new String[2];
            parts[0] = eq.substring(0, minusIndex).trim();
            parts[1] = eq.substring(minusIndex + 1).trim();
        }

        try {
            int a = Integer.parseInt(parts[0].trim());
            int b = Integer.parseInt(parts[1].trim());

            if (a < 0 || a > MAX) return "第一个数字超出范围";
            if (b < 0 || b > MAX) return "第二个数字超出范围";

            if (eq.contains("+")) {
                if (a + b > MAX) return "加法结果超过100";
            } else {
                if (a - b < 0) return "减法结果小于0";
            }

        } catch (NumberFormatException e) {
            return "算式包含非数字字符";
        }

        return null;
    }

    // 辅助方法：统计字符出现次数
    private int countOccurrences(String str, char ch) {
        int count = 0;
        for (int i = 0; i < str.length(); i++) {
            if (str.charAt(i) == ch) {
                count++;
            }
        }
        return count;
    }

    public int calc(String eq) {
        String check = validate(eq);
        if (check != null) {
            throw new IllegalArgumentException("算式校验失败: " + check);
        }

        eq = eq.trim();

        if (eq.contains("+")) {
            String[] parts = eq.split("\\+", 2);
            return Integer.parseInt(parts[0].trim()) + Integer.parseInt(parts[1].trim());
        } else {
            int minusIndex = -1;
            for (int i = 1; i < eq.length(); i++) {
                if (eq.charAt(i) == '-') {
                    minusIndex = i;
                    break;
                }
            }

            if (minusIndex == -1) {
                throw new IllegalArgumentException("无效的减法算式: " + eq);
            }

            String num1 = eq.substring(0, minusIndex).trim();
            String num2 = eq.substring(minusIndex + 1).trim();

            return Integer.parseInt(num1) - Integer.parseInt(num2);
        }
    }
}