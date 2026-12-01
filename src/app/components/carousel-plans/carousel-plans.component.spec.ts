import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { CarouselPlansComponent } from './carousel-plans.component';

registerLocaleData(localePt, 'pt-BR');

describe('CarouselPlansComponent', () => {
  let component: CarouselPlansComponent;
  let fixture: ComponentFixture<CarouselPlansComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CarouselPlansComponent],
      providers: [provideNoopAnimations(), { provide: LOCALE_ID, useValue: 'pt-BR' }],
    }).compileComponents();
    fixture = TestBed.createComponent(CarouselPlansComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders selectable plan details and highlights 500 Mega inside the carousel', () => {
    const carousel = fixture.nativeElement.querySelector('p-carousel');
    const cards: HTMLElement[] = Array.from(carousel.querySelectorAll('article'));
    expect(cards.length).toBe(component.plans.length);
    const highlighted = carousel.querySelector('.plan-card--highlight');
    expect(highlighted.textContent).toContain('500');
    expect(highlighted.textContent).toContain('119,90');
    expect(highlighted.textContent).toContain('Upload');
    expect(highlighted.textContent).toContain('WatchTV');
    expect(highlighted.textContent).toContain('Instalação gratuita');
    expect(highlighted.textContent).toContain('Fidelidade de 12 meses');
  });

  it('keeps structured prices in sync and never publishes consultation plans as free', () => {
    const script = document.getElementById('plans-structured-data')!;
    const products = JSON.parse(script.textContent!)['@graph'];
    component.plans.forEach((plan, index) => {
      if (plan.price === null) {
        expect(products[index].offers).toBeUndefined();
        expect(products[index].description).toContain('Valor sob consulta');
      } else {
        expect(products[index].offers.price).toBe(plan.price.toFixed(2));
        expect(products[index].offers.priceCurrency).toBe('BRL');
      }
    });
  });

  it('removes its structured data when leaving the home page', () => {
    fixture.destroy();
    expect(document.getElementById('plans-structured-data')).toBeNull();
  });

  it('opens WhatsApp with the chosen plan', () => {
    spyOn(component.generalUtils, 'registrarCliqueWhatsApp');
    const open = spyOn(window, 'open');
    component.goToWhatsApp(component.plans[2]);
    expect(decodeURIComponent(open.calls.mostRecent().args[0] as string)).toContain('500 Mega');
    expect(component.generalUtils.registrarCliqueWhatsApp).toHaveBeenCalledWith({ position: 'plans', plan: { id: '500-streaming', name: '500 Mega (Streaming — WatchTV)' } });
    component.selectedOptions['500'] = 'ia';
    component.goToWhatsApp(component.plans[2]);
    expect(decodeURIComponent(open.calls.mostRecent().args[0] as string)).toContain('HUB de 6 IAs');
    expect(component.generalUtils.registrarCliqueWhatsApp).toHaveBeenCalledWith({ position: 'plans', plan: { id: '500-ia', name: '500 Mega (IA — HUB de 6 IAs)' } });
  });

  it('renders the additional 500 Mega mobile bundle with its price and included services', () => {
    const card = fixture.nativeElement.querySelector('[data-plan-id="500-telefonia"]');
    expect(card.getAttribute('aria-label')).toBe('500 Mega + Telefonia');
    for (const text of ['500', '177,40', '6 IAs', 'WatchTV', '15 GB', 'Ligações ilimitadas', 'WhatsApp livre', 'Google Maps livre', 'Waze livre']) {
      expect(card.textContent).toContain(text);
    }
    const products = JSON.parse(document.getElementById('plans-structured-data')!.textContent!)['@graph'];
    expect(products.find((product: { name: string }) => product.name === '500 Mega + Telefonia – SP-Link').offers.price).toBe('177.40');
  });

  it('keeps both 500 Mega choices independent and identifies the mobile bundle in WhatsApp', () => {
    const open = spyOn(window, 'open');
    spyOn(component.generalUtils, 'registrarCliqueWhatsApp');
    const baseSelect: HTMLSelectElement = fixture.nativeElement.querySelector('#plan-option-500');
    const mobileSelect: HTMLSelectElement = fixture.nativeElement.querySelector('#plan-option-500-telefonia');
    const choose = (select: HTMLSelectElement, value: string) => {
      select.value = value;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    choose(baseSelect, 'ia');
    expect(mobileSelect.value).toBe('streaming');
    const mobile = component.plans.find(plan => plan.id === '500-telefonia')!;
    component.goToWhatsApp(mobile);
    expect(decodeURIComponent(open.calls.mostRecent().args[0] as string)).toContain('500 Mega + Telefonia (Streaming — WatchTV)');
    expect(component.generalUtils.registrarCliqueWhatsApp).toHaveBeenCalledWith({ position: 'plans', plan: { id: '500-telefonia-streaming', name: '500 Mega + Telefonia (Streaming — WatchTV)' } });

    choose(mobileSelect, 'ia');
    choose(baseSelect, 'streaming');
    expect(mobileSelect.value).toBe('ia');
    component.goToWhatsApp(mobile);
    expect(decodeURIComponent(open.calls.mostRecent().args[0] as string)).toContain('500 Mega + Telefonia (IA — HUB de 6 IAs)');
    expect(component.generalUtils.registrarCliqueWhatsApp).toHaveBeenCalledWith({ position: 'plans', plan: { id: '500-telefonia-ia', name: '500 Mega + Telefonia (IA — HUB de 6 IAs)' } });
  });
});
