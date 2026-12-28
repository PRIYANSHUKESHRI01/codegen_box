"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Lock,
  Mail,
  User,
  GraduationCap,
  Check,
  Calendar,
  ArrowUpRight,
  Building2,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AuthChrome } from "@/components/auth/AuthChrome";
import { SignupShowcase } from "@/components/auth/SignupShowcase";
import { FormField, authInputClass } from "@/components/auth/FormField";
import { AuthSubmitButton } from "@/components/auth/AuthSubmitButton";
import { TalkToTeamModal } from "@/components/marketing-site/TalkToTeamModal";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { AuthUser, readRedirectParam, resolvePostLoginRoute } from "@/lib/auth";
import { useAuth } from "@/lib/AuthContext";
import { usePublicStats } from "@/lib/usePublicPlatformData";

const fieldVariants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } },
};

const staggerContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04, delayChildren: 0.06 } },
};

const STRENGTH_META = [
  { label: "Enter a password", tone: "text-text-muted", bar: "bg-elevated" },
  { label: "Weak", tone: "text-status-danger", bar: "bg-status-danger" },
  { label: "Fair", tone: "text-status-warning", bar: "bg-status-warning" },
  { label: "Good", tone: "text-accent-primary", bar: "bg-accent-primary" },
  { label: "Strong", tone: "text-status-success", bar: "bg-status-success" },
];

const GRAD_YEAR_OPTIONS = Array.from({ length: 15 }, (_, i) => 2018 + i);

export default function SignupPage() {
  const router = useRouter();
  const { login } = useAuth();
  const publicStats = usePublicStats();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [gradYear, setGradYear] = useState("2026");
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contactOpen, setContactOpen] = useState(false);

  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  const strength = password ? Object.values(checks).filter(Boolean).length : 0;

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreeTerms) return;

    setError(null);
    setLoading(true);

    try {
      const { user, token } = await api.post<{ user: AuthUser; token: string }>("/register", {
        name,
        email,
        password,
        password_confirmation: password,
        graduation_year: gradYear ? Number(gradYear) : undefined,
      });
      login(token, user);
      router.push(resolvePostLoginRoute(user.role, readRedirectParam()));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to create your account. Please try again.");
      setLoading(false);
    }
  };

  const redirectAfterAuth = readRedirectParam();
  const loginAltHref = redirectAfterAuth ? `/login?redirect=${encodeURIComponent(redirectAfterAuth)}` : "/login";

  return (
    <AuthChrome altLabel="Sign In Instead" altLabelShort="Sign in" altHref={loginAltHref}>
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-center">
        {/* Left Column: executive product showcase (6 cols) */}
        <div className="hidden lg:block lg:col-span-6 pr-2">
          <SignupShowcase stats={publicStats} />
        </div>

        {/* Right Column: sleek, well-proportioned signup card (6 cols) */}
        <div className="lg:col-span-6">
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[492px] mx-auto"
          >
            {/* Ambient card halo */}
            <div className="absolute -inset-0.5 rounded-[26px] bg-gradient-to-br from-emerald-400/25 via-indigo-400/15 to-accent-secondary/25 blur-lg opacity-65 pointer-events-none" />

            <div className="relative rounded-[24px] bg-surface/95 backdrop-blur-xl border border-border-strong shadow-card p-6 sm:p-7 space-y-5 overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-px gradient-hairline opacity-80 pointer-events-none" />

              {/* Card Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-[0_6px_16px_-6px_rgba(16,185,129,0.7)] ring-1 ring-inset ring-white/25">
                      <GraduationCap className="h-4.5 w-4.5" />
                    </span>
                    <h1 className="text-xl sm:text-2xl font-extrabold text-primary tracking-tight">
                      Create student account
                    </h1>
                  </div>
                  <p className="text-xs sm:text-13 font-medium text-text-secondary">
                    Free instant access — practice coding, AI interviews &amp; drives.
                  </p>
                </div>

                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-3xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  <Sparkles className="h-3 w-3" />
                  Free
                </span>
              </div>

              {/* Form */}
              <motion.form
                variants={staggerContainer}
                initial="hidden"
                animate="show"
                onSubmit={handleSignupSubmit}
                className="space-y-3.5 text-sm"
              >
                {/* Row 1: Full Name + Graduation Year */}
                <motion.div variants={fieldVariants} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-8">
                    <FormField label="Full Name *" icon={User}>
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Alex Chen"
                        className={cn(authInputClass, "pl-9 pr-3")}
                      />
                    </FormField>
                  </div>
                  <div className="sm:col-span-4">
                    <FormField label="Grad. Year" icon={Calendar}>
                      <select
                        value={gradYear}
                        onChange={(e) => setGradYear(e.target.value)}
                        aria-label="Graduation Year"
                        className={cn(authInputClass, "pl-9 pr-2.5")}
                      >
                        {GRAD_YEAR_OPTIONS.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </div>
                </motion.div>

                {/* Row 2: Email Address */}
                <motion.div variants={fieldVariants} className="space-y-1.5">
                  <FormField label="Email Address *" icon={Mail}>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@example.com"
                      className={cn(authInputClass, "pl-9 pr-3")}
                    />
                  </FormField>
                  <p className="text-2xs font-medium text-text-muted leading-snug">
                    Campus-onboarded students receive login credentials from their TPO. You can set a custom handle later in Profile Settings.
                  </p>
                </motion.div>

                {/* Row 3: Password + Segmented Strength Meter */}
                <motion.div variants={fieldVariants}>
                  <FormField
                    label="Password *"
                    icon={Lock}
                    hint={
                      password ? (
                        <span className={cn("text-2xs font-bold", STRENGTH_META[strength].tone)}>
                          {STRENGTH_META[strength].label}
                        </span>
                      ) : null
                    }
                  >
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className={cn(authInputClass, "pl-9 pr-11 font-mono")}
                    />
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

                  <AnimatePresence>
                    {password && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 space-y-2">
                          <div className="grid grid-cols-4 gap-1.5">
                            {[1, 2, 3, 4].map((step) => (
                              <div
                                key={step}
                                className={cn(
                                  "h-1.5 rounded-full transition-colors duration-200",
                                  strength >= step ? STRENGTH_META[strength].bar : "bg-elevated"
                                )}
                              />
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { ok: checks.length, text: "8+ chars" },
                              { ok: checks.upper, text: "Uppercase" },
                              { ok: checks.number, text: "Number" },
                              { ok: checks.symbol, text: "Symbol" },
                            ].map((rule) => (
                              <span
                                key={rule.text}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-3xs font-semibold border transition-colors",
                                  rule.ok
                                    ? "border-status-success/30 bg-status-success/10 text-status-success"
                                    : "border-border-subtle bg-elevated text-text-muted"
                                )}
                              >
                                <Check className="h-2.5 w-2.5" strokeWidth={2.75} />
                                {rule.text}
                              </span>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>

                {/* Terms Agreement */}
                <motion.div variants={fieldVariants} className="pt-0.5">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={agreeTerms}
                      onClick={() => setAgreeTerms((v) => !v)}
                      className={cn(
                        "mt-0.5 flex items-center justify-center w-4 h-4 rounded-[5px] border shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary",
                        agreeTerms ? "bg-accent-primary border-accent-primary" : "bg-elevated border-border-subtle"
                      )}
                    >
                      <AnimatePresence>
                        {agreeTerms && (
                          <motion.span
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ type: "spring", stiffness: 500, damping: 25 }}
                            className="flex"
                          >
                            <Check className="w-3 h-3 text-white" strokeWidth={3} />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>
                    <span className="text-text-secondary text-xs font-medium leading-relaxed">
                      I agree to the AptRun{" "}
                      <Link href="/terms" className="text-accent-primary font-semibold hover:underline">
                        Terms of Service
                      </Link>
                      ,{" "}
                      <Link href="/terms#honor-code" className="text-accent-primary font-semibold hover:underline">
                        Honor Code
                      </Link>
                      , and{" "}
                      <Link href="/privacy" className="text-accent-primary font-semibold hover:underline">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>
                </motion.div>

                {/* Error Banner */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div
                        role="alert"
                        className="p-3 rounded-control bg-status-danger/10 border border-status-danger/30 text-xs font-semibold text-status-danger leading-relaxed"
                      >
                        {error}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Submit */}
                <motion.div variants={fieldVariants} className="pt-0.5">
                  <AuthSubmitButton loading={loading} disabled={!agreeTerms}>
                    Create Account &amp; Continue
                  </AuthSubmitButton>
                </motion.div>
              </motion.form>

              {/* Footer links inside card: Sign In + Institutional Access */}
              <div className="space-y-3 border-t border-border-subtle pt-4">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-text-secondary">
                  <span>
                    Already registered?{" "}
                    <Link href={loginAltHref} className="text-accent-primary font-bold hover:underline">
                      Sign in &rarr;
                    </Link>
                  </span>
                  <span className="inline-flex items-center gap-1 text-3xs font-semibold text-status-success">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Encrypted
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated/60 px-3 py-2 text-2xs">
                  <span className="flex items-center gap-2 text-text-secondary font-medium">
                    <Building2 className="h-3.5 w-3.5 text-accent-primary shrink-0" />
                    <span>College TPO or Hiring Partner?</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setContactOpen(true)}
                    className="inline-flex items-center gap-0.5 font-bold text-accent-primary hover:underline shrink-0"
                  >
                    Talk to team
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <TalkToTeamModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </AuthChrome>
  );
}
