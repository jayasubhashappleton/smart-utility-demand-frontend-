import React from 'react';

export interface IconProps {
  className?: string;
  size?: number;
  color?: string;
  fillOpacity?: number;
  style?: React.CSSProperties;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. SECTOR ICONS
// ─────────────────────────────────────────────────────────────────────────────

export const WaterSupplyIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Water supply"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M12 3C12 3 5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 3 12 3Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M12 3C12 3 5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 3 12 3Z" />
    <path d="M9 15a3 3 0 0 0 3 3" />
  </svg>
);

export const FloodRiskIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Flood risk"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M7.5 13a3.5 3.5 0 0 1 .3-7A5 5 0 0 1 17.4 7a3 3 0 0 1 .1 6Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M7.5 13a3.5 3.5 0 0 1 .3-7A5 5 0 0 1 17.4 7a3 3 0 0 1 .1 6" />
    <path d="M8 16l-1 2M12 16l-1 2M16 16l-1 2" />
    <path d="M3 21q2-2 4 0t4 0 4 0 4 0" />
  </svg>
);

export const DrainageIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Drainage"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <circle cx="12" cy="12" r="9" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
    <path d="M7 12h10M8 8.5h8M8 15.5h8" />
  </svg>
);

export const SolidWasteIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Solid waste"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M6 7l1 13h10l1-13Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6" />
  </svg>
);

export const PowerGridIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Power grid"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M13 2L5 13.5h6L10 22l9-12h-6Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M13 2L5 13.5h6L10 22l9-12h-6Z" />
  </svg>
);

export const UrbanGrowthIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Urban growth"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M4 21V11h5v10M9 21V6h6v15M15 21v-8h5v8" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M4 21V11h5v10M9 21V6h6v15M15 21v-8h5v8M3 21h18M15 3h6v6M21 3l-7 7" />
  </svg>
);

export const BudgetIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Budget"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <circle cx="12" cy="12" r="9" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
    <path d="M9 8h6M9 11h6M9 8c3 0 4.5 1 4.5 3S12 14 9 14l5 3.5" />
  </svg>
);

export const GreenCoverIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Green cover"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14ZM5 19l8-8" />
  </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
// 2. NAVIGATION ICONS
// ─────────────────────────────────────────────────────────────────────────────

export const DashboardNavIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Dashboard"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M4 4h7v9H4ZM13 11h7v9h-7Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M4 4h7v9H4ZM13 4h7v5h-7ZM13 11h7v9h-7ZM4 15h7v5H4Z" />
  </svg>
);

export const WardRegistryNavIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Ward registry"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M12 3l7 4v8l-7 4-7-4V7Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M12 3l7 4v8l-7 4-7-4V7Z" />
    <circle cx="12" cy="11" r="2.5" fill={color} stroke="none" />
  </svg>
);

export const ForecastNavIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Demand forecast"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M3 3v18h18M6 16l4-5 3 3 3-5" />
    <path d="M16 12l4-4" strokeDasharray="2 2.4" />
    <circle cx="20" cy="8" r="1.6" fill={color} stroke="none" />
  </svg>
);

export const PipelineNavIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Pipeline forecast"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <line x1="6" y1="3" x2="6" y2="15" />
    <circle cx="18" cy="6" r="3" />
    <circle cx="6" cy="18" r="3" />
    <path d="M18 9a9 9 0 0 1-9 9" />
  </svg>
);

export const ScenariosNavIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Planning scenarios"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M4 7h16M4 12h16M4 17h16" />
    <circle cx="9" cy="7" r="2.4" fill={color} stroke="none" />
    <circle cx="15" cy="12" r="2.4" fill={color} stroke="none" />
    <circle cx="8" cy="17" r="2.4" fill={color} stroke="none" />
  </svg>
);

export const UtilityBalanceNavIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Utility balance"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M5 8l-2.5 6h5ZM19 8l-2.5 6h5Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M12 4v16M8 20h8M5 8h14M5 8l-2.5 6h5ZM19 8l-2.5 6h5Z" />
  </svg>
);

export const InfrastructureGapsNavIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Infrastructure gaps"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7ZM12 8v5M12 16.2v.1" />
  </svg>
);

export const CivicAlertsNavIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Civic alerts"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6ZM12 8v5M12 16v.1" />
  </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
// 3. ADMIN ICONS
// ─────────────────────────────────────────────────────────────────────────────

export const DataPipelineIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Data pipeline"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3ZM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
  </svg>
);

export const ModelIntelIcon: React.FC<IconProps> = ({ className = '', size = 20, color = 'currentColor', fillOpacity = 0.18, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label="Model intelligence"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <path d="M7 7h10v10H7Z" fill={color} fillOpacity={fillOpacity} stroke="none" />
    <path d="M7 7h10v10H7ZM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
    <circle cx="12" cy="12" r="2" fill={color} stroke="none" />
  </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
// 4. SEVERITY & AI ICONS
// ─────────────────────────────────────────────────────────────────────────────

export const CriticalSeverityIcon: React.FC<IconProps> = ({ className = '', size = 20, style }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" role="img" aria-label="Critical" className={`shrink-0 ${className}`} style={style}>
    <path d="M8.5 2h7L22 8.5v7L15.5 22h-7L2 15.5v-7Z" fill="#D64545" stroke="none" />
    <path d="M12 8v5M12 16.2v.1" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const HighSeverityIcon: React.FC<IconProps> = ({ className = '', size = 20, style }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" role="img" aria-label="High" className={`shrink-0 ${className}`} style={style}>
    <path d="M12 3l10 18H2Z" fill="#E8861A" stroke="none" />
    <path d="M12 10v5M12 18v.1" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const ModerateSeverityIcon: React.FC<IconProps> = ({ className = '', size = 20, style }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" role="img" aria-label="Moderate" className={`shrink-0 ${className}`} style={style}>
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z" fill="#D99A2E" stroke="none" />
    <path d="M12 8v5M12 16.2v.1" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const HealthySeverityIcon: React.FC<IconProps> = ({ className = '', size = 20, style }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" role="img" aria-label="Healthy" className={`shrink-0 ${className}`} style={style}>
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z" fill="#2A9D6E" stroke="none" />
    <path d="M7.5 12.5l3 3 6-6.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const AiSparkleIcon: React.FC<IconProps> = ({ className = '', size = 20, style }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" role="img" aria-label="AI recommendation" className={`shrink-0 ${className}`} style={style}>
    <path d="M12 2C12.8 7.5 16.5 11.2 22 12 16.5 12.8 12.8 16.5 12 22 11.2 16.5 7.5 12.8 2 12 7.5 11.2 11.2 7.5 12 2Z" fill="#8B5CF6" stroke="none" />
    <path d="M19 2l.8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8Z" fill="#1FA2A8" stroke="none" />
  </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
// 5. AVATARS & LOGOS
// ─────────────────────────────────────────────────────────────────────────────

export const CopilotAvatar: React.FC<{ size?: number; className?: string; style?: React.CSSProperties }> = ({
  size = 36,
  className = '',
  style
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 120 120"
    width={size}
    height={size}
    role="img"
    aria-label="CivicAI Copilot"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <defs>
      <linearGradient id="copilot-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#3366E8" />
        <stop offset="1" stopColor="#8B5CF6" />
      </linearGradient>
      <linearGradient id="copilot-n" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#1B2A4E" />
        <stop offset="1" stopColor="#3366E8" />
      </linearGradient>
    </defs>
    <circle cx="60" cy="60" r="58" fill="url(#copilot-n)" />
    <rect x="26" y="30" width="68" height="46" rx="16" fill="#FFFFFF" />
    <path d="M42 74l-6 16 20-16Z" fill="#FFFFFF" />
    <polygon points="60,40 70,46 70,58 60,64 50,58 50,46" fill="url(#copilot-g)" />
    <path d="M60 46C60 46 55.5 51 55.5 54a4.5 4.5 0 0 0 9 0C64.5 51 60 46 60 46Z" fill="#FFFFFF" />
    <path d="M95 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#5DD6DC" />
  </svg>
);

export const OfficerAvatar: React.FC<{ size?: number; className?: string; style?: React.CSSProperties }> = ({
  size = 36,
  className = '',
  style
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 120 120"
    width={size}
    height={size}
    role="img"
    aria-label="User"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <defs>
      <linearGradient id="user-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#3366E8" />
        <stop offset="1" stopColor="#8B5CF6" />
      </linearGradient>
    </defs>
    <circle cx="60" cy="60" r="58" fill="#EEF2FF" />
    <circle cx="60" cy="47" r="19" fill="url(#user-g)" />
    <path d="M22 100c4-20 20-30 38-30s34 10 38 30a58 58 0 0 1-76 0Z" fill="url(#user-g)" />
  </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
// 6. MAP PINS (Default Blue, Critical Red, Moderate Yellow, OK Green)
// ─────────────────────────────────────────────────────────────────────────────

export interface MapPinProps {
  status?: 'default' | 'critical' | 'moderate' | 'ok';
  width?: number;
  height?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const MapPinSvg: React.FC<MapPinProps> = ({
  status = 'default',
  width = 30,
  height = 39,
  className = '',
  style
}) => {
  const colorMap = {
    default: '#3366E8',
    critical: '#D64545',
    moderate: '#D99A2E',
    ok: '#2A9D6E'
  };
  const pinColor = colorMap[status] || colorMap.default;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 52"
      width={width}
      height={height}
      role="img"
      aria-label={`Map pin ${status}`}
      className={`shrink-0 ${className}`}
      style={style}
    >
      <ellipse cx="20" cy="49" rx="9" ry="2.5" fill="#000" fillOpacity=".18" />
      <path d="M20 48C20 48 4 31 4 19a16 16 0 0 1 32 0C36 31 20 48 20 48Z" fill={pinColor} />
      <circle cx="20" cy="19" r="9.5" fill="#FFFFFF" />
      <path d="M20 12C20 12 14.5 18 14.5 21.2a5.5 5.5 0 0 0 11 0C25.5 18 20 12 20 12Z" fill={pinColor} />
    </svg>
  );
};

export const getMapPinSvgString = (status: 'default' | 'critical' | 'moderate' | 'ok' = 'default') => {
  const colorMap = {
    default: '#3366E8',
    critical: '#D64545',
    moderate: '#D99A2E',
    ok: '#2A9D6E'
  };
  const pinColor = colorMap[status] || colorMap.default;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 52" width="30" height="39"><ellipse cx="20" cy="49" rx="9" ry="2.5" fill="#000" fill-opacity=".18"/><path d="M20 48C20 48 4 31 4 19a16 16 0 0 1 32 0C36 31 20 48 20 48Z" fill="${pinColor}"/><circle cx="20" cy="19" r="9.5" fill="#FFFFFF"/><path d="M20 12C20 12 14.5 18 14.5 21.2a5.5 5.5 0 0 0 11 0C25.5 18 20 12 20 12Z" fill="${pinColor}"/></svg>`;
};
