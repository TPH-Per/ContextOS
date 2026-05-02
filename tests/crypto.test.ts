import { describe, it, expect, beforeEach } from 'vitest';
import { encryptNode, decryptNode, deriveKey } from '../packages/memory/src/crypto.js';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CONFIG_DIR = path.join(os.homedir(), '.contextOS');
const SALT_FILE  = path.join(CONFIG_DIR, 'salt');

describe('Crypto Module', () => {
  const passphrase = 'test-passphrase';
  let key: Buffer;

  beforeEach(() => {
    if (fs.existsSync(SALT_FILE)) fs.unlinkSync(SALT_FILE);
    key = deriveKey(passphrase);
  });

  it('1. encrypt -> decrypt roundtrip', () => {
    const plaintext = 'Hello, ContextOS!';
    const encrypted = encryptNode(plaintext, key);
    const decrypted = decryptNode(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it('2. wrong key throws', () => {
    const plaintext = 'Secret data';
    const encrypted = encryptNode(plaintext, key);
    const wrongKey = randomBytes(32);
    expect(() => decryptNode(encrypted, wrongKey)).toThrow();
  });

  it('3. empty string', () => {
    const plaintext = '';
    const encrypted = encryptNode(plaintext, key);
    const decrypted = decryptNode(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it('4. unicode content', () => {
    const plaintext = '🚀 ContextOS 🌐 🚀 漢字';
    const encrypted = encryptNode(plaintext, key);
    const decrypted = decryptNode(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it('5. large payload 10KB', () => {
    const plaintext = 'A'.repeat(10000);
    const encrypted = encryptNode(plaintext, key);
    const decrypted = decryptNode(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it('6. large payload 100KB', () => {
    const plaintext = 'B'.repeat(100000);
    const encrypted = encryptNode(plaintext, key);
    const decrypted = decryptNode(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it('7. different IVs each call', () => {
    const plaintext = 'Same content';
    const encrypted1 = encryptNode(plaintext, key);
    const encrypted2 = encryptNode(plaintext, key);
    expect(encrypted1.iv).not.toBe(encrypted2.iv);
  });

  it('8. ciphertext is not plaintext', () => {
    const plaintext = 'This is the plaintext content';
    const encrypted = encryptNode(plaintext, key);
    expect(encrypted.ciphertext).not.toContain(Buffer.from(plaintext).toString('hex'));
  });

  it('9. tag mismatch throws', () => {
    const encrypted = encryptNode('data', key);
    encrypted.tag = randomBytes(16).toString('hex');
    expect(() => decryptNode(encrypted, key)).toThrow();
  });

  it('10. iv mismatch throws', () => {
    const encrypted = encryptNode('data', key);
    encrypted.iv = randomBytes(16).toString('hex');
    expect(() => decryptNode(encrypted, key)).toThrow();
  });

  it('11. ciphertext mismatch throws', () => {
    const encrypted = encryptNode('data', key);
    encrypted.ciphertext = randomBytes(32).toString('hex');
    expect(() => decryptNode(encrypted, key)).toThrow();
  });

  it('12. salt file created on first run', () => {
    expect(fs.existsSync(SALT_FILE)).toBe(true);
  });
});
