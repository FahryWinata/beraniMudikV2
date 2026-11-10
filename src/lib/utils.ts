// Utility functions for the application

/**
 * Prisma Decimal objects and Date objects cannot be passed directly from Server to Client Components in Next.js.
 * This function recursively converts:
 * - Decimal instances to plain numbers
 * - Date instances to ISO strings
 * - Other nested objects and arrays recursively
 */
export function serializeForClient(obj: any): any {
    if (obj === null || obj === undefined) return obj;

    // Handle Decimal-like objects (Prisma uses Decimal.js)
    if (typeof obj === 'object' && (typeof obj.toNumber === 'function')) {
        return obj.toNumber();
    }

    // Handle Date objects
    if (obj instanceof Date) return obj.toISOString();

    // Handle Arrays
    if (Array.isArray(obj)) return obj.map(serializeForClient);

    // Handle Objects
    if (typeof obj === 'object') {
        const result: any = {};
        for (const key in obj) {
            if (Object.prototype.hasOwnProperty.call(obj, key)) {
                result[key] = serializeForClient(obj[key]);
            }
        }
        return result;
    }

    return obj;
}
