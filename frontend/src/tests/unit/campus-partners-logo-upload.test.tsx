import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { CampusPartnersAdminPanel } from "@/components/admin/superadmin/CampusPartnersAdminPanel";
import { PartnerCardMedia } from "@/components/partners/PartnerCardMedia";
import { resolvePartnerLogoSrc, type CampusPartnerItem } from "@/data/campusPartners";

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPostFormData = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/lib/api", () => ({
  API_URL: "https://api.aptrun.in/api",
  ApiError: class ApiError extends Error {
    status: number;
    constructor(message: string, status = 500) {
      super(message);
      this.status = status;
    }
  },
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    postFormData: (...args: unknown[]) => mockPostFormData(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

describe("CampusPartnersAdminPanel logo upload", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockPostFormData.mockReset();
    mockDelete.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("uploads an onboarded college logo using postFormData instead of JSON post", async () => {
    const initialData = {
      custom_partners: [],
      onboarded_colleges: [
        {
          id: 7,
          name: "Galgotias University",
          short_code: "GU",
          city: "Greater Noida",
          state: "Uttar Pradesh",
          students_count: 45,
          eligible_by_students: true,
          show_as_public_partner: true,
          is_linked_custom: false,
        },
      ],
      public_preview: {
        summary: { total: 1, mou_count: 0, active_campus_count: 1 },
      },
    };

    const updatedData = {
      custom_partners: [
        {
          id: 12,
          college_id: 7,
          slug: "galgotias-university",
          name: "Galgotias University",
          short_code: "GU",
          city: "Greater Noida",
          state: "Uttar Pradesh",
          address: "Greater Noida, Uttar Pradesh, India",
          website: "https://www.galgotiasuniversity.edu.in/",
          logo_url: "/api/public/partners/logo/gu-logo.png",
          logo_wide: false,
          gallery_photos: [],
          is_mou: false,
          is_visible: true,
          show_on_landing: true,
          sort_order: 4,
          students_count: 45,
        },
      ],
      onboarded_colleges: [
        {
          ...initialData.onboarded_colleges[0],
          is_linked_custom: true,
        },
      ],
      public_preview: {
        summary: { total: 1, mou_count: 0, active_campus_count: 1 },
      },
    };

    mockGet.mockResolvedValue(initialData);
    mockPostFormData.mockResolvedValue(updatedData);

    const triggerToast = vi.fn();
    render(<CampusPartnersAdminPanel triggerToast={triggerToast} />);

    await waitFor(() => {
      expect(screen.getByText("Galgotias University")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Upload Logo \/ Site/i }));

    const fileInput = document.querySelector('input[accept="image/png,image/jpeg,image/webp,image/svg+xml"]') as HTMLInputElement;
    const logoFile = new File(["png-bytes"], "gu-logo.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [logoFile] } });

    fireEvent.click(screen.getByRole("button", { name: /^Save Logo$/i }));

    await waitFor(() => {
      expect(mockPostFormData).toHaveBeenCalledTimes(1);
      expect(mockPost).not.toHaveBeenCalled();
    });

    const [path, body] = mockPostFormData.mock.calls[0] as [string, FormData];
    expect(path).toBe("/superadmin/campus-partners/colleges/7/logo");
    expect(body).toBeInstanceOf(FormData);
    expect(body.get("logo")).toBe(logoFile);

    await waitFor(() => {
      const img = screen.getByAltText("Galgotias University") as HTMLImageElement;
      expect(img.getAttribute("src")).toBe("https://api.aptrun.in/api/public/partners/logo/gu-logo.png");
    });
  });

  it("resolves /api/ partner logo paths cleanly", () => {
    expect(resolvePartnerLogoSrc("/api/public/partners/logo/test.png")).toBe(
      "https://api.aptrun.in/api/public/partners/logo/test.png"
    );
    expect(resolvePartnerLogoSrc("/images/partners/pdea.png")).toBe("/images/partners/pdea.png");
    expect(resolvePartnerLogoSrc("  ")).toBeNull();
  });

  it("auto-slides college collaboration photos every 2.8s and shows upcoming state when empty", () => {
    vi.useFakeTimers();

    const partnerWithPhotos: CampusPartnerItem = {
      slug: "pdea",
      name: "PDEA Pune",
      short_code: "PDEA",
      city: "Pune",
      state: "Maharashtra",
      address: "Pune",
      website: null,
      domain: null,
      logo_src: "/images/partners/pdea.png",
      photos: [
        { url: "/api/public/partners/logo/visit-1.jpg", caption: "MoU Signing Ceremony" },
        { url: "/api/public/partners/logo/visit-2.jpg", caption: "AptRun Team with TPO" },
      ],
      is_mou: true,
      is_active_campus: true,
      students_count: 100,
    };

    const onOpenLightbox = vi.fn();
    render(<PartnerCardMedia partner={partnerWithPhotos} paletteIndex={0} onOpenLightbox={onOpenLightbox} />);

    expect(screen.getByText("1/2")).toBeTruthy();
    expect(screen.getByText("MoU Signing Ceremony")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2900);
    });

    expect(screen.getByText("2/2")).toBeTruthy();
    expect(screen.getByText("AptRun Team with TPO")).toBeTruthy();

    const partnerEmpty: CampusPartnerItem = { ...partnerWithPhotos, slug: "empty", photos: [] };
    render(<PartnerCardMedia partner={partnerEmpty} paletteIndex={1} onOpenLightbox={onOpenLightbox} />);
    expect(screen.getByText(/Team & Campus Moments · Coming Soon/i)).toBeTruthy();
  });
});
