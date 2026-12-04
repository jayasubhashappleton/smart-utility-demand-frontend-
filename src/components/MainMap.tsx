import React, { useEffect, useState, useRef } from 'react';
import {
  MapContainer, TileLayer, GeoJSON, useMap, ZoomControl, CircleMarker, Tooltip
} from 'react-leaflet';
import L from 'leaflet';
import { Ward, WardYearlyData } from '../types';
import { api } from '../services/api';
import { Search, RotateCcw, MapPin, Layers } from 'lucide-react';
import { getMapPinSvgString } from './icons/GeoIcons';

// Custom GeoUtilityAI Vector Map Pin for Leaflet
export const createCustomMapPin = (status: 'default' | 'critical' | 'moderate' | 'ok' = 'default') => {
  return L.divIcon({
    html: getMapPinSvgString(status),
    className: 'custom-geo-map-pin',
    iconSize: [30, 39],
    iconAnchor: [15, 38],
    popupAnchor: [0, -36]
  });
};

L.Marker.prototype.options.icon = createCustomMapPin('default');

// MTMC Geographic Boundary Center
const MTMC_CENTER: [number, number] = [16.445, 80.585];
const MTMC_DEFAULT_ZOOM = 12;


interface MainMapProps {
  wards: Ward[];
  selectedWard: string | null;
  onWardSelect: (wardId: string | null) => void;
  yearlyData: WardYearlyData[];
  selectedYear: number;
  metricType: 'population_density' | 'builtup_percentage' | 'water_demand_mld' | 'deficit_mld' | 'sewer_coverage_percentage' | 'drainage_density';
  onMetricChange?: (metric: 'population_density' | 'builtup_percentage' | 'water_demand_mld' | 'deficit_mld' | 'sewer_coverage_percentage' | 'drainage_density') => void;
}

const parseWktCoordinates = (ringStr: string): [number, number][] => {
  return ringStr.split(',').map((pair: string): [number, number] => {
    const parts = pair.trim().split(/\s+/);
    return [parseFloat(parts[0]), parseFloat(parts[1])];
  }).filter((p): p is [number, number] => !isNaN(p[0]) && !isNaN(p[1]));
};

const wktToGeoJSONFeature = (item: any) => {
  if (!item.boundary_wkt) return null;
  const wkt = String(item.boundary_wkt).trim();

  try {
    if (wkt.toUpperCase().startsWith('MULTIPOLYGON')) {
      const match = wkt.match(/^MULTIPOLYGON\s*\(\(\((.*)\)\)\)$/i) || wkt.match(/^MULTIPOLYGON\s*\((.*)\)$/i);
      if (!match) return null;
      const polyStrings = match[1].split(/\)\s*,\s*\(/);
      const multiCoords = polyStrings.map(ps => {
        const clean = ps.replace(/^\(+/, '').replace(/\)+$/, '');
        const rings = clean.split(/\)\s*,\s*\(/).map(parseWktCoordinates);
        return rings;
      }).filter(r => r.length > 0);

      return {
        type: "Feature",
        properties: {
          ward_id: item.ward_id,
          ward_no: item.ward_no,
          ward_name: item.ward_name,
          ward_area_km2: item.ward_area_km2
        },
        geometry: {
          type: "MultiPolygon",
          coordinates: multiCoords
        }
      };
    } else if (wkt.toUpperCase().startsWith('POLYGON')) {
      const cleanCoordsStr = wkt
        .replace(/^POLYGON\s*\(\(/i, '')
        .replace(/\)\)$/, '')
        .trim();

      const rings = cleanCoordsStr.split(/\)\s*,\s*\(/).map(parseWktCoordinates);
      if (rings.length === 0 || rings[0].length < 3) return null;

      return {
        type: "Feature",
        properties: {
          ward_id: item.ward_id,
          ward_no: item.ward_no,
          ward_name: item.ward_name,
          ward_area_km2: item.ward_area_km2
        },
        geometry: {
          type: "Polygon",
          coordinates: rings
        }
      };
    }
  } catch (err) {
    return null;
  }
  return null;
};

const MapController: React.FC<{
  selectedWardCoords: [number, number] | null;
  resetTrigger: number;
  wards: Ward[];
}> = ({
  selectedWardCoords, resetTrigger, wards
}) => {
    const map = useMap();

    useEffect(() => {
      if (resetTrigger > 0) {
        map.setView(MTMC_CENTER, MTMC_DEFAULT_ZOOM, { animate: true, duration: 1.0 });
        return;
      }

      if (selectedWardCoords) {
        map.setView(selectedWardCoords, 14, { animate: true, duration: 1.2 });
      } else if (wards.length > 0 && wards.length < 64) {
        const avgLat = wards.reduce((sum, w) => sum + w.latitude, 0) / wards.length;
        const avgLng = wards.reduce((sum, w) => sum + w.longitude, 0) / wards.length;
        map.setView([avgLat, avgLng], 13, { animate: true, duration: 1.2 });
      } else if (wards.length === 64) {
        map.setView(MTMC_CENTER, MTMC_DEFAULT_ZOOM, { animate: true, duration: 1.0 });
      }
    }, [selectedWardCoords, resetTrigger, wards, map]);

    return null;
  };

export const MainMap: React.FC<MainMapProps> = ({
  wards, selectedWard, onWardSelect, yearlyData, selectedYear, metricType, onMetricChange
}) => {
  const [geojsonData, setGeojsonData] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [resetTrigger, setResetTrigger] = useState(0);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [legendOpen, setLegendOpen] = useState(true);
  const geojsonRef = useRef<any>(null);

  // Dynamic refs to avoid stale closures in Leaflet events
  const selectedWardRef = useRef(selectedWard);
  const onWardSelectRef = useRef(onWardSelect);

  useEffect(() => {
    selectedWardRef.current = selectedWard;
  }, [selectedWard]);

  useEffect(() => {
    onWardSelectRef.current = onWardSelect;
  }, [onWardSelect]);

  // Load authoritative Ward Boundary GeoJSON directly from Backend GIS Engine
  useEffect(() => {
    api.getGisBoundaries('geojson')
      .then(res => {
        if (res && res.type === 'FeatureCollection' && Array.isArray(res.features) && res.features.length > 0) {
          setGeojsonData(res);
        } else if (Array.isArray(res) && res.length > 0) {
          const features = res.map(wktToGeoJSONFeature).filter(Boolean);
          if (features.length > 0) {
            setGeojsonData({
              type: "FeatureCollection",
              features
            });
          }
        }
      })
      .catch(e => console.error("Failed to load map GeoJSON from backend:", e));
  }, []);

  // Sync GeoJSON highlights when selectedWard changes from external widgets
  useEffect(() => {
    if (geojsonRef.current && geojsonData) {
      try {
        geojsonRef.current.eachLayer((layer: any) => {
          if (layer && layer.feature && layer.feature.properties) {
            const props = layer.feature.properties;
            const layerWardId = props.ward_id || `Ward ${props.ward_no}: ${props.ward_name}`;
            const isSelected = isWardMatch(layerWardId, props.ward_no, selectedWard);
            const val = getMetricValue(layerWardId, props.ward_no, metricType);
            const col = getColorForMetric(val, metricType);

            if (isSelected) {
              layer.setStyle({
                weight: 3.5,
                color: '#0284c7',
                fillColor: col,
                fillOpacity: 0.65
              });
              if (typeof layer.bringToFront === 'function') {
                layer.bringToFront();
              }
            } else {
              layer.setStyle({
                weight: 1.5,
                color: 'rgba(255,255,255,0.70)',
                fillColor: col,
                fillOpacity: 0.28
              });
            }
          }
        });
      } catch (err) {
        console.warn("Error updating GeoJSON layer styles:", err);
      }
    }
  }, [selectedWard, geojsonData, metricType, selectedYear, yearlyData]);

  // Robust Ward Identifier matcher
  const isWardMatch = (targetId?: string, targetNo?: number, candidateId?: string | null): boolean => {
    if (!candidateId) return false;
    if (targetId && targetId === candidateId) return true;
    if (targetId && targetId.toLowerCase() === candidateId.toLowerCase()) return true;

    const candMatch = candidateId.match(/Ward\s+(\d+)/i) || candidateId.match(/^(\d+)$/);
    if (targetNo !== undefined && candMatch && parseInt(candMatch[1], 10) === targetNo) {
      return true;
    }
    return false;
  };

  // Find coordinates of selected ward for MapController panning
  const getSelectedWardCoords = (): [number, number] | null => {
    if (!selectedWard) return null;
    const w = wards.find(x => isWardMatch(x.ward_id, x.ward_no, selectedWard));
    return w ? [w.latitude, w.longitude] : null;
  };

  // Helper: Extract current year metric value for a ward with multi-key fallback
  const getMetricValue = (wardIdentifier: string, wardNo: number | undefined, metric: string): number => {
    const row = yearlyData.find(d => {
      if (d.year !== selectedYear) return false;
      if (d.ward_id === wardIdentifier) return true;
      if (d.ward_id && wardIdentifier && d.ward_id.toLowerCase() === wardIdentifier.toLowerCase()) return true;
      if (wardNo !== undefined && d.ward_no === wardNo) return true;

      const numMatch = String(wardIdentifier).match(/Ward\s+(\d+)/i);
      if (numMatch && d.ward_no === parseInt(numMatch[1], 10)) return true;

      return false;
    });

    if (!row) return 0;

    switch (metric) {
      case 'population_density':
        return row.population_density || 0;
      case 'builtup_percentage':
        return row.builtup_percentage || (row as any).builtup_pct || 0;
      case 'water_demand_mld':
        return row.water_demand_mld || 0;
      case 'deficit_mld':
        return Math.max(0, (row.water_demand_mld || 0) - (row.water_supply_mld || 0));
      case 'sewer_coverage_percentage':
        return row.sewer_coverage_percentage || 0;
      case 'drainage_density':
        return row.ward_area_km2 > 0 ? (row.drainage_length_km / row.ward_area_km2) : 0;
      default:
        return 0;
    }
  };

  // Helper: Color shading scales for Version 2 thematic mapping
  const getColorForMetric = (val: number, metric: string): string => {
    switch (metric) {
      case 'water_demand_mld':
        if (val > 1.5) return '#8b5cf6'; // purple (> 1.5 MLD)
        if (val > 1.0) return '#ef4444'; // red (1.0 - 1.5 MLD)
        if (val > 0.5) return '#3b82f6'; // blue (0.5 - 1.0 MLD)
        return '#06b6d4'; // cyan (< 0.5 MLD)

      case 'deficit_mld':
        if (val > 0.3) return '#ef4444'; // Red (Critical Deficit)
        if (val > 0.1) return '#f59e0b'; // Amber / Yellow (Near Limit)
        return '#10b981'; // Green (Adequate / Balanced)

      case 'population_density':
        if (val > 8000) return '#ef4444';
        if (val > 5000) return '#f97316';
        if (val > 3000) return '#f59e0b';
        if (val > 1500) return '#0284c7';
        return '#64748b';

      case 'builtup_percentage':
        if (val > 70) return '#0d9488';
        if (val > 50) return '#14b8a6';
        if (val > 30) return '#2dd4bf';
        if (val > 15) return '#38bdf8';
        return '#64748b';

      case 'sewer_coverage_percentage':
        if (val > 75) return '#7c3aed';
        if (val > 55) return '#6366f1';
        if (val > 35) return '#3b82f6';
        return '#f43f5e';

      case 'drainage_density':
        if (val < 0.65) return '#ef4444';
        if (val < 1.20) return '#f59e0b';
        return '#10b981';

      default:
        return '#06b6d4';
    }
  };

  // GeoJSON style: Clean, visible ward boundaries with thematic tinting
  const styleGeoJSON = (feature: any) => {
    const baseBorderColor = '#0284c7';

    if (!feature || !feature.properties) {
      return {
        fillColor: '#38bdf8',
        weight: 1.5,
        opacity: 0.85,
        color: baseBorderColor,
        fillOpacity: 0.22
      };
    }
    const props = feature.properties;
    const wardId = props.ward_id || `Ward ${props.ward_no}: ${props.ward_name}`;
    const isSelected = isWardMatch(wardId, props.ward_no, selectedWardRef.current);
    const value = getMetricValue(wardId, props.ward_no, metricType);
    const color = getColorForMetric(value, metricType);

    if (isSelected) {
      return {
        fillColor: color,
        weight: 3.5,
        opacity: 1.0,
        color: '#0284c7',
        fillOpacity: 0.65
      };
    }

    return {
      fillColor: color,
      weight: 1.5,
      opacity: 0.85,
      color: baseBorderColor,
      fillOpacity: 0.28
    };
  };

  const onEachFeature = (feature: any, layer: any) => {
    if (!feature || !feature.properties) return;
    const props = feature.properties;
    const wardId = props.ward_id || `Ward ${props.ward_no}: ${props.ward_name}`;
    const wardName = props.ward_name || '';
    const wardNo = props.ward_no !== undefined ? props.ward_no : '';

    const value = getMetricValue(wardId, props.ward_no, metricType);
    const color = getColorForMetric(value, metricType);
    const wDemand = getMetricValue(wardId, props.ward_no, 'water_demand_mld');
    const wDeficit = getMetricValue(wardId, props.ward_no, 'deficit_mld');
    const builtup = getMetricValue(wardId, props.ward_no, 'builtup_percentage');
    const popDen = getMetricValue(wardId, props.ward_no, 'population_density');

    layer.bindTooltip(`
      <div class="text-xs p-1 text-slate-900 font-sans">
        <h4 class="font-bold border-b border-slate-200 pb-0.5 mb-1 text-sky-700 text-xs">Ward ${wardNo}: ${wardName}</h4>
        <div class="space-y-0.5 text-xs">
          <p><span class="text-slate-500 font-medium">Daily Water Demand:</span> <span class="font-bold text-slate-800">${wDemand.toFixed(2)} MLD</span></p>
          <p><span class="text-slate-500 font-medium">Water Supply Deficit:</span> <span class="font-bold ${wDeficit > 0.05 ? 'text-amber-600' : 'text-emerald-600'}">${wDeficit.toFixed(2)} MLD</span></p>
          <p><span class="text-slate-500 font-medium">Built-Up Land Share:</span> <span class="font-bold text-slate-800">${builtup.toFixed(1)}%</span></p>
          <p><span class="text-slate-500 font-medium">Population Density:</span> <span class="font-bold text-slate-800">${popDen.toFixed(0)} /km²</span></p>
        </div>
      </div>
    `, { sticky: true, opacity: 0.95 });

    layer.on({
      click: () => {
        const currentSelected = selectedWardRef.current;
        onWardSelectRef.current(isWardMatch(wardId, props.ward_no, currentSelected) ? null : wardId);
      },
      mouseover: (e: any) => {
        if (!isWardMatch(wardId, props.ward_no, selectedWardRef.current)) {
          e.target.setStyle({
            fillColor: color,
            fillOpacity: 0.55,
            weight: 2.5,
            color: '#38bdf8'
          });
        }
      },
      mouseout: (e: any) => {
        if (!isWardMatch(wardId, props.ward_no, selectedWardRef.current)) {
          layer.setStyle(styleGeoJSON(feature));
        }
      }
    });
  };

  const handleReset = () => {
    onWardSelect(null);
    setResetTrigger(prev => prev + 1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    const match = wards.find(w =>
      w.ward_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.ward_no.toString() === searchQuery.trim() ||
      w.ward_id.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (match) {
      onWardSelect(match.ward_id);
    }
  };

  return (
    <div className="w-full h-full relative flex flex-col overflow-hidden">
      {/* Clean Light Map Header Toolbar */}
      <div className="p-2 sm:p-2.5 bg-white/95 backdrop-blur-md border-b border-slate-200/90 text-slate-800 flex flex-wrap items-center justify-between gap-2 z-[1000] relative text-xs shadow-xs">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[180px] max-w-xs">
          <input
            type="text"
            placeholder="Search ward (e.g. Ward 23 or Nowluru)..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            className="w-full pl-8 pr-3 py-1.5 h-8 rounded-md border border-slate-200 bg-slate-50/80 text-xs text-slate-800 placeholder-slate-400 font-medium hover:border-slate-300 focus:border-sky-500 focus:bg-white focus:outline-none transition-all shadow-2xs"
          />
          <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400" />

          {showSuggestions && searchQuery.trim().length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-md shadow-lg z-[2000] text-xs">
              {wards
                .filter(w =>
                  w.ward_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  w.ward_no.toString().includes(searchQuery.trim()) ||
                  w.ward_id.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .slice(0, 5)
                .map(w => (
                  <div
                    key={w.ward_id}
                    onClick={() => {
                      onWardSelect(w.ward_id);
                      setSearchQuery(`Ward ${w.ward_no}: ${w.ward_name}`);
                      setShowSuggestions(false);
                    }}
                    className="p-2 hover:bg-slate-50 cursor-pointer text-slate-800 font-semibold border-b border-slate-100 last:border-b-0 flex justify-between items-center text-xs transition-colors"
                  >
                    <span>Ward {w.ward_no}: {w.ward_name}</span>
                    <span className="text-[11px] text-sky-600 font-bold bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">Inspect</span>
                  </div>
                ))}
            </div>
          )}
        </form>

        <div className="flex items-center flex-wrap gap-2">
          {onMetricChange && (
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-md px-2.5 py-1 h-8 shadow-2xs">
              <label htmlFor="thematic-floating-select" className="text-[11px] font-semibold text-slate-500 hidden sm:inline">
                Thematic Layer:
              </label>
              <select
                id="thematic-floating-select"
                value={metricType}
                onChange={(e) => onMetricChange(e.target.value as any)}
                className="bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer focus:text-sky-700 transition-colors"
              >
                <option value="deficit_mld" className="bg-white text-slate-900">Water Supply Deficit (MLD)</option>
                <option value="population_density" className="bg-white text-slate-900">Population Density (/km²)</option>
                <option value="builtup_percentage" className="bg-white text-slate-900">Built-Up Land Share (%)</option>
                <option value="water_demand_mld" className="bg-white text-slate-900">Daily Water Demand (MLD)</option>
                <option value="sewer_coverage_percentage" className="bg-white text-slate-900">Sewer Network Coverage (%)</option>
                <option value="drainage_density" className="bg-white text-slate-900">Drainage Network Density (km/km²)</option>
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1 h-8 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center space-x-1.5 select-none shadow-2xs"
          >
            <RotateCcw size={12} className="text-slate-500" />
            <span>Reset View</span>
          </button>
        </div>
      </div>

      {/* Leaflet Map Area */}
      <div className="flex-1 w-full relative z-0 min-h-[440px] h-full">
        <MapContainer
          center={MTMC_CENTER}
          zoom={MTMC_DEFAULT_ZOOM}
          zoomControl={false}
          className="w-full h-full"
        >
          {/* OpenStreetMap Basemap */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />

          {/* Voronoi Boundary Layer: Subtle borders by default, highlights on cursor hover/select */}
          {geojsonData && (
            <GeoJSON
              ref={geojsonRef}
              data={geojsonData}
              style={styleGeoJSON}
              onEachFeature={onEachFeature}
            />
          )}

          {/* Centroid Cluster Markers — Prominent proportional circles */}
          {wards.map(w => {
            const val = getMetricValue(w.ward_id, w.ward_no, metricType);
            const wDemand = getMetricValue(w.ward_id, w.ward_no, 'water_demand_mld');
            const wDeficit = getMetricValue(w.ward_id, w.ward_no, 'deficit_mld');
            const col = getColorForMetric(val, metricType);
            const isSelected = isWardMatch(w.ward_id, w.ward_no, selectedWard);
            const baseRadius = Math.max(10, Math.min(24, 10 + (wDemand * 7)));
            const radius = isSelected ? baseRadius + 6 : baseRadius;

            return (
              <CircleMarker
                key={`cluster_${w.ward_id}`}
                center={[w.latitude, w.longitude]}
                radius={radius}
                pathOptions={{
                  fillColor: col,
                  color: isSelected ? '#0284c7' : '#ffffff',
                  weight: isSelected ? 3.0 : 2.0,
                  opacity: 0.95,
                  fillOpacity: isSelected ? 0.90 : 0.80
                }}
                eventHandlers={{
                  click: () => onWardSelect(isWardMatch(w.ward_id, w.ward_no, selectedWard) ? null : w.ward_id)
                }}
              >
                <Tooltip direction="top" offset={[0, -radius]} opacity={0.95}>
                  <div className="text-xs p-1.5 text-slate-900 font-sans">
                    <h4 className="font-bold border-b border-slate-200 pb-0.5 mb-1 text-sky-700">Ward {w.ward_no}: {w.ward_name}</h4>
                    <p className="text-slate-600">Demand: <strong className="text-slate-800">{wDemand.toFixed(2)} MLD</strong></p>
                    <p className="text-slate-600">Deficit: <strong className={wDeficit > 0.05 ? 'text-amber-600' : 'text-emerald-600'}>{wDeficit.toFixed(2)} MLD</strong></p>
                  </div>
                </Tooltip>
              </CircleMarker>
            );
          })}

          {/* Programmatic panning controller */}
          <MapController
            selectedWardCoords={getSelectedWardCoords()}
            resetTrigger={resetTrigger}
            wards={wards}
          />

          <ZoomControl position="bottomright" />
        </MapContainer>

        {/* Thematic Legend Panel — Floating Clean Light Card */}
        <div className="absolute bottom-3 left-3 z-[500] bg-white/95 text-slate-900 border border-slate-200/90 rounded-xl shadow-lg text-xs w-56 backdrop-blur-md overflow-hidden transition-all duration-300">
          <div
            onClick={() => setLegendOpen(!legendOpen)}
            className="px-3 py-2 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between cursor-pointer font-bold text-slate-800 uppercase tracking-wider text-[10px] select-none hover:bg-slate-100/80 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-600"></span>
              <span>Thematic Legend</span>
            </span>
            <span className="text-[10px] text-sky-600 hover:text-sky-700 font-extrabold tracking-wider">{legendOpen ? 'HIDE' : 'SHOW'}</span>
          </div>

          {legendOpen && (
            <div className="p-3 space-y-2 text-xs">
              <p className="font-bold text-slate-600 text-[10px] uppercase tracking-wider border-b border-slate-100 pb-1 truncate">
                Active: {
                  metricType === 'deficit_mld' ? 'Water Supply Deficit' :
                  metricType === 'population_density' ? 'Population Density' :
                  metricType === 'builtup_percentage' ? 'Built-Up Land Share' :
                  metricType === 'water_demand_mld' ? 'Daily Water Demand' :
                  metricType === 'sewer_coverage_percentage' ? 'Sewer Network Coverage' :
                  metricType === 'drainage_density' ? 'Drainage Network Density' :
                  String(metricType).replace(/_/g, ' ')
                }
              </p>

              <div className="space-y-1.5 text-[11px]">
                {metricType === 'water_demand_mld' ? (
                  <>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#8b5cf6] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&gt; 1.5 MLD (Peak Demand)</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#ef4444] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">1.0 – 1.5 MLD (High)</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#3b82f6] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">0.5 – 1.0 MLD (Moderate)</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#06b6d4] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&lt; 0.5 MLD (Low)</span>
                    </div>
                  </>
                ) : metricType === 'deficit_mld' ? (
                  <>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#ef4444] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&gt; 0.30 MLD (Critical Deficit)</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#f59e0b] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">0.10 – 0.30 MLD (Moderate Deficit)</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#10b981] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&lt; 0.10 MLD (Adequate / Balanced)</span>
                    </div>
                  </>
                ) : metricType === 'population_density' ? (
                  <>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#ef4444] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&gt; 8,000 residents/km²</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#f97316] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">5,000 – 8,000 residents/km²</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#f59e0b] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">3,000 – 5,000 residents/km²</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#0284c7] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&lt; 3,000 residents/km²</span>
                    </div>
                  </>
                ) : metricType === 'builtup_percentage' ? (
                  <>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#0d9488] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&gt; 70% (Dense Urban Core)</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#14b8a6] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">50% – 70% Built-Up</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#2dd4bf] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">30% – 50% Built-Up</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#38bdf8] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&lt; 30% (Peripheral / Developing)</span>
                    </div>
                  </>
                ) : metricType === 'drainage_density' ? (
                  <>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#ef4444] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&lt; 0.65 km/km² (High Drain Deficit)</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#f59e0b] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">0.65 – 1.20 km/km² (Moderate)</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#10b981] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&gt; 1.20 km/km² (Adequate Network)</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#7c3aed] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&gt; 75% Sewer Connected</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#6366f1] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">55% – 75% Coverage</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#3b82f6] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">35% – 55% Coverage</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-[#f43f5e] flex-shrink-0 shadow-2xs"></div>
                      <span className="text-slate-700 font-medium">&lt; 35% (Unserved Grid)</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
