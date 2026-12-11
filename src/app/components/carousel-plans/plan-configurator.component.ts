import { Component, ElementRef, EventEmitter, HostListener, Input, OnDestroy, Output, ViewChild } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Plan } from '../../shared/model/plans';
import { AdditionalServiceId, PlanConfiguration, additionalPriceCents, additionalServices, calculatePlanQuote, createPlanConfiguration, mobilePlans, normalizeQuantity } from '../../shared/model/plan-quote';
import { QuantitySelectorComponent } from './quantity-selector.component';

@Component({
  selector: 'app-plan-configurator',
  standalone: true,
  imports: [CurrencyPipe, QuantitySelectorComponent],
  templateUrl: './plan-configurator.component.html',
  styleUrl: './plan-configurator.component.scss',
})
export class PlanConfiguratorComponent implements OnDestroy {
  @Input({ required: true }) plan!: Plan;
  @Input({ required: true }) configuration!: PlanConfiguration;
  @Output() configurationChange = new EventEmitter<PlanConfiguration>();
  @ViewChild('configurationPanel') private panel!: ElementRef<HTMLElement>;
  @ViewChild('configurationTrigger') private trigger!: ElementRef<HTMLButtonElement>;
  isOpen = false;
  readonly services = additionalServices;
  readonly mobilePlans = mobilePlans;
  // Read current limits even during rapid edits before Angular's next render.
  readonly minimumMobileLines = () => this.selectedMobileLines;
  readonly mobileLimits = Object.fromEntries(mobilePlans.map(plan => [plan.id, () => this.mobileMaximum(plan.id)]));

  onBeforeToggle(event: Event): void {
    this.isOpen = (event as Event & { newState: string }).newState === 'open';
    // beforetoggle fires before the browser makes the popover measurable.
    if (this.isOpen) requestAnimationFrame(() => this.positionPanel());
  }

  close(): void {
    this.panel.nativeElement.hidePopover();
    this.trigger.nativeElement.focus({ preventScroll: true });
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  positionPanel(): void {
    const panel = this.panel?.nativeElement;
    if (!panel?.matches(':popover-open')) return;
    const anchor = this.trigger.nativeElement.getBoundingClientRect();
    const viewport = panel.ownerDocument.defaultView!;
    const edge = 12;
    const gap = 6;
    if (anchor.bottom < 0 || anchor.top > viewport.innerHeight) {
      panel.hidePopover();
      return;
    }
    const below = Math.max(0, viewport.innerHeight - anchor.bottom - gap - edge);
    const above = Math.max(0, anchor.top - gap - edge);
    const opensBelow = below >= 400 || below >= above;
    panel.style.maxHeight = `${Math.min(440, opensBelow ? below : above)}px`;
    const bounds = panel.getBoundingClientRect();
    panel.style.left = `${Math.max(edge, Math.min(anchor.left, viewport.innerWidth - bounds.width - edge))}px`;
    panel.style.top = `${opensBelow ? anchor.bottom + gap : Math.max(edge, anchor.top - gap - bounds.height)}px`;
  }

  ngOnDestroy(): void { this.panel?.nativeElement.hidePopover(); }

  get quote() { return calculatePlanQuote(this.plan, this.configuration); }
  get hasExtras(): boolean { return this.quote.additionalServices.length > 0 || this.quote.mobile.length > 0; }
  get selectedMobileLines(): number { return this.quote.mobile.reduce((total, mobile) => total + mobile.quantity, 0); }

  mobileMaximum(id: string): number {
    return normalizeQuantity(this.configuration.mobileQuantities[id]) + Math.max(0, this.configuration.mobileLineLimit - this.selectedMobileLines);
  }

  servicePrice(service: typeof additionalServices[number]): number { return additionalPriceCents(this.plan, service) / 100; }

  setAdditional(id: AdditionalServiceId, quantity: number): void {
    this.update({ ...this.configuration, additionalQuantities: { ...this.configuration.additionalQuantities, [id]: normalizeQuantity(quantity) } });
  }
  setPortability(value: string): void {
    this.update({ ...this.configuration, portability: value === 'with' ? 'with' : 'without' });
  }
  setMobilePlanQuantity(id: string, quantity: number): void {
    if (!mobilePlans.some(plan => plan.id === id)) return;
    this.update({ ...this.configuration, mobileQuantities: {
      ...this.configuration.mobileQuantities, [id]: Math.min(normalizeQuantity(quantity), this.mobileMaximum(id)),
    } });
  }
  setMobileLineLimit(quantity: number): void {
    // Keep chosen lines: the user decides which allowance to remove first.
    this.update({ ...this.configuration, mobileLineLimit: Math.max(this.selectedMobileLines, normalizeQuantity(quantity)) });
  }
  reset(): void { this.update(createPlanConfiguration()); }

  private update(configuration: PlanConfiguration): void {
    // Preserve rapid edits before the next coalesced Angular render.
    this.configuration = configuration;
    this.configurationChange.emit(configuration);
  }
}
