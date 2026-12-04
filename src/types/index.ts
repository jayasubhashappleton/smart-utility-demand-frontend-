export interface Ward {
  ward_id: string;
  ward_no: number;
  ward_name: string;
  latitude: number;
  longitude: number;
  ward_area_km2: number;
}

export interface WardYearlyData {
  ward_id: string;
  year: number;
  population_total: number;
  households_total: number;
  population_density: number;
  builtup_area_km2: number;
  builtup_percentage: number;
  vegetation_area_km2: number;
  vegetation_percentage: number;
  water_area_km2: number;
  water_percentage: number;
  cropland_area_km2: number;
  bareland_area_km2: number;
  ndvi_mean: number;
  urban_expansion_rate: number;
  rainfall_mm: number;
  temperature_avg_c: number;
  humidity_percentage: number;
  water_supply_mld: number;
  water_demand_mld: number;
  sewer_demand_mld: number;
  water_connections: number;
  sewer_connections: number;
  sewer_coverage_percentage: number;
  water_pipeline_length_km: number;
  sewer_pipeline_length_km: number;
  drainage_length_km: number;
  water_quality_status: 'Safe' | 'Marginal' | 'Contaminated';
  ward_no?: number;
  ward_name?: string;
  ward_area_km2: number;
}

export interface FeatureContribution {
  feature: string;
  contribution_mld: number;
  percentage: number;
  description: string;
}

export interface SeasonalForecast {
  month: string;
  month_num: number;
  demand_mld: number;
  rainfall_mm: number;
  temperature_c: number;
  seasonal_factor: number;
}

export interface ForecastInterval {
  year: number;
  predicted_mld: number;
  lower_bound_mld: number;
  upper_bound_mld: number;
  confidence_pct: number;
  xgb_mld?: number;
  arima_mld?: number;
  rf_mld?: number;
  required_supply_mld?: number;
}

export interface ForecastResponse {
  ward_id: string;
  utility: string;
  status: 'NOT_CONNECTED' | 'SIMULATED' | 'ACTIVE' | 'CONNECTED';
  message: string;
  baseline_2025_mld?: number;
  forecasts: ForecastInterval[];
  feature_contributions?: FeatureContribution[];
  seasonal_forecasts?: SeasonalForecast[];
}

export type WardTypologyType = 'high-growth-underserved' | 'stable-adequate' | 'declining-oversupplied' | 'developing-outskirts';

export interface WardTypology {
  wardId: string;
  wardNo: number;
  wardName: string;
  typology: WardTypologyType;
  label: string;
  color: string;
  bgClass: string;
  badgeClass: string;
  growthRatePct: number;
  waterDeficitPct: number;
  infraCoveragePct: number;
  description: string;
  recommendedFocus: string;
}

export interface Alert {
  id: string;
  severity: 'WARNING' | 'CRITICAL';
  ward_id: string;
  ward_no: number;
  type: string;
  metric: string;
  current_value: string;
  threshold: string;
  recommended_action: string;
}

export interface ExecutiveSummary {
  total_wards: number;
  overall_water_supply_mld: number;
  overall_water_demand_mld: number;
  net_water_deficit_mld: number;
  stp_utilization_percentage: number;
  critical_water_deficit_wards: number;
  flood_prone_hotspots: number;
}

export interface ExecutiveReport {
  title: string;
  summary?: ExecutiveSummary;
  active_alerts_count?: number;
  ward_id?: string;
  area_km2?: number;
  population_total?: number;
  households_total?: number;
  metrics?: {
    builtup_percentage: number;
    vegetation_percentage: number;
    water_supply_mld: number;
    water_demand_mld: number;
    sewer_coverage_percentage: number;
    drainage_length_km: number;
  };
  alerts?: Alert[];
  history?: Array<{ year: number; population: number; builtup_pct: number }>;
}

export interface ModelMetric {
  id?: number;
  model_name: string;
  validation_period: string;
  mae: number;
  rmse: number;
  smape: number;
  underprediction_pct?: number;
  peak_demand_error?: number;
  r2_score?: number;
}

export interface ScenarioForecast {
  id?: number;
  ward_id: string;
  ward_no?: number;
  year: number;
  scenario: string;
  model_version: string;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  simulated_population?: number;
  simulated_supply_deficit?: number;
  development_intensity?: number;
  development_shock?: number;
  network_status?: string;
  xgb_mld?: number;
  rf_mld?: number;
  arima_mld?: number;
}

export interface SystemDynamicsOutput {
  ward_id: string;
  ward_no: number;
  year: number;
  population_stock: number;
  housing_stock: number;
  pipeline_stock: number;
  total_demand: number;
  required_supply: number;
  available_supply: number;
  shortage_deficit: number;
  water_reuse: number;
  nrw: number;
  migration_multiplier: number;
}

export interface AnalyticalRecommendation {
  id: string;
  ward_id: string;
  ward_no: number;
  ward_name: string;
  target_year: number;
  category: string;
  problem: string;
  evidence: string;
  severity: string;
  recommended_action: string;
  expected_impact: string;
  estimated_budget_lakhs?: number;
  urgency_window?: string;
}

export interface IntelligenceSummary {
  base_demand_2030_mld: number;
  p90_demand_2030_mld: number;
  current_supply_2025_mld: number;
  potential_deficit_2030_mld: number;
  best_model_name: string;
  model_accuracy_smape: number;
  data_coverage_years: string;
  forecast_horizon_years: string;
  data_readiness_level: number;
  active_scenarios_count: number;
}

export interface ChatSource {
  title: string;
  module: string;
  detail?: string;
}

export interface NavTarget {
  tab: string;
  ward_id?: string;
  label?: string;
}

export interface MetricBadge {
  label: string;
  value: string;
  status?: 'positive' | 'warning' | 'danger' | 'neutral';
  subtext?: string;
}

export interface ActionConfirmation {
  action_type: string;
  title: string;
  description: string;
  payload?: Record<string, any>;
  requires_admin?: boolean;
  confirmed?: boolean;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
  sources?: ChatSource[];
  nav_target?: NavTarget;
  suggested_actions?: string[];
  metric_badges?: MetricBadge[];
  action_confirmation?: ActionConfirmation;
}

export interface ChatContext {
  current_tab?: string;
  selected_ward?: string | null;
  selected_year?: number;
  selected_municipality?: string;
  focused_gap?: any;
  active_filters?: any;
}

export interface ChatRequest {
  message: string;
  session_id?: string;
  history?: ChatMessage[];
  context?: ChatContext;
  confirmed_action?: ActionConfirmation;
}

export interface ChatResponse {
  session_id: string;
  message: ChatMessage;
  status: string;
  intent?: string;
  tool_called?: string;
}

export interface PipelineLengthForecastItem {
  year: number;
  water_pipeline_length_km: number;
  sewer_pipeline_length_km: number;
}

export type AllWardsPipelineForecastResponse = Record<string, PipelineLengthForecastItem[]>;

export interface PipelineLengthForecastParams {
  state?: string;
  district?: string;
  municipality?: string;
  ward_id?: string;
  year_start?: number;
  year_end?: number;
  annual_building_growth_pct?: number;
}

export * from './infrastructureGap';

