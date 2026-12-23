"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Camera,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { api, ApiError } from "@/lib/api";
import { confirmDialog } from "@/lib/dialogs";
import { type ToastTrigger } from "@/lib/toast";
import { campusMonogram, resolvePartnerLogoSrc, type CampusPartnerPhoto } from "@/data/campusPartners";
import { cn } from "@/lib/utils";

interface AdminCustomPartner {
  id: number;
  college_id: number | null;
  slug: string;
  name: string;
  short_code: string | null;
  city: string | null;
  state: string | null;
  address: string | null;
  collaboration_summary?: string | null;
  website: string | null;
  logo_url: string | null;
  logo_wide: boolean;
  gallery_photos?: CampusPartnerPhoto[];
  is_mou: boolean;
  is_visible: boolean;
  show_on_landing: boolean;
  sort_order: number;
  students_count: number;
}

interface AdminOnboardedCollege {
  id: number;
  name: string;
  short_code: string | null;
  city: string | null;
  state: string | null;
  students_count: number;
  eligible_by_students: boolean;
  show_as_public_partner: boolean;
  is_linked_custom: boolean;
}

interface AdminPartnersResponse {
  custom_partners: AdminCustomPartner[];
  onboarded_colleges: AdminOnboardedCollege[];
  public_preview: {
    summary: { total: number; mou_count: number; active_campus_count: number };
  };
}

interface FormState {
  college_id: string;
  name: string;
  short_code: string;
  city: string;
  state: string;
  address: string;
  collaboration_summary: string;
  website: string;
  logo_url: string;
  logo_wide: boolean;
  is_mou: boolean;
  is_visible: boolean;
  show_on_landing: boolean;
  sort_order: string;
}

const EMPTY_FORM: FormState = {
  college_id: "",
  name: "",
  short_code: "",
  city: "",
  state: "",
  address: "",
  collaboration_summary: "",
  website: "",
  logo_url: "",
  logo_wide: false,
  is_mou: true,
  is_visible: true,
  show_on_landing: true,
  sort_order: "10",
};

interface QueuedGalleryPhoto {
  file: File;
  caption: string;
}

export function CampusPartnersAdminPanel({ triggerToast }: { triggerToast: ToastTrigger }) {
  const [data, setData] = useState<AdminPartnersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCustomPartner | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [retainedPhotos, setRetainedPhotos] = useState<CampusPartnerPhoto[]>([]);
  const [newGalleryFiles, setNewGalleryFiles] = useState<QueuedGalleryPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [collegeLogoModal, setCollegeLogoModal] = useState<AdminOnboardedCollege | null>(null);
  const [collegeLogoFile, setCollegeLogoFile] = useState<File | null>(null);
  const [collegeWebsite, setCollegeWebsite] = useState("");
  const [collegeSummary, setCollegeSummary] = useState("");
  const [collegeGalleryFiles, setCollegeGalleryFiles] = useState<QueuedGalleryPhoto[]>([]);
  const [collegeLogoWide, setCollegeLogoWide] = useState(false);
  const [collegeIsMou, setCollegeIsMou] = useState(false);
  const [savingCollegeLogo, setSavingCollegeLogo] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get<AdminPartnersResponse>("/superadmin/campus-partners"));
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load campus partners.", "error");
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
    setRetainedPhotos([]);
    setNewGalleryFiles([]);
    setModalOpen(true);
  };

  const openEdit = (p: AdminCustomPartner) => {
    setEditing(p);
    setForm({
      college_id: p.college_id ? String(p.college_id) : "",
      name: p.name,
      short_code: p.short_code ?? "",
      city: p.city ?? "",
      state: p.state ?? "",
      address: p.address ?? "",
      collaboration_summary: p.collaboration_summary ?? "",
      website: p.website ?? "",
      logo_url: p.logo_url ?? "",
      logo_wide: p.logo_wide,
      is_mou: p.is_mou,
      is_visible: p.is_visible,
      show_on_landing: p.show_on_landing,
      sort_order: String(p.sort_order),
    });
    setLogoFile(null);
    setRetainedPhotos(p.gallery_photos ?? []);
    setNewGalleryFiles([]);
    setModalOpen(true);
  };

  const savePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || saving) return;

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", form.name.trim());
      if (form.college_id) fd.append("college_id", form.college_id);
      if (form.short_code.trim()) fd.append("short_code", form.short_code.trim());
      if (form.city.trim()) fd.append("city", form.city.trim());
      if (form.state.trim()) fd.append("state", form.state.trim());
      if (form.address.trim()) fd.append("address", form.address.trim());
      fd.append("collaboration_summary", form.collaboration_summary.trim());
      if (form.website.trim()) fd.append("website", form.website.trim());
      if (form.logo_url.trim()) fd.append("logo_url", form.logo_url.trim());
      if (logoFile) fd.append("logo", logoFile);
      fd.append("retained_gallery_photos", JSON.stringify(retainedPhotos));
      for (const item of newGalleryFiles) {
        fd.append("gallery_photos[]", item.file);
        fd.append("gallery_captions[]", item.caption.trim());
      }
      fd.append("logo_wide", form.logo_wide ? "1" : "0");
      fd.append("is_mou", form.is_mou ? "1" : "0");
      fd.append("is_visible", form.is_visible ? "1" : "0");
      fd.append("show_on_landing", form.show_on_landing ? "1" : "0");
      fd.append("sort_order", form.sort_order || "0");

      const path = editing ? `/superadmin/campus-partners/${editing.id}` : "/superadmin/campus-partners";
      const res = await api.postFormData<AdminPartnersResponse>(path, fd);
      setData(res);
      setModalOpen(false);
      triggerToast(editing ? `Updated ${form.name.trim()}.` : `Added ${form.name.trim()} to Campus Partners.`);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not save partner.", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleCustomField = async (p: AdminCustomPartner, field: "is_visible" | "show_on_landing" | "is_mou") => {
    const key = `custom-${p.id}-${field}`;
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

  const openCollegeLogoModal = (c: AdminOnboardedCollege) => {
    setCollegeLogoModal(c);
    setCollegeLogoFile(null);
    setCollegeWebsite("");
    setCollegeSummary("");
    setCollegeGalleryFiles([]);
    setCollegeLogoWide(false);
    setCollegeIsMou(false);
  };

  const saveCollegeLogo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collegeLogoModal || savingCollegeLogo) return;
    setSavingCollegeLogo(true);
    try {
      const fd = new FormData();
      if (collegeLogoFile) fd.append("logo", collegeLogoFile);
      if (collegeWebsite.trim()) fd.append("website", collegeWebsite.trim());
      if (collegeSummary.trim()) fd.append("collaboration_summary", collegeSummary.trim());
      for (const item of collegeGalleryFiles) {
        fd.append("gallery_photos[]", item.file);
        fd.append("gallery_captions[]", item.caption.trim());
      }
      fd.append("logo_wide", collegeLogoWide ? "1" : "0");
      fd.append("is_mou", collegeIsMou ? "1" : "0");
      const res = await api.postFormData<AdminPartnersResponse>(
        `/superadmin/campus-partners/colleges/${collegeLogoModal.id}/logo`,
        fd
      );
      setData(res);
      setCollegeLogoModal(null);
      triggerToast(`Updated logo & details for ${collegeLogoModal.name}.`);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not upload college logo.", "error");
    } finally {
      setSavingCollegeLogo(false);
    }
  };

  const deleteCustom = async (p: AdminCustomPartner) => {
    const ok = await confirmDialog({
      title: `Remove ${p.name}?`,
      message: "This removes the partner entry from the public /partners directory and landing marquee.",
      confirmLabel: "Remove Partner",
      tone: "danger",
    });
    if (!ok) return;

    setBusyId(`del-${p.id}`);
    try {
      const res = await api.delete<AdminPartnersResponse>(`/superadmin/campus-partners/${p.id}`);
      setData(res);
      triggerToast(`Removed ${p.name}.`);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to remove partner.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const toggleCollegePublic = async (col: AdminOnboardedCollege) => {
    const key = `col-${col.id}`;
    setBusyId(key);
    try {
      const res = await api.post<AdminPartnersResponse>(`/superadmin/campus-partners/colleges/${col.id}/toggle-visibility`, {
        show_as_public_partner: !col.show_as_public_partner,
      });
      setData(res);
      triggerToast(
        !col.show_as_public_partner
          ? `${col.name} is now visible on Public Partners.`
          : `${col.name} hidden from Public Partners.`
      );
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Could not toggle visibility.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const summary = data?.public_preview?.summary;
  const customPartners = data?.custom_partners ?? [];
  const onboarded = data?.onboarded_colleges ?? [];
  const activeWithStudents = onboarded.filter((c) => !c.is_linked_custom && c.eligible_by_students);
  const zeroStudentColleges = onboarded.filter((c) => !c.is_linked_custom && !c.eligible_by_students);

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-primary">
            <Globe className="h-5 w-5 text-accent-primary" />
            <span>Public Campus &amp; Placement Partners Showcase</span>
          </h2>
          <p className="mt-1 text-xs text-text-muted">
            Control which MoU universities and active onboarded colleges (automatically included when ≥ 1 student is imported) appear on the Landing Page marquee and <code className="font-mono text-primary">/partners</code>.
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
            <span>Add MoU / Partner College</span>
          </button>
        </div>
      </div>

      {/* Live Public Counters */}
      {summary && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-panel border border-border-subtle bg-surface p-4">
            <p className="text-3xs font-bold uppercase tracking-wider text-text-muted">Publicly Shown Total</p>
            <p className="mt-1 font-mono text-2xl font-black text-primary">{summary.total}</p>
          </div>
          <div className="rounded-panel border border-emerald-500/25 bg-emerald-500/[0.05] p-4">
            <p className="text-3xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">MoU Partners Live</p>
            <p className="mt-1 font-mono text-2xl font-black text-emerald-700 dark:text-emerald-300">{summary.mou_count}</p>
          </div>
          <div className="rounded-panel border border-indigo-500/25 bg-indigo-500/[0.05] p-4">
            <p className="text-3xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Active Student Campuses</p>
            <p className="mt-1 font-mono text-2xl font-black text-indigo-700 dark:text-indigo-300">{summary.active_campus_count}</p>
          </div>
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 rounded-panel border border-border-subtle bg-surface p-10 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading partner colleges...
        </div>
      ) : (
        <>
          {/* Section 1: Curated / MoU Partners */}
          <div className="space-y-3 rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
                  <Sparkles className="h-4 w-4 text-accent-primary" />
                  <span>Curated &amp; MoU Partner Colleges ({customPartners.length})</span>
                </h3>
                <p className="text-2xs text-text-muted">
                  Custom logos, MoU badges, and official website links controlled directly here.
                </p>
              </div>
            </div>

            <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
              {customPartners.map((p) => (
                <div key={p.id} className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-11 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 ring-1 ring-slate-900/10",
                        p.logo_url ? (p.logo_wide ? "w-20" : "w-11") : "w-11 bg-indigo-50"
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
                        {p.is_mou && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-2.5 w-2.5" /> MoU
                          </span>
                        )}
                        {!p.is_visible && (
                          <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                            Hidden
                          </span>
                        )}
                        {(p.gallery_photos?.length ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                            <Camera className="h-2.5 w-2.5" /> {p.gallery_photos!.length} photo{p.gallery_photos!.length === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-2xs text-text-muted">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {[p.city, p.state].filter(Boolean).join(", ") || p.address || "India"}
                        </span>
                        {p.website && <span className="font-mono text-accent-primary">{p.website}</span>}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === `custom-${p.id}-show_on_landing`}
                      onClick={() => void toggleCustomField(p, "show_on_landing")}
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
                      disabled={busyId === `custom-${p.id}-is_visible`}
                      onClick={() => void toggleCustomField(p, "is_visible")}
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
                      onClick={() => void deleteCustom(p)}
                      aria-label={`Remove ${p.name}`}
                      className="rounded-control border border-rose-500/20 bg-rose-500/[0.06] p-1.5 text-rose-600 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 2: Auto-Synced Onboarded Colleges (>= 1 Student Imported) */}
          <div className="space-y-3 rounded-panel border border-border-subtle bg-surface p-5 shadow-subtle">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
                <Building2 className="h-4 w-4 text-accent-primary" />
                <span>Onboarded Colleges with Students on AptRun ({activeWithStudents.length})</span>
              </h3>
              <p className="text-2xs text-text-muted">
                Any onboarded college with <strong>at least 1 imported student</strong> automatically appears on Public Partners unless you toggle it off here. Colleges with <strong>0 students</strong> remain hidden automatically.
              </p>
            </div>

            {activeWithStudents.length === 0 ? (
              <p className="rounded-xl border border-border-subtle bg-elevated/40 p-4 text-xs text-text-muted">
                No additional unlinked onboarded colleges currently have imported students.
              </p>
            ) : (
              <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
                {activeWithStudents.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 font-mono text-2xs font-black text-accent-primary">
                        {campusMonogram(c.name, c.short_code)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-primary">{c.name}</p>
                        <p className="mt-0.5 flex items-center gap-2 text-2xs text-text-muted">
                          <span>{[c.city, c.state].filter(Boolean).join(", ") || "India"}</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-accent-primary">
                            <Users className="h-3 w-3" /> {c.students_count} students
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openCollegeLogoModal(c)}
                        className="inline-flex items-center gap-1.5 rounded-control border border-border-strong bg-elevated px-3 py-1.5 text-2xs font-bold text-primary transition-colors hover:border-accent-primary hover:text-accent-primary"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Logo / Site &amp; Photos</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === `col-${c.id}`}
                        onClick={() => void toggleCollegePublic(c)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-control border px-3 py-1.5 text-2xs font-bold transition-colors",
                          c.show_as_public_partner
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
                        )}
                      >
                        {c.show_as_public_partner ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        <span>{c.show_as_public_partner ? "Shown in Public Partners" : "Hidden by SuperAdmin"}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {zeroStudentColleges.length > 0 && (
              <details className="rounded-xl border border-border-subtle bg-elevated/30 px-4 py-2.5 text-xs">
                <summary className="cursor-pointer font-semibold text-text-secondary">
                  {zeroStudentColleges.length} onboarded college(s) with 0 students imported (auto-hidden)
                </summary>
                <ul className="mt-2 space-y-1.5 text-2xs text-text-muted">
                  {zeroStudentColleges.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {c.name} {c.city ? `(${c.city})` : ""} — 0 students imported yet
                      </span>
                      <button
                        type="button"
                        onClick={() => openCollegeLogoModal(c)}
                        className="inline-flex items-center gap-1 rounded border border-border-subtle bg-surface px-2 py-0.5 text-[10px] font-bold text-primary hover:border-accent-primary hover:text-accent-primary"
                      >
                        <Upload className="h-2.5 w-2.5" /> Upload Logo
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </>
      )}

      {/* Exact AI Size Spec Info Banner (always visible inside Modal too) */}
      {collegeLogoModal && (
        <Modal
          onClose={() => setCollegeLogoModal(null)}
          title={`Upload Logo — ${collegeLogoModal.name}`}
          subtitle="Sets the college's logo & website for /partners and the landing marquee."
          icon={Upload}
          size="md"
        >
          <form onSubmit={saveCollegeLogo} className="space-y-4 p-5">
            <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3 text-2xs text-primary space-y-1">
              <p className="font-bold text-accent-primary">Exact Recommended Logo Size (for AI resize / designer)</p>
              <p>
                • <strong>Square Crest / Emblem (Default):</strong> <code className="font-mono font-bold">512 × 512 px</code> (1:1), PNG with transparent or pure white (<code className="font-mono">#FFFFFF</code>) background, ~10% inner margin.
              </p>
              <p>
                • <strong>Wide Wordmark (Horizontal text logo):</strong> <code className="font-mono font-bold">600 × 240 px</code> (2.5:1), PNG/WEBP, check &ldquo;Wide Wordmark&rdquo; below.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-2xs font-bold text-text-secondary">Logo Image (PNG/JPG/WEBP/SVG, max 2 MB)</label>
              <label className="flex cursor-pointer items-center gap-2 rounded-control border border-dashed border-border-strong bg-elevated/60 px-3 py-2.5 text-xs text-text-secondary hover:border-accent-primary hover:text-primary">
                <Upload className="h-3.5 w-3.5" />
                <span className="truncate">{collegeLogoFile ? collegeLogoFile.name : "Choose resized logo file…"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => setCollegeLogoFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div>
              <label className="mb-1 block text-2xs font-bold text-text-secondary">Official College Website URL (optional)</label>
              <input
                type="url"
                value={collegeWebsite}
                onChange={(e) => setCollegeWebsite(e.target.value)}
                placeholder="https://www.college.edu.in/"
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>

            <div>
              <label className="mb-1 block text-2xs font-bold text-text-secondary">Collaboration Highlights / Details (optional)</label>
              <textarea
                rows={2}
                value={collegeSummary}
                onChange={(e) => setCollegeSummary(e.target.value)}
                placeholder="e.g. MoU signed for proctored campus drives, coding bootcamps & Launchpad 2026..."
                className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
              />
            </div>

            <div>
              <label className="mb-1 block text-2xs font-bold text-text-secondary">
                Team &amp; Campus Collaboration Photos (optional, auto-slides every 3s on /partners)
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-control border border-dashed border-border-strong bg-elevated/60 px-3 py-2.5 text-xs text-text-secondary hover:border-accent-primary hover:text-primary">
                <Camera className="h-3.5 w-3.5" />
                <span className="truncate">
                  {collegeGalleryFiles.length > 0
                    ? `${collegeGalleryFiles.length} photo(s) selected`
                    : "Choose campus visit / team photos (PNG/JPG/WEBP)…"}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const picked = Array.from(e.target.files ?? []).map((file) => ({ file, caption: "" }));
                    if (picked.length > 0) setCollegeGalleryFiles((prev) => [...prev, ...picked]);
                  }}
                />
              </label>
              {collegeGalleryFiles.length > 0 && (
                <div className="mt-2 space-y-1.5 max-h-32 overflow-y-auto">
                  {collegeGalleryFiles.map((item, idx) => (
                    <div key={`${item.file.name}-${idx}`} className="flex items-center gap-2 rounded-control border border-border-subtle bg-elevated/40 px-2.5 py-1.5 text-2xs">
                      <span className="max-w-[130px] truncate font-semibold text-primary">{item.file.name}</span>
                      <input
                        type="text"
                        value={item.caption}
                        onChange={(e) =>
                          setCollegeGalleryFiles((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, caption: e.target.value } : row))
                          )
                        }
                        placeholder="Photo caption (e.g. MoU Signing)"
                        className="min-w-0 flex-1 rounded border border-border-subtle bg-surface px-2 py-1 text-3xs text-primary outline-none focus:border-accent-primary"
                      />
                      <button
                        type="button"
                        onClick={() => setCollegeGalleryFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-text-muted hover:text-status-danger"
                        aria-label="Remove queued photo"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-primary">
                <input
                  type="checkbox"
                  checked={collegeLogoWide}
                  onChange={(e) => setCollegeLogoWide(e.target.checked)}
                />
                <span>Wide Wordmark (600 × 240 px)</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-primary">
                <input
                  type="checkbox"
                  checked={collegeIsMou}
                  onChange={(e) => setCollegeIsMou(e.target.checked)}
                />
                <span>Mark as Associate / MoU Partner</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
              <button
                type="button"
                onClick={() => setCollegeLogoModal(null)}
                className="rounded-control border border-border-subtle bg-elevated px-4 py-2 text-xs font-bold text-text-secondary hover:text-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCollegeLogo || (!collegeLogoFile && !collegeWebsite.trim() && !collegeSummary.trim() && collegeGalleryFiles.length === 0)}
                className="inline-flex items-center gap-1.5 rounded-control bg-accent-primary px-4 py-2 text-xs font-bold text-white shadow-subtle hover:bg-accent-primary-hover disabled:opacity-50"
              >
                {savingCollegeLogo && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Logo</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <Modal
          onClose={() => setModalOpen(false)}
          title={editing ? `Edit Partner — ${editing.name}` : "Add MoU / Public Partner College"}
          subtitle="Appears on the Landing Page marquee and /partners directory when Visible is enabled."
          icon={Building2}
          size="lg"
        >
          <form onSubmit={savePartner} className="space-y-3.5 p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-2xs font-bold text-text-secondary">College / University Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. PDEA's College of Engineering"
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div>
                <label className="mb-1 block text-2xs font-bold text-text-secondary">Short Code / Acronym</label>
                <input
                  value={form.short_code}
                  onChange={(e) => setForm((f) => ({ ...f, short_code: e.target.value }))}
                  placeholder="e.g. PDEA"
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div>
                <label className="mb-1 block text-2xs font-bold text-text-secondary">Link Onboarded College (optional)</label>
                <select
                  value={form.college_id}
                  onChange={(e) => setForm((f) => ({ ...f, college_id: e.target.value }))}
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                >
                  <option value="">— Standalone / MoU only —</option>
                  {onboarded.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.students_count} students)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-2xs font-bold text-text-secondary">City</label>
                <input
                  value={form.city}
                  onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                  placeholder="e.g. Pune"
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div>
                <label className="mb-1 block text-2xs font-bold text-text-secondary">State</label>
                <input
                  value={form.state}
                  onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                  placeholder="e.g. Maharashtra"
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-2xs font-bold text-text-secondary">Full Campus Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="Campus address displayed on /partners card"
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-2xs font-bold text-text-secondary">Collaboration Highlights / Details</label>
                <textarea
                  rows={2}
                  value={form.collaboration_summary}
                  onChange={(e) => setForm((f) => ({ ...f, collaboration_summary: e.target.value }))}
                  placeholder="e.g. Official MoU campus partner for coding assessments, Launchpad 2026 & placement drives."
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-2xs font-bold text-text-secondary">Official College Website URL</label>
                <input
                  type="url"
                  value={form.website}
                  onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                  placeholder="https://www.college.edu.in/"
                  className="w-full rounded-control border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-accent-primary"
                />
              </div>

              <div className="sm:col-span-2 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3 text-2xs text-primary space-y-1">
                <p className="font-bold text-accent-primary">Exact Recommended Logo Size (for AI resize)</p>
                <p>
                  • <strong>Square Crest / Emblem:</strong> <code className="font-mono font-bold">512 × 512 px</code> (1:1), PNG with transparent or <code className="font-mono">#FFFFFF</code> background, 10% safe padding.
                </p>
                <p>
                  • <strong>Wide Wordmark:</strong> <code className="font-mono font-bold">600 × 240 px</code> (2.5:1), PNG/WEBP, check &ldquo;Wide Wordmark Logo&rdquo; below.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-2xs font-bold text-text-secondary">Logo Image Upload (PNG/SVG/WEBP)</label>
                <label className="flex cursor-pointer items-center gap-2 rounded-control border border-dashed border-border-strong bg-elevated/60 px-3 py-2 text-xs text-text-secondary hover:border-accent-primary hover:text-primary">
                  <Upload className="h-3.5 w-3.5" />
                  <span className="truncate">{logoFile ? logoFile.name : "Choose logo file…"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                  />
                </label>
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

              <div className="sm:col-span-2 rounded-xl border border-border-subtle bg-elevated/35 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-2xs font-bold text-primary">
                      <Camera className="h-3.5 w-3.5 text-accent-primary" />
                      <span>College-Wise Team &amp; Collaboration Photos ({retainedPhotos.length + newGalleryFiles.length})</span>
                    </p>
                    <p className="text-[10px] text-text-muted">
                      Photos uploaded here automatically slide every ~2.8 seconds on that college&apos;s card on /partners.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-accent-primary/40 bg-accent-primary/10 px-3 py-1.5 text-2xs font-bold text-accent-primary hover:bg-accent-primary/20">
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Photos</span>
                    <input
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const picked = Array.from(e.target.files ?? []).map((file) => ({ file, caption: "" }));
                        if (picked.length > 0) setNewGalleryFiles((prev) => [...prev, ...picked]);
                      }}
                    />
                  </label>
                </div>

                {(retainedPhotos.length > 0 || newGalleryFiles.length > 0) && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {retainedPhotos.map((photo, idx) => (
                      <div key={`${photo.url}-${idx}`} className="flex items-center gap-2 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-2xs">
                        {resolvePartnerLogoSrc(photo.url) && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={resolvePartnerLogoSrc(photo.url)!} alt="" className="h-7 w-10 rounded object-cover shrink-0 border border-border-subtle" />
                        )}
                        <input
                          type="text"
                          value={photo.caption ?? ""}
                          onChange={(e) =>
                            setRetainedPhotos((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, caption: e.target.value } : row))
                            )
                          }
                          placeholder="Photo caption (e.g. AptRun Team Campus Visit)"
                          className="min-w-0 flex-1 rounded border border-border-subtle bg-elevated px-2 py-1 text-3xs text-primary outline-none focus:border-accent-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setRetainedPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-text-muted hover:text-status-danger"
                          aria-label="Remove existing photo"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    {newGalleryFiles.map((item, idx) => (
                      <div key={`${item.file.name}-${idx}`} className="flex items-center gap-2 rounded-control border border-indigo-500/30 bg-indigo-500/[0.06] px-2.5 py-1.5 text-2xs">
                        <span className="max-w-[120px] truncate font-bold text-indigo-700 dark:text-indigo-300">New: {item.file.name}</span>
                        <input
                          type="text"
                          value={item.caption}
                          onChange={(e) =>
                            setNewGalleryFiles((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, caption: e.target.value } : row))
                            )
                          }
                          placeholder="Photo caption (optional)"
                          className="min-w-0 flex-1 rounded border border-border-subtle bg-surface px-2 py-1 text-3xs text-primary outline-none focus:border-accent-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setNewGalleryFiles((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-text-muted hover:text-status-danger"
                          aria-label="Remove new photo"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-primary">
                <input
                  type="checkbox"
                  checked={form.is_mou}
                  onChange={(e) => setForm((f) => ({ ...f, is_mou: e.target.checked }))}
                />
                <span>MoU Signed Partner</span>
              </label>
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
                <span>{editing ? "Save Changes" : "Add Partner"}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
