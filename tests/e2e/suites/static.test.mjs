import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PATHS, C_SOURCE_FILES, TIMEOUTS } from '../config.mjs';
import { getAllFiles, scanForForbiddenPatterns, checkContainsSubstrings } from '../assertions/static_assert.mjs';
import { FORBIDDEN_DUMMY_PATTERNS, DESIGN_RULES, PACKAGE_RULES } from '../fixtures/static_rules.mjs';

/**
 * Runs all static compliance audits and returns structured results.
 */
export async function runStaticSuite({ bail = false } = {}) {
  const startTime = Date.now();
  const results = [];
  const failures = [];

  function recordResult(id, name, group, pass, reason, details = {}) {
    const entry = {
      id,
      name,
      group,
      target: 'Static & Design',
      pass,
      reason: pass ? undefined : reason,
      ...details
    };
    results.push(entry);
    if (!pass) {
      failures.push(entry);
    }
    return pass;
  }

  // 1. SC-01: R3 Zero-tolerance dummy string scan
  try {
    const files = getAllFiles(PATHS.webSrcDir, ['.ts', '.tsx', '.css', '.json', '.html']);
    const violations = scanForForbiddenPatterns(files, FORBIDDEN_DUMMY_PATTERNS);
    const pass = violations.length === 0;
    const reason = pass ? undefined :
      `Found ${violations.length} forbidden legacy dummy strings:\n` +
      violations.map(v => `  ${path.relative(PATHS.projectRoot, v.file)}:${v.line} [${v.name}] -> "${v.snippet}"`).join('\n');
    recordResult('SC-01', 'R3 Zero-tolerance scan for legacy dummy strings in web/src/', 'Copy & Legacy Check', pass, reason);
  } catch (err) {
    recordResult('SC-01', 'R3 Zero-tolerance scan for legacy dummy strings in web/src/', 'Copy & Legacy Check', false, err.message);
  }

  // 2. SC-02: R3 copy.ts 8 C source files reference
  try {
    const copyContent = fs.readFileSync(PATHS.copyTs, 'utf-8');
    const hasAddC = /\badd\.c\b/i.test(copyContent);
    const { allPresent, missing } = checkContainsSubstrings(copyContent, C_SOURCE_FILES);
    const pass = !hasAddC && allPresent;
    let reason = '';
    if (hasAddC) reason += 'copy.ts contains forbidden reference to add.c. ';
    if (!allPresent) reason += `copy.ts missing required C source files: ${missing.join(', ')}`;
    recordResult('SC-02', 'R3 copy.ts references all 8 C source files and no dummy files', 'Copy & Legacy Check', pass, reason);
  } catch (err) {
    recordResult('SC-02', 'R3 copy.ts references all 8 C source files and no dummy files', 'Copy & Legacy Check', false, err.message);
  }

  // 3. SC-03: R3 GitHubSection.tsx source tree reflects all 8 C files
  try {
    const ghContent = fs.readFileSync(PATHS.githubSection, 'utf-8');
    const hasAddC = /\badd\.c\b/i.test(ghContent);
    const hasDummyText = /모듈\s*분리\s*컴파일\s*테스트/.test(ghContent);
    const { allPresent, missing } = checkContainsSubstrings(ghContent, C_SOURCE_FILES);
    const pass = !hasAddC && !hasDummyText && allPresent;
    let reason = '';
    if (hasAddC) reason += 'GitHubSection.tsx contains add.c. ';
    if (hasDummyText) reason += 'GitHubSection.tsx contains dummy module text. ';
    if (!allPresent) reason += `GitHubSection.tsx missing files: ${missing.join(', ')}`;
    recordResult('SC-03', 'R3 GitHubSection.tsx source tree reflects 8 C files without add.c', 'Copy & Legacy Check', pass, reason);
  } catch (err) {
    recordResult('SC-03', 'R3 GitHubSection.tsx source tree reflects 8 C files without add.c', 'Copy & Legacy Check', false, err.message);
  }

  // 4. SC-04: R3 DemoSection.tsx banner check
  try {
    const demoContent = fs.readFileSync(PATHS.demoSection, 'utf-8');
    const hasAddC = /\badd\.c\b/i.test(demoContent);
    recordResult('SC-04', 'R3 DemoSection.tsx banner does not contain add.c', 'Copy & Legacy Check', !hasAddC, 'DemoSection.tsx console banner contains add.c');
  } catch (err) {
    recordResult('SC-04', 'R3 DemoSection.tsx banner does not contain add.c', 'Copy & Legacy Check', false, err.message);
  }

  // 5. SC-05: R4 Card container shadow-product ban
  try {
    const demoContent = fs.readFileSync(PATHS.demoSection, 'utf-8');
    const heroContent = fs.readFileSync(PATHS.heroSection, 'utf-8');
    const demoHasShadow = DESIGN_RULES.cardShadows.forbiddenPattern.test(demoContent);
    const heroHasShadow = DESIGN_RULES.cardShadows.forbiddenPattern.test(heroContent);
    const pass = !demoHasShadow && !heroHasShadow;
    let reason = '';
    if (demoHasShadow) reason += 'DemoSection.tsx terminal card uses shadow-product. ';
    if (heroHasShadow) reason += 'HeroSection.tsx preview card uses shadow-product. ';
    recordResult('SC-05', 'R4 Absence of shadow-product class on UI cards', 'DESIGN.md Token Compliance', pass, reason);
  } catch (err) {
    recordResult('SC-05', 'R4 Absence of shadow-product class on UI cards', 'DESIGN.md Token Compliance', false, err.message);
  }

  // 6. SC-06: R4 Action Blue #0066cc and button styles
  try {
    const cssContent = fs.readFileSync(PATHS.globalsCss, 'utf-8');
    const btnContent = fs.readFileSync(PATHS.button, 'utf-8');
    const hasPrimary = DESIGN_RULES.actionBlueTokens.primary.test(cssContent);
    const hasFocus = DESIGN_RULES.actionBlueTokens.focus.test(cssContent);
    const hasOnDark = DESIGN_RULES.actionBlueTokens.onDark.test(cssContent);
    const hasBtnBg = DESIGN_RULES.actionBlueTokens.buttonBg.test(btnContent);
    const hasBtnPill = DESIGN_RULES.actionBlueTokens.buttonPill.test(btnContent);
    const hasBtnText = DESIGN_RULES.actionBlueTokens.buttonText.test(btnContent);

    const files = getAllFiles(PATHS.webSrcDir, ['.ts', '.tsx', '.css']);
    const rogueViolations = scanForForbiddenPatterns(files, [
      { pattern: DESIGN_RULES.actionBlueTokens.rogueBluePattern, name: 'non-Apple Tailwind blue' }
    ]);

    const pass = hasPrimary && hasFocus && hasOnDark && hasBtnBg && hasBtnPill && hasBtnText && (rogueViolations.length === 0);
    let reason = '';
    if (!hasPrimary) reason += 'globals.css missing --color-primary: #0066cc. ';
    if (!hasBtnBg) reason += 'button.tsx missing bg-[#0066cc]. ';
    if (!hasBtnPill) reason += 'button.tsx missing rounded-full. ';
    if (rogueViolations.length > 0) reason += `Found ${rogueViolations.length} rogue Tailwind blue classes. `;
    recordResult('SC-06', 'R4 Action Blue #0066cc and pill button styling', 'DESIGN.md Token Compliance', pass, reason);
  } catch (err) {
    recordResult('SC-06', 'R4 Action Blue #0066cc and pill button styling', 'DESIGN.md Token Compliance', false, err.message);
  }

  // 7. SC-07: R4 Typography rules (17px body, ss03, no weight 500)
  try {
    const cssContent = fs.readFileSync(PATHS.globalsCss, 'utf-8');
    const hasSs03 = DESIGN_RULES.typography.ss03.test(cssContent);
    const hasFontSize = DESIGN_RULES.typography.bodyFontSize.test(cssContent);
    const hasLineHeight = DESIGN_RULES.typography.bodyLineHeight.test(cssContent);

    const files = getAllFiles(PATHS.webSrcDir, ['.ts', '.tsx', '.css']);
    const weight500Violations = scanForForbiddenPatterns(files, [
      { pattern: DESIGN_RULES.typography.forbiddenMediumWeight, name: 'font-weight 500 (font-medium)' }
    ]);

    const pass = hasSs03 && hasFontSize && hasLineHeight && (weight500Violations.length === 0);
    let reason = '';
    if (!hasSs03) reason += 'globals.css missing font-feature-settings: "ss03". ';
    if (!hasFontSize) reason += 'globals.css missing body font-size: 17px. ';
    if (weight500Violations.length > 0) reason += `Found ${weight500Violations.length} forbidden weight-500 occurrences. `;
    recordResult('SC-07', 'R4 Typography rules (SF Pro / Inter ss03, 17px body, NO 500 weight)', 'DESIGN.md Token Compliance', pass, reason);
  } catch (err) {
    recordResult('SC-07', 'R4 Typography rules (SF Pro / Inter ss03, 17px body, NO 500 weight)', 'DESIGN.md Token Compliance', false, err.message);
  }

  // 8. SC-08: R4 Zero decorative CSS gradients
  try {
    const files = getAllFiles(PATHS.webSrcDir, ['.ts', '.tsx', '.css']);
    const gradientViolations = scanForForbiddenPatterns(files, [
      { pattern: DESIGN_RULES.gradients.forbiddenPattern, name: 'decorative CSS gradient' }
    ]);
    const pass = gradientViolations.length === 0;
    const reason = pass ? undefined : `Found ${gradientViolations.length} forbidden decorative gradients`;
    recordResult('SC-08', 'R4 Zero decorative CSS gradients in stylesheets or templates', 'DESIGN.md Token Compliance', pass, reason);
  } catch (err) {
    recordResult('SC-08', 'R4 Zero decorative CSS gradients in stylesheets or templates', 'DESIGN.md Token Compliance', false, err.message);
  }

  // 9. SC-09: R4 Footer padding (py-[64px]) and columns/legal copy rendering
  try {
    const footerContent = fs.readFileSync(PATHS.footer, 'utf-8');
    const hasPadding64 = DESIGN_RULES.footer.padding64.test(footerContent);
    const hasPadding32 = DESIGN_RULES.footer.padding32Forbidden.test(footerContent);
    const hasColumns = DESIGN_RULES.footer.columnsReference.test(footerContent);
    const hasLegal = DESIGN_RULES.footer.legalReference.test(footerContent);

    const pass = hasPadding64 && !hasPadding32 && hasColumns && hasLegal;
    let reason = '';
    if (!hasPadding64 || hasPadding32) reason += 'Footer.tsx must use py-[64px] (not py-[32px]). ';
    if (!hasColumns) reason += 'Footer.tsx does not reference or render copy columns. ';
    if (!hasLegal) reason += 'Footer.tsx does not reference or render legal copy. ';
    recordResult('SC-09', 'R4 Footer.tsx padding is py-[64px] and renders columns & legal copy', 'DESIGN.md Token Compliance', pass, reason);
  } catch (err) {
    recordResult('SC-09', 'R4 Footer.tsx padding is py-[64px] and renders columns & legal copy', 'DESIGN.md Token Compliance', false, err.message);
  }

  // 10. SC-10: Build scripts in web/package.json
  try {
    const pkg = JSON.parse(fs.readFileSync(PATHS.packageJson, 'utf-8'));
    const hasTypecheck = (pkg.scripts?.typecheck === PACKAGE_RULES.requiredScripts.typecheck);
    const hasBuild = Boolean(pkg.scripts?.build);
    const pass = hasTypecheck && hasBuild;
    let reason = '';
    if (!hasTypecheck) reason += `package.json missing "typecheck": "${PACKAGE_RULES.requiredScripts.typecheck}". `;
    if (!hasBuild) reason += 'package.json missing "build" script. ';
    recordResult('SC-10', 'Build: web/package.json includes typecheck and build scripts', 'Build & Typecheck', pass, reason);
  } catch (err) {
    recordResult('SC-10', 'Build: web/package.json includes typecheck and build scripts', 'Build & Typecheck', false, err.message);
  }

  // 11. SC-11: Programmatic build verification
  try {
    execSync('npm run build', {
      cwd: PATHS.webDir,
      encoding: 'utf-8',
      stdio: 'pipe',
      timeout: TIMEOUTS.build
    });
    const distIndex = path.resolve(PATHS.webDir, 'dist', 'index.html');
    const pass = fs.existsSync(distIndex);
    recordResult('SC-11', 'Build & Typecheck: npm run build produces production bundle (exit code 0)', 'Build & Typecheck', pass, 'dist/index.html was not generated');
  } catch (err) {
    recordResult('SC-11', 'Build & Typecheck: npm run build produces production bundle (exit code 0)', 'Build & Typecheck', false, err.message);
  }

  // Group breakdown
  const groupNames = ['Copy & Legacy Check', 'DESIGN.md Token Compliance', 'Build & Typecheck'];
  const groups = groupNames.map(g => {
    const grpResults = results.filter(r => r.group === g);
    return {
      name: g,
      total: grpResults.length,
      passed: grpResults.filter(r => r.pass).length,
      failed: grpResults.filter(r => !r.pass).length
    };
  });

  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;

  return {
    name: 'Static & Design Compliance',
    total: results.length,
    passed,
    failed,
    durationMs: Date.now() - startTime,
    groups,
    results,
    failures
  };
}

// Node test runner integration
const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
const isNodeTest = process.execArgv.includes('--test') || isDirectRun;

if (isNodeTest) {
  test('R3: Zero-tolerance scan for legacy dummy strings in web/src/', () => {
    const files = getAllFiles(PATHS.webSrcDir, ['.ts', '.tsx', '.css', '.json', '.html']);
    const violations = scanForForbiddenPatterns(files, FORBIDDEN_DUMMY_PATTERNS);
    assert.equal(
      violations.length,
      0,
      `Found ${violations.length} forbidden legacy dummy strings:\n` +
      violations.map(v => `  ${path.relative(PATHS.projectRoot, v.file)}:${v.line} [${v.name}] -> "${v.snippet}"`).join('\n')
    );
  });

  test('R3: copy.ts correctly references all 8 C source files and no dummy files', () => {
    const copyContent = fs.readFileSync(PATHS.copyTs, 'utf-8');
    assert.doesNotMatch(copyContent, /\badd\.c\b/i, 'copy.ts must not mention add.c');
    const { allPresent, missing } = checkContainsSubstrings(copyContent, C_SOURCE_FILES);
    assert.equal(allPresent, true, `copy.ts missing C source files: ${missing.join(', ')}`);
  });

  test('R3: GitHubSection.tsx source tree reflects all 8 C source files without add.c', () => {
    const ghContent = fs.readFileSync(PATHS.githubSection, 'utf-8');
    assert.doesNotMatch(ghContent, /\badd\.c\b/i, 'GitHubSection must not contain add.c');
    assert.doesNotMatch(ghContent, /모듈\s*분리\s*컴파일\s*테스트/);
    const { allPresent, missing } = checkContainsSubstrings(ghContent, C_SOURCE_FILES);
    assert.equal(allPresent, true, `GitHubSection.tsx missing: ${missing.join(', ')}`);
  });

  test('R3: DemoSection.tsx banner does not contain add.c', () => {
    const demoContent = fs.readFileSync(PATHS.demoSection, 'utf-8');
    assert.doesNotMatch(demoContent, /\badd\.c\b/i, 'DemoSection banner must not mention add.c');
  });

  test('R4: Absence of shadow-product class on UI cards in DemoSection and HeroSection', () => {
    const demoContent = fs.readFileSync(PATHS.demoSection, 'utf-8');
    const heroContent = fs.readFileSync(PATHS.heroSection, 'utf-8');
    assert.doesNotMatch(demoContent, DESIGN_RULES.cardShadows.forbiddenPattern, 'DemoSection card must not use shadow-product');
    assert.doesNotMatch(heroContent, DESIGN_RULES.cardShadows.forbiddenPattern, 'HeroSection card must not use shadow-product');
  });

  test('R4: Action Blue #0066cc is used for primary pill buttons and links', () => {
    const cssContent = fs.readFileSync(PATHS.globalsCss, 'utf-8');
    const btnContent = fs.readFileSync(PATHS.button, 'utf-8');

    assert.match(cssContent, DESIGN_RULES.actionBlueTokens.primary, 'Primary color must be #0066cc');
    assert.match(cssContent, DESIGN_RULES.actionBlueTokens.focus, 'Focus color must be #0071e3');
    assert.match(cssContent, DESIGN_RULES.actionBlueTokens.onDark, 'Primary on dark must be #2997ff');

    assert.match(btnContent, DESIGN_RULES.actionBlueTokens.buttonBg, 'Button must use bg-[#0066cc]');
    assert.match(btnContent, DESIGN_RULES.actionBlueTokens.buttonPill, 'Button must use rounded-full');
    assert.match(btnContent, DESIGN_RULES.actionBlueTokens.buttonText, 'Button outline/link must use text-[#0066cc]');

    const files = getAllFiles(PATHS.webSrcDir, ['.ts', '.tsx', '.css']);
    const violations = scanForForbiddenPatterns(files, [
      { pattern: DESIGN_RULES.actionBlueTokens.rogueBluePattern, name: 'non-Apple Tailwind blue' }
    ]);
    assert.equal(violations.length, 0, `Found ${violations.length} rogue blue classes`);
  });

  test('R4: Typography rules (SF Pro / Inter ss03, 17px body, NO 500 font-weight)', () => {
    const cssContent = fs.readFileSync(PATHS.globalsCss, 'utf-8');
    assert.match(cssContent, DESIGN_RULES.typography.ss03, 'html must set font-feature-settings: "ss03"');
    assert.match(cssContent, DESIGN_RULES.typography.bodyFontSize, 'body must have font-size: 17px');
    assert.match(cssContent, DESIGN_RULES.typography.bodyLineHeight, 'body must have line-height: 1.47');

    const files = getAllFiles(PATHS.webSrcDir, ['.ts', '.tsx', '.css']);
    const violations = scanForForbiddenPatterns(files, [
      { pattern: DESIGN_RULES.typography.forbiddenMediumWeight, name: 'font-weight 500' }
    ]);
    assert.equal(violations.length, 0, `Found ${violations.length} font-weight 500 violations`);
  });

  test('R4: Zero decorative CSS gradients in Tailwind classes or stylesheets', () => {
    const files = getAllFiles(PATHS.webSrcDir, ['.ts', '.tsx', '.css']);
    const violations = scanForForbiddenPatterns(files, [
      { pattern: DESIGN_RULES.gradients.forbiddenPattern, name: 'decorative CSS gradient' }
    ]);
    assert.equal(violations.length, 0, `Found ${violations.length} decorative gradients`);
  });

  test('R4: Footer.tsx padding is py-[64px] and renders columns & legal copy', () => {
    const footerContent = fs.readFileSync(PATHS.footer, 'utf-8');
    assert.match(footerContent, DESIGN_RULES.footer.padding64, 'Footer vertical padding must be py-[64px]');
    assert.doesNotMatch(footerContent, DESIGN_RULES.footer.padding32Forbidden, 'Footer must not use py-[32px]');
    assert.match(footerContent, DESIGN_RULES.footer.columnsReference, 'Footer must render columns');
    assert.match(footerContent, DESIGN_RULES.footer.legalReference, 'Footer must render legal copy');
  });

  test('Build: web/package.json includes typecheck and build scripts', () => {
    const pkg = JSON.parse(fs.readFileSync(PATHS.packageJson, 'utf-8'));
    assert.equal(pkg.scripts?.typecheck, PACKAGE_RULES.requiredScripts.typecheck, 'package.json must contain typecheck: "tsc --noEmit"');
    assert.ok(pkg.scripts?.build, 'package.json must contain "build" script');
  });

  test('Build & Typecheck: npm run build produces production bundle (exit code 0)', { timeout: TIMEOUTS.build }, () => {
    assert.doesNotThrow(() => {
      execSync('npm run build', {
        cwd: PATHS.webDir,
        encoding: 'utf-8',
        stdio: 'pipe'
      });
    }, 'npm run build must exit with code 0');
    assert.ok(fs.existsSync(path.resolve(PATHS.webDir, 'dist', 'index.html')), 'dist/index.html must exist');
  });
}
