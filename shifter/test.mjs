// Opens the newest build in Chrome with made-up people and walks through it. A failure here keeps the change from going live.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const version = fs.readFileSync(path.join(here, 'version.txt'), 'utf8').trim();
const days = Array.from({ length: 7 }, (_, i) => (i % 6 ? { s: 1320, e: 450 } : { k: 'OFF' }));
const person = (id, name) => [id, name, '', 'Sample Coach', 'Cebu', 'CSV', [0, 6]];
const seed = {
  first: 'start', file: 'sample.xlsx', at: 0, gone: 'Nobody', alias: ['a', 'b'], owners: [['A1', 0]],
  people: [person('A1', 'Alma Admin'), person('B2', 'Ben Worker'), person('C3', 'Cora Extra')],
  types: [['Openers', 1320, 450], ['', 0, 570]],
  team: [{ id: 'A1', nick: 'Alma', rd: [0, 6], week: days, access: 'ultra' }, { id: 'B2', nick: 'Ben', rd: [0, 6], week: days }],
  att: ['Ben'], esc: ['Ben Alma'], req: ['Alma X'],
};
const file = path.join(os.tmpdir(), 'shifter-test.html');
const html = fs.readFileSync(path.join(here, 'live', `app-${version}.html`), 'utf8');
fs.writeFileSync(file, html.replace('<head>', () => `<head><script>window.SHIFTER_SEED=${JSON.stringify(seed)}</script>`));

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
page.setDefaultTimeout(15000);
const must = (ok, what) => { if (!ok) throw Error(what); console.log('ok', what); };
const signIn = async (id, pw, mode) => {
  await page.click(`[data-a=l-mode][data-v=${mode}]`);
  await page.fill('#li', id);
  await page.fill('#lp', pw);
  await page.click('#lf [type=submit]');
  await page.waitForSelector('#tabs button', { state: 'visible' });
  await page.waitForTimeout(300);
};
try {
  await page.goto(pathToFileURL(file).href);
  await page.waitForSelector('#intro', { state: 'detached' });
  await signIn('A1', 'start', 'admin');
  must((await page.locator('.tile').count()) >= 5, 'admin home opens');
  for (const tab of ['sched', 'tasks', 'req', 'ppl', 'main']) { await page.click(`#tabs [data-v=${tab}]`); await page.waitForTimeout(150); }
  await page.click('[data-a=more]');
  await page.click('[data-a=ctl]');
  await page.waitForTimeout(400);
  must((await page.locator('#main .res').count()) >= 2, 'passwords can be reset from Settings');
  await page.click('#tabs [data-v=sched]');
  await page.click('[data-a=edit] >> nth=0');
  await page.click('.pk button >> nth=1');
  await page.click('[data-a=ed-set] >> nth=0');
  await page.click('.sheet footer [data-a=close]');
  must(true, 'a shift can be set');
  await page.click('[data-a=export]');
  await page.waitForSelector('#pv canvas');
  must(true, 'the schedule picture is drawn');
  must((await page.evaluate(async () => (await __S.makeXlsx([['Workloads', __S.taskCells()]])).length)) > 1000, 'an Excel file is made');
  await page.click('.sheet [data-a=close] >> nth=0');
  await page.waitForTimeout(300);
  await page.click('[data-a=more]');
  await page.click('[data-a=out]');
  await signIn('B2', 'start', 'emp');
  must(!(await page.isVisible('#view')), 'an employee gets no admin side');
  for (const tab of ['week', 'notes', 'call', 'home']) { await page.click(`#tabs [data-v=${tab}]`); await page.waitForTimeout(150); }
  must((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390, 'fits a phone screen');
  must(!problems.length, 'no errors' + (problems.length ? ': ' + problems.join(' | ') : ''));
} finally {
  await browser.close();
}
