export type MunicipalRole = 'commissioner' | 'utility_engineer' | 'developer' | 'town_planner';

export interface DbRolePermissions {
  can_view_all: boolean;
  can_edit_settings: boolean;
  can_retrain_models: boolean;
  can_export_reports: boolean;
  can_trigger_shocks: boolean;
  can_manage_users: boolean;
  can_delete_users: boolean;
  can_manage_roles: boolean;
  can_delete_roles: boolean;
}

export interface UserPermissions extends DbRolePermissions {
  // Compatibility aliases for existing UI components
  canManageData: boolean;
  canApproveCapEx: boolean;
  canRunSimulations: boolean;
  canViewIntelligence: boolean;
  canExportReports: boolean;
  canAccessSettings: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  roleId: number;
  role: string;
  roleTitle: string;
  department: string;
  jurisdiction: string;
  avatarUrl?: string;
  permissions: UserPermissions;
}

export const DEFAULT_DB_PERMISSIONS: Record<number, DbRolePermissions> = {
  1: {
    can_view_all: true,
    can_edit_settings: true,
    can_retrain_models: false,
    can_export_reports: true,
    can_trigger_shocks: true,
    can_manage_users: false,
    can_manage_roles: false,
    can_delete_users: false,
    can_delete_roles: false,
  },
  2: {
    can_view_all: true,
    can_edit_settings: false,
    can_retrain_models: true,
    can_export_reports: true,
    can_trigger_shocks: false,
    can_manage_users: true,
    can_delete_users: true,
    can_manage_roles: false,
    can_delete_roles: false,
  },
  3: {
    can_view_all: true,
    can_edit_settings: true,
    can_retrain_models: true,
    can_export_reports: true,
    can_trigger_shocks: true,
    can_manage_users: true,
    can_manage_roles: true,
    can_delete_users: true,
    can_delete_roles: true,
  },
};

export const createPermissionsObject = (raw?: Partial<DbRolePermissions>, roleId: number = 1): UserPermissions => {
  const fallback = DEFAULT_DB_PERMISSIONS[roleId] || DEFAULT_DB_PERMISSIONS[1];
  const dbPerms: DbRolePermissions = {
    can_view_all: raw?.can_view_all ?? fallback.can_view_all,
    can_edit_settings: raw?.can_edit_settings ?? fallback.can_edit_settings,
    can_retrain_models: raw?.can_retrain_models ?? fallback.can_retrain_models,
    can_export_reports: raw?.can_export_reports ?? fallback.can_export_reports,
    can_trigger_shocks: raw?.can_trigger_shocks ?? fallback.can_trigger_shocks,
    can_manage_users: raw?.can_manage_users ?? fallback.can_manage_users,
    can_delete_users: raw?.can_delete_users ?? fallback.can_delete_users,
    can_manage_roles: raw?.can_manage_roles ?? fallback.can_manage_roles,
    can_delete_roles: raw?.can_delete_roles ?? fallback.can_delete_roles,
  };

  return {
    ...dbPerms,
    canManageData: dbPerms.can_retrain_models,
    canApproveCapEx: dbPerms.can_edit_settings,
    canRunSimulations: dbPerms.can_trigger_shocks || dbPerms.can_view_all,
    canViewIntelligence: dbPerms.can_view_all,
    canExportReports: dbPerms.can_export_reports,
    canAccessSettings: dbPerms.can_edit_settings || dbPerms.can_manage_users,
  };
};

export const ROLE_DEFINITIONS: Record<MunicipalRole, Omit<UserProfile, 'id' | 'name' | 'email'>> = {
  commissioner: {
    roleId: 1,
    role: 'Commissioner',
    roleTitle: 'Municipal Commissioner & Chief Executive',
    department: 'Executive Office / General Administration',
    jurisdiction: 'Mangalagiri–Tadepalli Municipal Corporation (64 Wards)',
    permissions: createPermissionsObject(DEFAULT_DB_PERMISSIONS[1], 1),
  },
  utility_engineer: {
    roleId: 2,
    role: 'Executive Engineer',
    roleTitle: 'Executive Engineer (Civic Utilities & Operations)',
    department: 'Civic Infrastructure & Utility Operations',
    jurisdiction: 'MTMC Water Supply, Sewerage & Drainage Networks',
    permissions: createPermissionsObject(DEFAULT_DB_PERMISSIONS[2], 2),
  },
  developer: {
    roleId: 3,
    role: 'Developer',
    roleTitle: 'Platform Architect & Systems Administrator',
    department: 'Smart City IT & Municipal Infrastructure Systems',
    jurisdiction: 'MTMC Municipal Core Services & Forecasting Platform',
    permissions: createPermissionsObject(DEFAULT_DB_PERMISSIONS[3], 3),
  },
  town_planner: {
    roleId: 2,
    role: 'Town Planner',
    roleTitle: 'Chief Urban Planner & Spatial Analyst',
    department: 'Town Planning & Land Use Department',
    jurisdiction: 'Tadepalli & Mangalagiri Growth Corridors',
    permissions: createPermissionsObject(DEFAULT_DB_PERMISSIONS[2], 2),
  },
};
