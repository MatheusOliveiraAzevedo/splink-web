import { Component, EventEmitter, Input, Output } from '@angular/core';
import { normalizeQuantity } from '../../shared/model/plan-quote';

@Component({
  selector: 'app-quantity-selector',
  standalone: true,
  template: `
    <div class="quantity">
      <button type="button" [disabled]="disabled || value <= minimum" [attr.aria-label]="'Diminuir quantidade de ' + label" (click)="change(value - 1)">−</button>
      <input type="number" [id]="inputId" [value]="value" [disabled]="disabled" [min]="minimum" [attr.max]="maximum === Infinity ? null : maximum" step="1" inputmode="numeric"
        [attr.aria-label]="'Quantidade de ' + label" (input)="onInput($event)">
      <button type="button" [disabled]="disabled || value >= maximum" [attr.aria-label]="'Aumentar quantidade de ' + label" (click)="change(value + 1)">+</button>
    </div>
  `,
  styles: [`
    :host { display: inline-block; }
    .quantity { display: inline-grid; grid-template-columns: repeat(3, 2.75rem); border: 1px solid var(--theme-border); border-radius: .65rem; overflow: hidden; background: var(--theme-surface); }
    button, input { width: 100%; min-width: 0; height: 44px; border: 0; border-radius: 0; padding: 0; text-align: center; background: transparent; font-size: 1rem; }
    button { color: var(--theme-accent); font-weight: 700; }
    input { color: var(--theme-text); appearance: textfield; -moz-appearance: textfield; }
    input::-webkit-inner-spin-button, input::-webkit-outer-spin-button { appearance: none; margin: 0; }
    button:hover:not(:disabled) { background: color-mix(in srgb, var(--theme-accent) 12%, transparent); }
    button:disabled, input:disabled { opacity: .4; }
    button:focus-visible, input:focus-visible { outline: 2px solid var(--theme-accent); outline-offset: -3px; }
  `],
})
export class QuantitySelectorComponent {
  @Input({ required: true }) inputId!: string;
  @Input({ required: true }) label!: string;
  @Input() value = 0;
  @Input() disabled = false;
  @Input() min: number | (() => number) = 0;
  @Input() max: number | (() => number) = Infinity;
  readonly Infinity = Infinity;
  @Output() valueChange = new EventEmitter<number>();

  get minimum(): number { return typeof this.min === 'function' ? this.min() : this.min; }
  get maximum(): number { return typeof this.max === 'function' ? this.max() : this.max; }

  change(value: unknown): void {
    if (!this.disabled) {
      this.value = Math.max(this.minimum, Math.min(this.maximum, normalizeQuantity(value)));
      this.valueChange.emit(this.value);
    }
  }
  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.change(input.value);
    input.value = String(this.value);
  }
}
