# Security

Found a way to make Whitepen do something it shouldn't? Please tell me privately first, so it can be fixed before everyone knows.

Go to the **Security** tab of this repository and press **Report a vulnerability**. Say what you did, what happened, and which version you have (it's under About).

Fixes go into the newest version, so please check you have it first.

## What Whitepen does and doesn't do

- Your drawings are ordinary files on your computer. There's no account and nothing is uploaded.
- It goes online for two things only: to look for a new version, and to send feedback when you press Send. Both addresses are in [`electron/where.mjs`](./electron/where.mjs).
- The window can't reach your files or the internet directly. It has to ask, through the short list in [`electron/preload.cjs`](./electron/preload.cjs).
- The Mac app is signed and checked by Apple. The Windows app isn't signed yet.
