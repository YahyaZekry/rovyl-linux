# Rust plan

> Part of Rovyl/.project-knowledge/ | Written: 2026-12-25
> Status: **planned, not started.** Do not begin without the maintainer's go-ahead.
> The README announces it as "coming soon" at the maintainer's request (2026-12-31), without a date.

## Why

| | Electron today (measured 2026-12-25, KDE Wayland, Plasma 6.8) | What Rust changes |
|---|---|---|
| Installed size | 311 MB | A small fraction of it, but only once Electron is gone completely |
| Wheel appears after | 41-189 ms (last 8 opens in the log) | No browser window to wake up; should be faster and steadier |
| Idle memory | about 41 MB PSS, possibly after swapping | Lower, but this is the weakest reason |
| Fullscreen apps, taskbar entry | Cannot draw over some games; an entry shows while open | A layer-shell surface solves both |
| Glass | Transparent, no blur | Real blur where the compositor offers it |

The last two come from drawing a native surface, not from the language.

## What upstream's Rust app gives us

`upstream/main` (2.x) is about 52,600 lines of Rust, GPL-3.0-or-later like this project, so code may be
reused with credit. 47 of its 83 files touch Windows APIs. Drawing, windows, input and sound are Direct2D
and Win32 and cannot be ported line by line.

- **Worth reading or reusing:** config model and normalizing (`src/config/`), aiming maths
  (`src/wheel/sectors.rs`), wheel state (`src/wheel/state.rs`), Lucide icon data (`src/gfx/lucide*.rs`), i18n.
- **Write new:** `src/gfx` drawing, `src/win`, `src/input`, most of `src/sys`, `src/launch`, `src/icons`.

## Desktop support for the native wheel

| Desktop | Window | Blur (`ext-background-effect-v1`) |
|---|---|---|
| KDE Plasma 6, Hyprland, niri, COSMIC | `wlr-layer-shell` | yes |
| Sway, river, labwc, Wayfire | `wlr-layer-shell` | no |
| GNOME (Wayland) | no layer-shell; try an XWayland override-redirect window, else a normal window | protocol listed for Mutter 51, needs a check |
| X11 | override-redirect window | depends on the compositor |

Source: compositor tables on wayland.app, read 2026-12-25. Detect the protocol at run time, never the
desktop's name. Layer-shell does not reveal the pointer position by itself: keep the KWin query, and find
out in phase 1 whether a full-screen surface receives a `wl_pointer.enter` early enough elsewhere.

## Phases

Each phase ends with something usable and a decision. Stopping after any of them is fine.

1. **Prototype wheel, KDE Wayland only.** A separate `rovyl-wheel` program: reads the existing
   `~/.config/Rovyl/config-v2.json` without writing it, draws the wheel with themes, shapes, labels and
   icons, aims, prints the chosen shortcut. Nothing in the installed app changes.
   *Go on only if* it opens clearly faster than Electron over 50 opens on the same machine, stays above a
   fullscreen window, shows no taskbar entry, and looks the same next to the current wheel.
2. **Wheel replaces the Electron overlay, opt-in.** Electron keeps settings, tray and launching, and talks to
   `rovyl-wheel` over a pipe the way it already does with the C helper. Add workspaces, docks, sound, keyboard
   aiming, X11 and the GNOME fallback. The Electron wheel stays as the fallback.
3. **Rust daemon.** Move the gesture helper (`rovyl-helper.c`), global shortcuts, launching, tray and
   persistence. Electron now opens only for Settings, so nothing of it runs while idle.
4. **Settings in Rust.** The largest part: Settings alone is 6,600 lines of TSX, in eight languages. Choose
   the toolkit then, and check Arabic right-to-left before choosing. Electron is removed and the download gets small.

## Starting choices for phase 1

- Surface: `smithay-client-toolkit` (layer-shell, has a working example).
- Drawing: software with `tiny-skia` first; the wheel is one small surface. Move to the GPU only if animation is
  not smooth at 4K.
- Text: `cosmic-text`, for Arabic shaping and fallback fonts.
- These are proposals; confirm versions and maintenance state when the work starts.

## Rules

- `config-v2.json` stays compatible in both directions until phase 4, so going back is always possible.
- The behaviour in `systems.md` and `history.md` is the specification, above all the middle-click timing.
- Reuse the existing smoke tests' cases (`radial-sectors`, `wheel-look`, `x11-gesture`) against the Rust code.
- Keep releasing the Electron version, fixes included, until its replacement is the default.

## Main risks

- Two wheels to maintain during phases 2 and 3.
- Raster and SVG app icons: Chromium loads every format today; the Rust side needs its own loaders.
- GNOME may never match KDE. Say so in the README instead of promising it.
