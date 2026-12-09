// 입력받은 식을 후위식으로 변환 후 AST 생성
// AST란? 식의 전체적인 처리 과정을 트리로 만드는 것

#include "ast.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>

#define MAX_TOKENS 1024

// 파서 내부에서 사용하는 토큰 종류
typedef enum {
    TOK_NODE,      // NodeType에 매핑되는 일반 토큰 (숫자, 변수, 연산자, 함수)
    TOK_LPAREN,    // 여는 괄호 '('
    TOK_RPAREN,    // 닫는 괄호 ')'
    TOK_NEG        // 단항 마이너스 '-'
} TokenKind;

typedef struct {
    TokenKind kind;
    NodeType node_type;
    double value;
} Token;

// 2-1. 새로운 AST 노드를 동적 할당하여 초기화하는 함수
static Node* create_ast_node(NodeType type, double value, Node* left, Node* right)
{
    Node* node = (Node*)malloc(sizeof(Node));
    if (!node) return NULL;
    node->type = type;
    node->value = value;
    node->left = left;
    node->right = right;
    return node;
}

// 2-2. 문자열 위치에서 특수 함수(sin, cos, ln)인지 판별하는 함수
static int match_function_name(const char* p, NodeType* out_type, int* out_len)
{
    if (strncmp(p, "sin", 3) == 0 && !isalpha((unsigned char)p[3])) {
        *out_type = NODE_SIN;
        *out_len = 3;
        return 1;
    }
    if (strncmp(p, "cos", 3) == 0 && !isalpha((unsigned char)p[3])) {
        *out_type = NODE_COS;
        *out_len = 3;
        return 1;
    }
    if (strncmp(p, "ln", 2) == 0 && !isalpha((unsigned char)p[2])) {
        *out_type = NODE_LN;
        *out_len = 2;
        return 1;
    }
    return 0;
}

// 2-3. 문자가 기본 이항 연산자(+, -, *, /, ^)인지 판별하는 함수
static int match_operator_char(char c, NodeType* out_type)
{
    switch (c) {
        case '+': *out_type = NODE_ADD; return 1;
        case '-': *out_type = NODE_SUB; return 1;
        case '*': *out_type = NODE_MUL; return 1;
        case '/': *out_type = NODE_DIV; return 1;
        case '^': *out_type = NODE_POW; return 1;
        default: return 0;
    }
}

// 2-4. 현재 '-' 기호가 뺄셈이 아니라 단항 마이너스(-x, -3 등)인지 판별하는 함수
static int is_unary_minus(const Token tokens[], int count)
{
    if (count == 0) return 1;
    Token prev = tokens[count - 1];
    if (prev.kind == TOK_LPAREN || prev.kind == TOK_NEG) return 1;
    if (prev.kind == TOK_NODE) {
        if (prev.node_type != NODE_NUM && prev.node_type != NODE_VAR) {
            return 1;
        }
    }
    return 0;
}

// 2-5. [1단계: Lexing] 입력 수식 문자열을 의미 있는 토큰 배열로 쪼개는 함수
static int tokenize_expression(const char* expr, Token tokens[], int max_tokens)
{
    int count = 0;
    const char* p = expr;

    while (*p && count < max_tokens) {
        if (isspace((unsigned char)*p)) {
            p++;
            continue;
        }

        // 숫자 토큰 추출 (예: 3.14, 2)
        if (isdigit((unsigned char)*p) || (*p == '.' && isdigit((unsigned char)*(p + 1)))) {
            char* end_ptr;
            double val = strtod(p, &end_ptr);
            tokens[count].kind = TOK_NODE;
            tokens[count].node_type = NODE_NUM;
            tokens[count].value = val;
            count++;
            p = end_ptr;
            continue;
        }

        // 변수 토큰 추출 (x 또는 X)
        if (*p == 'x' || *p == 'X') {
            tokens[count].kind = TOK_NODE;
            tokens[count].node_type = NODE_VAR;
            tokens[count].value = 0.0;
            count++;
            p++;
            continue;
        }

        // 특수 함수 토큰 추출 (sin, cos, ln)
        NodeType func_type;
        int func_len = 0;
        if (match_function_name(p, &func_type, &func_len)) {
            tokens[count].kind = TOK_NODE;
            tokens[count].node_type = func_type;
            tokens[count].value = 0.0;
            count++;
            p += func_len;
            continue;
        }

        // 괄호 토큰 추출
        if (*p == '(') {
            tokens[count].kind = TOK_LPAREN;
            count++;
            p++;
            continue;
        }
        if (*p == ')') {
            tokens[count].kind = TOK_RPAREN;
            count++;
            p++;
            continue;
        }

        // 연산자 및 단항 마이너스 추출
        NodeType op_type;
        if (match_operator_char(*p, &op_type)) {
            if (*p == '-' && is_unary_minus(tokens, count)) {
                tokens[count].kind = TOK_NEG;
                tokens[count].value = 0.0;
            } else {
                tokens[count].kind = TOK_NODE;
                tokens[count].node_type = op_type;
                tokens[count].value = 0.0;
            }
            count++;
            p++;
            continue;
        }

        // 정의되지 않은 문자가 있으면 파싱 실패 처리
        return -1;
    }

    return count;
}

// 2-6. 생략된 곱셈 기호(예: 2x -> 2*x, 3sin(x) -> 3*sin(x))를 자동으로 끼워 넣는 함수
static int insert_implicit_mul(const Token raw[], int raw_count, Token out[], int max_tokens)
{
    int out_count = 0;

    for (int i = 0; i < raw_count && out_count < max_tokens; i++) {
        out[out_count++] = raw[i];

        if (i + 1 < raw_count && out_count < max_tokens) {
            Token t1 = raw[i];
            Token t2 = raw[i + 1];

            int t1_ends_term = (t1.kind == TOK_RPAREN) ||
                               (t1.kind == TOK_NODE && (t1.node_type == NODE_NUM || t1.node_type == NODE_VAR));

            int t2_starts_term = (t2.kind == TOK_LPAREN) ||
                                 (t2.kind == TOK_NODE && (t2.node_type == NODE_VAR ||
                                                          t2.node_type == NODE_SIN ||
                                                          t2.node_type == NODE_COS ||
                                                          t2.node_type == NODE_LN));

            if (t1_ends_term && t2_starts_term) {
                Token mul_tok;
                mul_tok.kind = TOK_NODE;
                mul_tok.node_type = NODE_MUL;
                mul_tok.value = 0.0;
                out[out_count++] = mul_tok;
            }
        }
    }
    return out_count;
}

// 2-7. [2단계: Precedence] 각 연산자 및 함수의 우선순위를 숫자로 반환하는 함수
static int get_token_precedence(Token t)
{
    if (t.kind == TOK_NEG) return 4; // 단항 마이너스: -x^2 = -(x^2) 이 되도록 ^와 같은 순위(우결합)
    if (t.kind == TOK_NODE) {
        switch (t.node_type) {
            case NODE_SIN:
            case NODE_COS:
            case NODE_LN:
                return 5; // 함수 최우선
            case NODE_POW:
                return 4; // 거듭제곱 ^
            case NODE_MUL:
            case NODE_DIV:
                return 3; // 곱셈 *, 나눗셈 /
            case NODE_ADD:
            case NODE_SUB:
                return 2; // 덧셈 +, 뺄셈 -
            default:
                return 0;
        }
    }
    return 0;
}

// 2-8. 우결합 연산자(거듭제곱 ^, 단항 마이너스, 함수)인지 확인하는 함수
static int is_right_associative(Token t)
{
    if (t.kind == TOK_NEG) return 1;
    if (t.kind == TOK_NODE) {
        if (t.node_type == NODE_POW ||
            t.node_type == NODE_SIN ||
            t.node_type == NODE_COS ||
            t.node_type == NODE_LN) {
            return 1;
        }
    }
    return 0;
}

// 2-9. 토큰이 함수(sin, cos, ln)인지 확인하는 헬퍼 함수
static int is_function_token(Token t)
{
    return (t.kind == TOK_NODE) &&
           (t.node_type == NODE_SIN || t.node_type == NODE_COS || t.node_type == NODE_LN);
}

// 2-10. [3단계: Shunting-yard] 중위 표기식 토큰들을 후위 표기식(RPN) 순서로 변환하는 함수
static int convert_to_postfix(const Token infix[], int count, Token postfix[], int max_tokens)
{
    Token op_stack[MAX_TOKENS];
    int op_top = 0;
    int post_count = 0;

    for (int i = 0; i < count; i++) {
        Token t = infix[i];

        // 피연산자(숫자, 변수)는 즉시 출력 큐로 이동
        if (t.kind == TOK_NODE && (t.node_type == NODE_NUM || t.node_type == NODE_VAR)) {
            if (post_count < max_tokens) {
                postfix[post_count++] = t;
            }
        }
        // 함수(sin, cos, ln)는 연산자 스택에 push
        else if (is_function_token(t)) {
            if (op_top < MAX_TOKENS) {
                op_stack[op_top++] = t;
            }
        }
        // 여는 괄호 '('는 스택에 push
        else if (t.kind == TOK_LPAREN) {
            if (op_top < MAX_TOKENS) {
                op_stack[op_top++] = t;
            }
        }
        // 닫는 괄호 ')'를 만나면 '('가 나올 때까지 스택에서 pop하여 출력 큐로 이동
        else if (t.kind == TOK_RPAREN) {
            while (op_top > 0 && op_stack[op_top - 1].kind != TOK_LPAREN) {
                postfix[post_count++] = op_stack[--op_top];
            }
            if (op_top == 0) {
                return -1; // 괄호 짝이 맞지 않음
            }
            op_top--; // 여는 괄호 '(' 제거

            // 괄호 바로 앞에 함수가 있었다면 함수도 출력 큐로 이동
            if (op_top > 0 && is_function_token(op_stack[op_top - 1])) {
                postfix[post_count++] = op_stack[--op_top];
            }
        }
        // 단항 마이너스는 앞에 붙는 연산자이므로 스택을 비우지 않고 바로 push (예: 2^-x, sin -x)
        else if (t.kind == TOK_NEG) {
            if (op_top < MAX_TOKENS) {
                op_stack[op_top++] = t;
            }
        }
        // 일반 연산자(+, -, *, /, ^) 처리
        else {
            int p1 = get_token_precedence(t);
            int right_assoc = is_right_associative(t);

            while (op_top > 0 && op_stack[op_top - 1].kind != TOK_LPAREN) {
                int p2 = get_token_precedence(op_stack[op_top - 1]);
                if ((!right_assoc && p1 <= p2) || (right_assoc && p1 < p2)) {
                    postfix[post_count++] = op_stack[--op_top];
                } else {
                    break;
                }
            }
            if (op_top < MAX_TOKENS) {
                op_stack[op_top++] = t;
            }
        }
    }

    // 스택에 남은 모든 연산자를 출력 큐로 이동
    while (op_top > 0) {
        if (op_stack[op_top - 1].kind == TOK_LPAREN) {
            return -1; // 닫히지 않은 괄호 존재
        }
        postfix[post_count++] = op_stack[--op_top];
    }

    return post_count;
}

// 2-11. 후위 표기식(RPN) 토큰들을 읽으며 이진 트리(AST)를 조립하는 함수
static Node* build_ast_from_postfix(const Token postfix[], int count)
{
    Node* stack[MAX_TOKENS];
    int top = 0;

    for (int i = 0; i < count; i++) {
        Token t = postfix[i];

        // 단항 마이너스: 숫자는 부호 반전, 식은 (-1 * 식) 노드로 조립
        if (t.kind == TOK_NEG) {
            if (top < 1) return NULL;
            Node* child = stack[--top];
            if (child->type == NODE_NUM) {
                child->value = -child->value;
                stack[top++] = child;
            } else {
                Node* neg_one = create_ast_node(NODE_NUM, -1.0, NULL, NULL);
                stack[top++] = create_ast_node(NODE_MUL, 0.0, neg_one, child);
            }
            continue;
        }

        // 숫자 또는 변수 단말 노드 생성
        if (t.node_type == NODE_NUM || t.node_type == NODE_VAR) {
            stack[top++] = create_ast_node(t.node_type, t.value, NULL, NULL);
        }
        // 단항 함수(sin, cos, ln) 노드 조립 (왼쪽 자식에 대상 식 연결)
        else if (is_function_token(t)) {
            if (top < 1) return NULL;
            Node* arg = stack[--top];
            stack[top++] = create_ast_node(t.node_type, 0.0, arg, NULL);
        }
        // 이항 연산자(+, -, *, /, ^) 노드 조립
        else {
            if (top < 2) return NULL;
            Node* right = stack[--top];
            Node* left = stack[--top];
            stack[top++] = create_ast_node(t.node_type, 0.0, left, right);
        }
    }

    if (top != 1) {
        while (top > 0) {
            release_memory(stack[--top]);
        }
        return NULL;
    }

    return stack[0];
}

// 2-12. [메인 진입 함수] 입력 문자열을 토큰화 -> 후위식 변환 -> AST 생성까지 수행하는 함수
Node* parse_expr(const char* input_expr)
{
    if (!input_expr || strlen(input_expr) == 0) {
        return NULL;
    }

    Token raw_tokens[MAX_TOKENS];
    int raw_count = tokenize_expression(input_expr, raw_tokens, MAX_TOKENS);
    if (raw_count <= 0) return NULL;

    Token clean_tokens[MAX_TOKENS];
    int clean_count = insert_implicit_mul(raw_tokens, raw_count, clean_tokens, MAX_TOKENS);

    Token postfix_tokens[MAX_TOKENS];
    int post_count = convert_to_postfix(clean_tokens, clean_count, postfix_tokens, MAX_TOKENS);
    if (post_count <= 0) return NULL;

    return build_ast_from_postfix(postfix_tokens, post_count);
}
