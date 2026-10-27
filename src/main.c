// 각 .c파일로부터 역할 받아와서 오케스트레이션

#include "ast.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#ifdef _WIN32
#include <windows.h>
#endif

// 0-0. Windows 콘솔 창에서 한글이 깨지지 않도록 UTF-8(65001) 인코딩으로 설정하는 함수
static void init_console_encoding(void)
{
#ifdef _WIN32
    SetConsoleOutputCP(65001);
    SetConsoleCP(65001);
#endif
}

// 0-1. 입력된 문자열이 종료 명령(exit, quit)인지 확인하는 함수
static int is_exit_command(const char* expr)
{
    if (!expr) return 1;
    return (strcmp(expr, "exit") == 0 || strcmp(expr, "quit") == 0);
}

// 0-2. 단일 수식 문자열에 대해 [해석 -> 미분 -> 정리 -> 출력 -> 메모리 해제] 파이프라인을 실행하는 함수
static void run_differentiation_pipeline(char* expr_str)
{
    if (!expr_str || strlen(expr_str) == 0) {
        if (expr_str) free(expr_str);
        return;
    }

    // 1단계: 수식 문자열을 후위식으로 변환 후 AST 생성 (parse.c)
    Node* original_ast = parse_expr(expr_str);
    if (!original_ast) {
        print_result(NULL);
        free(expr_str);
        return;
    }

    // 2단계: 생성된 AST를 재귀 순회하며 미분 수행 (diff.c)
    Node* diff_ast = diff_expr(original_ast);

    // 3단계: 미분된 트리의 군살 제거 및 상수 폴딩 정리 (simplify.c)
    Node* simplified_ast = simplify_expr(diff_ast);

    // 4단계: 최종 정리된 트리를 중위 수식으로 화면에 출력 (print.c)
    print_result(simplified_ast);

    // 5단계: 사용한 모든 트리 및 문자열 메모리 해제 (memory.c)
    release_memory(original_ast);
    release_memory(simplified_ast);
    free(expr_str);
}

// 0-3. [메인 진입 함수] CLI 단일 실행 모드와 대화형 반복 실행 모드를 제어하는 함수
int main(int argc, char* argv[])
{
    init_console_encoding();

    // 명령줄 인자로 수식이 전달된 경우 1회 실행 후 종료
    if (argc > 1) {
        char* expr_str = user_input(argc, argv);
        run_differentiation_pipeline(expr_str);
        return 0;
    }

    // 직접 실행한 경우(대화형 모드): 창이 바로 꺼지지 않도록 반복 입력 루프 실행
    printf("=== FluCxor Differential Engine ===\n");
    printf("(종료하려면 'exit' 또는 'quit'을 입력하세요)\n\n");

    while (1) {
        char* expr_str = user_input(1, argv);
        if (!expr_str || is_exit_command(expr_str)) {
            if (expr_str) free(expr_str);
            break;
        }
        if (strlen(expr_str) == 0) {
            free(expr_str);
            continue;
        }

        run_differentiation_pipeline(expr_str);
        printf("\n");
    }

    return 0;
}
