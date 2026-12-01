// Check the new bundle and independent choices; never contact WhatsApp.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { serve, executablePath } from './server.mjs';

const output = process.argv[2] ?? '/tmp/splink-plans';
await mkdir(output, { recursive: true });
const server = await serve('dist/splink-web/browser');
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--no-first-run', '--disable-extensions'] });
const results = [];
try {
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width, height: 900, isMobile: width < 1000, hasTouch: width < 1000 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('cookiePreferences', 'accepted');
      window.__opened = [];
      window.open = url => { window.__opened.push(String(url)); return null; };
    });
    await page.setRequestInterception(true);
    page.on('request', request => request.url().startsWith(server.url) || request.url().startsWith('data:') ? request.continue() : request.abort());
    await page.goto(server.url, { waitUntil: 'networkidle0' });
    await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
    const goToPlan = async id => {
      const targetPage = await page.$$eval('app-carousel-plans .p-carousel-item', (items, id) => {
        const index = items.findIndex(item => item.querySelector(`[data-plan-id="${id}"]`));
        const visible = items.filter(item => item.classList.contains('p-carousel-item-active')).length;
        return Math.min(index, items.length - visible);
      }, id);
      assert(targetPage >= 0, 'Plan is missing from the carousel');
      await page.click(`app-carousel-plans .p-carousel-indicator:nth-child(${targetPage + 1}) button`);
      await page.waitForFunction(id => {
        const card = document.querySelector(`[data-plan-id="${id}"]`);
        const viewport = document.querySelector('app-carousel-plans .p-carousel-viewport').getBoundingClientRect();
        const rect = card.getBoundingClientRect();
        return card.closest('.p-carousel-item').classList.contains('p-carousel-item-active') && rect.left >= viewport.left - 1 && rect.right <= viewport.right + 1;
      }, {}, id);
      await page.$eval('app-carousel-plans .p-carousel-item-list', async list => {
        await Promise.all(list.getAnimations().map(animation => animation.finished.catch(() => {})));
      });
      await page.$eval(`[data-plan-id="${id}"]`, card => card.scrollIntoView({ block: 'center', behavior: 'instant' }));
    };
    await goToPlan('500');
    await page.select('#plan-option-500', 'ia');
    await goToPlan('500-telefonia');
    assert.equal(await page.$eval('#plan-option-500-telefonia', select => select.value), 'streaming');
    const card = '[data-plan-id="500-telefonia"]';
    const content = await page.$eval(card, element => element.textContent);
    for (const text of ['177,40', '500', 'HUB de 6 IAs', 'WatchTV', '15 GB', 'Ligações ilimitadas', 'WhatsApp livre', 'Google Maps livre', 'Waze livre']) {
      assert(content.includes(text), `Bundle is missing ${text}`);
    }
    await page.click(`${card} .btn-plan`);
    const message = await page.evaluate(() => new URL(window.__opened.at(-1)).searchParams.get('text'));
    assert(message.includes('500 Mega + Telefonia (Streaming — WatchTV)'));
    await page.select('#plan-option-500-telefonia', 'ia');
    await goToPlan('500');
    await page.select('#plan-option-500', 'streaming');
    await goToPlan('500-telefonia');
    assert.equal(await page.$eval('#plan-option-500-telefonia', select => select.value), 'ia', 'Changing the base plan changed the mobile bundle');
    await page.click(`${card} .btn-plan`);
    const checkout = await page.evaluate(() => ({
      message: new URL(window.__opened.at(-1)).searchParams.get('text'),
      event: window.dataLayer.filter(event => event.event === 'whatsapp_click').at(-1),
    }));
    assert(checkout.message.includes('500 Mega + Telefonia (IA — HUB de 6 IAs)'));
    assert.equal(checkout.event.plan_id, '500-telefonia-ia');
    const product = await page.$eval('#plans-structured-data', script => JSON.parse(script.textContent)['@graph'].find(product => product.name === '500 Mega + Telefonia – SP-Link'));
    assert.equal(product.offers.price, '177.40');
    assert.equal(product.offers.priceCurrency, 'BRL');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Page has horizontal overflow');
    assert(await page.$eval(card, element => element.scrollWidth <= element.clientWidth + 1), 'Bundle card has horizontal overflow');
    await (await page.$(`.plan-slide:has(${card})`)).screenshot({ path: `${output}/500-telefonia-${width}.png` });
    assert.deepEqual(errors, []);
    results.push({ width, bundlePrice: 177.4, independentChoices: true, whatsapp: true, structuredPrice: true, passed: true });
    console.log(JSON.stringify(results.at(-1)));
    await page.close();
  }
  await writeFile(`${output}/checks.json`, JSON.stringify(results, null, 2));
} finally { await browser.close(); await server.close(); }
