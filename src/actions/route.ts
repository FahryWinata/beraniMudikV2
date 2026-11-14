'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { RoutingService } from '@/lib/services/routingService';
import { serializeForClient } from '@/lib/utils';

// --- Validation Schemas ---
const locationSchema = z.object({
    name: z.string().min(2),
    city: z.string().optional(),
    region: z.string().optional(),
    code: z.string().min(2).optional(),
});

const transportGroupSchema = z.object({
    name: z.string().min(2),
    type: z.string().min(2),
});

const routeSchema = z.object({
    originId: z.number(),
    destinationId: z.number(),
    transportGroupId: z.number(), // Required
    capacityTotal: z.number().min(0), // Replaces quota
    price: z.number().min(0),
    duration: z.number().min(0).optional().nullable(),
    isActive: z.boolean().optional(),
    eventId: z.number(), // Required
});

// --- Location Actions ---
export async function getLocations(eventId?: number) {
    try {
        return await prisma.destination.findMany({
            where: eventId ? { eventId } : undefined,
            orderBy: { name: 'asc' }
        });
    } catch (error) {
        console.error("Error getting locations:", error);
        return [];
    }
}

export async function createLocation(data: { name: string; city?: string; region?: string; code?: string; eventId: number }) {
    try {
        const code = data.code?.trim() || undefined;
        await prisma.destination.create({
            data: {
                name: data.name,
                city: data.city,
                region: data.region,
                code: code,
                eventId: data.eventId,
                quota: 0
            }
        });
        revalidatePath('/admin');
        return { success: true };
    } catch (error) {
        return { success: false, message: "Gagal membuat lokasi" };
    }
}

export async function updateLocation(id: number, data: { name: string; city?: string; region?: string; code?: string }) {
    try {
        const code = data.code?.trim() || undefined;
        await prisma.destination.update({
            where: { id },
            data: {
                name: data.name,
                city: data.city,
                region: data.region,
                code: code,
            }
        });
        revalidatePath('/admin');
        return { success: true };
    } catch (error) {
        return { success: false, message: "Gagal update lokasi" };
    }
}

export async function deleteLocation(id: number) {
    try {
        await prisma.destination.delete({ where: { id } });
        revalidatePath('/admin');
        return { success: true };
    } catch (error) {
        return { success: false, message: "Gagal hapus. Lokasi digunakan." };
    }
}

// --- Transport Group Actions ---
export async function getTransportGroups(eventId?: number) {
    try {
        const groups = await prisma.transportGroup.findMany({
            include: {
                buses: {
                    orderBy: { nopol: 'asc' },
                    include: {
                        routes: {
                            where: eventId ? { eventId } : undefined,
                            include: {
                                origin: true,
                                destination: true,
                                transportGroup: true
                            }
                        }
                    }
                }
            },
            orderBy: { name: 'asc' }
        });
        return serializeForClient(groups);
    } catch (error) {
        return [];
    }
}

export async function createTransportGroup(data: { name: string; type: string }) {
    try {
        const validation = transportGroupSchema.safeParse(data);
        if (!validation.success) return { success: false, message: "Data tidak valid" };
        await prisma.transportGroup.create({ data: validation.data });
        revalidatePath('/admin');
        revalidatePath('/admin/armada');
        return { success: true };
    } catch (e: any) {
        console.error("Create Group Error:", e);
        return { success: false, message: "Gagal membuat grup: " + (e.message || String(e)) };
    }
}

export async function updateTransportGroup(id: number, data: { name: string; type: string }) {
    try {
        const validation = transportGroupSchema.safeParse(data);
        if (!validation.success) return { success: false, message: "Data tidak valid" };
        await prisma.transportGroup.update({
            where: { id },
            data: validation.data
        });
        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        return { success: false, message: "Gagal update grup" };
    }
}

export async function deleteTransportGroup(id: number) {
    try {
        // Hapus semua bus yang terkait dengan armada ini agar bisa dihapus
        await prisma.bus.deleteMany({ where: { transportGroupId: id } });

        // Hapus armada
        await prisma.transportGroup.delete({ where: { id } });
        revalidatePath('/admin');
        revalidatePath('/admin/armada');
        return { success: true };
    } catch (e: any) {
        console.error("Delete Group Error:", e);
        return { success: false, message: "Gagal hapus armada, pastikan armada ini tidak sedang digunakan pada rute aktif." };
    }
}

// --- Bus Actions ---
export async function createBus(data: { name: string; nopol: string; seats: number; transportGroupId: number; destinationId?: number }) {
    try {
        await prisma.bus.create({
            data: {
                name: data.name,
                nopol: data.nopol,
                seats: data.seats,
                transportGroupId: data.transportGroupId,
                // Do NOT default to 1 — leave null if no destination provided
                destinationId: data.destinationId || undefined,
                status: 'Aktif',
            }
        });
        revalidatePath('/admin');
        revalidatePath('/admin/armada');
        return { success: true };
    } catch (e: any) {
        console.error('[createBus] Error:', e?.code, e?.message);
        if (e?.code === 'P2002') return { success: false, message: `Identitas '${data.nopol}' sudah terdaftar. Gunakan nama/nomor lain.` };
        if (e?.code === 'P2003') return { success: false, message: 'Grup armada tidak ditemukan. Pastikan armada sudah dibuat.' };
        return { success: false, message: `Gagal menambah unit: ${e?.message || 'Error tidak diketahui'}` };
    }
}

export async function updateBus(id: number, data: { name: string; nopol: string; seats: number; transportGroupId: number; destinationId?: number }) {
    try {
        await prisma.bus.update({
            where: { id },
            data: {
                name: data.name,
                nopol: data.nopol,
                seats: data.seats,
                transportGroupId: data.transportGroupId,
                // Do NOT default to 1
                destinationId: data.destinationId || undefined,
            }
        });
        revalidatePath('/admin');
        revalidatePath('/admin/armada');
        return { success: true };
    } catch (e: any) {
        console.error('[updateBus] Error:', e?.code, e?.message);
        if (e?.code === 'P2002') return { success: false, message: `Identitas '${data.nopol}' sudah terdaftar. Gunakan nama/nomor lain.` };
        return { success: false, message: `Gagal update unit: ${e?.message || 'Error tidak diketahui'}` };
    }
}

export async function deleteBus(id: number) {
    try {
        // Lepaskan relasi bus dari rute agar bus bisa dihapus
        await prisma.route.updateMany({
            where: { busId: id },
            data: { busId: null }
        });

        await prisma.bus.delete({ where: { id } });
        revalidatePath('/admin');
        revalidatePath('/admin/armada');
        return { success: true };
    } catch (e: any) {
        console.error("Delete Bus Error:", e);
        return { success: false, message: "Gagal hapus bus. Pastikan bus ini tidak terkait data penting lainnya." };
    }
}


// --- Route Actions ---
export async function getRoutes(eventId?: number, onlyActive: boolean = false) {
    try {
        const whereClause = {
            ...(eventId ? { eventId } : {}),
            ...(onlyActive ? { isActive: true } : {})
        };
        const routes = await prisma.route.findMany({
            where: whereClause,
            include: {
                origin: true,
                destination: true,
                transportGroup: true,
                bus: {
                    include: { Armada: true }
                }
            },
            orderBy: [
                { origin: { name: 'asc' } },
                { destination: { name: 'asc' } },
                { id: 'asc' }
            ]
        });
        return serializeForClient(routes);
    } catch (e) {
        return [];
    }
}

export async function getRouteManagerInitialData(eventId?: number) {
    try {
        const events = await prisma.event.findMany({
            select: {
                id: true,
                name: true,
                isActive: true,
                startDate: true,
                endDate: true,
                departureDate: true,
                cancellationDeadline: true,
            },
            orderBy: { createdAt: 'desc' },
        });

        const activeEvent = events.find((e) => e.isActive);
        const targetEventId = eventId ?? activeEvent?.id ?? events[0]?.id ?? null;

        const [locations, routes, transportGroups, buses] = await Promise.all([
            targetEventId
                ? prisma.destination.findMany({
                    where: { eventId: targetEventId },
                    orderBy: { name: 'asc' },
                })
                : Promise.resolve([]),
            targetEventId ? getRoutes(targetEventId) : Promise.resolve([]),
            prisma.transportGroup.findMany({
                select: { id: true, name: true, type: true },
                orderBy: { name: 'asc' },
            }),
            prisma.bus.findMany({
                select: { id: true, name: true, nopol: true, seats: true, transportGroupId: true },
                orderBy: { name: 'asc' },
            }),
        ]);

        return serializeForClient({
            events,
            selectedEventId: targetEventId,
            locations,
            routes,
            transportGroups,
            buses,
        });
    } catch (e) {
        console.error('[getRouteManagerInitialData] Error:', e);
        return {
            events: [],
            selectedEventId: null,
            locations: [],
            routes: [],
            transportGroups: [],
            buses: [],
        };
    }
}

export async function upsertRoute(data: {
    id?: number;
    originId: number;
    destinationId: number;
    transportGroupId?: number | null;
    capacityTotal?: number;
    price?: number;
    duration?: number | null;
    departureDate?: Date | null;
    departurePoint?: string | null;
    isActive?: boolean;
    eventId: number;
    busId?: number | null;
    busIds?: number[];
}) {
    try {
        const defaults = {
            price: data.price || 0,
            duration: data.duration || 0,
            isActive: data.isActive !== undefined ? data.isActive : true,
            departureDate: data.departureDate,
            departurePoint: data.departurePoint || null
        };

        if (data.id) {
            // Update Logic
            const currentRoute = await prisma.route.findUnique({ where: { id: data.id } });
            if (!currentRoute) {
                return { success: false, message: "Rute tidak ditemukan." };
            }

            let selectedBusId: number | null = null;
            if (data.busIds && data.busIds.length > 0) {
                selectedBusId = (currentRoute?.busId && data.busIds.includes(currentRoute.busId))
                    ? currentRoute.busId
                    : data.busIds[0];
            } else if (data.busId) {
                selectedBusId = data.busId;
            }

            let finalCapacity = data.capacityTotal || 0;
            let finalTransportGroupId = data.transportGroupId;

            if (selectedBusId) {
                const bus = await prisma.bus.findUnique({ where: { id: selectedBusId } });
                if (bus) {
                    finalCapacity = bus.seats;
                    finalTransportGroupId = bus.transportGroupId;
                }
            }

            // GUARD: Cek jika bus diubah / dilepas saat rute sudah memiliki pendaftar
            // Cari semua rute yang berada dalam grup perjalanan logis yang sama
            const siblingRoutes = await prisma.route.findMany({
                where: {
                    eventId: currentRoute.eventId,
                    originId: currentRoute.originId,
                    destinationId: currentRoute.destinationId,
                    departureDate: currentRoute.departureDate,
                    departurePoint: currentRoute.departurePoint
                }
            });

            const targetBusIds: number[] = (data.busIds && data.busIds.length > 0)
                ? data.busIds
                : (selectedBusId ? [selectedBusId] : []);

            const targetBuses = targetBusIds.length > 0
                ? await prisma.bus.findMany({ where: { id: { in: targetBusIds } } })
                : [];

            const primaryBusId = targetBusIds[0] || null;
            const primaryBus = targetBuses.find(b => b.id === primaryBusId);
            const primaryCapacity = primaryBus ? primaryBus.seats : (data.capacityTotal || currentRoute.capacityTotal || 0);
            const primaryTransportGroupId = primaryBus?.transportGroupId || data.transportGroupId || currentRoute.transportGroupId || 1;

            // 1. Validasi kapasitas pemudik pada rute utama
            const currentPassengers = currentRoute.capacityUsed || 0;
            if (currentPassengers > 0 && !primaryBusId) {
                return {
                    success: false,
                    message: `Gagal: Rute ini telah memiliki ${currentPassengers} pemudik terdaftar. Anda tidak dapat mengosongkan bus tanpa bus pengganti!`
                };
            }

            // Migrasi penumpang jika bus pada rute utama berganti
            if (currentRoute.busId && primaryBusId && primaryBusId !== currentRoute.busId) {
                const segments = await prisma.bookingSegment.findMany({
                    where: { routeId: data.id },
                    select: { registrantId: true }
                });
                const registrantIds = segments.map(s => s.registrantId);
                if (registrantIds.length > 0) {
                    await prisma.registrant.updateMany({
                        where: { id: { in: registrantIds } },
                        data: {
                            busId: primaryBusId,
                            armadaId: primaryBus?.armadaId || null
                        }
                    });
                }
            }

            // Update rute utama
            await prisma.route.update({
                where: { id: data.id },
                data: {
                    originId: data.originId,
                    destinationId: data.destinationId,
                    transportGroupId: primaryTransportGroupId,
                    capacityTotal: primaryCapacity,
                    quota: primaryCapacity,
                    price: defaults.price,
                    duration: defaults.duration,
                    departureDate: defaults.departureDate,
                    departurePoint: defaults.departurePoint,
                    isActive: defaults.isActive,
                    eventId: data.eventId,
                    busId: primaryBusId
                }
            });

            // 2. Sinkronkan bus tambahan dengan rute sibling yang sudah ada
            const otherSiblingRoutes = siblingRoutes.filter(r => r.id !== data.id);
            const remainingBusIds = targetBusIds.slice(1);
            const matchedSiblingIds = new Set<number>();

            for (const busId of remainingBusIds) {
                const bus = targetBuses.find(b => b.id === busId);
                const busCapacity = bus ? bus.seats : 0;
                const busTransportGroupId = bus?.transportGroupId || data.transportGroupId || 1;

                // Cek apakah sudah ada sibling route dengan busId ini
                const existingForBus = otherSiblingRoutes.find(r => r.busId === busId && !matchedSiblingIds.has(r.id));
                if (existingForBus) {
                    matchedSiblingIds.add(existingForBus.id);
                    await prisma.route.update({
                        where: { id: existingForBus.id },
                        data: {
                            originId: data.originId,
                            destinationId: data.destinationId,
                            transportGroupId: busTransportGroupId,
                            capacityTotal: busCapacity,
                            quota: busCapacity,
                            price: defaults.price,
                            duration: defaults.duration,
                            departureDate: defaults.departureDate,
                            departurePoint: defaults.departurePoint,
                            isActive: defaults.isActive,
                            eventId: data.eventId
                        }
                    });
                } else {
                    // Cari sibling route yang tidak terpakai (misal bus lamanya di-uncheck)
                    const unusedSibling = otherSiblingRoutes.find(r => !matchedSiblingIds.has(r.id) && !targetBusIds.includes(r.busId || 0));
                    if (unusedSibling) {
                        matchedSiblingIds.add(unusedSibling.id);
                        // Jika ada penumpang di bus lama, alihkan ke bus baru
                        if (unusedSibling.capacityUsed > 0) {
                            const segs = await prisma.bookingSegment.findMany({
                                where: { routeId: unusedSibling.id },
                                select: { registrantId: true }
                            });
                            const regIds = segs.map(s => s.registrantId);
                            if (regIds.length > 0) {
                                await prisma.registrant.updateMany({
                                    where: { id: { in: regIds } },
                                    data: { busId: busId, armadaId: bus?.armadaId || null }
                                });
                            }
                        }
                        await prisma.route.update({
                            where: { id: unusedSibling.id },
                            data: {
                                originId: data.originId,
                                destinationId: data.destinationId,
                                transportGroupId: busTransportGroupId,
                                capacityTotal: busCapacity,
                                quota: busCapacity,
                                price: defaults.price,
                                duration: defaults.duration,
                                departureDate: defaults.departureDate,
                                departurePoint: defaults.departurePoint,
                                isActive: defaults.isActive,
                                eventId: data.eventId,
                                busId: busId
                            }
                        });
                    } else {
                        // Buat rute baru untuk bus ekstra ini
                        await prisma.route.create({
                            data: {
                                originId: data.originId,
                                destinationId: data.destinationId,
                                transportGroupId: busTransportGroupId,
                                capacityTotal: busCapacity,
                                quota: busCapacity,
                                price: defaults.price,
                                duration: defaults.duration,
                                departureDate: defaults.departureDate,
                                departurePoint: defaults.departurePoint,
                                isActive: defaults.isActive,
                                eventId: data.eventId,
                                busId: busId
                            }
                        });
                    }
                }
            }

            // 3. Hapus sibling route yang tidak lagi dipilih busnya dan tidak ada penumpang
            for (const sib of otherSiblingRoutes) {
                if (!matchedSiblingIds.has(sib.id) && (!sib.busId || !targetBusIds.includes(sib.busId))) {
                    if (sib.capacityUsed === 0) {
                        await prisma.route.delete({ where: { id: sib.id } });
                    } else if (primaryBusId) {
                        // Jika ada penumpang, alihkan ke primary bus sebelum menghapus rute sibling
                        const segs = await prisma.bookingSegment.findMany({
                            where: { routeId: sib.id },
                            select: { registrantId: true }
                        });
                        const regIds = segs.map(s => s.registrantId);
                        if (regIds.length > 0) {
                            await prisma.bookingSegment.updateMany({
                                where: { routeId: sib.id },
                                data: { routeId: data.id }
                            });
                            await prisma.registrant.updateMany({
                                where: { id: { in: regIds } },
                                data: { busId: primaryBusId, armadaId: primaryBus?.armadaId || null }
                            });
                        }
                        await prisma.route.delete({ where: { id: sib.id } });
                    }
                }
            }
        } else {
            // Create Logic
            if (data.busIds && data.busIds.length > 0) {
                // Batch Creation: Fetch all selected buses
                const buses = await prisma.bus.findMany({
                    where: { id: { in: data.busIds } }
                });

                for (const busId of data.busIds) {
                    const bus = buses.find(b => b.id === busId);
                    const busCapacity = bus ? bus.seats : (data.capacityTotal || 0);
                    const busTransportGroupId = bus?.transportGroupId || data.transportGroupId || 1;

                    await prisma.route.create({
                        data: {
                            originId: data.originId,
                            destinationId: data.destinationId,
                            transportGroupId: busTransportGroupId,
                            capacityTotal: busCapacity,
                            quota: busCapacity,
                            price: defaults.price,
                            duration: defaults.duration,
                            departureDate: defaults.departureDate,
                            departurePoint: defaults.departurePoint,
                            isActive: defaults.isActive,
                            eventId: data.eventId,
                            busId: busId
                        }
                    });
                }
            } else {
                // Single Create (Generic or Single Bus)
                let finalCapacity = data.capacityTotal || 0;
                let finalTransportGroupId = data.transportGroupId;
                if (data.busId) {
                    const bus = await prisma.bus.findUnique({ where: { id: data.busId } });
                    if (bus) {
                        finalCapacity = bus.seats;
                        finalTransportGroupId = bus.transportGroupId;
                    }
                }

                await prisma.route.create({
                    data: {
                        originId: data.originId,
                        destinationId: data.destinationId,
                        transportGroupId: finalTransportGroupId || 1,
                        capacityTotal: finalCapacity,
                        quota: finalCapacity,
                        price: defaults.price,
                        duration: defaults.duration,
                        departureDate: defaults.departureDate,
                        departurePoint: defaults.departurePoint,
                        isActive: defaults.isActive,
                        eventId: data.eventId,
                        busId: data.busId
                    }
                });
            }
        }
        // Auto-link routes to matching TripLines
        const { autoLinkRoutes } = await import('@/actions/tripline');
        await autoLinkRoutes(data.eventId);

        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        console.error(e);
        return { success: false, message: "Gagal simpan rute. Pastikan tidak duplikat." };
    }
}

export async function deleteRoute(id: number) {
    try {
        const route = await prisma.route.findUnique({ where: { id } });
        if (route && route.capacityUsed > 0) {
            return {
                success: false,
                message: `Rute ini tidak dapat dihapus karena sudah memiliki ${route.capacityUsed} pemudik terdaftar!`
            };
        }
        await prisma.route.delete({ where: { id } });
        revalidatePath('/admin');
        return { success: true };
    } catch (e: any) {
        return { success: false, message: e?.message || "Gagal hapus rute." };
    }
}

export async function toggleRouteStatus(id: number, isActive: boolean) {
    try {
        await prisma.route.update({
            where: { id },
            data: { isActive }
        });
        revalidatePath('/admin');
        return { success: true };
    } catch (error) {
        return { success: false, message: "Gagal update status rute" };
    }
}

export async function findRoutesAction(originId: number, destinationId: number, eventId: number) {
    try {
        const { primaryPaths, alternatives } = await RoutingService.findRoutesWithAlternatives(originId, destinationId, eventId);

        // Convert alternatives (single routes) to a path-like structure for the UI
        const alternativePaths = alternatives.map(route => ({
            segments: [route],
            totalPrice: Number(route.price),
            totalDuration: route.duration || 0,
            isFull: (route.capacityUsed + (route.quotaReserved || 0)) >= route.capacityTotal,
            isAlternative: true,
            lineName: (route as any).lineName
        }));

        return {
            success: true,
            routes: serializeForClient([...primaryPaths, ...alternativePaths])
        };
    } catch (error) {
        console.error("Error finding routes:", error);
        return { success: false, message: "Gagal mencari rute", routes: [] };
    }
}

export async function getRouteRegistrants(
    routeId: number, 
    statusFilter: 'approved' | 'all' = 'all',
    busId?: number
) {
    try {
        const route = await prisma.route.findUnique({
            where: { id: routeId },
            include: { destination: true, bus: true }
        });

        if (!route) return [];

        // 1. Ambil pendaftar yang sudah memiliki booking segment
        const segments = await prisma.bookingSegment.findMany({
            where: { routeId },
            include: {
                registrant: {
                    include: {
                        bus: true,
                        armada: true,
                    }
                }
            },
            orderBy: {
                registrant: {
                    nama: 'asc'
                }
            }
        });

        const registrantMap = new Map<string, any>();
        for (const s of segments) {
            if (s.registrant) {
                // Jika busId dispesifikasikan (misal klik dari kartu Bus tertentu),
                // pastikan hanya penumpang di bus tersebut yang tampil
                if (busId && s.registrant.busId && s.registrant.busId !== busId) {
                    continue;
                }

                const regStatus = (s.registrant.status || '').toLowerCase();
                const isExcluded = ['rejected', 'cancelled', 'batal', 'ditolak'].includes(regStatus);

                if (statusFilter === 'approved') {
                    const isApproved = ['approved', 'disetujui - menunggu armada', 'terverifikasi', 'verified'].includes(regStatus);
                    if (isApproved) {
                        registrantMap.set(s.registrant.id, s.registrant);
                    }
                } else if (!isExcluded) {
                    registrantMap.set(s.registrant.id, s.registrant);
                }
            }
        }

        // 2. SELF-HEALING FALLBACK: Cari pendaftar yang sudah dialokasikan ke busId rute ini tapi belum punya segment
        const targetBusId = busId || route.busId;
        if (targetBusId) {
            const orphanBusRegistrants = await prisma.registrant.findMany({
                where: {
                    busId: targetBusId,
                    status: statusFilter === 'approved' 
                        ? { in: ['Approved', 'Disetujui - Menunggu Armada', 'TERVERIFIKASI', 'Verified'] }
                        : { notIn: ['Rejected', 'Cancelled', 'Batal', 'Ditolak'] },
                    id: { notIn: Array.from(registrantMap.keys()).length > 0 ? Array.from(registrantMap.keys()) : ['__none__'] }
                },
                include: { bus: true, armada: true }
            });

            for (const orphan of orphanBusRegistrants) {
                // Auto create missing bookingSegment agar tidak hilang lagi
                try {
                    await prisma.bookingSegment.create({
                        data: {
                            registrantId: orphan.id,
                            routeId: route.id,
                            sequence: 1
                        }
                    });
                } catch (e) {
                    // Ignore duplicate key if already created concurrently
                }
                registrantMap.set(orphan.id, orphan);
            }
        }

        const registrants = Array.from(registrantMap.values()).sort((a, b) => a.nama.localeCompare(b.nama));
        return serializeForClient(registrants);
    } catch (error) {
        console.error("Error getting route registrants:", error);
        return [];
    }
}

export async function syncRouteQuota() {
    try {
        await prisma.$transaction(async (tx) => {
            // 1. REPAIR LOGIC: Find 'Orphan' Registrants
            // These are passengers who are Approved and have a busId, but their journey segments are missing.
            // This causes them to disappear from route passenger lists and have '---' on their tickets.
            const orphans = await tx.registrant.findMany({
                where: {
                    status: { in: ['Approved', 'Disetujui - Menunggu Armada'] },
                    busId: { not: null },
                    segments: { none: {} }
                }
            });

            console.log(`[SYNC] Found ${orphans.length} orphan/stuck registrants to repair.`);

            for (const orphan of orphans) {
                // Determine target route based on busId and fuzzy destination match
                const cleanTujuan = orphan.tujuan.replace(/^(KAB\. |KABUPATEN |KOTA )/i, '').trim();

                const targetRoute = await tx.route.findFirst({
                    where: {
                        busId: orphan.busId as number,
                        destination: {
                            name: { contains: cleanTujuan, mode: 'insensitive' }
                        }
                    }
                });

                if (targetRoute) {
                    // 1. Create missing segment
                    await tx.bookingSegment.create({
                        data: {
                            registrantId: orphan.id,
                            routeId: targetRoute.id,
                            sequence: 1
                        }
                    });

                    // 2. Promote status to 'Approved' so they appear in manifest
                    await tx.registrant.update({
                        where: { id: orphan.id },
                        data: { status: 'Approved' }
                    });

                    console.log(`[SYNC] Repaired & Approved ${orphan.nama} (BM: ${orphan.bookingCode}) -> Route ID: ${targetRoute.id}`);
                }
            }

            // 2. SYNC LOGIC: Recalculate capacity based on (now repaired) segments
            const routes = await tx.route.findMany();
            for (const route of routes) {
                const count = await tx.bookingSegment.count({
                    where: {
                        routeId: route.id,
                        registrant: {
                            status: {
                                notIn: ['Rejected', 'Cancelled']
                            }
                        }
                    }
                });

                await tx.route.update({
                    where: { id: route.id },
                    data: {
                        capacityUsed: count,
                        isActive: count < (route.capacityTotal || 0)
                    }
                });
            }
        }, {
            timeout: 60000 // Extended timeout for repair operations
        });
        revalidatePath('/admin');
        revalidatePath('/admin/keberangkatan');
        revalidatePath('/admin/data-pemudik');
        revalidatePath('/admin/rute');
        return { success: true, message: 'Kapasitas rute berhasil disinkronkan dan data yang rusak telah diperbaiki.' };
    } catch (error) {
        console.error("Sync Quota Error:", error);
        return { success: false, message: 'Gagal melakukan sinkronisasi data.' };
    }
}
