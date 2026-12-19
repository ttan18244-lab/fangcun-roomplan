'use strict';
// node smoke.cjs <file:///.../index.html|https://.../> [result-directory]
// Isolated headless context. No installation, browser profile, or site modifications.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const [entry, folder] = process.argv.slice(2);
const started = Date.now();
const report = { ok: false, checks: [], errors: [], warnings: [] };

function localPlaywright() { return require('playwright').chromium; }

function localBrowser(chromium) {
  const locations = [process.env.CHROME_PATH, chromium.executablePath()];
  for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]) {
    if (!base) continue;
    locations.push(path.join(base, 'Google/Chrome/Application/chrome.exe'), path.join(base, 'Microsoft/Edge/Application/msedge.exe'));
  }
  const exe = locations.find(p => p && fs.existsSync(p));
  assert(exe, 'No installed Chromium browser found. Set CHROME_PATH.');
  return exe;
}

async function run() {
  assert(entry, 'Usage: node smoke.cjs <entry URL> [result directory]');
  const url = /^[a-z]:[\\/]/i.test(entry) || !/^\w+:/.test(entry) ? pathToFileURL(entry) : new URL(entry);
  assert(['file:', 'https:', 'http:'].includes(url.protocol));
  report.url = url.href;
  if (folder) fs.mkdirSync(folder, { recursive: true });
  const chromium = localPlaywright();
  const browser = await chromium.launch({
    executablePath: localBrowser(chromium), headless: true, timeout: 30000,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-background-networking', '--disable-component-update']
  });
  report.browser = browser.version();
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 }, locale: 'zh-CN', acceptDownloads: true,
      deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'no-preference'
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(18000);
    page.on('pageerror', e => report.errors.push(String(e).slice(0, 400)));
    page.on('console', msg => {
      if (!['warning', 'error'].includes(msg.type())) return;
      const message = msg.text().slice(0, 300);
      const list = msg.type() === 'error' && !/favicon\.ico/.test(msg.location().url) ? report.errors : report.warnings;
      if (list.length < 15 && !list.includes(message)) list.push(message);
    });
    page.on('response', res => {
      if (res.status() >= 400 && !/\/favicon\.ico(?:\?|$)/.test(res.url())) report.errors.push(res.status() + ' ' + res.url().slice(0, 200));
    });
    if (url.protocol === 'file:') {
      await ctx.route(/^https?:\/\//, route => route.abort('blockedbyclient'));
    }
    const el = s => page.locator(s);
    const text = async s => (await el(s).innerText()).trim();
    const click = s => el(s).click();
    const visible = s => el(s).waitFor({ state: 'visible' });
    const count = async () => Number(await text('#aCount b'));
    const shot = async name => {
      if (folder) await page.screenshot({ path: path.join(folder, name + '.jpg'), quality: 84, timeout: 15000 });
    };
    const step = async (name, fn) => {
      const t = Date.now();
      const result = { name, ok: false };
      report.checks.push(result);
      try { result.detail = await fn(); result.ok = true; }
      finally { result.ms = Date.now() - t; }
    };
    const renderInfo = async selector => {
      await visible(selector);
      const info = await el(selector).evaluate(c => {
        const gl = c.getContext('webgl2');
        return { width: c.width, height: c.height, webgl2: !!gl && !gl.isContextLost() };
      });
      assert(info.webgl2 && info.width >= 200 && info.height >= 150, '3D rendering unavailable: ' + JSON.stringify(info));
      return info;
    };

    try {
      await step('children-room', async () => {
        const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 90000 });
        assert(!response || response.ok(), 'Entry HTTP ' + response?.status());
        await el('body[data-page="layout"] #aLoading[hidden]').waitFor({state:'attached', timeout:60000});
        await visible('#aName');
        const name = await text('#aName'), area = await text('#aSize'), items = await count();
        assert.match(name, /儿童房/);
        assert.match(area, /^6(?:\.0)?\s*(?:㎡|m²)$/);
        assert.equal(items, 4);
        const canvas = await renderInfo('#atelierCanvas');
        await shot('01-layout');
        return { status: response?.status(), title: await page.title(), name, area, items, canvas };
      });
      await step('plant-placement', async () => {
        await el('#aTypes button').filter({ hasText: '其他' }).click();
        await click('#libBox [data-item="plant"]');
        const message = await text('#aMessage');
        assert.match(message, /已添加绿植/);
        assert.equal(await count(), 5);
        assert.match(await text('#aPiece'), /绿植/);
        await shot('02-plant');
        return { message, items: 5 };
      });
      await step('second-bed-clearance', async () => {
        await el('#aTypes button').filter({ hasText: '儿童房' }).click();
        await click('#libBox [data-item="bedKids"]');
        const message = await text('#aMessage');
        assert.match(message, /没有合适的空位|放不下|空间不足/);
        assert.equal(await count(), 5);
        await click('#editUndo');
        assert.equal(await count(), 4);
        return { message, itemsAfterUndo: 4 };
      });
      await step('zoom-and-reset', async () => {
        await click('#aPlus');
        await visible('#workbench.closeup');
        const zoom = await text('#aScale');
        assert.equal(zoom, '125%');
        await click('#aFit');
        await el('#workbench.closeup').waitFor({ state: 'detached' });
        assert.equal(await text('#aScale'), '100%');
        return { zoom };
      });
      await step('assembly-animation', async () => {
        await click('#woodMark');
        await visible('#workbench.film #aFilm');
        const title = await text('#aFilm');
        await el('#aFilm').waitFor({ state: 'hidden', timeout: 30000 });
        assert.equal(await count(), 4);
        return { title };
      });
      await step('studio-drawers', async () => {
        await click('#aFoot [data-route="studio"]');
        await visible('body[data-page="studio"] #stage[data-mode="inside"]');
        const toggle = '#testSpace [data-motion="drawers"]';
        await click(toggle);
        await visible(toggle + '[aria-pressed="true"]');
        const caption = await text(toggle);
        await click(toggle);
        await visible(toggle + '[aria-pressed="false"]');
        return { caption };
      });
      await step('first-person-walk', async () => {
        await click('[data-view3="walk"]');
        await visible('#stage[data-mode="walk"] [data-view3="walk"][aria-pressed="true"]');
        await el('#still').waitFor({ state: 'hidden' });
        const canvas = await renderInfo('#room3d'), label = await text('#sMark');
        assert.match(label, /第一人称/);
        const position = () => el('#miniPin').evaluate(c => c.toDataURL());
        const before = await position();
        let moved = false;
        for (const key of ['w','d','s','a']) {
          await page.keyboard.down(key);
          try { await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => ok()))))); }
          finally { await page.keyboard.up(key); }
          if (await position() !== before) { moved = true; break; }
        }
        assert(moved, 'No movement visible on the minimap');
        await shot('03-walk');
        return { canvas, label, moved };
      });
      await step('escape-walk', async () => {
        await page.keyboard.press('Escape');
        await visible('#stage[data-mode="inside"] [data-view3="inside"][aria-pressed="true"]');
        return { mode: 'inside' };
      });
      await step('export-options', async () => {
        await click('#sExport');
        await visible('#stExport[open]');
        const kinds = await el('#stExport [data-ex]:visible:enabled').evaluateAll(buttons => buttons.map(b => b.dataset.ex));
        for (const key of ['photo', 'cycles', 'glb', 'obj', 'json', 'pdf']) assert(kinds.includes(key), 'Missing option ' + key);
        await shot('04-export');
        return kinds;
      });
      async function download(kind) {
        const [file] = await Promise.all([
          page.waitForEvent('download', {timeout: 60000}), click('#stExport [data-ex="' + kind + '"]')
        ]);
        const filename = file.suggestedFilename();
        assert(filename.toLowerCase().endsWith('.' + kind));
        const data = fs.readFileSync(await file.path());
        await file.delete();
        return { filename, data };
      }
      await step('export-glb', async () => {
        const { filename, data } = await download('glb');
        assert.equal(data.toString('ascii',0,4), 'glTF');
        assert.equal(data.readUInt32LE(4), 2);
        assert.equal(data.readUInt32LE(8), data.length);
        assert.equal(data.toString('ascii',16,20), 'JSON');
        const scene = JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
        assert(scene.meshes.length && scene.nodes.length && scene.materials.length);
        return { filename, bytes: data.length, meshes: scene.meshes.length, materials: scene.materials.length };
      });
      await step('export-json', async () => {
        const { filename, data } = await download('json');
        const state = JSON.parse(data);
        assert.equal(state.room.type, 'kids');
        assert.equal(state.room.w * state.room.d, 6);
        const keys = state.furniture.map(i => i.key).sort();
        assert.deepEqual(keys, ['bedKids','childDesk','childSeat','childTower']);
        return { filename, bytes: data.length, keys };
      });
      // Test a successful bed placement only in this new, disposable browser context.
      await step('bed-placement', async () => {
        await click('.step[data-route="layout"]');
        await click('#aMore');
        await click('#clearAll');
        assert.equal(await count(), 0);
        await el('#aTypes button').filter({hasText: '儿童房'}).click();
        await click('#libBox [data-item="bedKids"]');
        assert.equal(await count(), 1);
        const selected = await text('#aPiece');
        assert.match(selected, /收纳床/);
        await click('#editUndo');
        await click('#editUndo');
        assert.equal(await count(), 4);
        return { selected, itemsAfterUndo: 4 };
      });
      report.ok = !report.errors.length;
    } catch (e) {
      await shot('failure').catch(() => {});
      report.lastView = await page.locator('body').innerText({timeout: 2000}).then(s => s.slice(0, 750)).catch(() => '');
      throw e;
    } finally { await ctx.close(); }
  } finally { await browser.close(); }
}

run().catch(err => {
  report.ok = false;
  report.errors.push(String(err).slice(0, 1100));
}).finally(() => {
  report.elapsedMs = Date.now() - started;
  if (folder && fs.existsSync(folder)) {
    try { fs.writeFileSync(path.join(folder, 'smoke.json'), JSON.stringify(report, null, 2) + '\n'); }
    catch(err) { report.ok = false; report.errors.push(String(err)); }
  }
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (!report.ok) process.exitCode = 1;
});
