'use server';

import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';

const checkStatusSchema = z.object({
    bookingCode: z.string().min(3, "Kode Booking tidak valid"),
});

export async function checkStatus(prevState: any, formData: FormData) {
    const rawData = {
        bookingCode: formData.get('kode_booking') as string,
    };

    const validation = checkStatusSchema.safeParse(rawData);

    if (!validation.success) {
        return {
            success: false,
            message: validation.error.issues[0].message,
        };
    }

    const { bookingCode } = validation.data;

    try {
        // Find the registration (assuming the first one is the main registrant or just using finding any to key off)
        // Using findFirst to get one representative and then get all under that code
        const registrant = await prisma.registrant.findFirst({
            where: {
                bookingCode: bookingCode,
            },
            include: {
                event: true,
                bus: {
                    include: {
                        transportGroup: true,
                        Armada: true
                    }
                },
                armada: true,
                segments: {
                    include: {
                        route: {
                            include: {
                                origin: true,
                                destination: true
                            },
                            // departurePoint and departureDate are scalar fields, included by default
                        }
                    }
                }
            },
            orderBy: {
                createdAt: 'asc' // Assume the first created is the main one
            }
        });

        if (!registrant) {
            return {
                success: false,
                message: "Kode Booking tidak ditemukan. Mohon periksa kembali.",
            };
        }

        // Find Group Members (All valid members with this booking code)
        const groupMembers = await prisma.registrant.findMany({
            where: {
                bookingCode: bookingCode,
                id: { not: registrant.id } // All except the one we found above (if we want to list separately)
            },
            include: {
                bus: {
                    include: {
                        transportGroup: true,
                        Armada: true
                    }
                },
                armada: true
            },
            orderBy: {
                createdAt: 'asc'
            }
        });

        // Serialize to handle Decimal and other non-serializable objects
        const serializedRegistrant = JSON.parse(JSON.stringify(registrant));
        const serializedGroupMembers = JSON.parse(JSON.stringify(groupMembers));

        return {
            success: true,
            data: {
                ...serializedRegistrant,
                groupMembers: serializedGroupMembers
            },
        };

    } catch (error: any) {
        console.error("Check Status Error:", error);
        return {
            success: false,
            message: `Terjadi kesalahan sistem: ${error.message || error}`,
        };
    }
}

export async function cancelRegistration(registrantId: string, nik: string) {
    if (!registrantId || !nik) return { success: false, message: "Invalid Request" };

    try {
        const registrant = await prisma.registrant.findUnique({
            where: { id: registrantId },
            include: { event: true }
        });

        if (!registrant || registrant.nik !== nik) {
            return { success: false, message: "Data tidak ditemukan atau NIK tidak cocok." };
        }

        if (registrant.status === 'Cancelled') {
            return { success: false, message: "Tiket sudah dibatalkan sebelumnya." };
        }

        // Check Cancellation Deadline
        if (registrant.event && registrant.event.cancellationDeadline) {
            if (new Date() > new Date(registrant.event.cancellationDeadline)) {
                return {
                    success: false,
                    message: "Maaf, batas waktu pembatalan (Deadline) sudah terlewati. Anda tidak dapat membatalkan tiket."
                };
            }
        }

        await prisma.registrant.update({
            where: { id: registrantId },
            data: { status: 'Cancelled' }
        });

        revalidatePath('/cek-status'); // Revalidate but since it useActionState might not update UI immediately unless re-fetched

        return { success: true, message: "Tiket berhasil dibatalkan." };

    } catch (error) {
        console.error("Cancel Error:", error);
        return { success: false, message: "Gagal membatalkan tiket." };
    }
}
