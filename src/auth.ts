import jwt from 'jsonwebtoken';
import { readFileSync, accessSync, constants as fsConstants } from 'fs';
import { resolveKeyPath } from './key-path.js';

interface TokenCache {
  token: string;
  expiresAt: number;
}

let cachedToken: TokenCache | null = null;

export function getToken(): string {
  const now = Math.floor(Date.now() / 1000);

  // Return cached token if still valid (with 60s buffer)
  if (cachedToken && cachedToken.expiresAt > now + 60) {
    return cachedToken.token;
  }

  const keyId = process.env.APP_STORE_CONNECT_KEY_ID;
  const issuerId = process.env.APP_STORE_CONNECT_ISSUER_ID;

  if (!keyId || !issuerId) {
    throw new Error(
      'Missing App Store Connect credentials. Set APP_STORE_CONNECT_KEY_ID and APP_STORE_CONNECT_ISSUER_ID.'
    );
  }

  // APP_STORE_CONNECT_P8_PATH is optional: see resolveKeyPath for the search chain.
  const { path: p8Path, tried } = resolveKeyPath(keyId);
  if (!p8Path) {
    // Paths only, never key contents.
    throw new Error(
      `App Store Connect private key file not found (AuthKey_${keyId}.p8). Tried, in order:\n` +
        tried.map((p) => `  - ${p}`).join('\n')
    );
  }
  try {
    accessSync(p8Path, fsConstants.R_OK);
  } catch {
    throw new Error('App Store Connect private key file is not readable. Check file permissions.');
  }

  const privateKey = readFileSync(p8Path, 'utf8');
  const expiresAt = now + 1200; // 20 minutes (Apple max)

  const token = jwt.sign(
    {
      iss: issuerId,
      iat: now,
      exp: expiresAt,
      aud: 'appstoreconnect-v1',
    },
    privateKey,
    {
      algorithm: 'ES256',
      header: {
        alg: 'ES256',
        kid: keyId,
        typ: 'JWT',
      },
    }
  );

  cachedToken = { token, expiresAt };
  return token;
}
