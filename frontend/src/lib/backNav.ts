/**
 * Where "Back" goes on every signed-in page.
 *
 * ONE table is the source of truth: each page names its parent, and the header's back arrow follows the chain upward
 * ("up", like a file manager, rather than "wherever you happened to come from" — so it is predictable, never loops, and
 * is not confused by the browser's own history or by a page that was opened in a new tab). The label on the arrow is
 * the parent's title ("Back to Core Prep"), so a student always knows where it leads.
 *
 * Portal roots (a role's home) have no parent: there is nothing above them, so no arrow.
 *
 * A unit test (tests/unit/back-nav.test.ts) walks src/app and fails when a page exists that is neither registered
 * here nor deliberately listed as having its own chrome, so a new page cannot ship without a way back.
 */

export interface RouteNode {
  /** Short page name — the text after "Back to …" on the page below it. */
  title: string;
  /** The page one level up (optionally with a ?query or #section to land on), or null for a portal root. */
  parent: string | null;
  /** What the arrow says when the parent's own title is not the right words ("Review queue" rather than "Projects"). */
  backLabel?: string;
  /**
   * Query parameters the PARENT page cannot work without, copied from this page's own address when going up. A contest problem's
   * parent is the contest, which is identified by `?slug=` — an arrow that dropped it would land on a page that has nothing to show.
   */
  carry?: readonly string[];
}

/** A role's home page. Shown without an arrow. */
const ROOT = null;

export const ROUTE_TREE: Record<string, RouteNode> = {
  // ── Student ──
  "/dashboard": { title: "Overview", parent: ROOT },
  "/dashboard/articles": { title: "Articles", parent: "/dashboard/learning-centre", backLabel: "Learning Centre" },
  "/dashboard/articles/topic": { title: "Article topic", parent: "/dashboard/articles", backLabel: "All Topics" },
  "/dashboard/articles/view": { title: "Article", parent: "/dashboard/articles" },
  "/dashboard/assessments": { title: "Campus Assessments", parent: "/dashboard" },
  "/dashboard/assessments/view": { title: "Assessment", parent: "/dashboard/assessments", backLabel: "Campus Assessments" },
  "/dashboard/assessments/coding": { title: "Coding Assessment", parent: "/dashboard/assessments", backLabel: "Campus Assessments" },
  "/dashboard/billing": { title: "Plans & Billing", parent: "/dashboard" },
  "/dashboard/company-prep": { title: "Company PYQs", parent: "/dashboard" },
  "/dashboard/company-prep/view": { title: "Company Prep", parent: "/dashboard/company-prep", backLabel: "All Companies" },
  "/dashboard/company-prep/practice": {
    title: "PYQ Practice Studio",
    parent: "/dashboard/company-prep/view",
    backLabel: "Company PYQs",
    carry: ["company"],
  },
  "/dashboard/contests": { title: "Contests", parent: "/dashboard" },
  "/dashboard/contests/view": { title: "Contest", parent: "/dashboard/contests" },
  "/dashboard/contests/problem": { title: "Contest problem", parent: "/dashboard/contests/view", carry: ["slug"] },
  "/dashboard/core": { title: "Core Prep", parent: "/dashboard" },
  "/dashboard/core/practice": { title: "Core practice", parent: "/dashboard/core" },
  "/dashboard/core/subject": { title: "Core subject", parent: "/dashboard/core" },
  "/dashboard/core/tests": { title: "Core tests", parent: "/dashboard/core" },
  "/dashboard/core/session": { title: "Core test", parent: "/dashboard/core/tests" },
  "/dashboard/core/result": { title: "Core result", parent: "/dashboard/core/tests" },
  "/dashboard/drills": { title: "Skill Drills", parent: "/dashboard" },
  "/dashboard/drills/session": { title: "Drill", parent: "/dashboard/drills" },
  // The list of drives. A single drive (?driveId=…) is the same route and passes its own back target (the list) to the shell.
  "/dashboard/drives": { title: "Upcoming Drives", parent: "/dashboard" },
  "/dashboard/interview-tracks": { title: "Mock AI Interview", parent: "/dashboard/interviews" },
  "/dashboard/interviews": { title: "Mock AI Interview", parent: "/dashboard" },
  "/dashboard/merchant-navy": { title: "Merchant Navy", parent: "/dashboard" },
  "/dashboard/merchant-navy/reports": { title: "My Reports", parent: "/dashboard/merchant-navy" },
  "/dashboard/interviews/practice": { title: "Practice interview", parent: "/dashboard/interviews" },
  "/dashboard/interviews/session": { title: "Interview", parent: "/dashboard/interviews" },
  "/dashboard/interviews/view": { title: "Interview", parent: "/dashboard/interviews" },
  "/dashboard/leaderboard": { title: "Leaderboard", parent: "/dashboard" },
  "/dashboard/learning-centre": { title: "Learning Centre", parent: "/dashboard" },
  "/dashboard/learning-centre/studio": { title: "Study Lab", parent: "/dashboard/learning-centre" },
  "/dashboard/learning-centre/listening": { title: "Listening", parent: "/dashboard/learning-centre" },
  "/dashboard/learning-centre/listening/session": { title: "Listening lesson", parent: "/dashboard/learning-centre/listening" },
  "/dashboard/learning-centre/speaking": { title: "Speaking", parent: "/dashboard/learning-centre" },
  "/dashboard/learning-centre/speaking/session": { title: "Speaking practice", parent: "/dashboard/learning-centre/speaking" },
  "/dashboard/learning-centre/vocabulary": { title: "Vocabulary", parent: "/dashboard/learning-centre" },
  "/dashboard/learning-centre/vocabulary/session": { title: "Vocabulary sprint", parent: "/dashboard/learning-centre/vocabulary" },
  "/dashboard/learning-centre/vocabulary/words": { title: "Word list", parent: "/dashboard/learning-centre/vocabulary" },
  "/dashboard/practice": { title: "Practice Arena", parent: "/dashboard" },
  "/dashboard/practice/view": { title: "Practice Arena", parent: "/dashboard/practice" },
  "/dashboard/projects": { title: "Project Lab", parent: "/dashboard" },
  "/dashboard/projects/view": { title: "Project", parent: "/dashboard/projects" },
  // The workspace's address names the enrollment, not the topic, so the topic page cannot be rebuilt from it: up means the project list.
  "/dashboard/projects/workspace": { title: "Project", parent: "/dashboard/projects" },
  "/dashboard/reports": { title: "Performance Report", parent: "/dashboard" },
  "/dashboard/soft-skills": { title: "Soft Skills", parent: "/dashboard" },
  "/dashboard/soft-skills/session": { title: "Soft Skills", parent: "/dashboard/soft-skills" },
  "/dashboard/soft-skills/view": { title: "Soft Skills", parent: "/dashboard/soft-skills" },
  "/dashboard/talent-pool": { title: "Talent Pool", parent: "/dashboard" },
  "/dashboard/vault": { title: "Mellow Vault", parent: "/dashboard" },
  "/dashboard/vault-interviews": { title: "Vault AI Interview", parent: "/dashboard" },
  "/dashboard/vault-interviews/view": { title: "Qualification set", parent: "/dashboard/vault-interviews" },
  "/dashboard/vault-interviews/session": { title: "Qualification set", parent: "/dashboard/vault-interviews" },
  "/dashboard/voice-verification": { title: "Voice Verification", parent: "/dashboard" },

  // ── Shared by every role: their parent is whichever portal root the signed-in role has (resolved in resolveBack) ──
  "/settings": { title: "Settings", parent: "@portal" },
  "/notifications": { title: "Notifications", parent: "@portal" },

  // ── Placement cell (TPO), platform ops and hiring partners all live under /admin ──
  "/admin": { title: "Home", parent: ROOT },
  "/admin/analytics": { title: "Analytics", parent: "/admin" },
  "/admin/calendar": { title: "Calendar", parent: "/admin" },
  "/admin/articles": { title: "Articles", parent: "/admin" },
  "/admin/articles/new": { title: "New article", parent: "/admin/articles" },
  "/admin/articles/edit": { title: "Edit article", parent: "/admin/articles" },
  "/admin/blog": { title: "Editorial Blog", parent: "/admin" },
  "/admin/company/assessments": { title: "Assessments", parent: "/admin" },
  "/admin/company/candidates": { title: "Candidates", parent: "/admin" },
  "/admin/company/colleges": { title: "Colleges", parent: "/admin" },
  "/admin/company/drives": { title: "Drives", parent: "/admin" },
  "/admin/company/hackathons": { title: "Hackathons", parent: "/admin" },
  "/admin/company/hackathons/edit": { title: "Edit hackathon", parent: "/admin/company/hackathons" },
  "/admin/company/hackathons/manage": { title: "Manage hackathon", parent: "/admin/company/hackathons" },
  "/admin/company/interviews": { title: "Interviews", parent: "/admin" },
  "/admin/company/proctoring": { title: "Proctoring", parent: "/admin" },
  "/admin/company/reports": { title: "Reports", parent: "/admin" },
  "/admin/company/soft-skills": { title: "Soft skills", parent: "/admin" },
  "/admin/company/talent-pool": { title: "Talent pool", parent: "/admin" },
  "/admin/company/vault": { title: "Vault", parent: "/admin" },
  "/admin/contests": { title: "Contests", parent: "/admin" },
  "/admin/coordinators": { title: "Coordinators", parent: "/admin" },
  "/admin/core-prep": { title: "Domain Prep", parent: "/admin" },
  "/admin/customers": { title: "Customers", parent: "/admin" },
  "/admin/drives": { title: "Drives", parent: "/admin" },
  "/admin/hackathons": { title: "Hackathons", parent: "/admin" },
  "/admin/hackathons/edit": { title: "Edit hackathon", parent: "/admin/hackathons" },
  "/admin/hackathons/manage": { title: "Manage hackathon", parent: "/admin/hackathons" },
  "/admin/interviews": { title: "AI Interviews", parent: "/admin" },
  "/admin/interviews/question-bank": { title: "AI Interviews", parent: "/admin/interviews" },
  "/admin/interviews/mock-questions": { title: "AI Interviews", parent: "/admin/interviews" },
  "/admin/interviews/tracks": { title: "AI Interviews", parent: "/admin/interviews" },
  "/admin/launchpad": { title: "Launchpad 2026", parent: "/admin" },
  "/admin/mock-contests": { title: "Mock contests", parent: "/admin" },
  "/admin/mock-contests/results": { title: "Contest results", parent: "/admin/mock-contests" },
  "/admin/mock-core-tests": { title: "Core tests", parent: "/admin" },
  "/admin/mock-interviews": { title: "Mock interviews", parent: "/admin" },
  "/admin/mock-interviews/results": { title: "Interview results", parent: "/admin/mock-interviews" },
  "/admin/mock-soft-skills": { title: "Mock soft skills", parent: "/admin" },
  "/admin/placements": { title: "Placements", parent: "/admin" },
  "/admin/proctoring": { title: "Proctoring", parent: "/admin" },
  "/admin/projects": { title: "Projects", parent: "/admin" },
  "/admin/projects/edit": { title: "Projects", parent: "/admin/projects" },
  "/admin/projects/review": { title: "Projects", parent: "/admin/projects?tab=review", backLabel: "Review queue" },
  "/admin/recruiters": { title: "Recruiters", parent: "/admin" },
  "/admin/reports": { title: "Reports", parent: "/admin" },
  "/admin/reports/archive": { title: "Report archive", parent: "/admin/reports" },
  "/admin/vault-ai": { title: "Vault AI results", parent: "/admin" },
  "/admin/soft-skills": { title: "Soft skills", parent: "/admin" },
  "/admin/students": { title: "Students", parent: "/admin" },
  "/admin/students/report": { title: "Students", parent: "/admin/students" },
  "/admin/talent-pool": { title: "Talent pool", parent: "/admin" },
  "/admin/vault": { title: "Vault", parent: "/admin" },

  // ── Other portals ──
  "/superadmin": { title: "Executive", parent: ROOT },
  "/marketing": { title: "Lead Growth", parent: ROOT },
  "/marketing/analytics": { title: "Analytics", parent: "/marketing" },
  "/marketing/audiences": { title: "Audiences", parent: "/marketing" },
  "/marketing/blog": { title: "Editorial Blog", parent: "/marketing" },
  "/marketing/campaigns": { title: "Campaigns", parent: "/marketing" },
  "/marketing/inquiries": { title: "Inquiries", parent: "/marketing" },
  "/coordinator": { title: "Section Cell", parent: ROOT },
  "/coordinator/proctoring": { title: "Proctoring", parent: "/coordinator" },
  "/coordinator/reports": { title: "Reports", parent: "/coordinator" },
};

/**
 * Pages that are not part of the signed-in app shell, or draw their own chrome and their own way back — the public
 * marketing site, sign-in, and the Hack Arena (which has its own "Back to my dashboard"). Listed so the coverage test
 * can tell "forgot to register" from "deliberately exempt".
 */
export const OWN_CHROME_ROUTES: readonly string[] = [
  "/",
  "/about",
  "/blog",
  "/blog/post",
  "/colleges",
  "/contact",
  "/aptrun-staff",
  "/login",
  "/partners",
  "/pricing",
  "/privacy",
  "/proctor-cam",
  "/recruiters",
  "/rewards",
  "/signup",
  "/students",
  "/terms",
  "/vault",
  "/verify",
  "/arena",
  "/arena/hackathon",
  "/arena/my",
];

/** The marketing site's feature pages (/features/*) are public and use the site's own navigation. */
export const OWN_CHROME_PREFIXES: readonly string[] = ["/features/"];

export interface BackTarget {
  href: string;
  /** "Core Prep" — the arrow reads "Back to Core Prep". */
  label: string;
}

export interface PortalInfo {
  label: string;
  href: string;
}

const NAV_TRAIL_KEY = "aptrun:nav-trail:v1";
const MAX_TRAIL = 25;

/** Human labels for SuperAdmin `?tab=` views so tab switches & Back pills read cleanly. */
export const SUPERADMIN_TAB_LABELS: Record<string, string> = {
  overview: "Overview",
  platform_usage: "Platform Usage",
  activity: "Live Activity",
  gemini_keys: "Gemini Keys",
  voice_verification: "Voice Verification",
  assessments: "College Assessments",
  campus_drives: "Campus Drive Studio",
  drives: "Placement Drives",
  hackathons: "Hackathons",
  vault_ai: "Vault AI Results",
  vault_proctoring: "Vault Proctoring",
  users: "AptRun Users",
  students: "Students",
  leads: "Leads",
  marketing: "Marketing Performance",
  marketing_team: "AptRun Marketing",
  blog_studio: "Blog Studio",
  colleges: "Colleges & TPOs",
  campus_partners: "Public Campus Partners",
  departments: "Departments",
  merchant_navy: "Merchant Navy",
  certificates: "Certificates",
  festivals: "Festivals",
  weekly_rewards: "Contest Rewards",
  plans: "Plans & Pricing",
  subscriptions: "Subscriptions",
  payments: "Payments",
  employees: "Employee Management",
  superadmins: "Superadmins & Security",
  staff: "AptRun Staff",
  accounts: "Accounts & Logins",
  infrastructure: "Infrastructure & Flags",
  audit: "Audit Log",
};

const OPS_TAB_LABELS: Record<string, string> = {
  overview: "Overview",
  colleges: "Partner Colleges & TPOs",
  users: "Platform Users",
  problems: "Problem Bank",
  platform_usage: "Usage Graphs",
  activity: "Live Activity",
  tpo_activity: "TPO Live Activity",
  vault_ai: "Vault AI Results",
  students_dir: "Students",
  marketing_view: "Marketing Analytics",
  billing_view: "Billing & Plans",
  academics_view: "Assessments & Rewards",
  audit_infra: "Audit & Infra Health",
};

function trailKeyFor(path: string, search: string, portal: PortalInfo): string {
  const cleanSearch = search && !search.startsWith("?") ? `?${search}` : search;
  if (path === "/superadmin") {
    const tab = new URLSearchParams(cleanSearch).get("tab") || "overview";
    return `/superadmin?tab=${tab}`;
  }
  const portalPath = normalise(portal.href.split("?")[0]);
  if (path === portalPath && path === "/admin") {
    const params = new URLSearchParams(cleanSearch);
    const view = params.get("view");
    if (view === "mellow" || portal.href === "/admin?view=mellow") {
      const tab = params.get("tab") || "overview";
      return `/admin?view=mellow&tab=${tab}`;
    }
    return view ? `/admin?view=${view}` : "/admin";
  }
  return path;
}

function isPortalHome(path: string, search: string, portal: PortalInfo): boolean {
  const portalPath = normalise(portal.href.split("?")[0]);
  if (path === "/superadmin") {
    const tab = new URLSearchParams(search).get("tab") || "overview";
    return portalPath === "/superadmin" && tab === "overview";
  }
  if (path === portalPath && path === "/admin" && portal.href === "/admin?view=mellow") {
    const tab = new URLSearchParams(search).get("tab") || "overview";
    return tab === "overview";
  }
  return path === portalPath;
}

/** Active timed/proctored sittings or workspaces should not be returned *to* via Back from later pages. */
const SKIP_TRAIL_RECORD_PATHS = new Set([
  "/dashboard/core/session",
  "/dashboard/soft-skills/session",
  "/dashboard/interviews/session",
  "/dashboard/vault-interviews/session",
  "/dashboard/assessments/coding",
  "/dashboard/learning-centre/listening/session",
  "/dashboard/learning-centre/speaking/session",
  "/dashboard/learning-centre/vocabulary/session",
  "/dashboard/drills/session",
  "/dashboard/contests/problem",
  "/dashboard/projects/workspace",
]);

interface TrailEntry {
  key?: string;
  path: string;
  href: string;
  label: string;
  portalPath: string;
}

const normalise = (path: string) => (path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path);

function readTrail(): TrailEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(NAV_TRAIL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeTrail(entries: TrailEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(NAV_TRAIL_KEY, JSON.stringify(entries.slice(-MAX_TRAIL)));
  } catch {
    /* ignore */
  }
}

function labelForTrailPath(path: string, search: string, portal: PortalInfo): string {
  if (path === "/superadmin") {
    const tab = new URLSearchParams(search).get("tab") || "overview";
    return SUPERADMIN_TAB_LABELS[tab] ?? portal.label;
  }
  const portalPath = normalise(portal.href.split("?")[0]);
  if (path === portalPath && path === "/admin" && portal.href === "/admin?view=mellow") {
    const tab = new URLSearchParams(search).get("tab") || "overview";
    return OPS_TAB_LABELS[tab] ?? portal.label;
  }
  if (path === portalPath) return portal.label;
  return ROUTE_TREE[path]?.title ?? portal.label;
}

/**
 * Records in-portal navigation so in-page Back returns the user to the exact
 * page (and filters/slugs/tabs) they clicked from, without A <-> B ping-pong loops.
 */
export function recordNavVisit(pathname: string | null | undefined, search: string, portal: PortalInfo): void {
  if (typeof window === "undefined" || !pathname) return;
  const path = normalise(pathname);
  if (OWN_CHROME_ROUTES.includes(path) || OWN_CHROME_PREFIXES.some((p) => path.startsWith(p))) return;
  if (SKIP_TRAIL_RECORD_PATHS.has(path)) return;

  const portalPath = normalise(portal.href.split("?")[0]);
  const cleanSearch = search && !search.startsWith("?") ? `?${search}` : search;
  const href = cleanSearch && cleanSearch !== "?" ? `${path}${cleanSearch}` : path;
  const key = trailKeyFor(path, cleanSearch, portal);
  const label = labelForTrailPath(path, cleanSearch, portal);

  const trail = readTrail().filter((e) => e.portalPath === portalPath);
  const existingIdx = trail.findLastIndex((e) => (e.key ?? e.path) === key);

  if (existingIdx !== -1) {
    // User moved back to an earlier view in this trail — unwind cleanly instead of looping.
    const trimmed = trail.slice(0, existingIdx + 1);
    trimmed[existingIdx] = { key, path, href, label, portalPath };
    writeTrail(trimmed);
    return;
  }

  trail.push({ key, path, href, label, portalPath });
  writeTrail(trail);
}

/**
 * Trims the navigation trail back to the destination clicked via BackButton
 * so consecutive Back clicks continue stepping cleanly up the stack.
 */
export function popNavTrailTo(href: string): void {
  if (typeof window === "undefined") return;
  const rawPath = href.split(/[?#]/)[0] || "/";
  const targetPath = normalise(rawPath);
  const qIdx = href.indexOf("?");
  const targetSearch = qIdx !== -1 ? href.slice(qIdx).split("#")[0] : "";
  const qParams = new URLSearchParams(targetSearch);
  const targetTab =
    targetPath === "/superadmin"
      ? qParams.get("tab") || "overview"
      : targetPath === "/admin" && qParams.get("view") === "mellow"
      ? qParams.get("tab") || "overview"
      : null;
  const targetKey =
    targetPath === "/superadmin" && targetTab
      ? `/superadmin?tab=${targetTab}`
      : targetPath === "/admin" && targetTab
      ? `/admin?view=mellow&tab=${targetTab}`
      : targetPath;

  const trail = readTrail();
  const idx = trail.findLastIndex((e) => (e.key ?? e.path) === targetKey || e.path === href);
  if (idx !== -1) {
    writeTrail(trail.slice(0, idx + 1));
  }
}

export function resolvePreviousFromTrail(
  pathname: string | null | undefined,
  portal: PortalInfo,
  search: string = ""
): BackTarget | null {
  if (typeof window === "undefined" || !pathname) return null;
  const currentPath = normalise(pathname);
  const portalPath = normalise(portal.href.split("?")[0]);
  if (isPortalHome(currentPath, search, portal)) return null;

  const currentKey = trailKeyFor(currentPath, search, portal);
  const trail = readTrail().filter((e) => e.portalPath === portalPath);
  for (let i = trail.length - 1; i >= 0; i--) {
    const entry = trail[i];
    if ((entry.key ?? entry.path) === currentKey) continue;
    if (SKIP_TRAIL_RECORD_PATHS.has(entry.path)) continue;
    return { href: entry.href, label: entry.label };
  }
  return null;
}

/**
 * Resolves the best in-page Back target:
 * 1. Explicit `false` hides the button.
 * 2. Valid `?from=` deep return param (explicit return contract).
 * 3. Exact previous page/tab from this session's navigation trail (where the user clicked from).
 * 4. Explicit page `back` prop override or hierarchical `ROUTE_TREE` parent fallback.
 */
export function resolveContextualBack(
  pathname: string | null | undefined,
  portal: PortalInfo,
  search: string | URLSearchParams = "",
  explicitBack?: BackTarget | false
): BackTarget | null {
  if (explicitBack === false || !pathname) return null;
  const path = normalise(pathname);
  const searchStr = typeof search === "string" ? search : search.toString();
  if (isPortalHome(path, searchStr, portal)) return null;
  if (OWN_CHROME_ROUTES.includes(path) || OWN_CHROME_PREFIXES.some((p) => path.startsWith(p))) return null;

  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const fromTarget = safeReturnTo(params.get(RETURN_TO_PARAM));
  if (fromTarget) return fromTarget;

  const trailTarget = resolvePreviousFromTrail(path, portal, searchStr);
  if (trailTarget) return trailTarget;

  if (explicitBack) return explicitBack;

  if (path === "/superadmin") {
    return { href: "/superadmin?tab=overview", label: "Overview" };
  }

  if (path === "/admin" && portal.href === "/admin?view=mellow") {
    return { href: "/admin?view=mellow", label: "Overview" };
  }

  return resolveBack(pathname, portal, search);
}

/**
 * The page one level above `pathname`, or null when there is none (a portal root, or a page with its own chrome).
 * An unregistered route is not an error here — the arrow simply leads to the role's home — but the coverage test makes
 * sure that never happens for a page that exists.
 */
export function resolveBack(pathname: string | null | undefined, portal: PortalInfo, search: string | URLSearchParams = ""): BackTarget | null {
  if (!pathname) return null;
  const path = normalise(pathname);
  const portalPath = normalise(portal.href.split("?")[0]);

  if (path === portalPath) return null;
  if (OWN_CHROME_ROUTES.includes(path) || OWN_CHROME_PREFIXES.some((p) => path.startsWith(p))) return null;

  const node = ROUTE_TREE[path];

  // Not registered: lead home rather than nowhere.
  if (!node) return { href: portal.href, label: portal.label };

  // A portal root of some role has no parent. For this role's own root we already returned; for another role's root
  // (a superadmin looking at a TPO page, say) fall back to this role's home.
  if (node.parent === null) return { href: portal.href, label: portal.label };

  if (node.parent === "@portal") return { href: portal.href, label: portal.label };

  // The parent may carry a ?query or #section to land on; its registry entry is found by the bare path.
  const parentPath = node.parent.split(/[?#]/)[0];
  const parent = ROUTE_TREE[parentPath];
  const parentIsRoot = !parent || parent.parent === null;

  // A parent that is a portal root means "home" for the viewer — unless the page asked for a specific spot on it.
  if (parentIsRoot && node.parent === parentPath) return { href: portal.href, label: node.backLabel ?? portal.label };

  return { href: withCarried(node.parent, node.carry, search), label: node.backLabel ?? parent?.title ?? portal.label };
}

/**
 * "Back" normally goes UP the tree, not to wherever you came from. The one exception is a page that was opened FROM
 * somewhere specific and says so: a problem opened from a company's PYQ page carries `?from=<that page>`, and both
 * back arrows on the problem screen then lead back there — to the same company, with the same filters — instead of up to
 * the Practice Arena.
 *
 * The value arrives in the address bar, so it is never trusted as a URL: only these in-app pages are accepted
 * (anything else — another site, `//host`, `javascript:`, `/admin`, a `..` path — is ignored and the normal "up" applies).
 */
export const RETURN_TO_PARAM = "from";

const RETURN_TO_PATHS: readonly string[] = [
  "/dashboard",
  "/dashboard/practice",
  "/dashboard/company-prep",
  "/dashboard/company-prep/view",
  "/dashboard/company-prep/practice",
  "/dashboard/drives",
  "/dashboard/reports",
  "/dashboard/assessments",
  "/dashboard/assessments/view",
  "/dashboard/contests",
  "/dashboard/contests/view",
];

/** Fragment (#section) a return address may carry, so the student lands where they left. Letters, digits, - and _ only. */
const FRAGMENT = /^#[A-Za-z0-9_-]{1,40}$/;

export function safeReturnTo(raw: string | null | undefined): BackTarget | null {
  if (!raw || raw.length > 400) return null;
  // Must be a plain absolute in-app path: one leading slash, no backslashes, control characters or spaces.
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(raw)) return null;

  const hashAt = raw.indexOf("#");
  const beforeHash = hashAt === -1 ? raw : raw.slice(0, hashAt);
  const fragment = hashAt === -1 ? "" : raw.slice(hashAt);
  if (fragment && !FRAGMENT.test(fragment)) return null;

  const queryAt = beforeHash.indexOf("?");
  const path = queryAt === -1 ? beforeHash : beforeHash.slice(0, queryAt);
  if (!RETURN_TO_PATHS.includes(path)) return null;

  const node = ROUTE_TREE[path];
  return node ? { href: raw, label: node.title } : null;
}

/** `href` plus `from=<returnTo>` — what a page adds to a link when it wants the destination's Back to lead back to it. */
export function withReturnTo(href: string, returnTo?: string | null): string {
  if (!returnTo) return href;
  return `${href}${href.includes("?") ? "&" : "?"}${RETURN_TO_PARAM}=${encodeURIComponent(returnTo)}`;
}

/** `href` plus the carried parameters found in `search` (a `?a=b` string or URLSearchParams); unchanged when there is nothing to carry. */
function withCarried(href: string, carry: readonly string[] | undefined, search: string | URLSearchParams): string {
  if (!carry || carry.length === 0) return href;

  const from = typeof search === "string" ? new URLSearchParams(search) : search;
  const wanted = new URLSearchParams();
  for (const key of carry) {
    const value = from.get(key);
    if (value) wanted.set(key, value);
  }

  const query = wanted.toString();
  if (query === "") return href;

  const hash = href.indexOf("#");
  const base = hash === -1 ? href : href.slice(0, hash);
  const fragment = hash === -1 ? "" : href.slice(hash);

  return `${base}${base.includes("?") ? "&" : "?"}${query}${fragment}`;
}
