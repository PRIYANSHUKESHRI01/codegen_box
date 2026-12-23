"use client";

import { useState } from "react";
import { Check, CheckCircle2, Copy, Eye, EyeOff, KeyRound, Loader2, Shield, UserPlus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  INTERNAL_PERMISSIONS,
  MARKETING_PERMISSIONS,
  PERMISSION_LABELS,
} from "@/types/permissions";
import type { ApiPlatformUser, DirectoryFacets } from "./types";

type CreatableRole = "user" | "admin_tpo" | "section_coordinator" | "admin_internal" | "admin_marketing";

const ROLE_OPTIONS: { value: CreatableRole; label: string; hint: string }[] = [
  { value: "user", label: "Student / Coder", hint: "Independent Mellow Direct learner or College student" },
  { value: "admin_tpo", label: "College TPO", hint: "Training & Placement Officer for a partner university" },
  { value: "section_coordinator", label: "Section Coordinator", hint: "Department coordinator under a partner university" },
  { value: "admin_internal", label: "AptRun Staff (Ops)", hint: "Internal operations & content staff" },
  { value: "admin_marketing", label: "AptRun Marketing", hint: "Marketing leads, campaigns & SEO blog staff" },
];

interface AddAptRunUserModalProps {
  colleges: DirectoryFacets["colleges"];
  onClose: () => void;
  onCreated: (user: ApiPlatformUser) => void;
  triggerToast: (msg: string, tone?: "success" | "error") => void;
}

export function AddAptRunUserModal({
  colleges,
  onClose,
  onCreated,
  triggerToast,
}: AddAptRunUserModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [handle, setHandle] = useState("");
  const [role, setRole] = useState<CreatableRole>("user");
  const [collegeId, setCollegeId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [readOnlyStaff, setReadOnlyStaff] = useState(false);
  const [readOnlySections, setReadOnlySections] = useState<string[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    user: ApiPlatformUser;
    temporaryPassword: string;
    emailed?: boolean;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const needsCollege = role === "admin_tpo" || role === "section_coordinator";
  const supportsCollege = role === "user" || needsCollege;
  const isStaff = role === "admin_internal" || role === "admin_marketing";
  const permissionList = role === "admin_internal" ? INTERNAL_PERMISSIONS : role === "admin_marketing" ? MARKETING_PERMISSIONS : [];

  const handleRoleChange = (next: CreatableRole) => {
    setRole(next);
    if (next !== "user" && next !== "admin_tpo" && next !== "section_coordinator") {
      setCollegeId("");
    }
    if (next === "admin_marketing") {
      setPermissions(["leads", "lead_outreach"]);
      setReadOnlySections([]);
    } else if (next === "admin_internal") {
      setPermissions([]);
      setReadOnlySections([]);
    } else {
      setPermissions([]);
      setReadOnlyStaff(false);
      setReadOnlySections([]);
    }
  };

  const cyclePerm = (perm: string) => {
    if (!permissions.includes(perm)) {
      setPermissions((prev) => [...prev, perm]);
      setReadOnlySections((prev) => prev.filter((p) => p !== perm));
    } else if (!readOnlyStaff && !readOnlySections.includes(perm)) {
      setReadOnlySections((prev) => [...prev, perm]);
    } else {
      setPermissions((prev) => prev.filter((p) => p !== perm));
      setReadOnlySections((prev) => prev.filter((p) => p !== perm));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !email.trim()) {
      setError("Name and email are required.");
      return;
    }
    if (needsCollege && !collegeId) {
      setError("Please select a university/college for this role.");
      return;
    }
    if (password.trim() && password.trim().length < 8) {
      setError("Custom password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        email: email.trim(),
        role,
      };
      if (phone.trim()) payload.phone = phone.trim();
      if (handle.trim()) payload.handle = handle.trim();
      if (supportsCollege && collegeId) payload.college_id = Number(collegeId);
      if (password.trim()) {
        payload.password = password.trim();
        payload.must_change_password = mustChangePassword;
      }
      if (isStaff) {
        payload.permissions = permissions;
        payload.is_read_only_staff = readOnlyStaff;
        payload.read_only_sections = readOnlySections;
      }

      const res = await api.post<{
        user: ApiPlatformUser;
        temporary_password: string;
        credentials_email_sent?: boolean;
      }>("/superadmin/users", payload);

      setCreatedResult({
        user: res.user,
        temporaryPassword: res.temporary_password,
        emailed: res.credentials_email_sent,
      });
      triggerToast(`Created account for ${res.user.name}.`);
      onCreated(res.user);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to create user account.";
      setError(msg);
      triggerToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdResult) return;
    const text = `AptRun Account Credentials\nName: ${createdResult.user.name}\nEmail: ${createdResult.user.email}\nPassword: ${createdResult.temporaryPassword}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 1800);
    } catch {
      // Clipboard blocked in insecure contexts
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={createdResult ? "User Account Created" : "Add New AptRun User"}
      subtitle={
        createdResult
          ? "Share these login credentials or copy them for onboarding."
          : "Provision a Student, TPO, Coordinator, Staff, or Marketing account directly."
      }
      icon={createdResult ? CheckCircle2 : UserPlus}
      iconClassName={createdResult ? "bg-emerald-500/15 text-emerald-500" : "bg-indigo-500/15 text-indigo-400"}
      size="lg"
    >
      {createdResult ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-primary">{createdResult.user.name}</span>
              <span className="rounded-full bg-surface px-2.5 py-0.5 text-3xs font-mono font-bold text-emerald-500 border border-emerald-500/25">
                {createdResult.user.role}
              </span>
            </div>
            <div className="text-text-secondary">
              Email: <span className="font-mono font-semibold text-primary">{createdResult.user.email}</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border-default bg-surface px-3 py-2">
              <div>
                <div className="text-3xs uppercase font-bold text-text-muted">Login Password</div>
                <div className="font-mono text-sm font-black text-primary">{createdResult.temporaryPassword}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyCredentials}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-3 py-1.5 text-2xs font-bold text-white"
              >
                {copiedCreds ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCreds ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="text-3xs text-text-muted">
              {createdResult.emailed
                ? `Welcome credentials were also dispatched to ${createdResult.user.email}.`
                : "Email dispatch was skipped/unavailable in this environment — keep a copy of the password above."}
            </p>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-accent-primary px-5 py-2 text-xs font-bold text-white"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-400">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@college.edu"
                className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">Account Role *</label>
              <select
                value={role}
                onChange={(e) => handleRoleChange(e.target.value as CreatableRole)}
                className="w-full rounded-xl border border-border-default bg-elevated px-3 py-2 text-xs font-semibold text-primary outline-none focus:border-accent-primary"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-3xs text-text-muted">
                {ROLE_OPTIONS.find((r) => r.value === role)?.hint}
              </p>
            </div>

            {supportsCollege ? (
              <div>
                <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">
                  University / College {needsCollege ? "*" : "(optional)"}
                </label>
                <select
                  value={collegeId}
                  onChange={(e) => setCollegeId(e.target.value)}
                  required={needsCollege}
                  className="w-full rounded-xl border border-border-default bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                >
                  <option value="">{needsCollege ? "Select partner university..." : "Independent Learner (No university)"}</option>
                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">Username Handle (optional)</label>
                <input
                  type="text"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="auto-generated if blank"
                  className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 font-mono text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-3xs font-bold uppercase tracking-wider text-text-muted">Phone Number (optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-border-default bg-elevated px-3.5 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-3xs font-bold uppercase tracking-wider text-text-muted">
                <KeyRound className="h-3 w-3" />
                Password (optional)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Leave blank to auto-generate 16-char password"
                  className="w-full rounded-xl border border-border-default bg-elevated pl-3.5 pr-9 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {password.trim().length > 0 && (
            <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={mustChangePassword}
                onChange={(e) => setMustChangePassword(e.target.checked)}
                className="rounded accent-indigo-500"
              />
              Force password change on first login
            </label>
          )}

          {isStaff && (
            <div className="rounded-2xl border border-border-subtle bg-elevated/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  <Shield className="h-3.5 w-3.5 text-indigo-400" />
                  Permissions <span className="text-3xs font-normal text-text-muted">(click to cycle: Hidden → Read &amp; Edit → Read Only)</span>
                </span>
                <label className="flex items-center gap-1.5 text-2xs font-semibold text-amber-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={readOnlyStaff}
                    onChange={(e) => setReadOnlyStaff(e.target.checked)}
                    className="rounded accent-amber-500"
                  />
                  Global Read-Only
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {permissionList.map((perm) => {
                  const active = permissions.includes(perm);
                  const isSectionRo = active && (readOnlyStaff || readOnlySections.includes(perm));
                  return (
                    <button
                      key={perm}
                      type="button"
                      onClick={() => cyclePerm(perm)}
                      className={cn(
                        "rounded-lg border px-2.5 py-1 text-3xs font-bold transition",
                        isSectionRo
                          ? "border-amber-500/40 bg-amber-500/15 text-amber-400"
                          : active
                          ? "border-accent-primary bg-accent-primary/15 text-accent-primary"
                          : "border-border-subtle bg-surface text-text-muted hover:text-primary"
                      )}
                    >
                      {PERMISSION_LABELS[perm]}
                      {isSectionRo ? " (Read Only)" : active ? " (Edit)" : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border-subtle px-4 py-2 text-xs font-semibold text-text-secondary hover:text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent-primary px-5 py-2 text-xs font-bold text-white shadow-glow hover:bg-accent-primary-hover disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
              {submitting ? "Creating..." : "Create User"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
