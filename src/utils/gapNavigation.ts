/**
 * Utility navigation helper mapping an infrastructure gap domain
 * to the corresponding application subpage/tab and action label.
 */
export const getUtilityNavInfo = (domain: string, gapType?: string): { tab: string; fullLabel: string } => {
  if (gapType === 'Drainage Resilience Gap' || domain === 'Drainage') {
    return { tab: 'drainage', fullLabel: 'Inspect Flood Risk & Drainage →' };
  }
  switch (domain) {
    case 'Water Supply':
    case 'Water Demand':
      return { tab: 'utility-balance', fullLabel: 'Inspect Water Balance →' };
    case 'Sewerage':
      return { tab: 'utility-balance', fullLabel: 'Inspect Sewer & Sanitation →' };
    case 'Urban Growth':
      return { tab: 'urban-growth', fullLabel: 'Inspect Urban Growth →' };
    default:
      return { tab: 'ward-intel', fullLabel: 'Inspect Ward Registry →' };
  }
};
