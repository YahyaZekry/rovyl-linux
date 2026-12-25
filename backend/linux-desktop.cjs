/**
 * Linux desktop-integration layer: the .desktop twin of Get-StartApps, extract-icon.ps1,
 * explorer.exe AppsFolder activation and the wt/cmd terminal wrapping.
 *
 * Everything here is pure Node so it can be smoke-tested off-Linux (paths and parsing only);
 * the process spawns are guarded by platform at the call sites in electron-main.js.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");

const APPS_SCHEME = "desktop:";

/** XDG data directories plus the Flatpak and Snap exports, first match wins (priority order). */
function dataDirs() {
  const home = os.homedir();
  const dataHome = process.env.XDG_DATA_HOME || path.join(home, ".local", "share");
  const systemDirs = (process.env.XDG_DATA_DIRS || "/usr/local/share:/usr/share").split(":");
  const dirs = [dataHome, ...systemDirs, "/var/lib/flatpak/exports/share", path.join(dataHome, "flatpak/exports/share"),
    "/var/lib/snapd/desktop"];
  return [...new Set(dirs.filter(Boolean))];
}

function applicationDirs() {
  return dataDirs().map((d) => path.join(d, "applications"));
}

/**
 * A desktop-file id encodes its subfolder with `-`: `org.foo.Bar.desktop` may live at
 * `org/foo/Bar.desktop`. Try the flat name first, then the nested split at every dash.
 */
function findDesktopFile(id) {
  const clean = String(id || "").replace(/\.desktop$/i, "");
  if (!clean) return null;
  const candidates = [clean];
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] === "-") candidates.push(clean.slice(0, i) + "/" + clean.slice(i + 1));
  }
  for (const dir of applicationDirs()) {
    for (const c of candidates) {
      const p = path.join(dir, `${c}.desktop`);
      try {
        if (fs.statSync(p).isFile()) return p;
      } catch (_) {}
    }
  }
  return null;
}

function parseDesktopFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (_) {
    return null;
  }
  const entry = { hidden: false, name: "", icon: "", exec: "", terminal: false };
  let inSection = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("[")) {
      inSection = line === "[Desktop Entry]";
      continue;
    }
    if (!inSection || line.startsWith("#") || !line.includes("=")) continue;
    const eq = line.indexOf("=");
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    switch (key) {
      case "Name": if (!entry.name) entry.name = value; break;
      case "Icon": if (!entry.icon) entry.icon = value; break;
      case "Exec": if (!entry.exec) entry.exec = value; break;
      case "NoDisplay": if (value === "true") entry.hidden = true; break;
      case "Hidden": if (value === "true") entry.hidden = true; break;
      case "Terminal": if (value === "true") entry.terminal = true; break;
    }
  }
  return entry;
}

/**
 * The scan behind `get-installed-apps`. Same shape the Windows PowerShell scanner returns:
 * { Name, DisplayName, Path, IconPath } — with Path being `desktop:<id>`, which the launch
 * ladder and the icon pipeline both understand.
 */
function listDesktopApps() {
  const apps = [];
  const seen = new Set();
  const nameFilter = /Help|Feedback|Contact|Support|Manual/i;
  for (const dir of applicationDirs()) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (_) {
      continue;
    }
    for (const e of entries) {
      if (!e.isFile() || !e.name.toLowerCase().endsWith(".desktop")) continue;
      const id = e.name.replace(/\.desktop$/i, "");
      if (seen.has(id)) continue;
      const file = path.join(dir, e.name);
      const entry = parseDesktopFile(file);
      if (!entry || entry.hidden || !entry.name || nameFilter.test(entry.name)) continue;
      seen.add(id);
      apps.push({
        Name: entry.name,
        DisplayName: entry.name,
        Path: APPS_SCHEME + id,
        IconPath: APPS_SCHEME + id,
      });
    }
  }
  return apps;
}

/** Icon= can be an absolute path, a theme name, or a bare pixmaps name. */
function resolveIconPath(iconValue) {
  const value = String(iconValue || "").trim();
  if (!value) return null;
  if (path.isAbsolute(value)) {
    return fs.existsSync(value) ? value : null;
  }
  const exts = [".png", ".svg", ".xpm"];
  const home = os.homedir();
  const theme = process.env.XDG_CURRENT_THEME || "";
  const iconRoots = [
    theme && path.join(home, ".icons", theme),
    theme && path.join("/usr/share/icons", theme),
    path.join(home, ".icons", "hicolor"),
    ...dataDirs().map((dir) => path.join(dir, "icons", "hicolor")),
    "/usr/share/icons/hicolor",
  ].filter(Boolean);
  const sizes = ["512x512", "256x256", "192x192", "128x128", "96x96", "72x72", "64x64", "scalable", "48x48", "32x32"];
  for (const rootDir of iconRoots) {
    for (const size of sizes) {
      for (const ext of exts) {
        const p = path.join(rootDir, size, "apps", value + ext);
        try {
          if (fs.statSync(p).isFile()) return p;
        } catch (_) {}
      }
    }
  }
  for (const ext of exts) {
    const p = path.join("/usr/share/pixmaps", value + ext);
    try {
      if (fs.statSync(p).isFile()) return p;
    } catch (_) {}
  }
  return null;
}

function readIconDataUrl(desktopId) {
  const file = findDesktopFile(desktopId);
  if (!file) return null;
  const entry = parseDesktopFile(file);
  if (!entry) return null;
  const iconPath = resolveIconPath(entry.icon);
  if (!iconPath) return null;
  try {
    const data = fs.readFileSync(iconPath);
    const ext = path.extname(iconPath).toLowerCase();
    const mime = ext === ".svg" ? "image/svg+xml" : ext === ".xpm" ? "image/x-xpixmap" : "image/png";
    return `data:${mime};base64,${data.toString("base64")}`;
  } catch (_) {
    return null;
  }
}

/**
 * Launch a desktop entry the way the shell would: `gio launch` on the file, falling back to
 * `gtk-launch` on the id. Detached — the child is the app, not ours.
 */
async function launchDesktopId(desktopId) {
  const id = String(desktopId || "").replace(new RegExp(`^${APPS_SCHEME}`), "");
  const { spawn } = require("child_process");
  const run = (cmd, args) => new Promise((resolve) => {
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    const finish = (success) => { clearTimeout(timer); resolve(success); };
    const timer = setTimeout(() => { child.kill(); finish(false); }, 5000);
    child.once("error", () => finish(false));
    child.once("exit", (code) => finish(code === 0));
  });
  const file = findDesktopFile(id);
  if (file && await run("gio", ["launch", file])) return true;
  return run("gtk-launch", [id]);
}

function findOnPath(name) {
  for (const dir of (process.env.PATH || "").split(":")) {
    if (!dir) continue;
    const file = path.join(dir, name);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      return file;
    } catch (_) {}
  }
  return null;
}

/**
 * How each terminal is told where to start and what to run. `argv` is empty for a plain window.
 * The command always travels as separate arguments, so no terminal gets to re-parse its quoting.
 */
const TERMINALS = {
  konsole: (cwd, argv) => ["--workdir", cwd, ...(argv.length ? ["-e", ...argv] : [])],
  ptyxis: (cwd, argv) => ["--new-window", `--working-directory=${cwd}`, ...(argv.length ? ["--", ...argv] : [])],
  kgx: (cwd, argv) => [`--working-directory=${cwd}`, ...(argv.length ? ["--", ...argv] : [])],
  "gnome-terminal": (cwd, argv) => [`--working-directory=${cwd}`, ...(argv.length ? ["--", ...argv] : [])],
  "xfce4-terminal": (cwd, argv) => [`--working-directory=${cwd}`, ...(argv.length ? ["-x", ...argv] : [])],
  "mate-terminal": (cwd, argv) => [`--working-directory=${cwd}`, ...(argv.length ? ["-x", ...argv] : [])],
  ghostty: (cwd, argv) => [`--working-directory=${cwd}`, ...(argv.length ? ["-e", ...argv] : [])],
  kitty: (cwd, argv) => ["--directory", cwd, ...argv],
  alacritty: (cwd, argv) => ["--working-directory", cwd, ...(argv.length ? ["-e", ...argv] : [])],
  foot: (cwd, argv) => [`--working-directory=${cwd}`, ...argv],
  wezterm: (cwd, argv) => ["start", "--cwd", cwd, ...(argv.length ? ["--", ...argv] : [])],
  "x-terminal-emulator": (_cwd, argv) => (argv.length ? ["-e", ...argv] : []),
  xterm: (_cwd, argv) => (argv.length ? ["-e", ...argv] : []),
};

/** The terminal a desktop ships with, tried before the rest of the list. */
const DESKTOP_TERMINALS = [
  [/kde/i, ["konsole"]],
  [/gnome|unity/i, ["ptyxis", "kgx", "gnome-terminal"]],
  [/xfce/i, ["xfce4-terminal"]],
  [/mate/i, ["mate-terminal"]],
];

/** `$TERMINAL` if we know how to drive it, then the desktop's own, then whatever is installed. */
function detectTerminal() {
  const desktop = process.env.XDG_CURRENT_DESKTOP || "";
  const names = [
    path.basename(process.env.TERMINAL || ""),
    ...DESKTOP_TERMINALS.filter(([match]) => match.test(desktop)).flatMap(([, own]) => own),
    ...Object.keys(TERMINALS),
  ];
  return names.find((name) => Object.hasOwn(TERMINALS, name) && findOnPath(name)) || null;
}

/** The user's own shell, so a typed line means what it means in their terminal. */
function userShell() {
  const shell = process.env.SHELL || "";
  return path.isAbsolute(shell) && fs.existsSync(shell) ? shell : "/bin/sh";
}

/**
 * Open a terminal in `cwd`, optionally running `line`, and leave a shell behind so the output can
 * be read. Resolves once the terminal has started, or rejects with why it did not.
 */
function openTerminal(cwd, line = "") {
  const { spawn } = require("child_process");
  const terminal = detectTerminal();
  if (!terminal) {
    const error = new Error("No terminal found. Install one, or set $TERMINAL.");
    error.code = "ENOENT";
    return Promise.reject(error);
  }
  const shell = userShell();
  const argv = line.trim() ? [shell, "-c", `${line}\nexec "${shell}"`] : [];
  return new Promise((resolve, reject) => {
    const child = spawn(terminal, TERMINALS[terminal](cwd, argv), { cwd, detached: true, stdio: "ignore" });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve(terminal);
    });
  });
}

/**
 * The command line behind a desktop entry, without the `%f`-style placeholders. Used to hand an
 * editor a folder: `gio launch` has no way to add the new-window flags or arguments we need.
 */
function desktopExec(desktopId) {
  const id = String(desktopId || "").replace(new RegExp(`^${APPS_SCHEME}`), "");
  const file = findDesktopFile(id);
  const exec = file ? parseDesktopFile(file)?.exec : "";
  return String(exec || "").replace(/@@u?/g, "").replace(/%%/g, "\0").replace(/\s*%[a-zA-Z]/g, "").replace(/\0/g, "%")
    .replace(/\s{2,}/g, " ").trim();
}

/** One argument for `/bin/sh`. Double quotes when they are enough: the wheel reads paths back out of them. */
function quoteShellArg(value) {
  const text = String(value);
  return /["$`\\!\n]/.test(text) ? `'${text.replace(/'/g, "'\\''")}'` : `"${text}"`;
}

/** Where VS Code-family editors keep their profiles, Flatpak ones included. */
function configRoots() {
  const home = os.homedir();
  const roots = [process.env.XDG_CONFIG_HOME || path.join(home, ".config")];
  const flatpaks = path.join(home, ".var", "app");
  try {
    for (const entry of fs.readdirSync(flatpaks)) roots.push(path.join(flatpaks, entry, "config"));
  } catch (_) {}
  return roots;
}

module.exports = {
  APPS_SCHEME,
  applicationDirs,
  findDesktopFile,
  parseDesktopFile,
  listDesktopApps,
  resolveIconPath,
  readIconDataUrl,
  launchDesktopId,
  detectTerminal,
  openTerminal,
  userShell,
  desktopExec,
  quoteShellArg,
  configRoots,
};
