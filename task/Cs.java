package Study.class_251016;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import static org.junit.jupiter.api.Assertions.*;

class Cs {
    private EqVal validator;

    @BeforeEach
    void setUp() {
        validator = new EqVal();
    }

    @Test
    @DisplayName("测试正确算式")
    void testValidate_Correct() {
        String[] correct = {
                "5 + 3", "10 + 20", "50 + 25", "0 + 0",
                "10 - 5", "50 - 25", "100 - 50",
                "100 + 0", "0 + 100", "100 - 0", "100 - 100"
        };

        for (String eq : correct) {
            assertNull(validator.validate(eq), "正确算式 '" + eq + "' 应该通过校验");
        }
    }

    @Test
    @DisplayName("测试错误算式")
    void testValidate_Invalid() {
        Object[][] invalid = {
                {"50 + 51", "加法结果超过100"},
                {"0 - 1", "减法结果小于0"},
                {"101 + 0", "第一个数字超出范围"},
                {"0 + 101", "第二个数字超出范围"},
                {"-1 + 5", "第一个数字超出范围"}
        };

        for (Object[] test : invalid) {
            String eq = (String) test[0];
            String expected = (String) test[1];
            assertEquals(expected, validator.validate(eq), "错误算式 '" + eq + "' 的错误信息不匹配");
        }
    }

    @Test
    @DisplayName("测试非法字符")
    void testValidate_IllegalChars() {
        Object[][] illegal = {
                {"张三 + 5", "算式包含非数字字符"},
                {"5.5 + 3", "算式包含非数字字符"}, //暂未编写专属于浮点数的判断
                {"五 + 3", "算式包含非数字字符"}
        };

        for (Object[] test : illegal) {
            String eq = (String) test[0];
            String expected = (String) test[1];
            assertEquals(expected, validator.validate(eq), "非法字符算式 '" + eq + "' 的错误信息不匹配");
        }
    }

    @Test
    @DisplayName("测试格式错误")
    void testValidate_FormatErrors() {
        Object[][] formatErrors = {
                {null, "算式不能为空"},
                {"", "算式不能为空"},
                {"5 * 3", "算式必须包含 '+' 或 '-' 运算符"},
                {"5 + 3 + 1", "算式只进行一次加减"},
                {"10 - 5 - 2", "算式只进行一次加减"}
        };

        for (Object[] test : formatErrors) {
            String eq = (String) test[0];
            String expected = (String) test[1];
            assertEquals(expected, validator.validate(eq), "格式错误算式 '" + eq + "' 的错误信息不匹配");
        }
    }

    @Test
    @DisplayName("测试边界值")
    void testValidate_EdgeCases() {
        Object[][] edges = {
                {"0 + 0", null},
                {"100 + 0", null},
                {"100 - 100", null},
                {"100 + 1", "加法结果超过100"},
                {"0 - 1", "减法结果小于0"}
        };

        for (Object[] test : edges) {
            String eq = (String) test[0];
            String expected = (String) test[1];
            assertEquals(expected, validator.validate(eq), "边界值 '" + eq + "' 的校验结果不符合预期");
        }
    }

    @Test
    @DisplayName("测试计算方法")
    void testCalculate() {
        Object[][] calculations = {
                {"5 + 3", 8},
                {"10 + 20", 30},
                {"100 + 0", 100},
                {"10 - 5", 5},
                {"100 - 50", 50}
        };

        for (Object[] test : calculations) {
            String eq = (String) test[0];
            int expected = (Integer) test[1];
            assertEquals(expected, validator.calc(eq), "算式 '" + eq + "' 的计算结果错误");
        }
    }

    @Test
    @DisplayName("测试计算异常")
    void testCalculate_Exceptions() {
        String[] invalid = {"50 + 51", "abc + 5", ""};

        for (String eq : invalid) {
            assertThrows(IllegalArgumentException.class,
                    () -> validator.calc(eq),
                    "错误算式 '" + eq + "' 应该抛出异常");
        }
    }
}