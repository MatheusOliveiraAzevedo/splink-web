import { Component, HostBinding, inject, OnInit, OnDestroy } from '@angular/core';
import { CurrencyPipe, DOCUMENT } from '@angular/common';
import { includedInAllPlans, Plan, plans, configurationCarrousel } from '../../shared/model/plans';
import { GeneralUtils } from '../../shared/generalutils';
import { CarouselModule } from 'primeng/carousel';
import { CarouselTouchDirectionDirective } from './carousel-touch-direction.directive';
import { PlanConfiguratorComponent } from './plan-configurator.component';
import { PlanConfiguration, calculatePlanQuote, createPlanConfiguration, quoteWhatsAppMessage } from '../../shared/model/plan-quote';

@Component({
  selector: 'app-carousel-plans',
  standalone: true,
  imports: [CarouselModule, CurrencyPipe, CarouselTouchDirectionDirective, PlanConfiguratorComponent],
  templateUrl: './carousel-plans.component.html',
  styleUrl: './carousel-plans.component.scss'
})
export class CarouselPlansComponent implements OnInit, OnDestroy {

  @HostBinding('class') class = 'd-flex flex-column align-items-center py-6'
  plans = plans;
  included = includedInAllPlans;
  selectedOptions: Record<string, string> = {};
  configurations: Record<string, PlanConfiguration> = Object.fromEntries(
    plans.filter(plan => plan.type === 'residential').map(plan => [plan.id, createPlanConfiguration()]),
  );
  generalUtils = new GeneralUtils;
  responsiveOptions = configurationCarrousel;

  private document = inject(DOCUMENT);
  private structuredData?: HTMLScriptElement;

  ngOnInit(): void {
    const script = this.document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'plans-structured-data';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': this.plans.map(plan => ({
        '@type': 'Product',
        name: `${plan.name} – SP-Link`,
        description: `${plan.description} ${plan.benefits.join('. ')}.${plan.price === null ? ' Valor sob consulta.' : ''}`,
        brand: { '@type': 'Brand', name: 'SP-Link' },
        category: 'Internet Fibra Óptica',
        url: 'https://sp-link.com.br/#plans',
        ...(plan.price !== null ? {
          offers: {
            '@type': 'Offer',
            price: plan.price.toFixed(2),
            priceCurrency: 'BRL',
            url: 'https://sp-link.com.br/#plans',
          },
        } : {}),
      })),
    });
    this.document.head.appendChild(script);
    this.structuredData = script;
  }

  ngOnDestroy(): void {
    this.structuredData?.remove();
  }

  totalPrice(plan: Plan): number {
    return calculatePlanQuote(plan, this.configurations[plan.id]).totalCents / 100;
  }

  goToWhatsApp(plan: Plan) {
    const selectedOption = this.selectedOptions[plan.id] ?? plan.options?.[0]?.id;
    const option = plan.options?.find(option => option.id === selectedOption);
    const chosenPlan = option ? { id: `${plan.id}-${option.id}`, name: `${plan.name} (${option.label})` } : plan;
    const message = plan.price !== null
      ? quoteWhatsAppMessage(chosenPlan.name, calculatePlanQuote(plan, this.configurations[plan.id]))
      : undefined;
    this.generalUtils.abrirWhatsApp({ position: 'plans', plan: chosenPlan }, message);
  }
}
