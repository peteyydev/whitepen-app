# Helping out

Thanks for having a look. Whitepen is a small app made by one person, so a little goes a long way.

## Found a bug?

[Open an issue](https://github.com/peteyydev/whitepen-app/issues/new/choose). Say what you did, what happened, and what you expected. A screenshot helps a lot.

## Got an idea?

Open an issue before you write any code. Whitepen stays simple on purpose, one white pen on coloured paper, so some good ideas still won't fit. It's better to find out before you've spent an evening on it.

## Sending a change

1. Fork the repository and make a branch.
2. `npm install`, then `npm start` to try it.
3. Fix one thing. Small changes get looked at sooner.
4. Run `npm test`. It checks the types, then drives the real app from start to finish. It uses folders of its own and never touches yours.
5. Open a pull request that says what changed and why. If it changes how something looks, add a before and after picture.

## Finding your way around

| Folder | What's in it |
| --- | --- |
| `src` | The page inside the window: the paper, the pen, the folders, the settings |
| `electron` | The app around it: the window, menus, files and updates |
| `reader` | The small Mac program that reads words in scans |
| `feedback` | The service that turns a feedback note into an email |
| `icon` | App icons |
| `test` | The tests, and the PDFs they use |

Comments say why something is the way it is, in plain words. Please keep that up.

By sending a change you agree it can be shared under the [MIT License](./LICENSE).
