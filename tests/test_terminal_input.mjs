import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

console.log('================================================================');
console.log(' FLUCTOR TERMINAL INPUT & HISTORY EMPIRICAL STRESS TEST HARNESS ');
console.log('================================================================\n');

// 1. Read Terminal.tsx directly from source to extract the exact production implementation
const terminalSrcPath = path.resolve('web/src/components/terminal/Terminal.tsx');
if (!fs.existsSync(terminalSrcPath)) {
  console.error('ERROR: Terminal.tsx not found at', terminalSrcPath);
  process.exit(1);
}

const terminalSrc = fs.readFileSync(terminalSrcPath, 'utf8');

// Extract part 1 (inputBuffer, history, historyIndex, currentDraft, replaceInput)
const startPart1 = terminalSrc.indexOf('let inputBuffer = \'\';');
const endPart1 = terminalSrc.indexOf('const frameId');
if (startPart1 === -1 || endPart1 === -1) {
  console.error('ERROR: Could not locate inputBuffer / replaceInput block in Terminal.tsx');
  process.exit(1);
}
const part1 = terminalSrc.slice(startPart1, endPart1);

// Extract part 2 (term.onData callback body)
const startPart2 = terminalSrc.indexOf('term.onData(');
const endPart2 = terminalSrc.indexOf('onReadyRef.current(');
if (startPart2 === -1 || endPart2 === -1) {
  console.error('ERROR: Could not locate term.onData block in Terminal.tsx');
  process.exit(1);
}
const part2 = terminalSrc.slice(startPart2, endPart2);

// Strip TypeScript annotations for raw Node execution
const cleanCode = (part1 + '\n' + part2)
  .replace(/:\s*string/g, '')
  .replace(/:\s*ResizeObserver\s*\|\s*null/g, '')
  .replace(/:\s*Terminal\s*\|\s*null/g, '');

// Load real @xterm/xterm to ensure real compatibility
const xtermPath = path.resolve('web/node_modules/@xterm/xterm/lib/xterm.js');
let RealTerminal = null;
try {
  const xtermMod = await import(pathToFileURL(xtermPath).href);
  RealTerminal = xtermMod.Terminal || xtermMod.default?.Terminal;
} catch (e) {
  console.warn('Warning: Could not import real xterm:', e.message);
}

// Factory to create a test instance with mock or real terminal
function createHarness(options = {}) {
  const writtenChunks = [];
  const commandsEmitted = [];
  const initialHistory = options.initialHistory ? [...options.initialHistory] : [];
  
  let realTermInstance = null;
  if (options.useRealTerminal && RealTerminal) {
    realTermInstance = new RealTerminal();
  }

  const termMock = {
    write: (text) => {
      writtenChunks.push(text);
      if (realTermInstance) {
        realTermInstance.write(text);
      }
    },
    onData: (fn) => {
      termMock._handler = fn;
    }
  };

  const historyRef = { current: initialHistory };
  const onCommandRef = {
    current: (cmd) => {
      commandsEmitted.push(cmd);
    }
  };
  const disposed = false;

  const fnBody = cleanCode + `
    return {
      historyRef,
      getBuffer: () => inputBuffer,
      getDraft: () => currentDraft,
      getHistoryIndex: () => historyIndex,
      getHistory: () => history,
      forceSetBuffer: (val) => { inputBuffer = val; }
    };
  `;

  const constructorFn = new Function('term', 'historyRef', 'onCommandRef', 'disposed', fnBody);
  const state = constructorFn(termMock, historyRef, onCommandRef, disposed);

  return {
    onData: (data) => termMock._handler(data),
    written: writtenChunks,
    commands: commandsEmitted,
    getBuffer: state.getBuffer,
    getDraft: state.getDraft,
    getHistoryIndex: state.getHistoryIndex,
    getHistory: state.getHistory,
    historyRef: state.historyRef,
    clearWritten: () => { writtenChunks.length = 0; },
    clearCommands: () => { commandsEmitted.length = 0; }
  };
}

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures = [];

function assert(condition, testName, details = '') {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  [PASS] ${testName}`);
  } else {
    failedTests++;
    console.error(`  [FAIL] ${testName} - ${details}`);
    failures.push({ testName, details });
  }
}

// ====================================================================
// SUITE 1: ANSI Escape Sequences & Arrow Key Leakage Prevention
// ====================================================================
console.log('\n--- SUITE 1: ANSI Escape Sequences & Arrow Key Leakage Prevention ---');

{
  // 1.1 Single Up Arrow (\x1b[A) on empty history
  const h = createHarness();
  h.onData('\x1b[A');
  assert(h.getBuffer() === '', 'TC1.1: Up Arrow (\\x1b[A) does not populate buffer on empty history');
  assert(!h.written.some(c => c.includes('[A')), 'TC1.1: Zero leak of [A in terminal output');

  // 1.2 Single Down Arrow (\x1b[B) on empty history
  h.clearWritten();
  h.onData('\x1b[B');
  assert(h.getBuffer() === '', 'TC1.2: Down Arrow (\\x1b[B) does not populate buffer on empty history');
  assert(!h.written.some(c => c.includes('[B')), 'TC1.2: Zero leak of [B in terminal output');

  // 1.3 Right Arrow (\x1b[C) with text
  h.onData('flucxor');
  h.clearWritten();
  h.onData('\x1b[C');
  assert(h.getBuffer() === 'flucxor', 'TC1.3: Right Arrow (\\x1b[C) does not append [C to buffer');
  assert(!h.written.some(c => c.includes('[C')), 'TC1.3: Zero leak of [C in terminal output');

  // 1.4 Left Arrow (\x1b[D) with text
  h.clearWritten();
  h.onData('\x1b[D');
  assert(h.getBuffer() === 'flucxor', 'TC1.4: Left Arrow (\\x1b[D) does not append [D to buffer');
  assert(!h.written.some(c => c.includes('[D')), 'TC1.4: Zero leak of [D in terminal output');

  // 1.5 Application Mode Arrow Keys (\x1bOA, \x1bOB, \x1bOC, \x1bOD)
  const hApp = createHarness({ initialHistory: ['cmd1', 'cmd2'] });
  hApp.onData('\x1bOA'); // Up arrow in app mode
  assert(hApp.getBuffer() === 'cmd2', 'TC1.5: App mode Up Arrow (\\x1bOA) navigates to previous command');
  assert(!hApp.written.some(c => c.includes('OA') || c.includes('A')), 'TC1.5: Zero leak of OA in output');

  hApp.clearWritten();
  hApp.onData('\x1bOB'); // Down arrow in app mode
  assert(hApp.getBuffer() === '', 'TC1.6: App mode Down Arrow (\\x1bOB) navigates down to draft');
  assert(!hApp.written.some(c => c.includes('OB') || c.includes('B')), 'TC1.6: Zero leak of OB in output');

  hApp.onData('test');
  hApp.clearWritten();
  hApp.onData('\x1bOC'); // Right arrow in app mode
  assert(hApp.getBuffer() === 'test', 'TC1.7: App mode Right Arrow (\\x1bOC) dropped without leakage');
  assert(!hApp.written.some(c => c.includes('OC')), 'TC1.7: Zero leak of OC in output');

  hApp.clearWritten();
  hApp.onData('\x1bOD'); // Left arrow in app mode
  assert(hApp.getBuffer() === 'test', 'TC1.8: App mode Left Arrow (\\x1bOD) dropped without leakage');
  assert(!hApp.written.some(c => c.includes('OD')), 'TC1.8: Zero leak of OD in output');

  // 1.9 Extended VT100 / Xterm Escape Sequences (Home, End, Delete, PageUp, PageDown, raw ESC)
  const sequences = [
    { seq: '\x1b[H', name: 'Home' },
    { seq: '\x1b[F', name: 'End' },
    { seq: '\x1b[1~', name: 'Home VT' },
    { seq: '\x1b[4~', name: 'End VT' },
    { seq: '\x1b[3~', name: 'Delete' },
    { seq: '\x1b[5~', name: 'PageUp' },
    { seq: '\x1b[6~', name: 'PageDown' },
    { seq: '\x1b[1;5A', name: 'Ctrl+Up' },
    { seq: '\x1b[1;5B', name: 'Ctrl+Down' },
    { seq: '\x1b[1;5C', name: 'Ctrl+Right' },
    { seq: '\x1b[1;5D', name: 'Ctrl+Left' },
    { seq: '\x1b', name: 'Bare ESC' },
  ];

  let seqLeak = false;
  for (const s of sequences) {
    const hSeq = createHarness();
    hSeq.onData('x');
    hSeq.onData(s.seq);
    if (hSeq.getBuffer() !== 'x') {
      seqLeak = true;
      assert(false, `TC1.9: Sequence ${s.name} leaked into buffer: "${hSeq.getBuffer()}"`);
    }
  }
  if (!seqLeak) {
    assert(true, 'TC1.9: All 12 extended ANSI escape sequences filtered with zero buffer leakage');
  }

  // 1.10 Pasted text with embedded ANSI color codes
  const hPaste = createHarness();
  hPaste.onData('2x^3 + \x1b[38;2;41;151;255m7\x1b[0m + sin(3x)');
  assert(
    hPaste.getBuffer() === '2x^3 + 7 + sin(3x)',
    'TC1.10: Pasted text with embedded ANSI colors stripped cleanly',
    `Expected '2x^3 + 7 + sin(3x)', got '${hPaste.getBuffer()}'`
  );
}

// ====================================================================
// SUITE 2: Command History Navigation State Machine
// ====================================================================
console.log('\n--- SUITE 2: Command History Navigation State Machine ---');

{
  // 2.1 Empty history handling
  const h = createHarness();
  h.onData('draft_expr');
  h.onData('\x1b[A'); // Up arrow
  assert(h.getBuffer() === 'draft_expr', 'TC2.1: Up arrow on empty history preserves current input');
  h.onData('\x1b[B'); // Down arrow
  assert(h.getBuffer() === 'draft_expr', 'TC2.1: Down arrow on empty history preserves current input');

  // 2.2 Single item history navigation
  const hSingle = createHarness();
  hSingle.onData('single_cmd\r');
  assert(hSingle.commands.length === 1 && hSingle.commands[0] === 'single_cmd', 'TC2.2: Command submitted');
  assert(hSingle.getBuffer() === '', 'TC2.2: Buffer cleared after submission');

  hSingle.onData('\x1b[A'); // Up arrow
  assert(hSingle.getBuffer() === 'single_cmd', 'TC2.2: Up arrow retrieves single command');

  hSingle.onData('\x1b[A'); // Up arrow again at top boundary
  assert(hSingle.getBuffer() === 'single_cmd', 'TC2.2: Up arrow at top boundary stays clamped');

  hSingle.onData('\x1b[B'); // Down arrow returns to draft
  assert(hSingle.getBuffer() === '', 'TC2.2: Down arrow returns to empty draft');

  hSingle.onData('\x1b[B'); // Down arrow again at bottom boundary
  assert(hSingle.getBuffer() === '', 'TC2.2: Down arrow at bottom boundary stays clamped');

  // 2.3 Multiple command history navigation
  const hMulti = createHarness();
  hMulti.onData('cmd_1\r');
  hMulti.onData('cmd_2\r');
  hMulti.onData('cmd_3\r');
  assert(hMulti.getHistory().length === 3, 'TC2.3: 3 items in history');

  // Up 1 -> cmd_3
  hMulti.onData('\x1b[A');
  assert(hMulti.getBuffer() === 'cmd_3', 'TC2.3: Up once gives cmd_3');
  // Up 2 -> cmd_2
  hMulti.onData('\x1b[A');
  assert(hMulti.getBuffer() === 'cmd_2', 'TC2.3: Up twice gives cmd_2');
  // Up 3 -> cmd_1
  hMulti.onData('\x1b[A');
  assert(hMulti.getBuffer() === 'cmd_1', 'TC2.3: Up thrice gives cmd_1');
  // Up 4 -> stays cmd_1
  hMulti.onData('\x1b[A');
  assert(hMulti.getBuffer() === 'cmd_1', 'TC2.3: Up 4th time stays clamped at oldest cmd_1');

  // Down 1 -> cmd_2
  hMulti.onData('\x1b[B');
  assert(hMulti.getBuffer() === 'cmd_2', 'TC2.3: Down once gives cmd_2');
  // Down 2 -> cmd_3
  hMulti.onData('\x1b[B');
  assert(hMulti.getBuffer() === 'cmd_3', 'TC2.3: Down twice gives cmd_3');
  // Down 3 -> draft ''
  hMulti.onData('\x1b[B');
  assert(hMulti.getBuffer() === '', 'TC2.3: Down thrice returns to empty draft');
  // Down 4 -> stays ''
  hMulti.onData('\x1b[B');
  assert(hMulti.getBuffer() === '', 'TC2.3: Down 4th time stays clamped at draft');

  // 2.4 Draft preservation during navigation
  const hDraft = createHarness({ initialHistory: ['alpha', 'beta', 'gamma'] });
  hDraft.onData('my_unsaved_work');
  assert(hDraft.getBuffer() === 'my_unsaved_work', 'TC2.4: Unsaved work typed');

  // Navigate Up through history
  hDraft.onData('\x1b[A'); // gamma
  assert(hDraft.getBuffer() === 'gamma', 'TC2.4: Navigated to gamma');
  hDraft.onData('\x1b[A'); // beta
  assert(hDraft.getBuffer() === 'beta', 'TC2.4: Navigated to beta');
  hDraft.onData('\x1b[A'); // alpha
  assert(hDraft.getBuffer() === 'alpha', 'TC2.4: Navigated to alpha');

  // Navigate back Down
  hDraft.onData('\x1b[B'); // beta
  hDraft.onData('\x1b[B'); // gamma
  hDraft.onData('\x1b[B'); // back to draft!
  assert(hDraft.getBuffer() === 'my_unsaved_work', 'TC2.4: Unsaved draft work perfectly restored upon returning down');

  // 2.5 History immutability during editing without Enter
  const hImm = createHarness({ initialHistory: ['initial_val'] });
  hImm.onData('\x1b[A'); // retrieves 'initial_val'
  hImm.onData(' + appended'); // buffer is 'initial_val + appended'
  assert(hImm.getBuffer() === 'initial_val + appended', 'TC2.5: Buffer modified');
  hImm.onData('\x1b[B'); // return down to draft
  assert(hImm.getBuffer() === '', 'TC2.5: Returned to draft');
  hImm.onData('\x1b[A'); // navigate back up
  assert(hImm.getBuffer() === 'initial_val', 'TC2.5: History remains pristine and unmutated');

  // 2.6 Submitting navigated history item
  const hSub = createHarness({ initialHistory: ['flucxor sin(x)'] });
  hSub.onData('\x1b[A');
  hSub.clearCommands();
  hSub.onData('\r');
  assert(hSub.commands.length === 1 && hSub.commands[0] === 'flucxor sin(x)', 'TC2.6: Navigated history item executed');

  // 2.7 Submitting edited history item
  const hSubEdit = createHarness({ initialHistory: ['flucxor 2x'] });
  hSubEdit.onData('\x1b[A');
  hSubEdit.onData(' + 5');
  hSubEdit.clearCommands();
  hSubEdit.onData('\r');
  assert(hSubEdit.commands.length === 1 && hSubEdit.commands[0] === 'flucxor 2x + 5', 'TC2.7: Edited history item executed');
  assert(hSubEdit.getHistory().length === 2, 'TC2.7: Edited command pushed to history');
}

// ====================================================================
// SUITE 3: Enter Key Processing, Deduplication, and Trimming
// ====================================================================
console.log('\n--- SUITE 3: Enter Key Processing, Deduplication, and Trimming ---');

{
  // 3.1 Normal execution
  const h = createHarness();
  h.onData('flucxor 2x^3 + 7\r');
  assert(h.commands.length === 1 && h.commands[0] === 'flucxor 2x^3 + 7', 'TC3.1: Command executed exactly');
  assert(h.getHistory()[0] === 'flucxor 2x^3 + 7', 'TC3.1: Command stored in history');

  // 3.2 Leading / trailing whitespace trimming
  const hTrim = createHarness();
  hTrim.onData('   flucxor 3x^2   \r');
  assert(hTrim.commands[0] === 'flucxor 3x^2', 'TC3.2: Command dispatched with trimmed whitespace');
  assert(hTrim.getHistory()[0] === 'flucxor 3x^2', 'TC3.2: Command stored trimmed in history');

  // 3.3 Consecutive duplicate deduplication
  const hDedup = createHarness();
  hDedup.onData('flucxor cos(x)\r');
  hDedup.onData('flucxor cos(x)\r');
  hDedup.onData('   flucxor cos(x)   \r');
  assert(hDedup.commands.length === 3, 'TC3.3: All 3 invocations executed');
  assert(hDedup.getHistory().length === 1, 'TC3.3: Consecutive duplicate commands deduplicated in history', `History length: ${hDedup.getHistory().length}`);

  // 3.4 Non-consecutive duplicates allowed
  const hNonCons = createHarness();
  hNonCons.onData('cmdA\r');
  hNonCons.onData('cmdB\r');
  hNonCons.onData('cmdA\r');
  assert(hNonCons.getHistory().length === 3, 'TC3.4: Non-consecutive duplicates preserved in history');
  assert(
    JSON.stringify(hNonCons.getHistory()) === JSON.stringify(['cmdA', 'cmdB', 'cmdA']),
    'TC3.4: History sequence matches [cmdA, cmdB, cmdA]'
  );

  // 3.5 Empty Enter key
  const hEmpty = createHarness();
  hEmpty.onData('\r');
  assert(hEmpty.commands.length === 0, 'TC3.5: Empty Enter does not invoke onCommand');
  assert(hEmpty.getHistory().length === 0, 'TC3.5: Empty Enter does not append to history');
  assert(hEmpty.written.some(c => c === '\r\n'), 'TC3.5: Empty Enter emits \\r\\n to terminal');

  // 3.6 Whitespace-only Enter key
  const hWs = createHarness();
  hWs.onData('    \r');
  assert(hWs.commands.length === 0, 'TC3.6: Whitespace-only Enter does not invoke onCommand');
  assert(hWs.getHistory().length === 0, 'TC3.6: Whitespace-only Enter does not append to history');

  // 3.7 'clear' and 'cls' commands excluded from history
  const hClear = createHarness();
  hClear.onData('clear\r');
  assert(hClear.commands[0] === 'clear', 'TC3.7: clear invoked onCommand');
  assert(hClear.getHistory().length === 0, 'TC3.7: clear excluded from history');

  hClear.onData('cls\r');
  assert(hClear.commands[1] === 'cls', 'TC3.7: cls invoked onCommand');
  assert(hClear.getHistory().length === 0, 'TC3.7: cls excluded from history');
}

// ====================================================================
// SUITE 4: Control Keys (\x03 Ctrl+C, \x0c Ctrl+L, \x7f / \b Backspace)
// ====================================================================
console.log('\n--- SUITE 4: Control Keys ---');

{
  // 4.1 Ctrl+C (\x03)
  const h = createHarness({ initialHistory: ['prev_cmd'] });
  h.onData('flucxor pending_bad_input');
  h.clearWritten();
  h.clearCommands();
  h.onData('\x03'); // Ctrl+C
  assert(h.getBuffer() === '', 'TC4.1: Ctrl+C clears active input buffer');
  assert(h.getDraft() === '', 'TC4.1: Ctrl+C clears current draft');
  assert(h.commands.length === 0, 'TC4.1: Ctrl+C does not execute command');
  assert(h.written.some(c => c.includes('^C\r\n')), 'TC4.1: Ctrl+C echoes ^C\\r\\n');
  assert(h.getHistoryIndex() === 1, 'TC4.1: Ctrl+C resets historyIndex to history.length');

  // 4.2 Ctrl+L (\x0c)
  const hL = createHarness();
  hL.onData('active_line');
  hL.clearWritten();
  hL.onData('\x0c'); // Ctrl+L
  assert(hL.getBuffer() === 'active_line', 'TC4.2: Ctrl+L retains active buffer');
  assert(
    hL.written.some(c => c.includes('\x1b[2J\x1b[3J\x1b[Hactive_line')),
    'TC4.2: Ctrl+L outputs clear screen ANSI sequences + reprints inputBuffer'
  );

  // 4.3 Backspace (\x7f and \b)
  const hBs = createHarness();
  hBs.onData('abc');
  assert(hBs.getBuffer() === 'abc', 'TC4.3: Buffered "abc"');

  hBs.clearWritten();
  hBs.onData('\x7f'); // DEL / Backspace
  assert(hBs.getBuffer() === 'ab', 'TC4.3: \\x7f deletes last character ("ab")');
  assert(hBs.written.includes('\b \b'), 'TC4.3: \\x7f emits \\b \\b visual erasure');

  hBs.clearWritten();
  hBs.onData('\b'); // BS
  assert(hBs.getBuffer() === 'a', 'TC4.3: \\b deletes last character ("a")');
  assert(hBs.written.includes('\b \b'), 'TC4.3: \\b emits \\b \\b visual erasure');

  hBs.onData('\x7f');
  assert(hBs.getBuffer() === '', 'TC4.3: Buffer now empty');

  // Backspace on empty buffer (prevent cursor underrun)
  hBs.clearWritten();
  hBs.onData('\x7f');
  assert(hBs.getBuffer() === '', 'TC4.3: Backspace on empty buffer stays empty');
  assert(hBs.written.length === 0, 'TC4.3: Zero visual erasure output when backspacing empty buffer (no cursor underrun)');
}

// ====================================================================
// SUITE 5: Terminal Visual Erase / Redraw Fidelity (replaceInput)
// ====================================================================
console.log('\n--- SUITE 5: Terminal Visual Erase / Redraw Fidelity (replaceInput) ---');

{
  // 5.1 Erasing longer buffer and replacing with shorter target
  const h = createHarness({ initialHistory: ['1234567890', 'abc'] });
  // Start with 1234567890 (length 10)
  h.onData('\x1b[A'); // navigate to 'abc'
  h.onData('\x1b[A'); // navigate to '1234567890'
  assert(h.getBuffer() === '1234567890', 'TC5.1: Navigated to length 10 string');

  h.clearWritten();
  h.onData('\x1b[B'); // navigate down to 'abc' (length 3)
  assert(h.getBuffer() === 'abc', 'TC5.1: Buffer replaced with "abc"');
  // Must have erased exactly 10 characters: '\b \b'.repeat(10) followed by 'abc'
  const expectedErase = '\b \b'.repeat(10);
  assert(
    h.written.includes(expectedErase),
    'TC5.1: replaceInput erased exactly 10 characters before writing "abc"'
  );
  assert(h.written.includes('abc'), 'TC5.1: replaceInput wrote "abc"');

  // 5.2 Erasing shorter buffer and replacing with longer target
  h.clearWritten();
  h.onData('\x1b[A'); // navigate back up to '1234567890'
  const expectedEraseShort = '\b \b'.repeat(3);
  assert(
    h.written.includes(expectedEraseShort),
    'TC5.2: replaceInput erased exactly 3 characters before writing "1234567890"'
  );
  assert(h.written.includes('1234567890'), 'TC5.2: replaceInput wrote "1234567890"');
}

// ====================================================================
// SUITE 6: Real @xterm/xterm Headless Instance Compatibility
// ====================================================================
console.log('\n--- SUITE 6: Real @xterm/xterm Headless Instance Compatibility ---');

if (RealTerminal) {
  try {
    const hReal = createHarness({
      useRealTerminal: true,
      initialHistory: ['flucxor 2x^3', 'flucxor sin(3x)']
    });

    // Run typical user workflow on real xterm
    hReal.onData('d');
    hReal.onData('r');
    hReal.onData('a');
    hReal.onData('f');
    hReal.onData('t');
    hReal.onData('\x1b[A'); // Up -> flucxor sin(3x)
    hReal.onData('\x1b[A'); // Up -> flucxor 2x^3
    hReal.onData('\x1b[B'); // Down -> flucxor sin(3x)
    hReal.onData('\x1b[B'); // Down -> draft
    hReal.onData('\x1b[C'); // Right (ignored)
    hReal.onData('\x1b[D'); // Left (ignored)
    hReal.onData('\x7f');   // Backspace
    hReal.onData('\r');     // Submit 'draf'

    assert(hReal.commands[0] === 'draf', 'TC6.1: Real xterm integration completed full workflow successfully');
    assert(hReal.getHistory().length === 3, 'TC6.1: History updated cleanly under real xterm');
  } catch (err) {
    assert(false, 'TC6.1: Real xterm integration threw error', err.stack);
  }
} else {
  console.log('  [SKIP] Real @xterm/xterm not available in environment');
}

// ====================================================================
// SUITE 7: Adversarial Fuzzing & High-Volume Keystroke Stress Harness
// ====================================================================
console.log('\n--- SUITE 7: Adversarial Fuzzing & High-Volume Keystroke Stress Harness ---');

{
  const hFuzz = createHarness({
    useRealTerminal: !!RealTerminal,
    initialHistory: ['seed_command_1', 'seed_command_2']
  });

  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789+-*/^() ';
  const specialTokens = [
    '\x1b[A', '\x1b[B', '\x1b[C', '\x1b[D',
    '\x1bOA', '\x1bOB', '\x1bOC', '\x1bOD',
    '\x1b[H', '\x1b[F', '\x1b[3~',
    '\x7f', '\b', '\x03', '\x0c', '\r', '\n'
  ];

  let fuzzCrashes = 0;
  let leakDetections = 0;
  const iterations = 3000;

  for (let i = 0; i < iterations; i++) {
    const isSpecial = Math.random() < 0.35;
    const token = isSpecial
      ? specialTokens[Math.floor(Math.random() * specialTokens.length)]
      : alphabet[Math.floor(Math.random() * alphabet.length)];

    try {
      hFuzz.onData(token);

      // Invariant checks
      const buf = hFuzz.getBuffer();
      const hist = hFuzz.getHistory();
      const idx = hFuzz.getHistoryIndex();

      // Check 1: No control chars or ESC in buffer
      if (/[\x00-\x1f\x7f]/.test(buf)) {
        leakDetections++;
      }

      // Check 2: No [A, [B, [C, [D leaking from unhandled arrows (unless typed directly from alphabet, but alphabet has no [)
      if (/\[[ABCD]/.test(buf)) {
        leakDetections++;
      }

      // Check 3: History index boundary invariant: 0 <= idx <= hist.length
      if (idx < 0 || idx > hist.length) {
        throw new Error(`historyIndex invariant violated: idx=${idx}, hist.length=${hist.length}`);
      }

    } catch (e) {
      fuzzCrashes++;
      console.error(`Fuzz crash at iteration ${i} on token ${JSON.stringify(token)}:`, e.message);
      break;
    }
  }

  assert(fuzzCrashes === 0, `TC7.1: 3,000 randomized adversarial keystrokes resulted in 0 crashes`);
  assert(leakDetections === 0, `TC7.2: 3,000 randomized adversarial keystrokes resulted in 0 sequence leaks`);
}

// ====================================================================
// SUMMARY & VERDICT
// ====================================================================
console.log('\n================================================================');
console.log(`TOTAL TESTS RUN : ${totalTests}`);
console.log(`PASSED          : ${passedTests}`);
console.log(`FAILED          : ${failedTests}`);
console.log('================================================================');

if (failedTests > 0) {
  console.error('\nFAILURE DETAILS:');
  failures.forEach(f => console.error(`  - ${f.testName}: ${f.details}`));
  process.exit(1);
} else {
  console.log('\nEMPIRICAL VERDICT: ALL TESTS PASSED (APPROVE)\n');
  process.exit(0);
}
