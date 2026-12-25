/**
 * Where each setting lives. The layout has drifted twice through merges: Position was split across
 * two pages, and a "Startup" row in the middle of an unnamed group gave two cards one React key.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const panel = readFileSync(new URL('../src/components/PrecisionSettings.tsx', import.meta.url), 'utf8');
const start = panel.indexOf('    return {\n      /**\n       * One unnamed group');
const body = panel.slice(start, panel.indexOf('    };\n  }, [config, t, tf,', start));
assert.ok(start > 0 && body.length > 1000, 'the settings table moved: update this check');

const order = /const SECTION_ORDER: readonly SectionId\[\] = \[([^\]]+)\]/.exec(panel)[1].match(/\w+/g);
const heads = [...body.matchAll(/^      (\w+): \[$/gm)];
assert.deepEqual(heads.map((h) => h[1]).sort(), [...order].sort(), 'every page is in the sidebar exactly once');

const pageOf = new Map();
heads.forEach((head, i) => {
  const page = body.slice(head.index, heads[i + 1]?.index);
  const rows = [
    ...page.matchAll(/key: '([\w-]+)',(?: configKey: '\w+'(?: as const)?,)?\s*group: ([^,]+(?:\('\w+'\))?),/g),
    ...page.matchAll(/range\('([\w-]+)', ([^,]+(?:\('\w+'\))?),/g),
  ].sort((a, b) => a.index - b.index);
  assert.ok(rows.length, `${head[1]} has rows`);
  const seen = [];
  for (const [, key, group] of rows) {
    assert.ok(!pageOf.has(key), `${key} appears twice`);
    pageOf.set(key, head[1]);
    if (seen.at(-1) !== group) {
      assert.ok(!seen.includes(group), `${head[1]}: group ${group} is interrupted before ${key}`);
      seen.push(group);
    }
  }
});

for (const [page, keys] of Object.entries({
  trigger: ['keyboard', 'mouse', 'menuHoldMinMs', 'mmbCalibration', 'doubleClickOpensMenu', 'radialPlacement', 'radialMonitor', 'threshold'],
  appearance: ['theme', 'wheelTheme', 'radialHoverColor', 'radialTileShape', 'radius', 'iconSize', 'aim', 'backdrop'],
  docks: ['shortcutDock', 'statusDock', 'dockPanelClearance'],
  spaces: ['workspaceRootMode'],
  general: ['openAtLogin', 'language'],
})) for (const key of keys) assert.equal(pageOf.get(key), page, `${key} belongs to ${page}`);

console.log(`settings-layout-smoke: OK (${pageOf.size} rows, ${heads.length} pages, no split groups)`);
