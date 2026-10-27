// 받은 식 쪼게고 미분하기

#include "ast.h"
#include <stdlib.h>

// 3-1. 미분 과정에서 사용할 새로운 AST 노드를 생성하는 함수
static Node* make_diff_node(NodeType type, double value, Node* left, Node* right)
{
    Node* node = (Node*)malloc(sizeof(Node));
    if (!node) return NULL;
    node->type = type;
    node->value = value;
    node->left = left;
    node->right = right;
    return node;
}

// 3-2. 원본 식의 부분 트리(u, v)를 그대로 복제(Deep Copy)하는 함수
static Node* clone_ast_tree(const Node* src)
{
    if (!src) return NULL;
    return make_diff_node(
        src->type,
        src->value,
        clone_ast_tree(src->left),
        clone_ast_tree(src->right)
    );
}

// 3-3. 상수 미분 규칙: (c)' = 0
static Node* diff_constant(void)
{
    return make_diff_node(NODE_NUM, 0.0, NULL, NULL);
}

// 3-4. 변수 미분 규칙: (x)' = 1
static Node* diff_variable(void)
{
    return make_diff_node(NODE_NUM, 1.0, NULL, NULL);
}

// 3-5. 덧셈 미분 규칙: (u + v)' = u' + v'
static Node* diff_add(const Node* u, const Node* v)
{
    return make_diff_node(NODE_ADD, 0.0, diff_expr(u), diff_expr(v));
}

// 3-6. 뺄셈 미분 규칙: (u - v)' = u' - v'
static Node* diff_sub(const Node* u, const Node* v)
{
    return make_diff_node(NODE_SUB, 0.0, diff_expr(u), diff_expr(v));
}

// 3-7. 곱셈 미분 규칙 (곱의 미분법): (u * v)' = u' * v + u * v'
static Node* diff_mul(const Node* u, const Node* v)
{
    Node* left_term = make_diff_node(NODE_MUL, 0.0, diff_expr(u), clone_ast_tree(v));
    Node* right_term = make_diff_node(NODE_MUL, 0.0, clone_ast_tree(u), diff_expr(v));
    return make_diff_node(NODE_ADD, 0.0, left_term, right_term);
}

// 3-8. 나눗셈 미분 규칙 (몫의 미분법): (u / v)' = (u' * v - u * v') / (v ^ 2)
static Node* diff_div(const Node* u, const Node* v)
{
    Node* u_prime_v = make_diff_node(NODE_MUL, 0.0, diff_expr(u), clone_ast_tree(v));
    Node* u_v_prime = make_diff_node(NODE_MUL, 0.0, clone_ast_tree(u), diff_expr(v));
    Node* numerator = make_diff_node(NODE_SUB, 0.0, u_prime_v, u_v_prime);
    Node* denominator = make_diff_node(NODE_POW, 0.0, clone_ast_tree(v), make_diff_node(NODE_NUM, 2.0, NULL, NULL));
    return make_diff_node(NODE_DIV, 0.0, numerator, denominator);
}

// 3-9. 거듭제곱 미분 규칙: (u ^ c)' = c * u^(c - 1) * u' (및 지수함수 미분)
static Node* diff_pow(const Node* node, const Node* u, const Node* v)
{
    // 지수 v가 상수 c인 경우: c * u^(c - 1) * u'
    if (v->type == NODE_NUM) {
        double c = v->value;
        if (c == 0.0) {
            return make_diff_node(NODE_NUM, 0.0, NULL, NULL);
        }
        Node* coeff = make_diff_node(NODE_NUM, c, NULL, NULL);
        Node* new_exp = make_diff_node(NODE_NUM, c - 1.0, NULL, NULL);
        Node* base_pow = make_diff_node(NODE_POW, 0.0, clone_ast_tree(u), new_exp);
        Node* poly_part = make_diff_node(NODE_MUL, 0.0, coeff, base_pow);
        return make_diff_node(NODE_MUL, 0.0, poly_part, diff_expr(u));
    }

    // 밑 u가 상수 a인 경우: (a^v)' = a^v * ln(a) * v'
    if (u->type == NODE_NUM) {
        Node* ln_a = make_diff_node(NODE_LN, 0.0, make_diff_node(NODE_NUM, u->value, NULL, NULL), NULL);
        Node* exp_ln = make_diff_node(NODE_MUL, 0.0, clone_ast_tree(node), ln_a);
        return make_diff_node(NODE_MUL, 0.0, exp_ln, diff_expr(v));
    }

    // 일반적인 u^v 미분: u^v * (v' * ln(u) + v * (u' / u))
    Node* term1 = make_diff_node(NODE_MUL, 0.0, diff_expr(v), make_diff_node(NODE_LN, 0.0, clone_ast_tree(u), NULL));
    Node* term2 = make_diff_node(NODE_MUL, 0.0, clone_ast_tree(v), make_diff_node(NODE_DIV, 0.0, diff_expr(u), clone_ast_tree(u)));
    return make_diff_node(NODE_MUL, 0.0, clone_ast_tree(node), make_diff_node(NODE_ADD, 0.0, term1, term2));
}

// 3-10. 사인 함수 미분 규칙 (연쇄법칙): (sin(u))' = cos(u) * u'
static Node* diff_sin(const Node* u)
{
    Node* cos_u = make_diff_node(NODE_COS, 0.0, clone_ast_tree(u), NULL);
    return make_diff_node(NODE_MUL, 0.0, cos_u, diff_expr(u));
}

// 3-11. 코사인 함수 미분 규칙 (연쇄법칙): (cos(u))' = -1 * sin(u) * u'
static Node* diff_cos(const Node* u)
{
    Node* neg_one = make_diff_node(NODE_NUM, -1.0, NULL, NULL);
    Node* sin_u = make_diff_node(NODE_SIN, 0.0, clone_ast_tree(u), NULL);
    Node* neg_sin = make_diff_node(NODE_MUL, 0.0, neg_one, sin_u);
    return make_diff_node(NODE_MUL, 0.0, neg_sin, diff_expr(u));
}

// 3-12. 자연로그 함수 미분 규칙 (연쇄법칙): (ln(u))' = (1 / u) * u'
static Node* diff_ln(const Node* u)
{
    Node* one_over_u = make_diff_node(NODE_DIV, 0.0, make_diff_node(NODE_NUM, 1.0, NULL, NULL), clone_ast_tree(u));
    return make_diff_node(NODE_MUL, 0.0, one_over_u, diff_expr(u));
}

// 3-13. [메인 진입 함수] 트리의 루트부터 단말까지 재귀 순회하며 각 미분 함수를 호출하는 함수
Node* diff_expr(const Node* input_expr)
{
    if (!input_expr) return NULL;

    switch (input_expr->type) {
        case NODE_NUM: return diff_constant();
        case NODE_VAR: return diff_variable();
        case NODE_ADD: return diff_add(input_expr->left, input_expr->right);
        case NODE_SUB: return diff_sub(input_expr->left, input_expr->right);
        case NODE_MUL: return diff_mul(input_expr->left, input_expr->right);
        case NODE_DIV: return diff_div(input_expr->left, input_expr->right);
        case NODE_POW: return diff_pow(input_expr, input_expr->left, input_expr->right);
        case NODE_SIN: return diff_sin(input_expr->left);
        case NODE_COS: return diff_cos(input_expr->left);
        case NODE_LN:  return diff_ln(input_expr->left);
        default:       return diff_constant();
    }
}
