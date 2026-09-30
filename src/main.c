#include "ast.h"
#include <stdio.h>

int main(void)
{
    printf("Hello World! \n"); //테스트라인입니다.

    int result; int num1 = 17, num2 = 31;
    result = calcAdd(num1, num2);

    printf("헤더로 불러온 함수로 %d를 출력합니다.", result);

    return 0;
}