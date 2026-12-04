import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { UserProfile, MunicipalRole, ROLE_DEFINITIONS, UserPermissions, createPermissionsObject } from '../types/auth';
import { 
  api, 
  isValidJwt, 
  isJwtExpired,
  ensureValidAuthToken, 
  refreshAuthToken, 
  TOKEN_REFRESH_INTERVAL_MS, 
  TOKEN_REFRESH_INTERVAL_MINUTES 
} from '../services/api';

interface AuthContextType {
  user: UserProfile;
  isAuthenticated: boolean;
  token: string;
  isLoaded: boolean;
  switchRole: (role: MunicipalRole) => void;
  loginAs: (name: string, email: string, role: MunicipalRole) => void;
  loginWithEmail: (email: string, password: string) => Promise<{ error: any }>;
  signUpWithEmail: (email: string, password: string, name: string, role: MunicipalRole) => Promise<{ error: any }>;
  logout: () => Promise<void>;
  hasPermission: (permission: keyof UserPermissions) => boolean;
}

const parseJwtPayload = (jwtToken: string): any => {
  try {
    const base64Url = jwtToken.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

const mapBackendRole = (roleId?: number, roleName?: string): MunicipalRole => {
  if (roleId === 3 || (roleName && roleName.toLowerCase().includes('developer'))) return 'developer';
  if (roleId === 2 || (roleName && roleName.toLowerCase().includes('engineer'))) return 'utility_engineer';
  return 'commissioner';
};

const ANONYMOUS_PROFILE: UserProfile = {
  id: 'guest',
  name: 'Municipal Officer',
  email: '',
  roleId: 0,
  role: 'Guest',
  roleTitle: 'Unauthenticated User',
  department: 'Civic Administration',
  jurisdiction: 'Mangalagiri–Tadepalli Municipal Corporation',
  permissions: {
    can_view_all: false,
    can_edit_settings: false,
    can_retrain_models: false,
    can_export_reports: false,
    can_trigger_shocks: false,
    can_manage_users: false,
    can_delete_users: false,
    can_manage_roles: false,
    can_delete_roles: false,
    canManageData: false,
    canApproveCapEx: false,
    canRunSimulations: false,
    canViewIntelligence: false,
    canExportReports: false,
    canAccessSettings: false,
  }
};

const buildProfileFromSession = (
  me: { user_id: string; email: string; role_id: number; role: string; username?: string; permissions?: Record<string, boolean> } | null,
  jwtPayload: any,
  fallbackEmail: string = ''
): UserProfile => {
  const roleId = Number(me?.role_id ?? jwtPayload?.role_id ?? 1);
  const roleName = me?.role || jwtPayload?.role || 'Commissioner';
  const roleKey = mapBackendRole(roleId, roleName);
  const roleDef = ROLE_DEFINITIONS[roleKey] || ROLE_DEFINITIONS.commissioner;
  const rawPerms = me?.permissions || jwtPayload?.permissions;
  const permissions = createPermissionsObject(rawPerms, roleId);

  return {
    id: me?.user_id || jwtPayload?.sub || 'user_active',
    name: me?.username || jwtPayload?.username || (me?.email ? me.email.split('@')[0] : fallbackEmail.split('@')[0] || 'Municipal Officer'),
    email: me?.email || jwtPayload?.email || fallbackEmail,
    roleId,
    role: roleName,
    roleTitle: roleDef.roleTitle,
    department: roleDef.department,
    jurisdiction: roleDef.jurisdiction,
    avatarUrl: roleDef.avatarUrl,
    permissions,
  };
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [token, setToken] = useState<string>(() => {
    const t = localStorage.getItem('mtmc_auth_token');
    return isValidJwt(t) ? (t as string) : '';
  });

  const [userProfile, setUserProfile] = useState<UserProfile>(ANONYMOUS_PROFILE);

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    const t = localStorage.getItem('mtmc_auth_token');
    return localStorage.getItem('mtmc_auth_active') === 'true' && isValidJwt(t);
  });

  const performLogin = useCallback(async (email: string, pass: string): Promise<{ error: any }> => {
    try {
      const data = await api.auth.login(email, pass);
      const accessToken = data.access_token;
      const refreshToken = data.refresh_token;

      localStorage.setItem('mtmc_auth_token', accessToken);
      localStorage.setItem('mtmc_refresh_token', refreshToken);
      localStorage.setItem('mtmc_auth_active', 'true');
      localStorage.setItem('mtmc_last_refresh_time', String(Date.now()));
      setToken(accessToken);
      setIsAuthenticated(true);

      const jwtClaims = parseJwtPayload(accessToken);

      // Verify user identity claims from backend /api/auth/me
      try {
        const me = await api.auth.getMe();
        const profile = buildProfileFromSession(me, jwtClaims, email);
        localStorage.setItem('mtmc_user_role', profile.role);
        setUserProfile(profile);
      } catch (meErr) {
        console.warn('Could not retrieve user info from /api/auth/me:', meErr);
        const profile = buildProfileFromSession(null, jwtClaims, email);
        setUserProfile(profile);
      }

      return { error: null };
    } catch (err: any) {
      console.error('Authentication against backend failed:', err);
      const message = err.response?.data?.detail || err.message || 'Authentication failed. Please verify credentials.';
      return { error: { message } };
    }
  }, []);

  // Initialize session: restore existing token or mark unauthenticated
  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      const existingToken = localStorage.getItem('mtmc_auth_token');

      // Purge any legacy or non-JWT string
      if (existingToken && !isValidJwt(existingToken)) {
        localStorage.removeItem('mtmc_auth_token');
        localStorage.removeItem('mtmc_refresh_token');
        localStorage.removeItem('mtmc_auth_active');
      }

      // Check if refresh token is in localStorage or provided via environment (.env)
      let existingRefreshToken = localStorage.getItem('mtmc_refresh_token');
      if (!isValidJwt(existingRefreshToken) || isJwtExpired(existingRefreshToken)) {
        const envRefreshToken = (import.meta as any).env?.VITE_REFRESH_TOKEN;
        if (isValidJwt(envRefreshToken) && !isJwtExpired(envRefreshToken)) {
          existingRefreshToken = envRefreshToken;
          localStorage.setItem('mtmc_refresh_token', envRefreshToken);
          localStorage.setItem('mtmc_auth_active', 'true');
        } else {
          localStorage.removeItem('mtmc_refresh_token');
        }
      }

      try {
        const validToken = await ensureValidAuthToken();
        if (mounted && validToken && isValidJwt(validToken)) {
          setToken(validToken);
          setIsAuthenticated(true);
          const jwtClaims = parseJwtPayload(validToken);
          try {
            const me = await api.auth.getMe();
            if (mounted) {
              const profile = buildProfileFromSession(me, jwtClaims);
              setUserProfile(profile);
            }
          } catch {
            if (mounted) {
              const profile = buildProfileFromSession(null, jwtClaims);
              setUserProfile(profile);
            }
          }
        } else if (mounted) {
          setIsAuthenticated(false);
          setToken('');
          setUserProfile(ANONYMOUS_PROFILE);
        }
      } catch (err) {
        if (mounted) {
          setIsAuthenticated(false);
          setToken('');
          setUserProfile(ANONYMOUS_PROFILE);
        }
      } finally {
        if (mounted) {
          setIsLoaded(true);
        }
      }
    };

    initAuth();

    const handleAuthExpired = () => {
      localStorage.removeItem('mtmc_auth_active');
      localStorage.removeItem('mtmc_auth_token');
      localStorage.removeItem('mtmc_refresh_token');
      localStorage.removeItem('mtmc_last_refresh_time');
      localStorage.removeItem('mtmc_active_tab');
      try {
        window.history.replaceState(null, '', window.location.pathname);
      } catch {}
      setIsAuthenticated(false);
      setToken('');
      setUserProfile(ANONYMOUS_PROFILE);
    };

    window.addEventListener('mtmc:auth_expired', handleAuthExpired);

    return () => {
      mounted = false;
      window.removeEventListener('mtmc:auth_expired', handleAuthExpired);
    };
  }, [performLogin]);

  // ── Automatic Token Refresh Routine (Configured via .env) ──
  useEffect(() => {
    if (!isAuthenticated) return;

    let isSubscribed = true;

    const performScheduledRefresh = async () => {
      const lastRefreshStr = localStorage.getItem('mtmc_last_refresh_time');
      const lastRefresh = lastRefreshStr ? parseInt(lastRefreshStr, 10) : 0;
      const now = Date.now();

      // Trigger if interval from .env has elapsed since last refresh or no timestamp exists
      if (!lastRefresh || (now - lastRefresh) >= TOKEN_REFRESH_INTERVAL_MS) {
        try {
          const freshToken = await refreshAuthToken();
          if (freshToken && isSubscribed) {
            setToken(freshToken);
          }
        } catch (err) {
          console.error(`[Auth] Scheduled ${TOKEN_REFRESH_INTERVAL_MINUTES}-minute token refresh encountered error:`, err);
        }
      }
    };

    // Periodic check every 60 seconds (smoothly manages browser background tab throttling and wake-from-sleep)
    const intervalTimer = setInterval(performScheduledRefresh, 60 * 1000);

    // Immediate check when tab becomes active / focused again
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        performScheduledRefresh();
      }
    };

    // Listen for token refreshed events from api.ts or other tabs to keep state synced
    const handleTokenRefreshed = (e: Event) => {
      const customEvent = e as CustomEvent<{ access_token?: string }>;
      if (customEvent.detail?.access_token && isSubscribed) {
        setToken(customEvent.detail.access_token);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('mtmc:token_refreshed', handleTokenRefreshed);

    return () => {
      isSubscribed = false;
      clearInterval(intervalTimer);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('mtmc:token_refreshed', handleTokenRefreshed);
    };
  }, [isAuthenticated]);

  const switchRole = (role: MunicipalRole) => {
    if (!ROLE_DEFINITIONS[role]) return;
    localStorage.setItem('mtmc_user_role', role);
    if (userProfile && userProfile.id !== 'guest') {
      setUserProfile(prev => ({
        ...prev,
        ...ROLE_DEFINITIONS[role]
      }));
    }
  };

  const loginAs = (_name: string, _email: string, _role: MunicipalRole) => {
    console.warn('loginAs is deprecated. Please sign in with registered officer credentials.');
  };

  const loginWithEmail = async (email: string, password: string) => {
    return performLogin(email, password);
  };

  const signUpWithEmail = async (email: string, password: string, name: string, role: MunicipalRole) => {
    try {
      const roleId = role === 'developer' ? 3 : role === 'utility_engineer' ? 2 : 1;
      await api.auth.createAccount({
        username: name || email.split('@')[0],
        role_id: roleId,
        email,
        password
      });
      return await performLogin(email, password);
    } catch (err: any) {
      console.error('Account creation error:', err);
      const message = err.response?.data?.detail || err.message || 'Registration failed.';
      return { error: { message } };
    }
  };

  const logout = async () => {
    localStorage.removeItem('mtmc_auth_active');
    localStorage.removeItem('mtmc_auth_token');
    localStorage.removeItem('mtmc_refresh_token');
    localStorage.removeItem('mtmc_user_role');
    localStorage.removeItem('mtmc_last_refresh_time');
    localStorage.removeItem('mtmc_active_tab');
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {}
    setIsAuthenticated(false);
    setToken('');
    setUserProfile(ANONYMOUS_PROFILE);
  };

  const hasPermission = (permission: keyof UserPermissions): boolean => {
    return !!userProfile.permissions?.[permission];
  };

  return (
    <AuthContext.Provider
      value={{
        user: userProfile,
        isAuthenticated,
        token,
        isLoaded,
        switchRole,
        loginAs,
        loginWithEmail,
        signUpWithEmail,
        logout,
        hasPermission
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
