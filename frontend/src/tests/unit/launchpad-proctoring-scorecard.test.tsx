import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import React from "react";
import { LaunchpadStudentProctoringGallery } from "@/components/admin/superadmin/LaunchpadStudentProctoringGallery";
import type { LaunchpadStudentProctoringPayload } from "@/types/collegeAssessment";

const mockGet = vi.fn();
const mockGetFile = vi.fn();

vi.mock("@/lib/api", () => ({
  API_URL: "http://127.0.0.1:8000/api",
  ApiError: class ApiError extends Error {
    status: number;
    code?: string;
    constructor(message: string, status = 500, code?: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    getFile: (...args: unknown[]) => mockGetFile(...args),
  },
}));

const samplePayload: LaunchpadStudentProctoringPayload = {
  student: { id: 42, name: "Aarav Sharma", email: "aarav@example.com" },
  totals: { front_photos: 3, back_photos: 3, suspicious_photos: 1, total_photos: 6 },
  assessments: [
    {
      number: 1,
      set: 2,
      status: "completed",
      blocked_by_proctoring: false,
      overall_score_percent: 82.5,
      rounds: [
        {
          key: "soft_skills",
          label: "Soft Skills",
          enabled: true,
          score_percent: 80,
          front_photos: 1,
          back_photos: 1,
          suspicious_photos: 0,
          violations_count: 0,
          locked: false,
          locked_reason: null,
        },
        {
          key: "coding",
          label: "Coding Round",
          enabled: true,
          score_percent: 85,
          front_photos: 1,
          back_photos: 1,
          suspicious_photos: 1,
          violations_count: 1,
          locked: false,
          locked_reason: null,
        },
        {
          key: "interview",
          label: "AI Interview",
          enabled: true,
          score_percent: 82.5,
          front_photos: 1,
          back_photos: 1,
          suspicious_photos: 0,
          violations_count: 0,
          locked: false,
          locked_reason: null,
        },
      ],
    },
    {
      number: 2,
      set: 3,
      status: "assigned",
      blocked_by_proctoring: false,
      overall_score_percent: null,
      rounds: [],
    },
    {
      number: 3,
      set: 1,
      status: "assigned",
      blocked_by_proctoring: false,
      overall_score_percent: null,
      rounds: [],
    },
  ],
  photos: [
    {
      id: 101,
      assessment_number: 1,
      round: "soft_skills",
      round_label: "Soft Skills",
      camera_source: "front_webcam",
      capture_trigger: "scheduled",
      suspicious_reason: null,
      slot_index: 1,
      width: 480,
      height: 360,
      size_bytes: 12000,
      captured_at: "2026-12-21T10:00:00Z",
    },
    {
      id: 102,
      assessment_number: 1,
      round: "soft_skills",
      round_label: "Soft Skills",
      camera_source: "back_phone",
      capture_trigger: "scheduled",
      suspicious_reason: null,
      slot_index: 1,
      width: 640,
      height: 480,
      size_bytes: 18000,
      captured_at: "2026-12-21T10:00:05Z",
    },
    {
      id: 103,
      assessment_number: 1,
      round: "coding",
      round_label: "Coding Round",
      camera_source: "back_phone",
      capture_trigger: "suspicious",
      suspicious_reason: "tab_switch",
      slot_index: null,
      width: 640,
      height: 480,
      size_bytes: 19500,
      captured_at: "2026-12-21T10:15:00Z",
    },
    {
      id: 104,
      assessment_number: 1,
      round: "interview",
      round_label: "AI Interview",
      camera_source: "front_webcam",
      capture_trigger: "scheduled",
      suspicious_reason: null,
      slot_index: 1,
      width: 480,
      height: 360,
      size_bytes: 11000,
      captured_at: "2026-12-21T10:30:00Z",
    },
  ],
};

describe("LaunchpadStudentProctoringGallery", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockGetFile.mockReset();
    globalThis.URL.createObjectURL = vi.fn(() => "blob:mock-photo");
    globalThis.URL.revokeObjectURL = vi.fn();
  });

  it("loads front & back proctoring photos across all 3 rounds and filters cleanly", async () => {
    mockGet.mockResolvedValueOnce(samplePayload);
    mockGetFile.mockResolvedValue(new Blob(["jpeg-bytes"], { type: "image/jpeg" }));

    render(
      <LaunchpadStudentProctoringGallery
        programSlug="launchpad-2026-tech"
        track="tech"
        studentId={42}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Front: 3/i)).toBeTruthy();
      expect(screen.getByText(/Back Phone: 3/i)).toBeTruthy();
      expect(screen.getByText(/Suspicious: 1/i)).toBeTruthy();
    });

    expect(mockGet).toHaveBeenCalledWith(
      "/superadmin/launchpad-programs/launchpad-2026-tech/students/42/proctoring"
    );

    // Filter to Back Phone only
    fireEvent.change(screen.getByLabelText("Filter by camera source"), {
      target: { value: "back_phone" },
    });
    expect(screen.getByText(/Showing 2 photo\(s\)/i)).toBeTruthy();

    // Filter to Suspicious Only
    fireEvent.change(screen.getByLabelText("Filter by camera source"), {
      target: { value: "suspicious" },
    });
    expect(screen.getByText(/Showing 1 photo\(s\)/i)).toBeTruthy();
    expect(screen.getByText(/tab switch/i)).toBeTruthy();
  });
});
