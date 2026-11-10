'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireAuth } from './auth';
import { z } from 'zod';

const allocateSchema = z.object({
    routeId: z.number().int().positive(),
    amount: z.number().int().min(1, 'Jumlah alokasi minimal 1'),
});

/**
 * ALOKASI KUOTA KHUSUS: Admin daerah mengambil sejumlah kuota dari pool publik.
 * Kuota publik langsung terpotong secara real-time (atomic transaction).
 */
export async function allocateQuotaForAdmin(routeId: number, amount: number) {
    await requireAuth(['SUPER_ADMIN']);

    const validation = allocateSchema.safeParse({ routeId, amount });
    if (!validation.success) {
        return { success: false, message: validation.error.issues[0].message };
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            const route = await tx.route.findUnique({
                where: { id: routeId },
                include: { destination: true }
            });
            if (!route) throw new Error('Rute tidak ditemukan.');

            const availablePublic = route.capacityTotal - route.capacityUsed - route.quotaReserved;
            if (amount > availablePublic) {
                throw new Error(`Kuota publik yang tersedia hanya ${availablePublic} kursi.`);
            }

            const updated = await tx.route.update({
                where: { id: routeId },
                data: { quotaReserved: { increment: amount } },
            });

            return updated;
        });

        revalidatePath('/admin/rute');
        revalidatePath('/admin/kuota');
        return {
            success: true,
            message: `Berhasil mengalokasikan ${amount} kuota khusus. Kuota publik tersisa ${result.capacityTotal - result.capacityUsed - result.quotaReserved} kursi.`,
        };
    } catch (e: any) {
        return { success: false, message: e.message || 'Gagal melakukan alokasi kuota.' };
    }
}

/**
 * KEMBALIKAN KUOTA: Admin mengembalikan sebagian alokasi yang belum dipakai ke kuota publik.
 */
export async function releaseAllocatedQuota(routeId: number, amount: number) {
    await requireAuth(['SUPER_ADMIN']);

    try {
        const result = await prisma.$transaction(async (tx) => {
            const route = await tx.route.findUnique({
                where: { id: routeId },
                include: { destination: true }
            });
            if (!route) throw new Error('Rute tidak ditemukan.');

            const unusedReserved = route.quotaReserved - route.quotaUsedManual;
            if (amount > unusedReserved) {
                throw new Error(`Alokasi yang belum terpakai hanya ${unusedReserved} kursi.`);
            }

            return await tx.route.update({
                where: { id: routeId },
                data: { quotaReserved: { decrement: amount } },
            });
        });

        revalidatePath('/admin/rute');
        return { success: true, message: `Berhasil mengembalikan ${amount} kuota ke pool publik.` };
    } catch (e: any) {
        return { success: false, message: e.message || 'Gagal mengembalikan kuota.' };
    }
}

/**
 * INPUT MANUAL PENDAFTAR OFFLINE: Admin daerah mendaftarkan warga yang datang langsung (offline).
 * Memotong dari kuota reserved admin daerah, bukan dari kuota publik.
 */
export async function createManualRegistrant(formData: FormData) {
    const user = await requireAuth(['SUPER_ADMIN']);

    try {
        const nik = formData.get('nik') as string;
        const nama = formData.get('nama') as string;
        const phone = formData.get('phone') as string;
        const tujuan = formData.get('tujuan') as string;
        const eventId = parseInt(formData.get('eventId') as string);
        const routeId = parseInt(formData.get('routeId') as string);
        const asal = formData.get('asal') as string || '';
        const hubungan = formData.get('hubungan') as string || 'Kepala Keluarga';
        const parentId = formData.get('parentId') as string || undefined;
        const tanggalLahir = formData.get('tanggal_lahir') as string;
        const jenisKelamin = formData.get('jenisKelamin') as string;
        const alamat = formData.get('alamat_saat_ini') as string || '';
        
        // Support multiple family members in single walk-in submission
        const familyMembersRaw = formData.get('familyMembers') as string;
        let familyMembers: Array<{
            nama: string;
            nik: string;
            hubungan?: string;
            jenisKelamin?: string;
            tanggal_lahir?: string;
        }> = [];

        if (familyMembersRaw) {
            try {
                const parsed = JSON.parse(familyMembersRaw);
                if (Array.isArray(parsed)) {
                    familyMembers = parsed.filter(m => m.nama && m.nik);
                }
            } catch (e) {
                console.error('Failed to parse familyMembers:', e);
            }
        }

        const totalPassengers = 1 + familyMembers.length;

        if (!nik || !nama || !phone || !tujuan || !eventId || !routeId) {
            return { success: false, message: 'Data wajib tidak lengkap.' };
        }

        // Check for duplicate NIK in same event for main registrant & family members
        const allNiks = [nik, ...familyMembers.map(m => m.nik)];
        const existing = await prisma.registrant.findFirst({
            where: {
                nik: { in: allNiks },
                eventId
            }
        });
        if (existing) {
            return { success: false, message: `NIK ${existing.nik} (${existing.nama}) sudah terdaftar di event ini.` };
        }

        const result = await prisma.$transaction(async (tx) => {
            const route = await tx.route.findUnique({
                where: { id: routeId },
                include: { destination: true, bus: true }
            });
            if (!route) throw new Error('Rute tidak ditemukan.');

            // Check if there's enough reserved quota for all passengers
            const remainingReserved = route.quotaReserved - route.quotaUsedManual;
            if (!parentId && remainingReserved < totalPassengers) {
                // If reserved quota is not enough, check if public capacity is available
                const remainingCapacity = route.capacityTotal - route.capacityUsed;
                if (remainingCapacity < totalPassengers) {
                    throw new Error(`Kapasitas bus tidak mencukupi. Sisa kursi ${remainingCapacity}, dibutuhkan ${totalPassengers}.`);
                }
            }

            // Generate booking code
            const bookingCode = `BM-OFF-${Date.now().toString(36).toUpperCase()}`;

            const newRegistrant = await tx.registrant.create({
                data: {
                    nik,
                    nama,
                    phone,
                    tujuan,
                    eventId,
                    asal,
                    hubungan,
                    parentId: parentId || undefined,
                    tanggal_lahir: tanggalLahir ? new Date(tanggalLahir) : undefined,
                    jenisKelamin,
                    alamat_saat_ini: alamat,
                    status: 'Approved',
                    bookingCode,
                    registrationSource: 'OFFLINE_ADMIN',
                    inputByAdmin: user.username,
                    busId: route.busId || undefined,
                    armadaId: route.bus?.armadaId || route.transportGroupId || undefined,
                },
            });

            // Create booking segment for main registrant
            await tx.bookingSegment.create({
                data: {
                    registrantId: newRegistrant.id,
                    routeId: routeId,
                    sequence: 1,
                },
            });

            // Create family members if any
            for (const member of familyMembers) {
                const childReg = await tx.registrant.create({
                    data: {
                        nik: member.nik,
                        nama: member.nama,
                        phone,
                        tujuan,
                        eventId,
                        asal,
                        hubungan: member.hubungan || 'Anggota Keluarga',
                        parentId: newRegistrant.id,
                        tanggal_lahir: member.tanggal_lahir ? new Date(member.tanggal_lahir) : undefined,
                        jenisKelamin: member.jenisKelamin || 'Laki-laki',
                        alamat_saat_ini: alamat,
                        status: 'Approved',
                        bookingCode,
                        registrationSource: 'OFFLINE_ADMIN',
                        inputByAdmin: user.username,
                        busId: route.busId || undefined,
                        armadaId: route.bus?.armadaId || route.transportGroupId || undefined,
                    }
                });

                await tx.bookingSegment.create({
                    data: {
                        registrantId: childReg.id,
                        routeId: routeId,
                        sequence: 1,
                    }
                });
            }

            // Increment quotaUsedManual & capacityUsed for total passengers registered
            await tx.route.update({
                where: { id: routeId },
                data: {
                    quotaUsedManual: { increment: totalPassengers },
                    capacityUsed: { increment: totalPassengers },
                },
            });

            return { ...newRegistrant, totalPassengers };
        });

        revalidatePath('/admin/data-pemudik');
        revalidatePath('/admin/rute');
        return { success: true, message: `Pendaftaran offline ${nama} berhasil dibuat.`, data: result };
    } catch (e: any) {
        console.error('Create Manual Registrant Error:', e);
        return { success: false, message: e.message || 'Gagal membuat pendaftaran manual.' };
    }
}

/**
 * GET ALLOCATION STATUS: Mendapatkan status alokasi kuota per rute untuk admin daerah.
 */
export async function getAllocationStatus(eventId?: number) {
    await requireAuth(['SUPER_ADMIN']);

    try {
        const whereClause: any = eventId ? { eventId } : {};

        const routes = await prisma.route.findMany({
            where: whereClause,
            include: {
                origin: true,
                destination: true,
                transportGroup: true,
                bus: true,
            },
            orderBy: { destination: { name: 'asc' } },
        });

        return routes.map(r => ({
            id: r.id,
            origin: r.origin?.name,
            destination: r.destination?.name,
            transportGroup: r.transportGroup?.name,
            bus: r.bus?.nopol,
            capacityTotal: r.capacityTotal,
            capacityUsed: r.capacityUsed,
            quotaReserved: r.quotaReserved,
            quotaUsedManual: r.quotaUsedManual,
            quotaPublicAvailable: r.capacityTotal - r.capacityUsed - r.quotaReserved,
            quotaReservedRemaining: r.quotaReserved - r.quotaUsedManual,
            isActive: r.isActive,
        }));
    } catch (e) {
        console.error('Get Allocation Status Error:', e);
        return [];
    }
}
