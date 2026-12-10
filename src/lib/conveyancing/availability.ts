import 'server-only';

/** Only a boolean crosses into the form; credentials remain on the server. */
export function conveyancingBackendConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  const encryptionKey = env.ENCRYPTION_MASTER_KEY || '';
  return Boolean(url && key && /^[a-f\d]{64}$/i.test(encryptionKey) && !/^0+$/.test(encryptionKey));
}
