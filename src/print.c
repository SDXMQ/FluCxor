// 미분된 식 출력

#include "ast.h"
#include <stdio.h>
#include <math.h>

static void print_node_infix(const Node* node);

// 5-1. 괄호 필요 여부를 판단하기 위해 노드의 연산 우선순위를 반환하는 함수
static int get_node_precedence(const Node* node)
{
    if (!node) return 0;
    switch (node->type) {
        case NODE_ADD:
        case NODE_SUB:
            return 2;
        case NODE_MUL:
        case NODE_DIV:
            return 3;
        case NODE_POW:
            return 4;
        case NODE_SIN:
        case NODE_COS:
        case NODE_LN:
            return 5;
        case NODE_NUM:
        case NODE_VAR:
        default:
            return 6;
    }
}

// 5-2. 부모 노드와 자식 노드의 우선순위를 비교해 괄호 ()를 쳐야 하는지 판별하는 함수
static int need_parentheses(const Node* parent, const Node* child, int is_right_child)
{
    if (!parent || !child) return 0;

    int parent_prec = get_node_precedence(parent);
    int child_prec = get_node_precedence(child);

    if (child_prec < parent_prec) {
        return 1;
    }
    if (child_prec == parent_prec && is_right_child) {
        if (parent->type == NODE_SUB || parent->type == NODE_DIV || parent->type == NODE_POW) {
            return 1;
        }
    }
    return 0;
}

// 5-3. 곱셈에서 '*' 기호를 생략할 수 있는지 판별하는 함수 (예: 6*x^2 -> 6x^2, 3*cos(3x) -> 3cos(3x))
static int can_omit_mul_symbol(const Node* left, const Node* right)
{
    if (!left || !right) return 0;
    if (left->type == NODE_NUM) {
        // 밑이 숫자인 거듭제곱은 생략하면 숫자가 붙어버림 (예: 2 * 3^x -> 23^x)
        if (right->type == NODE_POW && right->left && right->left->type == NODE_NUM) {
            return 0;
        }
        if (right->type == NODE_VAR ||
            right->type == NODE_POW ||
            right->type == NODE_SIN ||
            right->type == NODE_COS ||
            right->type == NODE_LN) {
            return 1;
        }
    }
    return 0;
}

// 5-4. 숫자를 깔끔하게 출력하는 함수 (정수는 소수점 없이, 실수는 유효숫자만 출력)
static void print_number_node(double value)
{
    if (value == 0.0) value = 0.0; // 음수 0(-0)을 0으로 맞춤 (예: -1 * 0 -> "-0" 방지)

    if (floor(value) == value && fabs(value) < 1e14) {
        printf("%.0f", value);
    } else {
        printf("%g", value);
    }
}

// 5-5. 특수 함수 노드(sin, cos, ln)를 출력하는 함수
static void print_function_node(const Node* node)
{
    switch (node->type) {
        case NODE_SIN: printf("sin("); break;
        case NODE_COS: printf("cos("); break;
        case NODE_LN:  printf("ln(");  break;
        default:       printf("(");    break;
    }
    print_node_infix(node->left);
    printf(")");
}

// 5-6. 자식 노드를 출력하되, 필요하면 괄호로 감싸서 출력하는 함수
static void print_child_with_parens(const Node* parent, const Node* child, int is_right_child)
{
    int parens = need_parentheses(parent, child, is_right_child);
    if (parens) printf("(");
    print_node_infix(child);
    if (parens) printf(")");
}

// 5-7. 이항 연산자 노드(+, -, *, /, ^)를 중위 표기식으로 출력하는 함수
static void print_operator_node(const Node* node)
{
    // (-1 * 식) 형태는 '-식'으로 자연스럽게 출력
    if (node->type == NODE_MUL &&
        node->left && node->left->type == NODE_NUM && node->left->value == -1.0) {
        printf("-");
        print_child_with_parens(node, node->right, 1);
        return;
    }

    // 곱셈 생략 가능 여부 확인 (예: 6x^2, 3cos(3x))
    if (node->type == NODE_MUL && can_omit_mul_symbol(node->left, node->right)) {
        print_child_with_parens(node, node->left, 0);
        print_child_with_parens(node, node->right, 1);
        return;
    }

    // 왼쪽 피연산자 출력
    print_child_with_parens(node, node->left, 0);

    // 연산자 기호 출력
    switch (node->type) {
        case NODE_ADD: printf(" + "); break;
        case NODE_SUB: printf(" - "); break;
        case NODE_MUL: printf(" * "); break;
        case NODE_DIV: printf(" / "); break;
        case NODE_POW: printf("^");   break;
        default: break;
    }

    // 오른쪽 피연산자 출력
    print_child_with_parens(node, node->right, 1);
}

// 5-8. 트리를 중위 순회하며 각 노드의 종류에 맞는 출력 함수를 호출하는 재귀 함수
static void print_node_infix(const Node* node)
{
    if (!node) return;

    switch (node->type) {
        case NODE_NUM:
            print_number_node(node->value);
            break;
        case NODE_VAR:
            printf("x");
            break;
        case NODE_SIN:
        case NODE_COS:
        case NODE_LN:
            print_function_node(node);
            break;
        case NODE_ADD:
        case NODE_SUB:
        case NODE_MUL:
        case NODE_DIV:
        case NODE_POW:
            print_operator_node(node);
            break;
    }
}

// 5-9. [메인 진입 함수] 최종 미분 결과 트리를 화면에 출력하는 함수
void print_result(const Node* root)
{
    if (!root) {
        printf("Error: 수식을 해석하거나 미분할 수 없습니다.\n");
        return;
    }
    print_node_infix(root);
    printf("\n");
}
