'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAuth } from './auth';

// schemas
const eventSchema = z.object({
    name: z.string().min(3),
    startDate: z.string().transform(str => new Date(str)),
    endDate: z.string().transform(str => new Date(str)),
    cancellationDeadline: z.string().optional().transform(str => str ? new Date(str) : null),
    departureDate: z.string().optional().transform(str => str ? new Date(str) : null),
    isActive: z.boolean().optional(),
});

const destinationSchema = z.object({
    name: z.string().min(2),
    quota: z.number().min(1),
    eventId: z.number()
});

export async function createEvent(prevState: any, formData: FormData) {
    await requireAuth();
    try {
        const rawData = {
            name: formData.get('name'),
            startDate: formData.get('startDate'),
            endDate: formData.get('endDate'),
            cancellationDeadline: formData.get('cancellationDeadline') || undefined,
            departureDate: formData.get('departureDate') || undefined,
            isActive: formData.get('isActive') === 'on' || formData.get('isActive') === 'true'
        };

        const copyFromEventIdRaw = formData.get('copyFromEventId');
        const copyFromEventId = copyFromEventIdRaw ? parseInt(copyFromEventIdRaw as string) : null;
        const copyOrigins = formData.get('copyOrigins') === 'on' || formData.get('copyOrigins') === 'true';
        const copyDestinations = formData.get('copyDestinations') === 'on' || formData.get('copyDestinations') === 'true';
        const copyBuses = formData.get('copyBuses') === 'on' || formData.get('copyBuses') === 'true';

        const validation = eventSchema.safeParse(rawData);
        if (!validation.success) {
            return { success: false, message: validation.error.issues[0].message };
        }

        const result = await prisma.$transaction(async (tx) => {
            if (validation.data.isActive) {
                // Deactivate other events if this one is active
                await tx.event.updateMany({
                    where: { isActive: true },
                    data: { isActive: false }
                });
            }

            const newEvent = await tx.event.create({
                data: validation.data
            });

            let copiedOriginCount = 0;
            let copiedDestCount = 0;
            let readyBusCount = 0;

            if (copyFromEventId) {
                if (copyOrigins) {
                    const sourceOrigins = await tx.destination.findMany({
                        where: {
                            eventId: copyFromEventId,
                            region: 'ORIGIN'
                        }
                    });

                    for (const origin of sourceOrigins) {
                        await tx.destination.create({
                            data: {
                                name: origin.name,
                                city: origin.city,
                                region: 'ORIGIN',
                                code: origin.code ? `${origin.code}-ev${newEvent.id}` : null,
                                quota: origin.quota,
                                isOpen: origin.isOpen,
                                eventId: newEvent.id
                            }
                        });
                        copiedOriginCount++;
                    }
                }

                if (copyDestinations) {
                    const sourceDestinations = await tx.destination.findMany({
                        where: {
                            eventId: copyFromEventId,
                            OR: [
                                { region: null },
                                { region: { not: 'ORIGIN' } }
                            ]
                        }
                    });

                    for (const dest of sourceDestinations) {
                        await tx.destination.create({
                            data: {
                                name: dest.name,
                                city: dest.city,
                                region: dest.region,
                                code: dest.code ? `${dest.code}-ev${newEvent.id}` : null,
                                quota: dest.quota,
                                isOpen: dest.isOpen,
                                eventId: newEvent.id
                            }
                        });
                        copiedDestCount++;
                    }
                }

                if (copyBuses) {
                    // Bus & TransportGroup bersifat master global (nopol unik), sehingga siap dipakai langsung tanpa duplikasi rute
                    readyBusCount = await tx.bus.count({
                        where: { status: 'Aktif' }
                    });
                }
            }

            return { newEvent, copiedOriginCount, copiedDestCount, readyBusCount };
        });

        revalidatePath('/admin');
        let successMsg = 'Event berhasil dibuat.';
        const parts: string[] = [];
        if (result.copiedOriginCount > 0) parts.push(`${result.copiedOriginCount} titik awal`);
        if (result.copiedDestCount > 0) parts.push(`${result.copiedDestCount} tujuan`);
        if (result.readyBusCount > 0) parts.push(`${result.readyBusCount} armada bus siap pakai`);
        if (parts.length > 0) {
            successMsg += ` Data master disiapkan: ${parts.join(', ')}.`;
        }
        return { success: true, message: successMsg, eventId: result.newEvent.id };
    } catch (e: any) {
        console.error('Error creating event:', e);
        return { success: false, message: 'Gagal membuat event: ' + (e?.message || e) };
    }
}

export async function toggleEventStatus(id: number, isActive: boolean) {
    await requireAuth();
    try {
        if (isActive) {
            await prisma.event.updateMany({
                where: { isActive: true },
                data: { isActive: false }
            });
        }

        await prisma.event.update({
            where: { id },
            data: { isActive }
        });

        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        return { success: false, message: "Gagal update status" };
    }
}

export async function addDestination(prevState: any, formData: FormData) {
    await requireAuth();
    try {
        const rawData = {
            name: formData.get('name'),
            quota: parseInt(formData.get('quota') as string),
            eventId: parseInt(formData.get('eventId') as string)
        };

        const validation = destinationSchema.safeParse(rawData);
        if (!validation.success) {
            return { success: false, message: validation.error.issues[0].message };
        }

        await prisma.destination.create({
            data: validation.data
        });

        revalidatePath('/admin');
        return { success: true, message: "Tujuan berhasil ditambahkan" };
    } catch (e) {
        return { success: false, message: "Gagal menambah tujuan" };
    }
}

export async function updateQuota(id: number, quota: number) {
    await requireAuth();
    try {
        await prisma.destination.update({
            where: { id },
            data: { quota }
        });
        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        return { success: false, message: "Gagal update kuota" };
    }
}

export async function getEventsAdmin() {
    try {
        const events = await prisma.event.findMany({
            include: {
                destinations: {
                    include: {
                        buses: true
                    },
                    orderBy: { name: 'asc' }
                },
                _count: {
                    select: {
                        destinations: true,
                        routes: true,
                        registrants: true
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });

        // Enrich events with destination usage
        const enrichedEvents = await Promise.all(events.map(async (event) => {
            // Group registrants by destination for this event
            // filtering out Rejected
            const usage = await prisma.registrant.groupBy({
                by: ['tujuan'],
                where: {
                    eventId: event.id,
                    status: {
                        not: 'Rejected'
                    }
                },
                _count: {
                    _all: true
                }
            });

            // Map usage to destinations
            const destinationsWithUsage = event.destinations.map((dest: any) => {
                const found = usage.find(u => u.tujuan === dest.name);
                const used = (found?._count as any)?._all || 0;
                // Calculate bus capacity (Real Capacity)
                const busCapacity = dest.buses?.reduce((sum: number, bus: any) => sum + bus.seats, 0) || 0;

                return {
                    ...dest,
                    used,
                    remaining: dest.quota - used,
                    busCapacity,
                    percentage: Math.min(100, Math.round((used / dest.quota) * 100))
                };
            });

            return {
                ...event,
                destinations: destinationsWithUsage
            };
        }));

        return enrichedEvents;
    } catch (e) {
        console.error("Error fetching events:", e);
        return [];
    }
}

// ========== INITIALIZE OFFICIAL DESTINATIONS ==========
const OFFICIAL_DESTINATIONS = [
    { name: "Morowali (Bungku)", quota: 145 },
    { name: "Luwuk", quota: 211 },
    { name: "Toli-Toli", quota: 160 },
    { name: "Ampana", quota: 130 },
    { name: "Poso", quota: 76 },
    { name: "Buol", quota: 117 },
    { name: "Morowali Utara", quota: 27 },
    { name: "Kota Raya (Parimo)", quota: 28 },
    { name: "Tentena", quota: 10 },
];

export async function initializeOfficialDestinations(eventId: number) {
    await requireAuth();
    try {
        const existing = await prisma.destination.findMany({ where: { eventId } });
        const existingNames = new Set(existing.map(d => d.name));

        const toCreate = OFFICIAL_DESTINATIONS.filter(d => !existingNames.has(d.name));

        if (toCreate.length > 0) {
            await prisma.destination.createMany({
                data: toCreate.map(d => ({
                    name: d.name,
                    quota: d.quota,
                    eventId: eventId
                }))
            });
        }

        revalidatePath('/admin');
        return { success: true, message: `${toCreate.length} tujuan resmi berhasil ditambahkan.` };
    } catch (e) {
        console.error(e);
        return { success: false, message: "Gagal inisialisasi tujuan." };
    }
}

// ========== UPDATE EVENT ==========
export async function updateEvent(id: number, formData: FormData) {
    await requireAuth();
    try {
        const rawData = {
            name: formData.get('name'),
            startDate: formData.get('startDate'),
            endDate: formData.get('endDate'),
            isActive: formData.get('isActive') === 'on'
        };

        const validation = eventSchema.safeParse(rawData);
        if (!validation.success) {
            return { success: false, message: validation.error.issues[0].message };
        }

        if (validation.data.isActive) {
            // Deactivate other events if this one becomes active
            await prisma.event.updateMany({
                where: { isActive: true, id: { not: id } },
                data: { isActive: false }
            });
        }

        await prisma.event.update({
            where: { id },
            data: validation.data
        });

        revalidatePath('/admin');
        return { success: true, message: "Event berhasil diperbarui" };
    } catch (e) {
        console.error(e);
        return { success: false, message: "Gagal memperbarui event" };
    }
}

// ========== DELETE EVENT ==========
export async function deleteEvent(id: number) {
    await requireAuth();
    try {
        const event = await prisma.event.findUnique({
            where: { id },
            select: { id: true, name: true, isActive: true }
        });

        if (!event) {
            return { success: false, message: "Event tidak ditemukan." };
        }

        await prisma.$transaction(async (tx) => {
            // 1. Delete waiting list entries for this event
            await tx.waitingList.deleteMany({
                where: { eventId: id }
            });

            // 2. Delete booking segments of registrants in this event
            await tx.bookingSegment.deleteMany({
                where: { registrant: { eventId: id } }
            });

            // 3. Delete registrants for this event
            await tx.registrant.deleteMany({
                where: { eventId: id }
            });

            // 4. Trip lines & trip line stops
            await tx.tripLineStop.deleteMany({
                where: { tripLine: { eventId: id } }
            });
            await tx.routeTripLine.deleteMany({
                where: { route: { eventId: id } }
            });
            await tx.tripLine.deleteMany({
                where: { eventId: id }
            });

            // 5. Unlink admin users assigned to routes or destinations in this event
            await tx.adminUser.updateMany({
                where: { route: { eventId: id } },
                data: { routeId: null }
            });
            await tx.adminUser.updateMany({
                where: { destination: { eventId: id } },
                data: { destinationId: null }
            });

            // 6. Delete routes for this event
            await tx.route.deleteMany({
                where: { eventId: id }
            });

            // 7. Unlink buses & delete armadas tied to destinations of this event
            await tx.bus.updateMany({
                where: { destination: { eventId: id } },
                data: { destinationId: null }
            });
            await tx.armada.deleteMany({
                where: { destination: { eventId: id } }
            });

            // 8. Delete destinations for this event
            await tx.destination.deleteMany({
                where: { eventId: id }
            });

            // 9. Finally delete the event itself
            await tx.event.delete({
                where: { id }
            });
        }, {
            timeout: 30000
        });

        revalidatePath('/admin');
        revalidatePath('/admin/events');
        return { success: true, message: `Event "${event.name}" beserta seluruh datanya berhasil dihapus.` };
    } catch (e: any) {
        console.error('Error deleting event:', e);
        return { success: false, message: "Gagal menghapus event: " + (e?.message || "Terjadi kesalahan pada database.") };
    }
}

// ========== UPDATE DESTINATION ==========
export async function updateDestination(id: number, formData: FormData) {
    await requireAuth();
    try {
        const name = formData.get('name') as string;
        const quota = parseInt(formData.get('quota') as string);

        if (!name || name.length < 2) {
            return { success: false, message: "Nama tujuan minimal 2 karakter" };
        }
        if (!quota || quota < 1) {
            return { success: false, message: "Kuota minimal 1" };
        }

        await prisma.destination.update({
            where: { id },
            data: { name, quota }
        });

        revalidatePath('/admin');
        return { success: true, message: "Tujuan berhasil diperbarui" };
    } catch (e) {
        console.error(e);
        return { success: false, message: "Gagal memperbarui tujuan" };
    }
}

// ========== DELETE DESTINATION ==========
export async function deleteDestination(id: number) {
    await requireAuth();
    try {
        await prisma.destination.delete({
            where: { id }
        });

        revalidatePath('/admin');
        return { success: true, message: "Tujuan berhasil dihapus" };
    } catch (e) {
        console.error(e);
        return { success: false, message: "Gagal menghapus tujuan" };
    }
}

