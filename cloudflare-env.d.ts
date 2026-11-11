declare const __MED_CHAPTERS_DIRECT__: boolean;

declare namespace Cloudflare {
  interface Env {
    ASSETS?: Fetcher;
    MED_ACCESS_ISSUER?: string;
    MED_ACCESS_AUDIENCE?: string;
    MED_EDITOR_EMAILS?: string;
    /** Secret (32+ random characters) that signs reader session cookies. */
    MED_SESSION_SECRET?: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    /** Razorpay API keys (test keys start with rzp_test_). Payments stay off until both are set. */
    RAZORPAY_KEY_ID?: string;
    RAZORPAY_KEY_SECRET?: string;
    RAZORPAY_WEBHOOK_SECRET?: string;
    /** Resend API key and sender ("Med Chapters <noreply@medchapters.in>") for sign-in codes. */
    RESEND_API_KEY?: string;
    MAIL_FROM?: string;
    /** Most reminder emails sent per day (default 90, under Resend's free 100/day). */
    MAIL_DAILY_LIMIT?: string;
    /** Owner's email for error alerts (site errors, failed backups or reminder runs). */
    ALERT_EMAIL?: string;
    /** Days of free Premium trial a new reader may start once (0 turns trials off; default 7). */
    TRIAL_DAYS?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
