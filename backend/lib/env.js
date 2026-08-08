import dotenv from 'dotenv';
dotenv.config();

const REQUIRED = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_KEY',
  'SUPABASE_STORAGE_BUCKET',
  'FIREBASE_PROJECT_ID',
];

const missing = REQUIRED.filter((key) => !process.env[key]?.trim());
if (missing.length > 0) {
  console.error(`\n[FATAL] Missing required environment variables:\n  ${missing.join('\n  ')}\nAdd them to backend/.env and restart the server.\n`);
  process.exit(1);
}

// Strip accidental /rest/v1 suffix from SUPABASE_URL if present
const rawUrl = process.env.SUPABASE_URL.trim()
  .replace(/\/+$/, '')
  .replace(/\/rest\/v1\/?$/i, '');

export const ENV = {
  PORT:                    process.env.PORT || 5000,
  SUPABASE_URL:            rawUrl,
  SUPABASE_SERVICE_KEY:    process.env.SUPABASE_SERVICE_KEY.trim(),
  SUPABASE_STORAGE_BUCKET: process.env.SUPABASE_STORAGE_BUCKET.trim(),
  FIREBASE_PROJECT_ID:     process.env.FIREBASE_PROJECT_ID.trim(),
  CLIENT_URL:              process.env.CLIENT_URL?.trim() || '',
  RAZORPAY_KEY_ID:         process.env.RAZORPAY_KEY_ID?.trim() || '',
  RAZORPAY_KEY_SECRET:     process.env.RAZORPAY_KEY_SECRET?.trim() || '',
};
