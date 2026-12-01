import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';

import { BannerPrincipalComponent } from './banner-principal.component';

describe('BannerPrincipalComponent', () => {
  let component: BannerPrincipalComponent;
  let fixture: ComponentFixture<BannerPrincipalComponent>;
  let reducedMotion: boolean;

  beforeEach(async () => {
    reducedMotion = false;
    const matchMedia = window.matchMedia.bind(window);
    spyOn(window, 'matchMedia').and.callFake(query => query === '(prefers-reduced-motion: reduce)' ? {
      get matches() { return reducedMotion; },
      addEventListener: () => {}, removeEventListener: () => {},
    } as unknown as MediaQueryList : matchMedia(query));
    await TestBed.configureTestingModule({
      imports: [BannerPrincipalComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BannerPrincipalComponent);
    component = fixture.componentInstance;
  });

  it('rotates by default every eight seconds even with the mouse over the banner', fakeAsync(() => {
    fixture.detectChanges();
    flushMicrotasks();
    fixture.nativeElement.querySelector('.hero').dispatchEvent(new MouseEvent('mouseenter'));
    tick(8000);
    expect(component.page).toBe(1);
    expect(component.playing()).toBeTrue();
    fixture.destroy();
  }));

  it('resumes after manual navigation and preserves an explicit pause until restarted', fakeAsync(() => {
    fixture.detectChanges();
    flushMicrotasks();
    const indicators = fixture.nativeElement.querySelectorAll('.p-carousel-indicator-button');
    indicators[1].click();
    flushMicrotasks();
    expect(component.page).toBe(1);
    tick(8000);
    expect(component.page).toBe(2);

    component.toggle();
    flushMicrotasks();
    indicators[0].click();
    flushMicrotasks();
    tick(16000);
    expect(component.page).toBe(0);
    expect(component.playing()).toBeFalse();

    component.toggle();
    flushMicrotasks();
    tick(8000);
    expect(component.page).toBe(1);
    fixture.destroy();
  }));

  it('pauses while the tab is hidden and resumes when it becomes visible', fakeAsync(() => {
    const visibility = spyOnProperty(document, 'hidden', 'get').and.returnValue(false);
    fixture.detectChanges();
    flushMicrotasks();
    visibility.and.returnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    flushMicrotasks();
    tick(16000);
    expect(component.page).toBe(0);
    visibility.and.returnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    flushMicrotasks();
    tick(8000);
    expect(component.page).toBe(1);
    fixture.destroy();
  }));

  it('starts paused for reduced motion and allows explicit activation', fakeAsync(() => {
    reducedMotion = true;
    fixture.detectChanges();
    flushMicrotasks();
    tick(8000);
    expect(component.page).toBe(0);
    expect(component.playing()).toBeFalse();
    component.toggle();
    flushMicrotasks();
    tick(8000);
    expect(component.page).toBe(1);
    fixture.destroy();
  }));

  it('keeps a single internet banner without rotation controls when artworks are removed', () => {
    component.slides.splice(0, component.slides.length - 1);
    fixture.detectChanges();
    expect(component.slides.map(slide => slide.id)).toEqual(['internet']);
    expect(fixture.nativeElement.querySelector('.hero__title').textContent).toContain('rápida de verdade');
    expect(fixture.nativeElement.querySelector('.hero__pause')).toBeNull();
    expect(fixture.nativeElement.querySelector('.hero__artwork')).toBeNull();
  });

  it('renders responsive artwork with its escaped, screen-reader-accessible transcription', () => {
    const description = 'Arte de teste: Tramandaí, <nota confirmada>; Imbé, <nota confirmada>. Data de conferência.';
    component.slides.splice(0, component.slides.length - 1, { id: 'tramandai', artwork: {
      id: 'tramandai',
      desktop: 'assets/banner/test-desktop.webp', tablet: 'assets/banner/test-tablet.webp',
      mobile: 'assets/banner/test-mobile.webp', description,
    } });
    fixture.detectChanges();

    const figure = fixture.nativeElement.querySelector('.hero__artwork');
    expect(figure.querySelector('img').getAttribute('src')).toBe('assets/banner/test-desktop.webp');
    expect(figure.querySelector('source[media="(max-width: 575px)"]').getAttribute('srcset')).toBe('assets/banner/test-mobile.webp');
    expect(figure.querySelector('source[media="(max-width: 991px)"]').getAttribute('srcset')).toBe('assets/banner/test-tablet.webp');
    expect(figure.querySelector('figcaption').textContent).toBe(description);
    expect(figure.querySelector('figcaption').classList.contains('visually-hidden')).toBeTrue();
    expect(figure.querySelector('figcaption').hasAttribute('aria-hidden')).toBeFalse();
    expect(figure.querySelector('nota')).toBeNull();
    expect(fixture.nativeElement.querySelector('.hero__pause')).not.toBeNull();

    component.page = 1;
    fixture.detectChanges();
    expect(figure.closest('[data-slide]').hasAttribute('inert')).toBeTrue();
  });
});
