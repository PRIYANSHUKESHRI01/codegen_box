import type { Metadata, Viewport } from "next";
import dynamic from "next/dynamic";
import localFont from "next/font/local";
import NextTopLoader from "nextjs-toploader";
import { AuthProvider } from "@/lib/AuthContext";
import { ImpersonationBanner } from "@/components/auth/ImpersonationBanner";
import { NotificationRuntime } from "@/components/notifications/NotificationRuntime";
import { ActivityRuntime } from "@/components/system/ActivityRuntime";
import { CookieConsentManager } from "@/components/privacy/CookieConsentManager";
import { InspectGuard } from "@/components/system/InspectGuard";
import { MobileExamGuard } from "@/components/system/MobileExamGuard";
import { RouteSyncGuard } from "@/components/navigation/RouteSyncGuard";
import { Toaster } from "@/components/ui/Toaster";
import { DialogHost } from "@/components/ui/DialogHost";
import { SITE_URL, buildPublicMetadata } from "@/lib/seo";
import "./globals.css";

// Lazy-load the floating AptBot FAQ & support drawer so it does not inflate the
// initial JS payload or block hydration on landing, login, and proctoring pages.
const AptBotWidget = dynamic(
  () => import("@/components/chat/AptBotWidget").then((m) => m.AptBotWidget),
  { ssr: false }
);

// Inter + JetBrains Mono are self-hosted (the latin-subset variable woff2
// files in ./fonts, the same files next/font/google used to fetch) instead of
// downloaded from Google at compile time. With next/font/google, a failed or
// flaky download made `next dev` compile the server and client bundles with
// different font class hashes, so <body> asked for `.__variable_X` classes the
// stylesheet never defined, `--font-sans` came out empty, the whole font stack
// became invalid and every page rendered in Times New Roman. Local files can't
// diverge, and `next build` for the BigRock/Vercel export no longer needs
// network access to Google.
const inter = localFont({
  src: "./fonts/Inter-latin-variable.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-latin-variable.woff2",
  weight: "100 800",
  style: "normal",
  variable: "--font-mono",
  display: "swap",
});

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();

const rootMeta = buildPublicMetadata({
  title: "AptRun — The Placement Sandbox for Colleges, Coding & AI Interviews",
  description:
    "AptRun is the campus placement platform for colleges and students: bulk student onboarding, recruiter mapping, proctored assessments, coding arena, AI mock interviews, weekly contest rewards, and Mellow Vault hiring.",
  path: "/",
  keywords: [
    "AptRun",
    "AptRun placement platform",
    "AptRun coding",
    "AptRun AI interview",
    "campus placements",
    "placement management system",
    "readiness score",
    "hire students",
    "proctored assessments",
    "AI interviews",
    "placement preparation",
    "TPO software",
    "job portal for students",
    "Mellow Vault",
    "weekly contest rewards",
  ],
});

export const metadata: Metadata = {
  ...rootMeta,
  metadataBase: new URL(SITE_URL),
  applicationName: "AptRun",
  authors: [{ name: "AptRun Team", url: SITE_URL }],
  creator: "Mellow Vault (Prayukti Development Private Limited)",
  publisher: "Mellow Vault",
  category: "Education & Placement Technology",
  ...(googleVerification ? { verification: { google: googleVerification } } : {}),
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F8FC" },
    { media: "(prefers-color-scheme: dark)", color: "#08090D" },
  ],
  width: "device-width",
  initialScale: 1,
};

// Inline script to prevent FOUC / theme flash before React hydrates
const themeInitScript = `
  (function() {
    try {
      var saved = localStorage.getItem('aptrun-theme');
      var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      var isDark = saved === 'dark' || (saved === 'system' && prefersDark);
      if (isDark) {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      } else {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {}
  })();
`;

const apiOrigin = (() => {
  const raw = process.env.NEXT_PUBLIC_API_URL;
  if (!raw || !/^https?:\/\//i.test(raw)) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
})();

const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api").replace(/\/$/, "");

// Preload active festival theme right in <head> on all pre-auth/public pages, login, and signup so seasonal animations start with the first paint instead of waiting for hydration.
const festivalPreloadScript = `
  (function() {
    try {
      var p = window.location && window.location.pathname;
      if (!p) return;
      var n = p.length > 1 ? p.replace(/\\/+$/, '') : p;
      var exact = ['/', '/login', '/signup', '/aptrun-staff', '/mellow-internal', '/about', '/colleges', '/contact', '/pricing', '/privacy', '/recruiters', '/rewards', '/students', '/terms', '/vault', '/verify'];
      var isPreAuth = exact.indexOf(n) !== -1 || n === '/blog' || n.indexOf('/blog/') === 0 || n === '/features' || n.indexOf('/features/') === 0;
      if (isPreAuth) {
        window.__aptrunFestivalPreload = fetch(${JSON.stringify(apiBase + "/public/festival")}, {
          headers: { Accept: 'application/json' }
        }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; });
      }
    } catch (e) {}
  })();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className="light">
      <head>
        {apiOrigin && (
          <>
            <link rel="preconnect" href={apiOrigin} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={apiOrigin} />
          </>
        )}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: festivalPreloadScript }} />
      </head>
      <body className={`${inter.variable} ${jetbrainsMono.variable} font-sans min-h-screen bg-background text-primary antialiased selection:bg-accent-primary/20 selection:text-accent-primary`}>
        {/* A thin top-of-page progress bar on every route change — this is
            the single biggest "feels instant" cue on a click-heavy dashboard:
            it gives immediate feedback on the click itself, well before the
            next route's data has even started loading. Patches next/link and
            router.push/replace automatically; no per-page wiring needed. */}
        <NextTopLoader color="#4F46E5" height={3} showSpinner={false} shadow="0 0 10px #4F46E5,0 0 5px #4F46E5" />
        {/* If Back / Forward ever leaves the address bar on one page and the screen on another, repair it (see the component). */}
        <RouteSyncGuard />
        <InspectGuard />
        <AuthProvider>
          <MobileExamGuard />
          {children}
          {/* Present on every page while a superadmin is looking at the product as someone else. */}
          <ImpersonationBanner />
          {/* The notification poll and the "it just happened" toasts, for whoever is signed in, on any page. */}
          <NotificationRuntime />
          {/* Where the signed-in person is (screen, time, scroll depth) for Superadmin → Live Activity. Silent; see lib/activityTracker. */}
          <ActivityRuntime />
          {/* Enterprise GDPR/DPDP Cookie & Privacy Consent banner + Preferences modal */}
          <CookieConsentManager />
          {/* AptBot Instant Placement & Support Chatbot */}
          <AptBotWidget />
        </AuthProvider>
        {/* The app's feedback toasts and confirm/prompt dialogs (lib/toast, lib/dialogs): mounted once, above every page,
            modal and drawer, so any handler anywhere can raise one without owning the markup. */}
        <Toaster />
        <DialogHost />
      </body>
    </html>
  );
}
