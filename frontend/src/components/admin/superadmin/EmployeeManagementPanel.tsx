"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Wifi,
  Globe,
  ShieldAlert,
  ShieldCheck,
  Users2,
  Search,
  Plus,
  Trash2,
  LogOut,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  SlidersHorizontal,
  Building2,
  Power,
  FlaskConical,
  Pencil,
  RefreshCw,
  UserPlus,
  KeyRound,
  Download,
  UserCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { avatarColorClass, initials } from "@/lib/avatarColor";
import { api, ApiError } from "@/lib/api";
import type { ToastTrigger } from "@/lib/toast";
import { confirmDialog } from "@/lib/dialogs";
import { CreateEmployeeModal } from "./CreateEmployeeModal";
import { EmployeeLifecycleDrawer } from "./EmployeeLifecycleDrawer";
import type {
  AccessLogRow,
  EmployeeManagementSummary,
  EmployeeRole,
  ManagedEmployeeRow,
  ManagerOption,
  OfficeNetworkRow,
  StaffRolePresetOption,
  UpdateModePayload,
  WorkModeKey,
} from "./employeeManagementTypes";

export type {
  EmployeeManagementSummary,
  EmployeeRole,
  ManagedEmployeeRow,
  OfficeNetworkRow,
  UpdateModePayload,
  WorkModeKey,
};

interface EmployeesResponse {
  employees: ManagedEmployeeRow[];
  summary: EmployeeManagementSummary;
  departments?: string[];
  staff_role_templates?: StaffRolePresetOption[];
  manager_options?: ManagerOption[];
  office_networks: OfficeNetworkRow[];
  caller_ip: string | null;
  caller_inside_office: boolean;
}

const ROLE_BADGE: Record<EmployeeRole, { label: string; cls: string }> = {
  superadmin: {
    label: "Superadmin",
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  admin_internal: {
    label: "AptRun Staff",
    cls: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  },
  admin_marketing: {
    label: "AptRun Marketing",
    cls: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
};

const EVENT_LABELS: Record<string, { label: string; cls: string }> = {
  login_denied_ip: {
    label: "Login Denied (IP)",
    cls: "bg-status-danger/15 text-status-danger border-status-danger/30",
  },
  session_revoked_ip: {
    label: "Session Ended (Outside Office)",
    cls: "bg-status-danger/15 text-status-danger border-status-danger/30",
  },
  login_allowed_office: {
    label: "Login (Office WiFi)",
    cls: "bg-status-success/15 text-status-success border-status-success/30",
  },
  login_allowed_wfh: {
    label: "Login (Work From Home)",
    cls: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  },
  login_allowed_custom_ip: {
    label: "Login (Personal IP)",
    cls: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  },
  policy_changed: {
    label: "Policy Changed",
    cls: "bg-elevated text-primary border-border-subtle",
  },
  sessions_revoked: {
    label: "Sessions Revoked",
    cls: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  },
};

function fmtDate(iso: string | null) {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isOnlineRecently(iso: string | null): boolean {
  if (!iso) return false;
  return Date.now() - new Date(iso).getTime() <= 5 * 60 * 1000;
}

export function EmployeeManagementPanel({ triggerToast }: { triggerToast: ToastTrigger }) {
  const [subTab, setSubTab] = useState<"directory" | "networks" | "logs">("directory");
  const [data, setData] = useState<EmployeesResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Directory filters
  const [roleFilter, setRoleFilter] = useState<"all" | EmployeeRole>("all");
  const [modeFilter, setModeFilter] = useState<"all" | "office_only" | "work_from_home" | "temp_wfh" | "shift_locked" | "blocked">("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [busyUserId, setBusyUserId] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Create employee & lifecycle drawer state
  const [createOpen, setCreateOpen] = useState(false);
  const [drawerState, setDrawerState] = useState<{ userId: number; tab: "profile" | "access" | "security" | "password" } | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Per-employee detailed policy modal
  const [editingEmp, setEditingEmp] = useState<ManagedEmployeeRow | null>(null);
  const [modalMode, setModalMode] = useState<UpdateModePayload>("office_only");
  const [modalExpiresAt, setModalExpiresAt] = useState("");
  const [modalCustomIpsText, setModalCustomIpsText] = useState("");
  const [modalRevokeSessions, setModalRevokeSessions] = useState(true);
  const [savingModal, setSavingModal] = useState(false);

  // Office WiFi form + IP tester
  const [netName, setNetName] = useState("");
  const [netCidr, setNetCidr] = useState("");
  const [netLocation, setNetLocation] = useState("");
  const [netNotes, setNetNotes] = useState("");
  const [addingNet, setAddingNet] = useState(false);

  // Edit / change an existing Office WiFi IP
  const [editingNet, setEditingNet] = useState<OfficeNetworkRow | null>(null);
  const [editNetName, setEditNetName] = useState("");
  const [editNetCidr, setEditNetCidr] = useState("");
  const [editNetLocation, setEditNetLocation] = useState("");
  const [editNetNotes, setEditNetNotes] = useState("");
  const [editNetActive, setEditNetActive] = useState(true);
  const [savingNetEdit, setSavingNetEdit] = useState(false);

  const [testIpInput, setTestIpInput] = useState("");
  const [testIpResult, setTestIpResult] = useState<{
    ip: string;
    classification: string;
    matches_office: boolean;
    matched_network: { name: string; ip_or_cidr: string } | null;
  } | null>(null);

  // Security Audit Logs
  const [logs, setLogs] = useState<AccessLogRow[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logEventFilter, setLogEventFilter] = useState("all");
  const [logSearch, setLogSearch] = useState("");

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (roleFilter !== "all") qs.set("role", roleFilter);
      if (modeFilter !== "all") qs.set("work_mode", modeFilter);
      if (departmentFilter !== "all") qs.set("department", departmentFilter);
      if (search.trim()) qs.set("search", search.trim());

      const res = await api.get<EmployeesResponse>(`/superadmin/employees?${qs.toString()}`);
      setData(res);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load employee access control.", "error");
    } finally {
      setLoading(false);
    }
  }, [roleFilter, modeFilter, departmentFilter, search, triggerToast]);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const blob = await api.getFile("/superadmin/employees/export");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `aptrun-employees-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      triggerToast("Employee directory CSV downloaded.");
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Export failed.", "error");
    } finally {
      setExportingCsv(false);
    }
  };

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const qs = new URLSearchParams();
      if (logEventFilter !== "all") qs.set("event", logEventFilter);
      if (logSearch.trim()) qs.set("search", logSearch.trim());
      const res = await api.get<{ logs: { data: AccessLogRow[] } }>(`/superadmin/employee-access-logs?${qs.toString()}`);
      setLogs(res.logs.data);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load IP security logs.", "error");
    } finally {
      setLogsLoading(false);
    }
  }, [logEventFilter, logSearch, triggerToast]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    if (subTab === "logs") {
      void loadLogs();
    }
  }, [subTab, loadLogs]);

  const quickToggleWorkMode = async (emp: ManagedEmployeeRow, targetMode: "office_only" | "wfh_permanent") => {
    setBusyUserId(emp.id);
    try {
      const res = await api.post<{ employee: ManagedEmployeeRow; revoked_sessions: number }>(
        `/superadmin/employees/${emp.id}/work-mode`,
        {
          mode: targetMode,
          revoke_sessions: targetMode === "office_only",
        }
      );
      triggerToast(
        targetMode === "office_only"
          ? `${emp.name} restricted to Office WiFi Only${res.revoked_sessions > 0 ? ` (${res.revoked_sessions} session revoked)` : ""}.`
          : `Work From Home allowed for ${emp.name} (any IP).`
      );
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not update employee work mode.", "error");
    } finally {
      setBusyUserId(null);
    }
  };

  const openPolicyModal = (emp: ManagedEmployeeRow) => {
    setEditingEmp(emp);
    if (emp.effective_work_mode === "office_only") {
      setModalMode("office_only");
    } else if (emp.wfh_expires_at) {
      setModalMode("wfh_until");
    } else {
      setModalMode("wfh_permanent");
    }
    setModalExpiresAt(emp.wfh_expires_at ? emp.wfh_expires_at.slice(0, 16) : "");
    setModalCustomIpsText(emp.custom_allowed_ips.join("\n"));
    setModalRevokeSessions(true);
  };

  const savePolicyModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    setSavingModal(true);
    try {
      const customIps = modalCustomIpsText
        .split(/[\r\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      await api.post(`/superadmin/employees/${editingEmp.id}/work-mode`, {
        mode: modalMode,
        ...(modalMode === "wfh_until" && modalExpiresAt ? { wfh_expires_at: new Date(modalExpiresAt).toISOString() } : {}),
        custom_allowed_ips: customIps,
        revoke_sessions: modalRevokeSessions,
      });

      triggerToast(`Updated network policy for ${editingEmp.name}.`);
      setEditingEmp(null);
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not save employee policy.", "error");
    } finally {
      setSavingModal(false);
    }
  };

  const handleBulkMode = async (mode: "office_only" | "wfh_permanent") => {
    if (selectedIds.size === 0) return;
    setBulkBusy(true);
    try {
      const res = await api.post<{ updated_count: number; skipped_self: boolean }>("/superadmin/employees/bulk-work-mode", {
        user_ids: Array.from(selectedIds),
        mode,
        revoke_sessions: mode === "office_only",
      });
      triggerToast(
        `Updated ${res.updated_count} employee(s) to ${mode === "office_only" ? "Office WiFi Only" : "Work From Home"}${
          res.skipped_self ? " (your own account skipped because current IP is outside Office WiFi)" : ""
        }.`
      );
      setSelectedIds(new Set());
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Bulk update failed.", "error");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleRevokeSessions = async (emp: ManagedEmployeeRow) => {
    const ok = await confirmDialog({
      title: `Force sign out ${emp.name}?`,
      message: "All active browser & API tokens for this employee will be terminated immediately.",
      confirmLabel: "Revoke All Sessions",
      tone: "danger",
    });
    if (!ok) return;

    setBusyUserId(emp.id);
    try {
      const res = await api.post<{ revoked_count: number }>(`/superadmin/employees/${emp.id}/revoke-sessions`);
      triggerToast(`Revoked ${res.revoked_count} active session(s) for ${emp.name}.`);
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to revoke sessions.", "error");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleQuickAddCurrentIp = async (ipToAdd?: string, customLabel?: string) => {
    const ip = ipToAdd ?? data?.caller_ip;
    if (!ip) {
      triggerToast("Could not detect public IP address.", "error");
      return;
    }
    try {
      await api.post("/superadmin/office-networks", {
        name: customLabel || `Head Office WiFi (${new Date().toLocaleDateString("en-IN")})`,
        ip_or_cidr: ip,
        location: "Main Office",
        is_active: true,
      });
      triggerToast(`Added ${ip} to active Office WiFi networks.`);
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not add Office WiFi IP.", "error");
    }
  };

  const handleAddNetwork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!netName.trim() || !netCidr.trim()) return;
    setAddingNet(true);
    try {
      await api.post("/superadmin/office-networks", {
        name: netName.trim(),
        ip_or_cidr: netCidr.trim(),
        location: netLocation.trim() || null,
        notes: netNotes.trim() || null,
        is_active: true,
      });
      triggerToast(`Office network "${netName.trim()}" saved.`);
      setNetName("");
      setNetCidr("");
      setNetLocation("");
      setNetNotes("");
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not save office network.", "error");
    } finally {
      setAddingNet(false);
    }
  };

  const handleToggleNetwork = async (net: OfficeNetworkRow) => {
    try {
      await api.put(`/superadmin/office-networks/${net.id}`, { is_active: !net.is_active });
      triggerToast(`${net.name} ${net.is_active ? "disabled" : "activated"}.`);
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Cannot update office network.", "error");
    }
  };

  const openEditNetworkModal = (net: OfficeNetworkRow) => {
    setEditingNet(net);
    setEditNetName(net.name);
    setEditNetCidr(net.ip_or_cidr);
    setEditNetLocation(net.location ?? "");
    setEditNetNotes(net.notes ?? "");
    setEditNetActive(net.is_active);
  };

  const handleSaveNetworkEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNet || !editNetName.trim() || !editNetCidr.trim()) return;
    setSavingNetEdit(true);
    try {
      await api.put(`/superadmin/office-networks/${editingNet.id}`, {
        name: editNetName.trim(),
        ip_or_cidr: editNetCidr.trim(),
        location: editNetLocation.trim() || null,
        notes: editNetNotes.trim() || null,
        is_active: editNetActive,
      });
      triggerToast(`Updated "${editNetName.trim()}" to ${editNetCidr.trim()}.`);
      setEditingNet(null);
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not update office WiFi IP.", "error");
    } finally {
      setSavingNetEdit(false);
    }
  };

  const handleReplaceWithCurrentIp = async (net: OfficeNetworkRow) => {
    const ip = data?.caller_ip;
    if (!ip) {
      triggerToast("Could not detect your current public IP.", "error");
      return;
    }
    try {
      await api.put(`/superadmin/office-networks/${net.id}`, {
        ip_or_cidr: ip,
        is_active: true,
      });
      triggerToast(`Changed "${net.name}" IP to ${ip}.`);
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not update office WiFi IP.", "error");
    }
  };

  const handleDeleteNetwork = async (net: OfficeNetworkRow) => {
    const ok = await confirmDialog({
      title: `Remove "${net.name}"?`,
      message: `IP/CIDR ${net.ip_or_cidr} will no longer qualify as an authorized Office WiFi network.`,
      confirmLabel: "Remove Network",
      tone: "danger",
    });
    if (!ok) return;

    try {
      await api.delete(`/superadmin/office-networks/${net.id}`);
      triggerToast(`Removed ${net.name}.`);
      await loadDirectory();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Cannot remove office network.", "error");
    }
  };

  const handleTestIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testIpInput.trim()) return;
    try {
      const res = await api.post<typeof testIpResult>("/superadmin/office-networks/test-ip", {
        ip: testIpInput.trim(),
      });
      setTestIpResult(res);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Enter a valid IPv4/IPv6 address.", "error");
    }
  };

  const employees = useMemo(() => data?.employees ?? [], [data]);
  const summary = data?.summary;
  const officeNetworks = data?.office_networks ?? [];

  const toggleSelectAll = () => {
    if (selectedIds.size === employees.length && employees.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(employees.map((e) => e.id)));
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Governance Header */}
      <div className="relative overflow-hidden rounded-2xl border border-border-subtle bg-gradient-to-br from-surface via-surface to-elevated/70 p-6 shadow-subtle">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent-primary/10 blur-3xl" />

        {/* Top Row: Identity + Primary Actions (never squeezes title/subtitle) */}
        <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-accent-primary to-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="text-lg font-extrabold tracking-tight text-primary">
                Employee Management &amp; Access Security
              </h2>
              <p className="text-xs text-text-secondary max-w-2xl leading-relaxed">
                Provision team accounts, set direct passwords, enforce <strong>Office WiFi Only</strong> vs{" "}
                <strong>Work From Home</strong> IPs, lock shift hours, and monitor live sessions across{" "}
                <span className="font-semibold text-primary">Superadmins</span>,{" "}
                <span className="font-semibold text-primary">AptRun Staff</span>, and{" "}
                <span className="font-semibold text-primary">AptRun Marketing</span>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => void handleExportCsv()}
              disabled={exportingCsv}
              className="px-3 py-2 rounded-xl border border-border-subtle bg-elevated/80 hover:border-border-strong text-xs font-bold text-text-secondary hover:text-primary flex items-center gap-1.5 disabled:opacity-50 transition-colors whitespace-nowrap"
              title="Download HR & Security CSV"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={() => setCreateOpen(true)}
              className="px-4 py-2 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add Employee
            </button>
          </div>
        </div>

        {/* Bottom Strip: Live Office WiFi Status + Quick IP Controls */}
        <div className="relative mt-5 pt-4 border-t border-border-subtle flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            {data ? (
              <span
                className={cn(
                  "px-3 py-1 rounded-full text-2xs font-bold border inline-flex items-center gap-2 whitespace-nowrap",
                  data.caller_inside_office
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                    : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/35"
                )}
              >
                <span
                  className={cn(
                    "w-2 h-2 rounded-full shrink-0",
                    data.caller_inside_office ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                  )}
                />
                <span>{data.caller_inside_office ? "You are on Office WiFi" : "You are outside Office WiFi"}</span>
                {data.caller_ip && (
                  <code className="px-1.5 py-0.5 rounded bg-surface/80 border border-border-subtle font-mono text-3xs text-primary">
                    {data.caller_ip}
                  </code>
                )}
              </span>
            ) : (
              <span className="text-2xs text-text-muted">Checking current network IP...</span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {data?.caller_ip && !data.caller_inside_office && (
              <button
                onClick={() => void handleQuickAddCurrentIp()}
                className="px-3 py-1.5 rounded-lg border border-emerald-600/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-2xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> Add Current IP ({data.caller_ip}) as Office WiFi
              </button>
            )}
            {officeNetworks.length > 0 && (
              <button
                onClick={() => {
                  if (officeNetworks.length === 1) {
                    openEditNetworkModal(officeNetworks[0]);
                  } else {
                    setSubTab("networks");
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-accent-primary/35 bg-accent-primary/10 hover:bg-accent-primary/20 text-accent-primary text-2xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" /> Change Office WiFi IP
              </button>
            )}
            <button
              onClick={() => setSubTab("networks")}
              className="px-3 py-1.5 rounded-lg border border-border-subtle bg-elevated/80 hover:border-border-strong text-2xs font-bold text-primary flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Wifi className="w-3.5 h-3.5 text-accent-primary" /> Office Networks ({summary?.active_office_networks ?? 0})
            </button>
          </div>
        </div>
      </div>

      {/* Warning if active office networks === 0 */}
      {summary && summary.active_office_networks === 0 && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong>No active Office WiFi IP configured yet.</strong> Add your office public IP or router CIDR first before restricting employees to{" "}
              <em>Office WiFi Only</em>.
            </div>
          </div>
          {data?.caller_ip && (
            <button
              onClick={() => void handleQuickAddCurrentIp()}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0 transition-colors"
            >
              Use My Current IP ({data.caller_ip})
            </button>
          )}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-xl bg-surface border border-border-subtle hover:border-accent-primary/35 transition-all shadow-subtle">
          <div className="flex items-center justify-between">
            <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">All Employees</span>
            <div className="w-7 h-7 rounded-lg bg-accent-primary/15 text-accent-primary flex items-center justify-center">
              <Users2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-primary mt-2">{summary?.total_employees ?? "—"}</div>
          <div className="text-3xs text-text-muted mt-0.5 truncate">
            {summary ? `${summary.superadmins_count} SA · ${summary.staff_count} Staff · ${summary.marketing_count} Mkt` : ""}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-subtle hover:border-status-success/35 transition-all shadow-subtle">
          <div className="flex items-center justify-between">
            <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">Office WiFi Only</span>
            <div className="w-7 h-7 rounded-lg bg-status-success/15 text-status-success flex items-center justify-center">
              <Building2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-status-success mt-2">{summary?.office_only_count ?? "—"}</div>
          <div className="text-3xs text-text-muted mt-0.5">Strict HQ IP locked</div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-subtle hover:border-sky-500/35 transition-all shadow-subtle">
          <div className="flex items-center justify-between">
            <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">WFH Allowed</span>
            <div className="w-7 h-7 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center">
              <Globe className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-sky-400 mt-2">{summary?.wfh_count ?? "—"}</div>
          <div className="text-3xs text-text-muted mt-0.5">Any IP permitted</div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-subtle hover:border-amber-500/35 transition-all shadow-subtle">
          <div className="flex items-center justify-between">
            <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">Temp WFH</span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-amber-400 mt-2">{summary?.temp_wfh_count ?? "—"}</div>
          <div className="text-3xs text-text-muted mt-0.5">Auto-expiring passes</div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-subtle hover:border-status-danger/35 transition-all shadow-subtle">
          <div className="flex items-center justify-between">
            <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">Blocked (24h)</span>
            <div className="w-7 h-7 rounded-lg bg-status-danger/15 text-status-danger flex items-center justify-center">
              <ShieldAlert className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-status-danger mt-2">{summary?.denied_24h_count ?? "—"}</div>
          <div className="text-3xs text-text-muted mt-0.5">Non-office denials</div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-subtle hover:border-indigo-500/35 transition-all shadow-subtle">
          <div className="flex items-center justify-between">
            <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">Online Now</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-primary mt-2">{summary?.online_now_count ?? "—"}</div>
          <div className="text-3xs text-text-muted mt-0.5">Active last 5 mins</div>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-elevated/80 border border-border-subtle w-fit overflow-x-auto">
        <button
          onClick={() => setSubTab("directory")}
          className={cn(
            "px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all",
            subTab === "directory" ? "bg-accent-primary text-white shadow-sm" : "text-text-secondary hover:text-primary hover:bg-surface/50"
          )}
        >
          <Users2 className="w-3.5 h-3.5" /> Employees &amp; WFH Controls
        </button>
        <button
          onClick={() => setSubTab("networks")}
          className={cn(
            "px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all",
            subTab === "networks" ? "bg-accent-primary text-white shadow-sm" : "text-text-secondary hover:text-primary hover:bg-surface/50"
          )}
        >
          <Wifi className="w-3.5 h-3.5" /> Office WiFi IPs ({summary?.active_office_networks ?? 0})
        </button>
        <button
          onClick={() => setSubTab("logs")}
          className={cn(
            "px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all",
            subTab === "logs" ? "bg-accent-primary text-white shadow-sm" : "text-text-secondary hover:text-primary hover:bg-surface/50"
          )}
        >
          <ShieldAlert className="w-3.5 h-3.5" /> Security &amp; IP Audit Log
        </button>
      </div>

      {/* DIRECTORY TAB */}
      {subTab === "directory" && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-1 rounded-control bg-elevated border border-border-subtle">
                {(
                  [
                    { id: "all", label: "All Employees" },
                    { id: "superadmin", label: "Superadmins" },
                    { id: "admin_internal", label: "AptRun Staff" },
                    { id: "admin_marketing", label: "AptRun Marketing" },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setRoleFilter(r.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-control text-2xs font-bold transition-colors",
                      roleFilter === r.id ? "bg-accent-primary text-white" : "text-text-secondary hover:text-primary"
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by work mode"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value as typeof modeFilter)}
                className="px-3 py-1.5 rounded-control bg-surface border border-border-subtle text-2xs font-bold text-primary outline-none focus:border-accent-primary"
              >
                <option value="all">All Access Modes</option>
                <option value="office_only">Office WiFi Only</option>
                <option value="work_from_home">Work From Home Allowed</option>
                <option value="temp_wfh">Temporary WFH Pass</option>
                <option value="shift_locked">Shift Hours Locked</option>
                <option value="blocked">Blocked Accounts</option>
              </select>

              {(data?.departments?.length ?? 0) > 0 && (
                <select
                  aria-label="Filter by department"
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-control bg-surface border border-border-subtle text-2xs font-bold text-primary outline-none focus:border-accent-primary"
                >
                  <option value="all">All Departments</option>
                  {data?.departments?.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email or last IP..."
                className="pl-8 pr-3 py-1.5 w-full rounded-control bg-surface border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>
          </div>

          {selectedIds.size > 0 && (
            <div className="p-3 rounded-panel bg-accent-primary/10 border border-accent-primary/25 flex items-center justify-between gap-3 flex-wrap">
              <span className="text-xs font-bold text-primary">{selectedIds.size} employee(s) selected</span>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  disabled={bulkBusy}
                  onClick={() => void handleBulkMode("office_only")}
                  className="px-3 py-1.5 rounded-control bg-status-success/90 hover:bg-status-success text-slate-950 text-2xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Wifi className="w-3.5 h-3.5" /> Restrict to Office WiFi Only
                </button>
                <button
                  disabled={bulkBusy}
                  onClick={() => void handleBulkMode("wfh_permanent")}
                  className="px-3 py-1.5 rounded-control bg-sky-500 hover:bg-sky-400 text-slate-950 text-2xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Globe className="w-3.5 h-3.5" /> Allow Work From Home
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-surface border border-border-subtle shadow-subtle overflow-hidden">
            {loading && !data ? (
              <div className="divide-y divide-border-subtle animate-pulse">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="p-4 flex items-center gap-4">
                    <div className="w-9 h-9 rounded-full bg-elevated shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-44 rounded bg-elevated" />
                      <div className="h-2.5 w-64 rounded bg-elevated" />
                    </div>
                    <div className="h-6 w-28 rounded-full bg-elevated shrink-0" />
                  </div>
                ))}
              </div>
            ) : employees.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Users2 className="w-8 h-8 text-text-muted mx-auto opacity-60" />
                <div className="text-sm font-bold text-primary">No employees match these filters</div>
                <p className="text-xs text-text-muted">Try clearing search/filters or add a new team member.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-elevated/80 border-b border-border-subtle text-3xs font-bold uppercase tracking-wider text-text-muted">
                    <tr>
                      <th className="px-4 py-3.5 w-9">
                        <input
                          type="checkbox"
                          checked={selectedIds.size === employees.length && employees.length > 0}
                          onChange={toggleSelectAll}
                          className="rounded"
                        />
                      </th>
                      <th className="px-4 py-3.5">Employee</th>
                      <th className="px-4 py-3.5">Role &amp; Policies</th>
                      <th className="px-4 py-3.5">Network Access</th>
                      <th className="px-4 py-3.5">IP &amp; Sessions</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {employees.map((emp) => {
                      const isWfh = emp.effective_work_mode === "work_from_home";
                      const isBusy = busyUserId === emp.id;
                      const online = isOnlineRecently(emp.last_seen_at);

                      return (
                        <tr key={emp.id} data-testid="employee-row" className="hover:bg-elevated/40 transition-colors group">
                          <td className="px-4 py-3.5">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(emp.id)}
                              onChange={() =>
                                setSelectedIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(emp.id)) next.delete(emp.id);
                                  else next.add(emp.id);
                                  return next;
                                })
                              }
                              className="rounded"
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="relative shrink-0">
                                <div
                                  className={cn(
                                    "w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold ring-1 ring-border-subtle",
                                    avatarColorClass(emp.name)
                                  )}
                                >
                                  {initials(emp.name)}
                                </div>
                                {online && !emp.is_blocked && (
                                  <span
                                    title="Online within last 5 minutes"
                                    className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-status-success ring-2 ring-surface"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => setDrawerState({ userId: emp.id, tab: "profile" })}
                                    className="font-bold text-primary group-hover:text-accent-primary transition-colors text-left truncate"
                                  >
                                    {emp.name}
                                  </button>
                                  {emp.employee_code && (
                                    <span className="px-1.5 py-0.5 rounded bg-elevated border border-border-subtle text-[10px] font-mono text-text-secondary">
                                      {emp.employee_code}
                                    </span>
                                  )}
                                  {emp.is_self && (
                                    <span className="px-1.5 py-0.5 rounded bg-accent-primary/15 text-accent-primary text-[10px] font-bold">
                                      You
                                    </span>
                                  )}
                                  {(emp.is_blocked || emp.employment_status === "terminated" || emp.employment_status === "suspended") && (
                                    <span className="px-1.5 py-0.5 rounded bg-status-danger/15 text-status-danger text-[10px] font-bold capitalize">
                                      {emp.employment_status === "terminated" ? "Offboarded" : "Blocked"}
                                    </span>
                                  )}
                                </div>
                                <div className="text-3xs text-text-muted truncate">{emp.email}</div>
                                {(emp.designation || emp.department) && (
                                  <div className="text-[11px] text-text-secondary mt-0.5 truncate">
                                    {[emp.designation, emp.department].filter(Boolean).join(" · ")}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex flex-col items-start gap-1.5">
                              <span className={cn("px-2.5 py-0.5 rounded-full text-[11px] font-bold border", ROLE_BADGE[emp.role].cls)}>
                                {ROLE_BADGE[emp.role].label}
                              </span>
                              <div className="flex items-center gap-1 flex-wrap">
                                {emp.is_read_only_staff && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                                    Read-Only
                                  </span>
                                )}
                                {emp.work_hours_restricted && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/25">
                                    Shift {emp.work_hours_start}–{emp.work_hours_end}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            {emp.role === "superadmin" ? (
                              <span className="px-2.5 py-1 rounded-full text-3xs font-bold border inline-flex items-center gap-1.5 bg-amber-500/10 text-amber-500 border-amber-500/25">
                                <ShieldCheck className="w-3 h-3" /> Superadmin (Unrestricted)
                              </span>
                            ) : (
                              <div className="flex flex-col gap-1 items-start">
                                <span
                                  className={cn(
                                    "px-2.5 py-1 rounded-full text-3xs font-bold border inline-flex items-center gap-1.5",
                                    isWfh
                                      ? "bg-sky-500/10 text-sky-400 border-sky-500/25"
                                      : "bg-status-success/10 text-status-success border-status-success/25"
                                  )}
                                >
                                  {isWfh ? <Globe className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
                                  {isWfh
                                    ? emp.wfh_expires_at
                                      ? `WFH until ${fmtDate(emp.wfh_expires_at)}`
                                      : "Work From Home (Any IP)"
                                    : "Office WiFi Only"}
                                </span>
                                {emp.custom_allowed_ips.length > 0 && (
                                  <span className="text-[11px] text-text-muted font-mono">
                                    +{emp.custom_allowed_ips.length} personal IP rule(s)
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="font-mono text-2xs text-primary flex items-center gap-1.5">
                              <span>{emp.last_login_ip ?? "—"}</span>
                              {emp.last_login_in_office === true && (
                                <span className="px-1.5 py-0.5 rounded bg-status-success/15 text-status-success text-[10px] font-sans font-bold">
                                  HQ WiFi
                                </span>
                              )}
                              {emp.last_login_in_office === false && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-sans font-bold">
                                  External
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-text-muted mt-0.5 flex items-center gap-2">
                              <span>{fmtDate(emp.last_seen_at)}</span>
                              <span className="text-border-strong">&bull;</span>
                              <span className="font-mono font-semibold text-text-secondary">
                                {emp.active_sessions_count} active
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                              {emp.role !== "superadmin" && (
                                <button
                                  disabled={isBusy}
                                  onClick={() => void quickToggleWorkMode(emp, isWfh ? "office_only" : "wfh_permanent")}
                                  className={cn(
                                    "px-2.5 py-1.5 rounded-lg text-3xs font-bold border transition-all flex items-center gap-1 disabled:opacity-50",
                                    isWfh
                                      ? "border-status-success/35 bg-status-success/10 text-status-success hover:bg-status-success/20"
                                      : "border-sky-500/35 bg-sky-500/10 text-sky-400 hover:bg-sky-500/20"
                                  )}
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : isWfh ? (
                                    <Wifi className="w-3 h-3" />
                                  ) : (
                                    <Globe className="w-3 h-3" />
                                  )}
                                  <span>{isWfh ? "Set Office Only" : "Allow WFH"}</span>
                                </button>
                              )}

                              {emp.role !== "superadmin" && (
                                <button
                                  onClick={() => setDrawerState({ userId: emp.id, tab: "access" })}
                                  className="px-2.5 py-1.5 rounded-lg border border-border-subtle bg-elevated/80 hover:border-indigo-500/40 text-3xs font-bold text-primary flex items-center gap-1 transition-colors"
                                  title="Configure section visibility & Read-Only vs Read & Edit access"
                                >
                                  <ShieldCheck className="w-3 h-3 text-indigo-400" /> Access
                                </button>
                              )}

                              <button
                                onClick={() => setDrawerState({ userId: emp.id, tab: "password" })}
                                className="px-2.5 py-1.5 rounded-lg border border-border-subtle bg-elevated/80 hover:border-accent-primary text-3xs font-bold text-primary flex items-center gap-1 transition-colors"
                                title="Set or reset employee password & offboarding"
                              >
                                <KeyRound className="w-3 h-3 text-accent-primary" /> Password
                              </button>

                              <button
                                onClick={() => openPolicyModal(emp)}
                                className="px-2.5 py-1.5 rounded-lg border border-border-subtle bg-elevated/80 hover:border-border-strong text-3xs font-bold text-primary flex items-center gap-1 transition-colors"
                                title="Timed WFH passes & personal IP rules"
                              >
                                <SlidersHorizontal className="w-3 h-3" /> Rules
                              </button>

                              <button
                                onClick={() => setDrawerState({ userId: emp.id, tab: "profile" })}
                                className="p-1.5 rounded-lg border border-border-subtle bg-elevated/80 text-text-secondary hover:text-primary hover:border-border-strong transition-colors"
                                title="HRIS Profile, Shift Hours & Active Sessions"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                              </button>

                              {emp.active_sessions_count > 0 && (
                                <button
                                  disabled={isBusy}
                                  onClick={() => void handleRevokeSessions(emp)}
                                  className="p-1.5 rounded-lg border border-border-subtle bg-elevated/80 text-text-muted hover:text-status-danger hover:border-status-danger/40 transition-colors"
                                  title="Force sign out all sessions"
                                >
                                  <LogOut className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* OFFICE NETWORKS TAB */}
      {subTab === "networks" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-4">
            <form onSubmit={handleAddNetwork} className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-primary">Add Office WiFi / VPN IP Range</h3>
                {data?.caller_ip && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNetCidr(data.caller_ip ?? "")}
                      className="text-2xs font-bold text-accent-primary hover:underline"
                    >
                      Use My IP ({data.caller_ip})
                    </button>
                    {!data.caller_inside_office && (
                      <button
                        type="button"
                        onClick={() => void handleQuickAddCurrentIp()}
                        className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-3xs font-bold hover:bg-emerald-500/25"
                      >
                        Save Current IP Now
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Network Label *</label>
                <input
                  type="text"
                  required
                  value={netName}
                  onChange={(e) => setNetName(e.target.value)}
                  placeholder="e.g., Noida HQ Airtel Fiber"
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Public IP or CIDR *</label>
                <input
                  type="text"
                  required
                  value={netCidr}
                  onChange={(e) => setNetCidr(e.target.value)}
                  placeholder="e.g., 49.36.120.14 or 49.36.120.0/24"
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Office Location</label>
                  <input
                    type="text"
                    value={netLocation}
                    onChange={(e) => setNetLocation(e.target.value)}
                    placeholder="Noida Sector 62"
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Notes</label>
                  <input
                    type="text"
                    value={netNotes}
                    onChange={(e) => setNetNotes(e.target.value)}
                    placeholder="Primary floor WiFi"
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={addingNet}
                className="w-full py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {addingNet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                Authorize Office Network
              </button>
            </form>

            {/* IP Verification Tool */}
            <form onSubmit={handleTestIp} className="p-4 rounded-panel bg-surface border border-border-subtle space-y-3">
              <div className="text-xs font-bold text-primary flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5 text-accent-primary" /> Test IP Against Active Office Rules
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={testIpInput}
                  onChange={(e) => setTestIpInput(e.target.value)}
                  placeholder="Enter IP to verify..."
                  className="flex-1 px-3 py-1.5 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-control border border-border-subtle bg-elevated hover:border-border-strong text-xs font-bold text-primary"
                >
                  Check
                </button>
              </div>
              {testIpResult && (
                <div
                  className={cn(
                    "p-2.5 rounded-control border text-2xs",
                    testIpResult.matches_office
                      ? "bg-status-success/10 border-status-success/25 text-status-success"
                      : "bg-status-danger/10 border-status-danger/25 text-status-danger"
                  )}
                >
                  {testIpResult.matches_office
                    ? `Allowed — matches "${testIpResult.matched_network?.name}" (${testIpResult.matched_network?.ip_or_cidr})`
                    : `Denied for Office-Only staff (${testIpResult.classification} IP, no matching office rule)`}
                </div>
              )}
            </form>
          </div>

          <div className="lg:col-span-7 rounded-panel bg-surface border border-border-subtle shadow-subtle overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-elevated/70 border-b border-border-subtle text-3xs font-bold uppercase text-text-muted">
                <tr>
                  <th className="px-4 py-3">Office Network</th>
                  <th className="px-4 py-3">IP / CIDR</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {officeNetworks.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-text-muted">
                      No office networks added yet.
                    </td>
                  </tr>
                ) : (
                  officeNetworks.map((net) => (
                    <tr key={net.id} className="hover:bg-surface-hover/50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-primary">{net.name}</div>
                        <div className="text-3xs text-text-muted">{net.location || net.notes || "Office WiFi"}</div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{net.ip_or_cidr}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-3xs font-bold border",
                            net.is_active
                              ? "bg-status-success/10 text-status-success border-status-success/25"
                              : "bg-elevated text-text-muted border-border-subtle"
                          )}
                        >
                          {net.is_active ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                          {data?.caller_ip && data.caller_ip !== net.ip_or_cidr && (
                            <button
                              onClick={() => void handleReplaceWithCurrentIp(net)}
                              className="px-2 py-1 rounded-control border border-accent-primary/35 bg-accent-primary/10 text-accent-primary hover:bg-accent-primary/20 text-3xs font-bold flex items-center gap-1"
                              title={`Replace ${net.ip_or_cidr} with ${data.caller_ip}`}
                            >
                              <RefreshCw className="w-3 h-3" /> Set to My IP
                            </button>
                          )}
                          <button
                            onClick={() => openEditNetworkModal(net)}
                            className="px-2 py-1 rounded-control border border-border-subtle text-primary hover:border-accent-primary text-3xs font-bold flex items-center gap-1"
                            title="Change Office WiFi IP or label"
                          >
                            <Pencil className="w-3 h-3" /> Change IP
                          </button>
                          <button
                            onClick={() => void handleToggleNetwork(net)}
                            className="p-1.5 rounded-control border border-border-subtle text-text-secondary hover:text-primary"
                            title={net.is_active ? "Disable rule" : "Activate rule"}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => void handleDeleteNetwork(net)}
                            className="p-1.5 rounded-control border border-border-subtle text-text-muted hover:text-status-danger"
                            title="Delete rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECURITY LOGS TAB */}
      {subTab === "logs" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <select
              value={logEventFilter}
              onChange={(e) => setLogEventFilter(e.target.value)}
              className="px-3 py-1.5 rounded-control bg-surface border border-border-subtle text-xs font-bold text-primary outline-none focus:border-accent-primary w-fit"
            >
              <option value="all">All Network Security Events</option>
              <option value="login_denied_ip">Blocked Logins (Outside Office WiFi)</option>
              <option value="session_revoked_ip">Sessions Terminated (IP Drift)</option>
              <option value="login_allowed_office">Allowed (Office WiFi)</option>
              <option value="login_allowed_wfh">Allowed (Work From Home)</option>
              <option value="policy_changed">Policy Changes</option>
              <option value="sessions_revoked">Force Sign-Outs</option>
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Filter by email or IP..."
                className="pl-8 pr-3 py-1.5 w-full rounded-control bg-surface border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>
          </div>

          <div className="rounded-panel bg-surface border border-border-subtle overflow-hidden">
            {logsLoading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-text-muted">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading audit log...
              </div>
            ) : logs.length === 0 ? (
              <div className="p-10 text-center text-xs text-text-muted">No employee network access events logged yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-elevated/70 border-b border-border-subtle text-3xs font-bold uppercase text-text-muted">
                    <tr>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Event</th>
                      <th className="px-4 py-3">IP &amp; Context</th>
                      <th className="px-4 py-3 text-right">Quick Resolve</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {logs.map((log) => {
                      const meta = EVENT_LABELS[log.event] ?? {
                        label: log.event,
                        cls: "bg-elevated text-text-secondary border-border-subtle",
                      };
                      const isDenied = log.event === "login_denied_ip" || log.event === "session_revoked_ip";

                      return (
                        <tr key={log.id} className="hover:bg-surface-hover/50">
                          <td className="px-4 py-3 text-text-muted whitespace-nowrap">{fmtDate(log.created_at)}</td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-primary">{log.user?.name ?? log.email ?? "Unknown"}</div>
                            <div className="text-3xs text-text-muted">{log.email}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn("px-2 py-0.5 rounded-full text-3xs font-bold border", meta.cls)}>{meta.label}</span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-mono text-2xs text-primary">{log.ip_address ?? "—"}</div>
                            <div className="text-3xs text-text-muted">{log.matched_network || log.reason || "—"}</div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isDenied && log.ip_address && (
                              <button
                                onClick={() => void handleQuickAddCurrentIp(log.ip_address ?? undefined, `Authorized from audit log`)}
                                className="px-2.5 py-1 rounded-control border border-border-subtle hover:border-accent-primary text-3xs font-bold text-primary"
                              >
                                + Whitelist IP
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PER-EMPLOYEE WORK MODE & CUSTOM IP MODAL */}
      {editingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setEditingEmp(null)} />
          <form
            onSubmit={savePolicyModal}
            className="relative w-full max-w-lg rounded-panel bg-surface border border-border-strong shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between bg-elevated/40">
              <div>
                <h3 className="text-sm font-bold text-primary">Network &amp; WFH Policy — {editingEmp.name}</h3>
                <p className="text-2xs text-text-muted">{editingEmp.email}</p>
              </div>
              <button type="button" onClick={() => setEditingEmp(null)} className="text-text-muted hover:text-primary">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-2">
                <label className="block text-2xs font-bold uppercase text-text-muted">Access Mode</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      { id: "office_only", label: "Office WiFi Only", desc: "Strict HQ / VPN IP required" },
                      { id: "wfh_permanent", label: "Work From Home (Permanent)", desc: "Allow login from any IP" },
                      { id: "wfh_24h", label: "WFH Pass — 24 Hours", desc: "Reverts to Office Only tomorrow" },
                      { id: "wfh_7d", label: "WFH Pass — 7 Days", desc: "Reverts automatically in 1 week" },
                      { id: "wfh_until", label: "WFH Until Custom Date", desc: "Pick exact expiry date/time" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setModalMode(opt.id)}
                      className={cn(
                        "p-3 rounded-control border text-left transition-all",
                        modalMode === opt.id
                          ? "bg-accent-primary/15 border-accent-primary text-primary"
                          : "bg-elevated/40 border-border-subtle text-text-secondary hover:border-border-strong"
                      )}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-3xs text-text-muted mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {modalMode === "wfh_until" && (
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">WFH Expiry Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={modalExpiresAt}
                    onChange={(e) => setModalExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-2xs font-semibold text-text-secondary">
                    Personal / Office Allowed Static IPs or CIDRs (optional, one per line)
                  </label>
                  {data?.caller_ip && (
                    <button
                      type="button"
                      onClick={() => {
                        const ip = data.caller_ip!;
                        setModalCustomIpsText((prev) => {
                          const lines = prev
                            .split(/\r?\n/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                          if (lines.includes(ip)) return prev;
                          return [...lines, ip].join("\n");
                        });
                        setModalMode("office_only");
                      }}
                      className="text-2xs font-bold text-accent-primary hover:underline"
                    >
                      + Use My IP ({data.caller_ip})
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={modalCustomIpsText}
                  onChange={(e) => setModalCustomIpsText(e.target.value)}
                  placeholder={"103.22.45.10\n49.36.0.0/16"}
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                />
                <p className="text-3xs text-text-muted mt-1">
                  Allowed even when Office WiFi Only is enforced — employee can only sign in from these Office IP(s) or active Office Networks.
                </p>
              </div>

              {modalMode === "office_only" && !editingEmp.is_self && (
                <label className="flex items-center gap-2 text-xs font-semibold text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={modalRevokeSessions}
                    onChange={(e) => setModalRevokeSessions(e.target.checked)}
                    className="rounded"
                  />
                  Immediately sign out any currently active sessions
                </label>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-border-subtle bg-elevated/40 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                className="px-4 py-1.5 rounded-control border border-border-subtle text-xs font-semibold text-text-secondary hover:text-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingModal}
                className="px-4 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {savingModal && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Network Policy
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT / CHANGE OFFICE WIFI IP MODAL */}
      {editingNet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setEditingNet(null)} />
          <form
            onSubmit={handleSaveNetworkEdit}
            className="relative w-full max-w-md rounded-panel bg-surface border border-border-strong shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between bg-elevated/40">
              <div>
                <h3 className="text-sm font-bold text-primary">Change Office WiFi IP</h3>
                <p className="text-2xs text-text-muted">Takes effect immediately across all Office-Only staff &amp; superadmins.</p>
              </div>
              <button type="button" onClick={() => setEditingNet(null)} className="text-text-muted hover:text-primary">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-2xs font-semibold text-text-secondary mb-1">Network Label *</label>
                <input
                  type="text"
                  required
                  value={editNetName}
                  onChange={(e) => setEditNetName(e.target.value)}
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-2xs font-semibold text-text-secondary">New Public IP or CIDR *</label>
                  {data?.caller_ip && (
                    <button
                      type="button"
                      onClick={() => setEditNetCidr(data.caller_ip ?? "")}
                      className="text-2xs font-bold text-accent-primary hover:underline"
                    >
                      Fill My Current IP ({data.caller_ip})
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  required
                  aria-label="Edit Office WiFi IP or CIDR"
                  value={editNetCidr}
                  onChange={(e) => setEditNetCidr(e.target.value)}
                  placeholder="e.g., 49.36.120.14 or 49.36.120.0/24"
                  className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs font-mono text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Office Location</label>
                  <input
                    type="text"
                    value={editNetLocation}
                    onChange={(e) => setEditNetLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-semibold text-text-secondary mb-1">Notes</label>
                  <input
                    type="text"
                    value={editNetNotes}
                    onChange={(e) => setEditNetNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-control bg-background border border-border-subtle text-xs text-primary outline-none focus:border-accent-primary"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-primary cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editNetActive}
                  onChange={(e) => setEditNetActive(e.target.checked)}
                  className="rounded"
                />
                Network active for employee login &amp; session verification
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-border-subtle bg-elevated/40 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingNet(null)}
                className="px-4 py-1.5 rounded-control border border-border-subtle text-xs font-semibold text-text-secondary hover:text-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNetEdit}
                className="px-4 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {savingNetEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Update Office WiFi IP
              </button>
            </div>
          </form>
        </div>
      )}

      <CreateEmployeeModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void loadDirectory()}
        triggerToast={triggerToast}
        templates={data?.staff_role_templates ?? []}
        managers={data?.manager_options ?? []}
        hasActiveOfficeNetwork={(summary?.active_office_networks ?? 0) > 0}
        callerIp={data?.caller_ip ?? null}
      />

      {drawerState && (
        <EmployeeLifecycleDrawer
          userId={drawerState.userId}
          initialTab={drawerState.tab}
          onClose={() => setDrawerState(null)}
          onUpdated={() => void loadDirectory()}
          triggerToast={triggerToast}
          managers={data?.manager_options ?? []}
          templates={data?.staff_role_templates ?? []}
        />
      )}
    </div>
  );
}
