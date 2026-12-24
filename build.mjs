/* The page the window shows: one html, one script, one stylesheet, and nothing from the internet. */
import { build } from 'esbuild';
import { cpSync, mkdirSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
rmSync('out/page', { recursive: true, force: true }); mkdirSync('out/page', { recursive: true });
await build({ entryPoints: { app: 'src/main.js' }, bundle: true, outdir: 'out/page', format: 'esm', minify: true, external: ['./pdf/*'], target: 'chrome140', loader: { '.woff2': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.svg': 'text', '.md': 'text' }, logLevel: 'warning' });
/* What reads PDFs, with the letters and pictures some of them need. It is kept apart, so opening Whitepen never waits for it. */
const PDF = 'node_modules/pdfjs-dist', skip = /quickjs|nowasm/i; mkdirSync('out/page/pdf');
for (const n of ['LICENSE', 'build/pdf.min.mjs', 'build/pdf.worker.min.mjs']) cpSync(`${PDF}/${n}`, `out/page/pdf/${n.replace('build/', '')}`);
for (const n of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cpSync(`${PDF}/${n}`, `out/page/pdf/${n}`, { recursive: true, filter: (f) => !skip.test(f) });
writeFileSync('out/page/index.html', `<!doctype html>
<html lang="en" data-ground="print">
<head>
<meta charset="utf-8">
<title>Whitepen</title>
<link rel="stylesheet" href="app.css">
</head>
<body><div id="stage"></div><script type="module" src="app.js"></script></body>
</html>
`);
/* What reads scans, for either kind of Mac. Only made again when it has changed. Windows has no reader of its own, so there it is left out. */
const at = (f) => statSync(f, { throwIfNoEntry: false })?.mtimeMs || 0, READ = 'out/reader/whitepen-read';
if (process.platform === 'darwin' && at(READ) < at('reader/read.swift')) {
  mkdirSync('out/reader', { recursive: true }); const each = ['arm64', 'x86_64'].map((a) => { const to = `out/reader-${a}`; execFileSync('swiftc', ['-O', '-target', `${a}-apple-macos13.0`, 'reader/read.swift', '-o', to], { stdio: 'inherit' }); return to; });
  execFileSync('lipo', ['-create', ...each, '-output', READ]); each.forEach((f) => rmSync(f));
}
