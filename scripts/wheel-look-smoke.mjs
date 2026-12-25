/** Themes, custom colours and the promise that nobody's wheel changes until they pick one. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const outDir = mkdtempSync(join(tmpdir(), 'rovyl-look-'));
try {
  await build({
    root, logLevel: 'error', configFile: false, publicDir: false,
    build: { outDir, ssr: join(root, 'src/utils/wheelLook.ts'), rollupOptions: { output: { entryFileNames: 'look.mjs' } } },
  });
  const { WHEEL_THEMES, getReadableForeground, gradientPartner, resolveWheelLook, tileColours } =
    await import(pathToFileURL(join(outDir, 'look.mjs')).href);

  const old = resolveWheelLook({ backdropOpacity: 0.9, radialHoverColor: '#ffffff' });
  assert.deepEqual([old.tile, old.shape, old.highlight, old.highlightFill, old.onHighlight],
    ['rgb(21, 21, 21)', 'rounded', '#FFFFFF', '#FFFFFF', '#000000'], 'a config without colours looks as it did');

  const contrast = (a, b) => {
    const l = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const [hi, lo] = [l(a), l(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  for (const theme of WHEEL_THEMES) {
    assert.ok(contrast(theme.tile || '#151515', theme.icon) >= 7, `${theme.name}: icons are readable`);
    assert.ok(contrast(theme.highlight, getReadableForeground(theme.highlight)) >= 4.5, `${theme.name}: the lit icon is readable`);
    assert.ok(contrast(gradientPartner(theme.highlight), getReadableForeground(theme.highlight)) >= 3, `${theme.name}: also on the gradient`);
  }

  const base = { backdropOpacity: 1, radialHoverColor: '#FF0000' };
  assert.equal(resolveWheelLook({ ...base, radialWorkspaceColor: true }, '#22c55e').highlight, '#22C55E');
  assert.equal(resolveWheelLook(base, '#22c55e').highlight, '#FF0000', 'the workspace colour is opt-in');
  assert.equal(resolveWheelLook({ ...base, radialWorkspaceColor: true }, 'teal').highlight, '#FF0000', 'a bad colour is ignored');
  const broken = resolveWheelLook({ ...base, radialTileColor: 'url(x)', radialTileShape: 'star' });
  assert.deepEqual([broken.tile, broken.shape], ['rgb(22, 22, 22)', 'rounded'], 'a hand-edited config cannot break the wheel');
  assert.deepEqual([tileColours(broken, '#FAFAFA').tile, tileColours(broken, '#FAFAFA').icon], ['#FAFAFA', '#000000']);
  assert.equal(tileColours(broken, undefined).tile, broken.tile);
  console.log(`wheel-look-smoke: OK (${WHEEL_THEMES.length} themes readable, old configs unchanged)`);
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
