import type { Plan } from './plans';

export type AdditionalServiceId = 'router' | 'ai' | 'camera' | 'mesh';
export type Portability = 'without' | 'with';
export const AI_HUB_MONTHLY_CENTS = 5000;
export const MESH_ROUTER_MONTHLY_CENTS = 5000;

export const additionalServices: {
  id: AdditionalServiceId; label: string; standardCents: number; premiumCents: number;
}[] = [
  { id: 'router', label: 'Roteador extra', standardCents: 2500, premiumCents: 2000 },
  { id: 'ai', label: 'HUB de IA', standardCents: AI_HUB_MONTHLY_CENTS, premiumCents: AI_HUB_MONTHLY_CENTS },
  { id: 'camera', label: 'Câmera Wi-Fi', standardCents: 2500, premiumCents: 2000 },
  { id: 'mesh', label: 'Roteador Mesh adicional', standardCents: MESH_ROUTER_MONTHLY_CENTS, premiumCents: MESH_ROUTER_MONTHLY_CENTS },
];

// Tariffs are used only for calculation, never rendered as individual prices.
export const mobilePlans = [
  { id: 'mobile-1', withoutGb: 3, withGb: 5, monthlyCents: 4150 },
  { id: 'mobile-2', withoutGb: 5, withGb: 8, monthlyCents: 5150 },
  { id: 'mobile-3', withoutGb: 10, withGb: 15, monthlyCents: 5750 },
  { id: 'mobile-4', withoutGb: 15, withGb: 20, monthlyCents: 6650 },
  { id: 'mobile-5', withoutGb: 25, withGb: 30, monthlyCents: 9150 },
];

export interface PlanConfiguration {
  additionalQuantities: Record<AdditionalServiceId, number>;
  portability: Portability;
  mobileQuantities: Record<string, number>;
}

export interface PlanQuote {
  baseCents: number;
  additionalServices: { id: AdditionalServiceId; label: string; quantity: number }[];
  mobile: { id: string; dataGb: number; quantity: number; portability: Portability }[];
  mobileLineCount: number;
  totalCents: number;
}

export function createPlanConfiguration(): PlanConfiguration {
  return {
    additionalQuantities: { router: 0, ai: 0, camera: 0, mesh: 0 }, portability: 'without',
    mobileQuantities: Object.fromEntries(mobilePlans.map(plan => [plan.id, 0])),
  };
}

export function normalizeQuantity(value: unknown): number {
  const quantity = Math.trunc(Number(value));
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 0;
}

export function additionalPriceCents(plan: Plan, service: typeof additionalServices[number]): number {
  return plan.download === 750 ? service.premiumCents : service.standardCents;
}

export function calculatePlanQuote(plan: Plan, configuration: PlanConfiguration): PlanQuote {
  const baseCents = Math.round((plan.price ?? 0) * 100);
  const selectedServices = additionalServices.flatMap(service => {
    const quantity = normalizeQuantity(configuration.additionalQuantities[service.id]);
    return quantity ? [{ id: service.id, label: service.label, quantity }] : [];
  });
  const extrasCents = selectedServices.reduce((sum, selected) => {
    const service = additionalServices.find(service => service.id === selected.id)!;
    return sum + additionalPriceCents(plan, service) * selected.quantity;
  }, 0);
  const mobile = mobilePlans.flatMap(mobilePlan => {
    const quantity = normalizeQuantity(configuration.mobileQuantities[mobilePlan.id]);
    return quantity ? [{
      id: mobilePlan.id,
      dataGb: configuration.portability === 'with' ? mobilePlan.withGb : mobilePlan.withoutGb,
      quantity, portability: configuration.portability,
    }] : [];
  });
  const mobileCents = mobile.reduce((sum, selected) => sum + mobilePlans.find(plan => plan.id === selected.id)!.monthlyCents * selected.quantity, 0);
  return {
    baseCents,
    additionalServices: selectedServices,
    mobile,
    mobileLineCount: mobile.reduce((total, selected) => total + selected.quantity, 0),
    totalCents: baseCents + extrasCents + mobileCents,
  };
}

export function formatMonthlyPrice(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100).replace(/\u00a0/g, ' ');
}

export function quoteWhatsAppMessage(planName: string, quote: PlanQuote): string {
  return [
    'Olá! Vim pelo site e montei este orçamento:',
    `Plano: ${planName}.`,
    ...(quote.additionalServices.length ? ['Serviços adicionais:', ...quote.additionalServices.map(service => `- ${service.quantity} × ${service.label}`)] : []),
    ...(quote.mobile.length ? [`Telefonia móvel: ${quote.mobileLineCount} ${quote.mobileLineCount === 1 ? 'linha' : 'linhas'} no total.`, ...quote.mobile.map(mobile => `- ${mobile.quantity} ${mobile.quantity === 1 ? 'linha' : 'linhas'} de ${mobile.dataGb} GB, ${mobile.portability === 'with' ? 'com' : 'sem'} portabilidade.`)] : []),
    `Total mensal estimado: ${formatMonthlyPrice(quote.totalCents)}.`,
    'Quero confirmar a viabilidade e as condições de contratação.',
  ].join('\n');
}
