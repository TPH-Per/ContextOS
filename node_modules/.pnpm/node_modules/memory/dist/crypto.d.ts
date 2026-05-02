export interface EncryptedNode {
    iv: string;
    ciphertext: string;
    tag: string;
}
export declare function getOrCreateSalt(): Buffer;
export declare function deriveKey(passphrase: string, salt: Buffer): Buffer;
export declare function encryptNode(plaintext: string, key: Buffer): EncryptedNode;
export declare function decryptNode(encrypted: EncryptedNode, key: Buffer): string;
