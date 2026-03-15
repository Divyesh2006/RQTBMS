import type { MenuItem, PortionSize } from '@/types';

export const PORTION_ORDER: PortionSize[] = ['quarter', 'half', 'full'];

export const PORTION_LABELS: Record<PortionSize, string> = {
  quarter: 'Quarter',
  half: 'Half',
  full: 'Full',
};

export const isPortionSize = (value: unknown): value is PortionSize => {
  return value === 'quarter' || value === 'half' || value === 'full';
};

export const getAvailablePortions = (
  item: Pick<MenuItem, 'portionPrices'>
): PortionSize[] => {
  return PORTION_ORDER.filter(
    (size) => typeof item.portionPrices?.[size] === 'number'
  );
};

export const getDefaultPortion = (
  item: Pick<MenuItem, 'portionPrices'>
): PortionSize | undefined => {
  const available = getAvailablePortions(item);
  if (available.includes('full')) return 'full';
  return available[0];
};

export const getPortionPrice = (
  item: Pick<MenuItem, 'price' | 'portionPrices'>,
  portionSize?: PortionSize
): number => {
  if (
    portionSize &&
    typeof item.portionPrices?.[portionSize] === 'number'
  ) {
    return item.portionPrices[portionSize] as number;
  }

  return item.price;
};

export const getCartItemId = (menuItemId: string, portionSize?: PortionSize) => {
  return `${menuItemId}::${portionSize || 'default'}`;
};

export const formatPortionLabel = (portionSize?: PortionSize) => {
  return portionSize ? PORTION_LABELS[portionSize] : 'Regular';
};
