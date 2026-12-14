import { TestBed } from '@angular/core/testing';
import { COOKIE_PREFERENCE_KEY, CookieConsentService, hasMarketingConsent } from './cookie-consent.service';

describe('Cookie consent and marketing loading', () => {
  const target = window as any;
  let previous: { dataLayer: unknown; gtag: unknown; fbq: unknown; _fbq: unknown; consent?: string; preference: string | null };
  let scripts: HTMLScriptElement[];

  beforeEach(() => {
    previous = { dataLayer: target.dataLayer, gtag: target.gtag, fbq: target.fbq, _fbq: target._fbq, consent: document.documentElement.dataset['marketingConsent'], preference: localStorage.getItem(COOKIE_PREFERENCE_KEY) };
    delete target.gtag;
    delete target.fbq;
    delete target._fbq;
    target.dataLayer = [];
    localStorage.removeItem(COOKIE_PREFERENCE_KEY);
    document.cookie = 'splink_cookie_preference=; Max-Age=0; Path=/';
    scripts = [];
    const append = document.head.appendChild.bind(document.head);
    spyOn(document.head, 'appendChild').and.callFake(<T extends Node>(node: T): T => {
      if (node instanceof HTMLScriptElement) { scripts.push(node); return node; }
      return append(node) as T;
    });
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    Object.assign(target, { dataLayer: previous.dataLayer, gtag: previous.gtag, fbq: previous.fbq, _fbq: previous._fbq });
    if (previous.consent === undefined) delete document.documentElement.dataset['marketingConsent'];
    else document.documentElement.dataset['marketingConsent'] = previous.consent;
    if (previous.preference === null) localStorage.removeItem(COOKIE_PREFERENCE_KEY);
    else localStorage.setItem(COOKIE_PREFERENCE_KEY, previous.preference);
    for (const name of ['_ga_TEST', '_gcl_au', '_fbp', 'opa_user', 'splink_cookie_preference']) document.cookie = `${name}=; Max-Age=0; Path=/`;
    localStorage.removeItem('splink-consent-test');
    sessionStorage.removeItem('splink-consent-test');
  });

  it('defaults all Google consent fields to denied without loading any marketing scripts', () => {
    const service = TestBed.inject(CookieConsentService);
    expect(service.preference()).toBeNull();
    expect(hasMarketingConsent()).toBeFalse();
    expect(scripts).toEqual([]);
    expect(Array.from(target.dataLayer[0])).toEqual(['consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    }]);
    expect(target.fbq).toBeUndefined();
  });

  it('honors a saved refusal and treats unrecognized preferences as no consent', () => {
    localStorage.setItem(COOKIE_PREFERENCE_KEY, 'rejected');
    expect(TestBed.inject(CookieConsentService).preference()).toBe('rejected');
    expect(scripts).toEqual([]);
    expect(hasMarketingConsent()).toBeFalse();
  });

  it('does not grant consent for corrupted storage', () => {
    localStorage.setItem(COOKIE_PREFERENCE_KEY, 'true');
    expect(TestBed.inject(CookieConsentService).preference()).toBeNull();
    expect(scripts).toEqual([]);
  });

  it('loads the existing Google and Meta tags once, only after acceptance', () => {
    const service = TestBed.inject(CookieConsentService);
    service.choose('accepted');
    service.choose('accepted');
    expect(localStorage.getItem(COOKIE_PREFERENCE_KEY)).toBe('accepted');
    expect(hasMarketingConsent()).toBeTrue();
    expect(scripts.map(script => script.id)).toEqual(['consent-google-tag-manager', 'consent-google-ads', 'consent-meta-pixel']);
    expect(target.fbq.queue).toEqual([['consent', 'grant'], ['init', '1528133588052375'], ['track', 'PageView']]);
    const updates = target.dataLayer.filter((row: any) => row[0] === 'consent' && row[1] === 'update');
    expect(Array.from(updates.at(-1))).toEqual(['consent', 'update', {
      analytics_storage: 'granted', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted',
    }]);
  });

  it('restores explicit acceptance on the next visit', () => {
    localStorage.setItem(COOKIE_PREFERENCE_KEY, 'accepted');
    expect(TestBed.inject(CookieConsentService).preference()).toBe('accepted');
    expect(scripts.length).toBe(3);
  });

  it('persists refusal and clears marketing cookies while keeping essential data', () => {
    const service = TestBed.inject(CookieConsentService);
    document.cookie = '_ga_TEST=tracking; Path=/';
    document.cookie = '_gcl_au=tracking; Path=/';
    document.cookie = '_fbp=tracking; Path=/';
    document.cookie = 'opa_user=essential; Path=/';
    localStorage.setItem('splink-consent-test', 'keep');
    sessionStorage.setItem('splink-consent-test', 'keep');
    service.choose('rejected');
    expect(localStorage.getItem(COOKIE_PREFERENCE_KEY)).toBe('rejected');
    expect(document.cookie).not.toContain('_ga_TEST=');
    expect(document.cookie).not.toContain('_gcl_au=');
    expect(document.cookie).not.toContain('_fbp=');
    expect(document.cookie).toContain('opa_user=essential');
    expect(localStorage.getItem('splink-consent-test')).toBe('keep');
    expect(sessionStorage.getItem('splink-consent-test')).toBe('keep');
    expect(scripts).toEqual([]);
  });

  it('revokes both integrations and reloads when previously loaded marketing is refused', () => {
    const service = TestBed.inject(CookieConsentService);
    const reload = spyOn<any>(service, 'reloadPage');
    service.choose('accepted');
    service.choose('rejected');
    expect(hasMarketingConsent()).toBeFalse();
    expect(localStorage.getItem(COOKIE_PREFERENCE_KEY)).toBe('rejected');
    expect(target.fbq.queue.at(-1)).toEqual(['consent', 'revoke']);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('applies a refusal from another tab and stops accepting tracking events', () => {
    const service = TestBed.inject(CookieConsentService);
    const reload = spyOn<any>(service, 'reloadPage');
    service.choose('accepted');
    localStorage.setItem(COOKIE_PREFERENCE_KEY, 'rejected');
    window.dispatchEvent(new StorageEvent('storage', { key: COOKIE_PREFERENCE_KEY, newValue: 'rejected' }));
    expect(service.preference()).toBe('rejected');
    expect(hasMarketingConsent()).toBeFalse();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('fails closed when reading localStorage is blocked', () => {
    spyOn(Storage.prototype, 'getItem').and.throwError('blocked');
    expect(() => TestBed.inject(CookieConsentService)).not.toThrow();
    expect(hasMarketingConsent()).toBeFalse();
    expect(scripts).toEqual([]);
  });

  it('uses an essential cookie if localStorage writes are blocked', () => {
    const service = TestBed.inject(CookieConsentService);
    const write = spyOn(Storage.prototype, 'setItem').and.throwError('blocked');
    service.choose('rejected');
    expect(document.cookie).toContain('splink_cookie_preference=rejected');
    const nextVisit = TestBed.runInInjectionContext(() => new CookieConsentService());
    expect(nextVisit.preference()).toBe('rejected');
    expect(scripts).toEqual([]);
    nextVisit.ngOnDestroy();
    write.and.callThrough();
  });
});
