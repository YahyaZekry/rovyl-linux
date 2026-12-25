/**
 * The X11 half of the gesture helper, driven for real on a private virtual display: what main is
 * told, and what the window underneath receives. `scripts/e2e/run-gesture-e2e.sh` is the same
 * contract for the Wayland half, which needs /dev/uinput.
 *
 * Skipped where Xvfb or xdotool is missing; set ROVYL_XVFB to a binary outside PATH.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const xvfbBinary = process.env.ROVYL_XVFB || 'Xvfb';
if (process.platform !== 'linux' || spawnSync('xdotool', ['version']).error || spawnSync(xvfbBinary, ['-help']).error) {
  console.log('x11-gesture-smoke: skipped (needs Xvfb and xdotool)');
  process.exit(0);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const scratch = mkdtempSync(join(tmpdir(), 'rovyl-x11-'));
const children = [];
function start(command, args, options) {
  const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'inherit'], ...options });
  child.lines = [];
  child.stdout.on('data', (data) => child.lines.push(...data.toString().split('\n').filter(Boolean)));
  children.push(child);
  return child;
}
async function until(check, what) {
  for (let i = 0; i < 100; i += 1) { if (check()) return; await sleep(50); }
  assert.fail(`timed out waiting for ${what}`);
}

try {
  execFileSync('gcc', ['-O2', '-o', join(scratch, 'xclicks'), join(root, 'scripts/e2e/xclicks.c'), '-lX11']);
  /** `-displayfd` lets the server pick a free number, so parallel runs never meet. */
  const xvfb = start(xvfbBinary, ['-displayfd', '1', '-screen', '0', '1280x800x24', '-nolisten', 'tcp'], { stdio: ['ignore', 'pipe', 'ignore'] });
  await until(() => xvfb.lines.length, 'Xvfb');
  const env = { ...process.env, DISPLAY: `:${xvfb.lines[0].trim()}` };
  const app = start(join(scratch, 'xclicks'), [], { env });
  await until(() => app.lines.includes('READY'), 'the test window');
  const helper = start(join(root, 'backend/rovyl-helper-linux'), ['mouse-blocker', String(process.pid)], { env });
  await until(() => helper.lines.includes('READY'), 'the helper');

  const say = async (line) => { helper.stdin.write(`${line}\n`); await sleep(120); };
  const mouse = (...args) => execFileSync('xdotool', args.map(String), { env });
  mouse('mousemove', 640, 400);
  /** Runs `gesture`, waits out every delay the helper may add, and returns what happened. */
  async function during(gesture) {
    helper.lines.length = 0;
    app.lines.length = 0;
    await gesture();
    await sleep(550);
    return { told: helper.lines.join(' '), clicks: app.lines.length };
  }
  const press = async (ms) => { mouse('mousedown', 2); await sleep(ms); mouse('mouseup', 2); };

  await say('TRIGGER 4 click 6 1000 30 350 0');
  assert.deepEqual(await during(() => press(60)), { told: 'TRIGGER_DOWN TRIGGER_UP', clicks: 1 }, 'a short click stays native');
  assert.deepEqual(await during(async () => { await press(450); await say('CLICK_CONSUMED'); }),
    { told: 'TRIGGER_DOWN TRIGGER_UP', clicks: 0 }, 'the press that opens the wheel never reaches the app');
  assert.deepEqual(await during(() => press(450)), { told: 'TRIGGER_DOWN TRIGGER_UP', clicks: 1 }, 'a refused opening gives the click back');
  assert.deepEqual(await during(() => press(1150)), { told: 'TRIGGER_DOWN TRIGGER_HOLD', clicks: 1 }, 'a long hold belongs to the app');

  assert.deepEqual(await during(() => press(60)), { told: 'TRIGGER_DOWN TRIGGER_UP', clicks: 1 }, 'the gesture after a long hold still counts');
  assert.deepEqual(await during(async () => { mouse('mousedown', 2); mouse('mousemove', 760, 400); await sleep(40); mouse('mouseup', 2); mouse('mousemove', 640, 400); }),
    { told: 'TRIGGER_DOWN TRIGGER_HOLD', clicks: 0 }, 'a drag does not paste where it ends');

  await say('TRIGGER 4 click 6 1000 30 0 300');
  assert.deepEqual(await during(() => press(40)), { told: 'TRIGGER_DOWN TRIGGER_UP', clicks: 1 }, 'a single click lands, late');
  assert.deepEqual(await during(async () => { await press(40); await sleep(60); await press(40); }),
    { told: 'TRIGGER_DOWN TRIGGER_UP TRIGGER_DOUBLE TRIGGER_DOWN TRIGGER_UP', clicks: 0 }, 'a double click opens the wheel and nothing else');

  await say('TRIGGER 4 hold 6 400 30 0 0');
  assert.deepEqual(await during(() => press(500)), { told: 'TRIGGER_DOWN TRIGGER_UP', clicks: 0 }, 'hold mode swallows the gesture');

  await say('TRIGGER OFF');
  assert.deepEqual(await during(() => press(40)), { told: '', clicks: 1 }, 'an unarmed button is untouched');

  await say('BLOCK 500 300 280 200 0 0 1280 800');
  assert.deepEqual(await during(() => mouse('click', 1)), { told: '', clicks: 1 }, 'clicks on the wheel get through');
  mouse('mousemove', 20, 20);
  assert.deepEqual(await during(() => mouse('click', 1)), { told: 'BLOCK_CLICK', clicks: 0 }, 'a click away closes the wheel');
  await say('UNBLOCK');
  assert.deepEqual(await during(() => mouse('click', 1)), { told: '', clicks: 1 }, 'and the mouse is free again');

  mouse('keydown', 'alt', 'keydown', 'z');
  await say('HOTKEY_WATCH');
  assert.ok(!helper.lines.includes('HOTKEY_RELEASED'), 'a held shortcut stays held');
  mouse('keyup', 'z');
  await until(() => helper.lines.includes('HOTKEY_RELEASED'), 'the shortcut release');
  mouse('keyup', 'alt');
  helper.lines.length = 0;
  await say('HOTKEY_WATCH');
  assert.deepEqual(helper.lines, ['HOTKEY_RELEASED'], 'a tap already over is reported at once');
  console.log('x11-gesture-smoke: OK (threshold, double click, hold, handover, block, held shortcut)');
} finally {
  for (const child of children.reverse()) child.kill();
  rmSync(scratch, { recursive: true, force: true });
}
process.exit(0);
