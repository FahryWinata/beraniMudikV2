import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

// Attempt to import sharp for optimization if installed
let sharp: any = null;
try {
    sharp = require('sharp');
} catch (e) {
    // Sharp not installed, will skip optimization
}

const readFile = promisify(fs.readFile);

// Helper to get root directory reliably
const getProjectRoot = () => {
    // In standalone mode, server.js is in .next/standalone
    // We want the 'uploads' folder in the repo root
    const cwd = process.cwd();

    // Check if we are in .next/standalone (VPS Typical)
    if (cwd.includes(path.join('.next', 'standalone'))) {
        return path.resolve(cwd, '..', '..');
    }

    // Check if uploads folder exists in parent if current one doesn't
    if (!fs.existsSync(path.join(cwd, 'uploads')) && fs.existsSync(path.join(cwd, '..', '..', 'uploads'))) {
        return path.resolve(cwd, '..', '..');
    }

    return cwd;
};

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ path: string[] }> }
) {
    const params = await context.params;

    // 🛡️ SECURITY: Lindungi berkas KTP & KK dari akses publik (UU PDP)
    // Hanya pengguna terautentikasi (Super Admin & Dukcapil) yang diizinkan mengakses
    const token = request.cookies.get('admin_token')?.value;
    const sessionCookie = request.cookies.get('admin_user_session')?.value;
    if (token !== 'dishub_authorized_session' || !sessionCookie) {
        return new Response('Unauthorized: Anda harus masuk sebagai petugas untuk melihat dokumen kependudukan.', {
            status: 401,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
    }

    try {
        const filePathSegments = params.path;

        if (!filePathSegments || filePathSegments.length === 0) {
            return new Response('No path provided', { status: 400 });
        }

        const root = getProjectRoot();
        const UPLOAD_ROOT = path.join(root, 'uploads');

        // Construct the full system path
        let fullPath = path.resolve(path.join(UPLOAD_ROOT, ...filePathSegments));

        // FALLBACK: If not found in primary UPLOAD_ROOT, try process.cwd()
        if (!fs.existsSync(fullPath)) {
            const fallbackRoot = process.cwd();
            const fallbackPath = path.resolve(path.join(fallbackRoot, 'uploads', ...filePathSegments));
            if (fs.existsSync(fallbackPath)) {
                fullPath = fallbackPath;
            }
        }

        // 🛡️ SECURITY: Strict Path Traversal Prevention
        const resolvedPath = path.resolve(fullPath);
        const resolvedRoot = path.resolve(UPLOAD_ROOT);
        const resolvedFallback = path.resolve(process.cwd(), 'uploads');

        const isInsideRoot = resolvedPath.startsWith(resolvedRoot + path.sep);
        const isInsideFallback = resolvedPath.startsWith(resolvedFallback + path.sep);

        if (!isInsideRoot && !isInsideFallback) {
            console.warn(`[SECURITY] Path traversal blocked: ${resolvedPath}`);
            return new Response('Forbidden: Akses berkas di luar direktori uploads dilarang.', { status: 403 });
        }

        if (!fs.existsSync(resolvedPath)) {
            return new Response('File not found', { status: 404 });
        }

        const fileName = filePathSegments[filePathSegments.length - 1];
        const fileBuffer = await readFile(resolvedPath);

        const ext = path.extname(fileName).toLowerCase();
        let contentType = 'application/octet-stream';
        let isImage = false;

        if (ext === '.jpg' || ext === '.jpeg') { contentType = 'image/jpeg'; isImage = true; }
        else if (ext === '.png') { contentType = 'image/png'; isImage = true; }
        else if (ext === '.pdf') contentType = 'application/pdf';
        else if (ext === '.webp') { contentType = 'image/webp'; isImage = true; }

        let finalBuffer = fileBuffer;

        // If it's an image and sharp is available, optimize on the fly or resize if requested
        if (isImage && sharp) {
            try {
                const width = request.nextUrl.searchParams.get('w');
                const quality = request.nextUrl.searchParams.get('q') || '80';

                let transform = sharp(fileBuffer);
                if (width) {
                    transform = transform.resize(parseInt(width), null, { withoutEnlargement: true });
                }
                finalBuffer = await transform.jpeg({ quality: parseInt(quality) }).toBuffer();
                contentType = 'image/jpeg'; // Convert all to jpeg for consistency/speed
            } catch (err) {
                console.error('[API] Optimization Error:', err);
                // Fallback to original buffer
            }
        }

        return new NextResponse(finalBuffer, {
            status: 200,
            headers: {
                'Content-Type': contentType,
                'Cache-Control': 'private, no-transform, max-age=3600',
            },
        });
    } catch (error) {
        console.error('[API] Documents Error:', error);
        return new Response('Server Error', { status: 500 });
    }
}
