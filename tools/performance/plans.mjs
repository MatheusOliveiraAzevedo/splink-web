// Check independent quotes and dropdown customization; never contact WhatsApp.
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
    await page.setViewport({ width, height: width === 320 ? 568 : 900, isMobile: width < 1000, hasTouch: width < 1000 });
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
    const serviceText = title => page.$$eval('app-retain-attention .service-card', (cards, title) =>
      cards.find(card => card.querySelector('h3').textContent.trim() === title)?.textContent, title);
    assert((await serviceText('HUB de IAs')).includes('R$ 50,00'), 'IA information has an outdated price');
    assert((await serviceText('Roteador Mesh')).includes('R$ 50,00'), 'Mesh information is missing its monthly price');
    if (width < 768) {
      for (const title of ['Roteador Mesh', 'HUB de IAs']) {
        await page.$$eval('app-retain-attention .service-card', (cards, title) =>
          cards.find(card => card.querySelector('h3').textContent.trim() === title).querySelector('button').click(), title);
        const message = await page.evaluate(() => new URL(window.__opened.at(-1)).searchParams.get('text'));
        assert(message.includes('R$ 50,00') && message.includes(title === 'Roteador Mesh' ? 'roteador Mesh' : 'HUB de IAs'));
      }
    }
    if (width === 390 || width === 1440) {
      await page.$eval('app-retain-attention', section => section.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.screenshot({ path: `${output}/services-${width}.png` });
    }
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
    const setQuantity = async (id, value) => {
      await page.waitForFunction(id => !document.getElementById(id).disabled, {}, id);
      await page.$eval('#' + id, (input, value) => {
        input.value = String(value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
    };
    const openConfiguration = async id => {
      await goToPlan(id);
      const card = `[data-plan-id="${id}"]`;
      if (!await page.$eval(`${card} [popover]`, panel => panel.matches(':popover-open'))) await page.click(`${card} .configurator-trigger`);
      await page.waitForSelector(`${card} :popover-open`);
      await page.waitForFunction(id => !!document.querySelector(`[data-plan-id="${id}"] [popover]`).style.left, {}, id);
      return card;
    };
    const closeConfiguration = async id => {
      await page.click(`[data-plan-id="${id}"] .configurator__done`);
      await page.waitForFunction(id => !document.querySelector(`[data-plan-id="${id}"] [popover]`).matches(':popover-open'), {}, id);
    };
    const checkTotal = async (id, text) => {
      await page.waitForFunction(({ id, text }) => document.querySelector(`[data-plan-id="${id}"] .plan-price__value`).textContent.includes(text), {}, { id, text });
      assert((await page.$eval(`[data-plan-id="${id}"] .configurator__total`, element => element.textContent)).includes(text));
    };
    const capture = async (id, suffix = '') => {
      await page.waitForFunction(id => {
        const panel = document.querySelector(`[data-plan-id="${id}"] [popover]`);
        const rect = panel.getBoundingClientRect();
        const close = panel.querySelector('.configurator__close').getBoundingClientRect();
        const done = panel.querySelector('.configurator__done').getBoundingClientRect();
        const anchor = panel.parentElement.querySelector('.configurator-trigger').getBoundingClientRect();
        const expectedLeft = Math.max(12, Math.min(anchor.left, innerWidth - rect.width - 12));
        return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth
          && Math.abs(rect.left - expectedLeft) < 6
          && Math.min(Math.abs(rect.top - anchor.bottom - 6), Math.abs(anchor.top - rect.bottom - 6)) < 6
          && panel.contains(document.elementFromPoint(close.x + close.width / 2, close.y + close.height / 2))
          && panel.contains(document.elementFromPoint(done.x + done.width / 2, done.y + done.height / 2));
      }, { timeout: 5000 }, id);
      await page.screenshot({ path: `${output}/quote-${id}-${width}${suffix}.png` });
    };
    assert.equal(await page.$('[data-plan-id="500-telefonia"]'), null, 'Retired bundle is still shown');
    const products = await page.$eval('#plans-structured-data', script => JSON.parse(script.textContent)['@graph']);
    assert.deepEqual(products.map(product => product.offers?.price ?? null), ['84.90', '99.90', '119.90', '145.00', null]);
    assert.equal(await page.$$eval('app-plan-configurator', elements => elements.length), 4);

    const cardHeights = () => page.$$eval('app-carousel-plans .plan-card', cards => cards.map(card => card.getBoundingClientRect().height));
    assert(!(await page.$eval('app-carousel-plans', element => element.textContent)).includes('Upload'), 'Upload is still shown on cards');
    const originalHeights = await cardHeights();
    assert(Math.max(...originalHeights) - Math.min(...originalHeights) < 1, 'Cards have different heights');
    await goToPlan('500');
    await page.select('#plan-option-500', 'ia');
    const card = await openConfiguration('500');
    assert.deepEqual(await cardHeights(), originalHeights, 'Opening a dropdown changed the card heights');
    assert(await page.$eval(`${card} [popover]`, panel => !panel.matches(':modal')), 'Dropdown must not be modal');
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).overflow), 'hidden', 'Dropdown blocked page scrolling');
    await setQuantity('extra-500-router', 2);
    await setQuantity('extra-500-ai', 1);
    await setQuantity('extra-500-camera', 1);
    await setQuantity('extra-500-mesh', 2);
    await checkTotal('500', '344,90');
    const allowanceLabels = () => page.$$eval(`${card} .mobile-allowances label`, labels => labels.map(label => label.textContent.trim()));
    assert.deepEqual(await allowanceLabels(), ['3 GB', '5 GB', '10 GB', '15 GB', '25 GB']);
    assert.equal(await page.$('#mobile-quantity-500'), null, 'Global line selector is still shown');
    assert.equal(await page.$eval('#mobile-plan-500-mobile-2', input => input.disabled), false);
    await checkTotal('500', '344,90');
    await setQuantity('mobile-plan-500-mobile-2', 1);
    await setQuantity('mobile-plan-500-mobile-3', 1);
    await checkTotal('500', '453,90');
    await setQuantity('mobile-plan-500-mobile-1', 2);
    await setQuantity('mobile-plan-500-mobile-3', 0);
    await checkTotal('500', '479,40');
    assert((await page.$eval(`${card} fieldset:nth-of-type(2)`, element => element.textContent)).includes('3 linhas selecionadas'));
    await setQuantity('mobile-plan-500-mobile-1', 0);
    await setQuantity('mobile-plan-500-mobile-3', 1);
    await checkTotal('500', '453,90');
    await closeConfiguration('500');
    const mixed = await page.$eval(`${card} .configurator-selection`, element => element.textContent.replace(/\s+/g, ' '));
    assert(mixed.includes('1 linha de 5 GB') && mixed.includes('1 linha de 10 GB'), 'Mixed mobile allowances are missing from the card');
    await page.click(`${card} .btn-plan`);
    const mixedMessage = await page.evaluate(() => new URL(window.__opened.at(-1)).searchParams.get('text'));
    for (const text of ['1 linha de 5 GB, sem portabilidade', '1 linha de 10 GB, sem portabilidade', 'R$ 453,90']) assert(mixedMessage.includes(text), `Mixed quote is missing: ${text}`);
    assert(!mixedMessage.includes('51,50') && !mixedMessage.includes('57,50'), 'Mixed quote exposed mobile unit prices');
    await openConfiguration('500');
    await page.select('#portability-500', 'with');
    await page.waitForFunction(() => Array.from(document.querySelectorAll('[data-plan-id="500"] .mobile-allowances label')).at(-1)?.textContent.trim() === '30 GB');
    assert.deepEqual(await allowanceLabels(), ['5 GB', '8 GB', '15 GB', '20 GB', '30 GB']);
    await checkTotal('500', '453,90');
    await setQuantity('mobile-plan-500-mobile-2', 0);
    await setQuantity('mobile-plan-500-mobile-3', 2);
    await checkTotal('500', '459,90');
    const plus = `${card} app-quantity-selector:has(#mobile-plan-500-mobile-3) button:last-child`;
    if (width < 1000) await page.tap(plus); else await page.click(plus);
    await checkTotal('500', '517,40');
    await page.click(`${card} app-quantity-selector:has(#mobile-plan-500-mobile-3) button:first-child`);
    await checkTotal('500', '459,90');
    assert(!(await page.$eval(`${card} fieldset:nth-of-type(2)`, element => element.textContent)).includes('R$'), 'Mobile unit prices leaked into the interface');
    await capture('500');
    await closeConfiguration('500');
    const selectedItems = await page.$eval(`${card} .configurator-selection`, element => element.textContent.replace(/\s+/g, ' '));
    for (const text of ['2 × Roteador extra', '1 × HUB de IA', '1 × Câmera Wi-Fi', '2 × Roteador Mesh adicional', '2 linhas de 15 GB', 'com portabilidade']) assert(selectedItems.includes(text), `Missing card item: ${text}`);
    assert(!selectedItems.includes('R$'), 'Card summary exposed individual mobile prices');
    assert.equal(await page.$('[data-plan-id="750"] .configurator-selection'), null, 'Summary appeared on an unconfigured plan');
    const selectedHeights = await cardHeights();
    assert(Math.max(...selectedHeights) - Math.min(...selectedHeights) < 1, 'Selected items made card heights unequal');
    await page.screenshot({ path: `${output}/selected-items-${width}.png` });
    await page.click(`${card} .btn-plan`);
    const checkout = await page.evaluate(() => ({
      message: new URL(window.__opened.at(-1)).searchParams.get('text'),
      event: window.dataLayer.filter(event => event.event === 'whatsapp_click').at(-1),
    }));
    for (const text of ['500 Mega (IA — HUB de 6 IAs)', '2 × Roteador extra', '1 × HUB de IA', '1 × Câmera Wi-Fi', '2 × Roteador Mesh adicional', '2 linhas de 15 GB, com portabilidade', 'Total mensal estimado: R$ 459,90', 'Origem no site: seção de planos.']) assert(checkout.message.includes(text), `Missing quote detail: ${text}`);
    assert(!checkout.message.includes('57,50'), 'Mobile unit price leaked into WhatsApp');
    assert.equal(checkout.event.plan_id, '500-ia');
    await openConfiguration('500');
    await checkTotal('500', '459,90');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('[data-plan-id="500"] [popover]').matches(':popover-open'));
    assert(await page.$eval(`${card} .configurator-trigger`, trigger => trigger === document.activeElement), 'Focus was not returned to the card');
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).overflow), 'hidden', 'Background scrolling stayed blocked');

    await openConfiguration('500');
    await page.mouse.click(width - 3, 3);
    await page.waitForFunction(() => !document.querySelector('[data-plan-id="500"] [popover]').matches(':popover-open'));
    await checkTotal('500', '459,90');

    const premiumCard = await openConfiguration('750');
    await checkTotal('750', '145,00');
    assert.deepEqual(await page.$$eval(`${premiumCard} .service-row label small`, prices => prices.map(price => price.textContent.replace(/\s+/g, ' ').trim())), ['R$ 20,00', 'R$ 50,00', 'R$ 20,00', 'R$ 50,00']);
    await setQuantity('extra-750-router', 2);
    await setQuantity('extra-750-ai', 1);
    await setQuantity('extra-750-camera', 1);
    await setQuantity('extra-750-mesh', 1);
    await checkTotal('750', '305,00');
    await page.select('#portability-750', 'with');
    await setQuantity('mobile-plan-750-mobile-3', 2);
    await checkTotal('750', '420,00');
    assert((await page.$eval(`${card} .plan-price__value`, element => element.textContent)).includes('459,90'), 'Changing 750 affected 500');
    await capture('750');
    await page.click(`${premiumCard} .configurator__reset`);
    await checkTotal('750', '145,00');
    assert.equal(await page.$(`${premiumCard} .configurator-selection`), null, 'Reset kept the card summary');
    assert(await page.$$eval(`${premiumCard} .mobile-allowances input`, inputs => inputs.every(input => input.value === '0' && !input.disabled)), 'Reset did not clear and keep allowance quantities available');
    assert.equal(await page.$eval('#extra-750-router', input => input.value), '0');
    assert.equal(await page.$eval('#extra-750-mesh', input => input.value), '0');
    await closeConfiguration('750');

    for (const [id, base, total] of [['170', '84,90', '109,90'], ['250', '99,90', '124,90']]) {
      const standardCard = await openConfiguration(id);
      await checkTotal(id, base);
      assert.deepEqual(await page.$$eval(`${standardCard} .service-row label small`, prices => prices.map(price => price.textContent.replace(/\s+/g, ' ').trim())), ['R$ 25,00', 'R$ 50,00', 'R$ 25,00', 'R$ 50,00']);
      await setQuantity(`extra-${id}-router`, 1);
      await checkTotal(id, total);
      await setQuantity(`extra-${id}-router`, -5);
      await checkTotal(id, base);
      await setQuantity(`extra-${id}-mesh`, 1);
      await checkTotal(id, id === '170' ? '134,90' : '149,90');
      await setQuantity(`extra-${id}-mesh`, 0);
      await checkTotal(id, base);
      assert.equal(await page.$eval(`#extra-${id}-router`, input => input.value), '0');
      await closeConfiguration(id);
    }
    if (width === 390) {
      await page.$eval('.theme-toggle', button => button.click());
      await openConfiguration('500');
      await checkTotal('500', '459,90');
      await capture('500', '-dark');
      await closeConfiguration('500');
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Page has horizontal overflow');
    assert(await page.$$eval('app-plan-configurator', elements => elements.every(element => element.scrollWidth <= element.clientWidth + 1)), 'Configurator has horizontal overflow');
    const finalProducts = await page.$eval('#plans-structured-data', script => JSON.parse(script.textContent)['@graph']);
    assert.deepEqual(finalProducts, products, 'Quotes changed the base-price schema');
    assert.deepEqual(errors, []);
    const finalHeights = await cardHeights();
    assert(Math.max(...finalHeights) - Math.min(...finalHeights) < 1, 'Customization made card heights unequal');
    results.push({ width, equalCardHeights: true, mixedMobileAllowances: true, unrestrictedMobileQuantities: true, dropdown: true, keyboardCloseAndFocus: true, retiredBundleRemoved: true, independentQuotes: true, portability: true, hiddenMobilePrices: true, quantityButtons: true, discounted750: true, meshQuantities: true, aiPrice50: true, whatsapp: true, reset: true, passed: true });
    console.log(JSON.stringify(results.at(-1)));
    await page.close();
  }
  await writeFile(`${output}/checks.json`, JSON.stringify(results, null, 2));
} finally { await browser.close(); await server.close(); }
