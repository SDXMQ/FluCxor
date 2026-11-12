/**
 * Declarative Single Source of Truth for R3, R4, and Build Compliance Rules.
 */

export const FORBIDDEN_DUMMY_PATTERNS = [
  { pattern: /\badd\.c\b/i, name: 'add.c' },
  { pattern: /더미\s*모듈/, name: '더미 모듈' },
  { pattern: /모듈\s*분리\s*컴파일\s*테스트/, name: '모듈 분리 컴파일 테스트' },
];

export const EXPECTED_C_SOURCE_FILES = [
  'ast.h',
  'main.c',
  'input.c',
  'parse.c',
  'diff.c',
  'simplify.c',
  'print.c',
  'memory.c'
];

export const DESIGN_RULES = {
  cardShadows: {
    files: [
      'web/src/components/sections/DemoSection.tsx',
      'web/src/components/sections/HeroSection.tsx'
    ],
    forbiddenPattern: /\bshadow-product\b/
  },
  actionBlueTokens: {
    primary: /--color-primary:\s*#0066cc/i,
    focus: /--color-primary-focus:\s*#0071e3/i,
    onDark: /--color-primary-on-dark:\s*#2997ff/i,
    buttonBg: /bg-\[#0066cc\]/,
    buttonPill: /rounded-full/,
    buttonText: /text-\[#0066cc\]/,
    rogueBluePattern: /\b(bg|text|border)-(blue|indigo|sky)-(400|500|600)\b/
  },
  typography: {
    ss03: /font-feature-settings:\s*"ss03"/,
    bodyFontSize: /font-size:\s*17px/,
    bodyLineHeight: /line-height:\s*1\.47/,
    forbiddenMediumWeight: /\b(font-medium|font-weight:\s*500|fontWeight:\s*500)\b/
  },
  gradients: {
    forbiddenPattern: /\b(bg-gradient-to-[a-z]+|linear-gradient|radial-gradient|conic-gradient)\b/
  },
  footer: {
    padding64: /py-\[64px\]/,
    padding32Forbidden: /py-\[32px\]/,
    columnsReference: /(columns|t\.columns|copy\.ko\.footer\.columns)/,
    legalReference: /(legal|t\.legal|copy\.ko\.footer\.legal)/
  }
};

export const PACKAGE_RULES = {
  requiredScripts: {
    typecheck: 'tsc --noEmit',
  }
};
