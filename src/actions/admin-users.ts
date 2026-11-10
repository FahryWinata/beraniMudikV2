'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireAuth } from './auth';
import { serializeForClient } from '@/lib/utils';
import { hashPassword } from '@/lib/security';
import { z } from 'zod';

const createAdminSchema = z.object({
    username: z.string().min(3, 'Username minimal 3 karakter').regex(/^[a-z0-9_]+$/, 'Username hanya boleh huruf kecil, angka, dan underscore (_)'),
    name: z.string().min(3, 'Nama lengkap minimal 3 karakter'),
    password: z.string().min(6, 'Password minimal 6 karakter'),
    role: z.enum(['SUPER_ADMIN', 'DUKCAPIL']),
    routeId: z.number().int().optional().nullable(),
    destinationId: z.number().int().optional().nullable(),
});

/**
 * Mendapatkan seluruh daftar akun petugas admin dari database.
 * Hanya bisa diakses oleh SUPER_ADMIN.
 */
export async function getAdminUsers() {
    await requireAuth(['SUPER_ADMIN']);

    try {
        const users = await (prisma as any).adminUser.findMany({
            include: {
                destination: {
                    select: { id: true, name: true, city: true, region: true }
                },
                route: {
                    include: {
                        origin: true,
                        destination: true,
                        bus: {
                            include: { Armada: true }
                        },
                        event: true
                    }
                }
            },
            orderBy: [
                { role: 'asc' },
                { createdAt: 'desc' }
            ]
        });

        return serializeForClient(users);
    } catch (error) {
        console.error('Error fetching admin users:', error);
        return [];
    }
}

/**
 * Membuat akun petugas admin baru.
 * Hanya bisa diakses oleh SUPER_ADMIN.
 */
export async function createAdminUser(formData: FormData) {
    await requireAuth(['SUPER_ADMIN']);

    try {
        const username = (formData.get('username') as string)?.toLowerCase().trim();
        const name = (formData.get('name') as string)?.trim();
        const password = (formData.get('password') as string)?.trim();
        const role = formData.get('role') as string;
        const routeIdRaw = formData.get('routeId') as string;
        const routeId = routeIdRaw && routeIdRaw !== '' && routeIdRaw !== 'none' ? parseInt(routeIdRaw) : null;
        const destIdRaw = formData.get('destinationId') as string;
        let destinationId = destIdRaw && destIdRaw !== '' && destIdRaw !== 'none' ? parseInt(destIdRaw) : null;

        const validation = createAdminSchema.safeParse({
            username,
            name,
            password,
            role,
            routeId,
            destinationId
        });

        if (!validation.success) {
            return { success: false, message: validation.error.issues[0].message };
        }

        // Cek username duplikat
        const existing = await (prisma as any).adminUser.findUnique({
            where: { username }
        });

        if (existing) {
            return { success: false, message: `Username "${username}" sudah digunakan. Gunakan username lain.` };
        }

        const newUser = await (prisma as any).adminUser.create({
            data: {
                username,
                name,
                password: hashPassword(password),
                role,
                routeId: null,
                destinationId: null,
                regionKeyword: null,
                isActive: true
            }
        });

        revalidatePath('/admin/pengguna');
        return { success: true, message: `Akun "${name}" (${username}) berhasil dibuat.`, data: serializeForClient(newUser) };
    } catch (error: any) {
        console.error('Create Admin User Error:', error);
        return { success: false, message: error.message || 'Gagal membuat akun admin.' };
    }
}

/**
 * Update akun admin (nama, role, destinasi, atau password).
 */
export async function updateAdminUser(id: number, formData: FormData) {
    await requireAuth(['SUPER_ADMIN']);

    try {
        const name = (formData.get('name') as string)?.trim();
        const password = (formData.get('password') as string)?.trim();
        const role = formData.get('role') as string;
        const routeIdRaw = formData.get('routeId') as string;
        const routeId = routeIdRaw && routeIdRaw !== '' && routeIdRaw !== 'none' ? parseInt(routeIdRaw) : null;
        const destIdRaw = formData.get('destinationId') as string;
        let destinationId = destIdRaw && destIdRaw !== '' && destIdRaw !== 'none' ? parseInt(destIdRaw) : null;

        if (!name || name.length < 3) {
            return { success: false, message: 'Nama lengkap minimal 3 karakter.' };
        }

        const updateData: any = {
            name,
            role,
            routeId: null,
            destinationId: null,
            regionKeyword: null
        };

        if (password && password.length >= 6) {
            updateData.password = hashPassword(password);
        }

        const updated = await (prisma as any).adminUser.update({
            where: { id },
            data: updateData
        });

        revalidatePath('/admin/pengguna');
        return { success: true, message: `Akun "${name}" berhasil diperbarui.`, data: serializeForClient(updated) };
    } catch (error: any) {
        console.error('Update Admin User Error:', error);
        return { success: false, message: error.message || 'Gagal memperbarui akun admin.' };
    }
}

/**
 * Mengubah status aktif/nonaktif akun petugas.
 */
export async function toggleAdminUserStatus(id: number, isActive: boolean) {
    const currentUser = await requireAuth(['SUPER_ADMIN']);

    try {
        const user = await (prisma as any).adminUser.findUnique({ where: { id } });
        if (!user) return { success: false, message: 'Akun tidak ditemukan.' };

        // Cegah menonaktifkan akun sendiri
        if (user.username === currentUser.username && !isActive) {
            return { success: false, message: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' };
        }

        await (prisma as any).adminUser.update({
            where: { id },
            data: { isActive }
        });

        revalidatePath('/admin/pengguna');
        return { success: true, message: `Akun "${user.name}" berhasil ${isActive ? 'diaktifkan' : 'dinonaktifkan'}.` };
    } catch (error: any) {
        return { success: false, message: error.message || 'Gagal mengubah status akun.' };
    }
}

/**
 * Menghapus akun admin.
 */
export async function deleteAdminUser(id: number) {
    const currentUser = await requireAuth(['SUPER_ADMIN']);

    try {
        const user = await (prisma as any).adminUser.findUnique({ where: { id } });
        if (!user) return { success: false, message: 'Akun tidak ditemukan.' };

        // Cegah menghapus akun sendiri
        if (user.username === currentUser.username) {
            return { success: false, message: 'Anda tidak dapat menghapus akun Anda sendiri.' };
        }

        await (prisma as any).adminUser.delete({ where: { id } });

        revalidatePath('/admin/pengguna');
        return { success: true, message: `Akun "${user.name}" (${user.username}) berhasil dihapus.` };
    } catch (error: any) {
        return { success: false, message: error.message || 'Gagal menghapus akun.' };
    }
}

