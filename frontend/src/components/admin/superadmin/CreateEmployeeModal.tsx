"use client";

import { useState } from "react";
import {
  UserPlus,
  X,
  Eye,
  EyeOff,
  Sparkles,
  Copy,
  CheckCircle2,
  Loader2,
  Wifi,
  Globe,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import type { ToastTrigger } from "@/lib/toast";
import { INTERNAL_PERMISSIONS, MARKETING_PERMISSIONS, PERMISSION_LABELS, type Permission } from "@/types/permissions";
import { StaffAccessConfigurator } from "./StaffAccessConfigurator";
import type { StaffRoleTemplate } from "./types";
import type {
  EmployeeRole,
  EmploymentType,
  ManagedEmployeeRow,
  ManagerOption,
  StaffRolePresetOption,
} from "./employeeManagementTypes";

interface CreateEmployeeModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  triggerToast: ToastTrigger;
  templates: StaffRolePresetOption[];
  managers: ManagerOption[];
  hasActiveOfficeNetwork: boolean;
  callerIp?: string | null;
}

function generateStrongPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const special = "@#$%!&*";
  const pool = upper + lower + digits + special;
  const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(special)];
  for (let i = 0; i < 10; i++) chars.push(pick(pool));
  return chars.sort(() => Math.random() - 0.5).join("");
}

export function CreateEmployeeModal({
  open,
  onClose,
  onCreated,
  triggerToast,
  templates,
  managers,
  hasActiveOfficeNetwork,
  callerIp = null,
}: CreateEmployeeModalProps) {
  const [role, setRole] = useState<EmployeeRole>("admin_internal");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [employmentType, setEmploymentType] = useState<EmploymentType>("full_time");
  const [reportingManagerId, setReportingManagerId] = useState<string>("");

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");

  const [presetSlug, setPresetSlug] = useState<string>("");
  const [staffPerms, setStaffPerms] = useState<Permission[]>([...INTERNAL_PERMISSIONS]);
  const [staffReadOnly, setStaffReadOnly] = useState(false);
  const [staffReadOnlySections, setStaffReadOnlySections] = useState<string[]>([]);
  const [marketingPerms, setMarketingPerms] = useState<string[]>(["leads", "lead_outreach"]);

  const [wfhMode, setWfhMode] = useState<"wfh_permanent" | "office_only" | "wfh_24h" | "wfh_7d">("office_only");
  const [customIpsText, setCustomIpsText] = useState("");
  const [workHoursRestricted, setWorkHoursRestricted] = useState(false);
  const [shiftStart, setShiftStart] = useState("09:00");
  const [shiftEnd, setShiftEnd] = useState("20:00");
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState<{
    employee: ManagedEmployeeRow;
    initial_password: string;
    credentials_email_sent: boolean;
  } | null>(null);

  if (!open) return null;

  const parsedCustomIps = customIpsText
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const canEnforceOfficeOnly = hasActiveOfficeNetwork || parsedCustomIps.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      triggerToast("Full name and email are required.", "error");
      return;
    }
    if (password.trim() && password.trim().length < 8) {
      triggerToast("Password must be at least 8 characters.", "error");
      return;
    }
    if (role === "superadmin" && !adminPassword) {
      triggerToast("Confirm your own Superadmin password to create a Superadmin.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const permissions =
        role === "admin_internal"
          ? staffPerms
          : role === "admin_marketing"
          ? marketingPerms
          : [];

      const res = await api.post<{
        employee: ManagedEmployeeRow;
        initial_password: string;
        credentials_email_sent: boolean;
      }>("/superadmin/employees", {
        name: name.trim(),
        email: email.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        role,
        ...(password.trim() ? { password: password.trim() } : {}),
        must_change_password: role === "superadmin" ? false : mustChangePassword,
        send_email: sendEmail,
        ...(role === "superadmin" ? { admin_password: adminPassword } : {}),
        ...(employeeCode.trim() ? { employee_code: employeeCode.trim() } : {}),
        ...(department.trim() ? { department: department.trim() } : {}),
        ...(designation.trim() ? { designation: designation.trim() } : {}),
        ...(reportingManagerId ? { reporting_manager_id: Number(reportingManagerId) } : {}),
        employment_type: employmentType,
        permissions,
        ...(role === "admin_internal"
          ? {
              ...(presetSlug ? { staff_access_preset: presetSlug } : {}),
              is_read_only_staff: staffReadOnly,
              read_only_sections: staffReadOnlySections,
              two_factor_enabled: twoFactorEnabled,
            }
          : {}),
        wfh_mode: wfhMode,
        ...(parsedCustomIps.length > 0 ? { custom_allowed_ips: parsedCustomIps } : {}),
        work_hours_restricted: workHoursRestricted,
        work_hours_start: shiftStart,
        work_hours_end: shiftEnd,
      });

      setCreatedResult(res);
      triggerToast(`Employee "${res.employee.name}" created cleanly.`);
      onCreated();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not create employee.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setCreatedResult(null);
    setName("");
    setEmail("");
    setPhone("");
    setEmployeeCode("");
    setDepartment("");
    setDesignation("");
    setPassword("");
    setAdminPassword("");
    setPresetSlug("");
    setStaffPerms([...INTERNAL_PERMISSIONS]);
    setStaffReadOnly(false);
    setStaffReadOnlySections([]);
    setTwoFactorEnabled(true);
    setCustomIpsText("");
    setWfhMode("office_only");
    onClose();
  };

  const copyCredentials = async () => {
    if (!createdResult) return;
    const text = `AptRun Portal Login\nName: ${createdResult.employee.name} (${createdResult.employee.employee_code ?? ""})\nEmail: ${createdResult.employee.email}\nPassword: ${createdResult.initial_password}`;
    await navigator.clipboard?.writeText(text);
    triggerToast("Login credentials copied to clipboard.");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={resetAndClose} />
      <div className="relative w-full max-w-3xl max-h-[92vh] rounded-panel bg-surface border border-border-strong shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between bg-elevated/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-control bg-accent-primary/15 text-accent-primary flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-primary">Add New Employee &amp; Set Password</h3>
              <p className="text-2xs text-text-muted">Provision AptRun Staff, Marketing, or Superadmin with HRIS, Office WiFi &amp; shift locks.</p>
            </div>
          </div>
          <button type="button" onClick={resetAndClose} className="text-text-muted hover:text-primary">
            <X className="w-4 h-4" />
          </button>
        </div>

        {createdResult ? (
          <div className="p-6 space-y-5 overflow-y-auto">
            <div className="p-4 rounded-panel bg-status-success/10 border border-status-success/30 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-status-success shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <div className="font-bold text-primary">
                  Employee Provisioned — {createdResult.employee.name} ({createdResult.employee.employee_code})
                </div>
                <p className="text-text-secondary">
                  {createdResult.credentials_email_sent
                    ? `Credentials were emailed to ${createdResult.employee.email}.`
                    : "Save or copy the login credentials below to share securely with your employee."}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-panel bg-elevated/50 border border-border-subtle space-y-2 text-xs font-mono">
              <div className="flex justify-between gap-2">
                <span className="text-text-muted">Email:</span>
                <span className="font-bold text-primary">{createdResult.employee.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-muted">Password:</span>
                <span className="font-bold text-accent-primary">{createdResult.initial_password}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-muted">Work Mode:</span>
                <span className="font-bold text-primary">
                  {createdResult.employee.effective_work_mode === "office_only" ? "Office WiFi Only" : "Work From Home Allowed"}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void copyCredentials()}
                className="px-4 py-2 rounded-control border border-border-subtle bg-elevated text-xs font-bold text-primary flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Credentials
              </button>
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2 rounded-control bg-accent-primary text-white text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Role Selection */}
            <div className="space-y-2">
              <label className="block text-2xs font-bold uppercase text-text-muted">1. Employee Portal Role *</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: "admin_internal", label: "AptRun Staff", desc: "Operations, Colleges, Content & Insights" },
                    { id: "admin_marketing", label: "AptRun Marketing", desc: "Leads, Enquiries & Email Campaigns" },
                    { id: "superadmin", label: "Superadmin", desc: "Full Governance & Security Control" },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id)}
                    className={cn(
                      "p-3 rounded-control border text-left transition-all",
                      role === r.id
                        ? "bg-accent-primary/15 border-accent-primary text-primary"
                        : "bg-elevated/40 border-border-subtle text-text-secondary hover:border-border-strong"
                    )}
                  >
                    <div className="text-xs font-bold">{r.label}</div>
                    <div className="text-3xs text-text-muted mt-0.5">{r.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Identity & Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Verma"
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Work Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@aptrun.com"
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
            </div>

            {/* Password Section */}
            <div className="p-4 rounded-panel bg-elevated/40 border border-border-subtle space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-2xs font-bold uppercase text-text-muted">2. Set Employee Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setPassword(generateStrongPassword());
                    setShowPassword(true);
                  }}
                  className="text-2xs font-bold text-accent-primary hover:underline flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" /> Generate Strong Password
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  aria-label="Employee initial password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (min 8 chars) or leave blank to auto-generate"
                  className="w-full pl-3 pr-10 py-2 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex items-center gap-4 flex-wrap text-xs">
                {role !== "superadmin" && (
                  <label className="flex items-center gap-2 cursor-pointer text-text-secondary">
                    <input
                      type="checkbox"
                      checked={mustChangePassword}
                      onChange={(e) => setMustChangePassword(e.target.checked)}
                      className="rounded"
                    />
                    Require password change on first login
                  </label>
                )}
                <label className="flex items-center gap-2 cursor-pointer text-text-secondary">
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    className="rounded"
                  />
                  Email credentials automatically
                </label>
              </div>

              {role === "superadmin" && (
                <div className="pt-1">
                  <label className="block text-2xs font-semibold text-amber-300 mb-1">
                    Confirm Your Superadmin Password (required to add a Superadmin) *
                  </label>
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Your current password"
                    className="w-full px-3 py-2 rounded-control bg-background border border-amber-500/40 text-xs text-primary outline-none focus:border-amber-400"
                  />
                </div>
              )}
            </div>

            {/* HRIS / Organization Metadata */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Employee ID</label>
                <input
                  type="text"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  placeholder="Auto (APT-00xx)"
                  className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Department</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Operations"
                  className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Job Title / Designation</label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Data Analyst"
                  className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Employment Type</label>
                <select
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                  className="w-full px-2.5 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                >
                  <option value="full_time">Full Time</option>
                  <option value="part_time">Part Time</option>
                  <option value="contractor">Contractor</option>
                  <option value="intern">Intern</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Reporting Manager</label>
                <select
                  value={reportingManagerId}
                  onChange={(e) => setReportingManagerId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                >
                  <option value="">None / Direct to Founder</option>
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.employee_code ?? m.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Role Presets / Section-Wise Permissions */}
            {role === "admin_internal" && (
              <div className="p-4 rounded-panel bg-elevated/30 border border-border-subtle space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-2xs font-bold uppercase text-text-muted flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-accent-primary" /> Section Visibility &amp; Read-Only / Edit Access
                  </label>
                </div>
                <StaffAccessConfigurator
                  role="admin_internal"
                  permissions={staffPerms}
                  onPermissionsChange={setStaffPerms}
                  isReadOnly={staffReadOnly}
                  onReadOnlyChange={setStaffReadOnly}
                  readOnlySections={staffReadOnlySections}
                  onReadOnlySectionsChange={setStaffReadOnlySections}
                  selectedPreset={presetSlug || null}
                  onPresetChange={(slug) => setPresetSlug(slug ?? "")}
                  templates={templates.map((t): StaffRoleTemplate => ({ ...t, role: "admin_internal" }))}
                />
              </div>
            )}

            {role === "admin_marketing" && (
              <div className="p-4 rounded-panel bg-elevated/30 border border-border-subtle space-y-2">
                <label className="block text-2xs font-bold uppercase text-text-muted">Marketing Permissions</label>
                <div className="flex flex-wrap gap-3 text-xs">
                  {MARKETING_PERMISSIONS.map((perm) => (
                    <label key={perm} className="flex items-center gap-2 cursor-pointer text-primary">
                      <input
                        type="checkbox"
                        checked={marketingPerms.includes(perm)}
                        onChange={() =>
                          setMarketingPerms((prev) =>
                            prev.includes(perm) ? prev.filter((x) => x !== perm) : [...prev, perm]
                          )
                        }
                        className="rounded"
                      />
                      {PERMISSION_LABELS[perm]}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Network & Shift Policy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-panel bg-elevated/30 border border-border-subtle">
              <div className="space-y-2">
                <label className="block text-2xs font-bold uppercase text-text-muted flex items-center gap-1">
                  {wfhMode === "office_only" ? <Wifi className="w-3.5 h-3.5 text-status-success" /> : <Globe className="w-3.5 h-3.5 text-sky-400" />}
                  Initial Network Rule
                </label>
                <select
                  value={wfhMode}
                  onChange={(e) => setWfhMode(e.target.value as typeof wfhMode)}
                  className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                >
                  <option value="office_only">Office WiFi Only (Default for Staff &amp; Marketing)</option>
                  <option value="wfh_permanent">Work From Home Allowed (Any IP)</option>
                  <option value="wfh_24h">24-Hour WFH Pass</option>
                  <option value="wfh_7d">7-Day WFH Pass</option>
                </select>

                {wfhMode === "office_only" && !canEnforceOfficeOnly && (
                  <p className="text-3xs text-amber-500 font-medium">
                    No active Office WiFi IP configured yet — click &ldquo;Use My IP&rdquo; below or add one in the Office WiFi IPs tab so this employee can sign in from the office.
                  </p>
                )}

                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-3xs font-semibold text-text-secondary">
                      Allowed Office IP(s) / CIDR for this employee (optional)
                    </label>
                    {callerIp && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomIpsText((prev) => {
                            const existing = prev
                              .split(/[\n,]+/)
                              .map((s) => s.trim())
                              .filter(Boolean);
                            if (existing.includes(callerIp)) return prev;
                            return [...existing, callerIp].join(", ");
                          });
                          setWfhMode("office_only");
                        }}
                        className="text-3xs font-bold text-accent-primary hover:underline"
                      >
                        Use My IP ({callerIp})
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    aria-label="Allowed Office IP or CIDR"
                    value={customIpsText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomIpsText(val);
                      if (val.trim() !== "" && wfhMode === "wfh_permanent") {
                        setWfhMode("office_only");
                      }
                    }}
                    placeholder="e.g., 49.36.120.14 or 49.36.120.0/24"
                    className="w-full px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                  />
                  <p className="text-3xs text-text-muted">
                    When set to <strong>Office IP / WiFi Only</strong>, sign-in is blocked from any other IP.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <label className="flex items-center gap-2 text-2xs font-bold uppercase text-text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workHoursRestricted}
                    onChange={(e) => setWorkHoursRestricted(e.target.checked)}
                    className="rounded"
                  />
                  <Clock className="w-3.5 h-3.5 text-amber-400" /> Enforce Shift Hours (IST)
                </label>
                {workHoursRestricted && (
                  <div className="flex items-center gap-2 text-xs">
                    <input
                      type="time"
                      value={shiftStart}
                      onChange={(e) => setShiftStart(e.target.value)}
                      className="px-2 py-1 rounded bg-background border border-border-subtle text-primary"
                    />
                    <span className="text-text-muted">to</span>
                    <input
                      type="time"
                      value={shiftEnd}
                      onChange={(e) => setShiftEnd(e.target.value)}
                      className="px-2 py-1 rounded bg-background border border-border-subtle text-primary"
                    />
                  </div>
                )}

                {role === "admin_internal" && (
                  <label className="flex items-start gap-2 pt-2 border-t border-border-subtle text-xs text-primary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={twoFactorEnabled}
                      onChange={(e) => setTwoFactorEnabled(e.target.checked)}
                      className="mt-0.5 rounded"
                    />
                    <span>
                      <span className="block font-bold">Require Email 2FA at Login</span>
                      <span className="block text-3xs text-text-muted">
                        Sends a 6-digit verification code to the staff member&apos;s email on every sign-in. Employees can also toggle 2FA in their Profile Security settings.
                      </span>
                    </span>
                  </label>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2 rounded-control border border-border-subtle text-xs font-semibold text-text-secondary hover:text-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Create Employee Account
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
