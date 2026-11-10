import crypto from 'node:crypto';

/**
 * 🔒 SECURITY: Password Hashing using Node.js Native scrypt
 * Zero external dependencies, memory-hard key derivation function recommended by OWASP.
 */

export function hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derivedKey = crypto.scryptSync(password, salt, 64);
    return `scrypt:${salt}:${derivedKey.toString('hex')}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
    if (!storedHash) return false;

    // Format scrypt: `scrypt:<salt>:<hash>`
    if (storedHash.startsWith('scrypt:')) {
        const parts = storedHash.split(':');
        if (parts.length !== 3) return false;

        const salt = parts[1];
        const hashHex = parts[2];
        const expectedBuffer = Buffer.from(hashHex, 'hex');

        try {
            const actualBuffer = crypto.scryptSync(password, salt, 64);
            if (expectedBuffer.length !== actualBuffer.length) return false;
            return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
        } catch {
            return false;
        }
    }

    // Graceful backward-compatibility check for existing plaintext passwords
    return password === storedHash;
}

export function needsRehash(storedHash: string): boolean {
    return !storedHash || !storedHash.startsWith('scrypt:');
}

