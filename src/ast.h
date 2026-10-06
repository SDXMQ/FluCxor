/*  === 헤더 파일 ===
    1. 무슨 일을 하나요?
        각 .c 파일들의 함수가 무슨 역할을 하는지 지정해 둡니다.
        그러면 각 .c 파일들이 해당 함수의 형식을 이해할 수 있고,
        에러 없이 컴파일 할 수 있습니다.
    
    2. 왜 해야 하나요?
        헤더 파일을 미리 만들어두면, 공용작업에서 편하게 작업할 수 있습니다.
        각자 헤더파일에서 지정된 규격에 따라서만 개발하면 되므로,
        공동작업에서 이점을 가져갈 수 있습니다.

    3. 당신은 누구인가요?
        저는 프리메이슨입니다.
*/

// 중요: 각 파일에는 하나의 .c파일만 선언될 예정입니다.
// 모든 함수에서 1개의 함수만으로 반환되게 해주세요.
#ifndef AST_H
#define AST_H    

// 노드의 종류 (숫자, 변수 x, 연산자, 삼각함수/로그함수)
typedef enum NodeType {
    NODE_NUM,      // 숫자 상수 (예: 3.14, 2)
    NODE_VAR,      // 변수 x
    NODE_ADD,      // 덧셈 (+)
    NODE_SUB,      // 뺄셈 (-)
    NODE_MUL,      // 곱셈 (*)
    NODE_DIV,      // 나눗셈 (/)
    NODE_POW,      // 거듭제곱 (^)
    NODE_SIN,      // sin (left에 대상 식 저장)
    NODE_COS,      // cos (left에 대상 식 저장)
    NODE_LN        // ln  (left에 대상 식 저장)
} NodeType;

// AST 노드 구조체 정의
typedef struct Node {
    NodeType type;         // 노드 종류
    double value;          // NODE_NUM일 때의 숫자 값
    struct Node* left;     // 왼쪽 자식 노드 (단항 함수는 여기에만 연결)
    struct Node* right;    // 오른쪽 자식 노드 (이항 연산자일 때 사용)
} Node;

// 함수 지정의 시작점입니다.
char* user_input(int agrc, char* argv[]); // input.c
Node* parse_expr(const char* input_expr); // parse.c
Node* diff_expr(const Node* input_expr);  // diff.c
Node* simplify_expr(Node* input_expr);    // simplify.c
void print_result(const Node* root);      // print.c
void release_memory(Node* root);          // memory.c

#endif                      // 함수 지정의 마지막 지점입니다.