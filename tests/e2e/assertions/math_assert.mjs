/**
 * Mathematical assertion helper for FluCxor E2E tests.
 * Validates output against expected derivative formulas or error strings.
 */

export function cleanString(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/\r/g, '').trim();
}

export function normalizeExpr(expr) {
  if (!expr) return '';
  return expr
    .replace(/\r/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*([+*\/])\s*/g, ' $1 ')
    // Normalize binary minus with spaces, keeping unary minus intact
    .replace(/(\w|\))\s*-\s*(\w|\()/g, '$1 - $2')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Asserts whether actual output matches expected mathematical expression.
 * @param {string} actual
 * @param {string} expected
 * @param {{ strict?: boolean }} [options]
 * @returns {{ pass: boolean, reason?: string, actual: string, expected: string }}
 */
export function assertMathResult(actual, expected, options = { strict: true }) {
  const cleanActual = cleanString(actual);
  const cleanExpected = cleanString(expected);

  // Case 1: Empty output expectation (e.g., empty input "")
  if (cleanExpected === '') {
    if (cleanActual === '') {
      return { pass: true, actual: cleanActual, expected: cleanExpected };
    }
    return {
      pass: false,
      reason: `Expected empty output, but received: "${cleanActual}"`,
      actual: cleanActual,
      expected: cleanExpected
    };
  }

  // Case 2: Error expectation (syntax error or invalid token)
  if (cleanExpected.startsWith('Error:')) {
    const hasError = cleanActual.includes('Error:') || 
                     cleanActual.includes('수식을 해석하거나 미분할 수 없습니다');
    if (hasError) {
      return { pass: true, actual: cleanActual, expected: cleanExpected };
    }
    return {
      pass: false,
      reason: `Expected error containing "Error:", but received: "${cleanActual}"`,
      actual: cleanActual,
      expected: cleanExpected
    };
  }

  // Case 3: Canonical exact string match
  if (cleanActual === cleanExpected) {
    return { pass: true, actual: cleanActual, expected: cleanExpected };
  }

  // Case 4: Non-strict normalized match fallback
  if (!options.strict) {
    const normActual = normalizeExpr(cleanActual);
    const normExpected = normalizeExpr(cleanExpected);
    if (normActual === normExpected) {
      return { pass: true, actual: cleanActual, expected: cleanExpected };
    }
  }

  return {
    pass: false,
    reason: `Mathematical mismatch: expected "${cleanExpected}", got "${cleanActual}"`,
    actual: cleanActual,
    expected: cleanExpected
  };
}
