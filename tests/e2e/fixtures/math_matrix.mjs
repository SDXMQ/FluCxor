/**
 * Declarative Single Source of Truth for FluCxor Mathematical Differentiation Tests.
 * Contains Tier 1, Tier 2, Tier 3, and Tier 4 test case matrices verified against C99 engine.
 */

export const TIER1_FEATURE_COVERAGE = [
  // Feature 1: Polynomials & Powers
  { id: 'T1-F1-01', tier: 1, feature: 'Polynomials & Powers', input: 'x^2', mode: 'argv', expectedOutput: '2x', exitCode: 0 },
  { id: 'T1-F1-02', tier: 1, feature: 'Polynomials & Powers', input: 'x^3', mode: 'argv', expectedOutput: '3x^2', exitCode: 0 },
  { id: 'T1-F1-03', tier: 1, feature: 'Polynomials & Powers', input: '2x^4', mode: 'argv', expectedOutput: '8x^3', exitCode: 0 },
  { id: 'T1-F1-04', tier: 1, feature: 'Polynomials & Powers', input: '5x^1', mode: 'argv', expectedOutput: '5', exitCode: 0 },
  { id: 'T1-F1-05', tier: 1, feature: 'Polynomials & Powers', input: 'x^0', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T1-F1-06', tier: 1, feature: 'Polynomials & Powers', input: 'x^-2', mode: 'argv', expectedOutput: '-2x^-3', exitCode: 0 },
  { id: 'T1-F1-07', tier: 1, feature: 'Polynomials & Powers', input: '3x^2 + 2x^3', mode: 'argv', expectedOutput: '6x + 6x^2', exitCode: 0 },

  // Feature 2: Trigonometric Functions
  { id: 'T1-F2-01', tier: 1, feature: 'Trigonometric Functions', input: 'sin(x)', mode: 'argv', expectedOutput: 'cos(x)', exitCode: 0 },
  { id: 'T1-F2-02', tier: 1, feature: 'Trigonometric Functions', input: 'cos(x)', mode: 'argv', expectedOutput: '-sin(x)', exitCode: 0 },
  { id: 'T1-F2-03', tier: 1, feature: 'Trigonometric Functions', input: 'sin(2x)', mode: 'argv', expectedOutput: '2cos(2x)', exitCode: 0 },
  { id: 'T1-F2-04', tier: 1, feature: 'Trigonometric Functions', input: 'cos(3x)', mode: 'argv', expectedOutput: '-3sin(3x)', exitCode: 0 },
  { id: 'T1-F2-05', tier: 1, feature: 'Trigonometric Functions', input: '2sin(x)', mode: 'argv', expectedOutput: '2cos(x)', exitCode: 0 },
  { id: 'T1-F2-06', tier: 1, feature: 'Trigonometric Functions', input: 'sin(x^2)', mode: 'argv', expectedOutput: 'cos(x^2) * 2x', exitCode: 0 },
  { id: 'T1-F2-07', tier: 1, feature: 'Trigonometric Functions', input: 'cos(2x + 1)', mode: 'argv', expectedOutput: '-2sin(2x + 1)', exitCode: 0 },

  // Feature 3: Logarithmic Functions
  { id: 'T1-F3-01', tier: 1, feature: 'Logarithmic Functions', input: 'ln(x)', mode: 'argv', expectedOutput: '1 / x', exitCode: 0 },
  { id: 'T1-F3-02', tier: 1, feature: 'Logarithmic Functions', input: 'ln(2x)', mode: 'argv', expectedOutput: '2 * 1 / (2x)', exitCode: 0 },
  { id: 'T1-F3-03', tier: 1, feature: 'Logarithmic Functions', input: '3ln(x)', mode: 'argv', expectedOutput: '3 * 1 / x', exitCode: 0 },
  { id: 'T1-F3-04', tier: 1, feature: 'Logarithmic Functions', input: 'ln(x+1)', mode: 'argv', expectedOutput: '1 / (x + 1)', exitCode: 0 },
  { id: 'T1-F3-05', tier: 1, feature: 'Logarithmic Functions', input: 'ln(x^2)', mode: 'argv', expectedOutput: '1 / x^2 * 2x', exitCode: 0 },
  { id: 'T1-F3-06', tier: 1, feature: 'Logarithmic Functions', input: 'ln(sin(x))', mode: 'argv', expectedOutput: '1 / sin(x) * cos(x)', exitCode: 0 },

  // Feature 4: Constants & Linear
  { id: 'T1-F4-01', tier: 1, feature: 'Constants & Linear', input: '5', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T1-F4-02', tier: 1, feature: 'Constants & Linear', input: '0', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T1-F4-03', tier: 1, feature: 'Constants & Linear', input: '100', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T1-F4-04', tier: 1, feature: 'Constants & Linear', input: 'x', mode: 'argv', expectedOutput: '1', exitCode: 0 },
  { id: 'T1-F4-05', tier: 1, feature: 'Constants & Linear', input: '3x + 4', mode: 'argv', expectedOutput: '3', exitCode: 0 },
  { id: 'T1-F4-06', tier: 1, feature: 'Constants & Linear', input: '2*x - 7', mode: 'argv', expectedOutput: '2', exitCode: 0 },

  // Feature 5: Fractions & Rational
  { id: 'T1-F5-01', tier: 1, feature: 'Fractions & Rational', input: '1/x', mode: 'argv', expectedOutput: '-1 / x^2', exitCode: 0 },
  { id: 'T1-F5-02', tier: 1, feature: 'Fractions & Rational', input: '(x+1)/(x-1)', mode: 'argv', expectedOutput: '(x - 1 - (x + 1)) / (x - 1)^2', exitCode: 0 },
  { id: 'T1-F5-03', tier: 1, feature: 'Fractions & Rational', input: '(x^2)/2', mode: 'argv', expectedOutput: '4x / 4', exitCode: 0 },
  { id: 'T1-F5-04', tier: 1, feature: 'Fractions & Rational', input: 'x/(x+1)', mode: 'argv', expectedOutput: '(x + 1 - x) / (x + 1)^2', exitCode: 0 },
  { id: 'T1-F5-05', tier: 1, feature: 'Fractions & Rational', input: '1/(x^2)', mode: 'argv', expectedOutput: '-2x / x^2^2', exitCode: 0 },

  // Feature 6: Implicit Multiplication
  { id: 'T1-F6-01', tier: 1, feature: 'Implicit Multiplication', input: '2x', mode: 'argv', expectedOutput: '2', exitCode: 0 },
  { id: 'T1-F6-02', tier: 1, feature: 'Implicit Multiplication', input: '3sin(x)', mode: 'argv', expectedOutput: '3cos(x)', exitCode: 0 },
  { id: 'T1-F6-03', tier: 1, feature: 'Implicit Multiplication', input: '(x+1)(x-1)', mode: 'argv', expectedOutput: 'x - 1 + x + 1', exitCode: 0 },
  { id: 'T1-F6-04', tier: 1, feature: 'Implicit Multiplication', input: '4ln(x)', mode: 'argv', expectedOutput: '4 * 1 / x', exitCode: 0 },
  { id: 'T1-F6-05', tier: 1, feature: 'Implicit Multiplication', input: '2(x+3)', mode: 'argv', expectedOutput: '2', exitCode: 0 },

  // Feature 7: Constant Folding & Simplification
  { id: 'T1-F7-01', tier: 1, feature: 'Constant Folding & Simplification', input: '2+3', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T1-F7-02', tier: 1, feature: 'Constant Folding & Simplification', input: '0*x', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T1-F7-03', tier: 1, feature: 'Constant Folding & Simplification', input: '1*x', mode: 'argv', expectedOutput: '1', exitCode: 0 },
  { id: 'T1-F7-04', tier: 1, feature: 'Constant Folding & Simplification', input: 'x+0', mode: 'argv', expectedOutput: '1', exitCode: 0 },
  { id: 'T1-F7-05', tier: 1, feature: 'Constant Folding & Simplification', input: '0+x', mode: 'argv', expectedOutput: '1', exitCode: 0 },
  { id: 'T1-F7-06', tier: 1, feature: 'Constant Folding & Simplification', input: 'x - 0', mode: 'argv', expectedOutput: '1', exitCode: 0 },
  { id: 'T1-F7-07', tier: 1, feature: 'Constant Folding & Simplification', input: '0 / (x + 1)', mode: 'argv', expectedOutput: '0', exitCode: 0 },

  // Feature 8: CLI Input Modes
  { id: 'T1-F8-01', tier: 1, feature: 'CLI Input Modes', input: '2x^3 + 7 + sin(3x)', mode: 'argv-single', expectedOutput: '6x^2 + 3cos(3x)', exitCode: 0 },
  { id: 'T1-F8-02', tier: 1, feature: 'CLI Input Modes', input: '3x^2 + 5x - 4', mode: 'argv-multi', expectedOutput: '6x + 5', exitCode: 0 },
  { id: 'T1-F8-03', tier: 1, feature: 'CLI Input Modes', input: '(x + 1) * (x - 1)', mode: 'argv-multi', expectedOutput: 'x - 1 + x + 1', exitCode: 0 },
  { id: 'T1-F8-04', tier: 1, feature: 'CLI Input Modes', input: 'sin(2x)\nexit\n', mode: 'stdin-pipe', expectedOutput: '2cos(2x)', exitCode: 0 },
  { id: 'T1-F8-05', tier: 1, feature: 'CLI Input Modes', input: 'x^2\ncos(x)\nquit\n', mode: 'stdin-pipe', expectedOutput: '2x\n-sin(x)', exitCode: 0 },
  { id: 'T1-F8-06', tier: 1, feature: 'CLI Input Modes', input: '\nx\nexit\n', mode: 'stdin-pipe', expectedOutput: '1', exitCode: 0 }
];

export const TIER2_BOUNDARY_CASES = [
  // Category 1: Empty Input
  { id: 'T2-C1-01', tier: 2, category: 'Empty Input', input: '', mode: 'argv', expectedOutput: '', exitCode: 0 },

  // Category 2: Whitespace Only & Spacing
  { id: 'T2-C2-01', tier: 2, category: 'Whitespace Only', input: '   ', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C2-02', tier: 2, category: 'Whitespace Only', input: '\t\t', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C2-03', tier: 2, category: 'Whitespace Spacing', input: '  x^2  ', mode: 'argv', expectedOutput: '2x', exitCode: 0 },
  { id: 'T2-C2-04', tier: 2, category: 'Whitespace Spacing', input: 'x ^ 2 +   sin ( 3 * x )', mode: 'argv', expectedOutput: '2x + 3cos(3x)', exitCode: 0 },

  // Category 3: Deep Nested Parentheses
  { id: 'T2-C3-01', tier: 2, category: 'Deep Parentheses', input: '((((x))))', mode: 'argv', expectedOutput: '1', exitCode: 0 },
  { id: 'T2-C3-02', tier: 2, category: 'Deep Parentheses', input: '((x + 1) * (x + 2))', mode: 'argv', expectedOutput: 'x + 2 + x + 1', exitCode: 0 },
  { id: 'T2-C3-03', tier: 2, category: 'Deep Parentheses', input: '(((x^2)))', mode: 'argv', expectedOutput: '2x', exitCode: 0 },
  { id: 'T2-C3-04', tier: 2, category: 'Deep Parentheses', input: 'sin(((x)))', mode: 'argv', expectedOutput: 'cos(x)', exitCode: 0 },
  { id: 'T2-C3-05', tier: 2, category: 'Deep Parentheses', input: '((((sin(x)))) + (((cos(x)))))', mode: 'argv', expectedOutput: 'cos(x) - sin(x)', exitCode: 0 },

  // Category 4: Large Constants & Numeric Extremes
  { id: 'T2-C4-01', tier: 2, category: 'Large Constants', input: '1000000x^2', mode: 'argv', expectedOutput: '2000000x', exitCode: 0 },
  { id: 'T2-C4-02', tier: 2, category: 'Large Constants', input: '99999999x^3', mode: 'argv', expectedOutput: '299999997x^2', exitCode: 0 },
  { id: 'T2-C4-03', tier: 2, category: 'Large Constants', input: '1e6 * x', mode: 'argv', expectedOutput: '1000000', exitCode: 0 },
  { id: 'T2-C4-04', tier: 2, category: 'Large Constants', input: '5000000000', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T2-C4-05', tier: 2, category: 'Large Constants', input: '100000x^4 + 50000x^2', mode: 'argv', expectedOutput: '400000x^3 + 100000x', exitCode: 0 },

  // Category 5: Zero Constants & Neutral Elements
  { id: 'T2-C5-01', tier: 2, category: 'Zero Constants', input: '0', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T2-C5-02', tier: 2, category: 'Zero Constants', input: '0x', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T2-C5-03', tier: 2, category: 'Zero Constants', input: 'x + 0', mode: 'argv', expectedOutput: '1', exitCode: 0 },
  { id: 'T2-C5-04', tier: 2, category: 'Zero Constants', input: '0 * x^2', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T2-C5-05', tier: 2, category: 'Zero Constants', input: 'x * 0', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T2-C5-06', tier: 2, category: 'Zero Constants', input: '0 / (x + 1)', mode: 'argv', expectedOutput: '0', exitCode: 0 },
  { id: 'T2-C5-07', tier: 2, category: 'Zero Constants', input: 'ln(-1)', mode: 'argv', expectedOutput: '0', exitCode: 0 },

  // Category 6: Negatives & Unary Minus
  { id: 'T2-C6-01', tier: 2, category: 'Negatives & Unary', input: '-x', mode: 'argv', expectedOutput: '-1', exitCode: 0 },
  { id: 'T2-C6-02', tier: 2, category: 'Negatives & Unary', input: '-sin(x)', mode: 'argv', expectedOutput: '-cos(x)', exitCode: 0 },
  { id: 'T2-C6-03', tier: 2, category: 'Negatives & Unary', input: '-cos(x)', mode: 'argv', expectedOutput: 'sin(x)', exitCode: 0 },
  { id: 'T2-C6-04', tier: 2, category: 'Negatives & Unary', input: 'x - -5', mode: 'argv', expectedOutput: '1', exitCode: 0 },
  { id: 'T2-C6-05', tier: 2, category: 'Negatives & Unary', input: '(-3)*x', mode: 'argv', expectedOutput: '-3', exitCode: 0 },
  { id: 'T2-C6-06', tier: 2, category: 'Negatives & Unary', input: '-2x^3', mode: 'argv', expectedOutput: '-6x^2', exitCode: 0 },
  { id: 'T2-C6-07', tier: 2, category: 'Negatives & Unary', input: '-(x^2)', mode: 'argv', expectedOutput: '-2x', exitCode: 0 },
  { id: 'T2-C6-08', tier: 2, category: 'Negatives & Unary', input: '-ln(x)', mode: 'argv', expectedOutput: '-1 / x', exitCode: 0 },
  { id: 'T2-C6-09', tier: 2, category: 'Negatives & Unary', input: '-x^2', mode: 'argv', expectedOutput: '-2x', exitCode: 0 },

  // Category 7: Invalid Syntax & Error Robustness
  { id: 'T2-C7-01', tier: 2, category: 'Invalid Syntax', input: 'sin(', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-02', tier: 2, category: 'Invalid Syntax', input: '((x + 1)', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-03', tier: 2, category: 'Invalid Syntax', input: ')x(', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-04', tier: 2, category: 'Invalid Syntax', input: '@foo', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-05', tier: 2, category: 'Invalid Syntax', input: '$x', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-06', tier: 2, category: 'Invalid Syntax', input: '3t + 5', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-07', tier: 2, category: 'Invalid Syntax', input: 'tan(x)', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-08', tier: 2, category: 'Invalid Syntax', input: 'exp(x)', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-09', tier: 2, category: 'Invalid Syntax', input: 'x + ', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-10', tier: 2, category: 'Invalid Syntax', input: '* x', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-11', tier: 2, category: 'Invalid Syntax', input: 'x ++ 2', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 },
  { id: 'T2-C7-12', tier: 2, category: 'Invalid Syntax', input: '()', mode: 'argv', expectedOutput: 'Error: 수식을 해석하거나 미분할 수 없습니다.', exitCode: 0 }
];

export const TIER3_CROSS_FEATURE = [
  { id: 'T3-01', tier: 3, pair: 'Poly + Trig', input: '2x^3 + 7 + sin(3x)', mode: 'argv', expectedOutput: '6x^2 + 3cos(3x)', exitCode: 0 },
  { id: 'T3-02', tier: 3, pair: 'Poly + Trig', input: 'x^2 * sin(x)', mode: 'argv', expectedOutput: '2x * sin(x) + x^2 * cos(x)', exitCode: 0 },
  { id: 'T3-03', tier: 3, pair: 'Poly + Trig', input: 'cos(x) * x^3', mode: 'argv', expectedOutput: '-sin(x) * x^3 + cos(x) * 3x^2', exitCode: 0 },
  { id: 'T3-04', tier: 3, pair: 'Poly + Trig', input: 'sin(x) + cos(x) + x^4', mode: 'argv', expectedOutput: 'cos(x) - sin(x) + 4x^3', exitCode: 0 },
  { id: 'T3-05', tier: 3, pair: 'Poly + Trig', input: 'x * sin(x) + x', mode: 'argv', expectedOutput: 'sin(x) + x * cos(x) + 1', exitCode: 0 },
  { id: 'T3-06', tier: 3, pair: 'Trig + Log', input: 'sin(ln(x))', mode: 'argv', expectedOutput: 'cos(ln(x)) * 1 / x', exitCode: 0 },
  { id: 'T3-07', tier: 3, pair: 'Trig + Log', input: 'ln(cos(x))', mode: 'argv', expectedOutput: '1 / cos(x) * -sin(x)', exitCode: 0 },
  { id: 'T3-08', tier: 3, pair: 'Trig + Log', input: 'cos(ln(x))', mode: 'argv', expectedOutput: '-sin(ln(x)) * 1 / x', exitCode: 0 },
  { id: 'T3-09', tier: 3, pair: 'Trig + Log', input: 'ln(sin(x)) + cos(x)', mode: 'argv', expectedOutput: '1 / sin(x) * cos(x) - sin(x)', exitCode: 0 },
  { id: 'T3-10', tier: 3, pair: 'Trig + Log', input: 'sin(x) * ln(x)', mode: 'argv', expectedOutput: 'cos(x) * ln(x) + sin(x) * 1 / x', exitCode: 0 },
  { id: 'T3-11', tier: 3, pair: 'Poly + Rat + Trig', input: '(sin(x) + x^2) / (x + 1)', mode: 'argv', expectedOutput: '((cos(x) + 2x) * (x + 1) - (sin(x) + x^2)) / (x + 1)^2', exitCode: 0 },
  { id: 'T3-12', tier: 3, pair: 'Poly + Rat + Trig', input: '(x^3 - 1) / sin(x)', mode: 'argv', expectedOutput: '(3x^2 * sin(x) - (x^3 - 1) * cos(x)) / sin(x)^2', exitCode: 0 },
  { id: 'T3-13', tier: 3, pair: 'Poly + Rat + Trig', input: 'sin(x) / (x^2 + 1)', mode: 'argv', expectedOutput: '(cos(x) * (x^2 + 1) - sin(x) * 2x) / (x^2 + 1)^2', exitCode: 0 },
  { id: 'T3-14', tier: 3, pair: 'Poly + Rat + Trig', input: '(cos(x) + 2x) / (x^2)', mode: 'argv', expectedOutput: '((-sin(x) + 2) * x^2 - (cos(x) + 2x) * 2x) / x^2^2', exitCode: 0 },
  { id: 'T3-15', tier: 3, pair: 'Poly + Rat + Trig', input: '(x + sin(x)) / (x - cos(x))', mode: 'argv', expectedOutput: '((1 + cos(x)) * (x - cos(x)) - (x + sin(x)) * (1 - -sin(x))) / (x - cos(x))^2', exitCode: 0 },
  { id: 'T3-16', tier: 3, pair: 'Chain Rule Comb', input: 'ln(sin(2x))', mode: 'argv', expectedOutput: '1 / sin(2x) * 2cos(2x)', exitCode: 0 },
  { id: 'T3-17', tier: 3, pair: 'Chain Rule Comb', input: 'cos(x^3)', mode: 'argv', expectedOutput: '-sin(x^3) * 3x^2', exitCode: 0 },
  { id: 'T3-18', tier: 3, pair: 'Chain Rule Comb', input: 'sin(cos(x))', mode: 'argv', expectedOutput: 'cos(cos(x)) * -sin(x)', exitCode: 0 },
  { id: 'T3-19', tier: 3, pair: 'Chain Rule Comb', input: 'ln(x^2 + 3x + 1)', mode: 'argv', expectedOutput: '1 / (x^2 + 3x + 1) * (2x + 3)', exitCode: 0 },
  { id: 'T3-20', tier: 3, pair: 'Chain Rule Comb', input: 'cos(sin(2x))', mode: 'argv', expectedOutput: '-sin(sin(2x)) * 2cos(2x)', exitCode: 0 },
  { id: 'T3-21', tier: 3, pair: 'Chain Rule Comb', input: 'sin(2x + 3)^2', mode: 'argv', expectedOutput: '2sin(2x + 3) * 2cos(2x + 3)', exitCode: 0 },
  { id: 'T3-22', tier: 3, pair: 'Exponential', input: '2^x', mode: 'argv', expectedOutput: '2^x * ln(2)', exitCode: 0 },
  { id: 'T3-23', tier: 3, pair: 'Exponential', input: '2x*3^x', mode: 'argv', expectedOutput: '2 * 3^x + 2x * 3^x * ln(3)', exitCode: 0 }
];

export const TIER4_APPLICATION_SCENARIOS = [
  { id: 'T4-S01', tier: 4, scenario: 'FluCxor Flagship Demo', domain: 'Web UI Interactive Execution', input: '2x^3 + 7 + sin(3x)', mode: 'argv', expectedOutput: '6x^2 + 3cos(3x)', exitCode: 0 },
  { id: 'T4-S02', tier: 4, scenario: 'Classical Kinematics', domain: 'Physics Kinematics', input: '4.9x^2 + 20x + 5', mode: 'argv', expectedOutput: '9.8x + 20', exitCode: 0 },
  { id: 'T4-S03', tier: 4, scenario: 'Projectile Motion', domain: 'Free-flight Ballistics', input: '-4.9x^2 + 100x', mode: 'argv', expectedOutput: '-9.8x + 100', exitCode: 0 },
  { id: 'T4-S04', tier: 4, scenario: 'Harmonic Oscillator', domain: 'Wave Mechanics', input: '5cos(3x)', mode: 'argv', expectedOutput: '-15sin(3x)', exitCode: 0 },
  { id: 'T4-S05', tier: 4, scenario: 'Acoustic Standing Wave', domain: 'Acoustic Pressure Strain', input: '2sin(4x)', mode: 'argv', expectedOutput: '8cos(4x)', exitCode: 0 },
  { id: 'T4-S06', tier: 4, scenario: 'AC Voltage Waveform', domain: 'Electrical Engineering', input: '10cos(2x + 1)', mode: 'argv', expectedOutput: '-20sin(2x + 1)', exitCode: 0 },
  { id: 'T4-S07', tier: 4, scenario: 'Enzyme Kinetics', domain: 'Biochemical Kinetics', input: 'x / (x + 10)', mode: 'argv', expectedOutput: '(x + 10 - x) / (x + 10)^2', exitCode: 0 },
  { id: 'T4-S08', tier: 4, scenario: 'Weber-Fechner Law', domain: 'Psychophysics / Sensory Scale', input: 'ln(2x + 5)', mode: 'argv', expectedOutput: '2 * 1 / (2x + 5)', exitCode: 0 },
  { id: 'T4-S09', tier: 4, scenario: 'Calculus Exam Benchmark', domain: 'Rational Quotient Rule', input: '(x^2 + 1) / (x^2 - 1)', mode: 'argv', expectedOutput: '(2x * (x^2 - 1) - (x^2 + 1) * 2x) / (x^2 - 1)^2', exitCode: 0 },
  { id: 'T4-S10', tier: 4, scenario: 'Carrier Wave Envelope', domain: 'Signal Processing', input: 'x^2 * cos(2x)', mode: 'argv', expectedOutput: '2x * cos(2x) + x^2 * -2sin(2x)', exitCode: 0 }
];

export const ALL_MATH_TEST_CASES = [
  ...TIER1_FEATURE_COVERAGE,
  ...TIER2_BOUNDARY_CASES,
  ...TIER3_CROSS_FEATURE,
  ...TIER4_APPLICATION_SCENARIOS
];
