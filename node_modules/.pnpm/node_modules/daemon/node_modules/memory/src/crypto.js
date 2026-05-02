import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
const CONFIG_DIR = join(homedir(), '.contextOS');
const SALT_PATH = join(CONFIG_DIR, 'salt');
export function getOrCreateSalt() {
    if (!existsSync(CONFIG_DIR)) {
        mkdirSync(CONFIG_DIR, { recursive: true });
    }
    if (existsSync(SALT_PATH)) {
        return readFileSync(SALT_PATH);
    }
    const salt = randomBytes(16);
    writeFileSync(SALT_PATH, salt);
    return salt;
}
export function deriveKey(passphrase, salt) {
    return scryptSync(passphrase, salt, 32);
}
export function encryptNode(plaintext, key) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    let ciphertext = cipher.update(plaintext, 'utf8', 'hex');
    ciphertext += cipher.final('hex');
    const tag = cipher.getAuthTag().toString('hex');
    return {
        iv: iv.toString('hex'),
        ciphertext,
        tag
    };
}
export function decryptNode(encrypted, key) {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(encrypted.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(encrypted.tag, 'hex'));
    let plaintext = decipher.update(encrypted.ciphertext, 'hex', 'utf8');
    plaintext += decipher.final('utf8');
    return plaintext;
}
//# sourceMappingURL=crypto.js.map