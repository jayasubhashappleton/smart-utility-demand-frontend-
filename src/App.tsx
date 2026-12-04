import React, { useEffect, useState } from 'react';
import { 
  Header, 
  Sidebar, 
  AnimatedLoader, 
  MunicipalChatbot 
} from './components';
import { 
  Dashboard, 
  WardIntel, 
  UrbanGrowth, 
  UtilityBalance, 
  Forecasting, 
  PipelineForecast,
  Scenarios, 
  Alerts, 
  DataManager, 
  ModelIntel, 
  Settings, 
  // Profile, 
  InfrastructureGaps, 
  Drainage
  // LandingPage, 
  // LoginPage 
} from './pages';
import { api } from './services';
import { useAuth } from './context/AuthContext';
import { Ward, WardYearlyData, Alert, InfrastructureGap } from './types';
import { Municipality, filterWardsByMunicipality, isWardInMunicipality, extractWardNoFromId } from './utils';




const VALID_TABS = [
  'dashboard',
  'ward-intel',
  'urban-growth',
  'utility-balance',
  'water-supply',
  'water-demand',
  'drainage',
  'flood-risk',
  'forecasting',
  'pipeline-forecast',
  'scenarios',
  'infrastructure-gaps',
  'alerts',
  'data-manager',
  'model-intel',
  'settings'
  // 'profile'
];

const getInitialTab = (): string => {
  try {
    const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
    if (hash && VALID_TABS.includes(hash)) {
      return hash;
    }
  } catch {}

  try {
    const saved = localStorage.getItem('mtmc_active_tab')?.trim().toLowerCase();
    if (saved && VALID_TABS.includes(saved)) {
      return saved;
    }
  } catch {}

  return 'dashboard';
};

function App() {
  // Supabase Authentication State
  const { isAuthenticated, isLoaded, logout, user, hasPermission } = useAuth();
  // const [authView, setAuthView] = useState<'landing' | 'login'>('landing');

  const canAccessDataAndModelIntel = Boolean(
    hasPermission('can_manage_users') ||
    hasPermission('can_delete_users') ||
    hasPermission('can_manage_roles') ||
    hasPermission('can_delete_roles') ||
    user?.roleId === 2 ||
    user?.roleId === 3
  );

  // Active Dashboard Tab State — initialized from URL hash or localStorage to persist across refreshes
  const [activeTab, setActiveTab] = useState<string>(getInitialTab);
  const [wards, setWards] = useState<Ward[]>([]);
  const [yearlyData, setYearlyData] = useState<WardYearlyData[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [selectedWard, setSelectedWard] = useState<string | null>(null);
  const [focusedGap, setFocusedGap] = useState<InfrastructureGap | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [availableYears, setAvailableYears] = useState<number[]>([2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  const [simulationMode, setSimulationMode] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedMunicipality, setSelectedMunicipality] = useState<Municipality>('none');

  // Mobile sidebar state
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  // Global Municipal AI Assistant State
  const [chatbotOpen, setChatbotOpen] = useState<boolean>(false);
  const [chatbotPrompt, setChatbotPrompt] = useState<string | null>(null);

  const handleExplainWithAi = (promptText: string, wardId?: string) => {
    if (wardId) {
      setSelectedWard(wardId);
    }
    setChatbotPrompt(promptText);
    setChatbotOpen(true);
  };

  // Normal Navigation Handler
  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setSelectedWard(null);
    setFocusedGap(null);
    setMobileSidebarOpen(false);
  };

  // Sync activeTab to localStorage and URL hash for browser refresh persistence
  useEffect(() => {
    if (activeTab && VALID_TABS.includes(activeTab)) {
      try {
        localStorage.setItem('mtmc_active_tab', activeTab);
        if (window.location.hash !== `#${activeTab}`) {
          window.history.replaceState(null, '', `#${activeTab}`);
        }
      } catch (err) {
        console.warn('Could not persist activeTab state:', err);
      }
    }
  }, [activeTab]);

  // Handle browser Back / Forward buttons and manual URL hash navigation
  useEffect(() => {
    const handleHashChange = () => {
      try {
        const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
        if (hash && VALID_TABS.includes(hash) && hash !== activeTab) {
          setActiveTab(hash);
        }
      } catch {}
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [activeTab]);

  // Dedicated Ward Selection Handler
  const handleWardSelect = (wardId: string | null) => {
    setSelectedWard(wardId);
    if (focusedGap && wardId !== focusedGap.wardId) {
      setFocusedGap(null);
    }
  };

  // Exit Focused Inspection Mode
  const handleClearFocus = () => {
    setFocusedGap(null);
  };

  // Contextual Infrastructure Gap Navigation Handler
  const handleNavigateFromGap = (tab: string, wardId?: string, gap?: InfrastructureGap) => {
    if (wardId) {
      setSelectedWard(wardId);
    }
    if (gap) {
      setFocusedGap(gap);
    } else {
      setFocusedGap(null);
    }
    setActiveTab(tab);
    setMobileSidebarOpen(false);
  };

  // Notification Alert Click Navigation Handler
  const handleNavigateFromAlert = (alert: Alert) => {
    const wNo = alert.ward_no || extractWardNoFromId(alert.ward_id) || 1;
    const ward = wards.find(w => w.ward_id === alert.ward_id || w.ward_no === wNo);
    const wName = ward?.ward_name || `Ward ${wNo}`;
    const muniName = wNo <= 32 ? 'Tadepalli' : 'Mangalagiri';

    let domain: any = 'Water Supply';
    let gapType: any = 'Supply Capacity Gap';

    if (alert.metric?.includes('Sewer') || alert.type?.includes('Sewer')) {
      domain = 'Sewerage';
      gapType = 'Household Connection Coverage Gap';
    } else if (alert.metric?.includes('Drain') || alert.type?.includes('Drain') || alert.type?.includes('Stormwater')) {
      domain = 'Drainage';
      gapType = 'Drainage Resilience Gap';
    } else if (alert.metric?.includes('Growth') || alert.type?.includes('Growth')) {
      domain = 'Urban Growth';
      gapType = 'Infrastructure Growth Mismatch';
    } else if (alert.metric?.includes('Quality') || alert.type?.includes('Quality')) {
      domain = 'Water Supply';
      gapType = 'Water Quality Compliance Gap';
    } else if (alert.metric?.includes('Storage') || alert.type?.includes('Storage')) {
      domain = 'Water Supply';
      gapType = 'Storage Capacity Shortfall';
    }

    const gapObj: InfrastructureGap = {
      id: alert.id.replace('alert_', ''),
      domain,
      gapType,
      title: alert.type,
      description: `Active civic monitoring trigger: ${alert.metric} exceeds standard thresholds.`,
      municipality: muniName,
      wardId: alert.ward_id,
      wardNo: wNo,
      wardName: wName,
      location: `${muniName} — Ward ${wNo}: ${wName}`,
      severity: alert.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
      evidence: alert.current_value,
      impact: 'Operating risk requiring engineering intervention and civic capacity stabilization.',
      recommendedAction: alert.recommended_action,
      expectedImpact: 'Eliminate infrastructure deficit and restore service compliance.',
      sourceMetrics: [alert.metric],
      confidence: 95.0,
      urgencyWindow: alert.severity === 'CRITICAL' ? 'Immediate (0–3 Months)' : 'Short-Term (3–6 Months)'
    };

    setSelectedWard(alert.ward_id);
    setFocusedGap(gapObj);
    setActiveTab('infrastructure-gaps');
  };

  // Municipality Scope Selection Handler
  const handleMunicipalitySelect = (muni: Municipality) => {
    setSelectedMunicipality(muni);
    setSelectedWard(null);
    setFocusedGap(null);
  };

  // Reset selected ward if it falls outside active municipality
  useEffect(() => {
    if (wards.length > 0 && selectedWard) {
      const targetWard = wards.find(w => w.ward_id === selectedWard);
      if (targetWard && !isWardInMunicipality(targetWard.ward_no, selectedMunicipality)) {
        setSelectedWard(null);
        setFocusedGap(null);
      }
    }
  }, [selectedMunicipality, wards]);

  // Fetch available years on startup and set latest year
  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    let isMounted = true;
    async function initYears() {
      try {
        const meta = await api.getAvailableYears();
        if (isMounted && meta && Array.isArray(meta.available_years)) {
          setAvailableYears(meta.available_years);
          if (meta.latest_year) {
            setSelectedYear(meta.latest_year);
          }
        }
      } catch (e) {
        console.warn('Could not fetch available years metadata:', e);
      }
    }
    initYears();

    // Listener for dataset changes (Upload new year data or Reset back to 2025 base)
    const handleDatasetUpdate = async () => {
      try {
        const meta = await api.getAvailableYears();
        if (meta && Array.isArray(meta.available_years)) {
          setAvailableYears(meta.available_years);
          const targetYear = meta.latest_year || 2025;
          setSelectedYear(targetYear);
          const [wardsResult, yearlyResult, alertsResult] = await Promise.allSettled([
            api.getWards(),
            api.getYearlyData(targetYear),
            api.getAlerts(targetYear)
          ]);
          if (wardsResult.status === 'fulfilled' && Array.isArray(wardsResult.value)) {
            setWards(wardsResult.value);
          }
          if (yearlyResult.status === 'fulfilled' && Array.isArray(yearlyResult.value)) {
            setYearlyData(yearlyResult.value);
          }
          if (alertsResult.status === 'fulfilled' && Array.isArray(alertsResult.value)) {
            setAlerts(alertsResult.value);
          }
        }
      } catch (e) {
        console.error('Failed to sync data on dataset update:', e);
      }
    };

    window.addEventListener('dataset-updated', handleDatasetUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener('dataset-updated', handleDatasetUpdate);
    };
  }, [isAuthenticated]);

  // Fetch telemetry dataset whenever selectedYear changes
  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    let isMounted = true;
    async function loadData() {
      try {
        setLoading(true);
        const [wardsResult, yearlyResult, alertsResult] = await Promise.allSettled([
          api.getWards(),
          api.getYearlyData(selectedYear),
          api.getAlerts(selectedYear)
        ]);

        if (isMounted) {
          if (wardsResult.status === 'fulfilled' && Array.isArray(wardsResult.value)) {
            setWards(wardsResult.value);
          }
          if (yearlyResult.status === 'fulfilled' && Array.isArray(yearlyResult.value)) {
            setYearlyData(yearlyResult.value);
          }
          if (alertsResult.status === 'fulfilled' && Array.isArray(alertsResult.value)) {
            setAlerts(alertsResult.value);
          }
        }
      } catch (err) {
        console.error('Failed to load initial data:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => { isMounted = false; };
  }, [isAuthenticated, selectedYear]);

  // Filter wards & alerts based on active municipality scope
  const filteredWards = filterWardsByMunicipality(wards, selectedMunicipality);
  const filteredAlerts = filterWardsByMunicipality(alerts, selectedMunicipality, a => {
    if (typeof a.ward_no === 'number') return a.ward_no;
    return extractWardNoFromId(a.ward_id);
  });

  // Render main dashboard subpages
  const renderActivePage = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard
            wards={wards}
            selectedWard={selectedWard}
            onWardSelect={handleWardSelect}
            yearlyData={yearlyData}
            selectedYear={selectedYear}
            onNavigate={handleTabChange}
            onNavigateToGap={handleNavigateFromGap}
            alerts={alerts}
            selectedMunicipality={selectedMunicipality}
            onMunicipalitySelect={handleMunicipalitySelect}
            onExplainWithAi={handleExplainWithAi}
          />
        );
      case 'ward-intel':
        return (
          <WardIntel
            wards={filteredWards}
            selectedWard={selectedWard}
            onWardSelect={setSelectedWard}
            selectedYear={selectedYear}
            onExplainWithAi={handleExplainWithAi}
            focusedGap={focusedGap}
            onClearFocus={handleClearFocus}
          />
        );
      case 'urban-growth':
        return (
          <UrbanGrowth
            wards={filteredWards}
            selectedWard={selectedWard}
            onWardSelect={setSelectedWard}
            selectedYear={selectedYear}
            selectedMunicipality={selectedMunicipality}
            focusedGap={focusedGap}
            onClearFocus={handleClearFocus}
          />
        );
      case 'utility-balance':
      case 'water-supply':
      case 'water-demand':
        return (
          <UtilityBalance
            wards={filteredWards}
            selectedWard={selectedWard}
            onWardSelect={setSelectedWard}
            selectedYear={selectedYear}
            selectedMunicipality={selectedMunicipality}
            focusedGap={focusedGap}
            onClearFocus={handleClearFocus}
            onNavigateToGaps={() => setActiveTab('infrastructure-gaps')}
            yearlyData={yearlyData}
          />
        );
      case 'drainage':
      case 'flood-risk':
        return (
          <Drainage
            wards={filteredWards}
            selectedWard={selectedWard}
            onWardSelect={setSelectedWard}
            selectedYear={selectedYear}
            selectedMunicipality={selectedMunicipality}
            focusedGap={focusedGap}
            onClearFocus={handleClearFocus}
          />
        );
      case 'forecasting':
        return (
          <Forecasting
            wards={filteredWards}
            selectedWard={selectedWard}
            onWardSelect={setSelectedWard}
            selectedYear={selectedYear}
            onExplainWithAi={handleExplainWithAi}
            selectedMunicipality={selectedMunicipality}
            onMunicipalitySelect={handleMunicipalitySelect}
            yearlyData={yearlyData}
          />
        );
      case 'pipeline-forecast':
        return (
          <PipelineForecast
            wards={filteredWards}
            selectedWard={selectedWard}
            onWardSelect={setSelectedWard}
            selectedYear={selectedYear}
            onExplainWithAi={handleExplainWithAi}
            selectedMunicipality={selectedMunicipality}
            onMunicipalitySelect={handleMunicipalitySelect}
            yearlyData={yearlyData}
          />
        );
      case 'scenarios':
        return (
          <Scenarios
            wards={filteredWards}
            selectedWard={selectedWard}
            onWardSelect={setSelectedWard}
            selectedYear={selectedYear}
            onExplainWithAi={handleExplainWithAi}
            selectedMunicipality={selectedMunicipality}
            onMunicipalitySelect={handleMunicipalitySelect}
          />
        );
      case 'infrastructure-gaps':
        return (
          <InfrastructureGaps
            wards={filteredWards}
            selectedWard={selectedWard}
            onWardSelect={setSelectedWard}
            yearlyData={yearlyData}
            focusedGap={focusedGap}
            onClearFocus={handleClearFocus}
            selectedYear={selectedYear}
            onNavigate={handleNavigateFromGap}
            onNavigateToModule={handleNavigateFromGap}
            onExplainWithAi={handleExplainWithAi}
            selectedMunicipality={selectedMunicipality}
            onMunicipalitySelect={handleMunicipalitySelect}
          />
        );
      case 'alerts':
        return <Alerts alerts={filteredAlerts} />;
      case 'data-manager':
        return canAccessDataAndModelIntel ? (
          <DataManager />
        ) : (
          <Dashboard
            wards={wards}
            selectedWard={selectedWard}
            onWardSelect={handleWardSelect}
            yearlyData={yearlyData}
            selectedYear={selectedYear}
            onNavigate={handleTabChange}
            onNavigateToGap={handleNavigateFromGap}
            alerts={alerts}
            selectedMunicipality={selectedMunicipality}
            onMunicipalitySelect={handleMunicipalitySelect}
            onExplainWithAi={handleExplainWithAi}
          />
        );
      case 'model-intel':
        return canAccessDataAndModelIntel ? (
          <ModelIntel />
        ) : (
          <Dashboard
            wards={wards}
            selectedWard={selectedWard}
            onWardSelect={handleWardSelect}
            yearlyData={yearlyData}
            selectedYear={selectedYear}
            onNavigate={handleTabChange}
            onNavigateToGap={handleNavigateFromGap}
            alerts={alerts}
            selectedMunicipality={selectedMunicipality}
            onMunicipalitySelect={handleMunicipalitySelect}
            onExplainWithAi={handleExplainWithAi}
          />
        );
      case 'settings':
        return (
          <Settings
            simulationMode={simulationMode}
            onSimulationToggle={setSimulationMode}
          />
        );
      // case 'profile':
      //   return <Profile onNavigate={handleTabChange} />;
      default:
        return (
          <Dashboard
            wards={wards}
            selectedWard={selectedWard}
            onWardSelect={handleWardSelect}
            yearlyData={yearlyData}
            selectedYear={selectedYear}
            onNavigate={handleTabChange}
            onNavigateToGap={handleNavigateFromGap}
            alerts={alerts}
            selectedMunicipality={selectedMunicipality}
            onMunicipalitySelect={handleMunicipalitySelect}
            onExplainWithAi={handleExplainWithAi}
          />
        );
    }
  };

  // 1. Animated loader while session initializes
  if (!isLoaded || (isAuthenticated && loading)) {
    return <AnimatedLoader fullScreen />;
  }

  // 2. If user is NOT signed in -> Render Landing Page or Login Page (Disabled for direct deployment access)
  /*
  if (!isAuthenticated) {
    if (authView === 'login') {
      return (
        <LoginPage
          onLoginSuccess={() => {
            setActiveTab('dashboard');
          }}
          onBackToLanding={() => setAuthView('landing')}
        />
      );
    }

    return (
      <LandingPage
        onGoToLogin={() => setAuthView('login')}
        onSignInClick={() => setAuthView('login')}
        onGoToDashboard={() => setActiveTab('dashboard')}
        isAuthenticated={false}
      />
    );
  }
  */

  // 3. User IS signed in -> Render Full MTMC Command Center Application
  return (
    <div className="h-screen bg-brand-bg flex flex-col overflow-hidden text-brand-text font-sans">
      {/* Top Navbar Header */}
      <Header
        alerts={alerts}
        onNavigate={handleTabChange}
        onAlertClick={handleNavigateFromAlert}
        simulationMode={simulationMode}
        onMobileMenuToggle={() => setMobileSidebarOpen(true)}
        selectedMunicipality={selectedMunicipality}
        onMunicipalitySelect={handleMunicipalitySelect}
        selectedYear={selectedYear}
        availableYears={availableYears}
        onYearSelect={setSelectedYear}
        onSignOut={() => logout()}
      />

      {/* Main Content Layout */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Sidebar — desktop always visible, mobile overlay */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          mobileOpen={mobileSidebarOpen}
          onMobileClose={() => setMobileSidebarOpen(false)}
        />

        {/* Dynamic Center Work Area */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-brand-bg">
          <div className="p-4 sm:p-5 lg:p-6">
            {renderActivePage()}
          </div>
        </main>
      </div>

      {/* Single Unified CivicAI Chatbot Layer */}
      <MunicipalChatbot
        currentTab={activeTab}
        selectedWard={selectedWard}
        selectedYear={selectedYear}
        selectedMunicipality={selectedMunicipality}
        focusedGap={focusedGap}
        wards={wards}
        onNavigate={handleTabChange}
        onWardSelect={handleWardSelect}
        isOpen={chatbotOpen}
        onToggle={() => setChatbotOpen(prev => !prev)}
        initialPrompt={chatbotPrompt}
        onClearInitialPrompt={() => setChatbotPrompt(null)}
      />
    </div>
  );
}

export default App;
