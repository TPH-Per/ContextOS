import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CONFIG_DIR = path.join(os.homedir(), '.contextOS');
const SALT_FILE  = path.join(CONFIG_DIR, 'salt');

export interface EncryptedNode {
  iv: string;           // hex, 16 bytes
  ciphertext: string;   // hex
  tag: string;          // hex, 16 bytes (GCM auth tag)
}

export function deriveKey(passphrase: string): Buffer {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
  let salt: Buffer;
  if (fs.existsSync(SALT_FILE)) {
    salt = fs.readFileSync(SALT_FILE);
  } else {
    salt = crypto.randomBytes(32);
    fs.writeFileSync(SALT_FILE, salt, { mode: 0o600 });
  }
  return crypto.scryptSync(passphrase, salt, 32);
}

export function encryptNode(plaintext: string, key: Buffer): EncryptedNode {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final()
  ]);
  return {
    iv: iv.toString('hex'),
    ciphertext: ciphertext.toString('hex'),
    tag: cipher.getAuthTag().toString('hex')
  };
}

export function decryptNode(encrypted: EncryptedNode, key: Buffer): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(encrypted.iv, 'hex')
  );
  decipher.setAuthTag(Buffer.from(encrypted.tag, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'hex')),
    decipher.final()
  ]).toString('utf8');
}
