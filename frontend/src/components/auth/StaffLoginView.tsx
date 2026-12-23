"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, Mail, Eye, EyeOff, ShieldAlert, ShieldCheck, ArrowLeft, KeyRound } from "lucide-react";
import { AuthChrome } from "@/components/auth/AuthChrome";
import { FormField, authInputClass } from "@/components/auth/FormField";
import { AuthSubmitButton } from "@/components/auth/AuthSubmitButton";
import { ForcePasswordResetModal } from "@/components/auth/ForcePasswordResetModal";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { AuthUser, homeRouteForRole } from "@/lib/auth";
import { useAuth } from "@/lib/AuthContext";
import { collectLoginTelemetry } from "@/lib/device/loginTelemetry";

const IS_DEV = process.env.NODE_ENV !== "production";

const DEMO_LOGINS: Record<"superadmin" | "admin_staff" | "admin_marketing", { label: string; email: string; password: string }> | null =
  IS_DEV
    ? {
        superadmin: { label: "Superadmin", email: "aryan@mellow.ai", password: "super_secure_key_2026" },
        admin_staff: { label: "AptRun Staff", email: "priya@mellow.ai", password: "mellow_staff_ops_99" },
        admin_marketing: { label: "AptRun Marketing", email: "marketing@mellow.ai", password: "mellow_marketing_growth_26" },
      }
    : null;

interface TwoFactorPrompt {
  challenge_token: string;
  masked_email: string;
  expires_in_seconds: number;
}

type LoginResponse =
  | { user: AuthUser; token: string }
  | { must_change_password: true; email: string; message: string }
  | { two_factor_required: true; challenge_token: string; email: string; masked_email: string; expires_in_seconds: number; message: string };

/**
 * Unlisted sign-in portal for AptRun superadmin, operations staff (`admin_internal`),
 * and marketing (`admin_marketing`) accounts. Deliberately kept separate from customer `/login`.
 */
export function StaffLoginView() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forcePasswordResetEmail, setForcePasswordResetEmail] = useState<string | null>(null);
  const [twoFactor, setTwoFactor] = useState<TwoFactorPrompt | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendInfo, setResendInfo] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const finishSignIn = (token: string, user: AuthUser) => {
    if (!["superadmin", "admin_internal", "admin_marketing"].includes(user.role)) {
      setError("This sign-in is for AptRun staff accounts only.");
      setLoading(false);
      return;
    }
    login(token, user);
    router.push(homeRouteForRole(user.role));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResendInfo(null);
    setLoading(true);

    try {
      const deviceTelemetry = await collectLoginTelemetry();
      const res = await api.post<LoginResponse>("/login", {
        email,
        password,
        portal: "staff",
        ...(deviceTelemetry ? { device_telemetry: deviceTelemetry } : {}),
      });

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

      finishSignIn(res.token, res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in. Please try again.");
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
      finishSignIn(res.token, res.user);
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

  return (
    <AuthChrome altLabel="Student & Partner Login" altLabelShort="Customer login" altHref="/login">
      <div className="w-full max-w-md">
        <div className="relative p-6 sm:p-8 rounded-panel bg-surface/90 backdrop-blur-xl border border-border-strong shadow-card space-y-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-3xs font-bold uppercase tracking-wider bg-accent-primary/10 text-accent-primary border border-accent-primary/25">
              {twoFactor ? <ShieldCheck className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
              <span>{twoFactor ? "Two-Factor Verification" : "AptRun Staff"}</span>
            </span>
            <h2 className="text-2xl font-bold text-primary tracking-tight">
              {twoFactor ? "Verify your sign-in" : "Staff sign-in"}
            </h2>
            <p className="text-xs text-text-muted">
              {twoFactor
                ? `Enter the 6-digit verification code sent to ${twoFactor.masked_email}.`
                : "For authorized AptRun superadmin, staff, and marketing accounts only."}
            </p>
          </div>

          {!twoFactor && DEMO_LOGINS && (
            <div className="flex flex-wrap items-center gap-1.5 p-3 rounded-control bg-elevated/50 border border-dashed border-border-strong">
              {Object.values(DEMO_LOGINS).map((d) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => {
                    setEmail(d.email);
                    setPassword(d.password);
                  }}
                  className="px-2 py-0.5 rounded text-2xs font-medium border bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 border-amber-500/20 transition-colors"
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}

          {twoFactor ? (
            <form onSubmit={handleVerifyTwoFactor} className="space-y-4 text-xs">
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

              <div className="flex items-center justify-between gap-2 text-2xs">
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
                  <ArrowLeft className="w-3 h-3" /> Use another account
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
                <div className="p-2.5 rounded-control bg-emerald-500/10 border border-emerald-500/30 text-2xs text-emerald-500 font-medium">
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
                    <div className="p-2.5 rounded-control bg-status-danger/10 border border-status-danger/30 text-2xs text-status-danger font-medium">
                      {error}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AuthSubmitButton loading={loading}>Verify &amp; Enter Console</AuthSubmitButton>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <FormField label="Staff Email *" icon={Mail}>
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@aptrun.com"
                  className={cn(authInputClass, "pl-9 pr-3")}
                  autoFocus
                />
              </FormField>

              <FormField label="Password *" icon={Lock}>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={cn(authInputClass, "pl-9 pr-10 font-mono")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </FormField>

              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-2.5 rounded-control bg-status-danger/10 border border-status-danger/30 text-2xs text-status-danger font-medium">
                      {error}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AuthSubmitButton loading={loading}>Enter AptRun Console</AuthSubmitButton>
            </form>
          )}
        </div>
      </div>

      <ForcePasswordResetModal
        open={forcePasswordResetEmail !== null}
        email={forcePasswordResetEmail ?? ""}
        onCancel={() => setForcePasswordResetEmail(null)}
        onComplete={(token, loggedInUser) => {
          setForcePasswordResetEmail(null);
          finishSignIn(token, loggedInUser);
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
