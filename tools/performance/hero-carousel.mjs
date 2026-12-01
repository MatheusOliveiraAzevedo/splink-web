import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { serve, executablePath } from './server.mjs';
const output = process.argv[2] ?? '/tmp/splink-hero-carousel';
await mkdir(output, { recursive: true });
const server = await serve('dist/splink-web/browser');
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--no-first-run', '--disable-extensions'] });
const results = [];
try {
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage();
    const placesRequests = [];
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width, height: 900, isMobile: width < 1000, hasTouch: width < 1000 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.evaluateOnNewDocument(() => localStorage.setItem('cookiePreferences', 'accepted'));
    await page.setRequestInterception(true);
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname === '/google-places.json' || url.hostname === 'places.googleapis.com' ||
          (url.hostname === 'maps.googleapis.com' && url.pathname.startsWith('/maps/api/js'))) {
        placesRequests.push(url.hostname + url.pathname);
      }
      return url.origin === server.url || url.protocol === 'data:' ? request.continue() : request.abort();
    });
    await page.goto(server.url, { waitUntil: 'networkidle0' });
    await page.waitForSelector('.hero__artwork');
    await page.evaluate(() => document.fonts.ready);
    const top = () => page.$eval('#plans', element => element.getBoundingClientRect().top + scrollY);
    const height = await top();
    assert.equal(await page.$$eval('h1', elements => elements.length), 1);
    assert.equal(await page.$eval('.hero', element => Math.round(element.getBoundingClientRect().width)), width);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.equal(await page.$eval('.hero__pause', element => element.getAttribute('aria-label')), 'Iniciar rotação automática');
    const controls = await page.$$eval('app-banner-principal button', elements => elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, width: rect.width };
    }).sort((a, b) => a.left - b.left));
    assert.equal(controls.length, 7, 'Expected previous, four indicators, next and pause');
    controls.forEach((control, index) => {
      assert(control.width >= 44 && control.left >= -1 && control.right <= width + 1, 'Control outside viewport');
      if (index) assert(control.left >= controls[index - 1].right - 1, 'Carousel controls overlap: ' + JSON.stringify(controls));
    });
    const variant = width <= 575 ? 'mobile' : width <= 991 ? 'tablet' : 'desktop';
    for (const [index, id, city] of [[0, 'tramandai', 'Tramandaí'], [1, 'imbe', 'Imbé'], [2, 'telefonia', null], [3, 'internet', null]]) {
      await page.click(`app-banner-principal .p-carousel-indicator:nth-child(${index + 1}) button`);
      await page.waitForFunction(id => document.querySelector(`app-banner-principal .p-carousel-item-active [data-slide="${id}"]:not([inert])`), {}, id);
      const active = `app-banner-principal .p-carousel-item-active [data-slide="${id}"]`;
      await page.waitForFunction(selector => [...document.querySelectorAll(`${selector} picture img`)].some(image => image.complete && image.naturalWidth > 0), {}, active);
      if (city || id === 'telefonia') {
        const link = `${active} ${city ? '.hero__artwork-link' : '.phone-banner'}`;
        const destination = await page.$eval(link, anchor => ({ href: anchor.href, target: anchor.target, rel: anchor.rel, label: anchor.getAttribute('aria-label') }));
        const whatsapp = new URL(destination.href);
        assert.equal(whatsapp.origin + whatsapp.pathname, 'https://api.whatsapp.com/send');
        assert.equal(whatsapp.searchParams.get('phone'), '5551995320037');
        assert.equal(destination.target, '_blank');
        assert(destination.rel.includes('noopener') && destination.rel.includes('noreferrer'));
        assert(destination.label.includes(city ?? 'telefonia') && destination.label.includes('WhatsApp'));
        if (id === 'telefonia') assert(whatsapp.searchParams.get('text').includes('telefonia móvel'));
        // Exercise native activation without opening WhatsApp or contacting anyone.
        await page.$eval(link, anchor => anchor.addEventListener('click', event => {
          event.preventDefault();
          window.__heroLinkActivations = (window.__heroLinkActivations ?? 0) + 1;
        }));
        if (width < 1000) await page.tap(link);
        else await page.click(link);
        await page.focus(link);
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => window.__heroLinkActivations), (index + 1) * 2);
        assert.equal(await page.evaluate(() => window.dataLayer.filter(event => event.event === 'whatsapp_click' && event.position === 'hero').length), (index + 1) * 2);
      }
      if (city) {
        assert.equal(await page.$eval(`${active} .hero__artwork img`, image => new URL(image.currentSrc).pathname), `/assets/banner/avaliacoes-${id}-${variant}.webp`);
        const caption = await page.$eval(`${active} figcaption`, element => ({
          text: element.textContent,
          display: getComputedStyle(element).display,
          visibility: getComputedStyle(element).visibility,
          width: element.getBoundingClientRect().width,
          hidden: element.hasAttribute('hidden') || element.getAttribute('aria-hidden') === 'true',
        }));
        assert.equal(caption.text, `SP-Link Telecom. Internet nota 4.8 no Google, a melhor avaliada em ${city}! WhatsApp: (51) 99532-0037.`);
        assert(caption.width <= 1 && caption.display !== 'none' && caption.visibility !== 'hidden' && !caption.hidden, 'Transcription is not accessible or is visually exposed');
        const artwork = await page.$eval(`${active} .hero__artwork img`, image => {
          const imageRect = image.getBoundingClientRect();
          const slideRect = image.closest('[data-slide]').getBoundingClientRect();
          return { fit: getComputedStyle(image).objectFit,
            preservesContent: Math.abs(imageRect.height - imageRect.width * image.naturalHeight / image.naturalWidth) < 1,
            fillsSlide:
            Math.abs(imageRect.left - slideRect.left) < 1 && Math.abs(imageRect.top - slideRect.top) < 1 &&
            Math.abs(imageRect.width - slideRect.width) < 1 && Math.abs(imageRect.height - slideRect.height) < 1 };
        });
        assert.equal(artwork.fit, 'cover');
        assert(artwork.fillsSlide, 'Artwork leaves unused space around the banner');
        assert(artwork.preservesContent, 'Artwork text may be cropped by a mismatched aspect ratio');
        assert.equal(await top(), height, 'Switching units shifted the page');
      }
      if (id === 'telefonia') {
        assert.equal(await page.$eval(`${active} img`, image => new URL(image.currentSrc).pathname), `/assets/banner/telefonia-${variant}.webp`);
        const text = await page.$eval(`${active} h2`, element => element.innerText.replace(/\s+/g, ' ').trim());
        assert.equal(text, 'A internet mais bem avaliada da cidade agora também no teu celular!');
        assert.equal(await page.$eval(`${active} .phone-banner__cta`, element => element.textContent), 'Vem pra SP-Link!');
        const layout = await page.$eval(`${active} .phone-banner__copy`, copy => {
          const rect = copy.getBoundingClientRect();
          const banner = copy.closest('.phone-banner').getBoundingClientRect();
          return { inside: rect.left >= banner.left && rect.right <= banner.right + 1 && rect.top >= banner.top && rect.bottom <= banner.bottom + 1,
            textFits: [...copy.querySelectorAll('h2 > *, .phone-banner__cta')].every(element => element.scrollWidth <= element.clientWidth + 1),
            fontSize: parseFloat(getComputedStyle(copy.querySelector('h2')).fontSize) };
        });
        assert(layout.inside && layout.textFits && layout.fontSize >= 16, 'Phone campaign text does not fit the artwork');
        assert.equal(await top(), height, 'Phone campaign shifted the artwork viewport');
      }
      await (await page.$('.hero')).screenshot({ path: `${output}/${id}-${width}.png` });
    }
    const preload = await page.$$eval('link[rel="preload"][as="image"]', links => links.filter(link => matchMedia(link.media).matches).map(link => new URL(link.href).pathname));
    assert.deepEqual(preload, [`/assets/banner/avaliacoes-tramandai-${variant}.webp`]);
    assert.deepEqual(placesRequests, [], 'Artwork caused a Google Places request');
    assert.deepEqual(errors, []);
    results.push({ width, variant, slides: 4, transcriptions: 2, phoneCampaignText: true, fullWidthArtwork: true, uncroppedArtwork: true, placesRequests: 0, passed: true });
    console.log(JSON.stringify(results.at(-1)));
    await page.close();
  }
  // Also exercise real default timing, with the pointer resting over the hero.
  const autoplayPage = await browser.newPage();
  await autoplayPage.setViewport({ width: 1440, height: 900 });
  await autoplayPage.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await autoplayPage.evaluateOnNewDocument(() => localStorage.setItem('cookiePreferences', 'accepted'));
  await autoplayPage.setRequestInterception(true);
  autoplayPage.on('request', request => request.url().startsWith(server.url) || request.url().startsWith('data:') ? request.continue() : request.abort());
  await autoplayPage.goto(server.url, { waitUntil: 'networkidle0' });
  await autoplayPage.mouse.move(600, 250);
  await autoplayPage.waitForFunction(() => document.querySelector('app-banner-principal .p-carousel-indicator:nth-child(2) button')?.getAttribute('aria-current') === 'page', { timeout: 11000 });
  await autoplayPage.click('app-banner-principal .p-carousel-indicator:nth-child(3) button');
  await autoplayPage.waitForFunction(() => document.querySelector('app-banner-principal .p-carousel-indicator:nth-child(4) button')?.getAttribute('aria-current') === 'page', { timeout: 11000 });
  results.push({ defaultAutoplay: true, intervalMs: 8000, continuesOnHover: true, resumesAfterNavigation: true, passed: true });
  console.log(JSON.stringify(results.at(-1)));
  await autoplayPage.close();
  await writeFile(`${output}/checks.json`, JSON.stringify(results, null, 2));
} finally { await browser.close(); await server.close(); }
