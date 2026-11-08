declare const __MED_CHAPTERS_DIRECT__: boolean;

declare namespace Cloudflare {
  interface Env {
    ASSETS?: Fetcher;
    MED_ACCESS_ISSUER?: string;
    MED_ACCESS_AUDIENCE?: string;
    MED_EDITOR_EMAILS?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
