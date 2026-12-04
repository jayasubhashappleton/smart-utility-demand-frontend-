import { InfrastructureGap, GapSummary, WardYearlyData } from '../types';
import { Municipality, isWardInMunicipality, extractWardNoFromId } from '../utils/wardFilters';
import { api } from './api';

export const infrastructureGapService = {
  /**
   * Primary method: Fetches gaps from backend API with fallback client-side derivation
   */
  getGaps: async (
    year: number = 2025,
    municipality: Municipality = 'none',
    wardId?: string | null,
    yearlyDataFallback?: WardYearlyData[]
  ): Promise<InfrastructureGap[]> => {
    try {
      const muniParam = municipality !== 'none' ? municipality : undefined;
      const apiGaps = await api.getInfrastructureGaps(year, muniParam);

      let filtered = apiGaps;
      if (wardId) {
        filtered = filtered.filter(g => g.wardId === wardId);
      }
      return filtered;
    } catch (err) {
      console.warn('Backend gap API unavailable, deriving gaps from client-side records:', err);
      if (yearlyDataFallback) {
        return infrastructureGapService.deriveGapsFromYearlyData(yearlyDataFallback, year, municipality, wardId);
      }
      return [];
    }
  },

  /**
   * Deterministic client-side derivation engine (Fallback & offline resilience)
   */
  deriveGapsFromYearlyData: (
    yearlyData: WardYearlyData[],
    year: number = 2025,
    municipality: Municipality = 'none',
    wardId?: string | null
  ): InfrastructureGap[] => {
    const gaps: InfrastructureGap[] = [];
    const yearRecords = yearlyData.filter(d => d.year === year);

    for (const row of yearRecords) {
      const wNo = row.ward_no ?? extractWardNoFromId(row.ward_id) ?? 0;
      if (wNo === 0) continue;

      // Filter by municipality context
      if (!isWardInMunicipality(wNo, municipality)) continue;

      // Filter by ward context drill-down
      if (wardId && row.ward_id !== wardId) continue;

      const wName = row.ward_name || `Ward ${wNo}`;
      const muniName = wNo <= 32 ? 'Tadepalli' : 'Mangalagiri';
      const locationStr = `${muniName} — Ward ${wNo}: ${wName}`;
      const households = row.households_total || 1000;

      // 1. Water Supply Deficit Gap
      const wSupply = row.water_supply_mld || 0;
      const wDemand = row.water_demand_mld || 0;
      const deficit = Math.max(0, wDemand - wSupply);
      const deficitPct = wDemand > 0 ? (deficit / wDemand) * 100 : 0;

      if (deficit > 0.05) {
        const severity = (deficitPct > 25.0 || deficit > 0.35) ? 'CRITICAL' : (deficitPct > 15.0 ? 'HIGH' : 'MEDIUM');
        const impactScore = Math.min(98, Math.round(70 + deficitPct * 0.8));
        const budget = Math.round(deficit * 85.0 * 10) / 10;
        const urgency = (severity === 'CRITICAL' || severity === 'HIGH') ? 'Immediate (0–3 Months)' : 'Short-Term (3–6 Months)';

        gaps.push({
          id: `gap_supply_${wNo}`,
          domain: 'Water Supply',
          gapType: 'Supply Capacity Gap',
          title: 'Water Supply Deficit',
          description: 'Allocated water supply is insufficient to meet calculated daily ward demand.',
          municipality: muniName,
          wardId: row.ward_id,
          wardNo: wNo,
          wardName: wName,
          location: locationStr,
          severity,
          evidence: `Ward demand (${wDemand.toFixed(2)} MLD) exceeds supply (${wSupply.toFixed(2)} MLD) by ${deficit.toFixed(2)} MLD (${deficitPct.toFixed(1)}% shortfall).`,
          impact: 'Low supply pressure, rationing necessity, and domestic water scarcity risk.',
          recommendedAction: 'Execute strategic main trunk pipeline augmentation (e.g. increase pipe diameter from 300mm to 450mm along major distribution lines), increase distribution pressure, and schedule localized valve adjustments to regulate reservoir releases during peak utility demand windows.',
          expectedImpact: 'Reduce water supply deficit and stabilize distribution pressure.',
          sourceMetrics: ['water_demand_mld', 'water_supply_mld'],
          confidence: 95.0,
          impactScore,
          estimatedBudgetLakhs: Math.max(12.0, budget),
          urgencyWindow: urgency
        });
      }

      // 2. Household Connection / Sewer Coverage Gap
      const builtup = row.builtup_percentage || 0;
      const sewerCov = row.sewer_coverage_percentage || 0;
      if (builtup > 50.0 && sewerCov < 50.0) {
        const severity = sewerCov < 40.0 ? 'HIGH' : 'MEDIUM';
        const impactScore = Math.min(94, Math.round(60 + (50 - sewerCov) * 0.7));
        const budget = Math.round((households * (0.5 - sewerCov / 100.0)) * 0.15 * 10) / 10;

        gaps.push({
          id: `gap_coverage_${wNo}`,
          domain: 'Sewerage',
          gapType: 'Household Connection Coverage Gap',
          title: 'Uncovered Sewer Connection Area',
          description: 'High urban built-up density lacks proportional underground sewer coverage.',
          municipality: muniName,
          wardId: row.ward_id,
          wardNo: wNo,
          wardName: wName,
          location: locationStr,
          severity,
          evidence: `Built-up area ratio is ${builtup.toFixed(1)}% but sewer network coverage is only ${sewerCov.toFixed(1)}%.`,
          impact: 'Reliance on septic pits, groundwater risk, and open wastewater accumulation.',
          recommendedAction: 'Prioritize layout-level household sewer connection campaigns in newly urbanized built-up zones. Construct lateral pipe networks connecting to primary STP collection corridors and deploy centralized septic collection lines for high-density peripheral properties.',
          expectedImpact: 'Improve household sanitation coverage and reduce open discharge.',
          sourceMetrics: ['builtup_percentage', 'sewer_coverage_percentage'],
          confidence: 92.0,
          impactScore,
          estimatedBudgetLakhs: Math.max(15.0, budget),
          urgencyWindow: 'Short-Term (3–6 Months)'
        });
      }

      // 3. Water Quality Compliance Gap
      const wQuality = row.water_quality_status || 'Safe';
      if (wQuality === 'Contaminated' || wQuality === 'Marginal') {
        const severity = wQuality === 'Contaminated' ? 'CRITICAL' : 'HIGH';
        const impactScore = wQuality === 'Contaminated' ? 96 : 82;

        gaps.push({
          id: `gap_quality_${wNo}`,
          domain: 'Water Supply',
          gapType: 'Water Quality Compliance Gap',
          title: 'Water Quality Compliance Risk',
          description: 'Water quality monitoring logs indicate contamination or marginal potability parameters.',
          municipality: muniName,
          wardId: row.ward_id,
          wardNo: wNo,
          wardName: wName,
          location: locationStr,
          severity,
          evidence: `Sample testing logs record water quality status as '${wQuality}'.`,
          impact: 'Public health hazard and microbial exposure risk for municipal consumers.',
          recommendedAction: 'Initiate an immediate audit of chlorination dosing units at the primary elevated service reservoir (ELSR). Flush water distribution pipes to clear bio-films, conduct daily testing of residual chlorine levels, and deploy automated chlorinators to stabilize potability compliance.',
          expectedImpact: 'Ensure potable water safety compliance and eliminate pathogen contamination.',
          sourceMetrics: ['water_quality_status'],
          confidence: 98.0,
          impactScore,
          estimatedBudgetLakhs: wQuality === 'Contaminated' ? 8.5 : 4.0,
          urgencyWindow: 'Immediate (0–3 Months)'
        });
      }

      // 4. Drainage Resilience Gap (Flood Vulnerability)
      const wardArea = row.ward_area_km2 || 1;
      const drainLen = row.drainage_length_km || 0;
      const drainDensity = wardArea > 0 ? drainLen / wardArea : 0;
      const rain = row.rainfall_mm || 0;

      if (drainDensity < 1.2 || (rain > 1050.0 && drainDensity < 1.5)) {
        const severity = (drainDensity < 1.0 && rain > 1050.0) ? 'CRITICAL' : (drainDensity < 1.2 ? 'HIGH' : 'MEDIUM');
        const impactScore = Math.min(95, Math.round(65 + (1.5 - drainDensity) * 20));
        const budget = Math.round((1.5 - drainDensity) * wardArea * 18.0 * 10) / 10;

        gaps.push({
          id: `gap_drainage_${wNo}`,
          domain: 'Sewerage',
          gapType: 'Drainage Resilience Gap',
          title: 'Stormwater Drainage Deficit',
          description: 'Current stormwater drain density is inadequate for peak precipitation runoff.',
          municipality: muniName,
          wardId: row.ward_id,
          wardNo: wNo,
          wardName: wName,
          location: locationStr,
          severity,
          evidence: `Drainage density is ${drainDensity.toFixed(2)} km/km² under ${rain.toFixed(0)} mm annual rainfall threshold.`,
          impact: 'Waterlogging, street inundation, and damage to low-lying urban structures.',
          recommendedAction: 'Design and construct secondary reinforced cement concrete (RCC) stormwater gutters, implement roadside catch-pit grids to enhance runoff absorption, and clear and expand primary drainage outfalls to double storm discharge throughput.',
          expectedImpact: 'Reduce localized waterlogging risk and improve storm flood resilience.',
          sourceMetrics: ['drainage_length_km', 'ward_area_km2', 'rainfall_mm'],
          confidence: 90.0,
          impactScore,
          estimatedBudgetLakhs: Math.max(10.0, budget),
          urgencyWindow: (severity === 'CRITICAL' || severity === 'HIGH') ? 'Immediate (0–3 Months)' : 'Short-Term (3–6 Months)'
        });
      }

      // 5. Infrastructure Growth Mismatch
      const growthRate = row.urban_expansion_rate || 0;
      if (growthRate > 2.5 && (deficit > 0.1 || sewerCov < 50.0)) {
        const severity = growthRate > 3.5 ? 'HIGH' : 'MEDIUM';
        const impactScore = Math.min(91, Math.round(60 + growthRate * 7.5));
        const budget = Math.round(growthRate * 8.5 * 10) / 10;

        gaps.push({
          id: `gap_growth_${wNo}`,
          domain: 'Urban Growth',
          gapType: 'Infrastructure Growth Mismatch',
          title: 'Rapid Growth vs Utility Lag',
          description: 'High built-up expansion outpaces civic utility network extension.',
          municipality: muniName,
          wardId: row.ward_id,
          wardNo: wNo,
          wardName: wName,
          location: locationStr,
          severity,
          evidence: `Urban expansion rate is ${growthRate.toFixed(1)}%/yr while utility deficit remains at ${deficit.toFixed(2)} MLD.`,
          impact: 'Unplanned urban sprawl creating unserviced peripheral settlements.',
          recommendedAction: 'Enforce strict alignment between municipal urban development permits and utility trunk infrastructure timelines. Place limits on development permissions in unserviced sub-zones until public water and sewer mainlines are fully extended and commissioned.',
          expectedImpact: 'Align utility capacity expansion with new residential development corridors.',
          sourceMetrics: ['urban_expansion_rate', 'builtup_percentage', 'water_demand_mld'],
          confidence: 88.0,
          impactScore,
          estimatedBudgetLakhs: Math.max(12.5, budget),
          urgencyWindow: severity === 'HIGH' ? 'Short-Term (3–6 Months)' : 'Medium-Term (6–12 Months)'
        });
      }

      // 6. Storage Capacity Shortfall (NEW)
      const peakSurge = wDemand * 0.35;
      const storageAlloc = wSupply * 0.22;
      if (peakSurge > storageAlloc && deficit > 0.04) {
        const storageGap = peakSurge - storageAlloc;
        gaps.push({
          id: `gap_storage_${wNo}`,
          domain: 'Water Supply',
          gapType: 'Storage Capacity Shortfall',
          title: 'Elevated Reservoir Storage Deficit',
          description: 'Elevated Service Reservoir (ELSR) storage capacity is insufficient for peak morning surge demand.',
          municipality: muniName,
          wardId: row.ward_id,
          wardNo: wNo,
          wardName: wName,
          location: locationStr,
          severity: storageGap > 0.15 ? 'HIGH' : 'MEDIUM',
          evidence: `Peak morning surge demand (${peakSurge.toFixed(2)} MLD) exceeds ward ELSR storage allocation (${storageAlloc.toFixed(2)} MLD) by ${storageGap.toFixed(2)} MLD.`,
          impact: 'Inconsistent morning tap pressure, low tail-end water head, and delayed supply hours.',
          recommendedAction: 'Construct a localized 1.5 ML Elevated Service Reservoir (ELSR) overhead tank and integrate automated booster pumping stations.',
          expectedImpact: 'Equalize distribution pressure and maintain 24/7 emergency water reserve.',
          sourceMetrics: ['water_demand_mld', 'water_supply_mld'],
          confidence: 91.0,
          impactScore: Math.min(92, Math.round(65 + storageGap * 100)),
          estimatedBudgetLakhs: Math.max(25.0, Math.round(storageGap * 160.0 * 10) / 10),
          urgencyWindow: 'Short-Term (3–6 Months)'
        });
      }

      // 7. Pipeline Network Density Deficit (NEW)
      const pipeKm = row.water_pipeline_length_km || 0;
      const hhThousands = Math.max(0.5, households / 1000.0);
      const pipeDensity = pipeKm / hhThousands;
      if (builtup > 45.0 && pipeDensity < 4.2) {
        const pipeGap = 4.2 - pipeDensity;
        gaps.push({
          id: `gap_pipe_${wNo}`,
          domain: 'Water Supply',
          gapType: 'Pipeline Network Density Deficit',
          title: 'Sub-Optimal Pipeline Distribution Network',
          description: 'Water distribution pipeline length per thousand households is below the municipal benchmark.',
          municipality: muniName,
          wardId: row.ward_id,
          wardNo: wNo,
          wardName: wName,
          location: locationStr,
          severity: 'MEDIUM',
          evidence: `Pipeline network density is ${pipeDensity.toFixed(1)} km/1k households against target benchmark of 4.2 km/1k households.`,
          impact: 'Unserved internal layout streets requiring long private service connection hoses.',
          recommendedAction: 'Extend secondary distribution loop pipelines (100mm–150mm HDPE/DI pipes) into interior residential lanes.',
          expectedImpact: 'Provide direct doorstep pipe connection access for all layout residents.',
          sourceMetrics: ['water_pipeline_length_km', 'households_total'],
          confidence: 89.0,
          impactScore: Math.min(85, Math.round(50 + pipeGap * 15)),
          estimatedBudgetLakhs: Math.max(8.0, Math.round(pipeGap * 12.0 * 10) / 10),
          urgencyWindow: 'Medium-Term (6–12 Months)'
        });
      }
    }

    return gaps;
  },

  /**
   * Computes aggregate summary statistics for KPI widgets
   */
  calculateSummary: (gaps: InfrastructureGap[]): GapSummary => {
    const uniqueWards = new Set(gaps.map(g => g.wardId));
    const uniqueDomains = new Set(gaps.map(g => g.domain));
    const totalBudget = gaps.reduce((sum, g) => sum + (g.estimatedBudgetLakhs || 0), 0);
    const avgScore = gaps.length > 0 ? gaps.reduce((sum, g) => sum + (g.impactScore || 75), 0) / gaps.length : 0;

    return {
      totalGaps: gaps.length,
      criticalGaps: gaps.filter(g => g.severity === 'CRITICAL').length,
      highGaps: gaps.filter(g => g.severity === 'HIGH').length,
      mediumGaps: gaps.filter(g => g.severity === 'MEDIUM').length,
      lowGaps: gaps.filter(g => g.severity === 'LOW').length,
      affectedWardsCount: uniqueWards.size,
      domainsCount: uniqueDomains.size,
      totalEstimatedBudgetLakhs: Math.round(totalBudget * 10) / 10,
      avgImpactScore: Math.round(avgScore)
    };
  },

  getSummary: (gaps: InfrastructureGap[]): GapSummary => {
    return infrastructureGapService.calculateSummary(gaps);
  }
};
