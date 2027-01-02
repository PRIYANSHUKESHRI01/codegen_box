<?php

use App\Http\Controllers\Api\AdminArticleController;
use App\Http\Controllers\Api\AdminArticleTopicController;
use App\Http\Controllers\Api\AdminCompanyController;
use App\Http\Controllers\Api\AdminContestController;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AdminHackathonController;
use App\Http\Controllers\Api\AdminStudentReportController;
use App\Http\Controllers\Api\AdminInterviewController;
use App\Http\Controllers\Api\AdminInterviewQuestionBankController;
use App\Http\Controllers\Api\AdminInterviewRoleTemplateController;
use App\Http\Controllers\Api\AdminInterviewTrackController;
use App\Http\Controllers\Api\AdminPlacementDriveController;
use App\Http\Controllers\Api\AdminProblemController;
use App\Http\Controllers\Api\TpoProblemController;
use App\Http\Controllers\Api\AdminSoftSkillController;
use App\Http\Controllers\Api\AdminSoftSkillQuestionBankController;
use App\Http\Controllers\Api\AdminVaultController;
use App\Http\Controllers\Api\AdminMockInterviewQuestionController;
use App\Http\Controllers\Api\AdminVaultQuestionController;
use App\Http\Controllers\Api\AptBotController;
use App\Http\Controllers\Api\ArticleController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\CookieConsentController;
use App\Http\Controllers\Api\ContestController;
use App\Http\Controllers\Api\ContestProctoringController;
use App\Http\Controllers\Api\GuardianController;
use App\Http\Controllers\Api\IntegrityController;
use App\Http\Controllers\Api\IntegrityReviewController;
use App\Http\Controllers\Api\ContestSubmissionController;
use App\Http\Controllers\Api\CompanyCandidateController;
use App\Http\Controllers\Api\CompanyCollegeController;
use App\Http\Controllers\Api\CompanyContestController;
use App\Http\Controllers\Api\CompanyDriveController;
use App\Http\Controllers\Api\CompanyHackathonController;
use App\Http\Controllers\Api\CompanyInterviewController;
use App\Http\Controllers\Api\CompanyInterviewRoleTemplateController;
use App\Http\Controllers\Api\CompanyInterviewTrackController;
use App\Http\Controllers\Api\CompanyPrepController;
use App\Http\Controllers\Api\CompanyProctoringController;
use App\Http\Controllers\Api\CompanyReportsController;
use App\Http\Controllers\Api\CompanySoftSkillController;
use App\Http\Controllers\Api\CompanyVaultController;
use App\Http\Controllers\Api\ContactRequestController;
use App\Http\Controllers\Api\CoordinatorNoteController;
use App\Http\Controllers\Api\CoordinatorProctoringController;
use App\Http\Controllers\Api\CoordinatorStudentController;
use App\Http\Controllers\Api\CoordinatorStudentReportController;
use App\Http\Controllers\Api\HackathonArenaController;
use App\Http\Controllers\Api\InterviewController;
use App\Http\Controllers\Api\InterviewSpeechController;
use App\Http\Controllers\Api\InterviewProctoringController;
use App\Http\Controllers\Api\InterviewQuestionBankController;
use App\Http\Controllers\Api\DailyChallengeController;
use App\Http\Controllers\Api\DrillController;
use App\Http\Controllers\Api\StudySittingController;
use App\Http\Controllers\Api\PracticeInterviewController;
use App\Http\Controllers\Api\CuratedInterviewSetController;
use App\Http\Controllers\Api\MockInterviewController;
use App\Http\Controllers\Api\VaultInterviewQualificationController;
use App\Http\Controllers\Api\VoiceVerificationController;
use App\Http\Controllers\Api\InterviewQuestionGenerationController;
use App\Http\Controllers\Api\InterviewTrackController;
use App\Http\Controllers\Api\InternalCustomerController;
use App\Http\Controllers\Api\JudgeResultController;
use App\Http\Controllers\Api\LeaderboardController;
use App\Http\Controllers\Api\LearningCentreController;
use App\Http\Controllers\Api\LearningStudioController;
use App\Http\Controllers\Api\ListeningLabController;
use App\Http\Controllers\Api\MarketingCampaignController;
use App\Http\Controllers\Api\MarketingContactRequestController;
use App\Http\Controllers\Api\MarketingLeadController;
use App\Http\Controllers\Api\MarketingTrackingController;
use App\Http\Controllers\Api\MySubmissionsController;
use App\Http\Controllers\Api\EmailPreferenceController;
use App\Http\Controllers\Api\NewsletterController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\PhoneVerificationController;
use App\Http\Controllers\Api\ProblemController;
use App\Http\Controllers\Api\AdminProjectLabController;
use App\Http\Controllers\Api\ProjectLabController;
use App\Http\Controllers\Api\ProjectWorkspaceController;
use App\Http\Controllers\Api\PublicController;
use App\Http\Controllers\Api\PublicBlogController;
use App\Http\Controllers\Api\PublicLandingController;
use App\Http\Controllers\Api\EditorialBlogController;
use App\Http\Controllers\Api\AdminCoreImportController;
use App\Http\Controllers\Api\AdminCoreTestController;
use App\Http\Controllers\Api\CoreTestProctoringController;
use App\Http\Controllers\Api\StudentCoreController;
use App\Http\Controllers\Api\TpoCoreInsightsController;
use App\Http\Controllers\Api\TpoCoreTestController;
use App\Http\Controllers\Api\AdminCoreQuestionController;
use App\Http\Controllers\Api\AdminCoreTaxonomyController;
use App\Http\Controllers\Api\BranchController;
use App\Http\Controllers\Api\CollegeDepartmentController;
use App\Http\Controllers\Api\PublicPlanController;
use App\Http\Controllers\Api\PublicVerifyController;
use App\Http\Controllers\Api\StudentCertificateController;
use App\Http\Controllers\Api\SuperAdminBranchController;
use App\Http\Controllers\Api\SuperAdminCertificateController;
use App\Http\Controllers\Api\SuperAdminDepartmentController;
use App\Http\Controllers\Api\TpoBranchController;
use App\Http\Controllers\Api\TpoCalendarController;
use App\Http\Controllers\Api\TpoPolicyController;
use App\Http\Controllers\Api\TpoRecruiterController;
use App\Http\Controllers\Api\PayuReturnController;
use App\Http\Controllers\Api\PayuWebhookController;
use App\Http\Controllers\Api\RazorpayWebhookController;
use App\Http\Controllers\Api\SoftSkillController;
use App\Http\Controllers\Api\SoftSkillProctoringController;
use App\Http\Controllers\Api\SpeakingPracticeController;
use App\Http\Controllers\Api\StudentCampusDriveController;
use App\Http\Controllers\Api\StudentCollegeAssessmentController;
use App\Http\Controllers\Api\StudentDriveController;
use App\Http\Controllers\Api\StudentLaunchpadProgramController;
use App\Http\Controllers\Api\StudentImportController;
use App\Http\Controllers\Api\StudentPreferencesController;
use App\Http\Controllers\Api\StudentProfileController;
use App\Http\Controllers\Api\StudentStatsController;
use App\Http\Controllers\Api\StudentVaultController;
use App\Http\Controllers\Api\SubmissionController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\SuperAdminAccountController;
use App\Http\Controllers\Api\SuperAdminCampusPartnerController;
use App\Http\Controllers\Api\SuperAdminCampusDriveController;
use App\Http\Controllers\Api\SuperAdminCollegeAssessmentController;
use App\Http\Controllers\Api\SuperAdminCollegeController;
use App\Http\Controllers\Api\SuperAdminLaunchpadProgramController;
use App\Http\Controllers\Api\SuperAdminManagementController;
use App\Http\Controllers\Api\SuperAdminEmployeeManagementController;
use App\Http\Controllers\Api\SuperAdminController;
use App\Http\Controllers\Api\SuperAdminFestivalController;
use App\Http\Controllers\Api\SuperAdminMarketingTeamController;
use App\Http\Controllers\Api\SuperAdminPlatformModuleController;
use App\Http\Controllers\Api\SuperAdminActivityController;
use App\Http\Controllers\Api\SuperAdminSupportController;
use App\Http\Controllers\Api\VaultAiResultController;
use App\Http\Controllers\Api\ProjectSubmitController;
use App\Http\Controllers\Api\SuperAdminWeeklyRewardController;
use App\Http\Controllers\Api\ActivityTrackController;
use App\Http\Controllers\Api\WeeklyRewardController;
use App\Http\Controllers\Api\SuperAdminCredentialController;
use App\Http\Controllers\Api\SuperAdminGeminiKeyController;
use App\Http\Controllers\Api\SuperAdminPaymentController;
use App\Http\Controllers\Api\SuperAdminReadinessController;
use App\Http\Controllers\Api\SuperAdminVaultAiController;
use App\Http\Controllers\Api\SuperAdminVaultProctoringController;
use App\Http\Controllers\Api\VaultPhoneProctorController;
use App\Http\Controllers\Api\SuperAdminPlanController;
use App\Http\Controllers\Api\SuperAdminSubscriptionController;
use App\Http\Controllers\Api\TpoContestController;
use App\Http\Controllers\Api\TpoCoordinatorController;
use App\Http\Controllers\Api\TpoInterviewController;
use App\Http\Controllers\Api\TpoInterviewRoleTemplateController;
use App\Http\Controllers\Api\TpoInterviewTrackController;
use App\Http\Controllers\Api\TpoLaunchpadProgramController;
use App\Http\Controllers\Api\TpoDriveApplicationController;
use App\Http\Controllers\Api\TpoDriveController;
use App\Http\Controllers\Api\TpoProctoringController;
use App\Http\Controllers\Api\TpoExamNetworkController;
use App\Http\Controllers\Api\TpoReportsController;
use App\Http\Controllers\Api\TpoSoftSkillController;
use App\Http\Controllers\Api\TpoStudentController;
use App\Http\Controllers\Api\TpoStudentNoteController;
use App\Http\Controllers\Api\TpoStudentReportController;
use App\Http\Controllers\Api\ReportDocumentController;
use App\Http\Controllers\Api\MellowVaultSyncApiController;
use App\Http\Controllers\Api\SectionInsightsController;
use App\Http\Controllers\Api\TpoStudentManageController;
use App\Http\Controllers\Api\TpoInterviewReportController;
use App\Http\Controllers\Api\StudentInterviewReportController;
use App\Http\Controllers\Api\VaultIntegrationController;
use App\Http\Controllers\Api\VaultProfileSyncController;
use App\Http\Controllers\Api\VocabularyController;
use App\Http\Controllers\Api\VocabularyProgressController;
use App\Http\Controllers\Api\SSOController;
use App\Models\User;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::post('/login/two-factor/verify', [AuthController::class, 'verifyTwoFactor'])->middleware('throttle:two-factor-verify');
Route::post('/login/two-factor/resend', [AuthController::class, 'resendTwoFactor'])->middleware('throttle:two-factor-resend');

// MellowVault 1-Click Single Sign-On (SSO)
Route::get('/sso/login', [SSOController::class, 'handleSSOLogin'])->name('sso.login')->middleware('throttle:sso-login');
// 1-click signed email invite landing straight into the developer's Vault AI Interview stack
Route::get('/vault/interview-open/{user}', [VaultProfileSyncController::class, 'openFromEmail'])
    ->name('vault.interview.open')
    ->middleware(['signed', 'throttle:30,1']);

// The AptRun Guardian (the Windows desktop agent that watches the operating system during a proctored attempt). It is a
// separate program with its own credentials, so these sit outside the student login: pairing redeems a one-time code, and
// every report after that carries a bearer token AND an Ed25519 signature. See App\Services\Integrity\GuardianService.
Route::get('/guardian/download', [GuardianController::class, 'download'])->middleware('throttle:guardian-download');
Route::post('/guardian/pair', [GuardianController::class, 'pair'])->middleware('throttle:guardian-pair');
Route::post('/guardian/beat', [GuardianController::class, 'beat'])->middleware('throttle:guardian-beat');
Route::post('/guardian/unpair', [GuardianController::class, 'unpair'])->middleware('throttle:guardian-beat');

// The public marketing site's "Talk to Our Team" form — unauthenticated,
// never creates a user account (see ContactRequest's own docblock for why).
Route::post('/contact-requests', [ContactRequestController::class, 'store'])
    ->middleware('throttle:contact-request');

// The public footer's newsletter signup — unauthenticated, its own tiny surface.
Route::post('/newsletter/subscribe', [NewsletterController::class, 'subscribe'])
    ->middleware('throttle:newsletter-subscribe');

// AptBot Interactive Chatbot & Support Ticket Routing
Route::get('/aptbot/faqs', [AptBotController::class, 'index']);
Route::post('/aptbot/support-ticket', [AptBotController::class, 'createTicket'])
    ->middleware('throttle:contact-request');

// The unsubscribe page behind the link in every nudge e-mail (and its List-Unsubscribe header). Signed, not
// authenticated: the person is reading an e-mail, not using the app. GET only shows the state; POST changes it.
Route::middleware(['signed', 'throttle:30,1'])->group(function () {
    Route::get('/email/preferences/{user}', [EmailPreferenceController::class, 'show'])->name('email.preferences');
    Route::post('/email/preferences/{user}', [EmailPreferenceController::class, 'update']);
});

// Public marketing campaign telemetry: 1x1 open beacon, safe link click redirect, and RFC 8058 one-click unsubscribe.
Route::middleware('throttle:240,1')->prefix('t/m')->group(function () {
    Route::get('/o/{token}', [MarketingTrackingController::class, 'open'])->name('marketing.track.open');
    Route::get('/c/{linkToken}/{token}', [MarketingTrackingController::class, 'click'])->name('marketing.track.click');
    Route::get('/u/{token}', [MarketingTrackingController::class, 'unsubscribeShow'])->name('marketing.track.unsubscribe');
    Route::post('/u/{token}', [MarketingTrackingController::class, 'unsubscribePost']);
});

// Vault AI Interview Back-Side Phone Camera (token-scoped via QR scan — no student login needed on phone).
Route::prefix('proctor-cam')->group(function () {
    Route::get('/resolve', [VaultPhoneProctorController::class, 'resolvePhone'])->middleware('throttle:vault-proctor-cam');
    Route::post('/{pairToken}/connect', [VaultPhoneProctorController::class, 'connectPhone'])->middleware('throttle:vault-proctor-cam');
    Route::post('/{pairToken}/heartbeat', [VaultPhoneProctorController::class, 'heartbeatPhone'])->middleware('throttle:vault-proctor-cam');
    Route::post('/{pairToken}/live-frame', [VaultPhoneProctorController::class, 'uploadLivePreviewFrame'])->middleware('throttle:vault-proctor-live');
    Route::post('/{pairToken}/photo', [VaultPhoneProctorController::class, 'uploadPhonePhoto'])->middleware('throttle:vault-proctor-photo');
    Route::post('/{pairToken}/disconnect', [VaultPhoneProctorController::class, 'disconnectPhone'])->middleware('throttle:vault-proctor-cam');
});

// The only unauthenticated data reads in this API — the public marketing
// landing page's real-numbers Stats section and Problem Explorer/navbar
// search preview. See PublicController's own docblock for exactly what's
// safe to expose here (aggregate counts + non-sensitive problem fields
// only, never a hidden test case).
Route::prefix('public')->middleware('throttle:60,1')->group(function () {
    Route::get('/stats', [PublicController::class, 'stats']);
    Route::get('/partners', [PublicController::class, 'partners']);
    Route::get('/partners/logo/{filename}', [PublicController::class, 'partnerLogo']);
    Route::get('/problems/sample', [PublicController::class, 'sampleProblems']);
    // The branch catalogue (names/codes only) every branch picker reads.
    Route::get('/branches', [BranchController::class, 'index']);

    // Public SEO Blog: index, category/tag/search filters, single post by slug, sitemap, RSS, engagement
    Route::get('/blog', [PublicBlogController::class, 'index']);
    Route::get('/blog/sitemap.xml', [PublicBlogController::class, 'sitemap']);
    Route::get('/blog/rss.xml', [PublicBlogController::class, 'rss']);
    Route::get('/blog/media/{filename}', [PublicBlogController::class, 'media']);
    Route::get('/blog/{slug}', [PublicBlogController::class, 'show']);
    Route::post('/blog/{slug}/engagement', [PublicBlogController::class, 'trackEngagement']);

    // Enterprise Cookie & Privacy Consent Management
    Route::get('/cookie-consent/policy', [CookieConsentController::class, 'policy']);
    Route::post('/cookie-consent', [CookieConsentController::class, 'store']);
});

// The pricing page's live price list. Its own named limiter, not the 60/min group above: the
// page polls it every few seconds, and a campus lab shares one IP across a whole class.
Route::get('/public/plans', [PublicPlanController::class, 'index'])->middleware('throttle:public-plans');

// The landing page's live numbers (tonight's contest, this week's vouchers, platform depth). Same kind of limiter as the price list: one visit is
// one request, but a campus lab shares an address. See LandingDataService for what is exposed (aggregates only).
Route::get('/public/landing', [PublicLandingController::class, 'show'])->middleware('throttle:public-landing');
Route::get('/public/festival', [PublicLandingController::class, 'festival'])->middleware('throttle:public-landing');
Route::get('/public/client-version', [PublicController::class, 'clientVersion'])->middleware('throttle:public-landing');

// Public certificate & credential verification + global search (HR / employers verify APTCERT... or APTUSR... IDs).
Route::get('/public/verify', [PublicVerifyController::class, 'verify'])->middleware('throttle:public-verify');
Route::get('/public/search', [PublicVerifyController::class, 'search'])->middleware('throttle:public-verify');
Route::get('/public/certificates/{code}/download', [PublicVerifyController::class, 'download'])->middleware('throttle:public-verify');

// Razorpay → us: payments, failures and refunds, whether or not the student's browser is still open.
// Unauthenticated by design; the HMAC signature over the raw body is the credential (see
// RazorpayWebhookController). Outside the throttled `public` group: a bursty sender must not be
// 429'd into a retry storm, so it has its own generous per-IP limiter.
Route::post('/webhooks/razorpay', RazorpayWebhookController::class)->middleware('throttle:payment-webhook');

// PayU → us, same idea: payment events carry PayU's response hash, refund/dispute events are unsigned
// (the optional ?token= secret + PayU's own API are what vet those — see PayuWebhookController).
Route::post('/webhooks/payu', PayuWebhookController::class)->middleware('throttle:payment-webhook');

// PayU's hosted page sending the STUDENT'S BROWSER back after paying / failing / cancelling (a form POST,
// so no login token — the signed transaction is the credential). Always answers with a redirect into the
// app; see PayuReturnController. GET is accepted only to bounce a stray visit to the billing page.
Route::match(['get', 'post'], '/payu/return', PayuReturnController::class)->middleware('throttle:payment-return');

// Mellow Vault → us: the pull API a Mellow Vault can reconcile against, the resume download for a listed
// student, and the "this student was hired" callback. Not a user's session: a shared bearer key (VAULT_API_KEY)
// is the credential, and with none configured every route here answers 503 (see AuthenticateVaultIntegration).
// The other direction — AptRun pushing profile.upsert / profile.withdraw — is the `vault:sync` command.
Route::prefix('vault/v1')
    ->middleware(['vault.integration', 'throttle:vault-integration'])
    ->group(function () {
        Route::get('/ping', [VaultIntegrationController::class, 'ping']);
        Route::get('/profiles', [VaultIntegrationController::class, 'index']);
        Route::get('/profiles/{profile:public_id}', [VaultIntegrationController::class, 'show']);
        Route::get('/profiles/{profile:public_id}/resume', [VaultIntegrationController::class, 'resume']);
        Route::post('/profiles/{profile:public_id}/status', [VaultIntegrationController::class, 'status']);
        Route::get('/ai-interviews', [VaultIntegrationController::class, 'aiInterviews']);
    });

// Mellow Vault developer synchronization API (independent learners & college students straight into developer_details_tb)
Route::prefix('vault/sync')->group(function () {
    Route::get('/health', [MellowVaultSyncApiController::class, 'health']);
    Route::post('/register-direct', [MellowVaultSyncApiController::class, 'registerDirect']);
    Route::post('/user/{user}', [MellowVaultSyncApiController::class, 'syncUser']);
    Route::get('/user/{user}/status', [MellowVaultSyncApiController::class, 'userStatus']);
    Route::post('/batch', [MellowVaultSyncApiController::class, 'syncBatch']);
    Route::post('/profile-completion', [VaultProfileSyncController::class, 'pushFromMellowVault'])->middleware('throttle:60,1');
    Route::post('/mv-profiles', [VaultProfileSyncController::class, 'pushBatchFromMellowVault'])->middleware('throttle:60,1');
});

// Mellow Vault score transfer API (transfer Vault AI Interview scores >= 60% with qualification message)
Route::prefix('vault/score-transfer')->group(function () {
    Route::get('/schema', [\App\Http\Controllers\Api\VaultScoreTransferApiController::class, 'schema']);
    Route::get('/logs', [\App\Http\Controllers\Api\VaultScoreTransferApiController::class, 'logs']);
    Route::post('/qualification/{qualification}', [\App\Http\Controllers\Api\VaultScoreTransferApiController::class, 'transferQualification']);
    Route::post('/interview/{interview}', [\App\Http\Controllers\Api\VaultScoreTransferApiController::class, 'transferInterview']);
    Route::post('/{record}/retry', [\App\Http\Controllers\Api\VaultScoreTransferApiController::class, 'retry']);
});

Route::prefix('password')->group(function () {
    Route::post('/forgot', [PasswordResetController::class, 'forgot'])
        ->middleware('throttle:password-reset-request');
    Route::post('/otp/verify', [PasswordResetController::class, 'verifyOtp'])
        ->middleware('throttle:password-reset-verify');
    Route::post('/reset', [PasswordResetController::class, 'reset'])
        ->middleware('throttle:password-reset-verify');
});

// Every signed-in request also passes two guards that read the account itself: a blocked
// account is refused at once (not just at its next login), and a superadmin's "view as"
// session may only read. See each middleware for the reasoning.
Route::middleware(['auth:sanctum', 'account.active', 'not.impersonating'])->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    // The browser's "I am here" report (which screen, how long, how far scrolled) for Superadmin → Live Activity.
    Route::post('/me/activity', [ActivityTrackController::class, 'store'])->middleware('throttle:activity-report');

    // Self-service account management — every role's shared Settings page.
    // Scoped entirely to $request->user(), so no role middleware is needed.
    Route::put('/me/profile', [AuthController::class, 'updateProfile']);
    Route::put('/me/password', [AuthController::class, 'updatePassword']);
    Route::post('/me/two-factor/toggle', [AuthController::class, 'toggleTwoFactor']);
    Route::post('/me/phone/verify', [PhoneVerificationController::class, 'verify'])->middleware('throttle:phone-verify');
    Route::post('/me/avatar', [AuthController::class, 'updateAvatar']);
    Route::delete('/me/avatar', [AuthController::class, 'deleteAvatar']);
    Route::get('/me/sessions', [AuthController::class, 'sessions']);
    Route::delete('/me/sessions/{tokenId}', [AuthController::class, 'revokeSession']);
    Route::get('/me/certificates', [StudentCertificateController::class, 'index']);
    Route::get('/me/cookie-consent', [CookieConsentController::class, 'mine']);

    // Authenticated student/user AptBot Support Ticket history & real-time two-way replies.
    Route::get('/aptbot/my-tickets', [AptBotController::class, 'myTickets']);
    Route::post('/aptbot/my-tickets/{supportTicket}/read', [AptBotController::class, 'markRead'])->whereNumber('supportTicket');
    Route::post('/aptbot/my-tickets/{supportTicket}/reply', [AptBotController::class, 'replyTicket'])->whereNumber('supportTicket');

    // The recruiter-ready profile extension (bio/links/skills/resume) —
    // student-only, see StudentProfileController's docblock on why this is
    // a separate controller from AuthController::updateProfile() above.
    Route::put('/me/student-profile', [StudentProfileController::class, 'update']);
    Route::post('/me/resume', [StudentProfileController::class, 'uploadResume']);
    Route::delete('/me/resume', [StudentProfileController::class, 'deleteResume']);
    Route::get('/me/resume', [StudentProfileController::class, 'downloadOwnResume']);

    // First-login onboarding + the preferences it collects (primary language,
    // skill level, goal, focus, pace) — student-only; see
    // StudentPreferencesController. The same answers are edited later from
    // Settings via PUT /me/preferences.
    Route::post('/me/onboarding', [StudentPreferencesController::class, 'complete']);
    Route::post('/me/onboarding/skip', [StudentPreferencesController::class, 'skip']);
    Route::put('/me/preferences', [StudentPreferencesController::class, 'update']);
    // The branch question: state your branch + what to lead with, ask later, or flag the college's label as wrong.
    Route::put('/me/branch', [StudentPreferencesController::class, 'branch']);
    Route::post('/me/branch/skip', [StudentPreferencesController::class, 'skipBranch']);
    Route::post('/me/branch/dispute', [StudentPreferencesController::class, 'disputeBranch']);
    Route::get('/me/language-insights', [StudentPreferencesController::class, 'languageInsights']);

    // Settings → Billing, and the /pricing page when signed in. mine()
    // branches internally per role (student's own/college coverage, TPO's
    // college, or "internal" for staff) — subscribe() further restricts
    // itself to role:user, so no route-level role middleware is needed here.
    Route::get('/me/subscription', [SubscriptionController::class, 'mine']);
    // A few bytes saying whether the plan changed, polled by every open dashboard — so a plan a
    // superadmin grants or cancels shows up on the student's screen within seconds. Deliberately
    // far cheaper than /me/subscription (no usage counts, no gateway call).
    Route::get('/me/plan-signal', [SubscriptionController::class, 'signal'])->middleware('throttle:plan-signal');
    // Live price of a cart — the same service prices the real checkout below.
    Route::get('/me/purchase-quote', [SubscriptionController::class, 'quote']);

    // In-app notifications (the bell) — every role, scoped to the caller. `signal` is what open tabs poll every
    // ~15 s: unread count + newest id, one aggregate query. See NotificationController.
    Route::prefix('notifications')->group(function () {
        Route::get('/signal', [NotificationController::class, 'signal'])->middleware('throttle:notification-signal');
        Route::get('/', [NotificationController::class, 'index'])->middleware('throttle:notifications');
        Route::get('/preferences', [NotificationController::class, 'preferences'])->middleware('throttle:notifications');
        Route::put('/preferences', [NotificationController::class, 'updatePreferences'])->middleware('throttle:notifications');
        Route::post('/read-all', [NotificationController::class, 'markAllRead'])->middleware('throttle:notifications');
        Route::delete('/read', [NotificationController::class, 'clearRead'])->middleware('throttle:notifications');
        Route::post('/{id}/read', [NotificationController::class, 'markRead'])->whereNumber('id')->middleware('throttle:notifications');
        Route::delete('/{id}', [NotificationController::class, 'destroy'])->whereNumber('id')->middleware('throttle:notifications');
    });

    // Paying for a plan (PayU hosted checkout — docs/payments-payu.md — or Razorpay Standard Checkout —
    // docs/payments-razorpay.md; config billing.gateway picks). There is no route that activates a paid plan
    // without a verified payment: /me/checkout opens an order on the active gateway, PayU's browser return
    // (/payu/return) or Razorpay's signed /me/checkout/verify callback reports the result, and the webhooks +
    // reconcile job are the safety nets behind them. Student-only (CheckoutController refuses everyone else).
    Route::post('/me/checkout', [CheckoutController::class, 'create'])->middleware('throttle:checkout-create');
    // A plan the superadmin has discounted by 100% is claimed here instead — no gateway, no payment (OfferRedemptionService).
    Route::post('/me/checkout/redeem', [CheckoutController::class, 'redeem'])->middleware('throttle:checkout-redeem');
    Route::post('/me/checkout/verify', [CheckoutController::class, 'verify'])->middleware('throttle:checkout-verify');
    Route::get('/me/payments', [CheckoutController::class, 'index']);
    Route::get('/me/payments/{publicId}', [CheckoutController::class, 'show'])->middleware('throttle:checkout-status');

    // Mellow-internal-staff-only: manage partner colleges and their TPO
    // accounts. A logged-in admin_tpo user gets a 403 from every route in
    // this group, so the Mellow dashboard is unreachable to them server-side.
    Route::middleware(['role:'.User::ROLE_ADMIN_INTERNAL.','.User::ROLE_SUPERADMIN, 'not.readonly.staff'])
        ->prefix('admin')
        ->group(function () {
            // Real, harmless aggregate counts — every admin_internal account
            // sees this regardless of granular permissions (superadmin
            // decides *management* access per section below, not whether an
            // employee can see the platform-wide pulse at all).
            Route::get('/overview', [AdminController::class, 'overview']);

            // Platform-wide Vault AI Interview results (accessible both to User Managers & Data Visualizers read-only)
            Route::middleware('permission:'.User::PERM_PLATFORM_USERS.','.User::PERM_SA_ANALYTICS.','.User::PERM_SA_USERS_DIR)
                ->get('/vault-ai/results', [VaultAiResultController::class, 'adminIndex']);

            // Each sub-group below requires the matching granular
            // permission (see User::hasPermission / EnsureUserHasPermission)
            // on top of the role check above — a superadmin always passes
            // every one of these regardless of their own `permissions`
            // column, which is only ever populated for admin_internal/
            // admin_marketing accounts.
            Route::middleware('permission:'.User::PERM_COLLEGES)->group(function () {
                Route::get('/colleges', [AdminController::class, 'colleges']);
                Route::post('/colleges', [AdminController::class, 'storeCollege']);
                Route::get('/colleges/{college}/tpos', [AdminController::class, 'collegeTpos']);
                Route::post('/tpos/{user}/toggle-block', [AdminController::class, 'toggleTpoBlock']);

                // Section Coordinator management on any college's behalf —
                // the support/onboarding escape hatch TpoCoordinatorController's
                // own admin_tpo-only routes can't provide to staff accounts
                // (they have no college_id of their own to scope by).
                Route::get('/colleges/{college}/coordinators', [AdminController::class, 'collegeCoordinators']);
                Route::post('/colleges/{college}/coordinators', [AdminController::class, 'storeCoordinatorForCollege']);
                Route::put('/coordinators/{user}', [AdminController::class, 'updateCoordinatorSection']);
                Route::post('/coordinators/{user}/toggle-block', [AdminController::class, 'toggleCoordinatorBlock']);

                // Institutional plans are admin-assigned (a college "buys the
                // whole sandbox" through a sales conversation) rather than
                // self-serve — see SubscriptionService::assignInstitutionPlan.
                Route::post('/colleges/{college}/subscription', [AdminController::class, 'assignCollegeSubscription']);
                Route::post('/colleges/{college}/subscription/cancel', [AdminController::class, 'cancelCollegeSubscription']);

                // Real-time seat-count tweak, distinct from the full
                // subscription (re)assignment above — see
                // SubscriptionService::adjustSeatLimit() for why this never
                // resets a renewal date or a demo countdown.
                Route::put('/colleges/{college}/seats', [AdminController::class, 'adjustCollegeSeats']);

                // White-glove path: Mellow staff run the same bulk student
                // import on a college's behalf (e.g. they emailed us their
                // spreadsheet instead of uploading it themselves) — part of
                // the same college-management workflow, same permission.
                // Which departments (Engineering, Management, Commerce, Arts …) the college runs.
                Route::get('/colleges/{college}/departments', [CollegeDepartmentController::class, 'showForCollege']);
                Route::put('/colleges/{college}/departments', [CollegeDepartmentController::class, 'updateForCollege']);

                Route::get('/students/import-template', [StudentImportController::class, 'template']);
                Route::get('/colleges/credential-overview', [StudentImportController::class, 'collegesCredentialOverview']);
                Route::post('/colleges/{college}/students/import', [StudentImportController::class, 'storeForCollege']);
                Route::get('/colleges/{college}/students/imports', [StudentImportController::class, 'indexForCollege']);
                Route::get('/colleges/{college}/students/imports/{studentImport}', [StudentImportController::class, 'showForCollege']);
                Route::get('/colleges/{college}/students/credential-status', [StudentImportController::class, 'credentialStatusForCollege']);
                Route::post('/colleges/{college}/students/resend-credentials', [StudentImportController::class, 'bulkResendForCollege']);
                Route::post('/colleges/{college}/students/{student}/resend-credentials', [StudentImportController::class, 'resendOneForCollege'])->whereNumber('student');
            });

            Route::middleware('permission:'.User::PERM_PLATFORM_USERS)->group(function () {
                Route::get('/users', [AdminController::class, 'users']);
                Route::post('/users', [AdminController::class, 'storeUser']);
                Route::post('/users/{user}/toggle-block', [AdminController::class, 'toggleUserBlock']);

                // Same student report TpoStudentReportController exposes to a
                // student's own college TPO, reachable here for any student
                // platform-wide — Platform Users' own "View Report" action.
                Route::get('/students/{student}/report', [AdminStudentReportController::class, 'show']);
                Route::get('/students/{student}/submissions/{submission}', [AdminStudentReportController::class, 'submission']);
                Route::get('/students/{student}/contest-submissions/{contestSubmission}', [AdminStudentReportController::class, 'contestSubmission']);
                Route::post('/students/{student}/reports', [ReportDocumentController::class, 'store'])->middleware('throttle:report-generate');
                Route::get('/students/{student}/reports', [ReportDocumentController::class, 'indexForStudent']);
                Route::get('/reports/{report}/download', [ReportDocumentController::class, 'download']);
                // Vault AI Interview results for one student (the Manage drawer) & PDF generation
                Route::get('/vault-ai/students/{student}/results', [VaultAiResultController::class, 'adminStudent']);
                Route::post('/vault-ai/results/{result}/report', [VaultAiResultController::class, 'adminGenerate'])->middleware('throttle:report-generate');
            });

            Route::middleware('permission:'.User::PERM_PLACEMENTS)->group(function () {
                // Shared placement catalog: companies + their prep content, and
                // the drives scheduled against them. TPOs map into this catalog
                // (see the tpo/ group below) rather than authoring it themselves.
                Route::get('/companies', [AdminCompanyController::class, 'index']);
                Route::post('/companies', [AdminCompanyController::class, 'store']);
                Route::post('/companies/{company}', [AdminCompanyController::class, 'update']);
                Route::get('/companies/{company}/prep-questions', [AdminCompanyController::class, 'prepQuestions']);
                Route::post('/companies/{company}/prep-questions', [AdminCompanyController::class, 'storePrepQuestion']);
                Route::delete('/prep-questions/{prepQuestion}', [AdminCompanyController::class, 'destroyPrepQuestion']);
                Route::get('/companies/{company}/recommended-problems', [AdminCompanyController::class, 'recommendedProblems']);
                Route::post('/companies/{company}/recommended-problems', [AdminCompanyController::class, 'storeRecommendedProblem']);
                Route::delete('/recommended-problems/{recommendedProblem}', [AdminCompanyController::class, 'destroyRecommendedProblem']);

                // Every company Ops adds now mandatorily provisions its own
                // admin_company dashboard login (see AdminCompanyController::
                // store()) — this replaced a separate storeCompanyTenant()
                // onboarding flow that used to live under its own permission.
                Route::post('/companies/{company}/subscription', [AdminCompanyController::class, 'assignSubscription']);
                Route::post('/companies/admins/{user}/toggle-block', [AdminCompanyController::class, 'toggleAdminBlock']);

                Route::get('/placement-drives', [AdminPlacementDriveController::class, 'index']);
                Route::post('/placement-drives', [AdminPlacementDriveController::class, 'store']);
                Route::post('/placement-drives/{placementDrive}', [AdminPlacementDriveController::class, 'update']);
                Route::delete('/placement-drives/{placementDrive}', [AdminPlacementDriveController::class, 'destroy']);
                Route::get('/placement-drives/{placementDrive}/applications', [AdminPlacementDriveController::class, 'applications']);

                // Mellow proactively proposing a drive to specific colleges —
                // distinct from the tpo/ group's self-service map(), since a
                // push like this needs the receiving college's consent first
                // (see TpoDriveController::pending()/respond()).
                Route::get('/partner-colleges', [AdminPlacementDriveController::class, 'partnerColleges']);
                Route::get('/placement-drives/{placementDrive}/mappings', [AdminPlacementDriveController::class, 'mappings']);
                Route::post('/placement-drives/{placementDrive}/map-colleges', [AdminPlacementDriveController::class, 'mapColleges']);
            });

            Route::middleware('permission:'.User::PERM_CONTESTS)->group(function () {

                // Exam integrity review: risk, the tamper-evident timeline, network and the encrypted evidence stills. What a
                // caller can see is decided by IntegrityReport::scopeFor() from their role (404, never 403, outside it).
                Route::get('/integrity', [IntegrityReviewController::class, 'index']);
                Route::get('/integrity/{uuid}', [IntegrityReviewController::class, 'show']);
                Route::get('/integrity/{uuid}/evidence/{evidence}', [IntegrityReviewController::class, 'evidence'])->whereNumber('evidence');
                // Contests are platform-run and centrally curated by Mellow
                // staff — never auto-generated, same as companies/drives above.
                Route::get('/contests', [AdminContestController::class, 'index']);
                Route::get('/contests/target-colleges', [AdminContestController::class, 'targetColleges']);
                Route::get('/contests/soft-skill-question-sets', [AdminContestController::class, 'softSkillQuestionSets']);
                Route::get('/contests/soft-skill-question-bank', [AdminContestController::class, 'softSkillQuestionBank']);
                Route::post('/contests/soft-skill-question-bank', [AdminContestController::class, 'storeSoftSkillBankQuestion']);
                Route::post('/contests/soft-skill-question-bank/generate', [AdminContestController::class, 'generateSoftSkillBankQuestions'])
                    ->middleware('throttle:ai-generation');
                Route::get('/contests/question-uploads/templates', [AdminContestController::class, 'questionUploadTemplates']);
                Route::get('/contests/question-uploads/template', [AdminContestController::class, 'downloadQuestionUploadTemplate']);
                Route::get('/contests/question-uploads/batches', [AdminContestController::class, 'questionUploadBatches']);
                Route::get('/contests/question-uploads/batches/{batch}', [AdminContestController::class, 'showQuestionUploadBatch']);
                Route::post('/contests/question-uploads/preview', [AdminContestController::class, 'previewQuestionUpload'])->middleware('throttle:20,1');
                Route::post('/contests/question-uploads/commit', [AdminContestController::class, 'commitQuestionUpload'])->middleware('throttle:20,1');
                Route::post('/contests', [AdminContestController::class, 'store']);
                Route::post('/contests/{contest}', [AdminContestController::class, 'update']);
                Route::delete('/contests/{contest}', [AdminContestController::class, 'destroy']);
                Route::post('/contests/{contest}/duplicate', [AdminContestController::class, 'duplicate']);
                Route::get('/contests/{contest}/problems', [AdminContestController::class, 'problems']);
                Route::post('/contests/{contest}/problems', [AdminContestController::class, 'storeProblem']);
                Route::delete('/contests/{contest}/problems/{contestProblem}', [AdminContestController::class, 'destroyProblem']);
                Route::get('/contests/{contest}/soft-skills/questions', [AdminContestController::class, 'softSkillQuestions']);
                Route::post('/contests/{contest}/soft-skills/questions', [AdminContestController::class, 'storeSoftSkillQuestion']);
                Route::delete('/contests/{contest}/soft-skills/questions/{assessmentQuestion}', [AdminContestController::class, 'destroySoftSkillQuestion']);
                Route::post('/contests/{contest}/soft-skills/questions/auto-fill', [AdminContestController::class, 'autoFillSoftSkillQuestions']);
                Route::post('/contests/{contest}/soft-skills/question-sets', [AdminContestController::class, 'attachSoftSkillQuestionSet']);
                Route::post('/contests/{contest}/colleges', [AdminContestController::class, 'updateColleges']);
                Route::post('/contests/{contest}/finalize', [AdminContestController::class, 'finalize']);

                Route::get('/contests/{contest}/report', [AdminContestController::class, 'report']);
                Route::get('/contests/{contest}/report/download', [AdminContestController::class, 'downloadReport']);
                Route::get('/contests/{contest}/participants', [AdminContestController::class, 'participants']);
                Route::get('/contests/{contest}/participants/{student}/submissions', [AdminContestController::class, 'participantSubmissions']);
            });

            Route::middleware('permission:'.User::PERM_INTERVIEWS)->group(function () {
                // AI Interviews — Mellow-curated general/company types only.
                // TPO/company each own their own types via their respective
                // controllers below (see AdminInterviewController's docblock).
                Route::get('/interviews', [AdminInterviewController::class, 'index']);
                Route::post('/interviews', [AdminInterviewController::class, 'store']);
                Route::post('/interviews/{interview}', [AdminInterviewController::class, 'update']);
                Route::delete('/interviews/{interview}', [AdminInterviewController::class, 'destroy']);
                Route::get('/interviews/{interview}/questions', [AdminInterviewController::class, 'questions']);
                Route::post('/interviews/{interview}/questions', [AdminInterviewController::class, 'storeQuestion']);
                Route::delete('/interviews/{interview}/questions/{interviewQuestion}', [AdminInterviewController::class, 'destroyQuestion']);
                Route::post('/interviews/{interview}/colleges', [AdminInterviewController::class, 'updateColleges']);

                // The Mock AI Interview question bank (domain -> stack -> 3 rounds): which stacks have questions, and the tools to fill them.
                Route::get('/mock-interview-bank/coverage', [AdminMockInterviewQuestionController::class, 'coverage']);
                Route::get('/mock-interview-bank/stacks/{stack}', [AdminMockInterviewQuestionController::class, 'show']);
                Route::post('/mock-interview-bank/rounds/{roundId}/questions', [AdminMockInterviewQuestionController::class, 'store']);
                Route::put('/mock-interview-bank/questions/{question}', [AdminMockInterviewQuestionController::class, 'update']);
                Route::delete('/mock-interview-bank/questions/{question}', [AdminMockInterviewQuestionController::class, 'destroy']);
                Route::get('/mock-interview-bank/template', [AdminMockInterviewQuestionController::class, 'template']);
                Route::post('/mock-interview-bank/import', [AdminMockInterviewQuestionController::class, 'import'])->middleware('throttle:20,1');

                Route::get('/interview-question-bank', [AdminInterviewQuestionBankController::class, 'index']);
                Route::post('/interview-question-bank', [AdminInterviewQuestionBankController::class, 'store']);
                Route::post('/interview-question-bank/{interviewQuestionBank}', [AdminInterviewQuestionBankController::class, 'update']);

                // Ops's own candidate-review queue for general/company
                // interviews — previously unneeded (nothing here was ever
                // reviewed candidate-by-candidate) until track rounds needed
                // it. A reviewer's per-response score + the finalize action
                // that computes a session's weighted composite and, if it
                // clears the round's threshold, auto-invites the candidate
                // into the next round — see InterviewTrackAdvancementService.
                Route::get('/interviews/{interview}/sessions', [AdminInterviewController::class, 'sessions']);
                Route::get('/interviews/{interview}/sessions/{interviewSession}/responses', [AdminInterviewController::class, 'responses']);
                Route::get('/interviews/{interview}/responses/{interviewResponse}/audio', [AdminInterviewController::class, 'responseAudio']);
                Route::post('/interviews/{interview}/sessions/{interviewSession}/reinstate', [AdminInterviewController::class, 'reinstateProctoring']);
                Route::post('/interviews/{interview}/responses/{interviewResponse}/score', [AdminInterviewController::class, 'scoreResponse']);
                Route::post('/interviews/{interview}/sessions/{interviewSession}/finalize', [AdminInterviewController::class, 'finalizeSession']);
                Route::post('/voice-verification/{user}/unblock', [VoiceVerificationController::class, 'unblock']);

                // Reusable role definitions (e.g. "Backend Developer —
                // Laravel & Next.js") driving consistent AI question
                // generation + scoring weights across an Interview Track's 3
                // rounds — see App\Models\InterviewRoleTemplate.
                Route::get('/interview-role-templates', [AdminInterviewRoleTemplateController::class, 'index']);
                Route::post('/interview-role-templates', [AdminInterviewRoleTemplateController::class, 'store']);
                Route::post('/interview-role-templates/{interviewRoleTemplate}', [AdminInterviewRoleTemplateController::class, 'update']);

                // The "Final Interview" 3-round pipeline container — see
                // AdminInterviewTrackController's docblock. Each round itself
                // is managed through the plain /interviews routes above.
                Route::get('/interview-tracks', [AdminInterviewTrackController::class, 'index']);
                Route::post('/interview-tracks', [AdminInterviewTrackController::class, 'store']);
                Route::post('/interview-tracks/{interviewTrack}', [AdminInterviewTrackController::class, 'update']);
                Route::delete('/interview-tracks/{interviewTrack}', [AdminInterviewTrackController::class, 'destroy']);
                Route::post('/interview-tracks/{interviewTrack}/colleges', [AdminInterviewTrackController::class, 'updateColleges']);
            });

            Route::middleware('permission:'.User::PERM_PROJECT_LAB)->group(function () {
                // Project Lab authoring (topics, hand-written SOWs, milestones)
                // and the submission review queue — see AdminProjectLabController.
                Route::get('/project-lab/topics', [AdminProjectLabController::class, 'topics']);
                Route::post('/project-lab/topics', [AdminProjectLabController::class, 'storeTopic']);
                Route::get('/project-lab/topics/{projectTopic}', [AdminProjectLabController::class, 'showTopic']);
                Route::put('/project-lab/topics/{projectTopic}', [AdminProjectLabController::class, 'updateTopic']);
                Route::delete('/project-lab/topics/{projectTopic}', [AdminProjectLabController::class, 'destroyTopic']);

                Route::get('/project-lab/submissions', [AdminProjectLabController::class, 'submissions']);
                Route::get('/project-lab/submissions/{submission}', [AdminProjectLabController::class, 'showSubmission']);
                Route::get('/project-lab/submissions/{submission}/snapshot', [AdminProjectLabController::class, 'downloadSnapshot']);
                // What is inside a submission (file list, one file as text), and the checkpoints the student saved along the way.
                Route::get('/project-lab/submissions/{submission}/files', [AdminProjectLabController::class, 'files']);
                Route::get('/project-lab/submissions/{submission}/file', [AdminProjectLabController::class, 'file']);
                Route::get('/project-lab/saves/{save}/download', [AdminProjectLabController::class, 'downloadSave']);
                Route::post('/project-lab/submissions/{submission}/review', [AdminProjectLabController::class, 'review']);
            });

            Route::middleware('permission:'.User::PERM_HACKATHONS)->group(function () {
                // Hack Arena hosting: Mellow Ops hosts the platform's own hackathons and
                // moderates partners'. See AdminHackathonController and the ManagesHackathons
                // concern it shares with the hiring-partner controller. A college TPO has no
                // route into any of this.
                Route::middleware('throttle:arena-host')->group(function () {
                    Route::get('/hackathons', [AdminHackathonController::class, 'index']);
                    Route::post('/hackathons', [AdminHackathonController::class, 'store']);
                    // Declared before {hackathon} so "colleges" is not mistaken for an id.
                    Route::get('/hackathons/colleges', [AdminHackathonController::class, 'colleges']);
                    Route::get('/hackathons/{hackathon}', [AdminHackathonController::class, 'show']);
                    Route::put('/hackathons/{hackathon}', [AdminHackathonController::class, 'update']);
                    Route::delete('/hackathons/{hackathon}', [AdminHackathonController::class, 'destroy']);
                    Route::post('/hackathons/{hackathon}/cover', [AdminHackathonController::class, 'uploadCover']);
                    Route::delete('/hackathons/{hackathon}/cover', [AdminHackathonController::class, 'deleteCover']);
                    Route::post('/hackathons/{hackathon}/publish', [AdminHackathonController::class, 'publish']);
                    Route::post('/hackathons/{hackathon}/unpublish', [AdminHackathonController::class, 'unpublish']);
                    Route::post('/hackathons/{hackathon}/pause', [AdminHackathonController::class, 'pause']);
                    Route::post('/hackathons/{hackathon}/resume', [AdminHackathonController::class, 'resume']);
                    Route::post('/hackathons/{hackathon}/end-now', [AdminHackathonController::class, 'endNow']);
                    Route::post('/hackathons/{hackathon}/toggle-featured', [AdminHackathonController::class, 'toggleFeatured']);
                    Route::post('/hackathons/{hackathon}/cancel', [AdminHackathonController::class, 'cancel']);
                    Route::post('/hackathons/{hackathon}/extend-deadline', [AdminHackathonController::class, 'extendDeadline']);
                    Route::get('/hackathons/{hackathon}/registrations', [AdminHackathonController::class, 'registrations']);
                    Route::get('/hackathons/{hackathon}/registrations/export', [AdminHackathonController::class, 'exportRegistrations']);
                    Route::get('/hackathons/{hackathon}/submissions', [AdminHackathonController::class, 'submissions']);
                    Route::post('/hackathons/{hackathon}/submissions/{submission}/score', [AdminHackathonController::class, 'scoreSubmission']);
                    Route::post('/hackathons/{hackathon}/submissions/{submission}/disqualify', [AdminHackathonController::class, 'disqualify']);
                    Route::post('/hackathons/{hackathon}/submissions/{submission}/reinstate', [AdminHackathonController::class, 'reinstate']);
                    Route::post('/hackathons/{hackathon}/publish-results', [AdminHackathonController::class, 'publishResults']);
                    Route::post('/hackathons/{hackathon}/announcements', [AdminHackathonController::class, 'storeAnnouncement']);
                    Route::delete('/hackathons/{hackathon}/announcements/{announcement}', [AdminHackathonController::class, 'destroyAnnouncement']);
                });
            });

            // Core Prep authoring (ECE / EEE / Mech / Civil technical questions): the question bank with its
            // review workflow, bulk import with a dry-run, taxonomy, coverage and student issue reports. Going
            // live to students is superadmin-only (see /superadmin/core/…).
            Route::middleware('permission:'.User::PERM_CORE_PREP)->prefix('core')->group(function () {
                Route::get('/taxonomy', [AdminCoreTaxonomyController::class, 'index']);
                Route::post('/subjects', [AdminCoreTaxonomyController::class, 'storeSubject']);
                Route::put('/subjects/{subject}', [AdminCoreTaxonomyController::class, 'updateSubject']);
                Route::delete('/subjects/{subject}', [AdminCoreTaxonomyController::class, 'destroySubject']);
                Route::post('/topics', [AdminCoreTaxonomyController::class, 'storeTopic']);
                Route::put('/topics/{topic}', [AdminCoreTaxonomyController::class, 'updateTopic']);
                Route::delete('/topics/{topic}', [AdminCoreTaxonomyController::class, 'destroyTopic']);
                Route::get('/coverage', [AdminCoreTaxonomyController::class, 'coverage']);

                Route::get('/questions', [AdminCoreQuestionController::class, 'index']);
                Route::post('/questions', [AdminCoreQuestionController::class, 'store']);
                Route::post('/questions/bulk-status', [AdminCoreQuestionController::class, 'bulkStatus']);
                Route::post('/questions/ai-draft', [AdminCoreQuestionController::class, 'aiDraft']);
                Route::get('/questions/{coreQuestion}', [AdminCoreQuestionController::class, 'show']);
                Route::put('/questions/{coreQuestion}', [AdminCoreQuestionController::class, 'update']);
                Route::post('/questions/{coreQuestion}/status', [AdminCoreQuestionController::class, 'setStatus']);
                Route::post('/questions/{coreQuestion}/fix-key', [AdminCoreQuestionController::class, 'fixKey']);
                Route::post('/questions/{coreQuestion}/image', [AdminCoreQuestionController::class, 'uploadImage']);
                Route::delete('/questions/{coreQuestion}/image', [AdminCoreQuestionController::class, 'removeImage']);
                Route::delete('/questions/{coreQuestion}', [AdminCoreQuestionController::class, 'destroy']);

                // Item analysis: recompute now (it also runs nightly); the flags themselves ride on /questions (?flagged=1).
                Route::post('/item-analysis/run', [AdminCoreQuestionController::class, 'runItemAnalysis']);

                Route::get('/reports', [AdminCoreQuestionController::class, 'reports']);
                Route::post('/reports/{report}/resolve', [AdminCoreQuestionController::class, 'resolveReport']);

                // The platform's own timed Core tests ("papers"): build from a blueprint or hand-pick, then publish.
                Route::get('/tests', [AdminCoreTestController::class, 'index']);
                Route::post('/tests', [AdminCoreTestController::class, 'store']);
                Route::get('/tests/pool', [AdminCoreTestController::class, 'pool']);
                Route::get('/tests/candidates', [AdminCoreTestController::class, 'candidates']);
                Route::get('/tests/{coreTest}', [AdminCoreTestController::class, 'show']);
                Route::put('/tests/{coreTest}', [AdminCoreTestController::class, 'update']);
                Route::delete('/tests/{coreTest}', [AdminCoreTestController::class, 'destroy']);
                Route::get('/tests/{coreTest}/questions', [AdminCoreTestController::class, 'questions']);
                Route::put('/tests/{coreTest}/questions', [AdminCoreTestController::class, 'setQuestions']);
                Route::post('/tests/{coreTest}/blueprint', [AdminCoreTestController::class, 'blueprint']);

                Route::get('/import-template', [AdminCoreImportController::class, 'template']);
                Route::get('/imports', [AdminCoreImportController::class, 'index']);
                Route::post('/imports', [AdminCoreImportController::class, 'store'])->middleware('throttle:20,1');
                Route::get('/imports/{import}', [AdminCoreImportController::class, 'show']);
                Route::post('/imports/{import}/commit', [AdminCoreImportController::class, 'commit'])->middleware('throttle:20,1');
            });

            Route::middleware('permission:'.User::PERM_SOFT_SKILLS)->group(function () {
                // Soft Skills — the third pillar alongside Contests/AI
                // Interviews (see SoftSkillAssessment's docblock). Only
                // ever creates/edits `general`-type assessments — tpo_mock/
                // company belong entirely to their owning college/company
                // (see AdminSoftSkillController::guardManagedElsewhere()).
                Route::get('/soft-skills', [AdminSoftSkillController::class, 'index']);
                Route::post('/soft-skills', [AdminSoftSkillController::class, 'store']);
                Route::post('/soft-skills/{softSkillAssessment}', [AdminSoftSkillController::class, 'update']);
                Route::delete('/soft-skills/{softSkillAssessment}', [AdminSoftSkillController::class, 'destroy']);
                Route::get('/soft-skills/{softSkillAssessment}/questions', [AdminSoftSkillController::class, 'questions']);
                Route::post('/soft-skills/{softSkillAssessment}/questions', [AdminSoftSkillController::class, 'storeQuestion']);
                Route::delete('/soft-skills/{softSkillAssessment}/questions/{assessmentQuestion}', [AdminSoftSkillController::class, 'destroyQuestion']);
                Route::post('/soft-skills/{softSkillAssessment}/questions/auto-fill', [AdminSoftSkillController::class, 'autoFillQuestions']);
                // The AptRun question-set library (with this caller's own "already used" markers), and building a test from one set.
                Route::get('/soft-skill-question-sets', [AdminSoftSkillController::class, 'questionSets']);
                Route::post('/soft-skills/{softSkillAssessment}/question-sets', [AdminSoftSkillController::class, 'attachQuestionSet']);

                // The shared question bank — reachable by every authoring
                // role (see routes below), registered here too since
                // Mellow Ops manages it directly. `generate` MUST be
                // declared before the `{softSkillQuestion}` wildcard route
                // below — same method, same segment count, so Laravel
                // matches whichever is declared first; wildcard-first would
                // swallow "generate" as an id and 404 on the lookup.
                Route::get('/soft-skill-question-bank', [AdminSoftSkillQuestionBankController::class, 'index']);
                Route::post('/soft-skill-question-bank', [AdminSoftSkillQuestionBankController::class, 'store']);
                Route::post('/soft-skill-question-bank/generate', [AdminSoftSkillQuestionBankController::class, 'generate'])
                    ->middleware('throttle:ai-generation');
                Route::post('/soft-skill-question-bank/{softSkillQuestion}', [AdminSoftSkillQuestionBankController::class, 'update']);
            });

            Route::middleware('permission:'.User::PERM_VAULT)->group(function () {
                // The Vault — students whose readiness score says they are ready to
                // be hired. Nothing is authored here (the score is what gets a
                // student in); this is oversight: the roster, a policy override to
                // hide a profile, and the state of the hand-off to Mellow Vault.
                Route::get('/vault/summary', [AdminVaultController::class, 'summary']);
                Route::get('/vault/profiles', [AdminVaultController::class, 'index']);
                Route::get('/vault/ai-interview-qualifiers', [AdminVaultController::class, 'aiInterviewQualifiers']);
                Route::post('/vault/profiles/{profile}/visibility', [AdminVaultController::class, 'updateVisibility']);
                Route::post('/vault/profiles/{profile}/resync', [AdminVaultController::class, 'resync']);
                Route::get('/vault/sync-events', [AdminVaultController::class, 'syncEvents']);
                Route::post('/vault/sync-events/retry', [AdminVaultController::class, 'retrySync']);
                Route::get('/mellow-vault/profile-invites', [VaultProfileSyncController::class, 'adminIndex']);
                Route::post('/mellow-vault/sync-profiles', [VaultProfileSyncController::class, 'adminSync']);

                // The Vault AI Interview question bank: which stacks are open to students and which are empty, and the tools
                // to fill them (one question at a time, or a spreadsheet). See CuratedQuestionAdmin.
                Route::get('/vault-ai/coverage', [AdminVaultQuestionController::class, 'coverage']);
                Route::get('/vault-ai/stacks/{stack}', [AdminVaultQuestionController::class, 'show']);
                Route::post('/vault-ai/sets/{setId}/questions', [AdminVaultQuestionController::class, 'store']);
                Route::put('/vault-ai/questions/{question}', [AdminVaultQuestionController::class, 'update']);
                Route::delete('/vault-ai/questions/{question}', [AdminVaultQuestionController::class, 'destroy']);
                Route::get('/vault-ai/template', [AdminVaultQuestionController::class, 'template']);
                Route::post('/vault-ai/import', [AdminVaultQuestionController::class, 'import'])->middleware('throttle:20,1');
            });

            Route::middleware('permission:'.User::PERM_ARTICLES)->group(function () {
                // Articles — Mellow's own knowledge-base content, organized
                // into topics (see ArticleTopic's docblock). Single-tier:
                // Ops authors, every student reads — no college/company
                // ownership split like Contest/Interview.
                Route::get('/article-topics', [AdminArticleTopicController::class, 'index']);
                Route::post('/article-topics', [AdminArticleTopicController::class, 'store']);
                Route::post('/article-topics/{articleTopic}', [AdminArticleTopicController::class, 'update']);
                Route::delete('/article-topics/{articleTopic}', [AdminArticleTopicController::class, 'destroy']);

                Route::get('/articles', [AdminArticleController::class, 'index']);
                Route::post('/articles', [AdminArticleController::class, 'store']);
                Route::get('/articles/{article}', [AdminArticleController::class, 'show']);
                Route::post('/articles/{article}', [AdminArticleController::class, 'update']);
                Route::delete('/articles/{article}', [AdminArticleController::class, 'destroy']);
            });

            Route::middleware('permission:'.User::PERM_PROBLEM_BANK)->group(function () {
                Route::get('/problems', [AdminProblemController::class, 'index']);
                Route::put('/problems/{problem}', [AdminProblemController::class, 'update']);
            });

            Route::middleware('permission:'.User::PERM_PROBLEM_BANK.','.User::PERM_CONTESTS)->group(function () {
                Route::post('/problems/preview-sql', [AdminProblemController::class, 'previewSql']);
                Route::post('/problems', [AdminProblemController::class, 'store']);
            });

            Route::middleware('permission:'.User::PERM_CUSTOMERS)->group(function () {
                // Mellow Internal's own "My Customers" surface — converted
                // Mellow Direct leads handed off from Marketing on purchase (see
                // LeadAssignmentService::convertLead). Scoped to
                // assigned_internal_id for an admin_internal actor, unscoped for
                // superadmin, exactly like the marketing/ group below scopes to
                // assigned_marketing_id.
                Route::get('/customers', [InternalCustomerController::class, 'index']);
                Route::get('/customers/{customer}', [InternalCustomerController::class, 'show']);
                Route::post('/customers/{customer}/notes', [InternalCustomerController::class, 'storeNote']);
            });
        });

    // Superadmin-only: a trust tier above admin_internal — the only role
    // that can see/manage OTHER staff and superadmin accounts, and read the
    // platform's real audit trail. admin_internal is excluded from this
    // group entirely (not just its own routes above), unlike the "colleges"
    // endpoints which superadmin reuses from the admin_internal group below.
    // Superadmin monitoring & analytics (read-only `GET` views assignable via `staff.view:...` to AptRun Staff,
    // while `SuperAdmin` always passes). Mutations and sensitive endpoints below stay strictly `role:superadmin`.
    Route::prefix('superadmin')->group(function () {
        Route::middleware('staff.view:'.User::PERM_SA_OVERVIEW)->group(function () {
            Route::get('/overview', [SuperAdminController::class, 'overview']);
            Route::get('/traffic-pulse', [SuperAdminController::class, 'trafficPulse']);
            Route::get('/attention', [SuperAdminActivityController::class, 'attention'])->middleware('throttle:superadmin-activity');
        });

        Route::middleware('staff.view:'.User::PERM_SA_ANALYTICS)->group(function () {
            Route::get('/students/readiness-summary', [SuperAdminController::class, 'readinessSummary']);
            Route::get('/students/readiness-export', [SuperAdminController::class, 'exportReadinessReport']);
            Route::middleware('throttle:superadmin-activity')->prefix('activity')->group(function () {
                Route::get('/patterns', [SuperAdminActivityController::class, 'patterns']);
                Route::get('/bounce-insights', [SuperAdminActivityController::class, 'bounceInsights']);
                Route::get('/feature-usage', [SuperAdminActivityController::class, 'featureUsage']);
                Route::get('/usage-timeline', [SuperAdminActivityController::class, 'usageTimeline']);
                Route::get('/glance', [SuperAdminActivityController::class, 'glance']);
            });
        });

        Route::middleware('staff.view:'.User::PERM_SA_ACTIVITY.','.User::PERM_SA_TPO_ACTIVITY.','.User::PERM_SA_COLLEGE_STUDENTS_ACTIVITY.','.User::PERM_COLLEGES)
            ->middleware('throttle:superadmin-activity')
            ->prefix('activity')
            ->group(function () {
                Route::get('/colleges/report', [SuperAdminActivityController::class, 'collegesReport']);
                Route::get('/colleges/{college}/report', [SuperAdminActivityController::class, 'collegeReport'])->whereNumber('college');
            });

        Route::middleware('staff.view:'.User::PERM_SA_ACTIVITY.','.User::PERM_SA_TPO_ACTIVITY.','.User::PERM_SA_COLLEGE_STUDENTS_ACTIVITY.','.User::PERM_COLLEGES)
            ->middleware('throttle:superadmin-activity')
            ->prefix('activity')
            ->group(function () {
                Route::get('/live', [SuperAdminActivityController::class, 'live']);
                Route::get('/pulse', [SuperAdminActivityController::class, 'pulse']);
                Route::get('/colleges', [SuperAdminActivityController::class, 'colleges']);
                Route::get('/colleges/{college}', [SuperAdminActivityController::class, 'college']);
                Route::get('/colleges/{college}/people', [SuperAdminActivityController::class, 'people']);
                Route::get('/visitors', [SuperAdminActivityController::class, 'visitors']);
                Route::get('/users/{user}', [SuperAdminActivityController::class, 'person']);
                Route::get('/sign-ins', [SuperAdminActivityController::class, 'signIns']);
            });

        Route::middleware('staff.view:'.User::PERM_SA_USERS_DIR.','.User::PERM_SA_COLLEGE_STUDENTS_ACTIVITY.','.User::PERM_COLLEGES)->group(function () {
            Route::get('/users/{user}/export-report', [SuperAdminController::class, 'exportUserReport']);
        });

        Route::middleware('staff.view:'.User::PERM_SA_USERS_DIR)->group(function () {
            Route::get('/users', [SuperAdminController::class, 'users']);
            Route::get('/users/export', [SuperAdminController::class, 'exportUsers']);
            Route::get('/users/facets', [SuperAdminController::class, 'directoryFacets']);
            Route::get('/users/{user}/detail', [SuperAdminController::class, 'showUser']);
            Route::get('/vault-ai/students/{user}', [SuperAdminVaultAiController::class, 'show']);
            Route::get('/readiness/{user}', [SuperAdminReadinessController::class, 'show']);
            Route::get('/vault-proctoring/sessions', [SuperAdminVaultProctoringController::class, 'sessions']);
            Route::get('/vault-proctoring/sessions/{interviewSession}', [SuperAdminVaultProctoringController::class, 'showSession']);
            Route::delete('/vault-proctoring/sessions/{interviewSession}/photos', [SuperAdminVaultProctoringController::class, 'destroySessionPhotos'])
                ->middleware('throttle:superadmin-sensitive');
            Route::get('/vault-proctoring/students/{user}', [SuperAdminVaultProctoringController::class, 'studentPhotos']);
            Route::delete('/vault-proctoring/students/{user}/photos', [SuperAdminVaultProctoringController::class, 'destroyStudentPhotos'])
                ->middleware('throttle:superadmin-sensitive');
            Route::delete('/vault-proctoring/photos', [SuperAdminVaultProctoringController::class, 'destroyAllPhotos'])
                ->middleware('throttle:superadmin-sensitive');
            Route::get('/vault-proctoring/photos/{photo}', [SuperAdminVaultProctoringController::class, 'showPhoto']);
            Route::delete('/vault-proctoring/photos/{photo}', [SuperAdminVaultProctoringController::class, 'destroyPhoto'])
                ->middleware('throttle:superadmin-sensitive');
        });

        Route::middleware('staff.view:'.User::PERM_SA_MARKETING_VIEW)->group(function () {
            Route::get('/marketing-performance', [SuperAdminController::class, 'marketingPerformance']);
            Route::get('/marketing-team', [SuperAdminMarketingTeamController::class, 'index']);
            Route::get('/marketing-team/{user}/workload', [SuperAdminMarketingTeamController::class, 'workload']);
            Route::get('/marketing-employees', [SuperAdminMarketingTeamController::class, 'activeEmployees']);
        });

        Route::middleware('staff.view:'.User::PERM_SA_BILLING_VIEW)->group(function () {
            Route::get('/payments', [SuperAdminPaymentController::class, 'index']);
            Route::get('/subscriptions', [SuperAdminSubscriptionController::class, 'index']);
            Route::get('/students/search', [SuperAdminSubscriptionController::class, 'searchStudents']);
            Route::get('/plans', [SuperAdminPlanController::class, 'index']);
        });

        Route::middleware('staff.view:'.User::PERM_SA_AUDIT_INFRA)->group(function () {
            Route::get('/audit-logs', [SuperAdminController::class, 'auditLogs']);
            Route::get('/judge-nodes', [SuperAdminController::class, 'judgeNodes']);
            Route::get('/infrastructure/health', [SuperAdminController::class, 'infrastructureHealth']);
            Route::get('/infrastructure/client-release', [SuperAdminController::class, 'clientReleaseState']);
            Route::get('/feature-flags', [SuperAdminController::class, 'featureFlags']);
            Route::get('/festivals', [SuperAdminFestivalController::class, 'index']);
            Route::get('/voice-verification', [VoiceVerificationController::class, 'adminIndex']);
        });

        // Static paths under college-assessments remain superadmin-only and MUST sit before `{collegeAssessment}` below.
        Route::middleware('role:'.User::ROLE_SUPERADMIN)->group(function () {
            Route::get('/college-assessments/builder-options', [SuperAdminCollegeAssessmentController::class, 'builderOptions']);
            Route::get('/college-assessments/students', [SuperAdminCollegeAssessmentController::class, 'students']);
        });

        // Campus Drive Studio read endpoints (Superadmin always passes; permitted staff read-only)
        Route::middleware('staff.view:'.User::PERM_SA_CAMPUS_DRIVES)->group(function () {
            Route::get('/campus-drives/builder-options', [SuperAdminCampusDriveController::class, 'builderOptions']);
            Route::get('/campus-drives/cohort-preview', [SuperAdminCampusDriveController::class, 'cohortPreview']);
            Route::get('/campus-drives/analytics', [SuperAdminCampusDriveController::class, 'analytics']);
            Route::get('/campus-drives', [SuperAdminCampusDriveController::class, 'index']);
            Route::get('/campus-drives/results', [SuperAdminCampusDriveController::class, 'results']);
            Route::get('/campus-drives/results/export', [SuperAdminCampusDriveController::class, 'exportCsv']);
        });

        // AptBot Support Desk read & preview (Superadmin or delegated staff with `sa_support_tickets`)
        Route::middleware('staff.view:'.User::PERM_SA_SUPPORT_TICKETS)->group(function () {
            Route::get('/support-tickets', [SuperAdminSupportController::class, 'index']);
            Route::get('/support-tickets/{supportTicket}', [SuperAdminSupportController::class, 'show'])->whereNumber('supportTicket');
            Route::post('/support-tickets/{supportTicket}/preview-email', [SuperAdminSupportController::class, 'previewEmail'])->whereNumber('supportTicket');
        });

        // AptBot Support Desk mutations (Superadmin or non-readonly delegated staff with `sa_support_tickets`)
        Route::middleware(['staff.view:'.User::PERM_SA_SUPPORT_TICKETS, 'not.readonly.staff'])->group(function () {
            Route::patch('/support-tickets/{supportTicket}/status', [SuperAdminSupportController::class, 'updateStatus'])->whereNumber('supportTicket');
            Route::post('/support-tickets/{supportTicket}/reply', [SuperAdminSupportController::class, 'reply'])->whereNumber('supportTicket');
        });

        Route::middleware('staff.view:'.User::PERM_SA_ACADEMICS_VIEW)->group(function () {
            Route::get('/college-assessments', [SuperAdminCollegeAssessmentController::class, 'index']);
            Route::get('/college-assessments/{collegeAssessment}', [SuperAdminCollegeAssessmentController::class, 'show']);
            Route::get('/college-assessments/{collegeAssessment}/export', [SuperAdminCollegeAssessmentController::class, 'exportCsv']);
            Route::get('/launchpad-programs', [SuperAdminLaunchpadProgramController::class, 'index']);
            Route::get('/launchpad-programs/proctoring/photos/{photo}', [SuperAdminVaultProctoringController::class, 'showPhoto']);
            Route::get('/launchpad-programs/{launchpadProgram}', [SuperAdminLaunchpadProgramController::class, 'show']);
            Route::get('/launchpad-programs/{launchpadProgram}/students/{user}/proctoring', [SuperAdminLaunchpadProgramController::class, 'studentProctoring']);
            Route::get('/launchpad-programs/{launchpadProgram}/export', [SuperAdminLaunchpadProgramController::class, 'exportCsv']);
            Route::get('/colleges/credential-overview', [StudentImportController::class, 'collegesCredentialOverview']);
            Route::get('/colleges/{college}/students/credential-status', [StudentImportController::class, 'credentialStatusForCollege']);
            Route::get('/weekly-rewards', [SuperAdminWeeklyRewardController::class, 'index']);
            Route::get('/weekly-rewards/winners', [SuperAdminWeeklyRewardController::class, 'winners']);
            Route::get('/departments', [SuperAdminDepartmentController::class, 'index']);
            Route::get('/branches', [SuperAdminBranchController::class, 'index']);
            Route::get('/platform-modules', [SuperAdminPlatformModuleController::class, 'index']);
        });
    });

    // Strict Superadmin-only mutations, staff RBAC governance, credentials, Gemini keys, and destructive actions.
    Route::middleware('role:'.User::ROLE_SUPERADMIN)
        ->prefix('superadmin')
        ->group(function () {
            Route::get('/staff-templates', [SuperAdminController::class, 'staffRoleTemplates']);
            Route::post('/users/bulk-action', [SuperAdminController::class, 'bulkAction']);
            Route::post('/users', [SuperAdminController::class, 'storeUser']);
            Route::post('/users/{user}/toggle-block', [SuperAdminController::class, 'toggleBlock']);
            Route::post('/users/{user}/reinstate-proctoring', [SuperAdminController::class, 'reinstateProctoring'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/voice-verification/{user}/unblock', [VoiceVerificationController::class, 'unblock']);
            Route::post('/voice-verification/{user}/reset', [VoiceVerificationController::class, 'adminReset']);
            Route::post('/voice-verification/{user}/block', [VoiceVerificationController::class, 'adminBlock']);
            Route::post('/users/{user}/permissions', [SuperAdminController::class, 'updatePermissions']);
            // Both re-check the caller's own password, so they share a tight per-user limiter (see AppServiceProvider).
            Route::post('/users/{user}/reset-password', [SuperAdminController::class, 'resetPassword'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/users/{user}/sync-mellow-vault', [MellowVaultSyncApiController::class, 'syncUser']);
            Route::get('/users/{user}/mellow-vault-status', [MellowVaultSyncApiController::class, 'userStatus']);
            Route::post('/mellow-vault/batch-sync', [MellowVaultSyncApiController::class, 'syncBatch']);
            // The temporary login an account was issued, until its owner replaces it. Unlock = re-enter your own password
            // (10 minutes, this session only); both are limited and audited, and nothing here is ever cached.
            Route::get('/credentials/status', [SuperAdminCredentialController::class, 'status']);
            Route::post('/credentials/unlock', [SuperAdminCredentialController::class, 'unlock'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/credentials/lock', [SuperAdminCredentialController::class, 'lock']);
            Route::post('/users/{user}/credentials', [SuperAdminCredentialController::class, 'reveal'])
                ->middleware('throttle:superadmin-credentials');
            // Rename a partner college, change its code / location, or correct its TPO's name and login email. Open TPO and
            // student screens pick it up on their next plan-signal check (profile_signature). A new TPO email re-asks for the caller's password.
            Route::put('/colleges/{college}', [SuperAdminCollegeController::class, 'update'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/colleges/{college}/push-mail/toggle', [SuperAdminCollegeController::class, 'togglePushMail']);
            Route::get('/campus-partners', [SuperAdminCampusPartnerController::class, 'index']);
            Route::post('/campus-partners', [SuperAdminCampusPartnerController::class, 'store']);
            Route::match(['put', 'post'], '/campus-partners/{campusPartner}', [SuperAdminCampusPartnerController::class, 'update']);
            Route::delete('/campus-partners/{campusPartner}', [SuperAdminCampusPartnerController::class, 'destroy']);
            Route::post('/campus-partners/colleges/{college}/toggle-visibility', [SuperAdminCampusPartnerController::class, 'toggleCollegeVisibility']);
            Route::post('/campus-partners/colleges/{college}/logo', [SuperAdminCampusPartnerController::class, 'upsertCollegePartner']);
            Route::post('/colleges/{college}/students/resend-credentials', [StudentImportController::class, 'bulkResendForCollege']);
            Route::post('/colleges/{college}/students/{student}/resend-credentials', [StudentImportController::class, 'resendOneForCollege'])->whereNumber('student');
            Route::post('/tpo-push-mail/toggle', [SuperAdminController::class, 'toggleTpoPushMail']);
            Route::get('/colleges/{college}/deletion-preview', [SuperAdminController::class, 'collegeDeletionPreview']);
            Route::delete('/colleges/{college}', [SuperAdminController::class, 'destroyCollege'])
                ->middleware('throttle:superadmin-sensitive');
            // The marketing team: who is on it, what each is carrying, hand their work over, delete one (re-asks for the caller's password).
            Route::post('/marketing-team/{user}/reassign', [SuperAdminMarketingTeamController::class, 'reassign'])
                ->middleware('throttle:superadmin-sensitive');
            Route::delete('/marketing-team/{user}', [SuperAdminMarketingTeamController::class, 'destroy'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/marketing-team/assign-leads', [SuperAdminMarketingTeamController::class, 'assignLeads']);
            // Whole sections switched on/off for every student (Merchant Navy). The switch is explicit and audited.
            Route::put('/platform-modules/{key}', [SuperAdminPlatformModuleController::class, 'update'])
                ->middleware('throttle:superadmin-sensitive');
            // Landing-page seasonal festivals (Christmas, Diwali, New Year, etc.): toggle on/off anytime and tune effects.
            Route::post('/festivals/disable-all', [SuperAdminFestivalController::class, 'disableAll'])
                ->middleware('throttle:superadmin-sensitive');
            Route::put('/festivals/{key}', [SuperAdminFestivalController::class, 'update'])
                ->middleware('throttle:superadmin-sensitive');
            // The weekly leaderboard's voucher cards: pick the cards for this week or any of the next few (?week=YYYY-MM-DD, a Monday),
            // copy a week's setup forward, see the board, and work the winners ledger (who was sent which voucher).
            Route::post('/weekly-rewards/copy', [SuperAdminWeeklyRewardController::class, 'copy'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/weekly-rewards/winners/finalize', [SuperAdminWeeklyRewardController::class, 'finalizeWeek'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/weekly-rewards/give-coupon', [SuperAdminWeeklyRewardController::class, 'giveCoupon'])
                ->middleware('throttle:superadmin-sensitive');
            Route::patch('/weekly-rewards/winners/{winner}', [SuperAdminWeeklyRewardController::class, 'updateWinner'])
                ->middleware('throttle:superadmin-sensitive');
            Route::put('/weekly-rewards/{card}', [SuperAdminWeeklyRewardController::class, 'update'])
                ->middleware('throttle:superadmin-sensitive');

            Route::post('/feature-flags/{flag}/toggle', [SuperAdminController::class, 'toggleFeatureFlag']);
            Route::post('/infrastructure/fix', [SuperAdminController::class, 'fixInfrastructure'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/infrastructure/clear-client-cache', [SuperAdminController::class, 'clearAllClientCaches'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/infrastructure/force-logout-all', [SuperAdminController::class, 'forceLogoutAllClients'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/infrastructure/workspace-launch', [SuperAdminController::class, 'updateWorkspaceLaunch'])
                ->middleware('throttle:superadmin-sensitive');

            // One account, any role: the 360° "Manage" drawer and its hand tools. Everything that
            // can lock someone out, impersonate or destroy re-asks for the caller's own password.
            Route::get('/users/{user}/manage', [SuperAdminAccountController::class, 'show']);
            Route::put('/users/{user}', [SuperAdminAccountController::class, 'update']);
            Route::post('/users/{user}/revoke-sessions', [SuperAdminAccountController::class, 'revokeSessions'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/users/{user}/impersonate', [SuperAdminAccountController::class, 'impersonate'])
                ->middleware('throttle:superadmin-sensitive');
            Route::get('/users/{user}/deletion-preview', [SuperAdminAccountController::class, 'deletionPreview']);
            Route::delete('/users/{user}', [SuperAdminAccountController::class, 'destroy'])
                ->middleware('throttle:superadmin-sensitive');

            // Superadmin Accounts & Login Security Telemetry (create/list/delete superadmins,
            // full IP/network/browser/laptop login logs, and trusted laptop/IP allowlists).
            Route::get('/superadmins', [SuperAdminManagementController::class, 'index']);
            Route::post('/superadmins', [SuperAdminManagementController::class, 'store'])
                ->middleware('throttle:superadmin-sensitive');
            Route::get('/superadmins/{user}', [SuperAdminManagementController::class, 'show']);
            Route::delete('/superadmins/{user}', [SuperAdminManagementController::class, 'destroy'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/superadmins/{user}/trusted-devices', [SuperAdminManagementController::class, 'addTrustedDevice'])
                ->middleware('throttle:superadmin-sensitive');
            Route::delete('/superadmins/{user}/trusted-devices/{device}', [SuperAdminManagementController::class, 'removeTrustedDevice'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/superadmins/{user}/security-policy', [SuperAdminManagementController::class, 'updateSecurityPolicy'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/superadmins/{user}/revoke-session/{tokenId}', [SuperAdminManagementController::class, 'revokeSession'])
                ->middleware('throttle:superadmin-sensitive');
            Route::get('/superadmin-logins', [SuperAdminManagementController::class, 'loginLogs']);

            // Unified Employee Management (Superadmins + AptRun Staff + AptRun Marketing):
            // Onboarding & direct password provisioning, HRIS profile & shift windows, Office WiFi vs WFH toggles,
            // per-session revocation, CSV export, safe offboarding, & IP audit logs.
            Route::get('/employees', [SuperAdminEmployeeManagementController::class, 'index']);
            Route::post('/employees', [SuperAdminEmployeeManagementController::class, 'store'])
                ->middleware('throttle:superadmin-sensitive');
            Route::get('/employees/export', [SuperAdminEmployeeManagementController::class, 'exportCsv']);
            Route::get('/employees/{user}', [SuperAdminEmployeeManagementController::class, 'show']);
            Route::put('/employees/{user}', [SuperAdminEmployeeManagementController::class, 'updateProfile'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/employees/{user}/set-password', [SuperAdminEmployeeManagementController::class, 'setPassword'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/employees/{user}/work-mode', [SuperAdminEmployeeManagementController::class, 'updateWorkMode'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/employees/bulk-work-mode', [SuperAdminEmployeeManagementController::class, 'bulkUpdateWorkMode'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/employees/{user}/revoke-sessions', [SuperAdminEmployeeManagementController::class, 'revokeSessions'])
                ->middleware('throttle:superadmin-sensitive');
            Route::delete('/employees/{user}/sessions/{tokenId}', [SuperAdminEmployeeManagementController::class, 'revokeSingleSession'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/employees/{user}/offboard', [SuperAdminEmployeeManagementController::class, 'offboard'])
                ->middleware('throttle:superadmin-sensitive');
            Route::get('/office-networks', [SuperAdminEmployeeManagementController::class, 'officeNetworks']);
            Route::post('/office-networks', [SuperAdminEmployeeManagementController::class, 'storeOfficeNetwork'])
                ->middleware('throttle:superadmin-sensitive');
            Route::put('/office-networks/{officeNetwork}', [SuperAdminEmployeeManagementController::class, 'updateOfficeNetwork'])
                ->middleware('throttle:superadmin-sensitive');
            Route::delete('/office-networks/{officeNetwork}', [SuperAdminEmployeeManagementController::class, 'destroyOfficeNetwork'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/office-networks/test-ip', [SuperAdminEmployeeManagementController::class, 'testIp']);
            Route::get('/employee-access-logs', [SuperAdminEmployeeManagementController::class, 'accessLogs']);

            // Verifiable Certificates (templates, one-click quick-issue, export, issue single/batch, inspect, edit, resend, revoke, reinstate, delete)
            Route::get('/certificates/templates', [SuperAdminCertificateController::class, 'templates']);
            Route::post('/certificates/templates', [SuperAdminCertificateController::class, 'storeTemplate']);
            Route::delete('/certificates/templates/{template}', [SuperAdminCertificateController::class, 'destroyTemplate']);
            Route::get('/certificates/export', [SuperAdminCertificateController::class, 'export']);
            Route::post('/certificates/quick-issue', [SuperAdminCertificateController::class, 'quickIssue']);
            Route::get('/certificates', [SuperAdminCertificateController::class, 'index']);
            Route::post('/certificates', [SuperAdminCertificateController::class, 'store']);
            Route::post('/certificates/bulk-delete', [SuperAdminCertificateController::class, 'bulkDestroy']);
            Route::get('/certificates/{certificate}', [SuperAdminCertificateController::class, 'show']);
            Route::put('/certificates/{certificate}', [SuperAdminCertificateController::class, 'update']);
            Route::delete('/certificates/{certificate}', [SuperAdminCertificateController::class, 'destroy']);
            Route::post('/certificates/{certificate}/resend', [SuperAdminCertificateController::class, 'resend']);
            Route::post('/certificates/{certificate}/revoke', [SuperAdminCertificateController::class, 'revoke']);
            Route::post('/certificates/{certificate}/reinstate', [SuperAdminCertificateController::class, 'reinstate']);

            // Subscriptions: grant, extend and cancel.
            Route::post('/users/{user}/subscription', [SuperAdminSubscriptionController::class, 'grant'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/subscriptions/{subscription}/extend', [SuperAdminSubscriptionController::class, 'extend'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/subscriptions/{subscription}/cancel', [SuperAdminSubscriptionController::class, 'cancel'])
                ->middleware('throttle:superadmin-sensitive');
            // Plans & Pricing mutations
            Route::put('/plans/{plan:code}', [SuperAdminPlanController::class, 'update'])
                ->middleware('throttle:superadmin-sensitive');
            Route::put('/plans/{plan:code}/entitlements', [SuperAdminPlanController::class, 'updateEntitlements'])
                ->middleware('throttle:superadmin-sensitive');

            // Departments & Branches mutations
            Route::post('/departments', [SuperAdminDepartmentController::class, 'store']);
            Route::put('/departments/{department:code}', [SuperAdminDepartmentController::class, 'update']);
            Route::delete('/departments/{department:code}', [SuperAdminDepartmentController::class, 'destroy']);
            Route::post('/disciplines', [SuperAdminDepartmentController::class, 'storeDiscipline']);
            Route::put('/disciplines/{discipline:code}', [SuperAdminDepartmentController::class, 'updateDiscipline']);
            Route::post('/branches', [SuperAdminBranchController::class, 'storeBranch']);
            Route::put('/branches/{branch:code}', [SuperAdminBranchController::class, 'updateBranch']);
            Route::post('/branch-aliases', [SuperAdminBranchController::class, 'storeAlias']);
            Route::delete('/branch-aliases/{alias}', [SuperAdminBranchController::class, 'destroyAlias']);
            Route::post('/core/disciplines/{discipline}/live', [AdminCoreTaxonomyController::class, 'setLive'])
                ->middleware('throttle:superadmin-sensitive');
            Route::put('/core/disciplines/{discipline}/pilots', [AdminCoreTaxonomyController::class, 'setPilots'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/branches/re-resolve', [SuperAdminBranchController::class, 'reresolveAll'])
                ->middleware('throttle:superadmin-sensitive');

            // Payments reconciliation
            Route::post('/payments/{payment:public_id}/reconcile', [SuperAdminPaymentController::class, 'reconcile'])
                ->middleware('throttle:superadmin-sensitive');

            // Vault AI Interview admin actions
            Route::post('/vault-ai/students/{user}/reset-all', [SuperAdminVaultAiController::class, 'resetAll'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/stacks/{stackKey}/reset', [SuperAdminVaultAiController::class, 'reset'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/stacks/{stackKey}/grant-attempt', [SuperAdminVaultAiController::class, 'grantAttempt'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::put('/vault-ai/students/{user}/stacks/{stackKey}/scores', [SuperAdminVaultAiController::class, 'scores'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/stacks/{stackKey}/qualify', [SuperAdminVaultAiController::class, 'qualify'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/unlock-access', [SuperAdminVaultAiController::class, 'unlockAccess'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/grant-stacks', [SuperAdminVaultAiController::class, 'grantStacks'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/reinstate-proctoring', [SuperAdminVaultAiController::class, 'reinstateProctoring'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/disqualify', [SuperAdminVaultAiController::class, 'disqualify'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/send-certificate', [SuperAdminVaultAiController::class, 'sendCertificate'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/grant-extra-chance', [SuperAdminVaultAiController::class, 'grantExtraChance'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/vault-ai/students/{user}/resend-interview-link', [SuperAdminVaultAiController::class, 'resendInterviewLink'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::post('/mellow-vault/sync-profiles', [VaultProfileSyncController::class, 'adminSync']);

            // Readiness score overrides
            Route::put('/readiness/{user}', [SuperAdminReadinessController::class, 'update'])
                ->middleware('throttle:superadmin-subscriptions');
            Route::delete('/readiness/{user}', [SuperAdminReadinessController::class, 'destroy'])
                ->middleware('throttle:superadmin-subscriptions');

            // Gemini API Keys & Real-Time Schedule Rotation
            Route::get('/gemini-keys', [SuperAdminGeminiKeyController::class, 'index']);
            Route::post('/gemini-keys', [SuperAdminGeminiKeyController::class, 'store'])
                ->middleware('throttle:superadmin-sensitive');
            Route::put('/gemini-keys/{geminiKey}', [SuperAdminGeminiKeyController::class, 'update'])
                ->middleware('throttle:superadmin-sensitive');
            Route::delete('/gemini-keys/{geminiKey}', [SuperAdminGeminiKeyController::class, 'destroy'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/gemini-keys/{geminiKey}/timing', [SuperAdminGeminiKeyController::class, 'adjustTiming'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/gemini-keys/{geminiKey}/toggle-active', [SuperAdminGeminiKeyController::class, 'toggleActive'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/gemini-keys/{geminiKey}/reset-status', [SuperAdminGeminiKeyController::class, 'resetStatus'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/gemini-keys/{geminiKey}/test', [SuperAdminGeminiKeyController::class, 'test'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/gemini-keys/distribute-evenly', [SuperAdminGeminiKeyController::class, 'distributeEvenly'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/gemini-keys/reset-stats', [SuperAdminGeminiKeyController::class, 'resetStats'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/gemini-keys/sync-env', [SuperAdminGeminiKeyController::class, 'syncEnv'])
                ->middleware('throttle:superadmin-sensitive');
            Route::post('/gemini-keys/sync-to-env', [SuperAdminGeminiKeyController::class, 'syncToEnv'])
                ->middleware('throttle:superadmin-sensitive');

            // SuperAdmin College Assessments mutations
            Route::post('/college-assessments', [SuperAdminCollegeAssessmentController::class, 'store']);
            Route::put('/college-assessments/{collegeAssessment}', [SuperAdminCollegeAssessmentController::class, 'update']);
            Route::post('/college-assessments/{collegeAssessment}/publish', [SuperAdminCollegeAssessmentController::class, 'publish']);
            Route::post('/college-assessments/{collegeAssessment}/unpublish', [SuperAdminCollegeAssessmentController::class, 'unpublish']);
            Route::post('/college-assessments/{collegeAssessment}/publish-scores', [SuperAdminCollegeAssessmentController::class, 'publishScores']);
            Route::post('/college-assessments/{collegeAssessment}/unpublish-scores', [SuperAdminCollegeAssessmentController::class, 'unpublishScores']);
            Route::post('/college-assessments/{collegeAssessment}/close', [SuperAdminCollegeAssessmentController::class, 'close']);
            Route::post('/college-assessments/{collegeAssessment}/assignments', [SuperAdminCollegeAssessmentController::class, 'syncAssignments']);
            Route::post('/college-assessments/{collegeAssessment}/students/{user}/reaccess', [SuperAdminCollegeAssessmentController::class, 'grantReaccess']);
            Route::post('/college-assessments/{collegeAssessment}/students/{user}/adjust-score', [SuperAdminCollegeAssessmentController::class, 'adjustScore']);
            Route::delete('/college-assessments/{collegeAssessment}', [SuperAdminCollegeAssessmentController::class, 'destroy']);

            // Mellow Vault Launchpad 2026 Multi-Assessment Campaigns mutations
            Route::post('/launchpad-programs', [SuperAdminLaunchpadProgramController::class, 'store']);
            Route::post('/launchpad-programs/{launchpadProgram}/publish', [SuperAdminLaunchpadProgramController::class, 'publish']);
            Route::post('/launchpad-programs/{launchpadProgram}/unpublish', [SuperAdminLaunchpadProgramController::class, 'unpublish']);
            Route::post('/launchpad-programs/{launchpadProgram}/publish-scores', [SuperAdminLaunchpadProgramController::class, 'publishScores']);
            Route::post('/launchpad-programs/{launchpadProgram}/unpublish-scores', [SuperAdminLaunchpadProgramController::class, 'unpublishScores']);
            Route::post('/launchpad-programs/{launchpadProgram}/close', [SuperAdminLaunchpadProgramController::class, 'close']);
            Route::post('/launchpad-programs/{launchpadProgram}/remind', [SuperAdminLaunchpadProgramController::class, 'remind']);
            Route::post('/launchpad-programs/{launchpadProgram}/push-mail', [SuperAdminLaunchpadProgramController::class, 'pushMail']);
            Route::post('/launchpad-programs/{launchpadProgram}/assignments', [SuperAdminLaunchpadProgramController::class, 'syncAssignments']);
            Route::post('/launchpad-programs/{launchpadProgram}/students/{user}/reaccess/{collegeAssessment}', [SuperAdminLaunchpadProgramController::class, 'grantReaccess']);
            Route::post('/launchpad-programs/{launchpadProgram}/students/{user}/adjust-score/{collegeAssessment}', [SuperAdminLaunchpadProgramController::class, 'adjustScore']);
            Route::delete('/launchpad-programs/{launchpadProgram}', [SuperAdminLaunchpadProgramController::class, 'destroy']);

            // Campus Drive Studio mutations (round-wise scheduling & roll-number rotating question sets)
            Route::post('/campus-drives', [SuperAdminCampusDriveController::class, 'store']);
            Route::post('/campus-drives/{campusDrive}/rounds', [SuperAdminCampusDriveController::class, 'addRound']);
            Route::post('/campus-drives/{campusDrive}/publish', [SuperAdminCampusDriveController::class, 'publish']);
            Route::post('/campus-drives/{campusDrive}/sync-assignments', [SuperAdminCampusDriveController::class, 'syncAssignments']);
            Route::post('/campus-drives/assignments/{assignment}/resume-test', [SuperAdminCampusDriveController::class, 'resumeTest']);
            Route::delete('/campus-drives/{campusDrive}', [SuperAdminCampusDriveController::class, 'destroy']);
        });

    // Compatibility aliases for gemini-keys without the /superadmin prefix
    Route::middleware('role:'.User::ROLE_SUPERADMIN)->group(function () {
        Route::post('/gemini-keys/sync-env', [SuperAdminGeminiKeyController::class, 'syncEnv'])
            ->middleware('throttle:superadmin-sensitive');
        Route::post('/gemini-keys/sync-to-env', [SuperAdminGeminiKeyController::class, 'syncToEnv'])
            ->middleware('throttle:superadmin-sensitive');
    });

    // Mellow Marketing team's own surface — "Mellow Direct" leads only (see
    // User::isMellowDirectLead()). Superadmin included for oversight, same
    // convention every other role group already follows; admin_internal is
    // deliberately excluded — Ops staff have no route into this controller,
    // matching how marketing has none into the admin_internal group above.
    Route::middleware(['role:'.User::ROLE_ADMIN_MARKETING.','.User::ROLE_SUPERADMIN, 'not.readonly.staff'])
        ->prefix('marketing')
        ->group(function () {
            Route::middleware('permission:'.User::PERM_LEADS)->group(function () {
                Route::get('/analytics', [MarketingCampaignController::class, 'analytics']);
                Route::get('/leads', [MarketingLeadController::class, 'index']);
                Route::get('/leads/{lead}', [MarketingLeadController::class, 'show']);
                Route::post('/leads/{lead}/status', [MarketingLeadController::class, 'updateStatus']);
                Route::post('/leads/{lead}/notes', [MarketingLeadController::class, 'storeNote']);

                // "Talk to Our Team" contact requests — the ContactRequest
                // sibling of the leads routes above, same permission (it's
                // the same "manage leads" capability, a second lead type).
                Route::get('/contact-requests', [MarketingContactRequestController::class, 'index']);
                Route::get('/contact-requests/{contactRequest}', [MarketingContactRequestController::class, 'show']);
                Route::post('/contact-requests/{contactRequest}/claim', [MarketingContactRequestController::class, 'claim']);
                Route::post('/contact-requests/{contactRequest}/status', [MarketingContactRequestController::class, 'updateStatus']);
                Route::post('/contact-requests/{contactRequest}/notes', [MarketingContactRequestController::class, 'storeNote']);
            });

            Route::middleware('permission:'.User::PERM_LEAD_OUTREACH)->group(function () {
                Route::post('/leads/notify', [MarketingLeadController::class, 'notify']);

                Route::get('/templates', [MarketingCampaignController::class, 'templates']);
                Route::post('/templates', [MarketingCampaignController::class, 'storeTemplate']);
                Route::delete('/templates/{template}', [MarketingCampaignController::class, 'destroyTemplate']);

                Route::post('/audiences/preview', [MarketingCampaignController::class, 'previewAudience']);
                Route::get('/audiences/newsletter', [MarketingCampaignController::class, 'newsletterSubscribers']);

                Route::get('/suppressions', [MarketingCampaignController::class, 'suppressions']);
                Route::post('/suppressions', [MarketingCampaignController::class, 'storeSuppression']);
                Route::delete('/suppressions/{suppression}', [MarketingCampaignController::class, 'destroySuppression']);

                Route::get('/campaigns', [MarketingCampaignController::class, 'index']);
                Route::post('/campaigns', [MarketingCampaignController::class, 'store']);
                Route::get('/campaigns/{campaign}', [MarketingCampaignController::class, 'show']);
                Route::put('/campaigns/{campaign}', [MarketingCampaignController::class, 'update']);
                Route::delete('/campaigns/{campaign}', [MarketingCampaignController::class, 'destroy']);
                Route::post('/campaigns/{campaign}/send', [MarketingCampaignController::class, 'send']);
                Route::post('/campaigns/{campaign}/pause', [MarketingCampaignController::class, 'pause']);
                Route::post('/campaigns/{campaign}/resume', [MarketingCampaignController::class, 'resume']);
                Route::post('/campaigns/{campaign}/retry-failed', [MarketingCampaignController::class, 'retryFailed']);
                Route::post('/campaigns/{campaign}/test', [MarketingCampaignController::class, 'sendTest']);
            });
        });

    // Shared Editorial Blog Studio — open to AptRun Marketing (`admin_marketing`), AptRun Staff
    // (`admin_internal`), and Superadmin (`superadmin`) when granted `blog` or `blog_publish`
    // permission (Read-only staff remain excluded via `not.readonly.staff`).
    Route::middleware([
        'role:'.User::ROLE_ADMIN_MARKETING.','.User::ROLE_ADMIN_INTERNAL.','.User::ROLE_SUPERADMIN,
        'not.readonly.staff',
        'permission:'.User::PERM_BLOG.','.User::PERM_BLOG_PUBLISH,
    ])
        ->prefix('editorial')
        ->group(function () {
            Route::get('/blog', [EditorialBlogController::class, 'index']);
            Route::post('/blog', [EditorialBlogController::class, 'store']);
            Route::post('/blog/media', [EditorialBlogController::class, 'uploadMedia'])->middleware('throttle:30,1');
            Route::get('/blog/{blogPost}', [EditorialBlogController::class, 'show']);
            Route::put('/blog/{blogPost}', [EditorialBlogController::class, 'update']);
            Route::delete('/blog/{blogPost}', [EditorialBlogController::class, 'destroy']);
            Route::post('/blog/{blogPost}/submit-review', [EditorialBlogController::class, 'submitReview']);
            Route::post('/blog/{blogPost}/approve', [EditorialBlogController::class, 'approve']);
            Route::post('/blog/{blogPost}/reject', [EditorialBlogController::class, 'reject']);
            Route::post('/blog/{blogPost}/toggle-featured', [EditorialBlogController::class, 'toggleFeatured']);

            Route::get('/blog-categories', [EditorialBlogController::class, 'categories']);
            Route::post('/blog-categories', [EditorialBlogController::class, 'storeCategory']);
            Route::delete('/blog-categories/{blogCategory}', [EditorialBlogController::class, 'destroyCategory']);
        });

    // College-TPO-only: map/unmap already-published drives to their own
    // college. No TPO-reachable route existed before this — admin_tpo
    // accounts are 403'd from every route above. Deliberately scoped to
    // role:admin_tpo alone (never combined with admin_internal/superadmin):
    // every method here derives its college scope from
    // $request->user()->college_id, which is null for staff accounts.
    Route::middleware('role:'.User::ROLE_ADMIN_TPO)
        ->prefix('tpo')
        ->group(function () {
            // The college's exam network: the address ranges its students must be on to START a proctored attempt.
            Route::get('/exam-network', [TpoExamNetworkController::class, 'show']);
            Route::put('/exam-network', [TpoExamNetworkController::class, 'update'])->middleware('throttle:30,1');
            // Exam integrity review: risk, the tamper-evident timeline, network and the encrypted evidence stills. What a
            // caller can see is decided by IntegrityReport::scopeFor() from their role (404, never 403, outside it).
            Route::get('/integrity', [IntegrityReviewController::class, 'index']);
            Route::get('/integrity/{uuid}', [IntegrityReviewController::class, 'show']);
            Route::get('/integrity/{uuid}/evidence/{evidence}', [IntegrityReviewController::class, 'evidence'])->whereNumber('evidence');
            Route::get('/drives/mapped', [TpoDriveController::class, 'mapped']);
            Route::get('/drives/available', [TpoDriveController::class, 'available']);
            Route::get('/drives/pending', [TpoDriveController::class, 'pending']);
            Route::post('/drives', [TpoDriveController::class, 'store']);
            Route::put('/drives/{placementDrive}', [TpoDriveController::class, 'update']);
            Route::post('/drives/{placementDrive}/cancel', [TpoDriveController::class, 'cancel']);
            Route::post('/drives/{placementDrive}/map', [TpoDriveController::class, 'map']);
            Route::post('/drives/{placementDrive}/mapping', [TpoDriveController::class, 'updateMapping']);
            Route::post('/drives/{placementDrive}/unmap', [TpoDriveController::class, 'unmap']);
            Route::post('/drives/{placementDrive}/respond', [TpoDriveController::class, 'respond']);
            Route::get('/companies/search', [TpoDriveController::class, 'searchCompanies']);

            // Placement policy, recruiter CRM & unified campus calendar
            Route::get('/policy', [TpoPolicyController::class, 'show']);
            Route::put('/policy', [TpoPolicyController::class, 'update']);
            Route::post('/students/placement-status', [TpoPolicyController::class, 'bulkPlacementStatus']);
            Route::post('/students/academics-lock', [TpoPolicyController::class, 'bulkAcademicsLock']);
            Route::get('/recruiters', [TpoRecruiterController::class, 'index']);
            Route::post('/recruiters/contacts', [TpoRecruiterController::class, 'storeContact']);
            Route::put('/recruiters/contacts/{contact}', [TpoRecruiterController::class, 'updateContact']);
            Route::delete('/recruiters/contacts/{contact}', [TpoRecruiterController::class, 'destroyContact']);
            Route::get('/calendar', [TpoCalendarController::class, 'index']);

            // Self-serve bulk roster import — the primary path for a college
            // onboarding their whole batch at once.
            // The departments this college runs (the switcher on every TPO screen reads them).
            Route::get('/departments', [CollegeDepartmentController::class, 'showMine']);
            Route::put('/departments', [CollegeDepartmentController::class, 'updateMine']);

            Route::get('/students/import-template', [StudentImportController::class, 'template']);
            Route::post('/students/import', [StudentImportController::class, 'storeMine']);
            Route::get('/students/imports', [StudentImportController::class, 'indexMine']);
            Route::get('/students/imports/{studentImport}', [StudentImportController::class, 'showMine']);
            Route::get('/students/credential-status', [StudentImportController::class, 'credentialStatusMine']);
            Route::post('/students/resend-credentials', [StudentImportController::class, 'bulkResendMine'])->middleware('throttle:tpo-student-actions');
            Route::post('/students/{student}/resend-credentials', [StudentImportController::class, 'resendOneMine'])->whereNumber('student')->middleware('throttle:tpo-student-actions');

            // Student Cohort page: real roster + readiness scoring + bulk
            // placeholder-template notification emails, plus adding one
            // student by hand (the same account+welcome-email pipeline as
            // the CSV import above, for a single straggler).
            // Branch mapping: what the branch labels in this college's roster mean. A mapping is
            // this college's alone and re-resolves every matching student in one query.
            Route::get('/branches', [TpoBranchController::class, 'index']);
            Route::post('/branches/map', [TpoBranchController::class, 'map']);
            Route::post('/branches/unmap', [TpoBranchController::class, 'unmap']);

            // Mock Core tests: a college's own timed technical tests, from a blueprint or a copy of one of Mellow's papers.
            Route::get('/core-tests', [TpoCoreTestController::class, 'index']);
            Route::post('/core-tests', [TpoCoreTestController::class, 'store']);
            Route::get('/core-tests/pool', [TpoCoreTestController::class, 'pool']);
            Route::get('/core-tests/library', [TpoCoreTestController::class, 'library']);
            Route::post('/core-tests/library/{paper}/copy', [TpoCoreTestController::class, 'copy']);
            Route::get('/core-tests/{coreTest}', [TpoCoreTestController::class, 'show']);
            Route::put('/core-tests/{coreTest}', [TpoCoreTestController::class, 'update']);
            Route::delete('/core-tests/{coreTest}', [TpoCoreTestController::class, 'destroy']);
            Route::post('/core-tests/{coreTest}/blueprint', [TpoCoreTestController::class, 'blueprint']);

            // Core Prep across this college's ECE/EEE/Mech/Civil students: branch × subject strengths, and the per-student report data.
            Route::get('/core-insights/heatmap', [TpoCoreInsightsController::class, 'heatmap']);
            Route::get('/core-insights/proficiency', [TpoCoreInsightsController::class, 'proficiency']);

            Route::get('/students/cohort', [TpoStudentController::class, 'index']);
            Route::post('/students', [TpoStudentController::class, 'store']);
            Route::post('/students/bulk-notify', [TpoStudentController::class, 'bulkNotify']);
            Route::post('/students/year', [TpoStudentController::class, 'setYear']);
            Route::post('/students/section', [TpoStudentController::class, 'setSection']);
            Route::patch('/students/{student}', [TpoStudentController::class, 'update'])->whereNumber('student');

            // Running one student's account (see TpoStudentManageController for what is, and is not, allowed): the account at a glance,
            // corrected details, block / unblock, a new e-mailed login, sign-out everywhere, and removing an account never used.
            Route::get('/students/{student}/manage', [TpoStudentManageController::class, 'show'])->whereNumber('student');
            Route::get('/students/{student}/resume', [TpoStudentManageController::class, 'resume'])->whereNumber('student');
            Route::patch('/students/{student}/profile', [TpoStudentManageController::class, 'updateProfile'])->whereNumber('student')->middleware('throttle:tpo-student-actions');
            Route::post('/students/{student}/block', [TpoStudentManageController::class, 'block'])->whereNumber('student')->middleware('throttle:tpo-student-actions');
            Route::post('/students/{student}/unblock', [TpoStudentManageController::class, 'unblock'])->whereNumber('student')->middleware('throttle:tpo-student-actions');
            Route::post('/students/{student}/send-login', [TpoStudentManageController::class, 'sendLogin'])->whereNumber('student')->middleware('throttle:tpo-student-actions');
            Route::post('/students/{student}/revoke-sessions', [TpoStudentManageController::class, 'revokeSessions'])->whereNumber('student')->middleware('throttle:tpo-student-actions');
            Route::delete('/students/{student}', [TpoStudentManageController::class, 'destroy'])->whereNumber('student')->middleware('throttle:tpo-student-actions');

            // The Cohort table's "View Report" drill-down: one student's
            // full contest/interview/drive history, activity calendar, and
            // (new) the actual code behind any of their submissions.
            Route::get('/students/{student}/notes', [TpoStudentNoteController::class, 'index']);
            Route::get('/students/{student}/report', [TpoStudentReportController::class, 'show']);
            Route::get('/students/{student}/submissions/{submission}', [TpoStudentReportController::class, 'submission']);
            Route::get('/students/{student}/contest-submissions/{contestSubmission}', [TpoStudentReportController::class, 'contestSubmission']);

            // The PDF behind that report: generated, stored in the college's report archive, and re-downloadable exactly as it was.
            Route::post('/students/{student}/reports', [ReportDocumentController::class, 'store'])->middleware('throttle:report-generate');
            Route::get('/students/{student}/reports', [ReportDocumentController::class, 'indexForStudent']);
            // Every student of the college who has taken the Vault AI Interview: the final average of the three sets, attempts, and the stored PDF.
            Route::get('/vault-ai/results', [VaultAiResultController::class, 'tpoIndex']);
            Route::post('/vault-ai/results/{result}/report', [VaultAiResultController::class, 'tpoGenerate'])->middleware('throttle:report-generate');
            Route::get('/reports/archive', [ReportDocumentController::class, 'archive']);
            Route::post('/reports/section', [SectionInsightsController::class, 'storeForTpo'])->middleware('throttle:report-generate');
            Route::post('/reports/bundle', [ReportDocumentController::class, 'bundle'])->middleware('throttle:report-generate');
            Route::get('/reports/{report}/download', [ReportDocumentController::class, 'download']);
            Route::delete('/reports/{report}', [ReportDocumentController::class, 'destroy']);

            // Section Coordinators: TPO-provisioned accounts, each scoped to
            // exactly one section of this college, that can view/lightly
            // manage (never create/import) the students already in it.
            Route::get('/coordinators', [TpoCoordinatorController::class, 'index']);
            Route::post('/coordinators', [TpoCoordinatorController::class, 'store']);
            Route::put('/coordinators/{user}', [TpoCoordinatorController::class, 'update']);
            Route::post('/coordinators/{user}/send-login', [TpoCoordinatorController::class, 'sendLogin']);
            Route::post('/coordinators/{user}/toggle-block', [TpoCoordinatorController::class, 'toggleBlock']);
            Route::delete('/coordinators/{user}', [TpoCoordinatorController::class, 'destroy']);

            // Soft Skills — this college's own private practice tests, for
            // their own students only (assessment_type=tpo_mock). See
            // AdminSoftSkillController's routes above for the Mellow-Ops
            // equivalent; the shared question bank is read/browsed via the
            // same soft-skill-question-bank routes, scoped read-only here.
            Route::get('/soft-skills', [TpoSoftSkillController::class, 'index']);
            Route::post('/soft-skills', [TpoSoftSkillController::class, 'store']);
            Route::post('/soft-skills/{softSkillAssessment}', [TpoSoftSkillController::class, 'update']);
            Route::delete('/soft-skills/{softSkillAssessment}', [TpoSoftSkillController::class, 'destroy']);
            Route::get('/soft-skills/{softSkillAssessment}/questions', [TpoSoftSkillController::class, 'questions']);
            Route::post('/soft-skills/{softSkillAssessment}/questions', [TpoSoftSkillController::class, 'storeQuestion']);
            Route::delete('/soft-skills/{softSkillAssessment}/questions/{assessmentQuestion}', [TpoSoftSkillController::class, 'destroyQuestion']);
            Route::post('/soft-skills/{softSkillAssessment}/questions/auto-fill', [TpoSoftSkillController::class, 'autoFillQuestions']);
            // The AptRun question-set library (with this caller's own "already used" markers), and building a test from one set.
            Route::get('/soft-skill-question-sets', [TpoSoftSkillController::class, 'questionSets']);
            Route::post('/soft-skills/{softSkillAssessment}/question-sets', [TpoSoftSkillController::class, 'attachQuestionSet']);
            Route::get('/soft-skill-question-bank', [AdminSoftSkillQuestionBankController::class, 'index']);
            Route::post('/soft-skill-question-bank', [AdminSoftSkillQuestionBankController::class, 'store']);
            Route::post('/soft-skill-question-bank/generate', [AdminSoftSkillQuestionBankController::class, 'generate'])
                ->middleware('throttle:ai-generation');

            Route::get('/reports/data', [TpoReportsController::class, 'data']);
            Route::post('/placement-target', [TpoReportsController::class, 'updateTarget']);
            Route::get('/launchpad-programs', [TpoLaunchpadProgramController::class, 'index']);
            Route::get('/launchpad-programs/{launchpadProgram}', [TpoLaunchpadProgramController::class, 'show']);
            Route::get('/launchpad-programs/{launchpadProgram}/export', [TpoLaunchpadProgramController::class, 'exportCsv']);

            // Review flagged proctoring activity across the whole college
            // (every section) — reinstate() is the false-positive override
            // for a locked student. See CoordinatorProctoringController for
            // the section-scoped equivalent.
            Route::get('/proctoring', [TpoProctoringController::class, 'index']);
            Route::get('/proctoring/{proctoringSession}', [TpoProctoringController::class, 'show']);
            Route::post('/proctoring/{proctoringSession}/reinstate', [TpoProctoringController::class, 'reinstate']);

            // Real placement pipeline — a TPO manually records each
            // student's progress through a drive (no automated signal
            // exists anywhere to infer interview/offer outcomes), the
            // structured replacement for tracking this in a spreadsheet.
            Route::get('/drives/{placementDrive}/applications', [TpoDriveApplicationController::class, 'index']);
            Route::post('/drives/{placementDrive}/applications', [TpoDriveApplicationController::class, 'store']);
            Route::post('/drives/{placementDrive}/applications/bulk-register', [TpoDriveApplicationController::class, 'bulkRegister']);
            Route::post('/drives/{placementDrive}/applications/bulk-stage', [TpoDriveApplicationController::class, 'bulkStage']);
            Route::post('/drives/{placementDrive}/applications/import-shortlist', [TpoDriveApplicationController::class, 'importShortlist']);
            Route::get('/drives/{placementDrive}/resumes.zip', [TpoDriveApplicationController::class, 'exportResumesZip']);
            Route::post('/drives/{placementDrive}/applications/{application}/stage', [TpoDriveApplicationController::class, 'updateStage']);
            Route::post('/drives/{placementDrive}/applications/{application}/joining-status', [TpoDriveApplicationController::class, 'updateJoiningStatus']);

            // A TPO's own private "mock" contests for their own college's
            // students only — entirely separate from Mellow's platform-run
            // contests above (see TpoContestController's docblock). Never
            // rated, never visible to any other college.
            Route::get('/contests', [TpoContestController::class, 'index']);
            Route::get('/contests/reports/overview', [TpoContestController::class, 'reportsOverview']);
            Route::get('/contests/soft-skill-question-sets', [TpoContestController::class, 'softSkillQuestionSets']);
            Route::get('/contests/soft-skill-question-bank', [TpoContestController::class, 'softSkillQuestionBank']);
            Route::post('/contests/soft-skill-question-bank', [TpoContestController::class, 'storeSoftSkillBankQuestion']);
            Route::post('/contests/soft-skill-question-bank/generate', [TpoContestController::class, 'generateSoftSkillBankQuestions'])
                ->middleware('throttle:ai-generation');
            Route::get('/contests/question-uploads/templates', [TpoContestController::class, 'questionUploadTemplates']);
            Route::get('/contests/question-uploads/template', [TpoContestController::class, 'downloadQuestionUploadTemplate']);
            Route::get('/contests/question-uploads/batches', [TpoContestController::class, 'questionUploadBatches']);
            Route::get('/contests/question-uploads/batches/{batch}', [TpoContestController::class, 'showQuestionUploadBatch']);
            Route::post('/contests/question-uploads/preview', [TpoContestController::class, 'previewQuestionUpload'])->middleware('throttle:20,1');
            Route::post('/contests/question-uploads/commit', [TpoContestController::class, 'commitQuestionUpload'])->middleware('throttle:20,1');
            Route::post('/contests', [TpoContestController::class, 'store']);
            Route::post('/contests/{contest}', [TpoContestController::class, 'update']);
            Route::delete('/contests/{contest}', [TpoContestController::class, 'destroy']);
            Route::post('/contests/{contest}/duplicate', [TpoContestController::class, 'duplicate']);
            Route::post('/contests/{contest}/announce', [TpoContestController::class, 'announce']);
            Route::get('/contests/{contest}/problems', [TpoContestController::class, 'problems']);
            Route::post('/contests/{contest}/problems', [TpoContestController::class, 'storeProblem']);
            Route::delete('/contests/{contest}/problems/{contestProblem}', [TpoContestController::class, 'destroyProblem']);
            Route::get('/contests/{contest}/soft-skills/questions', [TpoContestController::class, 'softSkillQuestions']);
            Route::post('/contests/{contest}/soft-skills/questions', [TpoContestController::class, 'storeSoftSkillQuestion']);
            Route::delete('/contests/{contest}/soft-skills/questions/{assessmentQuestion}', [TpoContestController::class, 'destroySoftSkillQuestion']);
            Route::post('/contests/{contest}/soft-skills/questions/auto-fill', [TpoContestController::class, 'autoFillSoftSkillQuestions']);
            Route::post('/contests/{contest}/soft-skills/question-sets', [TpoContestController::class, 'attachSoftSkillQuestionSet']);
            Route::post('/contests/{contest}/finalize', [TpoContestController::class, 'finalize']);

            // TPO's accessible problem catalog (public bank + own college-private problems) and custom SQL/Coding authoring.
            Route::get('/problems', [TpoProblemController::class, 'index']);
            Route::post('/problems/preview-sql', [TpoProblemController::class, 'previewSql']);
            Route::post('/problems', [TpoProblemController::class, 'store']);

            // Contest report: overview across all mock contests + full contest-wise result & CSV download.
            Route::get('/contests/{contest}/report', [TpoContestController::class, 'report']);
            Route::get('/contests/{contest}/report/download', [TpoContestController::class, 'downloadReport']);
            Route::post('/contests/{contest}/report/exported', [TpoContestController::class, 'markReportExported']);
            Route::get('/contests/{contest}/participants', [TpoContestController::class, 'participants']);
            Route::get('/contests/{contest}/participants/{student}/submissions', [TpoContestController::class, 'participantSubmissions']);

            // A TPO's own private "mock" AI interviews — same pattern as
            // Mock Contests above (see TpoInterviewController's docblock).
            Route::get('/interviews', [TpoInterviewController::class, 'index']);
            Route::post('/interviews', [TpoInterviewController::class, 'store']);
            // Scheduling, audience, blueprints and the question library (static paths declared BEFORE the {interview} slug routes below).
            Route::get('/interviews/blueprints', [TpoInterviewController::class, 'blueprints']);
            Route::post('/interviews/audience-preview', [TpoInterviewReportController::class, 'audiencePreview']);
            Route::get('/interviews/library', [TpoInterviewReportController::class, 'library']);
            Route::post('/interviews/{interview}', [TpoInterviewController::class, 'update']);
            Route::delete('/interviews/{interview}', [TpoInterviewController::class, 'destroy']);
            Route::get('/interviews/{interview}/questions', [TpoInterviewController::class, 'questions']);
            Route::post('/interviews/{interview}/questions', [TpoInterviewController::class, 'storeQuestion']);
            Route::delete('/interviews/{interview}/questions/{interviewQuestion}', [TpoInterviewController::class, 'destroyQuestion']);
            Route::get('/interviews/{interview}/sessions', [TpoInterviewController::class, 'sessions']);
            Route::get('/interviews/{interview}/sessions/{interviewSession}/responses', [TpoInterviewController::class, 'responses']);
            Route::get('/interviews/{interview}/responses/{interviewResponse}/audio', [TpoInterviewController::class, 'responseAudio']);
            Route::post('/interviews/{interview}/sessions/{interviewSession}/reinstate', [TpoInterviewController::class, 'reinstateProctoring']);
            Route::post('/interviews/{interview}/responses/{interviewResponse}/score', [TpoInterviewController::class, 'scoreResponse']);
            Route::post('/interviews/{interview}/sessions/{interviewSession}/finalize', [TpoInterviewController::class, 'finalizeSession']);
            Route::post('/voice-verification/{user}/unblock', [VoiceVerificationController::class, 'unblock']);

            // Telling students again, copying an interview, drawing questions from the AptRun library, and the results with their PDF reports.
            Route::post('/interviews/{interview}/announce', [TpoInterviewReportController::class, 'announce'])->middleware('throttle:report-generate');
            Route::post('/interviews/{interview}/duplicate', [TpoInterviewReportController::class, 'duplicate']);
            Route::post('/interviews/{interview}/library-questions', [TpoInterviewReportController::class, 'addLibraryQuestions']);
            Route::get('/interviews/{interview}/results', [TpoInterviewReportController::class, 'results']);
            Route::get('/interviews/{interview}/reports', [TpoInterviewReportController::class, 'reportHistory']);
            Route::post('/interviews/{interview}/report', [TpoInterviewReportController::class, 'storeReport'])->middleware('throttle:report-generate');
            Route::post('/interviews/{interview}/sessions/{interviewSession}/report', [TpoInterviewReportController::class, 'storeSessionReport'])->middleware('throttle:report-generate');

            // Role templates + the "Final Interview" 3-round pipeline
            // container for the TPO's own tpo_mock tracks — see
            // TpoInterviewTrackController's docblock.
            Route::get('/interview-role-templates', [TpoInterviewRoleTemplateController::class, 'index']);
            Route::post('/interview-role-templates', [TpoInterviewRoleTemplateController::class, 'store']);
            Route::post('/interview-role-templates/{interviewRoleTemplate}', [TpoInterviewRoleTemplateController::class, 'update']);

            Route::get('/interview-tracks', [TpoInterviewTrackController::class, 'index']);
            Route::post('/interview-tracks', [TpoInterviewTrackController::class, 'store']);
            Route::post('/interview-tracks/{interviewTrack}', [TpoInterviewTrackController::class, 'update']);
            Route::delete('/interview-tracks/{interviewTrack}', [TpoInterviewTrackController::class, 'destroy']);
        });

    // Company-hiring-tenant-only: a company's own admin_company account,
    // scoped to their own company_id — the same isolation rule admin_tpo
    // enforces via college_id above. Reuses PlacementDrive/DriveApplication
    // (source=company_direct) rather than a parallel schema; see
    // CompanyDriveController/CompanyCandidateController docblocks.
    Route::middleware('role:'.User::ROLE_ADMIN_COMPANY)
        ->prefix('company')
        ->group(function () {
            // Exam integrity review: risk, the tamper-evident timeline, network and the encrypted evidence stills. What a
            // caller can see is decided by IntegrityReport::scopeFor() from their role (404, never 403, outside it).
            Route::get('/integrity', [IntegrityReviewController::class, 'index']);
            Route::get('/integrity/{uuid}', [IntegrityReviewController::class, 'show']);
            Route::get('/integrity/{uuid}/evidence/{evidence}', [IntegrityReviewController::class, 'evidence'])->whereNumber('evidence');
            Route::get('/colleges', [CompanyCollegeController::class, 'index']);

            Route::get('/drives', [CompanyDriveController::class, 'index']);
            Route::post('/drives', [CompanyDriveController::class, 'store']);
            Route::get('/drives/{placementDrive}', [CompanyDriveController::class, 'show']);
            Route::post('/drives/{placementDrive}', [CompanyDriveController::class, 'update']);

            // Propose one of the company's own openings to a specific
            // college — reuses the exact pending-mapping-and-approval
            // mechanism Mellow Ops uses for catalog drives (see
            // DriveCollegeProposalService); the receiving college's TPO
            // approves it from their own, unmodified Pending Approvals tab.
            Route::post('/drives/{placementDrive}/propose', [CompanyDriveController::class, 'proposeToColleges']);
            Route::get('/drives/{placementDrive}/mappings', [CompanyDriveController::class, 'mappings']);

            Route::get('/drives/{placementDrive}/candidates', [CompanyCandidateController::class, 'index']);
            Route::post('/drives/{placementDrive}/candidates', [CompanyCandidateController::class, 'store']);
            Route::post('/drives/{placementDrive}/candidates/{application}/stage', [CompanyCandidateController::class, 'updateStage']);
            Route::get('/candidates/import-template', [CompanyCandidateController::class, 'template']);
            Route::post('/drives/{placementDrive}/candidates/import', [CompanyCandidateController::class, 'import']);
            Route::get('/drives/{placementDrive}/candidates/imports', [CompanyCandidateController::class, 'indexImports']);
            Route::get('/drives/{placementDrive}/candidates/imports/{candidateImport}', [CompanyCandidateController::class, 'showImport']);

            // A company's own proctored hiring assessments — see
            // CompanyContestController's docblock. Always tied to one job
            // opening; candidates only ever see one once explicitly invited.
            Route::get('/contests', [CompanyContestController::class, 'index']);
            Route::post('/contests', [CompanyContestController::class, 'store']);
            Route::post('/contests/{contest}', [CompanyContestController::class, 'update']);
            Route::get('/contests/{contest}/problems', [CompanyContestController::class, 'problems']);
            Route::post('/contests/{contest}/problems', [CompanyContestController::class, 'storeProblem']);
            Route::delete('/contests/{contest}/problems/{contestProblem}', [CompanyContestController::class, 'destroyProblem']);
            Route::post('/contests/{contest}/finalize', [CompanyContestController::class, 'finalize']);
            Route::post('/contests/{contest}/invite', [CompanyContestController::class, 'inviteCandidates']);
            Route::get('/contests/{contest}/invited', [CompanyContestController::class, 'invited']);

            // Score-ranked participant results for a college-approved or
            // invite-based assessment, and pulling qualifying candidates
            // into the drive's own DriveApplication pipeline (see
            // CompanyCandidateController::updateStage() for what happens
            // next — no separate "hire" endpoint needed).
            Route::get('/contests/{contest}/results', [CompanyContestController::class, 'results']);
            Route::post('/contests/{contest}/results/import', [CompanyContestController::class, 'importResults']);

            // A company's own AI interviews — always tied to one job opening
            // and always invite-only (see CompanyInterviewController's
            // docblock). The usual flow: run a contest above, filter
            // results/import qualifiers into the pipeline, then create an
            // interview here and invite that same shortlist.
            Route::get('/interviews', [CompanyInterviewController::class, 'index']);
            Route::post('/interviews', [CompanyInterviewController::class, 'store']);
            Route::post('/interviews/{interview}', [CompanyInterviewController::class, 'update']);
            Route::delete('/interviews/{interview}', [CompanyInterviewController::class, 'destroy']);
            Route::get('/interviews/{interview}/questions', [CompanyInterviewController::class, 'questions']);
            Route::post('/interviews/{interview}/questions', [CompanyInterviewController::class, 'storeQuestion']);
            Route::delete('/interviews/{interview}/questions/{interviewQuestion}', [CompanyInterviewController::class, 'destroyQuestion']);
            Route::post('/interviews/{interview}/invite', [CompanyInterviewController::class, 'inviteCandidates']);
            Route::get('/interviews/{interview}/invited', [CompanyInterviewController::class, 'invited']);
            Route::get('/interviews/{interview}/sessions/{interviewSession}/responses', [CompanyInterviewController::class, 'responses']);
            Route::get('/interviews/{interview}/responses/{interviewResponse}/audio', [CompanyInterviewController::class, 'responseAudio']);
            Route::post('/interviews/{interview}/sessions/{interviewSession}/reinstate', [CompanyInterviewController::class, 'reinstateProctoring']);
            Route::post('/interviews/{interview}/responses/{interviewResponse}/score', [CompanyInterviewController::class, 'scoreResponse']);
            Route::post('/interviews/{interview}/sessions/{interviewSession}/finalize', [CompanyInterviewController::class, 'finalizeSession']);

            // Role templates + the "Final Interview" 3-round pipeline
            // container for the company's own company_hiring tracks — see
            // CompanyInterviewTrackController's docblock. Round 1 invites
            // reuse the existing /interviews/{interview}/invite route above,
            // pointed at round 1's own slug.
            Route::get('/interview-role-templates', [CompanyInterviewRoleTemplateController::class, 'index']);
            Route::post('/interview-role-templates', [CompanyInterviewRoleTemplateController::class, 'store']);
            Route::post('/interview-role-templates/{interviewRoleTemplate}', [CompanyInterviewRoleTemplateController::class, 'update']);

            Route::get('/interview-tracks', [CompanyInterviewTrackController::class, 'index']);
            Route::post('/interview-tracks', [CompanyInterviewTrackController::class, 'store']);
            Route::post('/interview-tracks/{interviewTrack}', [CompanyInterviewTrackController::class, 'update']);
            Route::delete('/interview-tracks/{interviewTrack}', [CompanyInterviewTrackController::class, 'destroy']);

            Route::get('/proctoring', [CompanyProctoringController::class, 'index']);
            Route::get('/proctoring/{proctoringSession}', [CompanyProctoringController::class, 'show']);
            Route::post('/proctoring/{proctoringSession}/reinstate', [CompanyProctoringController::class, 'reinstate']);

            Route::get('/reports/data', [CompanyReportsController::class, 'data']);

            // The Vault — students whose AptRun readiness score says they are
            // ready to be hired, and who agreed to be found (see
            // CompanyVaultController's docblock), independent of any job opening
            // this company created. Every action here is mediated by the platform
            // (no student email/phone is ever returned directly).
            Route::get('/vault', [CompanyVaultController::class, 'index']);
            Route::get('/vault/inquiries', [CompanyVaultController::class, 'myInquiries']);
            Route::get('/vault/{profile}', [CompanyVaultController::class, 'show']);
            Route::get('/vault/{profile}/resume', [CompanyVaultController::class, 'resume']);
            Route::post('/vault/{profile}/interest', [CompanyVaultController::class, 'expressInterest']);
            Route::post('/vault/{profile}/interview', [CompanyVaultController::class, 'scheduleInterview']);
            Route::post('/vault/{profile}/hire', [CompanyVaultController::class, 'hire']);
            Route::post('/vault/{profile}/notify', [CompanyVaultController::class, 'notify']);

            // Soft Skills — this hiring partner's own tests
            // (assessment_type=company), visible to students at any college
            // with an approved drive mapping to this company (see
            // SoftSkillAssessment::isVisibleToUser()) — deliberately named
            // "Soft Skills" everywhere, never "Assessments" (that already
            // means Contests — see CompanyContestController/AssessmentsPage).
            Route::get('/soft-skills', [CompanySoftSkillController::class, 'index']);
            Route::post('/soft-skills', [CompanySoftSkillController::class, 'store']);
            Route::post('/soft-skills/{softSkillAssessment}', [CompanySoftSkillController::class, 'update']);
            Route::delete('/soft-skills/{softSkillAssessment}', [CompanySoftSkillController::class, 'destroy']);
            Route::get('/soft-skills/{softSkillAssessment}/questions', [CompanySoftSkillController::class, 'questions']);
            Route::post('/soft-skills/{softSkillAssessment}/questions', [CompanySoftSkillController::class, 'storeQuestion']);
            Route::delete('/soft-skills/{softSkillAssessment}/questions/{assessmentQuestion}', [CompanySoftSkillController::class, 'destroyQuestion']);
            Route::post('/soft-skills/{softSkillAssessment}/questions/auto-fill', [CompanySoftSkillController::class, 'autoFillQuestions']);
            // The AptRun question-set library (with this caller's own "already used" markers), and building a test from one set.
            Route::get('/soft-skill-question-sets', [CompanySoftSkillController::class, 'questionSets']);
            Route::post('/soft-skills/{softSkillAssessment}/question-sets', [CompanySoftSkillController::class, 'attachQuestionSet']);
            Route::get('/soft-skill-question-bank', [AdminSoftSkillQuestionBankController::class, 'index']);
            Route::post('/soft-skill-question-bank', [AdminSoftSkillQuestionBankController::class, 'store']);
            Route::post('/soft-skill-question-bank/generate', [AdminSoftSkillQuestionBankController::class, 'generate'])
                ->middleware('throttle:ai-generation');

            // A company hosting its own hackathon, strictly its own (see CompanyHackathonController).
            Route::middleware('throttle:arena-host')->group(function () {
                Route::get('/hackathons', [CompanyHackathonController::class, 'index']);
                Route::post('/hackathons', [CompanyHackathonController::class, 'store']);
                // Declared before {hackathon} so "colleges" is not mistaken for an id.
                Route::get('/hackathons/colleges', [CompanyHackathonController::class, 'colleges']);
                Route::get('/hackathons/{hackathon}', [CompanyHackathonController::class, 'show']);
                Route::put('/hackathons/{hackathon}', [CompanyHackathonController::class, 'update']);
                Route::delete('/hackathons/{hackathon}', [CompanyHackathonController::class, 'destroy']);
                Route::post('/hackathons/{hackathon}/cover', [CompanyHackathonController::class, 'uploadCover']);
                Route::delete('/hackathons/{hackathon}/cover', [CompanyHackathonController::class, 'deleteCover']);
                Route::post('/hackathons/{hackathon}/publish', [CompanyHackathonController::class, 'publish']);
                Route::post('/hackathons/{hackathon}/unpublish', [CompanyHackathonController::class, 'unpublish']);
                Route::post('/hackathons/{hackathon}/pause', [CompanyHackathonController::class, 'pause']);
                Route::post('/hackathons/{hackathon}/resume', [CompanyHackathonController::class, 'resume']);
                Route::post('/hackathons/{hackathon}/end-now', [CompanyHackathonController::class, 'endNow']);
                Route::post('/hackathons/{hackathon}/cancel', [CompanyHackathonController::class, 'cancel']);
                Route::post('/hackathons/{hackathon}/extend-deadline', [CompanyHackathonController::class, 'extendDeadline']);
                Route::get('/hackathons/{hackathon}/registrations', [CompanyHackathonController::class, 'registrations']);
                Route::get('/hackathons/{hackathon}/registrations/export', [CompanyHackathonController::class, 'exportRegistrations']);
                Route::get('/hackathons/{hackathon}/submissions', [CompanyHackathonController::class, 'submissions']);
                Route::post('/hackathons/{hackathon}/submissions/{submission}/score', [CompanyHackathonController::class, 'scoreSubmission']);
                Route::post('/hackathons/{hackathon}/submissions/{submission}/disqualify', [CompanyHackathonController::class, 'disqualify']);
                Route::post('/hackathons/{hackathon}/submissions/{submission}/reinstate', [CompanyHackathonController::class, 'reinstate']);
                Route::post('/hackathons/{hackathon}/publish-results', [CompanyHackathonController::class, 'publishResults']);
                Route::post('/hackathons/{hackathon}/announcements', [CompanyHackathonController::class, 'storeAnnouncement']);
                Route::delete('/hackathons/{hackathon}/announcements/{announcement}', [CompanyHackathonController::class, 'destroyAnnouncement']);
            });
        });

    // Section-Coordinator-only: a TPO-provisioned account scoped to exactly
    // one section of their own college. Every method here further scopes to
    // that section server-side (see CoordinatorStudentController) — the
    // role check alone isn't the whole story the way it is for admin_tpo,
    // since two coordinators at the very same college must still never see
    // each other's students.
    Route::middleware('role:'.User::ROLE_SECTION_COORDINATOR)
        ->prefix('coordinator')
        ->group(function () {
            // Exam integrity review: risk, the tamper-evident timeline, network and the encrypted evidence stills. What a
            // caller can see is decided by IntegrityReport::scopeFor() from their role (404, never 403, outside it).
            Route::get('/integrity', [IntegrityReviewController::class, 'index']);
            Route::get('/integrity/{uuid}', [IntegrityReviewController::class, 'show']);
            Route::get('/integrity/{uuid}/evidence/{evidence}', [IntegrityReviewController::class, 'evidence'])->whereNumber('evidence');
            Route::get('/students', [CoordinatorStudentController::class, 'index']);
            // The dashboard's numbers beyond the roster (trend, movers, scheduled interviews, follow-ups, the college comparison), and the
            // section report as a stored PDF.
            Route::get('/insights', [SectionInsightsController::class, 'insights']);
            Route::get('/reports/section', [SectionInsightsController::class, 'historyForCoordinator']);
            Route::post('/reports/section', [SectionInsightsController::class, 'storeForCoordinator'])->middleware('throttle:report-generate');
            Route::post('/students/{user}/toggle-block', [CoordinatorStudentController::class, 'toggleBlock']);
            Route::post('/students/bulk-notify', [CoordinatorStudentController::class, 'bulkNotify'])->middleware('throttle:coordinator-notify');

            // The coordinator's follow-up log on the students they look after (see CoordinatorNoteController).
            Route::get('/students/{student}/notes', [CoordinatorNoteController::class, 'index']);
            Route::post('/students/{student}/notes', [CoordinatorNoteController::class, 'store']);
            Route::put('/notes/{note}', [CoordinatorNoteController::class, 'update']);
            Route::delete('/notes/{note}', [CoordinatorNoteController::class, 'destroy']);

            // Same full activity report TpoStudentReportController exposes
            // to a student's own college TPO — contest/interview/drive
            // history, activity calendar, unified submission history, and
            // the actual code behind any submission — narrowed to this
            // coordinator's own section by CoordinatorStudentReportController.
            Route::get('/students/{student}/report', [CoordinatorStudentReportController::class, 'show']);
            Route::get('/students/{student}/submissions/{submission}', [CoordinatorStudentReportController::class, 'submission']);
            Route::get('/students/{student}/contest-submissions/{contestSubmission}', [CoordinatorStudentReportController::class, 'contestSubmission']);
            Route::post('/students/{student}/reports', [ReportDocumentController::class, 'store'])->middleware('throttle:report-generate');
            Route::get('/students/{student}/reports', [ReportDocumentController::class, 'indexForStudent']);
            Route::get('/reports/{report}/download', [ReportDocumentController::class, 'download']);

            // Same proctoring review as the TPO's, but scoped to exactly
            // this coordinator's own section — see CoordinatorProctoringController.
            Route::get('/proctoring', [CoordinatorProctoringController::class, 'index']);
            Route::get('/proctoring/{proctoringSession}', [CoordinatorProctoringController::class, 'show']);
            Route::post('/proctoring/{proctoringSession}/reinstate', [CoordinatorProctoringController::class, 'reinstate']);
        });

    // Hack Arena: the students' hackathon world (see HackathonArenaController). Reads are
    // open to students and, as a read-only preview, to the hosting roles; a college TPO and
    // every other role get a 403. Writes are student-only, each with its own per-user limiter.
    Route::middleware('role:'.User::ROLE_USER.','.User::ROLE_ADMIN_INTERNAL.','.User::ROLE_ADMIN_COMPANY.','.User::ROLE_SUPERADMIN, 'capability:hackathons')
        ->prefix('arena')
        ->group(function () {
            Route::get('/home', [HackathonArenaController::class, 'home']);
            Route::get('/hackathons', [HackathonArenaController::class, 'index']);
            Route::get('/hackathons/{hackathon:slug}', [HackathonArenaController::class, 'show']);
            Route::get('/hackathons/{hackathon:slug}/gallery', [HackathonArenaController::class, 'gallery']);
            Route::get('/hackathons/{hackathon:slug}/results', [HackathonArenaController::class, 'results']);
        });

    Route::middleware('role:'.User::ROLE_USER, 'capability:hackathons')
        ->prefix('arena')
        ->group(function () {
            Route::get('/mine', [HackathonArenaController::class, 'mine']);

            Route::middleware('throttle:arena-action')->group(function () {
                Route::post('/hackathons/{hackathon:slug}/register', [HackathonArenaController::class, 'register']);
                Route::post('/hackathons/{hackathon:slug}/withdraw', [HackathonArenaController::class, 'withdraw']);
                Route::post('/hackathons/{hackathon:slug}/team/members/{user}/remove', [HackathonArenaController::class, 'removeMember']);
            });

            Route::put('/hackathons/{hackathon:slug}/submission', [HackathonArenaController::class, 'saveSubmission'])->middleware('throttle:arena-submit');
        });

    // Read-only problem catalog (title/difficulty/tags — never the hidden
    // judging internals show() below returns) — not student-only, unlike
    // everything else in the role:user group beneath it. Every role that
    // curates a contest's problem set needs to browse it: Mellow Ops
    // building general/company contests, a TPO building their own mock
    // contest, and superadmin. ProblemController::index()'s per-user
    // `solved` flag is harmless for a staff caller — it's just always false.
    Route::middleware('role:'.User::ROLE_USER.','.User::ROLE_ADMIN_INTERNAL.','.User::ROLE_ADMIN_TPO.','.User::ROLE_SUPERADMIN.','.User::ROLE_ADMIN_COMPANY)
        ->get('/problems', [ProblemController::class, 'index'])->middleware('capability:coding_practice');

    // Read-only interview question bank browse — shared by every authoring
    // role (Ops/TPO/Company) to pick questions to attach to their own
    // interview. Same multi-role shape as /problems above.
    Route::middleware('role:'.User::ROLE_ADMIN_INTERNAL.','.User::ROLE_ADMIN_TPO.','.User::ROLE_SUPERADMIN.','.User::ROLE_ADMIN_COMPANY)
        ->get('/interview-question-bank/browse', [InterviewQuestionBankController::class, 'index']);

    // Company-wise previous year questions (PYQs) & interview prep catalog —
    // open to students and all staff roles so students can practice company questions anytime.
    Route::middleware('role:'.User::ROLE_USER.','.User::ROLE_ADMIN_INTERNAL.','.User::ROLE_ADMIN_TPO.','.User::ROLE_SUPERADMIN.','.User::ROLE_ADMIN_COMPANY)
        ->group(function () {
            Route::get('/company-prep', [CompanyPrepController::class, 'index'])->middleware('capability:company_prep');
            Route::get('/company-prep/{company:slug}', [CompanyPrepController::class, 'show'])->middleware('capability:company_prep');
        });

    Route::middleware(['role:'.User::ROLE_USER, 'capability:company_prep'])
        ->group(function () {
            Route::post('/company-prep/{company:slug}/questions/{companyPrepQuestion}/attempt', [CompanyPrepController::class, 'recordAttempt']);
            Route::post('/company-prep/{company:slug}/practice-session/submit', [CompanyPrepController::class, 'submitPracticeSession']);
        });

    // AI-generated interview questions (Gemini) — shared across every
    // authoring role exactly like the browse route above. A write action
    // (persists real bank rows), so it's rate-limited per user.
    Route::middleware(['role:'.User::ROLE_ADMIN_INTERNAL.','.User::ROLE_ADMIN_TPO.','.User::ROLE_SUPERADMIN.','.User::ROLE_ADMIN_COMPANY, 'not.readonly.staff'])
        ->post('/interview-question-bank/generate', [InterviewQuestionGenerationController::class, 'generate'])
        ->middleware('throttle:ai-generation');
    Route::middleware(['role:'.User::ROLE_ADMIN_INTERNAL.','.User::ROLE_ADMIN_TPO.','.User::ROLE_SUPERADMIN.','.User::ROLE_ADMIN_COMPANY, 'not.readonly.staff'])
        ->patch('/interview-question-bank/{interviewQuestionBank}', [InterviewQuestionBankController::class, 'update']);

    // Student-only: read-only access to drives mapped to their own college,
    // and the Practice Arena's DSA problem catalog.
    Route::middleware('role:'.User::ROLE_USER)
        ->group(function () {
            // Exam integrity: telemetry, evidence stills and the Guardian's pairing for a proctored attempt. The attempt
            // itself is created by each surface's proctoring/start. See IntegrityController.
            Route::get('/integrity/policy', [IntegrityController::class, 'policy'])->middleware('throttle:integrity-beat');
            Route::post('/integrity/{uuid}/events', [IntegrityController::class, 'events'])->middleware('throttle:integrity-beat');
            Route::post('/integrity/{uuid}/evidence', [IntegrityController::class, 'evidence'])->middleware('throttle:integrity-evidence');
            Route::post('/integrity/{uuid}/end', [IntegrityController::class, 'end'])->middleware('throttle:integrity-beat');
            Route::get('/integrity/guardian', [IntegrityController::class, 'guardianStatus'])->middleware('throttle:integrity-beat');
            Route::post('/integrity/guardian/code', [IntegrityController::class, 'guardianCode'])->middleware('throttle:guardian-pair');

            Route::get('/drives', [StudentDriveController::class, 'index']);
            Route::get('/drives/{placementDrive}', [StudentDriveController::class, 'show']);
            Route::post('/drives/{placementDrive}/register', [StudentDriveController::class, 'register']);
            Route::post('/drives/{placementDrive}/withdraw', [StudentDriveController::class, 'withdraw']);

            // SuperAdmin-mapped College Assessments & Launchpad 2026 Campaigns
            Route::get('/assessments', [StudentCollegeAssessmentController::class, 'index']);
            Route::get('/assessments/campaigns', [StudentLaunchpadProgramController::class, 'campaigns']);
            Route::get('/assessments/{collegeAssessment}', [StudentCollegeAssessmentController::class, 'show']);
            Route::post('/assessments/{collegeAssessment}/enter', [StudentCollegeAssessmentController::class, 'enter']);
            Route::post('/assessments/{collegeAssessment}/abandon', [StudentCollegeAssessmentController::class, 'abandon']);
            Route::post('/assessments/{collegeAssessment}/start-soft-skill', [StudentCollegeAssessmentController::class, 'startSoftSkill']);
            Route::post('/assessments/{collegeAssessment}/start-coding', [StudentCollegeAssessmentController::class, 'startCoding']);
            Route::post('/assessments/{collegeAssessment}/start-interview', [StudentCollegeAssessmentController::class, 'startInterview']);
            Route::post('/assessments/{collegeAssessment}/advance', [StudentCollegeAssessmentController::class, 'advance']);

            // Campus Drive Studio student assignments (roll-rotated rounds + registration)
            Route::get('/campus-drives', [StudentCampusDriveController::class, 'index']);
            Route::post('/campus-drives/{campusDrive}/register', [StudentCampusDriveController::class, 'register']);
            Route::post('/campus-drives/{campusDrive}/rounds/{roundNumber}/start', [StudentCampusDriveController::class, 'startRound']);
            Route::post('/campus-drives/{campusDrive}/rounds/{roundNumber}/finish', [StudentCampusDriveController::class, 'finishRound']);

            Route::get('/problems/{problem}', [ProblemController::class, 'show'])->middleware('capability:coding_practice');
            // Run/Submit only enqueue (202 + token) — the verdict is collected
            // from /judge/{token} below. Per-user throttles, never per-IP.
            Route::post('/problems/{problem}/run', [SubmissionController::class, 'run'])->middleware('capability:coding_practice')->middleware('throttle:judge-run');
            Route::post('/problems/{problem}/submit', [SubmissionController::class, 'submit'])->middleware('capability:coding_practice')->middleware('throttle:judge-submit');
            Route::get('/judge/{token}', [JudgeResultController::class, 'show'])->middleware('capability:coding_practice,contests')->middleware('throttle:judge-poll');

            // A student's own submission history (practice + contest, unified)
            // and the code behind any of it — self-service mirror of
            // TpoStudentReportController/CoordinatorStudentReportController/
            // AdminStudentReportController, which expose the exact same thing
            // about someone ELSE'S submissions.
            // The student's own full report as a PDF (written for them: no internal follow-up notes), kept in their history.
            Route::post('/me/report', [ReportDocumentController::class, 'storeMine'])->middleware('throttle:report-generate');
            Route::get('/me/reports', [ReportDocumentController::class, 'indexMine']);
            Route::get('/me/reports/{report}/download', [ReportDocumentController::class, 'download']);

            // The Vault AI Interview report: the final average of the three sets (best series kept), the attempts behind it, and its PDF.
            Route::get('/me/vault-ai/results', [VaultAiResultController::class, 'mine']);
            Route::post('/me/vault-ai/results/{stackKey}/report', [VaultAiResultController::class, 'generateMine'])->middleware('throttle:report-generate');

            Route::get('/submissions', [MySubmissionsController::class, 'index'])->middleware('capability:coding_practice');
            Route::get('/submissions/{submission}', [MySubmissionsController::class, 'show'])->middleware('capability:coding_practice');
            Route::get('/contest-submissions/{contestSubmission}', [MySubmissionsController::class, 'contestSubmission'])->middleware('capability:contests');

            // Real solved-count/streak/topic-mastery/etc — powers the
            // dashboard, performance report, and practice pages.
            Route::get('/me/stats', [StudentStatsController::class, 'mine']);
            Route::get('/me/rating-history', [StudentStatsController::class, 'ratingHistory']);
            // The student's readiness, day by day (the chart, "you crossed 60 on…", what missed days cost) — see ReadinessHistoryService.
            Route::get('/me/readiness/history', [StudentStatsController::class, 'readinessHistory']);
            // Own interview performance (with scores) — see InterviewController::history()'s docblock for why this is separate from /interviews below.
            Route::get('/me/interviews', [InterviewController::class, 'history'])->middleware('capability:ai_interviews');
            // Own Soft Skills performance — powers the Reports page's "Soft Skills Performance" card, same shape as /me/interviews above.
            Route::get('/me/soft-skills', [SoftSkillController::class, 'history'])->middleware('capability:soft_skills');

            // Practice interview studio: build your own AI mock interview for a branch role (see PracticeInterviewService). Creating one
            // can spend an AI call when the question bank is short for the role, hence the same per-user limiter as the other AI generators.
            Route::get('/me/practice-interviews/options', [PracticeInterviewController::class, 'options'])->middleware('capability:ai_interviews');
            Route::get('/curated-interview-sets', [CuratedInterviewSetController::class, 'index'])->middleware('capability:ai_interviews');
            Route::get('/curated-interview-sets/{setId}', [CuratedInterviewSetController::class, 'show'])->middleware('capability:ai_interviews');
            Route::post('/curated-interview-sets/{setId}/start', [CuratedInterviewSetController::class, 'start'])->middleware('capability:ai_interviews');
            // One-time 5-minute Voice Baseline Verification (required before Vault AI and Mock AI interviews).
            Route::get('/voice-verification/status', [VoiceVerificationController::class, 'status']);
            Route::post('/voice-verification/start', [VoiceVerificationController::class, 'start']);
            Route::post('/voice-verification/retry', [VoiceVerificationController::class, 'retry']);
            Route::post('/voice-verification/sample', [VoiceVerificationController::class, 'submitSample'])->middleware('throttle:30,1');
            Route::post('/voice-verification/complete', [VoiceVerificationController::class, 'complete']);
            Route::post('/voice-verification/proctoring/start', [VoiceVerificationController::class, 'proctoringStart']);
            Route::post('/voice-verification/proctoring/violations', [VoiceVerificationController::class, 'reportProctoringViolation'])->middleware('throttle:proctoring-event');

            Route::get('/vault/profile-sync/status', [VaultProfileSyncController::class, 'myStatus']);
            Route::get('/vault/sso-url', [SSOController::class, 'generateMellowVaultSso'])->middleware('throttle:30,1');
            Route::get('/sso/mellow-vault', [SSOController::class, 'redirectToMellowVault'])->middleware('throttle:30,1');
            Route::get('/vault-qualification/access', [VaultInterviewQualificationController::class, 'access'])->middleware('capability:ai_interviews');
            Route::get('/vault-qualification/status', [VaultInterviewQualificationController::class, 'status'])->middleware('capability:ai_interviews');
            Route::post('/vault-qualification/start-set', [VaultInterviewQualificationController::class, 'startSet'])->middleware('capability:ai_interviews');
            // "Tell me when this stack opens" for a stack that has no questions yet (and taking it back).
            Route::post('/vault-qualification/interest', [VaultInterviewQualificationController::class, 'interest'])->middleware(['capability:ai_interviews', 'throttle:30,1']);
            Route::delete('/vault-qualification/interest', [VaultInterviewQualificationController::class, 'withdrawInterest'])->middleware(['capability:ai_interviews', 'throttle:30,1']);
            // Mock AI Interview: practise by domain -> tech stack -> round (questions come from the Mock bank; see MockInterviewService).
            Route::get('/mock-interviews/catalog', [MockInterviewController::class, 'catalog'])->middleware('capability:ai_interviews');
            Route::post('/mock-interviews/rounds/{roundId}/start', [MockInterviewController::class, 'start'])->middleware(['capability:ai_interviews', 'throttle:30,1']);
            Route::post('/me/practice-interviews', [PracticeInterviewController::class, 'store'])->middleware('capability:ai_interviews')->middleware('throttle:ai-generation');

            // Skill Drills: the questions are generated in the browser; the server keeps the answers (streak, mastery). See config/drills.php.
            // Drills belong to a programme that codes or has them (engineering), not to Commerce / Management / Arts — the same rule the home shelf uses.
            Route::get('/me/drills', [DrillController::class, 'summary'])->middleware('capability:coding_practice,skill_drills');
            Route::get('/me/practice-shelf', [DrillController::class, 'shelf']);
            Route::post('/me/drills/attempts', [DrillController::class, 'record'])->middleware('capability:coding_practice,skill_drills')->middleware('throttle:drill-attempts');

            // Proctored sittings for Core Prep practice and Skill Drills (camera + fullscreen + strikes). See StudySittingService.
            Route::post('/me/sittings', [StudySittingController::class, 'store'])->middleware('throttle:60,1');
            Route::post('/me/sittings/{sitting}/proctoring/start', [StudySittingController::class, 'start']);
            Route::post('/me/sittings/{sitting}/proctoring/violations', [StudySittingController::class, 'reportViolation'])->middleware('throttle:120,1');
            Route::post('/me/sittings/{sitting}/complete', [StudySittingController::class, 'complete']);

            // Global leaderboard — contest scores only: this week's (resets every Monday) and all-time.
            Route::get('/leaderboard', [LeaderboardController::class, 'index'])->middleware('capability:coding_practice,contests');
            // What the top of this week's leaderboard wins (vouchers the superadmin has put live) and where the student stands.
            Route::get('/weekly-rewards', [WeeklyRewardController::class, 'show'])->middleware('capability:coding_practice,contests');
            Route::get('/weekly-rewards/mine', [WeeklyRewardController::class, 'mine'])->middleware('capability:coding_practice,contests');

            // The AptRun Daily Challenge (8 PM IST every day): the Contests-page hero, and the leaderboard tab with the
            // edition's top students and the rating ladder. The board lives on the leaderboard page, so either module opens it.
            Route::get('/daily-challenge', [DailyChallengeController::class, 'show'])->middleware('capability:contests');
            Route::get('/daily-challenge/leaderboard', [DailyChallengeController::class, 'leaderboard'])->middleware('capability:coding_practice,contests');

            Route::get('/contests', [ContestController::class, 'index'])->middleware('capability:contests');
            Route::get('/contests/{contest}', [ContestController::class, 'show'])->middleware('capability:contests');
            Route::post('/contests/{contest}/register', [ContestController::class, 'register'])->middleware('capability:contests');
            Route::delete('/contests/{contest}/register', [ContestController::class, 'unregister'])->middleware('capability:contests');
            Route::get('/contests/{contest}/leaderboard', [ContestController::class, 'leaderboard'])->middleware('capability:contests');
            Route::get('/contests/{contest}/problems/{contestProblem}', [ContestSubmissionController::class, 'show'])->middleware('capability:contests');
            Route::post('/contests/{contest}/problems/{contestProblem}/run', [ContestSubmissionController::class, 'run'])->middleware('capability:contests')->middleware('throttle:judge-run');
            Route::post('/contests/{contest}/problems/{contestProblem}/submit', [ContestSubmissionController::class, 'submit'])->middleware('capability:contests')->middleware('throttle:judge-submit');

            // AI Interviews — see InterviewController's docblock. No
            // judge-* throttle needed (no judge involved), plain default.
            Route::get('/interviews', [InterviewController::class, 'index'])->middleware('capability:ai_interviews');
            Route::get('/interviews/{interview}', [InterviewController::class, 'show'])->middleware('capability:ai_interviews');
            Route::post('/interviews/{interview}/start', [InterviewController::class, 'start'])->middleware(['capability:ai_interviews', 'throttle:interview-action']);
            Route::post('/interviews/{interview}/answer', [InterviewController::class, 'answer'])->middleware(['capability:ai_interviews', 'throttle:interview-answer']);
            Route::post('/interviews/{interview}/complete', [InterviewController::class, 'complete'])->middleware(['capability:ai_interviews', 'throttle:interview-action']);
            Route::post('/interviews/{interview}/abandon', [InterviewController::class, 'abandon'])->middleware(['capability:ai_interviews', 'throttle:interview-action']);
            Route::post('/interviews/{interview}/reattempt', [InterviewController::class, 'reattempt'])->middleware(['capability:ai_interviews', 'throttle:interview-action']);
            Route::post('/interviews/{interview}/retry-scoring', [InterviewController::class, 'retryScoring'])->middleware(['capability:ai_interviews', 'throttle:interview-action']);
            Route::get('/interviews/{interview}/result', [InterviewController::class, 'result'])->middleware('capability:ai_interviews');
            Route::post('/interviews/transcribe', [InterviewController::class, 'transcribeAudio'])->middleware(['capability:ai_interviews', 'throttle:15,1']);
            Route::post('/me/interviews/{interview}/report', [StudentInterviewReportController::class, 'store'])->middleware('capability:ai_interviews')->middleware('throttle:report-generate');

            // The student's own study history (Merchant Navy): the score of every set they have sat, and a full report of any sitting to download.
            Route::get('/study-attempts', [\App\Http\Controllers\Api\StudyAttemptController::class, 'index'])->middleware('capability:ai_interviews');
            Route::get('/study-attempts/{attempt}', [\App\Http\Controllers\Api\StudyAttemptController::class, 'show'])->middleware('capability:ai_interviews');
            // The interviewer's voice (neural text-to-speech, cached). 503 speech_unavailable = use the browser's own voice.
            Route::get('/interviews/{interview}/questions/{interviewQuestion}/speech', [InterviewSpeechController::class, 'question'])->middleware(['capability:ai_interviews', 'throttle:120,1']);
            Route::get('/interviews-speech/lines/{line}', [InterviewSpeechController::class, 'line'])->middleware(['capability:ai_interviews', 'throttle:120,1']);
            Route::get('/interviews/{interview}/responses/{interviewResponse}/audio', [InterviewController::class, 'responseAudio'])->middleware('capability:ai_interviews');

            // Camera/mic proctoring for the interview attempt — mirrors the
            // contest proctoring routes above (start() is idempotent, resumes
            // an existing session on refresh; reportViolation() is what the
            // frontend's tab-switch/fullscreen/devtools detectors call).
            Route::post('/interviews/{interview}/proctoring/start', [InterviewProctoringController::class, 'start'])->middleware('capability:ai_interviews');
            Route::post('/interviews/{interview}/proctoring/violations', [InterviewProctoringController::class, 'reportViolation'])->middleware('capability:ai_interviews')->middleware('throttle:proctoring-event');

            // Vault AI Interview dual-camera QR pairing & front-webcam compressed photo evidence (Vault AI only, never Mock AI).
            Route::post('/vault-proctoring/pair-session', [VaultPhoneProctorController::class, 'createPairSession'])->middleware(['capability:ai_interviews,soft_skills,coding_practice', 'throttle:integrity-beat']);
            Route::get('/vault-proctoring/pair-session/{pairToken}/status', [VaultPhoneProctorController::class, 'pairStatus'])->middleware(['capability:ai_interviews,soft_skills,coding_practice', 'throttle:integrity-beat']);
            Route::get('/vault-proctoring/pair-session/{pairToken}/live-frame', [VaultPhoneProctorController::class, 'streamLivePreviewFrame'])->middleware(['capability:ai_interviews,soft_skills,coding_practice', 'throttle:vault-proctor-live']);
            Route::post('/vault-proctoring/pair-session/{pairToken}/signal', [VaultPhoneProctorController::class, 'signalDesktop'])->middleware(['capability:ai_interviews,soft_skills,coding_practice', 'throttle:integrity-beat']);
            Route::post('/vault-proctoring/photos', [VaultPhoneProctorController::class, 'uploadFrontPhoto'])->middleware(['capability:ai_interviews,soft_skills,coding_practice', 'throttle:vault-proctor-photo']);

            // Soft Skills — the option-based third pillar alongside
            // Contests/AI Interviews above (see SoftSkillAssessment's
            // docblock). answer() autosaves one response at a time by its
            // own id (not gated on a "current expected question" like
            // interviews/answer — a student can navigate this test freely,
            // like a real exam), submit() is the one moment everything gets
            // graded. No judge-*/ai-generation throttle needed — grading is
            // exact-match, no Gemini call in the student-facing path at all.
            Route::get('/soft-skills', [SoftSkillController::class, 'index'])->middleware('capability:soft_skills');
            Route::get('/soft-skills/{softSkillAssessment}', [SoftSkillController::class, 'show'])->middleware('capability:soft_skills');
            Route::post('/soft-skills/{softSkillAssessment}/start', [SoftSkillController::class, 'start'])->middleware('capability:soft_skills');
            Route::post('/soft-skills/sessions/{softSkillSession}/answer', [SoftSkillController::class, 'answer'])->middleware('capability:soft_skills');
            Route::post('/soft-skills/sessions/{softSkillSession}/submit', [SoftSkillController::class, 'submit'])->middleware('capability:soft_skills');
            Route::get('/soft-skills/sessions/{softSkillSession}', [SoftSkillController::class, 'viewSession'])->middleware('capability:soft_skills');

            // Camera/mic proctoring for a Soft Skills attempt — same shape as
            // the interview/contest proctoring routes above (start() is
            // idempotent and resumes on refresh; reportViolation() is what the
            // frontend's tab-switch/fullscreen/devtools detectors call).
            Route::post('/soft-skills/sessions/{softSkillSession}/proctoring/start', [SoftSkillProctoringController::class, 'start'])->middleware('capability:soft_skills');
            Route::post('/soft-skills/sessions/{softSkillSession}/proctoring/violations', [SoftSkillProctoringController::class, 'reportViolation'])->middleware('capability:soft_skills')->middleware('throttle:proctoring-event');

            // The "Final Interview" 3-round pipeline — index() is where a
            // candidate discovers a track exists at all (standalone
            // /interviews above excludes track rounds); show() is the
            // locked/unlocked/scored state per round. Taking a round itself
            // reuses the plain /interviews/{interview}/... routes above
            // unchanged.
            Route::get('/interview-tracks', [InterviewTrackController::class, 'index'])->middleware('capability:ai_interviews');
            Route::get('/interview-tracks/{interviewTrack}', [InterviewTrackController::class, 'show'])->middleware('capability:ai_interviews');

            // Articles — read-only, whatever Mellow Ops has published (see
            // AdminArticleController). Every student sees the same catalog.
            Route::get('/articles/topics', [ArticleController::class, 'topics'])->middleware('capability:learning_centre');
            Route::get('/articles/topics/{articleTopic}', [ArticleController::class, 'topicShow'])->middleware('capability:learning_centre');
            Route::get('/articles/{article}', [ArticleController::class, 'show'])->middleware('capability:learning_centre');
            Route::post('/articles/{article}/read', [ArticleController::class, 'markRead'])->middleware('capability:learning_centre');
            Route::post('/articles/{article}/ai-companion', [ArticleController::class, 'aiCompanion'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');

            // Learning Centre — the Articles nav item's new home (Reading Hub
            // links back to /articles/* above unchanged) plus three practice
            // modules: Speaking (Gemini-scored, synchronous), Listening
            // (deterministic grading, no Gemini call), Vocabulary (Gemini
            // generates a fresh quiz per attempt). See LearningCentreController's
            // docblock for the hub stats this overview route powers.
            // Core Prep — branch technical practice and timed proctored tests for ECE / EEE / Mech / Civil students. It only
            // exists for a student once staff have switched their branch live (CoreAccess); until then these answer 404 and
            // /core answers {available: false}. /me/core-stats is the same home, for the dashboard.
            Route::get('/core', [StudentCoreController::class, 'home']);
            Route::get('/me/core-stats', [StudentCoreController::class, 'home']);
            Route::get('/core/subjects/{subject}/sets', [StudentCoreController::class, 'subjectSets']);
            Route::post('/core/sets/{coreQuestionSet}/retake', [StudentCoreController::class, 'retakeSet']);
            Route::post('/core/practice/next', [StudentCoreController::class, 'practiceNext']);
            Route::post('/core/practice/{coreQuestion}/answer', [StudentCoreController::class, 'practiceAnswer']);
            Route::post('/core/questions/{coreQuestion}/report', [StudentCoreController::class, 'report']);
            Route::get('/core/tests', [StudentCoreController::class, 'tests']);
            Route::post('/core/tests/{test}/start', [StudentCoreController::class, 'startTest']);
            Route::get('/core/sessions/{session}', [StudentCoreController::class, 'session']);
            Route::put('/core/sessions/{session}/answers/{coreQuestion}', [StudentCoreController::class, 'answer']);
            Route::post('/core/sessions/{session}/submit', [StudentCoreController::class, 'submit']);
            Route::get('/core/sessions/{session}/result', [StudentCoreController::class, 'result']);
            Route::post('/core/sessions/{session}/proctoring/start', [CoreTestProctoringController::class, 'start']);
            Route::post('/core/sessions/{session}/proctoring/violations', [CoreTestProctoringController::class, 'reportViolation'])->middleware('throttle:proctoring-event');

            Route::get('/learning-centre/overview', [LearningCentreController::class, 'overview'])->middleware('capability:learning_centre');
            Route::get('/learning-centre/coach', [LearningCentreController::class, 'coach'])->middleware('capability:learning_centre');

            // Google AI Studio-inspired Study Studio
            Route::get('/learning-centre/studio', [LearningStudioController::class, 'index'])->middleware('capability:learning_centre');
            Route::post('/learning-centre/studio/threads', [LearningStudioController::class, 'createThread'])->middleware('capability:learning_centre');
            Route::get('/learning-centre/studio/threads/{thread}', [LearningStudioController::class, 'showThread'])->middleware('capability:learning_centre');
            Route::patch('/learning-centre/studio/threads/{thread}', [LearningStudioController::class, 'updateThread'])->middleware('capability:learning_centre');
            Route::delete('/learning-centre/studio/threads/{thread}', [LearningStudioController::class, 'deleteThread'])->middleware('capability:learning_centre');
            Route::post('/learning-centre/studio/threads/{thread}/messages', [LearningStudioController::class, 'sendMessage'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');

            Route::get('/learning-centre/speaking/prompts', [SpeakingPracticeController::class, 'index'])->middleware('capability:learning_centre');
            Route::post('/learning-centre/speaking/prompts/generate', [SpeakingPracticeController::class, 'generate'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');
            Route::get('/learning-centre/speaking/prompts/{speakingPrompt}', [SpeakingPracticeController::class, 'show'])->middleware('capability:learning_centre');
            Route::post('/learning-centre/speaking/prompts/{speakingPrompt}/attempts', [SpeakingPracticeController::class, 'submit'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');
            Route::post('/learning-centre/speaking/prompts/{speakingPrompt}/attempts/{speakingAttempt}/coach', [SpeakingPracticeController::class, 'coachRewrite'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');

            Route::get('/learning-centre/listening/lessons', [ListeningLabController::class, 'index'])->middleware('capability:learning_centre');
            // Writing a lesson around the student's own topic is the one Listening Lab call that costs a Gemini request.
            Route::post('/learning-centre/listening/lessons/generate', [ListeningLabController::class, 'generate'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');
            Route::get('/learning-centre/listening/lessons/{listeningLesson}', [ListeningLabController::class, 'show'])->middleware('capability:learning_centre');
            Route::post('/learning-centre/listening/lessons/{listeningLesson}/attempts', [ListeningLabController::class, 'submit'])->middleware('capability:learning_centre');
            Route::post('/learning-centre/listening/lessons/{listeningLesson}/takeaways', [ListeningLabController::class, 'takeaways'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');

            // Vocabulary Sprint: a curated word bank with spaced repetition. Sessions
            // (daily / deck / weak words) are built from the bank with no Gemini call;
            // only /generate (quick quiz on any topic) costs one. Answers are graded
            // one question at a time — see VocabularyController's docblock.
            Route::get('/learning-centre/vocabulary/overview', [VocabularyProgressController::class, 'overview'])->middleware('capability:learning_centre');
            Route::get('/learning-centre/vocabulary/words', [VocabularyProgressController::class, 'words'])->middleware('capability:learning_centre');
            Route::post('/learning-centre/vocabulary/sessions', [VocabularyController::class, 'start'])->middleware('capability:learning_centre')
                ->middleware('throttle:60,1');
            Route::get('/learning-centre/vocabulary/attempts/{vocabularyAttempt}', [VocabularyController::class, 'show'])->middleware('capability:learning_centre');
            Route::post('/learning-centre/vocabulary/attempts/{vocabularyAttempt}/answer', [VocabularyController::class, 'answer'])->middleware('capability:learning_centre')
                ->middleware('throttle:240,1');
            Route::post('/learning-centre/vocabulary/generate', [VocabularyController::class, 'generate'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');
            Route::post('/learning-centre/vocabulary/words/{vocabularyWord}/deep-dive', [VocabularyController::class, 'deepDive'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');
            Route::post('/learning-centre/vocabulary/words/{vocabularyWord}/coach-sentence', [VocabularyController::class, 'coachSentence'])->middleware('capability:learning_centre')
                ->middleware('throttle:ai-generation');
            // Original all-at-once grading, kept for a frontend deployed before the upgrade.
            Route::post('/learning-centre/vocabulary/attempts/{vocabularyAttempt}/submit', [VocabularyController::class, 'submit'])->middleware('capability:learning_centre');

            // Project Lab — SOW-guided, full-stack projects built in a browser
            // VS Code workspace. Browsing the catalog is open to every student;
            // the SOW body, PDF, milestone detail and workspace need the Project
            // Lab add-on (402 `project_lab_required` otherwise) — see
            // ProjectLabController's docblock. Throttles are per user.
            Route::get('/project-lab/topics', [ProjectLabController::class, 'index'])->middleware('capability:project_lab');
            Route::get('/project-lab/topics/{projectTopic:slug}', [ProjectLabController::class, 'show'])->middleware('capability:project_lab');
            Route::post('/project-lab/topics/{projectTopic:slug}/start', [ProjectLabController::class, 'start'])->middleware('capability:project_lab')->middleware('throttle:lab-topic-start');
            Route::get('/project-lab/topics/{projectTopic:slug}/sow.pdf', [ProjectLabController::class, 'downloadSow'])->middleware('capability:project_lab')->middleware('throttle:lab-sow');
            Route::get('/project-lab/projects', [ProjectLabController::class, 'mine'])->middleware('capability:project_lab');
            Route::get('/project-lab/enrollments/{enrollment}', [ProjectLabController::class, 'showEnrollment'])->middleware('capability:project_lab');
            Route::post('/project-lab/enrollments/{enrollment}/milestones/{milestone}/toggle', [ProjectLabController::class, 'toggleMilestone'])->middleware('capability:project_lab')->middleware('throttle:lab-milestone');
            Route::post('/project-lab/enrollments/{enrollment}/abandon', [ProjectLabController::class, 'abandon'])->middleware('capability:project_lab');

            // The workspace (browser VS Code). show() is the boot poll; heartbeat()
            // runs every minute while the workspace page is open and is the idle
            // detector and the hours meter — see WorkspaceManager.
            Route::post('/project-lab/enrollments/{enrollment}/workspace/start', [ProjectWorkspaceController::class, 'start'])->middleware('capability:project_lab')->middleware('throttle:lab-workspace-start');
            Route::get('/project-lab/enrollments/{enrollment}/workspace', [ProjectWorkspaceController::class, 'show'])->middleware('capability:project_lab')->middleware('throttle:lab-workspace-poll');
            Route::post('/project-lab/enrollments/{enrollment}/workspace/heartbeat', [ProjectWorkspaceController::class, 'heartbeat'])->middleware('capability:project_lab')->middleware('throttle:lab-workspace-heartbeat');
            Route::post('/project-lab/enrollments/{enrollment}/workspace/integrity', [ProjectWorkspaceController::class, 'integrity'])->middleware('capability:project_lab')->middleware('throttle:lab-integrity');
            Route::post('/project-lab/enrollments/{enrollment}/workspace/stop', [ProjectWorkspaceController::class, 'stop'])->middleware('capability:project_lab')->middleware('throttle:lab-workspace-stop');
            // Hand-in and "Save progress": AptRun packs the code out of the open editor itself — no route here accepts a file (ProjectSubmitController).
            Route::post('/project-lab/enrollments/{enrollment}/submit', [ProjectSubmitController::class, 'submit'])->middleware('capability:project_lab')->middleware('throttle:lab-submit');
            Route::get('/project-lab/enrollments/{enrollment}/saves', [ProjectSubmitController::class, 'saves'])->middleware('capability:project_lab');
            Route::post('/project-lab/enrollments/{enrollment}/saves', [ProjectSubmitController::class, 'save'])->middleware('capability:project_lab')->middleware('throttle:lab-save');
            Route::get('/project-lab/enrollments/{enrollment}/saves/{save}/download', [ProjectSubmitController::class, 'downloadSave'])->middleware('capability:project_lab')->middleware('throttle:lab-sow');
            Route::get('/project-lab/enrollments/{enrollment}/submissions/{submission}/download', [ProjectSubmitController::class, 'downloadSubmission'])->middleware('capability:project_lab')->middleware('throttle:lab-sow');

            // Proctoring — contest problem-solving only, never practice (see
            // ContestProctoringController's docblock). start() is idempotent
            // (resumes an existing session's real state on page refresh);
            // reportViolation() is what the frontend's tab-switch/fullscreen/
            // devtools detectors call as they fire.
            Route::post('/contests/{contest}/problems/{contestProblem}/proctoring/start', [ContestProctoringController::class, 'start'])->middleware('capability:contests');
            Route::post('/contests/{contest}/problems/{contestProblem}/proctoring/violations', [ContestProctoringController::class, 'reportViolation'])->middleware('capability:contests')->middleware('throttle:proctoring-event');

            // A student's own place in the Vault — see StudentVaultController's
            // docblock. Getting in is the readiness score's doing (refreshed
            // server-side, never here); this is the student's half: where they
            // stand, the one standing consent to be listed (and to take it back),
            // and responding to a hiring partner's HR interview invite.
            Route::get('/me/vault', [StudentVaultController::class, 'show']);
            Route::post('/me/vault/consent', [StudentVaultController::class, 'consent']);
            Route::delete('/me/vault/consent', [StudentVaultController::class, 'withdraw']);
            Route::post('/me/vault/inquiries/{inquiry}/respond', [StudentVaultController::class, 'respondToInterview']);
        });
});
