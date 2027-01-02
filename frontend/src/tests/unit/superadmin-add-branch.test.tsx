import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { DepartmentsPanel } from "@/components/admin/superadmin/DepartmentsPanel";

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/lib/api", () => ({
  API_URL: "http://127.0.0.1:8000/api",
  ApiError: class ApiError extends Error {
    status: number;
    errors?: Record<string, string[]>;
    constructor(message: string, status = 500, errors?: Record<string, string[]>) {
      super(message);
      this.status = status;
      this.errors = errors;
    }
  },
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

describe("SuperAdmin DepartmentsPanel — 1-click and custom branch creation", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockPut.mockReset();
    mockDelete.mockReset();
  });

  it("lets SuperAdmin 1-click add BCA and add custom branches inside Computer Science & IT", async () => {
    let hasBca = false;

    mockGet.mockImplementation((path: string) => {
      if (path === "/superadmin/departments") {
        return Promise.resolve({
          capability_registry: [
            { key: "coding_practice", label: "Coding practice", hint: "Problems & editor", default: true },
            { key: "domain_prep", label: "Domain Prep", hint: "Branch practice", default: true },
            { key: "skill_drills", label: "Skill Drills", hint: "Drills", default: false },
          ],
          icons: ["cpu"],
          accents: ["indigo"],
          unclassified_students: 0,
          departments: [
            {
              code: "engineering",
              name: "Engineering & Technology",
              short: "Engineering",
              description: "B.E. / B.Tech",
              icon: "cpu",
              accent: "indigo",
              is_active: true,
              capabilities: {},
              resolved_capabilities: { coding_practice: true, domain_prep: true },
              settings: {},
              students: 1125,
              colleges: 5,
              disciplines: [
                {
                  code: "cse",
                  name: "Computer Science & IT",
                  short: "CSE / IT",
                  is_live: true,
                  capabilities: {},
                  students: 1125,
                  published_questions: 360,
                  branches: [
                    {
                      code: "cse",
                      name: "Computer Science & Engineering",
                      short: "CSE",
                      is_active: true,
                      capabilities: {},
                      students: 947,
                      questions: 360,
                      dedicated_questions: 0,
                    },
                    ...(hasBca
                      ? [
                          {
                            code: "bca",
                            name: "Bachelor of Computer Applications (BCA)",
                            short: "BCA",
                            is_active: true,
                            capabilities: {},
                            students: 12,
                            questions: 360,
                            dedicated_questions: 0,
                          },
                        ]
                      : []),
                  ],
                },
              ],
            },
          ],
        });
      }
      if (path === "/superadmin/branches") {
        return Promise.resolve({
          disciplines: [
            { code: "cse", name: "Computer Science & IT", short: "CSE / IT", is_live: true, students: 1125 },
          ],
          branches: [
            { code: "cse", discipline_code: "cse", name: "Computer Science & Engineering", short: "CSE", is_active: true, students: 947 },
          ],
          aliases: [],
          unrecognised: [{ branch_key: "bca", sample: "BCA", students: 12, colleges: 1 }],
          unresolved_students: 12,
        });
      }
      return Promise.resolve({});
    });

    mockPost.mockImplementation((path: string) => {
      if (path === "/superadmin/branches") {
        hasBca = true;
        return Promise.resolve({ branch: { code: "bca" }, students_updated: 12 });
      }
      return Promise.resolve({});
    });

    const triggerToast = vi.fn();
    render(<DepartmentsPanel triggerToast={triggerToast} />);

    // Open Computer Science & IT discipline
    const cseHeading = await screen.findByText("Computer Science & IT");
    fireEvent.click(cseHeading);

    // 1-Click Add BCA button appears
    const addBcaBtn = await screen.findByRole("button", { name: /Add BCA/i });
    fireEvent.click(addBcaBtn);

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith("/superadmin/branches", {
        discipline_code: "cse",
        name: "Bachelor of Computer Applications (BCA)",
        short: "BCA",
        code: "bca",
        aliases: ["BCA", "B.C.A.", "B.C.A", "Bachelor of Computer Applications"],
      });
      expect(triggerToast).toHaveBeenCalledWith("Added BCA branch. 12 existing students matched.");
    });

    // After refresh, BCA is in the branch list and Add BCA preset hides
    await waitFor(() => {
      expect(screen.getByText("Bachelor of Computer Applications (BCA)")).toBeTruthy();
      expect(screen.queryByRole("button", { name: /Add BCA/i })).toBeNull();
    });

    // Also test custom branch form auto-fill and submission
    fireEvent.click(screen.getByRole("button", { name: /^Add branch$/i }));
    const nameInput = screen.getByLabelText("Branch name for Computer Science & IT") as HTMLInputElement;
    const shortInput = screen.getByLabelText("Branch short name for Computer Science & IT") as HTMLInputElement;
    const codeInput = screen.getByLabelText("Branch code for Computer Science & IT") as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "Data Engineering (DE)" } });
    expect(shortInput.value).toBe("DE");
    expect(codeInput.value).toBe("data_engineering_de");

    fireEvent.click(screen.getByRole("button", { name: /^Add Branch$/i }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith("/superadmin/branches", {
        discipline_code: "cse",
        name: "Data Engineering (DE)",
        short: "DE",
        code: "data_engineering_de",
      });
    });

    // Also test Branches & spellings tab unrecognised label -> New branch button
    fireEvent.click(screen.getByRole("tab", { name: /Branches & spellings/i }));
    const newBranchFromUnrecognised = await screen.findByRole("button", { name: /New branch/i });
    fireEvent.click(newBranchFromUnrecognised);

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith("/superadmin/branches", {
        discipline_code: "cse",
        name: "BCA",
        short: "BCA",
        code: "bca",
        aliases: ["BCA"],
      });
    });
  });
});
