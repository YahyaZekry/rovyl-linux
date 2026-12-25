/**
 * One version number, everywhere, and never forgotten.
 *
 *   node scripts/version.mjs            fails if the files disagree, or if the app changed since the
 *                                       last release and the number did not go up (runs in Tests)
 *   node scripts/version.mjs --release  also fails if this version was already released
 *   node scripts/version.mjs --sync     copies package.json's number to the website (runs in `npm version`)
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const fail = (message) => {
  console.error(`version: ${message}`);
  process.exit(1);
};

const { version } = JSON.parse(read('package.json'));
if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`"${version}" is not a plain x.y.z version.`);

const WEBSITE = [
  ['website/index.html', /(<em id="setVersion">)([^<]+)/],
  ['website/workspaces.js', /("version": ")(\d[^"]*)/],
];

if (process.argv.includes('--sync')) {
  for (const [file, pattern] of WEBSITE) writeFileSync(new URL(file, root), read(file).replace(pattern, `$1${version}`));
  console.log(`version: website set to ${version}`);
  process.exit(0);
}

const lock = JSON.parse(read('package-lock.json'));
const found = [
  ['package-lock.json', lock.version],
  ['package-lock.json (root package)', lock.packages[''].version],
  ...WEBSITE.map(([file, pattern]) => [file, read(file).match(pattern)?.[2]]),
];
for (const [file, value] of found) {
  if (value !== version) fail(`${file} says ${value}, package.json says ${version}. Use \`npm version\`, not a hand edit.`);
}

const compare = (a, b) => {
  const [x, y] = [a, b].map((value) => value.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};
/** Asked of the remote: a local clone may also hold upstream's tags, which are not our releases. */
const latest = [...git('ls-remote', '--tags', 'origin').matchAll(/refs\/tags\/v(\d+\.\d+\.\d+)$/gm)]
  .map((match) => match[1]).sort(compare).at(-1);
if (!latest) fail('no released version found on origin.');

if (compare(version, latest) < 0) fail(`${version} is older than the released ${latest}.`);
if (compare(version, latest) === 0) {
  if (process.argv.includes('--release')) fail(`${version} is already released. Run \`npm version minor --no-git-tag-version\` first.`);
  /** Fetched rather than read from the clone, which may lack the tag or hold upstream's of the same name. */
  git('fetch', '--quiet', '--no-tags', 'origin', `refs/tags/v${latest}`);
  const changed = git('diff', '--name-only', 'FETCH_HEAD', 'HEAD', '--', 'src', 'backend', 'resources', 'package.json').trim();
  if (changed) {
    fail(`the app changed since ${latest} but still calls itself ${latest}. `
      + `Run \`npm version patch --no-git-tag-version\` (or minor) and commit.\n${changed}`);
  }
}
console.log(`version: OK (${version}, last release ${latest})`);
