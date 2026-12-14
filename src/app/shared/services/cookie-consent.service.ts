import { DOCUMENT } from '@angular/common';
import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';

export type CookiePreference = 'accepted' | 'rejected';
export const COOKIE_PREFERENCE_KEY = 'cookiePreferences';
const FALLBACK_COOKIE = 'splink_cookie_preference';

/** Also gates local event creation, so pre-consent clicks are never replayed. */
export function hasMarketingConsent(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset['marketingConsent'] === 'granted';
}

interface FacebookPixel {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: FacebookPixel;
  loaded: boolean;
  version: string;
}
type TagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  fbq?: FacebookPixel;
  _fbq?: FacebookPixel;
};

@Injectable({ providedIn: 'root' })
export class CookieConsentService implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly preferenceState = signal<CookiePreference | null>(null);
  readonly preference = this.preferenceState.asReadonly();
  readonly preferencesRequested = new Subject<void>();
  private marketingLoaded = false;
  private readonly onStorage = (event: StorageEvent) => {
    if (event.key === COOKIE_PREFERENCE_KEY || event.key === null) this.apply(this.readPreference());
  };

  constructor() {
    const target = this.target;
    if (target) {
      target.dataLayer = Array.isArray(target.dataLayer) ? target.dataLayer : [];
      target.gtag ??= function() { target.dataLayer!.push(arguments); };
      this.google('consent', 'default', this.googleConsent(false));
      this.google('set', 'ads_data_redaction', true);
      target.addEventListener('storage', this.onStorage);
    }
    this.apply(this.readPreference());
  }

  private get target(): TagWindow | null { return this.document.defaultView as TagWindow | null; }

  choose(preference: CookiePreference): void {
    try {
      this.target?.localStorage.setItem(COOKIE_PREFERENCE_KEY, preference);
      this.document.cookie = `${FALLBACK_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
    } catch {
      // An essential first-party cookie preserves the choice when localStorage is blocked.
      try { this.document.cookie = `${FALLBACK_COOKIE}=${preference}; Max-Age=31536000; Path=/; SameSite=Lax${this.target?.location.protocol === 'https:' ? '; Secure' : ''}`; }
      catch { /* If all storage is blocked, the current visit still respects the choice. */ }
    }
    this.apply(preference);
  }

  openPreferences(): void { this.preferencesRequested.next(); }

  private readPreference(): CookiePreference | null {
    try {
      const fallback = this.document.cookie.split(';').map(cookie => cookie.trim()).find(cookie => cookie.startsWith(FALLBACK_COOKIE + '='))?.slice(FALLBACK_COOKIE.length + 1);
      if (fallback === 'accepted' || fallback === 'rejected') return fallback;
    } catch { /* Cookie access may be unavailable in restricted browser contexts. */ }
    try {
      const value = this.target?.localStorage.getItem(COOKIE_PREFERENCE_KEY);
      return value === 'accepted' || value === 'rejected' ? value : null;
    } catch { return null; }
  }

  private apply(preference: CookiePreference | null): void {
    const previouslyAccepted = this.preferenceState() === 'accepted';
    this.preferenceState.set(preference);
    const allowed = preference === 'accepted';
    this.document.documentElement.dataset['marketingConsent'] = allowed ? 'granted' : 'denied';
    this.google('consent', 'update', this.googleConsent(allowed));
    if (allowed) {
      this.loadMarketing();
    } else {
      try { this.target?.fbq?.('consent', 'revoke'); }
      catch { /* Preference changes must survive blocked third-party code. */ }
      this.clearMarketingCookies();
      // Removing script elements does not stop already-running tags and timers.
      if (previouslyAccepted && this.marketingLoaded) this.reloadPage();
    }
  }

  private googleConsent(allowed: boolean): Record<string, string> {
    const value = allowed ? 'granted' : 'denied';
    return { analytics_storage: value, ad_storage: value, ad_user_data: value, ad_personalization: value };
  }

  private google(...args: unknown[]): void {
    try { this.target?.gtag?.(...args); }
    catch { /* Tracking must not prevent essential site functionality. */ }
  }

  private loadMarketing(): void {
    const target = this.target;
    if (!target || this.marketingLoaded) return;
    this.marketingLoaded = true;
    try { target.dataLayer!.push({ 'gtm.start': Date.now(), event: 'gtm.js' }); }
    catch { /* A blocked tag queue must not prevent saving a preference. */ }
    this.addScript('consent-google-tag-manager', 'https://www.googletagmanager.com/gtm.js?id=GTM-NXWZ6T7R');
    this.google('js', new Date());
    this.google('config', 'AW-16726610036');
    this.addScript('consent-google-ads', 'https://www.googletagmanager.com/gtag/js?id=AW-16726610036');
    if (!target.fbq) {
      const pixel = ((...args: unknown[]) => {
        if (pixel.callMethod) pixel.callMethod(...args);
        else pixel.queue.push(args);
      }) as FacebookPixel;
      pixel.queue = [];
      pixel.push = pixel;
      pixel.loaded = true;
      pixel.version = '2.0';
      target.fbq = target._fbq = pixel;
    }
    try {
      target.fbq('consent', 'grant');
      target.fbq('init', '1528133588052375');
      target.fbq('track', 'PageView');
      this.addScript('consent-meta-pixel', 'https://connect.facebook.net/en_US/fbevents.js');
    } catch { /* Essential functionality remains available if the pixel is blocked. */ }
  }

  private addScript(id: string, src: string): void {
    if (this.document.getElementById(id)) return;
    const script = this.document.createElement('script');
    script.id = id;
    script.async = true;
    script.src = src;
    script.dataset['cookieCategory'] = 'marketing';
    this.document.head.appendChild(script);
  }

  private clearMarketingCookies(): void {
    const target = this.target;
    if (!target) return;
    let names: string[];
    try {
      names = this.document.cookie.split(';').map(cookie => cookie.trim().split('=')[0])
        .filter(name => /^(?:_ga(?:_|$)|_gid$|_gat(?:_|$)|_gac_|_gcl_|_fbp$|_fbc$)/.test(name));
    } catch { return; }
    const hostParts = target.location.hostname.split('.');
    const domains = ['', ...hostParts.map((_, index) => hostParts.slice(index).join('.')).filter(domain => domain.includes('.'))];
    const paths = new Set(['/']);
    const segments = target.location.pathname.split('/').filter(Boolean);
    for (let index = 1; index <= segments.length; index++) {
      const path = '/' + segments.slice(0, index).join('/');
      paths.add(path);
      paths.add(path + '/');
    }
    for (const name of names) for (const domain of domains) for (const path of paths) {
      try { this.document.cookie = `${name}=; Max-Age=0; Path=${path}; SameSite=Lax${domain ? '; Domain=' + domain : ''}`; }
      catch { /* Third-party or HttpOnly cookies cannot be cleared by this page. */ }
    }
    try { target.localStorage.removeItem('_gcl_ls'); }
    catch { /* Storage may be unavailable. */ }
  }

  private reloadPage(): void { this.target?.location.reload(); }

  ngOnDestroy(): void {
    this.target?.removeEventListener('storage', this.onStorage);
    this.preferencesRequested.complete();
  }
}
