/* The one people download, and the one an older copy turns itself into. `npm run dist`, on a Mac for the Mac one and on Windows for the Windows one. `npm run pack` is the quick one, for trying on this computer only.
   Everything it makes is in out/app. How a version goes out is in RELEASING.md. */
import { build, Platform, Arch } from 'electron-builder';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { UPDATES } from './electron/where.mjs';

const MAC = process.platform === 'darwin', { version } = JSON.parse(readFileSync('package.json', 'utf8')), [head, ...rest] = readFileSync('news.md', 'utf8').trim().split('\n');
/* What is new is part of a version, so one can't go out with the last one's. */
if (head.trim() !== `# ${version}`) { console.error(`news.md is about “${head.replace(/^#\s*/, '')}”, and this is ${version}. Write what is new first.`); process.exit(1); }
if (UPDATES && !/^https:\/\//.test(UPDATES)) { console.error('Updates have to come from an https address.'); process.exit(1); }
const E = process.env, checked = !!(E.APPLE_KEYCHAIN_PROFILE || (E.APPLE_API_KEY && E.APPLE_API_KEY_ID && E.APPLE_API_ISSUER) || (E.APPLE_ID && E.APPLE_APP_SPECIFIC_PASSWORD && E.APPLE_TEAM_ID));

/* On top of what is in package.json. One Mac app runs on both kinds of Mac. */
const made = await build({ targets: MAC ? Platform.MAC.createTarget(['dmg', 'zip'], Arch.universal) : Platform.WINDOWS.createTarget(['nsis'], Arch.x64), publish: 'never', config: { forceCodeSigning: MAC, ...(MAC && { mac: { hardenedRuntime: true, entitlements: 'whitepen.entitlements', entitlementsInherit: 'whitepen.entitlements', notarize: checked } }), releaseInfo: { releaseNotes: rest.join('\n').trim() }, publish: UPDATES ? { provider: 'generic', url: UPDATES } : null } });
if (MAC) {
  /* A Mac only takes a new version signed by the same people as the old one, so one signed by nobody must never go out. */
  const dir = 'out/app/mac-universal', app = readdirSync(dir).find((n) => n.endsWith('.app')), who = spawnSync('codesign', ['-dvv', `${dir}/${app}`], { encoding: 'utf8' }).stderr;
  if (!made.length || !/^Authority=Developer ID Application: /m.test(who)) { console.error('It isn’t signed with your Developer ID. Don’t send this one out.'); process.exit(1); }
}
console.log(`\nWhitepen ${version} is in out/app.`);
if (MAC && !checked) console.log('Apple has not checked it, so other Macs will refuse to open it. Give this APPLE_KEYCHAIN_PROFILE.');
if (!MAC) console.log('It isn’t signed, so Windows warns people the first time they open it.');
if (!UPDATES) console.log('It will not update itself. There is no address in electron/where.mjs yet.');
