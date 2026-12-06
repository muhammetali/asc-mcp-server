import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { resolveKeyPath } from '../key-path.js';

// Gerçek dosya sistemi, ama YALNIZ geçici dizinde ve sahte içerikle.
describe('resolveKeyPath', () => {
  const KEY = 'ABC123DEFG';
  const name = `AuthKey_${KEY}.p8`;
  let root: string;
  let home: string;
  let cwd: string;

  const put = (path: string) => {
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, 'sahte-icerik');
  };
  const fromCwd = () => join(cwd, name);
  const fromAltool = () => join(home, '.appstoreconnect', 'private_keys', name);
  const fromHomeKeys = () => join(home, 'private_keys', name);

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'asc-key-'));
    home = join(root, 'home');
    cwd = join(root, 'proje');
    mkdirSync(home);
    mkdirSync(cwd);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('uses the env path when the file exists', () => {
    const envPath = join(root, 'kasa', 'baska-ad.p8');
    put(envPath);
    put(fromCwd());
    const r = resolveKeyPath(KEY, { env: { APP_STORE_CONNECT_P8_PATH: envPath }, home, cwd });
    expect(r.path).toBe(envPath);
  });

  it('falls through to the chain when the env path was given but the file is missing', () => {
    const missing = join(home, '.appstoreconnect', 'private_keys', 'silinmis.p8');
    put(fromHomeKeys());
    const r = resolveKeyPath(KEY, { env: { APP_STORE_CONNECT_P8_PATH: missing }, home, cwd });
    expect(r.path).toBe(fromHomeKeys());
    expect(r.tried[0]).toBe(missing);
  });

  it('searches the chain without env: cwd, then altool dir, then ~/private_keys', () => {
    put(fromCwd());
    put(fromAltool());
    put(fromHomeKeys());
    expect(resolveKeyPath(KEY, { env: {}, home, cwd }).path).toBe(fromCwd());

    rmSync(fromCwd());
    expect(resolveKeyPath(KEY, { env: {}, home, cwd }).path).toBe(fromAltool());

    rmSync(fromAltool());
    expect(resolveKeyPath(KEY, { env: {}, home, cwd }).path).toBe(fromHomeKeys());
  });

  it('treats an empty env value as unset', () => {
    put(fromAltool());
    const r = resolveKeyPath(KEY, { env: { APP_STORE_CONNECT_P8_PATH: '' }, home, cwd });
    expect(r.path).toBe(fromAltool());
    expect(r.tried).toHaveLength(3);
  });

  it('returns null and every tried path, in order, when nothing exists', () => {
    const envPath = join(root, 'yok.p8');
    const r = resolveKeyPath(KEY, { env: { APP_STORE_CONNECT_P8_PATH: envPath }, home, cwd });
    expect(r.path).toBeNull();
    expect(r.tried).toEqual([envPath, fromCwd(), fromAltool(), fromHomeKeys()]);
  });
});
