export interface ServiceLength {
  id: string;
  label: string;
  price: number;
  refillPrice?: number;
}

export interface Service {
  id: string;
  name: string;
  category: string;
  label: string;
  description: string;
  price?: number;
  startingPrice?: number;
  featured?: boolean;
  lengths?: ServiceLength[];
}

export interface DesignOption {
  id: string;
  label: string;
  price: number;
}

export interface PerFingerAddOn {
  id: string;
  label: string;
  pricePerFinger: number;
}

export const REFILL_DISCOUNT: number;
export const SERVICES: Service[];
export const DESIGN_OPTIONS: DesignOption[];
export const PER_FINGER_ADD_ONS: PerFingerAddOn[];

export function formatNaira(value: number): string;
export function getStartingPrice(service: Service): number;
export function getServicePrice(service: Service, lengthId?: string): number;
export function getRefillPrice(service: Service, lengthId?: string): number;
export function getDepositBreakdown(total: number): {
  deposit: number;
  balance: number;
};
