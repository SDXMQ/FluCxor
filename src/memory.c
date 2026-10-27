// 프로그램 중복 사용으로 인한 누수 풀기

#include "ast.h"
#include <stdlib.h>

// 6-1. 왼쪽 자식과 오른쪽 자식 노드를 먼저 재귀적으로 해제하는 함수
static void free_children_nodes(Node* node)
{
    if (node->left) {
        release_memory(node->left);
        node->left = NULL;
    }
    if (node->right) {
        release_memory(node->right);
        node->right = NULL;
    }
}

// 6-2. [메인 진입 함수] AST 트리의 모든 노드를 후위 순회로 안전하게 해제하는 함수
void release_memory(Node* root)
{
    if (!root) return;
    free_children_nodes(root);
    free(root);
}
