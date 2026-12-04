/**
 * Data Validation Utility
 * Checks whether a metric value or card data object has valid, present data.
 * Used to suppress/hide cards that have no data across the application.
 */

export function hasValidData(val: any): boolean {
  if (val === null || val === undefined) return false;

  // Handle Strings
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    if (
      trimmed === '' ||
      trimmed === 'n/a' ||
      trimmed === 'no data' ||
      trimmed === 'null' ||
      trimmed === 'undefined' ||
      trimmed === 'nan' ||
      trimmed === '0' ||
      trimmed === '0%' ||
      trimmed === '0.0%' ||
      trimmed === '0.00' ||
      trimmed === '0 km²' ||
      trimmed === '0 mld' ||
      trimmed === '0 lpcd'
    ) {
      return false;
    }
    return true;
  }

  // Handle Numbers
  if (typeof val === 'number') {
    if (isNaN(val)) return false;
    return true;
  }

  // Handle Arrays
  if (Array.isArray(val)) {
    return val.length > 0 && val.some((item) => hasValidData(item));
  }

  // Handle Objects
  if (typeof val === 'object') {
    const keys = Object.keys(val);
    if (keys.length === 0) return false;
    return keys.some((k) => hasValidData(val[k]));
  }

  return Boolean(val);
}

/**
 * Filter an array of card objects, keeping only those whose extracted value is valid.
 */
export function filterValidCards<T>(cards: T[], valueExtractor: (card: T) => any): T[] {
  return cards.filter((card) => {
    const val = valueExtractor(card);
    return hasValidData(val);
  });
}

export interface AxisSeriesConfig {
  index: number;
  name: string;
  seriesNames: string[];
}

/**
 * Attaches a dynamic listener to an ECharts instance so that when a user toggles
 * series on/off via the chart legend, any Y-axis whose assigned series are ALL hidden
 * will automatically hide its name, labels, and ticks for a clean chart presentation.
 */
export function setupDynamicAxisLegendSync(
  chart: any,
  axisConfigs: AxisSeriesConfig[]
) {
  if (!chart || typeof chart.on !== 'function') return;

  chart.on('legendselectchanged', (params: any) => {
    const selectedMap = params.selected || {};

    const updatedYAxis = axisConfigs.map((config) => {
      // Check if at least one series assigned to this Y-axis is active
      const isActive = config.seriesNames.some((name) => selectedMap[name] !== false);
      return {
        name: isActive ? config.name : '',
        axisLabel: { show: isActive },
        axisLine: { show: isActive },
        splitLine: { show: isActive }
      };
    });

    chart.setOption({ yAxis: updatedYAxis });
  });
}
