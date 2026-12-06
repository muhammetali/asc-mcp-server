import { existsSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

/**
 * `.p8` anahtar yolu için TEK çözücü.
 *
 * Arama zinciri goygoy'daki `scripts/lib/asc_api.py` `resolve_key_path` ile
 * AYNI sıradadır (altool'un baktığı konumlar): çalışma dizini (orada repo kökü),
 * `~/.appstoreconnect/private_keys`, `~/private_keys`. Fark: ilk adım olarak
 * `APP_STORE_CONNECT_P8_PATH` ve YALNIZ dosya gerçekten varsa kullanılır.
 * Yol verilmiş ama dosya yoksa zincire düşülür; yoksa eski kurulumlarda
 * `release.sh`in sildiği geçici altool dizinine yazılmış yol sessizce
 * her şeyi kırıyordu (goygoy #3732).
 */
export interface KeyPathDeps {
  env: NodeJS.ProcessEnv;
  home: string;
  cwd: string;
  exists: (path: string) => boolean;
}

export interface KeyPathResolution {
  /** Bulunan dosyanın yolu; hiçbiri yoksa null. */
  path: string | null;
  /** Denenen TÜM yollar, sırayla (hata mesajı için). Dosya içeriği değil, yol. */
  tried: string[];
}

export function resolveKeyPath(
  keyId: string,
  deps: Partial<KeyPathDeps> = {}
): KeyPathResolution {
  const env = deps.env ?? process.env;
  const home = deps.home ?? homedir();
  const cwd = deps.cwd ?? process.cwd();
  const exists = deps.exists ?? existsSync;

  const name = `AuthKey_${keyId}.p8`;
  const candidates: string[] = [];
  const explicit = env.APP_STORE_CONNECT_P8_PATH;
  if (explicit) candidates.push(explicit);
  candidates.push(
    join(cwd, name),
    join(home, '.appstoreconnect', 'private_keys', name),
    join(home, 'private_keys', name)
  );

  const tried = [...new Set(candidates)];
  const path = tried.find((candidate) => exists(candidate)) ?? null;
  return { path, tried };
}
