import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const CONFIG_DIR = join(homedir(), '.contextOS');
const SALT_PATH = join(CONFIG_DIR, 'salt');

export interface EncryptedNode {
  iv: string;
  ciphertext: string;
  tag: string;
}

export function getOrCreateSalt(): Buffer {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }

  if (existsSync(SALT_PATH)) {
    return readFileSync(SALT_PATH);
  }

  const salt = randomBytes(16) as any;
  writeFileSync(SALT_PATH, salt);
  return salt;
}

export function deriveKey(passphrase: string, salt: Buffer): Buffer {
  return scryptSync(passphrase, salt as any, 32) as Buffer;
}

export function encryptNode(plaintext: string, key: Buffer): EncryptedNode {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key as any, iv as any);
  
  let ciphertext = cipher.update(plaintext, 'utf8', 'hex');
  ciphertext += cipher.final('hex');
  
  const tag = cipher.getAuthTag().toString('hex');
  
  return {
    iv: iv.toString('hex'),
    ciphertext,
    tag
  };
}

export function decryptNode(encrypted: EncryptedNode, key: Buffer): string {
  const decipher = createDecipheriv('aes-256-gcm', key as any, Buffer.from(encrypted.iv, 'hex') as any);
  decipher.setAuthTag(Buffer.from(encrypted.tag, 'hex') as any);
  
  let plaintext = decipher.update(encrypted.ciphertext, 'hex', 'utf8');
  plaintext += decipher.final('utf8');
  
  return plaintext;
}
