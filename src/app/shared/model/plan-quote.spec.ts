import { plans } from './plans';
import { calculatePlanQuote, createPlanConfiguration, normalizeQuantity, quoteWhatsAppMessage } from './plan-quote';

describe('Plan quotes', () => {
  const base = plans.find(plan => plan.id === '500')!;
  const premium = plans.find(plan => plan.id === '750')!;

  it('starts every residential plan at its original price with no extras', () => {
    for (const plan of plans.filter(plan => plan.type === 'residential')) {
      const quote = calculatePlanQuote(plan, createPlanConfiguration());
      expect(quote.totalCents).toBe(Math.round(plan.price! * 100));
      expect(quote.additionalServices).toEqual([]);
      expect(quote.mobile).toBeUndefined();
    }
  });

  it('applies the 750 Mbps discount per extra unit without charging included benefits', () => {
    const configuration = createPlanConfiguration();
    configuration.additionalQuantities = { router: 2, ai: 1, camera: 1 };
    expect(calculatePlanQuote(base, configuration).totalCents).toBe(22490);
    expect(calculatePlanQuote(premium, configuration).totalCents).toBe(23500);
    expect(calculatePlanQuote(premium, createPlanConfiguration()).totalCents).toBe(14500);
  });

  it('calculates every mobile tier with and without portability', () => {
    const tariffs = [4150, 5150, 5750, 6650, 9150];
    const withoutGb = [3, 5, 10, 15, 25];
    const withGb = [5, 8, 15, 20, 30];
    tariffs.forEach((tariff, index) => {
      for (const portability of ['without', 'with'] as const) {
        const configuration = { ...createPlanConfiguration(), mobilePlanId: `mobile-${index + 1}`, mobileQuantity: 2, portability };
        const quote = calculatePlanQuote(base, configuration);
        expect(quote.totalCents).toBe(11990 + 2 * tariff);
        expect(quote.mobile).toEqual({ dataGb: (portability === 'with' ? withGb : withoutGb)[index], quantity: 2, portability });
      }
    });
  });

  it('prices 15 GB differently according to portability', () => {
    const without = { ...createPlanConfiguration(), mobilePlanId: 'mobile-4', mobileQuantity: 1 };
    const withPortability = { ...without, portability: 'with' as const, mobilePlanId: 'mobile-3' };
    expect(calculatePlanQuote(base, without).totalCents).toBe(18640);
    expect(calculatePlanQuote(base, withPortability).totalCents).toBe(17740);
    expect(calculatePlanQuote(base, without).mobile!.dataGb).toBe(15);
    expect(calculatePlanQuote(base, withPortability).mobile!.dataGb).toBe(15);
  });

  it('ignores a missing mobile choice and removes zero-quantity lines', () => {
    const configuration = { ...createPlanConfiguration(), mobilePlanId: 'invalid', mobileQuantity: 5 };
    expect(calculatePlanQuote(base, configuration).totalCents).toBe(11990);
    configuration.mobilePlanId = 'mobile-5';
    configuration.mobileQuantity = 0;
    expect(calculatePlanQuote(base, configuration).mobile).toBeUndefined();
  });

  it('normalizes quantities to non-negative whole units', () => {
    for (const value of ['', -1, NaN, Infinity, 'invalid']) expect(normalizeQuantity(value)).toBe(0);
    expect(normalizeQuantity('3')).toBe(3);
    expect(normalizeQuantity(2.8)).toBe(2);
  });

  it('keeps separate quantity objects for separate cards', () => {
    const first = createPlanConfiguration();
    const second = createPlanConfiguration();
    first.additionalQuantities.router = 3;
    expect(second.additionalQuantities.router).toBe(0);
  });

  it('sends a complete quote with only the combined monthly total for mobile service', () => {
    const configuration = { ...createPlanConfiguration(), portability: 'with' as const, mobilePlanId: 'mobile-3', mobileQuantity: 2 };
    configuration.additionalQuantities = { router: 2, ai: 1, camera: 1 };
    const message = quoteWhatsAppMessage('500 Mega (IA — HUB de 6 IAs)', calculatePlanQuote(base, configuration));
    expect(message).toContain('500 Mega (IA — HUB de 6 IAs)');
    expect(message).toContain('2 × Roteador extra');
    expect(message).toContain('2 linhas de 15 GB, com portabilidade');
    expect(message).toContain('Total mensal estimado: R$ 339,90');
    expect(message).not.toContain('57,50');
  });
});
