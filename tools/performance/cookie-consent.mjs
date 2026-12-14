// Local-only consent checks. Vendor scripts are mocked; no tracking or messages leave the browser.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve, executablePath } from './server.mjs';

const output = process.argv[2] ?? '/tmp/splink-cookie-consent';
await mkdir(output, { recursive: true });
const server = await serve('dist/splink-web/browser');
// Isolate the test profile and disable Brave Shields there: scriptlet shims can
// suppress even intercepted vendor scripts. Never change the user's profile.
const profile = await mkdtemp(join(tmpdir(), 'splink-consent-browser-'));
await mkdir(join(profile, 'Default'));
await writeFile(join(profile, 'Default', 'Preferences'), JSON.stringify({
  profile: { default_content_setting_values: { braveShields: 2 } },
}));
const browser = await puppeteer.launch({ executablePath, userDataDir: profile, headless: true, args: ['--no-first-run', '--disable-extensions', '--disable-component-update'] });
const results = [];
const marketing = url => /googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com|connect\.facebook\.net|facebook\.com\/tr/.test(url);

async function prepare(page, requests, errors, blockStorage = false) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => { if (marketing(request.url())) console.error('Mocked marketing request failed:', request.url(), request.failure()); });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument(block => {
    window.__opened = [];
    window.open = url => { window.__opened.push(String(url)); return null; };
    if (block) {
      const get = Storage.prototype.getItem;
      const set = Storage.prototype.setItem;
      Storage.prototype.getItem = function(key) { if (key === 'cookiePreferences') throw new DOMException('blocked'); return get.call(this, key); };
      Storage.prototype.setItem = function(key, value) { if (key === 'cookiePreferences') throw new DOMException('blocked'); return set.call(this, key, value); };
    }
  }, blockStorage);
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = request.url();
    if (marketing(url)) {
      requests.push(url);
      const cookie = url.includes('connect.facebook') ? '_fbp' : url.includes('/gtm.js') ? '_ga_TEST' : '_gcl_au';
      return request.respond({ status: 200, contentType: 'application/javascript', body: `window.__tagLoadLog = (window.__tagLoadLog || []).concat(${JSON.stringify(cookie)}); document.cookie = '${cookie}=simulated; Path=/';` });
    }
    if (url.startsWith('https://opasuite.sp-link.com.br/')) return request.respond({ status: 200, contentType: 'application/javascript', body: 'window.opa = {init: function(){window.__opaReady=true;}};' });
    return url.startsWith(server.url) || url.startsWith('data:') ? request.continue() : request.abort();
  });
}

const dialogClosed = page => page.waitForFunction(() => !document.querySelector('app-cookies dialog').open);
const waitForTags = async page => {
  try { await page.waitForFunction(() => window.__tagLoadLog?.length === 3); }
  catch (error) {
    console.error('Tag loading diagnostics:', await page.evaluate(() => ({
      loaded: window.__tagLoadLog,
      preference: localStorage.getItem('cookiePreferences'),
      consent: document.documentElement.dataset.marketingConsent,
      scripts: [...document.querySelectorAll('script[data-cookie-category]')].map(script => script.src),
    })));
    throw error;
  }
};
const noPromptAfterDelay = page => page.evaluate(() => new Promise(resolve => setTimeout(() => resolve(!document.querySelector('app-cookies dialog').open), 2200)));
const openPreferences = async page => {
  await page.$eval('#cookie-preferences', button => button.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.click('#cookie-preferences');
  await page.waitForSelector('app-cookies dialog[open]');
};

try {
  for (const width of [320, 390, 1440]) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    const requests = [], errors = [];
    await page.setViewport({ width, height: width === 320 ? 568 : 900 });
    await prepare(page, requests, errors);
    await page.goto(server.url, { waitUntil: 'networkidle0' });
    await page.waitForSelector('app-cookies dialog[open]');
    assert.equal(requests.length, 0, 'Marketing was requested before any choice');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.marketingConsent), 'denied');
    assert.equal(await page.$$('noscript img[src*="facebook"], noscript iframe[src*="googletagmanager"]').then(items => items.length), 0);
    await page.screenshot({ path: `${output}/first-visit-${width}.png` });
    await page.evaluate(() => {
      document.cookie = 'opa_user=essential-test; Path=/';
      document.cookie = '_ga_TEST=old-tracking; Path=/';
      sessionStorage.setItem('consent-test-essential', 'keep');
      localStorage.setItem('splink-theme', 'light');
    });
    await page.click('#reject-cookies');
    await dialogClosed(page);
    assert.equal(await page.evaluate(() => localStorage.getItem('cookiePreferences')), 'rejected');
    assert.equal(requests.length, 0);
    assert(await page.evaluate(() => document.cookie.includes('opa_user=essential-test') && !document.cookie.includes('_ga_TEST=')));
    assert.equal(await page.evaluate(() => sessionStorage.getItem('consent-test-essential')), 'keep');
    assert.equal(await page.evaluate(() => localStorage.getItem('splink-theme')), 'light');
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('app-cookies dialog[open]');
    assert.equal(requests.length, 0, 'Refusal caused marketing traffic after reload');
    assert(await page.evaluate(() => window.__opaReady), 'Essential support widget did not initialize');
    await page.click('#reject-cookies');
    await dialogClosed(page);
    await page.$eval('app-footer .bi-whatsapp', element => element.click());
    assert.equal(await page.evaluate(() => window.__opened.length), 1, 'Contact stopped working after refusal');
    assert.equal(await page.evaluate(() => window.dataLayer.filter(event => event.source === 'splink_site').length), 0, 'Pre-consent events were queued');
    await openPreferences(page);
    await page.click('#save-preferences');
    await dialogClosed(page);
    await waitForTags(page);
    assert.equal(requests.length, 3, 'Existing vendor tags did not load exactly once after acceptance');
    assert.equal(await page.evaluate(() => localStorage.getItem('cookiePreferences')), 'accepted');
    assert.equal(await page.evaluate(() => window.dataLayer.filter(event => event.source === 'splink_site').length), 0, 'An old click was replayed after consent');
    await page.$eval('app-footer .bi-whatsapp', element => element.click());
    assert.equal(await page.evaluate(() => window.dataLayer.filter(event => event.event === 'whatsapp_click').length), 1);
    await openPreferences(page);
    await page.click('#save-preferences');
    await dialogClosed(page);
    assert.equal(await page.evaluate(() => window.__tagLoadLog.length), 3, 'Repeated acceptance duplicated tags');
    await page.reload({ waitUntil: 'networkidle0' });
    await waitForTags(page);
    assert(await noPromptAfterDelay(page), 'Saved acceptance prompted again');
    assert.equal(requests.length, 6);
    await openPreferences(page);
    const beforeRevoke = requests.length;
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#reject-cookies')]);
    assert.equal(await page.evaluate(() => localStorage.getItem('cookiePreferences')), 'rejected');
    await page.waitForSelector('app-cookies dialog[open]');
    assert.equal(requests.length, beforeRevoke, 'Marketing was requested after revocation reload');
    assert.equal(await page.$$('script[data-cookie-category="marketing"]').then(items => items.length), 0);
    assert(await page.evaluate(() => !/_ga_TEST=|_gcl_au=|_fbp=/.test(document.cookie)));
    assert.equal(await page.evaluate(() => localStorage.getItem('splink-theme')), 'light');
    await page.click('#reject-cookies');
    await dialogClosed(page);
    if (width === 390) {
      await page.click('.theme-toggle');
      await openPreferences(page);
      await page.screenshot({ path: `${output}/preferences-dark-${width}.png` });
      await page.click('#reject-cookies');
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal overflow');
    assert.deepEqual(errors, []);
    results.push({ width, noMarketingBeforeConsent: true, refusalPersisted: true, promptReturnsAfterRefusalReload: true, acceptanceSuppressesPrompt: true, essentialFunctionsPreserved: true, acceptanceLoadsTagsOnce: true, noHistoricalEventReplay: true, withdrawalStopsMarketing: true, passed: true });
    console.log(JSON.stringify(results.at(-1)));
    await context.close();
  }

  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const requests = [], errors = [];
  await prepare(page, requests, errors, true);
  await page.goto(server.url + '/trabalhe-conosco', { waitUntil: 'networkidle0' });
  await page.waitForSelector('app-cookies dialog[open]');
  await page.click('#reject-cookies');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('app-cookies dialog[open]');
  assert.equal(requests.length, 0);
  assert(await page.evaluate(() => document.cookie.includes('splink_cookie_preference=rejected')));
  await page.click('#reject-cookies');
  await dialogClosed(page);
  assert(await page.$('#curriculo'), 'Recruitment form stopped working with refusal');
  assert.deepEqual(errors, []);
  results.push({ localStorageBlocked: true, essentialCookieFallback: true, promptReturnsAfterRefusalReload: true, noMarketing: true, passed: true });
  await context.close();
  await writeFile(`${output}/checks.json`, JSON.stringify(results, null, 2));
} finally { await browser.close(); await server.close(); }
