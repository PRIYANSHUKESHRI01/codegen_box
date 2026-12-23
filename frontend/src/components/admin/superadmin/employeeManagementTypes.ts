export type EmployeeRole = "superadmin" | "admin_internal" | "admin_marketing";
export type WorkModeKey = "office_only" | "work_from_home";
export type UpdateModePayload = "office_only" | "wfh_permanent" | "wfh_24h" | "wfh_7d" | "wfh_until";
export type EmploymentType = "full_time" | "part_time" | "contractor" | "intern";
export type EmploymentStatus = "active" | "on_leave" | "suspended" | "terminated";

export interface OfficeNetworkRow {
  id: number;
  name: string;
  ip_or_cidr: string;
  location: string | null;
  notes: string | null;
  is_active: boolean;
  added_by?: { id: number; name: string } | null;
  created_at: string;
}

export interface StaffRolePresetOption {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  is_read_only: boolean;
  permissions: string[];
}

export interface ManagerOption {
  id: number;
  name: string;
  role: EmployeeRole;
  employee_code: string | null;
}

export interface ManagedEmployeeRow {
  id: number;
  name: string;
  email: string;
  handle: string | null;
  phone?: string | null;
  role: EmployeeRole;
  employee_code?: string | null;
  department?: string | null;
  designation?: string | null;
  reporting_manager_id?: number | null;
  reporting_manager_name?: string | null;
  employment_type?: EmploymentType;
  employment_status?: EmploymentStatus;
  joined_at?: string | null;
  offboarded_at?: string | null;
  must_change_password?: boolean;
  two_factor_enabled?: boolean;
  two_factor_enabled_at?: string | null;
  staff_access_preset: string | null;
  is_read_only_staff: boolean;
  read_only_sections?: string[];
  permissions?: string[];
  allow_work_from_home: boolean;
  effective_work_mode: WorkModeKey;
  wfh_expires_at: string | null;
  custom_allowed_ips: string[];
  work_hours_restricted?: boolean;
  work_hours_start?: string;
  work_hours_end?: string;
  work_days?: number[];
  work_timezone?: string;
  is_blocked: boolean;
  blocked_reason: string | null;
  last_login_ip: string | null;
  last_login_in_office: boolean | null;
  last_login_at: string | null;
  last_seen_at: string | null;
  active_sessions_count: number;
  is_self: boolean;
  created_at: string;
}

export interface EmployeeManagementSummary {
  total_employees: number;
  superadmins_count: number;
  staff_count: number;
  marketing_count: number;
  office_only_count: number;
  wfh_count: number;
  temp_wfh_count: number;
  shift_locked_count?: number;
  blocked_count: number;
  online_now_count: number;
  denied_24h_count: number;
  active_office_networks: number;
}

export interface AccessLogRow {
  id: number;
  user_id: number | null;
  email: string | null;
  role: string | null;
  event: string;
  ip_address: string | null;
  matched_network: string | null;
  reason: string | null;
  user_agent: string | null;
  created_at: string;
  user?: { id: number; name: string; email: string; role: string } | null;
  actor?: { id: number; name: string } | null;
}

export interface EmployeeSessionRow {
  id: number;
  name: string;
  is_current: boolean;
  created_at: string;
  last_used_at: string | null;
}
