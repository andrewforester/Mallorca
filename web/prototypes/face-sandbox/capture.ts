import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createServer } from 'vite';

interface Case {
  name: string;
  character?: string;
  emotions?: Record<string, number>;
  mood?: [number, number, number];
  mask?: number | 'own';
}

const PORT = Number(process.env.FACE_PORT ?? 5182);
const SETTLE_MS = Number(process.env.FACE_SETTLE_MS ?? 3500);
const [casesFile, outArg] = process.argv.slice(2);
if (casesFile === undefined) {
  console.error('usage: npm run face:check -- <cases.json> [out dir]');
  process.exit(1);
}
const OUT = resolve(outArg ?? `${tmpdir()}/face-check`);
const slug = (s: string): string => s.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

function withRest(cases: readonly Case[]): Case[] {
  const characters = [...new Set(cases.map((c) => c.character ?? 'mallorca'))];
  const rest = characters
    .filter((ch) => !cases.some((c) => (c.character ?? 'mallorca') === ch && !c.emotions))
    .map((ch) => ({ name: `${ch} at rest`, character: ch }));
  return [...rest, ...cases];
}

function queryOf(c: Case): string {
  const q = new URLSearchParams();
  if (c.character) q.set('character', c.character);
  if (c.emotions) {
    q.set(
      'emotions',
      Object.entries(c.emotions)
        .map(([e, v]) => `${e}:${v}`)
        .join(','),
    );
  }
  if (c.mood) q.set('mood', c.mood.join(','));
  if (c.mask !== undefined) q.set('mask', String(c.mask));
  return q.toString();
}

const FRAMES = 3;
const FRAME_GAP_MS = 700;

interface Shot {
  c: Case;
  files: string[];
  pngs: Buffer[];
  readout: string;
}

async function shoot(page: Page, base: string, c: Case, i: number): Promise<Shot> {
  await page.goto(`${base}prototypes/face-sandbox/?${queryOf(c)}`);
  await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 120_000 });
  await page.waitForTimeout(SETTLE_MS);
  const box = (await page.locator('#stage').boundingBox())!;
  const side = Math.min(box.width * 0.5, box.height * 0.62);
  const clip = { x: box.x + (box.width - side) / 2, y: box.y, width: side, height: side };
  const files: string[] = [];
  const pngs: Buffer[] = [];
  for (let k = 0; k < FRAMES; k += 1) {
    if (k > 0) await page.waitForTimeout(FRAME_GAP_MS);
    const file = `${String(i).padStart(2, '0')}-${slug(c.name)}-${k + 1}.png`;
    const png = await page.screenshot({ type: 'png', clip });
    writeFileSync(resolve(OUT, file), png);
    files.push(file);
    pngs.push(png);
  }
  const readout = (await page.locator('#readout').textContent()) ?? '';
  return { c, files, pngs, readout };
}

const captionOf = (c: Case): string => {
  const levels = Object.entries(c.emotions ?? {})
    .map(([e, v]) => `${e} ${v}`)
    .join('<br>');
  const mood = c.mood ? `<br>mood ${c.mood.join(' ')}` : '';
  const mask = c.mask !== undefined ? `<br>mask ${c.mask}` : '';
  return `<b>${c.name}</b><br>${levels || 'no emotions'}${mood}${mask}`;
};

function sheetHtml(shots: readonly Shot[]): string {
  const rows = shots.map(({ c, pngs }) => {
    const images = pngs.map((png) => `<img src="data:image/png;base64,${png.toString('base64')}">`);
    return `<div class="row"><p>${captionOf(c)}</p>${images.join('')}</div>`;
  });
  const css =
    'body{margin:0;background:#fff;font:15px sans-serif}.row{display:grid;grid-template-columns:220px repeat(3,300px);gap:6px;padding:6px 8px;align-items:start}p{margin:4px 0}img{width:300px;display:block}';
  return `<!doctype html><style>${css}</style>${rows.join('')}`;
}

async function main(): Promise<void> {
  const cases = withRest(JSON.parse(readFileSync(casesFile!, 'utf8')) as Case[]);
  mkdirSync(OUT, { recursive: true });
  const server = await createServer({
    server: { port: PORT, strictPort: true, hmr: false, watch: null },
    logLevel: 'error',
  });
  await server.listen();
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1400, height: 1000 },
      deviceScaleFactor: 2,
    });
    const shots = [];
    for (const [i, c] of cases.entries())
      shots.push(await shoot(page, `http://localhost:${PORT}/`, c, i));
    const report = shots
      .map(({ c, files, readout }) => `## ${c.name} (${files.join(', ')})\n${readout}`)
      .join('\n\n');
    writeFileSync(resolve(OUT, 'readout.txt'), report);
    const sheet = await browser.newPage({ viewport: { width: 1180, height: 100 } });
    await sheet.setContent(sheetHtml(shots));
    await sheet.screenshot({ path: resolve(OUT, 'sheet.png'), fullPage: true });
    console.log(report);
    console.log(`\nsheet: ${resolve(OUT, 'sheet.png')}`);
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();
