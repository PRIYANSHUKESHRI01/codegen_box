"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { api, ApiError } from "@/lib/api";
import { confirmDialog } from "@/lib/dialogs";
import { type ToastTrigger } from "@/lib/toast";
import { campusMonogram, resolvePartnerLogoSrc } from "@/data/campusPartners";
import { cn } from "@/lib/utils";

interface AdminPartnerCollege {
  id: number;
  slug: string;
  name: string;
  short_code: string | null;
  website: string | null;
  logo_url: string | null;
  logo_wide: boolean;
  is_visible: boolean;
  show_on_landing: boolean;
  sort_order: number;
}

interface AdminPartnersResponse {
  custom_partners: AdminPartnerCollege[];
}

interface FormState {
  name: string;
  website: string;
  logo_url: string;
  logo_wide: boolean;
  is_visible: boolean;
  show_on_landing: boolean;
}

const EMPTY_FORM: FormState = {
  name: "",
  website: "",
  logo_url: "",
  logo_wide: false,
  is_visible: true,
  show_on_landing: true,
};

const BUILTIN_PARTNER_LOGOS = [
  { label: "JSPM BSIOTR", url: "/images/partners/jspm-bsiotr.png", wide: false },
  { label: "Dr. Subhash Univ.", url: "/images/partners/dsu-junagadh.svg", wide: true },
  { label: "MGI Indore", url: "/images/partners/mgi-indore.png", wide: true },
  { label: "SAIT Jabalpur", url: "/images/partners/sait-jabalpur.png", wide: true },
  { label: "Eternal Univ.", url: "/images/partners/eternal-university.png", wide: false },
  { label: "Megha & Omega", url: "/images/partners/megha-omega.png", wide: false },
  { label: "HITAM", url: "/images/partners/hitam.png", wide: false },
  { label: "MIT Pune", url: "/images/partners/mit-pune.png", wide: false },
  { label: "PDEA Pune", url: "/images/partners/pdea.png", wide: false },
  { label: "MAIT Delhi", url: "/images/partners/mait.svg", wide: false },
  { label: "Mangalmay", url: "/images/partners/mangalmay.webp", wide: true },
] as const;

function useObjectUrl(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
      setUrl(null);
      return;
    }
    const obj = URL.createObjectURL(file);
    setUrl(obj);
    return () => {
      if (typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(obj);
    };
  }, [file]);
  return url;
}

/**
 * SuperAdmin Partner Colleges manager: direct Logo + Reference Name management.
 * Only colleges added and marked Visible here appear on /partners and the landing marquee.
 */
export function CampusPartnersAdminPanel({ triggerToast }: { triggerToast: ToastTrigger }) {
  const [data, setData] = useState<AdminPartnersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPartnerCollege | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const logoPreviewUrl = useObjectUrl(logoFile) ?? resolvePartnerLogoSrc(form.logo_url);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get<AdminPartnersResponse>("/superadmin/campus-partners"));
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load partner colleges.", "error");
    } finally {
      setLoading(false);
    }
  }, [triggerToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setLogoFile(null);
    setModalOpen(true);
  };

  const openEdit = (p: AdminPartnerCollege) => {
    setEditing(p);
    setForm({
      name: p.name,
      website: p.website ?? "",
      logo_url: p.logo_url ?? "",
      logo_wide: p.logo_wide,
      is_visible: p.is_visible,
      show_on_landing: p.show_on_landing,
    });
    setLogoFile(null);
    setModalOpen(true);
  };

  const savePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || saving) return;

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", form.name.trim());
      if (form.website.trim()) fd.append("website", form.website.trim());
      if (logoFile) {
        fd.append("logo", logoFile);
      } else if (form.logo_url.trim()) {
        fd.append("logo_url", form.logo_url.trim());
      }
      fd.append("logo_wide", form.logo_wide ? "1" : "0");
      fd.append("is_mou", "1");
      fd.append("is_visible", form.is_visible ? "1" : "0");
      fd.append("show_on_landing", form.show_on_landing ? "1" : "0");

      const path = editing ? `/superadmin/campus-partners/${editing.id}` : "/superadmin/campus-partners";
      const res = await api.postFormData<AdminPartnersResponse>(path, fd);
      setData(res);
      setModalOpen(false);
      triggerToast(editing ? `Updated ${form.name.trim()}.` : `Added ${form.name.trim()} to Partner Colleges.`);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not save partner college.", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleField = async (p: AdminPartnerCollege, field: "is_visible" | "show_on_landing") => {
    const key = `partner-${p.id}-${field}`;
    setBusyId(key);
    try {
      const res = await api.post<AdminPartnersResponse>(`/superadmin/campus-partners/${p.id}`, {
        [field]: !p[field],
      });
      setData(res);
      triggerToast(`Updated ${p.name}.`);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Update failed.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const deletePartner = async (p: AdminPartnerCollege) => {
    const ok = await confirmDialog({
      title: `Remove ${p.name}?`,
      message: "This removes the college logo from the public /partners page and landing marquee.",
      confirmLabel: "Remove College",
      tone: "danger",
    });
    if (!ok) return;

    setBusyId(`del-${p.id}`);
    try {
      const res = await api.delete<AdminPartnersResponse>(`/superadmin/campus-partners/${p.id}`);
      setData(res);
      triggerToast(`Removed ${p.name}.`);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to remove college.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const partners = data?.custom_partners ?? [];
  const visibleCount = partners.filter((p) => p.is_visible).length;
  const landingCount = partners.filter((p) => p.is_visible && p.show_on_landing).length;

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-primary">
            <Globe className="h-5 w-5 text-accent-primary" />
            <span>Partner Colleges</span>
          </h2>
          <p className="mt-1 text-xs text-text-muted">
            Add college logos directly here with a reference name. Only colleges listed and marked visible below appear on{" "}
            <code className="font-mono text-primary">/partners</code> and the landing marquee.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/partners"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-control border border-border-strong bg-elevated px-3 py-2 text-xs font-bold text-primary transition-colors hover:border-accent-primary/40 hover:text-accent-primary"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>View Public /partners</span>
          </Link>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-control bg-accent-primary px-3.5 py-2 text-xs font-bold text-white shadow-subtle transition-all hover:bg-accent-primary-hover hover:shadow-glow"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Partner College</span>
          </button>
        </div>
      </div>

      {/* Live Counters */}
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <div className="rounded-panel border border-border-subtle bg-surface p-4">
            <p className="text-3xs font-bold uppercase tracking-wider text-text-muted">Visible on /partners</p>
            <p className="mt-1 font-mono text-2xl font-black text-primary">{visibleCount}</p>
          </div>
          <div className="rounded-panel border border-indigo-500/25 bg-indigo-500/[0.05] p-4">
            <p className="text-3xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">On Landing Marquee</p>
            <p className="mt-1 font-mono text-2xl font-black text-indigo-700 dark:text-indigo-300">{landingCount}</p>
          </div>
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 rounded-panel border border-border-subtle bg-surface p-10 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading partner colleges...
        </div>
      ) : (
        <div className="space-y-3 rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
              <Building2 className="h-4 w-4 text-accent-primary" />
              <span>Partner College Logos ({partners.length})</span>
            </h3>
            <p className="text-2xs text-text-muted">
              Only the college&apos;s logo is displayed on the public page; the name stays here for reference.
            </p>
          </div>

          {partners.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-elevated/40 p-8 text-center text-xs text-text-muted">
              No partner colleges added yet. Click <strong>Add Partner College</strong> to upload a college logo.
            </div>
          ) : (
            <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
              {partners.map((p) => (
                <div key={p.id} className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-12 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 ring-1 ring-slate-900/10",
                        p.logo_url ? (p.logo_wide ? "w-24" : "w-12") : "w-12 bg-indigo-50"
                      )}
                    >
                      {resolvePartnerLogoSrc(p.logo_url) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={resolvePartnerLogoSrc(p.logo_url)!} alt={p.name} className="h-full w-full object-contain" />
                      ) : (
                        <span className="font-mono text-2xs font-black text-indigo-700">
                          {campusMonogram(p.name, p.short_code)}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-primary">{p.name}</span>
                        {!p.is_visible && (
                          <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                            Hidden
                          </span>
                        )}
                      </div>
                      {p.website && <p className="mt-0.5 truncate font-mono text-2xs text-accent-primary">{p.website}</p>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === `partner-${p.id}-show_on_landing`}
                      onClick={() => void toggleField(p, "show_on_landing")}
                      className={cn(
                        "rounded-control border px-2.5 py-1 text-2xs font-bold transition-colors",
                        p.show_on_landing
                          ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                          : "border-border-subtle bg-elevated text-text-muted"
                      )}
                    >
                      {p.show_on_landing ? "On Landing Marquee" : "Only on /partners"}
                    </button>

                    <button
                      type="button"
                      disabled={busyId === `partner-${p.id}-is_visible`}
                      onClick={() => void toggleField(p, "is_visible")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-control border px-2.5 py-1 text-2xs font-bold transition-colors",
                        p.is_visible
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      )}
                    >
                      {p.is_visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      <span>{p.is_visible ? "Visible" : "Hidden"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      aria-label={`Edit ${p.name}`}
                      className="rounded-control border border-border-subtle bg-elevated p-1.5 text-text-secondary hover:border-border-strong hover:text-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === `del-${p.id}`}
                      onClick={() => void deletePartner(p)}
                      aria-label={`Remove ${p.name}`}
                      className="rounded-control border border-rose-500/20 bg-rose-500/[0.06] p-1.5 text-rose-600 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Direct Add / Edit Partner College Modal (Name + Logo) */}
      {modalOpen && (
        <Modal
          onClose={() => setModalOpen(false)}
          title={editing ? `Edit Partner College — ${editing.name}` : "Add Partner College"}
          subtitle="Provide a reference name and upload the college logo to show it on /partners."
          icon={Building2}
          size="md"
        >
          <form onSubmit={savePartner} className="space-y-4 p-5">
            <div>
              <label className="mb-1 block text-2xs font-bold text-text-secondary">
                College Name (for reference) *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Maharashtra Institute of Technology"
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>

            <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3 text-2xs text-primary space-y-1">
              <p className="font-bold text-accent-primary">Recommended Logo Size</p>
              <p>
                • <strong>Square Emblem:</strong> <code className="font-mono font-bold">512 × 512 px</code> (PNG/WEBP with white or transparent background).
              </p>
              <p>
                • <strong>Wide Wordmark:</strong> <code className="font-mono font-bold">600 × 240 px</code> (check &ldquo;Wide Wordmark Logo&rdquo; below).
              </p>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex-1 space-y-2">
                <label className="block text-2xs font-bold text-text-secondary">
                  College Logo Upload (PNG/JPG/WEBP/SVG)
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-control border border-dashed border-border-strong bg-elevated/60 px-3 py-2.5 text-xs text-text-secondary hover:border-accent-primary hover:text-primary">
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{logoFile ? logoFile.name : form.logo_url || "Choose logo file…"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              {logoPreviewUrl && (
                <div className="shrink-0 space-y-1 text-center">
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-text-muted">Preview</span>
                  <div className={cn("flex h-12 items-center justify-center rounded-xl bg-white p-1.5 ring-1 ring-slate-900/10", form.logo_wide ? "w-24" : "w-12")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logoPreviewUrl} alt="Logo preview" className="h-full w-full object-contain" />
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-2xs font-bold text-text-secondary">Or Logo URL / Path</label>
              <input
                value={form.logo_url}
                onChange={(e) => setForm((f) => ({ ...f, logo_url: e.target.value }))}
                placeholder="/images/partners/..."
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-text-muted">
                Quick-Pick Built-in Logos
              </span>
              <div className="flex flex-wrap gap-1.5">
                {BUILTIN_PARTNER_LOGOS.map((preset) => {
                  const selected = !logoFile && form.logo_url === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setLogoFile(null);
                        setForm((f) => ({ ...f, logo_url: preset.url, logo_wide: preset.wide }));
                      }}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-2xs font-bold transition-colors",
                        selected
                          ? "border-accent-primary bg-accent-primary/10 text-accent-primary"
                          : "border-border-subtle bg-elevated text-text-secondary hover:border-accent-primary/40 hover:text-primary"
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={preset.url} alt="" className="h-4 w-4 rounded bg-white object-contain p-0.5" />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-2xs font-bold text-text-secondary">
                Official Website URL (optional)
              </label>
              <input
                type="url"
                value={form.website}
                onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                placeholder="https://www.college.edu.in/"
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-primary">
                <input
                  type="checkbox"
                  checked={form.is_visible}
                  onChange={(e) => setForm((f) => ({ ...f, is_visible: e.target.checked }))}
                />
                <span>Visible Publicly</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-primary">
                <input
                  type="checkbox"
                  checked={form.show_on_landing}
                  onChange={(e) => setForm((f) => ({ ...f, show_on_landing: e.target.checked }))}
                />
                <span>Show on Landing Marquee</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-primary">
                <input
                  type="checkbox"
                  checked={form.logo_wide}
                  onChange={(e) => setForm((f) => ({ ...f, logo_wide: e.target.checked }))}
                />
                <span>Wide Wordmark Logo</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-control border border-border-subtle bg-elevated px-4 py-2 text-xs font-bold text-text-secondary hover:text-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !form.name.trim()}
                className="inline-flex items-center gap-1.5 rounded-control bg-accent-primary px-4 py-2 text-xs font-bold text-white shadow-subtle hover:bg-accent-primary-hover disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{editing ? "Save Changes" : "Add College"}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
