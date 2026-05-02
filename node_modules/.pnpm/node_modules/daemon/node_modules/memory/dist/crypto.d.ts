export interface EncryptedNode {
    iv: string;
    ciphertext: string;
    tag: string;
}
export declare function deriveKey(passphrase: string): Buffer;
export declare function encryptNode(plaintext: string, key: Buffer): EncryptedNode;
export declare function decryptNode(encrypted: EncryptedNode, key: Buffer): string;
//# sourceMappingURL=crypto.d.ts.map