"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Camera, Loader2, ShieldAlert, Smartphone, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type {
  LaunchpadProctoringPhotoItem,
  LaunchpadStudentProctoringPayload,
  LaunchpadTrack,
} from "@/types/collegeAssessment";

interface Props {
  programSlug: string;
  track: LaunchpadTrack;
  studentId: number;
}

export function LaunchpadStudentProctoringGallery({ programSlug, track, studentId }: Props) {
  const [data, setData] = useState<LaunchpadStudentProctoringPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assessmentFilter, setAssessmentFilter] = useState<"all" | "1" | "2" | "3">("all");
  const [roundFilter, setRoundFilter] = useState<"all" | "soft_skills" | "coding" | "interview">("all");
  const [cameraFilter, setCameraFilter] = useState<"all" | "back_phone" | "front_webcam" | "suspicious">("all");

  const [photoUrls, setPhotoUrls] = useState<Record<number, string>>({});
  const [lightboxPhoto, setLightboxPhoto] = useState<LaunchpadProctoringPhotoItem | null>(null);
  const createdUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    createdUrlsRef.current = [];
    setPhotoUrls({});
    setLightboxPhoto(null);
    setAssessmentFilter("all");
    setRoundFilter("all");
    setCameraFilter("all");

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await api.get<LaunchpadStudentProctoringPayload>(
          `/superadmin/launchpad-programs/${encodeURIComponent(programSlug)}/students/${studentId}/proctoring`
        );
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) {
          setData(null);
          setError(err instanceof ApiError ? err.message : "Could not load proctoring photos.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
      createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      createdUrlsRef.current = [];
    };
  }, [programSlug, studentId]);

  const filteredPhotos = useMemo(() => {
    const all = data?.photos ?? [];
    return all.filter((p) => {
      if (assessmentFilter !== "all" && String(p.assessment_number ?? "") !== assessmentFilter) {
        return false;
      }
      if (roundFilter !== "all" && p.round !== roundFilter) {
        return false;
      }
      if (cameraFilter === "back_phone" && p.camera_source !== "back_phone") {
        return false;
      }
      if (cameraFilter === "front_webcam" && p.camera_source !== "front_webcam") {
        return false;
      }
      if (cameraFilter === "suspicious" && p.capture_trigger !== "suspicious") {
        return false;
      }
      return true;
    });
  }, [data, assessmentFilter, roundFilter, cameraFilter]);

  useEffect(() => {
    if (filteredPhotos.length === 0) return;
    let cancelled = false;

    const loadVisibleImages = async () => {
      for (const item of filteredPhotos.slice(0, 60)) {
        if (cancelled) return;
        if (photoUrls[item.id]) continue;
        try {
          const blob = await api.getFile(`/superadmin/launchpad-programs/proctoring/photos/${item.id}`);
          const url = URL.createObjectURL(blob);
          createdUrlsRef.current.push(url);
          if (!cancelled) {
            setPhotoUrls((prev) => ({ ...prev, [item.id]: url }));
          }
        } catch {
          if (!cancelled) {
            setPhotoUrls((prev) => ({ ...prev, [item.id]: "gone" }));
          }
        }
      }
    };

    void loadVisibleImages();
    return () => {
      cancelled = true;
    };
    // Intentionally omit photoUrls so sequential cache fill doesn't re-trigger loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredPhotos]);

  if (loading) {
    return (
      <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-5 flex items-center gap-2.5 text-xs text-text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
        Loading dual-camera proctoring evidence across Assessments 1–3...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700">
        {error}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="rounded-xl border border-border-subtle bg-surface-muted/20 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h5 className="text-xs font-extrabold text-primary flex items-center gap-1.5">
            <Camera className="h-4 w-4 text-indigo-500" />
            Dual-Camera Proctoring Photos & Audit (Front Webcam + Back Phone)
          </h5>
          <p className="text-[11px] text-text-muted">
            All scheduled & suspicious captures saved across Assessment 1, 2 & 3 (30-day Vault retention).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-pill bg-indigo-500/10 px-2.5 py-1 text-indigo-600">
            <Camera className="h-3 w-3" /> Front: {data.totals.front_photos}
          </span>
          <span className="inline-flex items-center gap-1 rounded-pill bg-sky-500/10 px-2.5 py-1 text-sky-600">
            <Smartphone className="h-3 w-3" /> Back Phone: {data.totals.back_photos}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-pill px-2.5 py-1",
              data.totals.suspicious_photos > 0
                ? "bg-rose-500/15 text-rose-700"
                : "bg-surface-muted text-text-muted"
            )}
          >
            <AlertTriangle className="h-3 w-3" /> Suspicious: {data.totals.suspicious_photos}
          </span>
        </div>
      </div>

      {/* Round-by-Round Camera & Violation Matrix */}
      <div className="grid gap-2 md:grid-cols-3">
        {data.assessments.map((slot) => (
          <div key={slot.number} className="rounded-lg border border-border-subtle bg-surface p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-primary">
              <span>Assessment {slot.number} · Set {slot.set}</span>
              <span className="text-[10px] font-normal text-text-muted capitalize">
                {slot.status.replace("_", " ")}
              </span>
            </div>
            <div className="space-y-1">
              {slot.rounds
                .filter((r) => r.enabled || r.front_photos > 0 || r.back_photos > 0)
                .map((r) => (
                  <div
                    key={r.key}
                    className="flex items-center justify-between gap-2 text-[10px] text-text-secondary border-t border-border-subtle/50 pt-1"
                  >
                    <span className="font-semibold text-primary flex items-center gap-1">
                      {r.label}
                      {r.locked && <ShieldAlert className="h-3 w-3 text-rose-600" />}
                    </span>
                    <span className="font-mono text-[10px]">
                      F:{r.front_photos} · B:{r.back_photos}
                      {r.violations_count > 0 ? (
                        <span className="ml-1 font-bold text-rose-600">· V:{r.violations_count}</span>
                      ) : null}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          aria-label="Filter by assessment"
          value={assessmentFilter}
          onChange={(e) => setAssessmentFilter(e.target.value as "all" | "1" | "2" | "3")}
          className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary"
        >
          <option value="all">All Assessments</option>
          <option value="1">Assessment 1</option>
          <option value="2">Assessment 2</option>
          <option value="3">Assessment 3</option>
        </select>

        <select
          aria-label="Filter by round"
          value={roundFilter}
          onChange={(e) => setRoundFilter(e.target.value as "all" | "soft_skills" | "coding" | "interview")}
          className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary"
        >
          <option value="all">All Rounds</option>
          <option value="soft_skills">Soft Skills</option>
          {track === "tech" && <option value="coding">Coding Round</option>}
          <option value="interview">AI Interview</option>
        </select>

        <select
          aria-label="Filter by camera source"
          value={cameraFilter}
          onChange={(e) =>
            setCameraFilter(e.target.value as "all" | "back_phone" | "front_webcam" | "suspicious")
          }
          className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary"
        >
          <option value="all">Front + Back Cameras</option>
          <option value="back_phone">Back Phone Only</option>
          <option value="front_webcam">Front Webcam Only</option>
          <option value="suspicious">Suspicious Captures Only</option>
        </select>

        <span className="ml-auto text-[11px] text-text-muted">
          Showing {filteredPhotos.length} photo(s)
        </span>
      </div>

      {/* Photo Grid */}
      {filteredPhotos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-subtle bg-surface p-6 text-center text-xs text-text-muted">
          No proctoring photos match the current filters yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {filteredPhotos.map((photo) => {
            const url = photoUrls[photo.id];
            const isBack = photo.camera_source === "back_phone";
            const isSuspicious = photo.capture_trigger === "suspicious";
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxPhoto(photo)}
                className={cn(
                  "group overflow-hidden rounded-lg border text-left transition hover:shadow-md bg-surface",
                  isSuspicious ? "border-rose-500/50" : "border-border-subtle"
                )}
              >
                <div className="relative aspect-[4/3] w-full bg-surface-muted flex items-center justify-center overflow-hidden">
                  {url && url !== "gone" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={url}
                      alt={`Assessment ${photo.assessment_number ?? ""} ${photo.round_label} ${isBack ? "Back Phone" : "Front Webcam"}`}
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                  ) : url === "gone" ? (
                    <span className="text-[10px] text-text-muted">Expired / Removed</span>
                  ) : (
                    <Loader2 className="h-4 w-4 animate-spin text-text-muted" />
                  )}

                  <span
                    className={cn(
                      "absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold text-white",
                      isBack ? "bg-sky-600/90" : "bg-indigo-600/90"
                    )}
                  >
                    {isBack ? "BACK PHONE" : "FRONT CAM"}
                  </span>

                  {isSuspicious && (
                    <span className="absolute right-1.5 top-1.5 rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                      SUSPICIOUS
                    </span>
                  )}
                </div>

                <div className="p-2 space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] font-bold text-primary">
                    <span>
                      {photo.assessment_number ? `A${photo.assessment_number}` : "Assessment"} · {photo.round_label}
                    </span>
                  </div>
                  <div className="text-[10px] text-text-muted truncate">
                    {photo.suspicious_reason
                      ? photo.suspicious_reason.replace(/_/g, " ")
                      : photo.captured_at
                        ? new Date(photo.captured_at).toLocaleString()
                        : "Scheduled capture"}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-panel border border-border-subtle bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
              <div>
                <div className="text-sm font-bold text-primary">
                  Assessment {lightboxPhoto.assessment_number ?? "—"} · {lightboxPhoto.round_label} ·{" "}
                  {lightboxPhoto.camera_source === "back_phone" ? "Back-Side Phone Camera" : "Front Webcam"}
                </div>
                <div className="text-xs text-text-muted">
                  {lightboxPhoto.captured_at ? new Date(lightboxPhoto.captured_at).toLocaleString() : ""}
                  {lightboxPhoto.suspicious_reason ? ` · Trigger: ${lightboxPhoto.suspicious_reason.replace(/_/g, " ")}` : " · Scheduled"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="rounded-lg p-1 text-text-muted hover:bg-surface-hover"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              {photoUrls[lightboxPhoto.id] && photoUrls[lightboxPhoto.id] !== "gone" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoUrls[lightboxPhoto.id]}
                  alt="Full proctoring capture"
                  className="max-h-[75vh] w-auto object-contain"
                />
              ) : (
                <div className="p-12 text-xs text-white/70">Image preview unavailable</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
