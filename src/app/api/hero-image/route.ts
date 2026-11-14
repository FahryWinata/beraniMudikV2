import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import path from 'path';
import fs from 'fs/promises';

export const dynamic = 'force-dynamic';

const MIME_BY_EXT: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
};

export async function GET() {
    try {
        const config = await prisma.appConfig.findUnique({
            where: { key: 'hero_image' },
        });

        if (config?.value) {
            const safeName = path.basename(config.value);
            const filePath = path.join(process.cwd(), 'uploads', 'hero', safeName);
            try {
                const fileBuffer = await fs.readFile(filePath);
                const ext = path.extname(safeName).toLowerCase();
                const contentType = MIME_BY_EXT[ext] || 'image/jpeg';

                return new NextResponse(fileBuffer, {
                    status: 200,
                    headers: {
                        'Content-Type': contentType,
                        'Cache-Control': 'public, max-age=60, must-revalidate',
                    },
                });
            } catch {
                // Fall back to default image if file is missing on disk
            }
        }

        const defaultPath = path.join(process.cwd(), 'public', 'pimpinan.jpeg');
        const defaultBuffer = await fs.readFile(defaultPath);
        return new NextResponse(defaultBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'image/jpeg',
                'Cache-Control': 'public, max-age=60, must-revalidate',
            },
        });
    } catch (error) {
        console.error('Error serving hero image:', error);
        return NextResponse.json({ error: 'Failed to load hero image' }, { status: 500 });
    }
}
