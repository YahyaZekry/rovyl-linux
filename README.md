<div align="center">

# Rovyl for Linux

**One gesture. Any destination.**

A radial launcher for the Linux desktop. Press a mouse button, aim, and your app, folder, site or command opens.

[![Release](https://img.shields.io/github/v/release/YahyaZekry/rovyl-linux?style=flat-square&color=fcc624)](https://github.com/YahyaZekry/rovyl-linux/releases/latest)
[![AUR](https://img.shields.io/aur/version/rovyl-bin?style=flat-square&logo=archlinux&logoColor=white&color=1793d1)](https://aur.archlinux.org/packages/rovyl-bin)
[![Tests](https://img.shields.io/github/actions/workflow/status/YahyaZekry/rovyl-linux/tests.yml?branch=main&style=flat-square&label=tests)](https://github.com/YahyaZekry/rovyl-linux/actions/workflows/tests.yml)
![Wayland and X11](https://img.shields.io/badge/Wayland%20%2B%20X11-Linux-fcc624?style=flat-square&logo=linux&logoColor=black)
[![License](https://img.shields.io/badge/license-GPL--3.0-6e7681?style=flat-square)](LICENSE)

<img src="docs/media/wheel.gif" alt="The wheel opens, a beam follows the pointer around the shortcuts, and scrolling switches to another workspace" width="760">

[Install](#install) · [Themes](#make-it-yours) · [Desktop support](#desktop-support) · [Middle click](#your-middle-click-still-works) · [Testers wanted](#testers-wanted) · [Coming soon](#coming-soon-rust) · [Build](#building)

<a href="https://buymeacoffee.com/YahyaZekry"><img src="https://img.shields.io/badge/Buy%20me%20a%20coffee-ffdd00?style=for-the-badge&logo=buymeacoffee&logoColor=black" alt="Buy me a coffee"></a>

</div>

## How it works

<div align="center"><img src="docs/media/gesture.svg" alt="Press, aim, go" width="760"></div>

- **Anything on the wheel:** apps (Flatpak and Snap included), folders, files, websites, and commands that run in your own shell and terminal.
- **Workspaces:** separate wheels for work, play or a project. Scroll or press a number to switch.
- **Recent folders:** open a recent project straight from the wheel in VS Code-style editors.
- **Docks:** optional strips with your icons, or the clock, battery, network and volume.
- **Quiet:** it starts in the tray, and can stay out of the way of fullscreen apps and games.
- **Eight languages:** English, Arabic, Chinese, German, Japanese, Portuguese, Russian and Spanish. The workspace editor is still partly in English.

## Make it yours

Pick a theme, or set the tile, icon and highlight colors yourself. A live preview in **Settings → Appearance** shows every change. Themes need Rovyl 1.20 or newer.

<div align="center"><img src="docs/media/themes.png" alt="Six wheel themes: Classic, Nord, Catppuccin, Dracula, Gruvbox and Light" width="860"></div>

Change the shape of the tiles, make them see-through, give a shortcut its own color, or let each workspace light up in a different one.

<div align="center"><img src="docs/media/styles.png" alt="Glass, round and hexagon tiles, a color per shortcut, a gradient highlight, and a highlight taken from the workspace" width="860"></div>

<table>
<tr>
<td><img src="docs/media/workspaces.png" alt="Workspaces page in Settings"></td>
<td><img src="docs/media/settings.png" alt="Appearance page in Settings with a live preview"></td>
</tr>
</table>

## Install

**Arch and derivatives**, from the [AUR](https://aur.archlinux.org/packages/rovyl-bin):

```bash
paru -S rovyl-bin
```

**Debian and Ubuntu:** download the `.deb` for your version from the [latest release](https://github.com/YahyaZekry/rovyl-linux/releases/latest), then:

```bash
sudo apt install ./Rovyl-*.deb
```

**Fedora and openSUSE:** download the `.rpm` from the same page, then:

```bash
sudo dnf install ./Rovyl-*.rpm                              # Fedora
sudo zypper install --allow-unsigned-rpm ./Rovyl-*.rpm      # openSUSE
```

**Any other distro**, with the AppImage from the same page:

```bash
chmod +x Rovyl-*.AppImage
./Rovyl-*.AppImage
```

**On Wayland, one more step.** The gesture helper reads your mouse from the kernel, so your user has to be in the `input` group. This lets programs you run read your input devices. Log out and back in afterwards:

```bash
sudo usermod -aG input $USER
```

If no window ever appears, your kernel may be blocking Electron's sandbox. Start Rovyl with `ELECTRON_DISABLE_SANDBOX=1`. Alpine and other musl systems are not supported yet ([#3](https://github.com/YahyaZekry/rovyl-linux/issues/3)).

## Desktop support

| | KDE Plasma (Wayland) | Other Wayland desktops | X11 |
|---|:---:|:---:|:---:|
| Mouse button and keyboard trigger | ✓ | ✓ | ✓ |
| Wheel opens at the pointer | ✓ | screen center | ✓ |
| Stays away in fullscreen apps | ✓ | – | ✓ |
| Launch without clicking | – | – | ✓ |
| Middle-button drag and autoscroll | ✓ ¹ | ✓ ¹ | – ² |

¹ While a mouse button opens the wheel, Wayland desktops show a second mouse called `rovyl-fwd-…`. Set its options there (left-handed, speed, autoscroll): that is the one in use. With only the keyboard shortcut, it does not exist.
² Use a side button or the keyboard as the trigger if you need middle-button drags.

### Testers wanted

Rovyl has only been used for real on **one setup: Garuda Linux (Arch) with KDE Plasma 6 on Wayland**. Everything else in the table comes from the code and automated tests, not from daily use.

If you run GNOME, Hyprland, Sway, Cinnamon, XFCE, X11, Fedora, Debian, Ubuntu, several monitors or fractional scaling, please try it and **[tell us how it went](https://github.com/YahyaZekry/rovyl-linux/issues/7)**. "It just works" is as useful as a bug.

On Wayland a taskbar entry shows while the wheel is open, and the wheel cannot draw over some fullscreen games. The [Wayland notes](docs/wayland-port-plan.md) explain why.

## Your middle click still works

One button cannot paste and open a menu at the same moment, so Rovyl goes by how long you press:

| Press | Result |
|---|---|
| Quick | A normal middle click: paste, close a tab, open a link |
| A little longer | The wheel opens |
| Over a second | The button goes to the app |

**Settings → Activation → Set it from your own clicks** finds the right timing from five presses. You can also open the wheel with a double-click, use a side button, or turn the mouse off and keep only the keyboard.

## Coming soon: Rust

A native Rust version of Rovyl is coming soon to Linux. The aim is a much smaller download, a wheel that appears faster, and one that can draw over fullscreen apps on desktops that allow it.

It is still being planned, so there is nothing to try yet. Until it is ready, this version keeps getting fixes and new features.

## Building

You need Node 20 or newer and the libraries for the C gesture helper. On Debian and Ubuntu:

```bash
sudo apt install build-essential libx11-dev libxtst-dev libglib2.0-dev pkg-config
```

```bash
git clone https://github.com/YahyaZekry/rovyl-linux
cd rovyl-linux
npm install
npm start         # run it
npm run dist      # AppImage and deb in build-out/
```

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) describes how the pieces fit together.

## Credits and license

A Linux port of [Rovyl](https://github.com/arshit09/rovyl), created for Windows by [Henry Cauan](https://github.com/HenryCauan/rovyl) and continued by arshit09. The Windows app has since been rewritten in Rust. This project carries on the Electron version for Linux only, as an independent project with its own releases and features. It may still borrow ideas or code from upstream where they fit Linux.

Released under the [GNU GPL v3.0](LICENSE).

If Rovyl saves you a few clicks, you can [buy me a coffee](https://buymeacoffee.com/YahyaZekry).
