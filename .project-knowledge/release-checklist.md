# Release checklist

> Updated: 2026-12-31. v1.20.2 is published on GitHub and the AUR.

## Release notes

- Area aiming works across the monitor; KDE Wayland Near mouse placement uses compositor coordinates.
- Settings rows are clickable, scrollbar layout stays stable, and optional wheel sounds have a volume control.
- Multi-monitor, fractional and mixed scaling remain untested; see the README checklist.

- Normal manual launches and login startup stay in the tray. Repeated launches leave the running window state unchanged.
- Settings opens through an explicit Settings action; its reveal waits for window initialization so early requests are not lost. First-install onboarding remains unchanged.
- Desktop launches check launcher exit status, try gtk-launch when gio fails, and recover from a stuck launcher after five seconds.
- Linux mouse-trigger settings offer Wheel, Mouse 4, and Mouse 5. Unsupported saved modifier/button bindings are left intact but disabled instead of silently becoming another button.
- Changing trigger timing preserves the selected binding and its supported gesture mode.

Maintenance: upstream updates now generate a review report instead of automatically merging the Windows-native rewrite. This fork remains a Linux Electron app.

## Previous code CI status (2026-11-11)

For code commit `f90ce7a`, local build/tests/package checks passed and the user confirmed
the fix on the current desktop. Hosted Tests, Linux builds and Container image failed
while downloading system dependencies because package servers could not be resolved
(`security.ubuntu.com` / `archive.ubuntu.com`); these runs did not reach code validation.
Failed jobs were retried once; results remain pending. Wayland E2E was still running
when checked. The older successful run links below do not verify this latest commit.

## v1.20.2 publication (2026-12-31)

- [x] [Linux builds](https://github.com/YahyaZekry/rovyl-linux/actions/runs/52872000002), the container image and [AUR publish](https://github.com/YahyaZekry/rovyl-linux/actions/runs/52872620496) passed.
- [x] AUR commit `363eeed` is 1.20.2-1; built from the AUR with makepkg, checksum passed.
- [x] TwinDesk cause confirmed by the maintainer: with the old Rovyl closed on the receiving PC, clicks no longer jump back.
- [x] The same check with 1.20.2 running on that PC: the maintainer reports it works.

## v1.20.1 publication (2026-12-25)

- [x] [Linux builds](https://github.com/YahyaZekry/rovyl-linux/actions/runs/51764138882) passed, including rpm installs on Fedora and openSUSE Tumbleweed; [AUR publish](https://github.com/YahyaZekry/rovyl-linux/actions/runs/51764678095) and the container image passed.
- [x] One AppImage, four deb files, one rpm. AUR commit `6d12f8d` is 1.20.1-1; built from the AUR with makepkg, checksum passed.
- [ ] The rpm on a real desktop: issue #7.

## v1.20.0 publication (2026-12-25)

- [x] First release made by `release.yml`: [Linux builds](https://github.com/YahyaZekry/rovyl-linux/actions/runs/51756101954) and [AUR publish](https://github.com/YahyaZekry/rovyl-linux/actions/runs/51756614812) passed; container image published.
- [x] One AppImage and four deb files. AUR commit `0f09a71` is 1.20.0-1 with SHA-256 `3f04fe86471dc2413128d20807419f839100714b918845af3e145edd0c1f43b9`.
- [x] Chaotic-AUR #4539 checked: still open and untriaged. Nothing to update there; it follows the AUR once accepted.
- [ ] Reports from other desktops, several monitors and scaling: issue #7.

## v1.17.2 publication (2026-11-14)

- [x] [Tests](https://github.com/YahyaZekry/rovyl-linux/actions/runs/43608282390), [tagged Linux builds](https://github.com/YahyaZekry/rovyl-linux/actions/runs/43608423630), and [AUR publish](https://github.com/YahyaZekry/rovyl-linux/actions/runs/43608721751) passed.
- [x] GitHub release has one AppImage and four distro-specific deb files; its AppImage SHA-256 `af379a84d429b57aba3921720cb6b5a8615c819f5c4ca08810b1297416898606` matches the AUR PKGBUILD. AUR RPC reports 1.17.2-1. GitLab tag points to matching source content.
- [ ] Retest the actual onboarding dialog and normal-user launch on the affected machine. Multi-monitor/scaling remain untested.


The first-run dialog used an undefined spacing token, an out-of-scope titlebar token and a button selector scoped to another subtree. These caused missing padding, clipping and default button styling. The layer now gets a titlebar fallback and theme, the dialog fits/scrolls in short windows with its action visible, and the shared button style applies. Browser previews passed for dark/light themes and a short viewport. AUR packaging disables unnecessary strip/debug processing for prebuilt binaries; an actual makepkg build completed without the reported gdb-index errors. The app shows its upstream version; the AUR `-2` suffix is the package revision. v1.17.2 is published on GitHub and AUR (1.17.2-1); the affected machine's retest is pending.

## v1.17.1 publication (2026-11-13)

- [x] User confirmed quiet startup and the current desktop behavior.
- [x] [GitHub Tests](https://github.com/YahyaZekry/rovyl-linux/actions/runs/43450329952) and [tagged Linux builds](https://github.com/YahyaZekry/rovyl-linux/actions/runs/43451197046) passed; the release has one AppImage and four distro-specific deb files.
- [x] [GitHub release v1.17.1](https://github.com/YahyaZekry/rovyl-linux/releases/tag/v1.17.1) published with display-test limitations in the release notes.
- [x] [AUR publish job](https://github.com/YahyaZekry/rovyl-linux/actions/runs/43451858757) pushed commit `841d814`; the AUR PKGBUILD shows 1.17.1 and its SHA-256 matches the published AppImage. The RPC index initially still returned 1.17.0 immediately after publication.
- [ ] [Chaotic-AUR request #4539](https://github.com/chaotic-aur/packages/issues/4539) remains open and needs triage; no acceptance is claimed.
- [x] AUR permission repair revision `1.17.1-2` published as AUR commit `7a50535`; built the actual package with makepkg and verified archive modes. The AUR RPC index initially still showed `1.17.1-1`; launch on the affected machine remains to be tested.
- Multi-monitor, fractional scaling and mixed scaling remain untested.

## Verified

- [x] Local production build, regression checks, and AppImage packaging.
- [x] Packaged main process and Linux launcher match checked source; updated AppImage installed atomically with backups. The latest build was restarted cleanly and its live main/helper were verified against source.
- [x] [GitHub test suite](https://github.com/YahyaZekry/rovyl-linux/actions/runs/42904366057).
- [x] [Linux packages: AppImage, Debian 12/13, Ubuntu 22.04/24.04](https://github.com/YahyaZekry/rovyl-linux/actions/runs/42804378614).
- [x] [Isolated gestures and visible Settings on a cold manual Wayland launch](https://github.com/YahyaZekry/rovyl-linux/actions/runs/42904366011). The test now requires the native Settings-on-screen event; its captured screenshot was inspected and shows Settings. The earlier black idle screenshot did not cover this behavior.
- [x] [Read-only upstream report generated and downloaded](https://github.com/YahyaZekry/rovyl-linux/actions/runs/42803749588).

- [x] User confirmed the latest Near mouse placement/Area fix on the current KDE Wayland desktop (2026-11-11); this does not verify additional monitors or scaling combinations.

## Remaining acceptance

- [ ] Multiple monitors: screen selection, Near mouse placement, edges and Area selection on each monitor.
- [ ] Fractional scaling (125% / 150%, where supported) and mixed scaling across monitors: placement, clipping and Area selection.

- [x] User confirmed quiet startup on their desktop (2026-11-13).
- [ ] Launch Rovyl manually, including while already running: no Settings window opens.
- [ ] Choose Open Settings from the tray: Settings opens with working controls.
- [ ] Close Settings and confirm the normal mouse/hotkey wheel still opens, launches a shortcut, and dismisses.

On 2026-11-10 the user explicitly corrected the intended behavior: manual launches must also stay quiet. Removed the automatic Settings opening from initial renderer state and duplicate-instance handling. Startup regressions and full build/AppImage packaging pass; corrected AppImage installed with backup. The explicit Settings reveal guard remains. Real desktop acceptance remains pending; no release tag created.

## Publish after acceptance

1. Bump in the pull request with `npm version minor --no-git-tag-version` (or `patch`); Tests fail if this is forgotten.
2. With Tests green on `main`, run `gh workflow run release.yml` (`-f dry_run=true` only checks).
3. Verify the release assets and the AUR publish run; confirm the AUR version and checksum.
4. GitLab contents are synchronized through the connected GitLab (Beta) account; verify matching file trees after each connector sync. Main commit IDs differ because GitLab creates its own sync commit. Terminal Git push access remains unavailable; no additional key setup is needed for connector-based updates.

## Upstream integration scope

The 73 incoming upstream commits were not merged. The scheduled workflow was changed to review reports after upstream replaced Electron with a Windows-native Rust application. Twenty-eight commits remain on the last compatible Electron-era line through 1.19 (including version/website changes). Selected settings polish and optional sound changes are now ported from five Electron commits (2026-11-11); immediate dismissal was skipped by user choice. KDE pointer placement now uses compositor coordinates and was user-confirmed on the current desktop; multiple monitors, fractional scaling and mixed scaling remain untested; do not report the upstream merge conflicts as resolved by a completed merge.
