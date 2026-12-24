# Putting a new version out

1. Change `version` in `package.json`, then run `npm install` so the lock file agrees.
2. Write what's new in `news.md`. The first line is the version, like `# 1.1.0`. People see this in the app.
3. Commit, then tag it and push both:

   ```sh
   git tag v1.1.0
   git push origin main v1.1.0
   ```

   GitHub tests and builds the Windows app and puts it in a **draft** release.
4. On a Mac, build the Mac app and add it to the same draft:

   ```sh
   APPLE_KEYCHAIN_PROFILE=whitepen npm run dist
   node test/app.mjs "out/app/mac-universal/Whitepen.app/Contents/MacOS/Whitepen"
   gh release upload v1.1.0 out/app/Whitepen-Mac.dmg out/app/Whitepen-Mac.zip out/app/latest-mac.yml
   ```

5. Check the draft has all six files, then publish it.

| File | Who it's for |
| --- | --- |
| `Whitepen-Mac.dmg` | People downloading it for a Mac |
| `Whitepen-Mac.zip`, `latest-mac.yml` | Macs that already have it, to update themselves |
| `Whitepen-Windows.exe` | People downloading it for Windows, and updates |
| `latest.yml` | Windows computers that already have it |
| `SHA256SUMS.txt` | Anyone who wants to check the Windows download |

The names have to stay the same. The website and the updates both look for them in the newest release.

## Once per Mac

You need a **Developer ID Application** certificate in your keychain, and Apple sign-in details saved for the check they do on every app:

```sh
xcrun notarytool store-credentials whitepen
```

## Windows signing

The Windows app isn't signed yet, so Windows shows a warning the first time. See the README.
