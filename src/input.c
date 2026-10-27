// 사용자로부터 입력받기

#include "ast.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>

#define INPUT_BUFFER_SIZE 1024

// 1-1. 문자열 앞뒤의 공백 및 개행 문자(\r, \n)를 제거하는 함수
static char* trim_whitespace(char* str)
{
    if (!str) return NULL;

    size_t len = strlen(str);
    while (len > 0 && (str[len - 1] == '\n' || str[len - 1] == '\r' || isspace((unsigned char)str[len - 1]))) {
        str[--len] = '\0';
    }

    char* start = str;
    while (*start && isspace((unsigned char)*start)) {
        start++;
    }

    char* result = (char*)malloc(strlen(start) + 1);
    if (result) {
        strcpy(result, start);
    }
    return result;
}

// 1-2. 명령줄 인자(argc, argv)로 들어온 수식 조각들을 하나의 문자열로 합치는 함수
static char* join_cli_arguments(int argc, char* argv[])
{
    size_t total_len = 0;
    for (int i = 1; i < argc; i++) {
        total_len += strlen(argv[i]) + 1;
    }

    char* combined = (char*)malloc(total_len + 1);
    if (!combined) return NULL;

    combined[0] = '\0';
    for (int i = 1; i < argc; i++) {
        strcat(combined, argv[i]);
        if (i < argc - 1) {
            strcat(combined, " ");
        }
    }
    return combined;
}

// 1-3. 터미널 표준 입력(stdin)에서 사용자가 입력한 수식 한 줄을 읽어오는 함수
static char* read_stdin_line(void)
{
    char buffer[INPUT_BUFFER_SIZE];
    printf(">>> flucxor ");
    fflush(stdout);

    if (fgets(buffer, sizeof(buffer), stdin) == NULL) {
        return NULL;
    }
    return trim_whitespace(buffer);
}

// 1-4. [메인 진입 함수] CLI 인자 또는 터미널 입력으로부터 수식 문자열을 받아 반환하는 함수
char* user_input(int argc, char* argv[]) // cli에서 직접 입력 받을 수 있게 함
{
    if (argc > 1 && argv != NULL) {
        return join_cli_arguments(argc, argv);
    }
    return read_stdin_line();
}
