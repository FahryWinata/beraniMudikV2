'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireAuth } from './auth';
import path from 'path';
import fs from 'fs/promises';

const HERO_UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'hero');
const ALLOWED_MIME_TYPES: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

async function deleteOldHeroFile(filename?: string | null) {
    if (!filename) return;
    try {
        const safeName = path.basename(filename);
        const filePath = path.join(HERO_UPLOAD_DIR, safeName);
        await fs.unlink(filePath);
    } catch {
        // Ignore if file doesn't exist
    }
}

export async function getHeroImageConfig() {
    try {
        const [config, activeEvent] = await Promise.all([
            prisma.appConfig.findUnique({ where: { key: 'hero_image' } }),
            prisma.event.findFirst({ where: { isActive: true }, orderBy: { startDate: 'desc' } }),
        ]);

        const isCustom = Boolean(config?.value);
        const heroImageUrl = isCustom
            ? `/api/hero-image?v=${encodeURIComponent(config!.value)}`
            : '/pimpinan.jpeg';

        return {
            heroImageUrl,
            isCustom,
            activeEventName: activeEvent?.name || 'Belum Ada Event Aktif',
        };
    } catch (error) {
        console.error('Error getting hero image config:', error);
        return {
            heroImageUrl: '/pimpinan.jpeg',
            isCustom: false,
            activeEventName: 'Belum Ada Event Aktif',
        };
    }
}

export async function uploadHeroImage(formData: FormData) {
    await requireAuth(['SUPER_ADMIN']);

    try {
        const file = formData.get('heroImage') as File | null;
        if (!file || file.size === 0) {
            return { success: false, message: 'Silakan pilih file gambar terlebih dahulu.' };
        }

        const ext = ALLOWED_MIME_TYPES[file.type];
        if (!ext) {
            return { success: false, message: 'Format gambar harus JPG, PNG, atau WEBP.' };
        }

        if (file.size > MAX_FILE_SIZE) {
            return { success: false, message: 'Ukuran gambar maksimal 5 MB.' };
        }

        await fs.mkdir(HERO_UPLOAD_DIR, { recursive: true });

        const existing = await prisma.appConfig.findUnique({ where: { key: 'hero_image' } });

        const filename = `hero-${Date.now()}${ext}`;
        const filePath = path.join(HERO_UPLOAD_DIR, filename);
        const arrayBuffer = await file.arrayBuffer();
        await fs.writeFile(filePath, Buffer.from(arrayBuffer));

        await prisma.appConfig.upsert({
            where: { key: 'hero_image' },
            update: { value: filename },
            create: { key: 'hero_image', value: filename },
        });

        if (existing?.value && existing.value !== filename) {
            await deleteOldHeroFile(existing.value);
        }

        revalidatePath('/');
        revalidatePath('/admin/tampilan');

        return {
            success: true,
            heroImageUrl: `/api/hero-image?v=${encodeURIComponent(filename)}`,
            message: 'Gambar Hero Section berhasil diperbarui.',
        };
    } catch (error: any) {
        console.error('Error uploading hero image:', error);
        return { success: false, message: error.message || 'Gagal mengunggah gambar hero.' };
    }
}

export async function resetHeroImage() {
    await requireAuth(['SUPER_ADMIN']);

    try {
        const existing = await prisma.appConfig.findUnique({ where: { key: 'hero_image' } });
        if (existing?.value) {
            await deleteOldHeroFile(existing.value);
            await prisma.appConfig.delete({ where: { key: 'hero_image' } });
        }

        revalidatePath('/');
        revalidatePath('/admin/tampilan');

        return {
            success: true,
            heroImageUrl: '/pimpinan.jpeg',
            message: 'Gambar Hero Section dikembalikan ke default.',
        };
    } catch (error: any) {
        console.error('Error resetting hero image:', error);
        return { success: false, message: error.message || 'Gagal mereset gambar hero.' };
    }
}
