import { CategoryKind } from './enums.js';

export interface DefaultCategoryPreset {
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
}

/** Default Italian category preset seeded for every new workspace. */
export const DEFAULT_ITALIAN_CATEGORIES: readonly DefaultCategoryPreset[] = [
  { name: 'Casa', kind: CategoryKind.EXPENSE, icon: 'home', color: '#0F766E' },
  { name: 'Alimentari', kind: CategoryKind.EXPENSE, icon: 'shopping-cart', color: '#CA8A04' },
  { name: 'Trasporti', kind: CategoryKind.EXPENSE, icon: 'car', color: '#2563EB' },
  { name: 'Tempo libero', kind: CategoryKind.EXPENSE, icon: 'sparkles', color: '#7C3AED' },
  { name: 'Salute', kind: CategoryKind.EXPENSE, icon: 'heart-pulse', color: '#DC2626' },
  { name: 'Utenze', kind: CategoryKind.EXPENSE, icon: 'zap', color: '#EA580C' },
  { name: 'Stipendio', kind: CategoryKind.INCOME, icon: 'wallet', color: '#15803D' },
  { name: 'Altro', kind: CategoryKind.EXPENSE, icon: 'ellipsis', color: '#64748B' },
];
