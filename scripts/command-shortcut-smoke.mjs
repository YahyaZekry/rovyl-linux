/**
 * The contract behind "a shortcut can be a typed command line".
 *
 * The load-bearing claim is that the line reaches the shell the user picked exactly as typed:
 * quotes, `&` and `'` included, and in the folder they chose. Only hidden runs are exercised here
 * — an open run is `start` around the same text and would put windows on the desktop of whoever
 * runs the suite.
 *
 * Like its neighbours this reads source: `runTypedCommand` lives in `electron-main.js`, which cannot
 * be required outside Electron, so the function is lifted out and given the three helpers it uses.
 */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const linuxDesktop = createRequire(import.meta.url)("../backend/linux-desktop.cjs");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const mainSource = readFileSync(join(root, "backend", "electron-main.js"), "utf8");
const typesSource = readFileSync(join(root, "src", "types.ts"), "utf8");

// ── 1. It leaves before the preamble that rewrites launch lines ─────────────────────────────────
const early = mainSource.indexOf('if (commandType === "command") return await runTypedCommand(');
assert.notStrictEqual(early, -1, "runExecuteCommand must hand typed commands to runTypedCommand.");
assert.ok(
  early < mainSource.indexOf("let resolvedCommand = resolveShellPath(trimmedCommand);"),
  "A typed command must leave before GUID expansion, IDE flags and requoting touch it.",
);
assert.match(typesSource, /commandType\?: [^;]*"command"/, "AppItem must admit the command type.");

// ── 2. Hidden runs, for real ────────────────────────────────────────────────────────────────────
const start = mainSource.indexOf("const HIDDEN_COMMAND_WATCH_MS");
const end = mainSource.indexOf("// IPC: receives a command from React to run an app");
assert.ok(start !== -1 && end > start, "runTypedCommand moved: this smoke test needs updating");

const runTypedCommand = new Function(
  "os", "fs", "spawn", "launchOk", "launchFailed", "diagLog", "Buffer", "process", "linuxDesktop",
  `${mainSource.slice(start, end)}\nreturn runTypedCommand;`,
)(
  os, fs, spawn,
  (method) => ({ ok: true, method }),
  (error, details) => ({ ok: false, error, details }),
  () => {},
  Buffer, process, linuxDesktop,
);

if (process.platform === "linux") {
  await linuxChecks();
  console.log("command-shortcut-smoke: ok (hidden, terminal, failures, Flatpak/Snap, editors)");
  process.exit(0);
}
if (process.platform !== "win32") {
  console.log("command-shortcut-smoke: ok (source checks only)");
  process.exit(0);
}

/** Real processes in a scratch home, with a stand-in terminal that runs what it is handed. */
async function linuxChecks() {
  const scratch = mkdtempSync(join(os.tmpdir(), "rovyl command-"));
  const saved = { ...process.env };
  const written = async (file) => {
    for (let i = 0; i < 60; i += 1) {
      if (existsSync(file) && readFileSync(file, "utf8").endsWith("\n")) return readFileSync(file, "utf8").trim();
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.fail(`${file} was never written`);
  };
  try {
    const bin = join(scratch, "bin");
    fs.mkdirSync(bin);
    process.env.SHELL = "/bin/sh";
    const hidden = { commandWindow: "hidden", workingDirectory: scratch };

    let result = await runTypedCommand(`printf '%s\\n' "a & b's|$PWD" > hidden.txt`, hidden);
    assert.equal(result.ok, true, result.error);
    assert.equal(await written(join(scratch, "hidden.txt")), `a & b's|${scratch}`, "quotes and folder survive");
    result = await runTypedCommand("rovyl-no-such-program-123", hidden);
    assert.equal(result.ok, false, "a command that does not exist is reported");
    result = await runTypedCommand("true", { ...hidden, workingDirectory: join(scratch, "gone") });
    assert.equal(result.ok, false, "a missing folder is reported");

    process.env.PATH = bin;
    assert.equal(linuxDesktop.detectTerminal(), null);
    result = await runTypedCommand("true", { workingDirectory: scratch });
    assert.equal(result.ok, false, "no terminal installed is reported, not swallowed");
    /** Drops `--workdir DIR -e`, then runs the rest like konsole would. */
    fs.writeFileSync(join(bin, "konsole"), '#!/bin/sh\nshift 3\nexec "$@" </dev/null\n', { mode: 0o755 });
    process.env.PATH = `${bin}:${saved.PATH}`;
    process.env.TERMINAL = "konsole";
    result = await runTypedCommand(`printf '%s\\n' "it's $PWD" > open.txt`, { workingDirectory: scratch });
    assert.equal(result.ok, true, result.error);
    assert.equal(await written(join(scratch, "open.txt")), `it's ${scratch}`, "the terminal runs the line as typed");

    process.env.XDG_DATA_HOME = join(scratch, "data");
    process.env.XDG_DATA_DIRS = "/usr/share";
    const flatpakApps = join(scratch, "data/flatpak/exports/share/applications");
    fs.mkdirSync(flatpakApps, { recursive: true });
    fs.writeFileSync(join(flatpakApps, "org.test.Editor.desktop"),
      "[Desktop Entry]\nType=Application\nName=Test Editor\nExec=/usr/bin/flatpak run --file-forwarding org.test.Editor --pct=5%% @@u %U @@\n");
    assert.ok(linuxDesktop.listDesktopApps().some((entry) => /Test Editor/.test(JSON.stringify(entry))), "Flatpak apps are listed");
    assert.equal(linuxDesktop.desktopExec("desktop:org.test.Editor"), "/usr/bin/flatpak run --file-forwarding org.test.Editor --pct=5%");

    for (const value of ["/a b/c", "/it's/$HOME/`x`", 'q"q']) {
      const echoed = execFileSync("/bin/sh", ["-c", `printf %s ${linuxDesktop.quoteShellArg(value)}`]).toString();
      assert.equal(echoed, value, "a quoted path reaches the program unchanged");
    }
  } finally {
    process.env = saved;
    rmSync(scratch, { recursive: true, force: true });
  }
}

const scratch = mkdtempSync(join(os.tmpdir(), "rovyl-command-smoke-"));
const out = join(scratch, "out.txt");
try {
  let result = await runTypedCommand(`echo "a & b" > "${out}" && cd >> "${out}"`, {
    commandShell: "cmd",
    commandWindow: "hidden",
    workingDirectory: root,
  });
  assert.deepEqual(result, { ok: true, method: "command-cmd" });
  assert.deepEqual(
    readFileSync(out, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
    ['"a & b"', root],
    "cmd must see the line as typed and run it in the chosen folder.",
  );

  result = await runTypedCommand(
    `Set-Content -LiteralPath '${out}' -Value ((Get-Location).Path + '|it''s "ok" & fine')`,
    { commandWindow: "hidden" },
  );
  assert.deepEqual(result, { ok: true, method: "command-powershell" });
  assert.equal(
    readFileSync(out, "utf8").trim(),
    `${os.homedir()}|it's "ok" & fine`,
    "PowerShell is the default shell, the user folder the default place, and the text arrives intact.",
  );

  result = await runTypedCommand("rovyl-no-such-program-123", { commandShell: "cmd", commandWindow: "hidden" });
  assert.equal(result.ok, false, "A command that fails at once must come back as a failure.");
  assert.equal(result.details.commandType, "command");
  assert.equal(result.details.errorCode, 1);

  const gone = join(scratch, "gone");
  result = await runTypedCommand("echo hi", { workingDirectory: gone });
  assert.equal(result.ok, false);
  assert.equal(result.details.method, "command-cwd", "A missing working folder is its own failure.");
  assert.ok(!existsSync(gone));
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

console.log("command-shortcut-smoke: ok");
