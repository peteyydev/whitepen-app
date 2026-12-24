<p align="center"><img src="icon/light.png" width="96" height="96" alt=""></p>
<h1 align="center">Whitepen</h1>
<p align="center">Draw and write in white on blueprint paper. Free, for Mac and Windows.</p>
<p align="center">
  <a href="https://github.com/peteyydev/whitepen-app/releases/latest/download/Whitepen-Mac.dmg"><b>Download for Mac</b></a> ·
  <a href="https://github.com/peteyydev/whitepen-app/releases/latest/download/Whitepen-Windows.exe"><b>Download for Windows</b></a>
</p>

![The Whitepen app, with a treehouse drawn in white on blueprint paper](.github/whitepen.png)

Whitepen gives you a big sheet of deep blue paper and one white pen. Sketch an idea, take notes, or mark up a PDF, and it looks like a real plan.

## What it does

- **Straightens rough shapes.** Draw a box by hand, hold the pen still for a moment, and it becomes a true one. Circles, diamonds, lines and arrows too.
- **Writes neatly for you.** Type anywhere on the sheet and it comes out in a drafting hand.
- **Takes quick notes.** Press three keys in any app, type the thought, and it's saved as a sheet.
- **Draws over PDFs.** Each page becomes a sheet you can write on. Photos and Excalidraw drawings work too.
- **Starts from a layout.** A week plan, a floor plan, a storyboard and more.
- **Sends to anyone.** Save a sheet or a whole folder as a PDF or a picture.

The paper comes in nine colours. The pen is always white, except on white paper, where it turns blue.

## Install

### Mac

Open `Whitepen-Mac.dmg` and drag Whitepen into Applications. It needs macOS 13 or later, and works on both Apple and Intel Macs.

### Windows

Run `Whitepen-Windows.exe`. It needs 64-bit Windows 10 or later.

**Windows will probably say "Windows protected your PC".** It shows that for apps that haven't paid for a signing certificate, and Whitepen hasn't yet. If you downloaded it from this page, press **More info**, then **Run anyway**.

Want to be sure it's the real one? Each release has a `SHA256SUMS.txt`. Run this in PowerShell, in the folder you downloaded to, and check the long code matches (capital letters don't matter):

```powershell
Get-FileHash Whitepen-Windows.exe
```

The Windows app is built by GitHub from the code you see here, and you can read [exactly how](.github/workflows/windows.yml).

One thing is Mac only for now: finding words inside scanned pages and photos. It uses a reader that comes with macOS.

## Your drawings are yours

Everything is saved in an ordinary folder on your computer. There's no account and no tracking. Whitepen only goes online to look for a new version, or to send feedback when you press Send.

## Run it from the code

You need [Node](https://nodejs.org) 22 or later. On a Mac you also need Apple's command line tools (`xcode-select --install`), which build the part that reads scanned pages.

```sh
git clone https://github.com/peteyydev/whitepen-app.git
cd whitepen-app
npm install
npm start
```

| Command | What it does |
| --- | --- |
| `npm start` | Opens the app. It keeps its folders away from your real ones |
| `npm test` | Checks the types, then drives the real app from start to finish |
| `npm run pack` | Builds the app for your own computer, in `out/app` |

## Help out

Found a bug or got an idea? [Open an issue](https://github.com/peteyydev/whitepen-app/issues/new/choose). If you'd like to change the code, read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Licence

The code is under the [MIT License](LICENSE). The Whitepen name, logo and icons aren't part of that, so please use your own if you put out your own version. [The short rules are here](TRADEMARK.md). Whitepen also uses [other people's work](THIRD_PARTY_NOTICES.md).

Made by Petey.
