"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  Building2,
  Briefcase,
  GraduationCap,
  CheckCircle2,
  ShieldCheck,
  Fingerprint,
  KeyRound,
  ArrowLeft,
} from "lucide-react";
import { AuthChrome } from "@/components/auth/AuthChrome";
import { LoginShowcase } from "@/components/auth/LoginShowcase";
import { FormField, authInputClass } from "@/components/auth/FormField";
import { AuthSubmitButton } from "@/components/auth/AuthSubmitButton";
import { ForgotPasswordModal } from "@/components/auth/ForgotPasswordModal";
import { ForcePasswordResetModal } from "@/components/auth/ForcePasswordResetModal";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { AuthUser, Role, readRedirectParam, resolvePostLoginRoute } from "@/lib/auth";
import { useAuth } from "@/lib/AuthContext";
import { usePublicStats } from "@/lib/usePublicPlatformData";
import { takeSignedOutNotice } from "@/lib/sessionEvents";
import { collectLoginTelemetry } from "@/lib/device/loginTelemetry";

// The three real customer-facing account types — every one of them is
// something a real visitor could plausibly land on this page needing.
// Superadmin/Mellow-staff are NEVER presented here, in dev or production —
// see /aptrun-staff, a separate unlisted route. Keeping that boundary on
// this page too (not just in prod) means there's exactly one login surface
// to ever audit for "does this leak an internal credential."
type LoginRole = "user" | "admin_tpo" | "admin_company";

// The tab you pick is a promise about who you are: a Student tab admits students only, and so on. Mellow's own
// people (superadmin, ops, marketing) are the exception — they may sign in from any tab. The server enforces this
// (User::LOGIN_PORTALS); this list mirrors it so the page can also refuse, and say which tab to use, on its own.
const PLATFORM_STAFF_ROLES: Role[] = ["superadmin", "admin_internal", "admin_marketing"];

// Each role gets its own accent so the whole card reacts to the selected
// tab (pill glow, ambient backdrop, header icon, CTA copy) instead of
// everything staying one flat indigo regardless of who's signing in —
// mirrors the per-role accent treatment /signup already uses for its
// account-type cards (see ACCOUNT_TYPES there).
const ROLE_TABS: {
  id: LoginRole;
  label: string;
  icon: typeof GraduationCap;
  subtitle: string;
  cta: string;
  /** The account roles this tab signs in (besides platform staff, who are admitted everywhere). */
  admits: Role[];
  /**
   * Switched off for now: the tab is not offered on the page. Nothing else about it is removed - its copy, accent and the
   * server-side portal all stay - so turning Hiring Partner sign-in back on is deleting one `hidden: true` line.
   */
  hidden?: boolean;
  accent: {
    idleIcon: string;
    activeIcon: string;
    pill: string;
    glow: string;
    ring: string;
    chipBg: string;
    chipBorder: string;
  };
}[] = [
  {
    id: "user",
    label: "Student",
    icon: GraduationCap,
    subtitle: "Sign in to practice, compete, and track every placement drive you're eligible for.",
    cta: "Launch Candidate Arena",
    admits: ["user"],
    accent: {
      idleIcon: "text-emerald-500/60 dark:text-emerald-400/50",
      activeIcon: "text-emerald-700 dark:text-emerald-400",
      pill: "bg-emerald-500/10 border-emerald-500/40",
      glow: "shadow-[0_0_18px_-6px_rgba(16,185,129,0.55)]",
      ring: "from-emerald-400/30 via-emerald-300/10 to-accent-primary/25",
      chipBg: "bg-emerald-500/10",
      chipBorder: "border-emerald-500/25",
    },
  },
  {
    id: "admin_tpo",
    label: "College TPO",
    icon: Building2,
    subtitle: "Sign in to run your campus placement pipeline, drives, and student readiness. Section coordinators sign in here too.",
    cta: "Enter Placement Console",
    admits: ["admin_tpo", "section_coordinator"],
    accent: {
      idleIcon: "text-indigo-500/60 dark:text-indigo-400/50",
      activeIcon: "text-indigo-600 dark:text-indigo-400",
      pill: "bg-indigo-500/10 border-indigo-500/40",
      glow: "shadow-[0_0_18px_-6px_rgba(99,102,241,0.55)]",
      ring: "from-indigo-400/30 via-indigo-300/10 to-accent-primary/25",
      chipBg: "bg-indigo-500/10",
      chipBorder: "border-indigo-500/25",
    },
  },
  {
    id: "admin_company",
    label: "Hiring Partner",
    icon: Briefcase,
    subtitle: "Sign in to manage your candidate pipeline, interviews, and hiring drives.",
    cta: "Enter Hiring Console",
    admits: ["admin_company"],
    hidden: true,
    accent: {
      idleIcon: "text-amber-500/60 dark:text-amber-400/50",
      activeIcon: "text-amber-700 dark:text-amber-400",
      pill: "bg-amber-500/10 border-amber-500/40",
      glow: "shadow-[0_0_18px_-6px_rgba(245,158,11,0.55)]",
      ring: "from-amber-400/30 via-amber-300/10 to-accent-secondary/25",
      chipBg: "bg-amber-500/10",
      chipBorder: "border-amber-500/25",
    },
  },
];

/** The tabs actually shown. Hidden ones (Hiring Partner, for now) stay defined above but are never offered. */
const VISIBLE_TABS = ROLE_TABS.filter((tab) => !tab.hidden);

/** Literal class names (Tailwind cannot see a computed `grid-cols-${n}`), one per possible number of tabs. */
const TAB_GRID: Record<number, string> = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3" };

// Local-dev convenience only. `IS_DEV` is `process.env.NODE_ENV !== "production"`,
// which Next.js/webpack inlines at build time — in a real `next build` this
// evaluates to the literal `false`, and Terser's dead-code elimination then
// strips the whole DEMO_LOGINS object (credentials included) out of the
// shipped bundle, the same way React strips its own dev-only code. This is
// NOT just hiding the panel with CSS: the plaintext strings themselves never
// reach the production JS. Verified by building and grepping `out/` for
// these values — see the verification step in this change's plan.
const IS_DEV = process.env.NODE_ENV !== "production";

const DEMO_LOGINS: Record<LoginRole, { email: string; password: string }> | null = IS_DEV
  ? {
      user: { email: "alex.chen@student.apex.edu", password: "alex_coder_codeforge" },
      admin_tpo: { email: "tpo@apex.edu.in", password: "apex_tpo_placement_2026" },
      admin_company: { email: "hiring@nimbuslabs.example.com", password: "nimbus_hiring_demo_26" },
    }
  : null;

/**
 * The server answers a sign-in through the wrong tab with "Choose the <Label> tab to sign in." If that names a tab this page is
 * not offering (Hiring Partner, for now), say so plainly instead of sending the visitor looking for a tab that is not there.
 */
function offerableMessage(message: string): string {
  const hiddenTab = ROLE_TABS.find((tab) => tab.hidden && message.includes(`Choose the ${tab.label} tab`));
  return hiddenTab ? `${hiddenTab.label} sign-in isn't available on this page right now.` : message;
}

const fieldVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" as const } },
};

const staggerContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
};

interface TwoFactorPrompt {
  challenge_token: string;
  masked_email: string;
  expires_in_seconds: number;
}

type LoginResponse =
  | { user: AuthUser; token: string }
  | { must_change_password: true; email: string; message: string }
  | {
      two_factor_required: true;
      challenge_token: string;
      email: string;
      masked_email: string;
      expires_in_seconds: number;
      message: string;
    };

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const publicStats = usePublicStats();
  const [selectedRole, setSelectedRole] = useState<LoginRole>("user");
  const [email, setEmail] = useState(DEMO_LOGINS ? DEMO_LOGINS.user.email : "");
  const [password, setPassword] = useState(DEMO_LOGINS ? DEMO_LOGINS.user.password : "");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forcePasswordResetEmail, setForcePasswordResetEmail] = useState<string | null>(null);
  const [redirectAfterLogin, setRedirectAfterLogin] = useState<string | null>(null);
  const [twoFactor, setTwoFactor] = useState<TwoFactorPrompt | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendInfo, setResendInfo] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Sent here because the server ended the session (the account was blocked, or signed out of every device):
  // say why, in the same banner a failed sign-in uses. Also capture any deep-link `?redirect=...` target
  // (e.g. clicking a Vault AI Interview link from email while signed out) and honour `?portal=tpo|student`
  // from account activation emails so College TPOs land directly on the College TPO tab.
  useEffect(() => {
    const notice = takeSignedOutNotice();
    if (notice) setError(notice);
    setRedirectAfterLogin(readRedirectParam());

    try {
      const params = new URLSearchParams(window.location.search);
      const portalParam = (params.get("portal") ?? params.get("role") ?? "").trim().toLowerCase();
      let resolvedRole: LoginRole | null = null;
      if (portalParam === "tpo" || portalParam === "admin_tpo" || portalParam === "college_tpo") {
        resolvedRole = "admin_tpo";
      } else if (portalParam === "student" || portalParam === "user") {
        resolvedRole = "user";
      } else if (portalParam === "company" || portalParam === "admin_company") {
        resolvedRole = "admin_company";
      }

      if (resolvedRole && VISIBLE_TABS.some((tab) => tab.id === resolvedRole)) {
        setSelectedRole(resolvedRole);
        if (DEMO_LOGINS) {
          setEmail(DEMO_LOGINS[resolvedRole].email);
          setPassword(DEMO_LOGINS[resolvedRole].password);
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Selecting a tab always updates which persona's copy/labels show; in dev
  // only, it also convenience-prefills that persona's demo credentials
  // (DEMO_LOGINS is null in production, so this is a no-op there).
  const handleTabClick = (role: LoginRole) => {
    setSelectedRole(role);
    // A "wrong tab" message is about the tab you just left.
    setError(null);
    if (DEMO_LOGINS) {
      setEmail(DEMO_LOGINS[role].email);
      setPassword(DEMO_LOGINS[role].password);
    }
  };

  const completeLogin = (token: string, user: AuthUser) => {
    const role = user.role;
    if (!PLATFORM_STAFF_ROLES.includes(role) && !activeTab.admits.includes(role)) {
      const own = VISIBLE_TABS.find((tab) => tab.admits.includes(role));
      setError(
        own
          ? `This is a ${own.label} account. Choose the ${own.label} tab to sign in.`
          : "Sign-in for this account type isn't available on this page right now."
      );
      setLoading(false);
      return;
    }

    login(token, user);
    router.push(resolvePostLoginRoute(user.role, redirectAfterLogin ?? readRedirectParam()));
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResendInfo(null);
    setLoading(true);

    try {
      const deviceTelemetry = await collectLoginTelemetry();
      const res = await api.post<LoginResponse>("/login", {
        email,
        password,
        portal: selectedRole,
        ...(deviceTelemetry ? { device_telemetry: deviceTelemetry } : {}),
      });

      // A password an admin/TPO generated on this account's behalf is a
      // one-time credential — the backend refuses to issue a real session
      // for it (see AuthController::login) and hands back this shape
      // instead, so route into the OTP-verified change-password flow
      // rather than treating it as a failed login.
      if ("must_change_password" in res) {
        setForcePasswordResetEmail(res.email);
        setLoading(false);
        return;
      }

      if ("two_factor_required" in res) {
        setTwoFactor({
          challenge_token: res.challenge_token,
          masked_email: res.masked_email,
          expires_in_seconds: res.expires_in_seconds,
        });
        setOtpCode("");
        setResendCooldown(30);
        setLoading(false);
        return;
      }

      completeLogin(res.token, res.user);
    } catch (err) {
      setError(err instanceof ApiError ? offerableMessage(err.message) : "Unable to sign in. Please try again.");
      setLoading(false);
    }
  };

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactor) return;
    setError(null);
    setResendInfo(null);
    setLoading(true);

    try {
      const deviceTelemetry = await collectLoginTelemetry();
      const res = await api.post<{ user: AuthUser; token: string }>("/login/two-factor/verify", {
        challenge_token: twoFactor.challenge_token,
        code: otpCode.trim(),
        ...(deviceTelemetry ? { device_telemetry: deviceTelemetry } : {}),
      });
      completeLogin(res.token, res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Verification failed. Please check the 6-digit code.");
      setLoading(false);
    }
  };

  const handleResendTwoFactor = async () => {
    if (!twoFactor || resendCooldown > 0 || loading) return;
    setError(null);
    setResendInfo(null);
    setLoading(true);
    try {
      const res = await api.post<{ masked_email: string; message: string }>("/login/two-factor/resend", {
        challenge_token: twoFactor.challenge_token,
      });
      setResendInfo(res.message || `New verification code sent to ${res.masked_email}.`);
      setResendCooldown(30);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not resend verification code.");
    } finally {
      setLoading(false);
    }
  };

  const activeTab = VISIBLE_TABS.find((tab) => tab.id === selectedRole) ?? VISIBLE_TABS[0];
  const ActiveIcon = activeTab.icon;
  const isStudent = selectedRole === "user";

  return (
    <AuthChrome altLabel="Create Account" altLabelShort="Sign up" altHref="/signup">
      {/* items-start on large screens: the sign-in card is anchored to the top and never moves when the left copy changes height with the tab. */}
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center lg:items-start">
        {/* Left Column: what this tab is for (5 cols). It swaps in place, with animation, as the tab changes. */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="hidden lg:block lg:col-span-5 pr-4"
        >
          <LoginShowcase role={selectedRole} stats={publicStats} />
        </motion.div>

        {/* Right Column: Production Login Card (7 cols) */}
        <div className="lg:col-span-7 lg:pt-10">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="relative w-full max-w-xl mx-auto"
          >
            {/* Ambient glow ring behind the card — crossfades to the
                selected role's accent instead of staying one flat gradient,
                so switching tabs reads as the whole card responding. */}
            <AnimatePresence>
              <motion.div
                key={selectedRole}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.65 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: "easeInOut" }}
                className={cn(
                  "absolute -inset-0.5 rounded-panel bg-gradient-to-r blur-lg pointer-events-none",
                  activeTab.accent.ring
                )}
              />
            </AnimatePresence>

            <div className="relative p-5 sm:p-8 rounded-panel bg-surface/90 backdrop-blur-xl border border-border-strong shadow-card space-y-5 sm:space-y-6 overflow-hidden">
              {/* Brand-gradient cap along the top edge, matching the same
                  accent line used on the marketing navbar/footer cards. */}
              <div className="absolute top-0 inset-x-0 h-px gradient-hairline opacity-80 pointer-events-none" />

              {/* Header Title */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={selectedRole}
                      initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      exit={{ opacity: 0, scale: 0.6, rotate: 8 }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                      className={cn(
                        "w-9 h-9 rounded-control flex items-center justify-center border shrink-0",
                        activeTab.accent.chipBg,
                        activeTab.accent.chipBorder
                      )}
                    >
                      <ActiveIcon className={cn("w-4.5 h-4.5", activeTab.accent.activeIcon)} />
                    </motion.div>
                  </AnimatePresence>
                  <h2 className="text-xl sm:text-2xl font-bold text-primary tracking-tight">
                    Welcome back
                  </h2>
                </div>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={selectedRole}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.2 }}
                    className="text-sm font-medium leading-relaxed text-text-secondary text-balance"
                  >
                    {activeTab.subtitle}
                  </motion.p>
                </AnimatePresence>
              </div>

              {/* 1. Account Role Selector Tabs — hidden during 2FA verification */}
              {!twoFactor && (
              <div className={cn("relative p-1 rounded-control bg-elevated border border-border-subtle grid gap-1", TAB_GRID[VISIBLE_TABS.length] ?? "grid-cols-3")}>
                {VISIBLE_TABS.map((tab) => {
                  const isActive = selectedRole === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleTabClick(tab.id)}
                      className="relative min-w-0 px-1 py-2 sm:py-2.5 rounded-control text-xs sm:text-sm font-semibold transition-colors duration-150"
                    >
                      {isActive && (
                        <motion.span
                          layoutId="role-pill"
                          className={cn(
                            "absolute inset-0 rounded-control border",
                            tab.accent.pill,
                            tab.accent.glow
                          )}
                          transition={{ type: "spring", stiffness: 500, damping: 34 }}
                        />
                      )}
                      <span
                        className={cn(
                          // Icon above the label on a phone — three side-by-side "icon + label" pills
                          // are wider than the card and ran into each other.
                          "relative z-10 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5",
                          isActive ? "text-primary" : "text-text-secondary hover:text-primary transition-colors"
                        )}
                      >
                        <motion.span
                          animate={{ scale: isActive ? 1.12 : 1 }}
                          transition={{ type: "spring", stiffness: 400, damping: 20 }}
                          className="flex"
                        >
                          <Icon
                            className={cn(
                              "w-3.5 h-3.5 shrink-0 transition-colors duration-200",
                              isActive ? tab.accent.activeIcon : tab.accent.idleIcon
                            )}
                          />
                        </motion.span>
                        <span className="text-center leading-tight sm:whitespace-nowrap">{tab.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              )}

              {/* Login Form or Two-Factor Verification */}
              {twoFactor ? (
                <form onSubmit={handleVerifyTwoFactor} className="space-y-4 text-sm">
                  <div className="flex items-start gap-3 rounded-control border border-indigo-500/25 bg-indigo-500/[0.06] p-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-indigo-500/15 text-indigo-500">
                      <ShieldCheck className="h-4 w-4" aria-hidden />
                    </span>
                    <div className="space-y-0.5 text-xs">
                      <p className="font-bold text-primary">Two-Factor Verification Required</p>
                      <p className="text-text-secondary leading-relaxed">
                        Enter the 6-digit verification code sent to <strong>{twoFactor.masked_email}</strong>.
                      </p>
                    </div>
                  </div>

                  <FormField label="6-Digit Verification Code *" icon={KeyRound}>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="000000"
                      aria-label="Two-factor verification code"
                      className={cn(authInputClass, "pl-9 pr-3 font-mono tracking-[0.25em] text-base")}
                      autoFocus
                    />
                  </FormField>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setTwoFactor(null);
                        setOtpCode("");
                        setError(null);
                        setResendInfo(null);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-text-muted hover:text-primary transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Use another account
                    </button>
                    <button
                      type="button"
                      onClick={handleResendTwoFactor}
                      disabled={resendCooldown > 0 || loading}
                      className="font-bold text-accent-primary hover:underline disabled:opacity-50"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                    </button>
                  </div>

                  {resendInfo && (
                    <div className="p-2.5 rounded-control bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                      {resendInfo}
                    </div>
                  )}

                  <AnimatePresence>
                    {error && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="p-3 rounded-control bg-status-danger/10 border border-status-danger/30 text-xs text-status-danger font-semibold">
                          {error}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AuthSubmitButton loading={loading}>Verify &amp; Sign In</AuthSubmitButton>
                </form>
              ) : (
              <motion.form
                variants={staggerContainer}
                initial="hidden"
                animate="show"
                onSubmit={handleLoginSubmit}
                className="space-y-4 text-sm"
              >
                {/* Most visitors arrive from Mellow Vault, the main product. One calm line, ahead of the fields, so nobody
                    goes looking for a second sign-up: the same email and password work here. */}
                <motion.div variants={fieldVariants}>
                  <div className="flex items-start gap-3 rounded-control border border-accent-primary/20 bg-accent-primary/[0.06] p-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-accent-primary/10 text-accent-primary">
                      <KeyRound className="h-3.5 w-3.5" aria-hidden />
                    </span>
                    <p className="text-xs font-medium leading-relaxed text-text-secondary">
                      <strong className="font-bold text-primary">Already on Mellow Vault?</strong> Sign in to AptRun with the same email and password you use there.
                    </p>
                  </div>
                </motion.div>

                <motion.div variants={fieldVariants}>
                  {/* "Email", not "Email or Handle": the server signs in by email address only, so a handle
                      typed here could never work. A text input (not type=email) keeps the browser from
                      second-guessing the address; the keyboard hints below give a phone the right keys and stop
                      it capitalising the first letter or autocorrecting the address. */}
                  <FormField label={isStudent ? "Email *" : "Staff / Institutional Email *"} icon={Mail}>
                    <input
                      type="text"
                      inputMode="email"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@domain.com"
                      className={cn(authInputClass, "pl-9 pr-3")}
                    />
                  </FormField>
                </motion.div>

                <motion.div variants={fieldVariants}>
                  <FormField
                    label="Password *"
                    icon={Lock}
                    hint={
                      <button
                        type="button"
                        onClick={() => setShowForgotModal(true)}
                        className="text-xs text-accent-primary hover:underline font-semibold py-1.5 -my-1.5"
                      >
                        Forgot password?
                      </button>
                    }
                  >
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={cn(authInputClass, "pl-9 pr-11 font-mono")}
                    />
                    {/* p-2 around the 16px eye: a thumb-sized target, not a 16px one. */}
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 p-2.5 text-text-muted hover:text-primary transition-colors"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={showPassword ? "hide" : "show"}
                          initial={{ opacity: 0, rotate: -45 }}
                          animate={{ opacity: 1, rotate: 0 }}
                          exit={{ opacity: 0, rotate: 45 }}
                          transition={{ duration: 0.15 }}
                          className="flex"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </motion.span>
                      </AnimatePresence>
                    </button>
                  </FormField>
                </motion.div>

                {/* Remember Me — a real sliding switch rather than a bare
                    checkbox, consistent with the sliding-pill language used
                    by the role tabs and theme toggle above. */}
                <motion.div variants={fieldVariants} className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rememberMe}
                      onClick={() => setRememberMe((v) => !v)}
                      className={cn(
                        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                        rememberMe ? "bg-accent-primary border-accent-primary" : "bg-elevated border-border-subtle"
                      )}
                    >
                      <motion.span
                        animate={{ x: rememberMe ? 18 : 0 }}
                        transition={{ type: "spring", stiffness: 500, damping: 32 }}
                        className="absolute left-0.5 top-[3px] h-3.5 w-3.5 rounded-full bg-white shadow-sm"
                      />
                    </button>
                    <span className="text-text-secondary text-sm font-medium">Remember this device for 30 days</span>
                  </label>
                </motion.div>

                {/* Auth Error Banner */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-3 rounded-control bg-status-danger/10 border border-status-danger/30 text-xs text-status-danger font-semibold">
                        {error}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Submit Action Button */}
                <motion.div variants={fieldVariants}>
                  <AuthSubmitButton loading={loading}>{activeTab.cta}</AuthSubmitButton>
                </motion.div>
              </motion.form>
              )}

              {/* Trust row — rendered as badge chips (matching the
                  "Enterprise & Campus Edition" pill up in the hero) instead
                  of bare monospace text, so credibility signals read as
                  deliberate UI rather than a footnote. */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 border-t border-border-subtle mt-2 pt-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-2xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Encrypted Credentials
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-2xs font-semibold text-indigo-700 dark:text-indigo-400">
                  <Fingerprint className="w-3.5 h-3.5" />
                  Role-Based Access
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-500/25 text-2xs font-semibold text-sky-700 dark:text-sky-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Real Judge Execution
                </span>
              </div>

              {/* Sign Up Redirect */}
              <div className="text-center text-sm font-medium text-text-secondary">
                Don&apos;t have an account yet?{" "}
                <Link
                  href={redirectAfterLogin ? `/signup?redirect=${encodeURIComponent(redirectAfterLogin)}` : "/signup"}
                  className="text-accent-primary font-bold hover:underline"
                >
                  Sign up now &rarr;
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <ForgotPasswordModal open={showForgotModal} onClose={() => setShowForgotModal(false)} />

      {/* First-login gate: a one-time (admin/TPO-generated) password never
          reaches the dashboard directly — this forces an OTP-verified
          permanent password first. */}
      <ForcePasswordResetModal
        open={forcePasswordResetEmail !== null}
        email={forcePasswordResetEmail ?? ""}
        onCancel={() => setForcePasswordResetEmail(null)}
        onComplete={(token, user) => {
          setForcePasswordResetEmail(null);
          completeLogin(token, user);
        }}
        onTwoFactorRequired={(challenge) => {
          setForcePasswordResetEmail(null);
          setTwoFactor({
            challenge_token: challenge.challenge_token,
            masked_email: challenge.masked_email,
            expires_in_seconds: challenge.expires_in_seconds,
          });
          setOtpCode("");
          setResendCooldown(30);
        }}
      />
    </AuthChrome>
  );
}
