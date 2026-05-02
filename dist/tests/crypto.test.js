"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const crypto_js_1 = require("../packages/memory/src/crypto.js");
const node_crypto_1 = require("node:crypto");
(0, vitest_1.describe)('Crypto Module', () => {
    const passphrase = 'test-passphrase';
    let salt;
    let key;
    (0, vitest_1.beforeEach)(() => {
        salt = (0, crypto_js_1.getOrCreateSalt)();
        key = (0, crypto_js_1.deriveKey)(passphrase, salt);
    });
    (0, vitest_1.it)('should encrypt and decrypt a node correctly', () => {
        const plaintext = 'Hello, ContextOS!';
        const encrypted = (0, crypto_js_1.encryptNode)(plaintext, key);
        const decrypted = (0, crypto_js_1.decryptNode)(encrypted, key);
        (0, vitest_1.expect)(decrypted).toBe(plaintext);
    });
    (0, vitest_1.it)('should fail to decrypt with the wrong key', () => {
        const plaintext = 'Secret data';
        const encrypted = (0, crypto_js_1.encryptNode)(plaintext, key);
        const wrongKey = (0, node_crypto_1.randomBytes)(32);
        (0, vitest_1.expect)(() => (0, crypto_js_1.decryptNode)(encrypted, wrongKey)).toThrow();
    });
    (0, vitest_1.it)('should handle empty strings', () => {
        const plaintext = '';
        const encrypted = (0, crypto_js_1.encryptNode)(plaintext, key);
        const decrypted = (0, crypto_js_1.decryptNode)(encrypted, key);
        (0, vitest_1.expect)(decrypted).toBe(plaintext);
    });
    (0, vitest_1.it)('should handle unicode characters', () => {
        const plaintext = '🚀 ContextOS 🌐';
        const encrypted = (0, crypto_js_1.encryptNode)(plaintext, key);
        const decrypted = (0, crypto_js_1.decryptNode)(encrypted, key);
        (0, vitest_1.expect)(decrypted).toBe(plaintext);
    });
    (0, vitest_1.it)('should handle large payloads (>10KB)', () => {
        const plaintext = 'A'.repeat(15000);
        const encrypted = (0, crypto_js_1.encryptNode)(plaintext, key);
        const decrypted = (0, crypto_js_1.decryptNode)(encrypted, key);
        (0, vitest_1.expect)(decrypted).toBe(plaintext);
    });
    (0, vitest_1.it)('should produce different IVs for the same plaintext', () => {
        const plaintext = 'Same content';
        const encrypted1 = (0, crypto_js_1.encryptNode)(plaintext, key);
        const encrypted2 = (0, crypto_js_1.encryptNode)(plaintext, key);
        (0, vitest_1.expect)(encrypted1.iv).not.toBe(encrypted2.iv);
        (0, vitest_1.expect)(encrypted1.ciphertext).not.toBe(encrypted2.ciphertext);
    });
    (0, vitest_1.it)('should derive the same key from the same passphrase and salt', () => {
        const key1 = (0, crypto_js_1.deriveKey)(passphrase, salt);
        const key2 = (0, crypto_js_1.deriveKey)(passphrase, salt);
        (0, vitest_1.expect)(key1).toEqual(key2);
    });
    (0, vitest_1.it)('should derive different keys for different passphrases', () => {
        const key1 = (0, crypto_js_1.deriveKey)('pass1', salt);
        const key2 = (0, crypto_js_1.deriveKey)('pass2', salt);
        (0, vitest_1.expect)(key1).not.toEqual(key2);
    });
    (0, vitest_1.it)('should produce valid salt', () => {
        const s = (0, crypto_js_1.getOrCreateSalt)();
        (0, vitest_1.expect)(s).toBeInstanceOf(Buffer);
        (0, vitest_1.expect)(s.length).toBe(16);
    });
    (0, vitest_1.it)('should be consistent with salt storage', () => {
        const s1 = (0, crypto_js_1.getOrCreateSalt)();
        const s2 = (0, crypto_js_1.getOrCreateSalt)();
        (0, vitest_1.expect)(s1).toEqual(s2);
    });
});
//# sourceMappingURL=crypto.test.js.map