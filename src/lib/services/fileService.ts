import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

const writeFile = promisify(fs.writeFile);
const mkdir = promisify(fs.mkdir);

// Helper to get project root reliably
const getProjectRoot = () => {
    const cwd = process.cwd();
    // Support Next.js standalone mode
    if (cwd.includes(path.join('.next', 'standalone'))) {
        return path.resolve(cwd, '..', '..');
    }
    return cwd;
};

const UPLOAD_ROOT = path.join(getProjectRoot(), 'uploads');

// Attempt to import sharp for optimization
let sharp: any = null;
try {
    sharp = require('sharp');
} catch (e) {
    console.warn('[FileService] sharp not installed, image optimization will be skipped.');
}

export class FileService {
    /**
     * Saves a file to the local storage.
     * @param file The File object or Buffer.
     * @param folder The subfolder inside 'uploads' (e.g., 'ktp' or 'kk').
     * @param fileName The desired filename.
     * @returns The relative path to the file (e.g., 'ktp/filename.jpg').
     */
    static async saveFile(file: File | Buffer, folder: string, fileName: string): Promise<string> {
        try {
            const folderPath = path.join(UPLOAD_ROOT, folder);

            // Ensure the folder exists
            if (!fs.existsSync(folderPath)) {
                await mkdir(folderPath, { recursive: true });
            }

            const filePath = path.join(folderPath, fileName);
            let buffer: Buffer;

            if (file instanceof File) {
                const arrayBuffer = await file.arrayBuffer();
                buffer = Buffer.from(arrayBuffer);
            } else {
                buffer = file;
            }

            // OPTIMIZATION: If it's an image and sharp is available, resize/compress
            const ext = path.extname(fileName).toLowerCase();
            const isImage = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);

            if (isImage && sharp) {
                try {
                    // Resize to max 1200px width and compress to 80% quality
                    // We also convert all to jpeg for maximum compatibility and predictable file sizes
                    buffer = await sharp(buffer)
                        .resize(1200, null, { withoutEnlargement: true, fit: 'inside' })
                        .jpeg({ quality: 80, progressive: true })
                        .toBuffer();

                    // Update fileName extension to .jpg if we converted it
                    if (ext !== '.jpg' && ext !== '.jpeg') {
                        const baseName = path.basename(fileName, ext);
                        fileName = `${baseName}.jpg`;
                    }
                } catch (optimizationError) {
                    console.error('[FileService] Optimization failed, saving original:', optimizationError);
                    // Fallback to original buffer
                }
            }

            await writeFile(path.join(folderPath, fileName), buffer);

            // Return the relative path consistent with what we store in DB
            return `${folder}/${fileName}`;
        } catch (error) {
            console.error(`[FileService] Error saving file to ${folder}/${fileName}:`, error);
            throw new Error(`Gagal menyimpan file: ${folder}/${fileName}`);
        }
    }

    /**
     * Deletes a file from the local storage.
     * @param relativePath The relative path (e.g., 'ktp/filename.jpg').
     */
    static async deleteFile(relativePath: string): Promise<boolean> {
        try {
            const filePath = path.join(UPLOAD_ROOT, relativePath);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                return true;
            }
            return false;
        } catch (error) {
            console.error(`[FileService] Error deleting file ${relativePath}:`, error);
            return false;
        }
    }

    /**
     * Verifies if a file exists.
     * @param relativePath The relative path (e.g., 'ktp/filename.jpg').
     */
    static exists(relativePath: string): boolean {
        const filePath = path.join(UPLOAD_ROOT, relativePath);
        return fs.existsSync(filePath);
    }

    /**
     * Gets the full system path for a relative path.
     * @param relativePath The relative path ('ktp/filename.jpg').
     */
    static getFullPath(relativePath: string): string {
        return path.join(UPLOAD_ROOT, relativePath);
    }
}
