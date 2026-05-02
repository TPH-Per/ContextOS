import { describe, it, expect, beforeEach } from 'vitest';
import { encryptNode, decryptNode, deriveKey, getOrCreateSalt } from '../packages/memory/src/crypto.js';
import { randomBytes } from 'node:crypto';

describe('Crypto Module', () => {
  const passphrase = 'test-passphrase';
  let salt: Buffer;
  let key: Buffer;

  beforeEach(() => {
    salt = getOrCreateSalt();
    key = deriveKey(passphrase, salt);
  });

  it('should encrypt and decrypt a node correctly', () => {
    const plaintext = 'Hello, ContextOS!';
    const encrypted = encryptNode(plaintext, key);
    const decrypted = decryptNode(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it('should fail to decrypt with the wrong key', () => {
    const plaintext = 'Secret data';
    const encrypted = encryptNode(plaintext, key);
    const wrongKey = randomBytes(32);
    expect(() => decryptNode(encrypted, wrongKey)).toThrow();
  });

  it('should handle empty strings', () => {
    const plaintext = '';
    const encrypted = encryptNode(plaintext, key);
    const decrypted = decryptNode(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it('should handle unicode characters', () => {
    const plaintext = '🚀 ContextOS 🌐';
    const encrypted = encryptNode(plaintext, key);
    const decrypted = decryptNode(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it('should handle large payloads (>10KB)', () => {
    const plaintext = 'A'.repeat(15000);
    const encrypted = encryptNode(plaintext, key);
    const decrypted = decryptNode(encrypted, key);
    expect(decrypted).toBe(plaintext);
  });

  it('should produce different IVs for the same plaintext', () => {
    const plaintext = 'Same content';
    const encrypted1 = encryptNode(plaintext, key);
    const encrypted2 = encryptNode(plaintext, key);
    expect(encrypted1.iv).not.toBe(encrypted2.iv);
    expect(encrypted1.ciphertext).not.toBe(encrypted2.ciphertext);
  });

  it('should derive the same key from the same passphrase and salt', () => {
    const key1 = deriveKey(passphrase, salt);
    const key2 = deriveKey(passphrase, salt);
    expect(key1).toEqual(key2);
  });

  it('should derive different keys for different passphrases', () => {
    const key1 = deriveKey('pass1', salt);
    const key2 = deriveKey('pass2', salt);
    expect(key1).not.toEqual(key2);
  });

  it('should produce valid salt', () => {
    const s = getOrCreateSalt();
    expect(s).toBeInstanceOf(Buffer);
    expect(s.length).toBe(16);
  });

  it('should be consistent with salt storage', () => {
    const s1 = getOrCreateSalt();
    const s2 = getOrCreateSalt();
    expect(s1).toEqual(s2);
  });
});
