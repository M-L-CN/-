package Study.class_251016;

import java.util.*;

public class NewA {
    private static final int TOTAL = 50;
    private static final int MAX = 100;
    private Random rnd = new Random();
    private Set<String> generated = new HashSet<>();

    public String genAdd() {
        int x, y;
        String eq;
        int tries = 0;
        final int MAX_TRIES = 100;

        do {
            x = rnd.nextInt(MAX + 1);
            y = rnd.nextInt(MAX + 1 - x);
            eq = x + " + " + y;
            tries++;

            if (tries > MAX_TRIES) {
                throw new RuntimeException("无法生成有效的加法算式");
            }
        } while (generated.contains(eq));

        generated.add(eq);
        return eq;
    }

    public String genSub() {
        int x, y;
        String eq;
        int tries = 0;
        final int MAX_TRIES = 100;

        do {
            x = rnd.nextInt(MAX + 1);
            y = rnd.nextInt(x + 1);
            eq = x + " - " + y;
            tries++;

            if (tries > MAX_TRIES) {
                throw new RuntimeException("无法生成有效的减法算式");
            }
        } while (generated.contains(eq));

        generated.add(eq);
        return eq;
    }

    public int calc(String eq) {
        EqVal validator = new EqVal();
        return validator.calc(eq);
    }

    public List<String> generate() {
        List<String> list = new ArrayList<>();
        generated.clear();

        System.out.println("开始生成算式...");
        int errors = 0;

        while (list.size() < TOTAL) {
            boolean isAdd = rnd.nextBoolean();
            String eq;

            try {
                if (isAdd) {
                    eq = genAdd();
                } else {
                    eq = genSub();
                }

                list.add(eq);

            } catch (Exception e) {
                System.err.println("生成算式时出错: " + e.getMessage());
                errors++;
                if (errors > 10) {
                    throw new RuntimeException("无法完成习题生成");
                }
            }
        }

        System.out.println("所有算式生成完成！ ✓");
        return list;
    }

    public void display(List<String> list, int cols) {
        System.out.println("\n=== 100以内加减法习题 ===");
        System.out.println("共 " + list.size() + " 道题\n");

        for (int i = 0; i < list.size(); i++) {
            System.out.printf("%2d. %-12s", i + 1, list.get(i) + " = ");

            if ((i + 1) % cols == 0) {
                System.out.println();
            }
        }

        if (list.size() % cols != 0) {
            System.out.println();
        }
    }

    public void showAnswers(List<String> list) {
        System.out.println("\n=== 参考答案 ===");

        for (int i = 0; i < list.size(); i++) {
            try {
                String eq = list.get(i);
                int result = calc(eq);
                System.out.printf("%2d. %s = %d%n", i + 1, eq, result);
            } catch (Exception e) {
                System.out.printf("%2d. %s = 错误%n", i + 1, list.get(i));
            }
        }
    }

    public void clear() {
        generated.clear();
    }

    public int getCount() {
        return generated.size();
    }

    public static void main(String[] args) {
        NewA gen = new NewA();

        try {
            List<String> list = gen.generate();
            gen.display(list, 5);
            gen.showAnswers(list);
        } catch (Exception e) {
            System.err.println("程序执行出错: " + e.getMessage());
            e.printStackTrace();
        }
    }
}