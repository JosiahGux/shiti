declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    STUDY_BOOTSTRAP_PASSWORD_HASH?: string;
    STUDY_BOOTSTRAP_SALT?: string;
    STUDY_BOOTSTRAP_SESSION_SECRET?: string;
    STUDY_IMPORT_SECRET?: string;
    BUCKET?: R2Bucket;
  }
}
