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
    expect(highlighted.textContent).not.toContain('Upload');
    expect(highlighted.textContent).toContain('Download');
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

  it('removes the fixed mobile bundle from cards and structured offers', () => {
    expect(component.plans.map(plan => plan.id)).toEqual(['170', '250', '500', '750', 'custom']);
    expect(fixture.nativeElement.querySelector('[data-plan-id="500-telefonia"]')).toBeNull();
    const products = JSON.parse(document.getElementById('plans-structured-data')!.textContent!)['@graph'];
    expect(products.map((product: any) => product.offers?.price ?? null)).toEqual(['84.90', '99.90', '119.90', '145.00', null]);
  });

  it('updates each card independently and resets quantities without changing the included benefit', () => {
    const quantity = (id: string, value: string) => {
      const input: HTMLInputElement = fixture.nativeElement.querySelector('#' + id);
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
    };
    component.selectedOptions['500'] = 'ia';
    const summary = () => fixture.nativeElement.querySelector('[data-plan-id="500"] .configurator-selection');
    expect(summary()).toBeNull();
    quantity('extra-500-router', '2');
    quantity('extra-500-ai', '1');
    quantity('extra-500-camera', '1');
    quantity('extra-500-mesh', '1');
    expect(component.totalPrice(component.plans[2])).toBe(294.9);
    expect(summary().textContent).toContain('2 × Roteador extra');
    expect(summary().textContent).toContain('1 × HUB de IA');
    expect(summary().textContent).toContain('1 × Câmera Wi-Fi');
    expect(summary().textContent).toContain('1 × Roteador Mesh adicional');
    quantity('extra-500-router', '0');
    expect(summary().textContent).not.toContain('Roteador extra');
    quantity('extra-500-router', '2');
    expect(component.totalPrice(component.plans[3])).toBe(145);
    quantity('extra-750-router', '2');
    quantity('extra-750-ai', '1');
    quantity('extra-750-camera', '1');
    expect(component.totalPrice(component.plans[3])).toBe(255);
    expect(component.totalPrice(component.plans[2])).toBe(294.9);
    fixture.nativeElement.querySelector('[data-plan-id="500"] .configurator__reset').click();
    fixture.detectChanges();
    expect(component.totalPrice(component.plans[2])).toBe(119.9);
    expect(summary()).toBeNull();
    expect(component.selectedOptions['500']).toBe('ia');
    expect(component.configurations['500'].additionalQuantities.mesh).toBe(0);
    expect(component.totalPrice(component.plans[3])).toBe(255);
  });

  it('combines any allowance quantities and updates line counts, the card and WhatsApp', () => {
    const open = spyOn(window, 'open');
    const input = (id: string, value: string) => {
      const element: HTMLInputElement = fixture.nativeElement.querySelector('#' + id);
      element.value = value;
      element.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      return element;
    };
    const card: HTMLElement = fixture.nativeElement.querySelector('[data-plan-id="500"]');
    const tier = (index: number) => 'mobile-plan-500-mobile-' + index;
    const labels = () => Array.from(card.querySelectorAll('.mobile-allowances label')).map(label => label.textContent!.trim());
    expect(labels()).toEqual(['3 GB', '5 GB', '10 GB', '15 GB', '25 GB']);
    expect(card.querySelector('#mobile-quantity-500')).toBeNull();
    expect(card.querySelector<HTMLInputElement>('#' + tier(1))!.disabled).toBeFalse();
    input(tier(1), '2');
    input(tier(2), '1');
    expect(component.totalPrice(component.plans[2])).toBe(254.4);
    const summary = () => card.querySelector('.configurator-selection');
    expect(summary()!.textContent).toContain('3 linhas no total');
    expect(summary()!.textContent).toContain('2 linhas de 3 GB');
    expect(summary()!.textContent).toContain('1 linha de 5 GB');
    expect(summary()!.textContent).toContain('sem portabilidade');
    expect(summary()!.textContent).not.toContain('R$');
    expect(card.querySelectorAll('fieldset')[1].textContent).not.toContain('R$');
    expect(card.querySelectorAll('fieldset')[1].textContent).toContain('3 linhas selecionadas');
    // Further quantities stay independent of the lines already selected.
    input(tier(3), '4');
    expect(component.totalPrice(component.plans[2])).toBe(484.4);
    expect(summary()!.textContent).toContain('7 linhas no total');
    input(tier(3), '-1');
    expect(component.totalPrice(component.plans[2])).toBe(254.4);
    component.goToWhatsApp(component.plans[2]);
    const message = new URL(open.calls.mostRecent().args[0] as string).searchParams.get('text')!;
    expect(message).toContain('Telefonia móvel: 3 linhas no total.');
    expect(message).toContain('2 linhas de 3 GB, sem portabilidade');
    expect(message).toContain('1 linha de 5 GB, sem portabilidade');
    expect(message).toContain('Total mensal estimado: R$ 254,40');
    expect(message).not.toContain('41,50');
    expect(message).not.toContain('51,50');
    const portability: HTMLSelectElement = card.querySelector('#portability-500')!;
    portability.value = 'with';
    portability.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(labels()).toEqual(['5 GB', '8 GB', '15 GB', '20 GB', '30 GB']);
    expect(summary()!.textContent).toContain('2 linhas de 5 GB');
    expect(summary()!.textContent).toContain('1 linha de 8 GB');
    expect(summary()!.textContent).toContain('com portabilidade');
    expect(component.totalPrice(component.plans[2])).toBe(254.4);
    input(tier(1), '0');
    expect(component.totalPrice(component.plans[2])).toBe(171.4);
    expect(summary()!.textContent).toContain('1 linha no total');
    input(tier(2), '0');
    expect(summary()).toBeNull();
    expect(component.totalPrice(component.plans[2])).toBe(119.9);
  });

  it('preserves multiple mobile quantities during rapid edits before the next render', () => {
    const first: HTMLInputElement = fixture.nativeElement.querySelector('#mobile-plan-500-mobile-1');
    const second: HTMLInputElement = fixture.nativeElement.querySelector('#mobile-plan-500-mobile-2');
    first.value = '2';
    first.dispatchEvent(new Event('input'));
    second.value = '1';
    second.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(first.value).toBe('2');
    expect(second.value).toBe('1');
    expect(component.totalPrice(component.plans[2])).toBe(254.4);
    expect(component.configurations['500'].mobileQuantities['mobile-1']).toBe(2);
    expect(component.configurations['500'].mobileQuantities['mobile-2']).toBe(1);
  });

  it('keeps consecutive edits and quick increments before the next render', () => {
    for (const [id, value] of [['router', '2'], ['ai', '1'], ['camera', '1']]) {
      const input: HTMLInputElement = fixture.nativeElement.querySelector('#extra-500-' + id);
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    fixture.detectChanges();
    expect(component.totalPrice(component.plans[2])).toBe(244.9);
    const plus = fixture.nativeElement.querySelector('app-quantity-selector:has(#extra-500-router) button:last-child');
    plus.click();
    plus.click();
    fixture.detectChanges();
    expect(component.configurations['500'].additionalQuantities.router).toBe(4);
    expect(component.totalPrice(component.plans[2])).toBe(294.9);
  });

  it('opens a nonmodal dropdown and preserves the quote when closing and reopening it', () => {
    const card: HTMLElement = fixture.nativeElement.querySelector('[data-plan-id="500"]');
    const trigger = card.querySelector<HTMLButtonElement>('.configurator-trigger')!;
    const panel = card.querySelector<HTMLElement>('[popover]')!;
    trigger.click();
    fixture.detectChanges();
    expect(panel.matches(':popover-open')).toBeTrue();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(panel.matches(':modal')).toBeFalse();
    expect(panel.getAttribute('aria-labelledby')).toBe('configuration-title-500');
    const input = panel.querySelector<HTMLInputElement>('#extra-500-router')!;
    input.value = '2';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.totalPrice(component.plans[2])).toBe(169.9);
    panel.querySelector<HTMLButtonElement>('.configurator__done')!.click();
    fixture.detectChanges();
    expect(panel.matches(':popover-open')).toBeFalse();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent).toContain('Configurado');
    trigger.click();
    fixture.detectChanges();
    expect(input.value).toBe('2');
    expect(panel.querySelector('.configurator__total')!.textContent).toContain('169,90');
    fixture.destroy();
    expect(document.querySelector('app-plan-configurator :popover-open')).toBeNull();
  });
});
