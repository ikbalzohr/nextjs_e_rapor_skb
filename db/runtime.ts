export type SiteEnvironment = {
  DATABASE_PROVIDER?: string;
  SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SESSION_SECRET?: string;
  GOOGLE_DRIVE_DB_URL?: string;
  GOOGLE_DRIVE_DB_API_KEY?: string;
};

export function getSiteEnvironment(): SiteEnvironment {
  return {
    DATABASE_PROVIDER: process.env.DATABASE_PROVIDER,
    SUPABASE_URL: process.env.SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    SESSION_SECRET: process.env.SESSION_SECRET,
    GOOGLE_DRIVE_DB_URL: process.env.GOOGLE_DRIVE_DB_URL,
    GOOGLE_DRIVE_DB_API_KEY: process.env.GOOGLE_DRIVE_DB_API_KEY,
  };
}
