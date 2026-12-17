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
      expect(quote.mobile).toEqual([]);
    }
  });

  it('applies the 750 Mbps discount per extra unit without charging included benefits', () => {
    const configuration = createPlanConfiguration();
    configuration.additionalQuantities = { router: 2, ai: 1, camera: 1, mesh: 2 };
    expect(calculatePlanQuote(base, configuration).totalCents).toBe(34490);
    expect(calculatePlanQuote(premium, configuration).totalCents).toBe(35500);
    expect(calculatePlanQuote(premium, createPlanConfiguration()).totalCents).toBe(14500);
  });

  it('calculates every mobile tier with and without portability', () => {
    const tariffs = [4150, 5150, 5750, 6650, 9150];
    const withoutGb = [3, 5, 10, 15, 25];
    const withGb = [5, 8, 15, 20, 30];
    tariffs.forEach((tariff, index) => {
      for (const portability of ['without', 'with'] as const) {
        const id = `mobile-${index + 1}`;
        const configuration = { ...createPlanConfiguration(), mobileQuantities: { [id]: 2 }, portability };
        const quote = calculatePlanQuote(base, configuration);
        expect(quote.totalCents).toBe(11990 + 2 * tariff);
        expect(quote.mobile).toEqual([{ id, dataGb: (portability === 'with' ? withGb : withoutGb)[index], quantity: 2, portability }]);
      }
    });
  });

  it('combines different allowances and counts only allocated lines', () => {
    const configuration = { ...createPlanConfiguration(), mobileQuantities: { 'mobile-1': 2, 'mobile-2': 1 } };
    const quote = calculatePlanQuote(base, configuration);
    expect(quote.totalCents).toBe(25440);
    expect(quote.mobileLineCount).toBe(3);
    expect(quote.mobile.map(mobile => [mobile.dataGb, mobile.quantity])).toEqual([[3, 2], [5, 1]]);
    configuration.mobileQuantities['mobile-1'] = 3;
    expect(calculatePlanQuote(base, configuration).totalCents).toBe(29590);
    expect(calculatePlanQuote(base, configuration).mobileLineCount).toBe(4);
  });

  it('ignores unknown allowances, zero quantities and invalid quantities', () => {
    const configuration = { ...createPlanConfiguration(), mobileQuantities: { invalid: 5, 'mobile-1': -2, 'mobile-2': 3, 'mobile-3': 0 } };
    const quote = calculatePlanQuote(base, configuration);
    expect(quote.totalCents).toBe(27440);
    expect(quote.mobileLineCount).toBe(3);
    expect(quote.mobile).toEqual([{ id: 'mobile-2', dataGb: 5, quantity: 3, portability: 'without' }]);
    configuration.mobileQuantities['mobile-2'] = 0;
    expect(calculatePlanQuote(base, configuration).mobile).toEqual([]);
    expect(calculatePlanQuote(base, configuration).mobileLineCount).toBe(0);
    expect(calculatePlanQuote(base, configuration).totalCents).toBe(11990);
  });

  it('prices 15 GB differently according to portability', () => {
    const without = { ...createPlanConfiguration(), mobileQuantities: { 'mobile-4': 1 } };
    const withPortability = { ...without, portability: 'with' as const, mobileQuantities: { 'mobile-3': 1 } };
    expect(calculatePlanQuote(base, without).totalCents).toBe(18640);
    expect(calculatePlanQuote(base, withPortability).totalCents).toBe(17740);
    expect(calculatePlanQuote(base, without).mobile[0].dataGb).toBe(15);
    expect(calculatePlanQuote(base, withPortability).mobile[0].dataGb).toBe(15);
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
    first.mobileQuantities['mobile-2'] = 2;
    expect(second.additionalQuantities.router).toBe(0);
    expect(second.mobileQuantities['mobile-2']).toBe(0);
  });

  it('sends every selected mobile allowance without individual prices', () => {
    const configuration = { ...createPlanConfiguration(), mobileQuantities: { 'mobile-2': 1, 'mobile-3': 1 } };
    configuration.additionalQuantities = { router: 2, ai: 1, camera: 1, mesh: 1 };
    const message = quoteWhatsAppMessage('500 Mega (IA — HUB de 6 IAs)', calculatePlanQuote(base, configuration));
    expect(message).toContain('500 Mega (IA — HUB de 6 IAs)');
    expect(message).toContain('2 × Roteador extra');
    expect(message).toContain('1 × Roteador Mesh adicional');
    expect(message).toContain('Telefonia móvel: 2 linhas no total.');
    expect(message).toContain('1 linha de 5 GB, sem portabilidade');
    expect(message).toContain('1 linha de 10 GB, sem portabilidade');
    expect(message).toContain('Total mensal estimado: R$ 403,90');
    expect(message).not.toContain('51,50');
    expect(message).not.toContain('57,50');
  });
});
