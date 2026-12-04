/**
 * Canonical Engineering Parameters & CPHEEO Benchmark Utilities
 * 
 * Sourced strictly from Central Public Health and Environmental Engineering Organisation (CPHEEO)
 * Manual on Sewerage & Sewage Treatment and Water Supply benchmarks.
 */

// ── Central Normative Benchmarks ─────────────────────────────────────────────
export const CPHEEO_WATER_DEMAND_LPCD = 135.0; // Litres per Capita per Day benchmark
export const SEWAGE_RETURN_FACTOR = 0.80;      // 80% CPHEEO standard sewage return assumption
export const DEFAULT_NRW_FRACTION = 0.20;      // 20% Non-Revenue Water transmission loss baseline
export const PEAKING_FACTOR = 1.08;            // Peak-day hydraulic design multiplier (for peak capacity checks only)
export const SEWER_SAFETY_BUFFER = 1.05;       // CPHEEO safety margin on sewer trunkline capacity sizing

// ── Mathematical Engineering Calculation Helpers ──────────────────────────────

/**
 * Calculates Net Daily Water Demand (MLD) required by the population.
 * Water Demand (MLD) = Population × LPCD / 1,000,000
 */
export const calculateWaterDemandMLD = (population: number, lpcd = CPHEEO_WATER_DEMAND_LPCD): number => {
  if (!population || population <= 0) return 0;
  return (population * lpcd) / 1e6;
};

/**
 * Calculates Gross Required Bulk Water Supply (MLD) accounting for distribution/transmission NRW losses.
 * Required Bulk Supply (MLD) = Net Water Demand (MLD) / (1 - NRW)
 */
export const calculateRequiredBulkSupplyMLD = (waterDemandMld: number, nrwFraction = DEFAULT_NRW_FRACTION): number => {
  if (!waterDemandMld || waterDemandMld <= 0) return 0;
  const safeNrw = Math.min(0.60, Math.max(0.0, nrwFraction));
  return waterDemandMld / Math.max(0.01, 1.0 - safeNrw);
};

/**
 * Calculates Gross Sewage Generation (MLD) using the CPHEEO sewage return factor
 * applied to the applicable water supply basis.
 * Sewage Generation (MLD) = Required Bulk Water Supply (MLD) × Sewage Return Factor (0.80)
 */
export const calculateSewageGenerationMLD = (
  requiredBulkSupplyMld: number,
  returnFactor = SEWAGE_RETURN_FACTOR
): number => {
  if (!requiredBulkSupplyMld || requiredBulkSupplyMld <= 0) return 0;
  return requiredBulkSupplyMld * returnFactor;
};

/**
 * Calculates Sewered Wastewater Flow (MLD) entering the municipal sewer collection network.
 * Sewered Flow (MLD) = Gross Sewage Generation (MLD) × Sewer Network Coverage Fraction
 */
export const calculateSeweredWastewaterMLD = (
  grossSewageMld: number,
  sewerCoverageFraction = 0.92
): number => {
  if (!grossSewageMld || grossSewageMld <= 0) return 0;
  const safeCov = Math.min(1.0, Math.max(0.0, sewerCoverageFraction));
  return grossSewageMld * safeCov;
};

/**
 * Calculates Potential Reusable / Reclaimed Water (MLD) from treated wastewater.
 * Reusable Water does NOT reduce gross wastewater generated at source.
 * Reusable Water (MLD) = Sewered Wastewater Flow (MLD) × Reuse Fraction
 */
export const calculateReusableWaterMLD = (
  seweredWastewaterMld: number,
  reuseFraction = 0.0
): number => {
  if (!seweredWastewaterMld || seweredWastewaterMld <= 0) return 0;
  const safeReuse = Math.min(1.0, Math.max(0.0, reuseFraction));
  return seweredWastewaterMld * safeReuse;
};

/**
 * Quantifies the before-vs-after calculation difference between the old demand-based formula
 * and the corrected CPHEEO supply-based formula.
 */
export const calculateSewageDifference = (
  waterDemandMld: number,
  requiredBulkSupplyMld: number,
  returnFactor = SEWAGE_RETURN_FACTOR
) => {
  const oldDemandBasedSewage = waterDemandMld * returnFactor;
  const correctSupplyBasedSewage = requiredBulkSupplyMld * returnFactor;
  const absoluteDifference = correctSupplyBasedSewage - oldDemandBasedSewage;
  const relativeUnderestimationPct =
    correctSupplyBasedSewage > 0 ? (absoluteDifference / correctSupplyBasedSewage) * 100 : 0;

  return {
    oldDemandBasedSewage: parseFloat(oldDemandBasedSewage.toFixed(3)),
    correctSupplyBasedSewage: parseFloat(correctSupplyBasedSewage.toFixed(3)),
    absoluteDifference: parseFloat(absoluteDifference.toFixed(3)),
    relativeUnderestimationPct: parseFloat(relativeUnderestimationPct.toFixed(1))
  };
};
