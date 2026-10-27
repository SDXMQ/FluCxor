// 미분한 식 최종적으로 중위식으로 제설정

#include "ast.h"
#include <stdlib.h>
#include <math.h>

// 4-1. 단순화 과정에서 새로운 상수 노드를 생성하는 함수
static Node* make_simple_num(double val)
{
    Node* node = (Node*)malloc(sizeof(Node));
    if (!node) return NULL;
    node->type = NODE_NUM;
    node->value = val;
    node->left = NULL;
    node->right = NULL;
    return node;
}

// 4-2. 노드가 숫자 상수(NODE_NUM)인지 확인하고 그 값을 읽어오는 함수
static int is_num(const Node* n, double* out_val)
{
    if (n && n->type == NODE_NUM) {
        if (out_val) *out_val = n->value;
        return 1;
    }
    return 0;
}

// 4-3. [상수 폴딩] 양쪽 자식이 모두 숫자일 때 미리 계산하여 하나의 숫자로 합치는 함수 (예: 3 * 2 -> 6)
static Node* fold_constant_pair(Node* node, int* changed)
{
    double lv = 0.0, rv = 0.0;
    if (!is_num(node->left, &lv) || !is_num(node->right, &rv)) {
        return node;
    }

    double res = 0.0;
    switch (node->type) {
        case NODE_ADD: res = lv + rv; break;
        case NODE_SUB: res = lv - rv; break;
        case NODE_MUL: res = lv * rv; break;
        case NODE_DIV:
            if (rv == 0.0) return node;
            res = lv / rv;
            break;
        case NODE_POW: res = pow(lv, rv); break;
        default: return node;
    }

    release_memory(node);
    *changed = 1;
    return make_simple_num(res);
}

// 4-4. 덧셈 가지치기 함수 (0 + u -> u, u + 0 -> u, u + (-v) -> u - v)
static Node* simplify_addition(Node* node, int* changed)
{
    double lv = 0.0, rv = 0.0;

    // 0 + u -> u
    if (is_num(node->left, &lv) && lv == 0.0) {
        Node* right_child = node->right;
        free(node->left);
        free(node);
        *changed = 1;
        return right_child;
    }

    // u + 0 -> u
    if (is_num(node->right, &rv) && rv == 0.0) {
        Node* left_child = node->left;
        free(node->right);
        free(node);
        *changed = 1;
        return left_child;
    }

    // u + (-c) -> u - c (오른쪽이 음수 상수인 경우)
    if (is_num(node->right, &rv) && rv < 0.0) {
        node->type = NODE_SUB;
        node->right->value = -rv;
        *changed = 1;
        return node;
    }

    // u + (-c * v) -> u - (c * v) (오른쪽 항의 계수가 음수인 경우)
    if (node->right && node->right->type == NODE_MUL) {
        double coeff = 0.0;
        if (is_num(node->right->left, &coeff) && coeff < 0.0) {
            node->type = NODE_SUB;
            node->right->left->value = -coeff;
            *changed = 1;
            return node;
        }
    }

    return node;
}

// 4-5. 뺄셈 가지치기 함수 (u - 0 -> u, 0 - u -> -1 * u, u - (-c) -> u + c)
static Node* simplify_subtraction(Node* node, int* changed)
{
    double lv = 0.0, rv = 0.0;

    // u - 0 -> u
    if (is_num(node->right, &rv) && rv == 0.0) {
        Node* left_child = node->left;
        free(node->right);
        free(node);
        *changed = 1;
        return left_child;
    }

    // 0 - u -> -1 * u
    if (is_num(node->left, &lv) && lv == 0.0) {
        node->type = NODE_MUL;
        node->left->value = -1.0;
        *changed = 1;
        return node;
    }

    // u - (-c) -> u + c
    if (is_num(node->right, &rv) && rv < 0.0) {
        node->type = NODE_ADD;
        node->right->value = -rv;
        *changed = 1;
        return node;
    }

    return node;
}

// 4-6. 곱셈 가지치기 및 계수 결합 함수 (0 * u -> 0, 1 * u -> u, u * c -> c * u, c1 * (c2 * u) -> (c1*c2) * u)
static Node* simplify_multiplication(Node* node, int* changed)
{
    double lv = 0.0, rv = 0.0;
    int left_is_num = is_num(node->left, &lv);
    int right_is_num = is_num(node->right, &rv);

    // 0 * u -> 0 또는 u * 0 -> 0
    if ((left_is_num && lv == 0.0) || (right_is_num && rv == 0.0)) {
        release_memory(node);
        *changed = 1;
        return make_simple_num(0.0);
    }

    // 1 * u -> u
    if (left_is_num && lv == 1.0) {
        Node* right_child = node->right;
        free(node->left);
        free(node);
        *changed = 1;
        return right_child;
    }

    // u * 1 -> u
    if (right_is_num && rv == 1.0) {
        Node* left_child = node->left;
        free(node->right);
        free(node);
        *changed = 1;
        return left_child;
    }

    // 교환법칙 정규화: u * c -> c * u (숫자 계수를 항상 왼쪽 앞으로 배치)
    if (!left_is_num && right_is_num) {
        Node* temp = node->left;
        node->left = node->right;
        node->right = temp;
        *changed = 1;
        return node;
    }

    // 계수 합치기: c1 * (c2 * u) -> (c1 * c2) * u (예: 2 * (3 * x^2) -> 6 * x^2)
    if (left_is_num && node->right && node->right->type == NODE_MUL) {
        double inner_c = 0.0;
        if (is_num(node->right->left, &inner_c)) {
            Node* inner_mul = node->right;
            Node* inner_u = inner_mul->right;

            node->left->value = lv * inner_c;
            node->right = inner_u;

            free(inner_mul->left);
            free(inner_mul);
            *changed = 1;
            return node;
        }
    }

    return node;
}

// 4-7. 나눗셈 가지치기 함수 (0 / u -> 0, u / 1 -> u)
static Node* simplify_division(Node* node, int* changed)
{
    double lv = 0.0, rv = 0.0;

    // 0 / u -> 0
    if (is_num(node->left, &lv) && lv == 0.0) {
        release_memory(node);
        *changed = 1;
        return make_simple_num(0.0);
    }

    // u / 1 -> u
    if (is_num(node->right, &rv) && rv == 1.0) {
        Node* left_child = node->left;
        free(node->right);
        free(node);
        *changed = 1;
        return left_child;
    }

    return node;
}

// 4-8. 거듭제곱 가지치기 함수 (u ^ 0 -> 1, u ^ 1 -> u, 1 ^ u -> 1)
static Node* simplify_power(Node* node, int* changed)
{
    double lv = 0.0, rv = 0.0;

    // u ^ 0 -> 1
    if (is_num(node->right, &rv) && rv == 0.0) {
        release_memory(node);
        *changed = 1;
        return make_simple_num(1.0);
    }

    // u ^ 1 -> u
    if (is_num(node->right, &rv) && rv == 1.0) {
        Node* left_child = node->left;
        free(node->right);
        free(node);
        *changed = 1;
        return left_child;
    }

    // 1 ^ u -> 1
    if (is_num(node->left, &lv) && lv == 1.0) {
        release_memory(node);
        *changed = 1;
        return make_simple_num(1.0);
    }

    return node;
}

// 4-9. 트리를 바닥부터 훑으며 가지치기 규칙들을 1회 적용하는 함수
static Node* simplify_single_pass(Node* node, int* changed)
{
    if (!node) return NULL;

    // 왼쪽·오른쪽 자식 노드부터 먼저 재귀적으로 정리
    node->left = simplify_single_pass(node->left, changed);
    node->right = simplify_single_pass(node->right, changed);

    // ln(1) -> 0 처리
    double arg_val = 0.0;
    if (node->type == NODE_LN && is_num(node->left, &arg_val) && arg_val == 1.0) {
        release_memory(node);
        *changed = 1;
        return make_simple_num(0.0);
    }

    // 양쪽 자식이 모두 숫자인 경우 상수 폴딩 수행
    node = fold_constant_pair(node, changed);
    if (!node || node->type == NODE_NUM || node->type == NODE_VAR) {
        return node;
    }

    // 각 연산자별 가지치기 함수 호출
    switch (node->type) {
        case NODE_ADD: return simplify_addition(node, changed);
        case NODE_SUB: return simplify_subtraction(node, changed);
        case NODE_MUL: return simplify_multiplication(node, changed);
        case NODE_DIV: return simplify_division(node, changed);
        case NODE_POW: return simplify_power(node, changed);
        default:       return node;
    }
}

// 4-10. [메인 진입 함수] 더 이상 정리할 군살이 없을 때까지 가지치기를 반복하는 함수
Node* simplify_expr(Node* input_expr)
{
    if (!input_expr) return NULL;

    int changed = 1;
    int max_iter = 16;
    while (changed && max_iter-- > 0) {
        changed = 0;
        input_expr = simplify_single_pass(input_expr, &changed);
    }
    return input_expr;
}
