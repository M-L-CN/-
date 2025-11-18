package Study.class_250918;

import java.util.Random;
/*构造任务1：生成50道100以内加法/减法算式的习题，并输出。
（1）每个算式还需要答案；
（2）加法算式的和不能超过100；
（3）减法算式的差不能小于0；
（4）每行整齐地多显示几个算式，不必频繁地下拉屏幕看算式。
 */
public class A {
    public static void main(String[] args) {
        Random random = new Random();
        int count = 0;
        int[] arr = new int[51];
        while (count < 50){
            boolean v = random.nextBoolean();
            int x, y;
            String op;
            if (v) {
                x = random.nextInt(101);
                y = random.nextInt(101 - x);
                op = "+";
                arr[count] = x+y;
            } else {
                x = random.nextInt(101);
                y = random.nextInt(x + 1);
                op = "-";
                arr[count] = x-y;
            }
            System.out.printf("%d. %2d %s %2d = \t", count+1 , x, op, y);
            count++;
            if (count % 5 == 0) {
                System.out.println();
            }
        }
        for (int i = 0; i < 50; i++){
            System.out.println( i+1 + ". " + arr[i]);
        }
    }
}

