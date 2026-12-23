import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { EmployeeManagementPanel } from "@/components/admin/superadmin/EmployeeManagementPanel";

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();
const del = vi.fn();
const confirm = vi.fn();
const toast = vi.fn();

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    api: {
      get: (p: string) => get(p),
      post: (p: string, b?: unknown) => post(p, b),
      put: (p: string, b?: unknown) => put(p, b),
      delete: (p: string) => del(p),
    },
  };
});
vi.mock("@/lib/dialogs", () => ({ confirmDialog: (o: unknown) => confirm(o) }));

const SAMPLE_EMPLOYEES = [
  {
    id: 1,
    name: "Founder Superadmin",
    email: "founder@aptrun.com",
    handle: "founder",
    role: "superadmin",
    staff_access_preset: null,
    is_read_only_staff: false,
    allow_work_from_home: true,
    effective_work_mode: "work_from_home",
    wfh_expires_at: null,
    custom_allowed_ips: [],
    is_blocked: false,
    blocked_reason: null,
    last_login_ip: "49.36.120.5",
    last_login_in_office: true,
    last_login_at: "2026-12-01T08:00:00Z",
    last_seen_at: "2026-12-01T10:30:00Z",
    active_sessions_count: 1,
    is_self: true,
    created_at: "2026-09-01T00:00:00Z",
  },
  {
    id: 2,
    name: "Priya Staff",
    email: "priya@aptrun.com",
    handle: "priya",
    role: "admin_internal",
    staff_access_preset: "senior_staff",
    is_read_only_staff: false,
    allow_work_from_home: false,
    effective_work_mode: "office_only",
    wfh_expires_at: null,
    custom_allowed_ips: [],
    is_blocked: false,
    blocked_reason: null,
    last_login_ip: "49.36.120.12",
    last_login_in_office: true,
    last_login_at: "2026-12-01T09:00:00Z",
    last_seen_at: "2026-12-01T10:25:00Z",
    active_sessions_count: 1,
    is_self: false,
    created_at: "2026-09-10T00:00:00Z",
  },
  {
    id: 3,
    name: "Maya Marketing",
    email: "maya@aptrun.com",
    handle: "maya",
    role: "admin_marketing",
    staff_access_preset: null,
    is_read_only_staff: false,
    allow_work_from_home: true,
    effective_work_mode: "work_from_home",
    wfh_expires_at: null,
    custom_allowed_ips: [],
    is_blocked: false,
    blocked_reason: null,
    last_login_ip: "122.160.20.4",
    last_login_in_office: false,
    last_login_at: "2026-12-01T09:15:00Z",
    last_seen_at: "2026-12-01T10:15:00Z",
    active_sessions_count: 2,
    is_self: false,
    created_at: "2026-09-12T00:00:00Z",
  },
];

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  put.mockReset();
  del.mockReset();
  toast.mockReset();
  confirm.mockReset().mockResolvedValue(true);

  get.mockImplementation((path: string) => {
    if (path.startsWith("/superadmin/employees")) {
      return Promise.resolve({
        employees: SAMPLE_EMPLOYEES,
        summary: {
          total_employees: 3,
          superadmins_count: 1,
          staff_count: 1,
          marketing_count: 1,
          office_only_count: 1,
          wfh_count: 2,
          temp_wfh_count: 0,
          blocked_count: 0,
          online_now_count: 3,
          denied_24h_count: 1,
          active_office_networks: 1,
        },
        office_networks: [
          {
            id: 10,
            name: "Noida HQ WiFi",
            ip_or_cidr: "49.36.120.0/24",
            location: "Noida",
            notes: "Main office",
            is_active: true,
            created_at: "2026-12-01T00:00:00Z",
          },
        ],
        caller_ip: "49.36.120.5",
        caller_inside_office: true,
      });
    }
    if (path.startsWith("/superadmin/employee-access-logs")) {
      return Promise.resolve({
        logs: {
          data: [
            {
              id: 50,
              user_id: 2,
              email: "priya@aptrun.com",
              role: "admin_internal",
              event: "login_denied_ip",
              ip_address: "103.55.12.9",
              matched_network: null,
              reason: "outside_office_wifi",
              user_agent: "Chrome",
              created_at: "2026-12-01T09:50:00Z",
              user: { id: 2, name: "Priya Staff", email: "priya@aptrun.com", role: "admin_internal" },
            },
          ],
        },
      });
    }
    return Promise.reject(new ApiError("Unexpected GET: " + path, 404));
  });

  post.mockResolvedValue({ employee: SAMPLE_EMPLOYEES[1], revoked_sessions: 1 });
});

afterEach(cleanup);

describe("Superadmin Employee Management Panel", () => {
  it("lists Superadmins, AptRun Staff, and AptRun Marketing employees with work mode controls", async () => {
    render(<EmployeeManagementPanel triggerToast={toast} />);

    expect(await screen.findByText("Founder Superadmin")).toBeTruthy();
    expect(screen.getByText("Priya Staff")).toBeTruthy();
    expect(screen.getByText("Maya Marketing")).toBeTruthy();
    expect(screen.getByText("You are on Office WiFi")).toBeTruthy();
    expect(screen.getAllByText("49.36.120.5").length).toBeGreaterThan(0);

    // Toggle Priya (Office WiFi Only) -> Allow WFH
    fireEvent.click(screen.getByRole("button", { name: "Allow WFH" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/superadmin/employees/2/work-mode", {
        mode: "wfh_permanent",
        revoke_sessions: false,
      })
    );
  });

  it("opens Office WiFi networks tab and Security Audit Log tab cleanly", async () => {
    render(<EmployeeManagementPanel triggerToast={toast} />);
    await screen.findByText("Founder Superadmin");

    fireEvent.click(screen.getByRole("button", { name: /Office WiFi IPs/i }));
    expect(await screen.findByText("Noida HQ WiFi")).toBeTruthy();
    expect(screen.getByText("49.36.120.0/24")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Security & IP Audit Log/i }));
    expect(await screen.findByText("103.55.12.9")).toBeTruthy();
    expect(screen.getByRole("button", { name: /\+ Whitelist IP/i })).toBeTruthy();
  });

  it("lets superadmin edit/change any Office WiFi IP or replace it with current IP", async () => {
    put.mockResolvedValue({ office_network: { id: 10, name: "Noida HQ WiFi", ip_or_cidr: "122.161.50.10", is_active: true } });
    render(<EmployeeManagementPanel triggerToast={toast} />);
    await screen.findByText("Founder Superadmin");

    fireEvent.click(screen.getByRole("button", { name: /Office WiFi IPs/i }));
    await screen.findByText("Noida HQ WiFi");

    // 1. One-click "Set to My IP" replaces 49.36.120.0/24 -> 49.36.120.5
    fireEvent.click(screen.getByRole("button", { name: /Set to My IP/i }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/superadmin/office-networks/10", {
        ip_or_cidr: "49.36.120.5",
        is_active: true,
      })
    );

    // 2. Manual Change IP modal edits IP/CIDR cleanly
    fireEvent.click(screen.getAllByRole("button", { name: /Change IP/i })[0]);
    const ipInput = await screen.findByLabelText("Edit Office WiFi IP or CIDR");
    fireEvent.change(ipInput, { target: { value: "122.161.50.10" } });
    fireEvent.click(screen.getByRole("button", { name: "Update Office WiFi IP" }));

    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/superadmin/office-networks/10", {
        name: "Noida HQ WiFi",
        ip_or_cidr: "122.161.50.10",
        location: "Noida",
        notes: "Main office",
        is_active: true,
      })
    );
  });

  it("opens Add Employee modal, creates staff with explicit password, and resets existing employee password", async () => {
    get.mockImplementation((path: string) => {
      if (path === "/superadmin/employees/1" || path === "/superadmin/employees/2") {
        return Promise.resolve({
          employee: path.endsWith("/1") ? SAMPLE_EMPLOYEES[0] : SAMPLE_EMPLOYEES[1],
          sessions: [{ id: 88, name: "auth", is_current: false, created_at: "2026-12-01T08:00:00Z", last_used_at: null }],
          access_logs: [],
        });
      }
      if (path.startsWith("/superadmin/employees")) {
        return Promise.resolve({
          employees: SAMPLE_EMPLOYEES,
          summary: {
            total_employees: 3,
            superadmins_count: 1,
            staff_count: 1,
            marketing_count: 1,
            office_only_count: 1,
            wfh_count: 2,
            temp_wfh_count: 0,
            blocked_count: 0,
            online_now_count: 3,
            denied_24h_count: 1,
            active_office_networks: 1,
          },
          departments: ["Operations & Partnerships"],
          staff_role_templates: [],
          manager_options: [],
          office_networks: [
            {
              id: 10,
              name: "Noida HQ WiFi",
              ip_or_cidr: "49.36.120.0/24",
              location: "Noida",
              notes: "Main office",
              is_active: true,
              created_at: "2026-12-01T00:00:00Z",
            },
          ],
          caller_ip: "49.36.120.5",
          caller_inside_office: true,
        });
      }
      return Promise.reject(new ApiError("Unexpected GET: " + path, 404));
    });

    post.mockImplementation((path: string) => {
      if (path === "/superadmin/employees") {
        return Promise.resolve({
          employee: { ...SAMPLE_EMPLOYEES[1], id: 99, name: "Karan Staff", email: "karan@aptrun.com", employee_code: "APT-0004" },
          initial_password: "CustomPass#99",
          credentials_email_sent: false,
        });
      }
      return Promise.resolve({ message: "Password updated for Priya Staff.", revoked_sessions: 1, credentials_email_sent: false });
    });

    render(<EmployeeManagementPanel triggerToast={toast} />);
    await screen.findByText("Founder Superadmin");

    // 1. Create employee with explicit password
    fireEvent.click(screen.getByRole("button", { name: /Add Employee/i }));
    expect(await screen.findByText(/Add New Employee & Set Password/i)).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Aarav Verma"), { target: { value: "Karan Staff" } });
    fireEvent.change(screen.getByPlaceholderText("aarav@aptrun.com"), { target: { value: "karan@aptrun.com" } });
    fireEvent.change(screen.getByLabelText("Employee initial password"), { target: { value: "CustomPass#99" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Employee Account" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/superadmin/employees",
        expect.objectContaining({
          name: "Karan Staff",
          email: "karan@aptrun.com",
          password: "CustomPass#99",
        })
      )
    );
    expect(await screen.findByText(/Employee Provisioned/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    // 2. Open Password tab in Employee Lifecycle Drawer and set a new password
    fireEvent.click(screen.getAllByRole("button", { name: /Password/i })[0]);
    const newPwInput = await screen.findByLabelText("New employee password");
    fireEvent.change(newPwInput, { target: { value: "RotatedPass#88" } });
    fireEvent.click(screen.getByRole("button", { name: "Update Password Now" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/superadmin/employees/1/set-password",
        expect.objectContaining({ password: "RotatedPass#88" })
      )
    );
  });

  it("allows setting an Office IP address directly in Add Employee so login is restricted to that Office IP", async () => {
    render(<EmployeeManagementPanel triggerToast={toast} />);
    await screen.findByText("Founder Superadmin");

    post.mockResolvedValueOnce({
      employee: { ...SAMPLE_EMPLOYEES[1], id: 101, name: "Riya Tracker", email: "riya@aptrun.com", employee_code: "APT-0005", effective_work_mode: "office_only" },
      initial_password: "OfficeOnly#1",
      credentials_email_sent: false,
    });

    fireEvent.click(screen.getByRole("button", { name: /Add Employee/i }));
    expect(await screen.findByText(/Add New Employee & Set Password/i)).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText("Aarav Verma"), { target: { value: "Riya Tracker" } });
    fireEvent.change(screen.getByPlaceholderText("aarav@aptrun.com"), { target: { value: "riya@aptrun.com" } });
    fireEvent.change(screen.getByLabelText("Allowed Office IP or CIDR"), { target: { value: "203.0.113.45" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Employee Account" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/superadmin/employees",
        expect.objectContaining({
          name: "Riya Tracker",
          email: "riya@aptrun.com",
          wfh_mode: "office_only",
          custom_allowed_ips: ["203.0.113.45"],
        })
      )
    );
  });

  it("defaults Add Employee to office_only, exempts Superadmin from Office-Only lock, and supports one-click Save Current IP", async () => {
    // Mock caller outside office so "Add Current IP ... as Office WiFi" & "Save Current IP Now" render
    get.mockImplementation((path: string) => {
      if (path.startsWith("/superadmin/employees")) {
        return Promise.resolve({
          employees: SAMPLE_EMPLOYEES,
          summary: {
            total_employees: 3,
            superadmins_count: 1,
            staff_count: 1,
            marketing_count: 1,
            office_only_count: 1,
            wfh_count: 1,
            temp_wfh_count: 0,
            blocked_count: 0,
            online_now_count: 3,
            denied_24h_count: 0,
            active_office_networks: 1,
          },
          office_networks: [
            {
              id: 10,
              name: "Noida HQ WiFi",
              ip_or_cidr: "49.36.120.0/24",
              location: "Noida",
              notes: "Main office",
              is_active: true,
              created_at: "2026-12-01T00:00:00Z",
            },
          ],
          caller_ip: "103.88.45.21",
          caller_inside_office: false,
        });
      }
      return Promise.resolve({ logs: { data: [] } });
    });

    post.mockResolvedValue({ office_network: { id: 11, name: "Head Office WiFi", ip_or_cidr: "103.88.45.21", is_active: true } });

    render(<EmployeeManagementPanel triggerToast={toast} />);
    await screen.findByText("Founder Superadmin");

    expect(screen.getByText(/Superadmin \(Unrestricted\)/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Add Current IP \(103\.88\.45\.21\) as Office WiFi/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Office WiFi IPs/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Save Current IP Now/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/superadmin/office-networks",
        expect.objectContaining({
          ip_or_cidr: "103.88.45.21",
          is_active: true,
        })
      )
    );
  });
});
