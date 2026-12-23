"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  X,
  Loader2,
  KeyRound,
  Clock,
  ShieldAlert,
  UserCheck,
  LogOut,
  Eye,
  EyeOff,
  Sparkles,
  Save,
  UserX,
  Activity,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import type { ToastTrigger } from "@/lib/toast";
import type { Permission } from "@/types/permissions";
import { StaffAccessConfigurator } from "./StaffAccessConfigurator";
import type { StaffRoleTemplate } from "./types";
import type {
  AccessLogRow,
  EmployeeSessionRow,
  EmploymentStatus,
  EmploymentType,
  ManagedEmployeeRow,
  ManagerOption,
  StaffRolePresetOption,
} from "./employeeManagementTypes";

interface EmployeeLifecycleDrawerProps {
  userId: number;
  initialTab?: "profile" | "access" | "security" | "password";
  onClose: () => void;
  onUpdated: () => void;
  triggerToast: ToastTrigger;
  managers: ManagerOption[];
  templates?: StaffRolePresetOption[];
}

const WEEKDAYS = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
  { id: 7, label: "Sun" },
];

export function EmployeeLifecycleDrawer({
  userId,
  initialTab = "profile",
  onClose,
  onUpdated,
  triggerToast,
  managers,
  templates = [],
}: EmployeeLifecycleDrawerProps) {
  const [tab, setTab] = useState<"profile" | "access" | "security" | "password">(initialTab);
  const [employee, setEmployee] = useState<ManagedEmployeeRow | null>(null);
  const [sessions, setSessions] = useState<EmployeeSessionRow[]>([]);
  const [logs, setLogs] = useState<AccessLogRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Section-wise access control state
  const [accessPerms, setAccessPerms] = useState<Permission[]>([]);
  const [accessReadOnly, setAccessReadOnly] = useState(false);
  const [accessReadOnlySections, setAccessReadOnlySections] = useState<string[]>([]);
  const [accessPreset, setAccessPreset] = useState<string | null>(null);
  const [savingAccess, setSavingAccess] = useState(false);

  // Profile & Shift Form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [managerId, setManagerId] = useState("");
  const [employmentType, setEmploymentType] = useState<EmploymentType>("full_time");
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus>("active");
  const [workHoursRestricted, setWorkHoursRestricted] = useState(false);
  const [shiftStart, setShiftStart] = useState("09:00");
  const [shiftEnd, setShiftEnd] = useState("20:00");
  const [workDays, setWorkDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Set Password Form
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [mustChange, setMustChange] = useState(false);
  const [sendCredEmail, setSendCredEmail] = useState(false);
  const [revokeOnPw, setRevokeOnPw] = useState(true);
  const [adminPwForReset, setAdminPwForReset] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  // Offboard Form
  const [offboardAdminPw, setOffboardAdminPw] = useState("");
  const [offboardReason, setOffboardReason] = useState("");
  const [handoverMode, setHandoverMode] = useState<"distribute" | "leave">("distribute");
  const [offboarding, setOffboarding] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{
        employee: ManagedEmployeeRow;
        sessions: EmployeeSessionRow[];
        access_logs: AccessLogRow[];
      }>(`/superadmin/employees/${userId}`);

      const e = res.employee;
      setEmployee(e);
      setSessions(res.sessions);
      setLogs(res.access_logs);
      setName(e.name);
      setPhone(e.phone ?? "");
      setEmployeeCode(e.employee_code ?? "");
      setDepartment(e.department ?? "");
      setDesignation(e.designation ?? "");
      setManagerId(e.reporting_manager_id ? String(e.reporting_manager_id) : "");
      setEmploymentType((e.employment_type as EmploymentType) ?? "full_time");
      setEmploymentStatus((e.employment_status as EmploymentStatus) ?? "active");
      setWorkHoursRestricted(Boolean(e.work_hours_restricted));
      setShiftStart(e.work_hours_start ?? "09:00");
      setShiftEnd(e.work_hours_end ?? "20:00");
      setWorkDays(e.work_days && e.work_days.length > 0 ? e.work_days : [1, 2, 3, 4, 5, 6]);
      setTwoFactorEnabled(Boolean(e.two_factor_enabled));
      setAccessPerms((e.permissions ?? []) as Permission[]);
      setAccessReadOnly(Boolean(e.is_read_only_staff));
      setAccessReadOnlySections(e.read_only_sections ?? []);
      setAccessPreset(e.staff_access_preset ?? null);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load employee profile.", "error");
    } finally {
      setLoading(false);
    }
  }, [userId, triggerToast]);

  useEffect(() => {
    setTab(initialTab);
    void loadDetail();
  }, [initialTab, loadDetail]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.put(`/superadmin/employees/${userId}`, {
        name: name.trim(),
        phone: phone.trim() || null,
        employee_code: employeeCode.trim() || null,
        department: department.trim() || null,
        designation: designation.trim() || null,
        reporting_manager_id: managerId ? Number(managerId) : null,
        employment_type: employmentType,
        employment_status: employmentStatus,
        work_hours_restricted: workHoursRestricted,
        work_hours_start: shiftStart,
        work_hours_end: shiftEnd,
        work_days: workDays,
        ...(employee?.role === "admin_internal" ? { two_factor_enabled: twoFactorEnabled } : {}),
      });
      triggerToast("Saved employee profile & shift settings.");
      await loadDetail();
      onUpdated();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to save profile.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveAccess = async () => {
    if (!employee) return;
    setSavingAccess(true);
    try {
      await api.post(`/superadmin/users/${userId}/permissions`, {
        permissions: accessPerms,
        is_read_only_staff: accessReadOnly,
        read_only_sections: accessReadOnlySections,
        staff_access_preset: accessPreset,
      });
      triggerToast(`Updated section access for ${employee.name}.`);
      await loadDetail();
      onUpdated();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to save section access.", "error");
    } finally {
      setSavingAccess(false);
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.trim().length < 8) {
      triggerToast("Password must be at least 8 characters.", "error");
      return;
    }
    setSavingPw(true);
    try {
      const res = await api.post<{ message: string; revoked_sessions: number; credentials_email_sent: boolean }>(
        `/superadmin/employees/${userId}/set-password`,
        {
          password: newPassword.trim(),
          must_change_password: mustChange,
          send_email: sendCredEmail,
          revoke_sessions: revokeOnPw,
          ...(employee?.role === "superadmin" && !employee.is_self ? { admin_password: adminPwForReset } : {}),
        }
      );
      triggerToast(res.message);
      setNewPassword("");
      setAdminPwForReset("");
      await loadDetail();
      onUpdated();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to update password.", "error");
    } finally {
      setSavingPw(false);
    }
  };

  const killSession = async (tokenId: number) => {
    try {
      await api.delete(`/superadmin/employees/${userId}/sessions/${tokenId}`);
      triggerToast("Session terminated.");
      await loadDetail();
      onUpdated();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not revoke session.", "error");
    }
  };

  const handleOffboard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offboardAdminPw) {
      triggerToast("Enter your Superadmin password to confirm offboarding.", "error");
      return;
    }
    setOffboarding(true);
    try {
      await api.post(`/superadmin/employees/${userId}/offboard`, {
        admin_password: offboardAdminPw,
        reason: offboardReason.trim() || "Employee offboarded via Superadmin",
        marketing_handover_mode: handoverMode,
      });
      triggerToast(`${employee?.name ?? "Employee"} has been safely offboarded.`);
      onUpdated();
      onClose();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Offboarding failed.", "error");
    } finally {
      setOffboarding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 260 }}
        className="relative w-full max-w-2xl h-full bg-surface border-l border-border-strong shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between bg-elevated/40">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-primary truncate">
              {employee?.name ?? "Employee Profile"} {employee?.employee_code ? `(${employee.employee_code})` : ""}
            </h3>
            <p className="text-2xs text-text-muted truncate">{employee?.email}</p>
          </div>
          <button onClick={onClose} className="p-1.5 text-text-muted hover:text-primary">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Tabs */}
        <div className="px-6 pt-3 border-b border-border-subtle flex items-center gap-2 bg-elevated/20 overflow-x-auto">
          {(
            [
              { id: "profile", label: "HRIS Profile & Shifts", icon: UserCheck },
              ...(employee?.role !== "superadmin" ? [{ id: "access", label: "Section Access", icon: ShieldCheck }] : []),
              { id: "password", label: "Password & Offboard", icon: KeyRound },
              { id: "security", label: `Sessions (${sessions.length}) & Logs`, icon: Activity },
            ] as Array<{ id: "profile" | "access" | "password" | "security"; label: string; icon: typeof UserCheck }>
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "px-3 py-2 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5",
                  tab === t.id
                    ? "border-accent-primary text-primary"
                    : "border-transparent text-text-muted hover:text-primary"
                )}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading || !employee ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-text-muted">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading employee lifecycle...
            </div>
          ) : tab === "profile" ? (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Employee Code</label>
                  <input
                    type="text"
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Designation / Title</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Reporting Manager</label>
                  <select
                    value={managerId}
                    onChange={(e) => setManagerId(e.target.value)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  >
                    <option value="">None / Founder</option>
                    {managers
                      .filter((m) => m.id !== employee.id)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.employee_code ?? m.role})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Employment Type</label>
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  >
                    <option value="full_time">Full Time</option>
                    <option value="part_time">Part Time</option>
                    <option value="contractor">Contractor</option>
                    <option value="intern">Intern</option>
                  </select>
                </div>
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Employment Status</label>
                  <select
                    value={employmentStatus}
                    onChange={(e) => setEmploymentStatus(e.target.value as EmploymentStatus)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  >
                    <option value="active">Active</option>
                    <option value="on_leave">On Leave</option>
                    <option value="suspended" disabled={employee.is_self}>Suspended</option>
                    <option value="terminated" disabled={employee.is_self}>Terminated</option>
                  </select>
                </div>
              </div>

              {/* Working-Hours Shift Security */}
              <div className="p-4 rounded-panel bg-elevated/40 border border-border-subtle space-y-3">
                <label className="flex items-center gap-2 text-xs font-bold text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workHoursRestricted}
                    onChange={(e) => setWorkHoursRestricted(e.target.checked)}
                    className="rounded"
                  />
                  <Clock className="w-4 h-4 text-amber-400" /> Restrict Login &amp; API Access to Working Shift Hours (IST)
                </label>

                {workHoursRestricted && (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        type="time"
                        value={shiftStart}
                        onChange={(e) => setShiftStart(e.target.value)}
                        className="px-3 py-1.5 rounded-control bg-background border border-border-subtle text-primary"
                      />
                      <span className="text-text-muted">to</span>
                      <input
                        type="time"
                        value={shiftEnd}
                        onChange={(e) => setShiftEnd(e.target.value)}
                        className="px-3 py-1.5 rounded-control bg-background border border-border-subtle text-primary"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {WEEKDAYS.map((d) => {
                        const active = workDays.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              setWorkDays((prev) =>
                                prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                              )
                            }
                            className={cn(
                              "px-2.5 py-1 rounded-control border text-3xs font-bold",
                              active
                                ? "bg-accent-primary/15 border-accent-primary text-accent-primary"
                                : "bg-surface border-border-subtle text-text-muted"
                            )}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {employee.role === "admin_internal" && (
                <div className="p-4 rounded-panel bg-elevated/40 border border-border-subtle">
                  <label className="flex items-start gap-2.5 text-xs font-bold text-primary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={twoFactorEnabled}
                      onChange={(e) => setTwoFactorEnabled(e.target.checked)}
                      className="mt-0.5 rounded"
                    />
                    <span>
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-500" />
                        Require Email Two-Factor Authentication (2FA) at Login
                      </span>
                      <span className="mt-0.5 block font-normal text-2xs text-text-muted">
                        When enabled, this AptRun Staff employee must enter a 6-digit email verification code at every sign-in.
                      </span>
                    </span>
                  </label>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {savingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Profile &amp; Shift Policy
                </button>
              </div>
            </form>
          ) : tab === "access" && employee.role !== "superadmin" ? (
            <div className="space-y-4">
              <StaffAccessConfigurator
                role={employee.role === "admin_marketing" ? "admin_marketing" : "admin_internal"}
                permissions={accessPerms}
                onPermissionsChange={setAccessPerms}
                isReadOnly={accessReadOnly}
                onReadOnlyChange={setAccessReadOnly}
                readOnlySections={accessReadOnlySections}
                onReadOnlySectionsChange={setAccessReadOnlySections}
                selectedPreset={accessPreset}
                onPresetChange={setAccessPreset}
                templates={templates.map((t): StaffRoleTemplate => ({ ...t, role: "admin_internal" }))}
              />
              <div className="flex justify-end pt-2 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => void handleSaveAccess()}
                  disabled={savingAccess}
                  className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {savingAccess ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Section Access
                </button>
              </div>
            </div>
          ) : tab === "password" ? (
            <div className="space-y-6">
              <form onSubmit={handleSetPassword} className="p-5 rounded-panel bg-elevated/40 border border-border-subtle space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-primary flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-accent-primary" /> Set / Reset Employee Password
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const rnd = Math.random().toString(36).slice(-6) + "A9@kZ";
                      setNewPassword(rnd);
                      setShowNewPassword(true);
                    }}
                    className="text-2xs font-bold text-accent-primary hover:underline flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" /> Generate Strong
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    required
                    aria-label="New employee password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min 8 characters)"
                    className="w-full pl-3 pr-10 py-2 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {employee.role === "superadmin" && !employee.is_self && (
                  <div>
                    <label className="block text-2xs font-semibold text-amber-300 mb-1">
                      Confirm Your Superadmin Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={adminPwForReset}
                      onChange={(e) => setAdminPwForReset(e.target.value)}
                      placeholder="Your password"
                      className="w-full px-3 py-2 rounded-control bg-background border border-amber-500/40 text-xs text-primary"
                    />
                  </div>
                )}

                <div className="space-y-2 text-xs text-text-secondary">
                  {employee.role !== "superadmin" && (
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={mustChange} onChange={(e) => setMustChange(e.target.checked)} className="rounded" />
                      Require password change on next login
                    </label>
                  )}
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={sendCredEmail} onChange={(e) => setSendCredEmail(e.target.checked)} className="rounded" />
                    Email new credentials to {employee.email}
                  </label>
                  {!employee.is_self && (
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={revokeOnPw} onChange={(e) => setRevokeOnPw(e.target.checked)} className="rounded" />
                      Force sign out all active sessions immediately
                    </label>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={savingPw}
                  className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {savingPw && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Update Password Now
                </button>
              </form>

              {!employee.is_self && employee.employment_status !== "terminated" && (
                <form onSubmit={handleOffboard} className="p-5 rounded-panel bg-status-danger/5 border border-status-danger/30 space-y-3.5">
                  <h4 className="text-sm font-bold text-status-danger flex items-center gap-1.5">
                    <UserX className="w-4 h-4" /> Safe Enterprise Offboarding
                  </h4>
                  <p className="text-2xs text-text-secondary leading-relaxed">
                    Immediately revokes all browser/API tokens, blocks sign-in, disables Work From Home &amp; custom IPs, strips dashboard permissions,
                    {employee.role === "admin_marketing" ? " and transfers open leads & enquiries." : " and marks employment terminated."}
                  </p>

                  {employee.role === "admin_marketing" && (
                    <div>
                      <label className="block text-2xs font-semibold text-text-secondary mb-1">Lead &amp; Enquiry Handover</label>
                      <select
                        value={handoverMode}
                        onChange={(e) => setHandoverMode(e.target.value as "distribute" | "leave")}
                        className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary"
                      >
                        <option value="distribute">Distribute evenly among active Marketing staff</option>
                        <option value="leave">Leave open leads unassigned</option>
                      </select>
                    </div>
                  )}

                  <input
                    type="text"
                    value={offboardReason}
                    onChange={(e) => setOffboardReason(e.target.value)}
                    placeholder="Offboarding reason (e.g., Last working day)"
                    className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary"
                  />
                  <input
                    type="password"
                    required
                    value={offboardAdminPw}
                    onChange={(e) => setOffboardAdminPw(e.target.value)}
                    placeholder="Enter YOUR Superadmin password to confirm offboarding *"
                    className="w-full px-3 py-1.5 rounded-control bg-background border border-status-danger/40 text-xs text-primary"
                  />
                  <button
                    type="submit"
                    disabled={offboarding}
                    className="px-4 py-2 rounded-control bg-status-danger hover:bg-red-600 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {offboarding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Confirm &amp; Offboard Employee
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase text-text-muted">Active Login Tokens ({sessions.length})</h4>
                {sessions.length === 0 ? (
                  <p className="text-xs text-text-muted">No active sessions.</p>
                ) : (
                  <div className="divide-y divide-border-subtle rounded-panel border border-border-subtle overflow-hidden">
                    {sessions.map((s) => (
                      <div key={s.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-bold text-primary flex items-center gap-2">
                            Token #{s.id} ({s.name})
                            {s.is_current && (
                              <span className="px-1.5 py-0.5 rounded bg-accent-primary/15 text-accent-primary text-[10px]">Current</span>
                            )}
                          </div>
                          <div className="text-3xs text-text-muted">
                            Created {new Date(s.created_at).toLocaleString("en-IN")} &bull; Last used{" "}
                            {s.last_used_at ? new Date(s.last_used_at).toLocaleString("en-IN") : "Just issued"}
                          </div>
                        </div>
                        {!s.is_current && (
                          <button
                            onClick={() => void killSession(s.id)}
                            className="px-2.5 py-1 rounded-control border border-status-danger/40 text-status-danger text-3xs font-bold flex items-center gap-1"
                          >
                            <LogOut className="w-3 h-3" /> Kill
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase text-text-muted flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" /> Recent Network &amp; Policy Events
                </h4>
                {logs.length === 0 ? (
                  <p className="text-xs text-text-muted">No recent access logs for this employee.</p>
                ) : (
                  <div className="divide-y divide-border-subtle rounded-panel border border-border-subtle text-2xs">
                    {logs.map((l) => (
                      <div key={l.id} className="p-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="font-bold text-primary mr-2">{l.event}</span>
                          <span className="font-mono text-text-secondary">{l.ip_address ?? "—"}</span>
                          {l.matched_network && <span className="text-text-muted ml-2">({l.matched_network})</span>}
                        </div>
                        <span className="text-3xs text-text-muted shrink-0">
                          {new Date(l.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
