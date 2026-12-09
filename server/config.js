import 'dotenv/config'
import path from 'node:path'

export const config = {
  port: Number(process.env.PORT || 3001),
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://storage:storage_dev_pass@localhost:5432/storage_spaces',
  appOrigin: process.env.APP_ORIGIN || 'http://localhost:5173',
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'ss_session',
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || 30),
  testProvidersMode: process.env.TEST_PROVIDERS_MODE || 'sandbox',
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads'),
  isProd: process.env.NODE_ENV === 'production',
}
