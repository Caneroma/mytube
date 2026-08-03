import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

let rawUrl = (process.env.SUPABASE_URL || '').trim();
const rawKey = (process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();

// Strip trailing slashes AND accidental /rest/v1 if included in env var
rawUrl = rawUrl.replace(/\/+$/, '').replace(/\/rest\/v1\/?$/i, '');

if (!rawUrl || !rawKey) {
  console.error('ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in backend/.env file!');
}

console.log('Initializing Supabase client with URL:', rawUrl);

export const supabase = createClient(rawUrl, rawKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
