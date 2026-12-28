import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { CampusPartnersAdminPanel } from "@/components/admin/superadmin/CampusPartnersAdminPanel";
import { PartnerCardMedia } from "@/components/partners/PartnerCardMedia";
import { CampusPartnersSection } from "@/components/landing/CampusPartnersSection";
import { INITIAL_MOU_PARTNERS, resolvePartnerLogoSrc, type CampusPartnerItem } from "@/data/campusPartners";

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
    if (typeof globalThis.IntersectionObserver === "undefined") {
      globalThis.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
      } as unknown as typeof IntersectionObserver;
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("adds a partner college directly with reference name and uploaded logo via postFormData", async () => {
    mockGet.mockResolvedValue({ custom_partners: [] });
    mockPostFormData.mockResolvedValue({
      custom_partners: [
        {
          id: 12,
          slug: "galgotias-university",
          name: "Galgotias University",
          short_code: "GU",
          website: "https://www.galgotiasuniversity.edu.in/",
          logo_url: "/api/public/partners/logo/gu-logo.png",
          logo_wide: false,
          is_visible: true,
          show_on_landing: true,
          sort_order: 4,
        },
      ],
    });

    const triggerToast = vi.fn();
    render(<CampusPartnersAdminPanel triggerToast={triggerToast} />);

    await waitFor(() => {
      expect(screen.getByText(/Partner College Logos \(0\)/i)).toBeTruthy();
    });

    // Ensure auto-synced onboarded college section is removed
    expect(screen.queryByText(/Onboarded Colleges with Students/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Add Partner College/i }));

    fireEvent.change(screen.getByPlaceholderText(/Maharashtra Institute of Technology/i), {
      target: { value: "Galgotias University" },
    });

    const fileInput = document.querySelector('input[accept="image/png,image/jpeg,image/webp,image/svg+xml"]') as HTMLInputElement;
    const logoFile = new File(["png-bytes"], "gu-logo.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [logoFile] } });

    fireEvent.click(screen.getByRole("button", { name: /^Add College$/i }));

    await waitFor(() => {
      expect(mockPostFormData).toHaveBeenCalledTimes(1);
      expect(mockPost).not.toHaveBeenCalled();
    });

    const [path, body] = mockPostFormData.mock.calls[0] as [string, FormData];
    expect(path).toBe("/superadmin/campus-partners");
    expect(body).toBeInstanceOf(FormData);
    expect(body.get("name")).toBe("Galgotias University");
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

  it("includes MIT Pune, HITAM, Megha & Omega, and Eternal University in initial partners and exposes quick-pick logos in SuperAdmin modal", async () => {
    const mit = INITIAL_MOU_PARTNERS.find((p) => p.slug === "mit-pune");
    expect(mit?.logo_src).toBe("/images/partners/mit-pune.png");

    const hitam = INITIAL_MOU_PARTNERS.find((p) => p.slug === "hitam-hyderabad");
    expect(hitam?.logo_src).toBe("/images/partners/hitam.png");
    expect(hitam?.website).toBe("https://hitam.org/");

    const meghaOmega = INITIAL_MOU_PARTNERS.find((p) => p.slug === "megha-omega-hyderabad");
    expect(meghaOmega?.logo_src).toBe("/images/partners/megha-omega.png");
    expect(meghaOmega?.website).toBe("https://meghaomegagroup.org/");

    const eternal = INITIAL_MOU_PARTNERS.find((p) => p.slug === "eternal-university-baru-sahib");
    expect(eternal?.logo_src).toBe("/images/partners/eternal-university.png");
    expect(eternal?.website).toBe("https://eternaluniversity.edu.in/");

    const sait = INITIAL_MOU_PARTNERS.find((p) => p.slug === "st-aloysius-jabalpur");
    expect(sait?.logo_src).toBe("/images/partners/sait-jabalpur.png");
    expect(sait?.website).toBe("https://saitjbp.in/");

    const mgi = INITIAL_MOU_PARTNERS.find((p) => p.slug === "malwa-group-indore");
    expect(mgi?.logo_src).toBe("/images/partners/mgi-indore.png");
    expect(mgi?.website).toBe("https://mgiindore.com/");

    const dsu = INITIAL_MOU_PARTNERS.find((p) => p.slug === "dr-subhash-university-junagadh");
    expect(dsu?.logo_src).toBe("/images/partners/dsu-junagadh.svg");
    expect(dsu?.website).toBe("https://dsuni.ac.in/");

    const jspm = INITIAL_MOU_PARTNERS.find((p) => p.slug === "jspm-bsiotr-pune");
    expect(jspm?.logo_src).toBe("/images/partners/jspm-bsiotr.png");
    expect(jspm?.website).toBe("https://jspmbsiotr.edu.in/");

    mockGet.mockResolvedValue({
      custom_partners: [
        {
          id: 4,
          slug: "mit-pune",
          name: "Maharashtra Institute of Technology",
          short_code: "MIT",
          website: null,
          logo_url: "/images/partners/mit-pune.png",
          logo_wide: false,
          is_visible: true,
          show_on_landing: true,
          sort_order: 4,
        },
      ],
    });
    mockPostFormData.mockResolvedValue({ custom_partners: [] });

    render(<CampusPartnersAdminPanel triggerToast={vi.fn()} />);

    const mitImg = (await screen.findByAltText("Maharashtra Institute of Technology")) as HTMLImageElement;
    expect(mitImg.getAttribute("src")).toBe("/images/partners/mit-pune.png");

    fireEvent.click(screen.getByRole("button", { name: /Add Partner College/i }));
    fireEvent.change(screen.getByPlaceholderText(/Maharashtra Institute of Technology/i), {
      target: { value: "New Partner Institute" },
    });
    expect(screen.getByRole("button", { name: /JSPM BSIOTR/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Dr\. Subhash Univ\./i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /MGI Indore/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /SAIT Jabalpur/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Eternal Univ\./i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Megha & Omega/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /HITAM/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /MIT Pune/i }));
    const preview = screen.getByAltText("Logo preview") as HTMLImageElement;
    expect(preview.getAttribute("src")).toBe("/images/partners/mit-pune.png");

    fireEvent.click(screen.getByRole("button", { name: /^Add College$/i }));
    await waitFor(() => expect(mockPostFormData).toHaveBeenCalledTimes(1));
    const [, body] = mockPostFormData.mock.calls[0] as [string, FormData];
    expect(body.get("logo_url")).toBe("/images/partners/mit-pune.png");
  });

  it("renders clean logo-only tiles on the Associate Colleges landing section", () => {
    mockGet.mockResolvedValue({
      partners: INITIAL_MOU_PARTNERS,
      summary: { total: INITIAL_MOU_PARTNERS.length, mou_count: INITIAL_MOU_PARTNERS.length, active_campus_count: 0 },
    });

    render(<CampusPartnersSection />);

    expect(screen.getAllByAltText("Maharashtra Institute of Technology").length).toBeGreaterThan(0);
    expect(screen.getAllByAltText("Hyderabad Institute of Technology and Management").length).toBeGreaterThan(0);
    expect(screen.getAllByAltText("Megha & Omega Group of Institutions").length).toBeGreaterThan(0);
    expect(screen.getAllByAltText("Eternal University").length).toBeGreaterThan(0);
    expect(screen.getAllByAltText("St. Aloysius Institute of Technology").length).toBeGreaterThan(0);
    expect(screen.getAllByAltText("Malwa Group of Institutions").length).toBeGreaterThan(0);
    expect(screen.getAllByAltText("Dr. Subhash University").length).toBeGreaterThan(0);
    expect(screen.getAllByAltText("JSPM's Bhivarabai Sawant Institute of Technology & Research").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Team & Campus Moments/i)).toBeNull();
  });
});
