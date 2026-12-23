"use client";
import { SessionLoader } from "@/components/ui/SessionLoader";

import { useCallback, useEffect, useState } from "react";
import { Layers, Plus, Loader2, Trash2, ClipboardList, Users } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccessDeniedNotice } from "@/components/admin/AccessDeniedNotice";
import { DriveVisibilityPanel } from "@/components/admin/contests/DriveVisibilityPanel";
import { RoleTemplateModal } from "@/components/dashboard/interviews/RoleTemplateModal";
import { CreateInterviewTrackModal } from "@/components/dashboard/interviews/CreateInterviewTrackModal";
import { ReviewSessionsModal } from "@/components/dashboard/interviews/ReviewSessionsModal";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { userCanEdit, userHasPermission } from "@/lib/auth";
import { ReadOnlyBanner } from "@/components/admin/ReadOnlyBanner";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { InterviewRoleTemplate, InterviewTrackSummary, TrackRound } from "@/types/interviewTrack";
import { Modal } from "@/components/ui/Modal";
import { useToast, type ToastTrigger } from "@/lib/toast";
import { confirmDialog } from "@/lib/dialogs";

const TRACKS_PATH = "/admin/interview-tracks";
const TEMPLATES_PATH = "/admin/interview-role-templates";
const INTERVIEWS_PATH = "/admin/interviews";

const STATUS_COLOR: Record<string, string> = {
  draft: "bg-elevated text-text-muted",
  published: "bg-status-success/15 text-status-success",
  cancelled: "bg-status-danger/15 text-status-danger",
};

/**
 * Ops's "Final Interview" surface: reusable Role Templates (60/40-style
 * category weighting per round) and the 3-round Interview Tracks built from
 * them. Each round is a plain Interview under the hood — question
 * generation and candidate review reuse the existing, unchanged
 * GenerateQuestionsPanel/ReviewSessionsModal.
 */
export default function AdminInterviewTracksPage() {
  const { status, user } = useAuthGuard(["admin_internal", "superadmin"]);
  const hasAccess = userHasPermission(user, "interviews");
  const canEdit = userCanEdit(user, "interviews");

  const [templates, setTemplates] = useState<InterviewRoleTemplate[]>([]);
  const [tracks, setTracks] = useState<InterviewTrackSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<InterviewRoleTemplate | null>(null);
  const [showCreateTrack, setShowCreateTrack] = useState(false);
  const [visibilityTrack, setVisibilityTrack] = useState<InterviewTrackSummary | null>(null);
  const [reviewingRound, setReviewingRound] = useState<{ track: InterviewTrackSummary; round: TrackRound } | null>(null);

  const triggerToast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [templatesRes, tracksRes] = await Promise.all([
        api.get<{ templates: InterviewRoleTemplate[] }>(TEMPLATES_PATH),
        api.get<{ tracks: InterviewTrackSummary[] }>(TRACKS_PATH),
      ]);
      setTemplates(templatesRes.templates);
      setTracks(tracksRes.tracks);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load Final Interview data.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "ready" && hasAccess) load();
  }, [status, hasAccess, load]);

  if (status !== "ready") return <SessionLoader />;

  if (!hasAccess) {
    return (
      <DashboardShell role="admin_internal" title="Final Interviews">
        <AccessDeniedNotice section="Final Interviews" />
      </DashboardShell>
    );
  }

  const handlePublishTrack = async (track: InterviewTrackSummary) => {
    try {
      await api.post(`${TRACKS_PATH}/${track.slug}`, { status: "published" });
      triggerToast(`"${track.title}" published — all 3 rounds are live.`);
      load();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to publish this track.", "error");
    }
  };

  const handleDeleteTrack = async (track: InterviewTrackSummary) => {
    if (!(await confirmDialog({ title: `Delete "${track.title}"?`, message: "This can't be undone.", tone: "danger", confirmLabel: "Delete" }))) return;
    try {
      await api.delete(`${TRACKS_PATH}/${track.slug}`);
      triggerToast(`"${track.title}" deleted.`);
      load();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to delete this track.", "error");
    }
  };

  return (
    <DashboardShell
      role="admin_internal"
      title="Final Interviews"
      subtitle="Reusable role templates and the 3-round Interview Tracks built from them."
    >
      {!canEdit && <ReadOnlyBanner section="Final Interviews" />}
      {loading ? (
        <div className="p-10 flex items-center justify-center gap-2 text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading...
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-accent-primary" />
                Role Templates
              </h2>
              {canEdit && (
                <button
                  onClick={() => {
                    setEditingTemplate(null);
                    setShowTemplateModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-bold text-text-secondary hover:text-primary transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Template
                </button>
              )}
            </div>

            {templates.length === 0 ? (
              <div className="p-6 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
                No role templates yet — create one to start building Final Interviews.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      if (!canEdit) return;
                      setEditingTemplate(t);
                      setShowTemplateModal(true);
                    }}
                    className={cn(
                      "text-left p-3.5 rounded-panel bg-surface border border-border-subtle shadow-subtle transition-colors",
                      canEdit ? "hover:border-accent-primary/40" : "cursor-default"
                    )}
                  >
                    <div className="text-xs font-bold text-primary">{t.name}</div>
                    {t.discipline && <span className="mr-1.5 rounded border border-sky-500/25 bg-sky-500/10 px-1 py-px text-3xs font-bold uppercase text-sky-600 dark:text-sky-300">{t.discipline}</span>}
                    {t.tech_stack_tags && t.tech_stack_tags.length > 0 && (
                      <div className="text-3xs text-text-muted mt-0.5">{t.tech_stack_tags.join(" · ")}</div>
                    )}
                    <div className="text-3xs text-text-secondary mt-1.5 space-y-0.5">
                      {t.rounds_config.map((r) => (
                        <div key={r.round_number}>
                          R{r.round_number} {r.round_name}: {r.question_count}q, qualifying {r.qualifying_score_percent}%
                        </div>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                <Layers className="w-4 h-4 text-accent-primary" />
                Interview Tracks
              </h2>
              {canEdit && (
                <button
                  onClick={() => setShowCreateTrack(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-2xs font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Final Interview
                </button>
              )}
            </div>

            {tracks.length === 0 ? (
              <div className="p-6 text-center text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
                No Interview Tracks yet.
              </div>
            ) : (
              <div className="space-y-3">
                {tracks.map((track) => (
                  <div key={track.id} className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-3">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-primary">{track.title}</span>
                        <span className={cn("px-1.5 py-0.5 text-3xs font-bold uppercase rounded", STATUS_COLOR[track.status])}>{track.status}</span>
                        {track.role_template && <span className="text-3xs text-text-muted">{track.role_template.name}</span>}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-2 shrink-0">
                          {track.track_type === "company" && (
                            <button
                              onClick={() => setVisibilityTrack(track)}
                              className="px-2.5 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-3xs font-bold text-text-secondary hover:text-primary transition-colors"
                            >
                              Manage Visibility
                            </button>
                          )}
                          {track.status === "draft" && (
                            <button
                              onClick={() => handlePublishTrack(track)}
                              className="px-2.5 py-1.5 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-3xs font-bold transition-colors"
                            >
                              Publish
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteTrack(track)}
                            title="Delete track"
                            className="p-1.5 rounded-control bg-elevated hover:bg-status-danger/10 border border-border-subtle hover:border-status-danger/30 text-text-muted hover:text-status-danger transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(track.rounds ?? [])
                        .slice()
                        .sort((a, b) => a.round_number - b.round_number)
                        .map((round) => (
                          <div key={round.id} className="p-2.5 rounded-control bg-elevated/60 border border-border-subtle space-y-1.5">
                            <div className="text-2xs font-bold text-primary">
                              R{round.round_number} — {round.round_name}
                            </div>
                            <div className="text-3xs text-text-muted">
                              {round.sessions_count ?? 0} candidate{round.sessions_count === 1 ? "" : "s"} · qualifying {round.qualifying_score_percent}%
                            </div>
                            {canEdit && (
                              <button
                                onClick={() => setReviewingRound({ track, round })}
                                className="flex items-center gap-1 text-3xs font-semibold text-accent-primary hover:underline"
                              >
                                <Users className="w-3 h-3" />
                                Review Candidates
                              </button>
                            )}
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {showTemplateModal && (
        <RoleTemplateModal
          basePath={TEMPLATES_PATH}
          template={editingTemplate ?? undefined}
          onClose={() => setShowTemplateModal(false)}
          onSaved={() => {
            setShowTemplateModal(false);
            load();
          }}
          onToast={triggerToast}
        />
      )}

      {showCreateTrack && (
        <CreateInterviewTrackModal
          role="admin"
          tracksBasePath={TRACKS_PATH}
          templatesBasePath={TEMPLATES_PATH}
          interviewsBasePath={INTERVIEWS_PATH}
          onClose={() => setShowCreateTrack(false)}
          onDone={() => {
            setShowCreateTrack(false);
            load();
          }}
          onToast={triggerToast}
        />
      )}

      {visibilityTrack?.placement_drive && (
        <ManageTrackVisibilityModal
          track={visibilityTrack}
          onClose={() => {
            setVisibilityTrack(null);
            load();
          }}
          onToast={triggerToast}
        />
      )}

      {reviewingRound && (
        <ReviewSessionsModal
          basePath={INTERVIEWS_PATH}
          listEndpoint="sessions"
          interviewSlug={reviewingRound.round.slug}
          interviewTitle={`${reviewingRound.track.title} — R${reviewingRound.round.round_number} ${reviewingRound.round.round_name}`}
          onClose={() => setReviewingRound(null)}
        />
      )}
    </DashboardShell>
  );
}

function ManageTrackVisibilityModal({
  track,
  onClose,
  onToast,
}: {
  track: InterviewTrackSummary;
  onClose: () => void;
  onToast: ToastTrigger;
}) {
  const [selectedCollegeIds, setSelectedCollegeIds] = useState<number[]>(track.college_ids ?? []);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.post(`${TRACKS_PATH}/${track.slug}/colleges`, { college_ids: selectedCollegeIds });
      onToast("College targeting updated.");
      onClose();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : "Failed to save college targeting.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="College Visibility"
      subtitle={track.title}
      size="md"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-control border border-border-subtle text-text-muted hover:text-primary transition-colors">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white font-bold transition-colors disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Targeting"}
          </button>
        </>
      }
    >
        <DriveVisibilityPanel
          driveId={track.placement_drive!.id}
          onToast={onToast}
          targeting={{ selectedIds: selectedCollegeIds, onChange: setSelectedCollegeIds }}
        />
    </Modal>
  );
}
