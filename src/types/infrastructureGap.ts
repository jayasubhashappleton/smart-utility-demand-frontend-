export type GapSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type InfrastructureDomain =
  | 'Water Supply'
  | 'Water Demand'
  | 'Sewerage'
  | 'Drainage'
  | 'Urban Growth'
  | 'Operational';

export type GapType =
  | 'Supply Capacity Gap'
  | 'Household Connection Coverage Gap'
  | 'Water Quality Compliance Gap'
  | 'Sewer Capacity Gap'
  | 'Drainage Resilience Gap'
  | 'Infrastructure Growth Mismatch'
  | 'Storage Capacity Shortfall'
  | 'Pipeline Network Density Deficit';

export interface InfrastructureGap {
  id: string;
  domain: InfrastructureDomain;
  gapType: GapType;
  title: string;
  description: string;
  municipality: 'Tadepalli' | 'Mangalagiri';
  wardId: string;
  wardNo: number;
  wardName: string;
  location: string;
  severity: GapSeverity;
  evidence: string;
  impact: string;
  recommendedAction: string;
  expectedImpact: string;
  sourceMetrics: string[];
  confidence: number;
  impactScore?: number;
  estimatedBudgetLakhs?: number;
  urgencyWindow?: 'Immediate (0–3 Months)' | 'Short-Term (3–6 Months)' | 'Medium-Term (6–12 Months)';
}

export interface GapSummary {
  totalGaps: number;
  criticalGaps: number;
  highGaps: number;
  mediumGaps: number;
  lowGaps: number;
  affectedWardsCount: number;
  domainsCount: number;
  totalEstimatedBudgetLakhs?: number;
  avgImpactScore?: number;
}
