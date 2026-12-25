"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { detectGameExecutable } = require("./game-detection.cjs");

test("recognizes store game folders and ignores their launchers", () => {
  assert.equal(detectGameExecutable({ exePath: "D:\\SteamLibrary\\steamapps\\common\\Example\\Game.exe" }), true);
  assert.equal(detectGameExecutable({ exePath: "C:\\Program Files (x86)\\Steam\\steam.exe" }), false);
});

test("recognizes engine marker files beside an otherwise ordinary executable", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "rovyl-game-detection-"));
  try {
    const exe = path.join(root, "Example.exe");
    fs.writeFileSync(exe, "");
    fs.writeFileSync(path.join(root, "UnityPlayer.dll"), "");
    assert.equal(detectGameExecutable({ exePath: exe }), true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("recognizes native Linux and Proton games, not the desktop", () => {
  const steam = "/home/u/.local/share/Steam/";
  assert.equal(detectGameExecutable({ exePath: `${steam}steamapps/common/Hades/Hades` }), true);
  assert.equal(detectGameExecutable({ exePath: `${steam}steamapps/common/Proton 9.0/files/bin/wine64-preloader` }), true);
  assert.equal(detectGameExecutable({ exePath: `${steam}ubuntu12_64/steamwebhelper` }), false);
  assert.equal(detectGameExecutable({ exePath: "/usr/bin/konsole" }), false);
});

test("does not classify a normal executable without game evidence", () => {
  assert.equal(detectGameExecutable({ exePath: "C:\\Tools\\Editor\\Editor.exe" }), false);
});
