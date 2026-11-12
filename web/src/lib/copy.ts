export type Locale = 'ko';

export interface SiteCopy {
  nav: {
    brand: string;
    pipeline: string;
    demo: string;
    techStack: string;
    source: string;
    team: string;
    ctaDemo: string;
    githubLabel: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    description: string;
    primaryCta: string;
    secondaryCta: string;
    sampleInput: string;
    sampleOutput: string;
    sampleLatex: string;
  };
  pipeline: {
    title: string;
    subtitle: string;
    steps: Array<{
      step: string;
      name: string;
      koTitle: string;
      detail: string;
      example: string;
    }>;
  };
  demo: {
    title: string;
    subtitle: string;
    runButton: string;
    clearButton: string;
    statusReady: string;
    statusLoading: string;
    statusError: string;
    notice: string;
    sourceFiles: string;
  };
  techStack: {
    title: string;
    subtitle: string;
    items: Array<{
      name: string;
      category: string;
      description: string;
    }>;
  };
  github: {
    title: string;
    subtitle: string;
    licenseNote: string;
    primaryCta: string;
    secondaryCta: string;
    repoUrl: string;
    downloadUrl: string;
  };
  team: {
    title: string;
    subtitle: string;
    members: Array<{
      handle: string;
      role: string;
      scope: string;
      githubUrl: string;
    }>;
  };
  footer: {
    columns: Array<{
      heading: string;
      links: Array<{ label: string; href: string; external?: boolean }>;
    }>;
    legal: string;
    copyright: string;
  };
}

export const copy: Record<Locale, SiteCopy> = {
  ko: {
    nav: {
      brand: 'FluCxor',
      pipeline: '파이프라인',
      demo: '데모',
      techStack: '기술 스택',
      source: '소스 코드',
      team: '크레딧',
      ctaDemo: '데모 체험',
      githubLabel: 'GitHub 저장소 열기',
    },
    hero: {
      eyebrow: 'C99 Symbolic Differentiation Interpreter',
      title: 'FluCxor',
      subtitle: '수식을 넣으면, 미분이 나온다.',
      description:
        '션팅-야드 파서와 추상 구문 트리(AST)로 구현하는 C 언어 기호 미분 인터프리터.',
      primaryCta: '데모 체험하기',
      secondaryCta: 'GitHub에서 보기',
      sampleInput: '>>> flucxor 2x^3 + 7 + sin(3x)',
      sampleOutput: '6x^2 + 3cos(3x)',
      sampleLatex: '6x^{2} + 3\\cos(3x)',
    },
    pipeline: {
      title: '이렇게 동작합니다',
      subtitle:
        '문자열 수식이 토큰 분리부터 상수 폴딩까지 5단계를 거쳐 도함수로 변환됩니다.',
      steps: [
        {
          step: '01',
          name: 'Lexing',
          koTitle: '수식 어휘 정의',
          detail:
            '입력 문자열에서 숫자(3.14), 변수(x), 기본 연산자(+, -, *, /, ^), 특수 함수(sin, cos, ln) 규칙을 정의하고 토큰 단위로 쪼갭니다.',
          example: '"2x^3 + sin(3x)" → [2, x, ^, 3, +, sin, (, 3, x, )]',
        },
        {
          step: '02',
          name: 'Precedence',
          koTitle: '연산자 우선순위 정의',
          detail:
            '어떤 연산을 먼저 묶을지 순위표를 세웁니다. 괄호 () > 함수 sin/cos/ln > 거듭제곱 ^ > 곱셈·나눗셈 *, / > 덧셈·뺄셈 +, - 순서를 따릅니다.',
          example: '()  >  sin / cos / ln  >  ^  >  *, /  >  +, -',
        },
        {
          step: '03',
          name: 'Parsing',
          koTitle: '션팅-야드 변환 & AST 조립',
          detail:
            '션팅-야드(Shunting-yard) 알고리즘으로 연산자 스택을 굴려 중위 표기식을 후위 표기식으로 바꾼 뒤, 메모리에 이진 트리(AST)를 조립합니다.',
          example: '3*x + 2  →  3 x * 2 +  →  AST(+) [*(3, x), 2]',
        },
        {
          step: '04',
          name: 'Differentiation',
          koTitle: '트리 재귀 순회 & 미분 규칙 치환',
          detail:
            '루트부터 단말 노드까지 재귀 함수로 파고 내려갑니다. 단말의 x는 1, 상수는 0으로 치환하고 중간의 곱셈 노드는 (u\'v + uv\') 트리로 모양을 바꿉니다.',
          example: 'd/dx (u · v)  →  (u\' · v) + (u · v\')',
        },
        {
          step: '05',
          name: 'Simplification',
          koTitle: '트리 가지치기 & 최종 출력',
          detail:
            '미분 직후 생겨난 불필요한 항(0 * x, u + 0, 3 * 2)을 상수 폴딩으로 합치고 정리한 뒤, 일반 수식 문자열이나 LaTeX 수식으로 터미널에 출력합니다.',
          example: '0*x + 6*x^2 + 0 + 3*cos(3x)  →  6x^2 + 3cos(3x)',
        },
      ],
    },
    demo: {
      title: '직접 실행해보세요',
      subtitle:
        'Emscripten으로 컴파일한 C 바이너리(flucxor.wasm)가 브라우저에서 바로 구동됩니다.',
      runButton: 'Run (2x^3 + 7 + sin(3x))',
      clearButton: '초기화',
      statusReady: 'WASM Ready',
      statusLoading: 'WASM Loading...',
      statusError: 'WASM Load Error',
      notice:
        'C99 5단계 기호 미분 파이프라인(Lex/Parse → AST → Diff → Simplify → Print)이 WebAssembly(flucxor.wasm)로 컴파일되어 브라우저에서 직접 구동됩니다.',
      sourceFiles:
        'src/ast.h · main.c · input.c · parse.c · diff.c · simplify.c · print.c · memory.c',
    },
    techStack: {
      title: '기술 스택',
      subtitle: '외부 수식 라이브러리에 의존하지 않고 C 표준만으로 코어를 작성합니다.',
      items: [
        {
          name: 'C99',
          category: 'Core Language',
          description:
            '메모리 할당과 포인터 트리 조작을 직접 제어하는 핵심 인터프리터 구현 언어.',
        },
        {
          name: 'AST (Abstract Syntax Tree)',
          category: 'Data Structure',
          description:
            '연산자와 피연산자의 문법적 결합 구조를 이진 트리로 표현해 재귀 미분을 수행.',
        },
        {
          name: 'Shunting-yard Algorithm',
          category: 'Parser',
          description:
            '연산자 우선순위와 괄호 중첩을 처리해 중위 표기 수식을 후위 표기법(RPN)으로 변환.',
        },
        {
          name: 'WebAssembly',
          category: 'Runtime Target',
          description:
            'C 소스 코드를 수정하지 않고 브라우저 샌드박스에서 네이티브 바이너리로 실행.',
        },
        {
          name: 'Emscripten',
          category: 'Toolchain',
          description:
            'Clang/LLVM 백엔드를 통해 C 코드를 .wasm 모듈과 표준 입출력 브릿지로 컴파일.',
        },
        {
          name: 'React + xterm.js',
          category: 'Web Interface',
          description:
            'WASM 모듈의 stdout/stderr 스트림을 터미널 에뮬레이터 버퍼에 실시간 연결.',
        },
      ],
    },
    github: {
      title: '소스 코드',
      subtitle:
        'FluCxor는 GNU General Public License v3.0 아래 공개되어 있습니다. C 원본 소스와 헤더 구조, 웹 빌드 설정을 저장소에서 확인할 수 있습니다.',
      licenseNote: 'License: GPL-3.0 · Repository: SDXMQ/FluCxor',
      primaryCta: 'GitHub에서 보기',
      secondaryCta: '소스 다운로드 (.zip)',
      repoUrl: 'https://github.com/SDXMQ/FluCxor',
      downloadUrl: 'https://github.com/SDXMQ/FluCxor/archive/refs/heads/main.zip',
    },
    team: {
      title: '만든 사람들',
      subtitle: 'C 코어 인터프리터 설계부터 WebAssembly 웹 환경 구축까지 함께 진행합니다.',
      members: [
        {
          handle: 'SDXMQ',
          role: 'Core Architecture & Web Runtime',
          scope: 'AST 헤더 규격 설계 · C 프로젝트 구조 및 WASM 파이프라인 구성',
          githubUrl: 'https://github.com/SDXMQ',
        },
        {
          handle: 'qkrd',
          role: 'Parser & Differentiation Engine',
          scope: '어휘 분석 · 연산자 우선순위 및 미분 규칙 모듈 구현',
          githubUrl: 'https://github.com/qkrd',
        },
      ],
    },
    footer: {
      columns: [
        {
          heading: '아키텍처',
          links: [
            { label: '1. 수식 어휘 정의 (Lexing)', href: '#pipeline' },
            { label: '2. 연산자 우선순위 (Precedence)', href: '#pipeline' },
            { label: '3. 션팅-야드 & AST (Parsing)', href: '#pipeline' },
            { label: '4. 트리 재귀 미분 (Differentiation)', href: '#pipeline' },
            { label: '5. 상수 폴딩 & 출력 (Simplification)', href: '#pipeline' },
          ],
        },
        {
          heading: '실행 환경',
          links: [
            { label: '라이브 WASM 터미널', href: '#demo' },
            { label: '기술 스택 명세', href: '#tech-stack' },
            { label: 'C 헤더 규격 (ast.h)', href: '#source' },
          ],
        },
        {
          heading: '프로젝트',
          links: [
            {
              label: 'GitHub 저장소',
              href: 'https://github.com/SDXMQ/FluCxor',
              external: true,
            },
            {
              label: '소스 코드 아카이브 (.zip)',
              href: 'https://github.com/SDXMQ/FluCxor/archive/refs/heads/main.zip',
              external: true,
            },
            { label: '만든 사람들 (SDXMQ, qkrd)', href: '#team' },
          ],
        },
      ],
      legal:
        'FluCxor 프로젝트는 학술 및 학습 목적으로 개발된 C 언어 기호 미분 인터프리터입니다. GNU GPL v3.0 라이선스를 따릅니다.',
      copyright: 'Copyright © 2026 FluCxor Contributors (SDXMQ, qkrd).',
    },
  },
};
