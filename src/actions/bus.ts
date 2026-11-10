'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { serializeForClient } from '@/lib/utils';

export async function getBuses(destinationId?: number, transportGroupId?: number) {
    try {
        const where: any = {};
        if (destinationId) where.destinationId = destinationId;
        if (transportGroupId) where.transportGroupId = transportGroupId;

        const buses = await prisma.bus.findMany({
            where,
            include: {
                destination: true,
                transportGroup: true,
                Armada: true,
                routes: {
                    where: { isActive: true },
                    include: { destination: true }
                },
                _count: {
                    // Count ALL registrants assigned to this bus to prevent overbooking 
                    // including those pending verification.
                    select: { registrants: true }
                }
            },
            orderBy: { name: 'asc' }
        });
        return serializeForClient(buses);
    } catch (error) {
        console.error("Error getting buses:", error);
        return [];
    }
}

export async function createBus(data: { name: string; nopol: string; seats: number; destinationId: number }) {
    try {
        const bus = await prisma.bus.create({
            data: {
                name: data.name,
                nopol: data.nopol,
                seats: data.seats,
                destinationId: Number(data.destinationId)
            }
        });
        revalidatePath('/admin');
        return { success: true, bus };
    } catch (error) {
        console.error("Error creating bus:", error);
        return { success: false, error: 'Gagal membuat bus. Pastikan Nopol unik.' };
    }
}

export async function updateBus(id: number, data: { name: string; nopol: string; seats: number; destinationId: number }) {
    try {
        const bus = await prisma.bus.update({
            where: { id },
            data: {
                name: data.name,
                nopol: data.nopol,
                seats: data.seats,
                destinationId: Number(data.destinationId)
            }
        });
        revalidatePath('/admin');
        return { success: true, bus };
    } catch (error) {
        console.error("Error updating bus:", error);
        return { success: false, error: 'Gagal update bus.' };
    }
}

export async function deleteBus(id: number) {
    try {
        await prisma.bus.delete({
            where: { id }
        });
        revalidatePath('/admin');
        return { success: true };
    } catch (error) {
        return { success: false, error: 'Gagal menghapus bus. Mungkin ada penumpang.' };
    }
}

export async function assignBusToRegistrant(registrantId: string, destinationName: string) {
    console.log(`[ASSIGN] Starting assignment for Registrant: ${registrantId}, Dest: ${destinationName}`);
    try {
        const registrant = await prisma.registrant.findUnique({ where: { id: registrantId } });
        if (!registrant) {
            console.error(`[ASSIGN] Registrant not found: ${registrantId}`);
            return null;
        }

        // 1. Resolve Destination (Fuzzy Match)
        let dest = await prisma.destination.findFirst({ where: { name: destinationName } });
        if (!dest) {
            // Try stripping "Kabupaten " or "Kota "
            const cleanName = destinationName.replace(/^(Kabupaten |Kota )/, '');
            console.log(`[ASSIGN] Exact match failed. Trying fuzzy match for destination: ${cleanName}`);
            dest = await prisma.destination.findFirst({
                where: {
                    name: {
                        contains: cleanName,
                        mode: 'insensitive'
                    }
                }
            });
        }

        if (!dest) {
            console.error(`[ASSIGN] Destination not found: ${destinationName}`);
            return null;
        }
        console.log(`[ASSIGN] Resolved Destination: ${dest.name} (ID: ${dest.id})`);

        let targetBusId: number | null = null;
        let requiresSeatNumber = true; // Ships might not need seat numbers? Assuming true for now.

        // 2. Check for Route-based Assignment (Priority)
        // Only if registrant has an 'asal' (Origin)
        if (registrant.asal) {
            console.log(`[ASSIGN] Registrant has Asal: ${registrant.asal}. Checking Routes...`);

            // Resolve Origin ID from string
            // Try exact match first, then fuzzy
            let origin = await prisma.destination.findFirst({ where: { name: registrant.asal } });
            if (!origin) {
                const cleanAsal = registrant.asal.replace(/^(Kabupaten |Kota )/, '');
                console.log(`[ASSIGN] Exact match failed. Trying fuzzy match for origin: ${cleanAsal}`);
                origin = await prisma.destination.findFirst({
                    where: { name: { contains: cleanAsal, mode: 'insensitive' } }
                });
            }

            if (origin) {
                console.log(`[ASSIGN] Resolved Origin: ${origin.name} (ID: ${origin.id})`);

                // Find active route
                const route = await prisma.route.findFirst({
                    where: {
                        originId: origin.id,
                        destinationId: dest.id,
                        isActive: true
                    },
                    include: { bus: true }
                });

                if (route && route.busId) {
                    console.log(`[ASSIGN] Found Route: ${route.id} with Bus: ${route.bus?.name}`);

                    // Check capacity (using route capacity or bus capacity)
                    // For now, let's check route capacity
                    if (route.capacityUsed < route.capacityTotal) {
                        targetBusId = route.busId;

                        // Increment route capacity
                        await prisma.route.update({
                            where: { id: route.id },
                            data: { capacityUsed: { increment: 1 } }
                        });
                        console.log(`[ASSIGN] Assigned via Route!`);
                    } else {
                        console.warn(`[ASSIGN] Route found but full (Used: ${route.capacityUsed}, Total: ${route.capacityTotal})`);
                    }
                } else {
                    console.log(`[ASSIGN] No active route found for ${origin.name} -> ${dest.name}`);
                }
            } else {
                console.warn(`[ASSIGN] Could not resolve Origin database ID for: ${registrant.asal}`);
            }
        }

        // 3. Fallback: Direct Bus Assignment (Legacy/Local)
        if (!targetBusId) {
            console.log(`[ASSIGN] Attempting direct bus assignment (Legacy)...`);

            // Get all buses for this destination
            const buses = await prisma.bus.findMany({
                where: { destinationId: dest.id },
                include: { _count: { select: { registrants: { where: { status: 'Approved' } } } } }
            });

            console.log(`[ASSIGN] Found ${buses.length} buses for destination ID ${dest.id}`);

            // Smart Assignment Logic
            // 3.1 Group Preference
            if (registrant.bookingCode) {
                const groupMembersWithBus = await prisma.registrant.findFirst({
                    where: {
                        bookingCode: registrant.bookingCode,
                        id: { not: registrantId },
                        busId: { not: null }
                    }
                });

                if (groupMembersWithBus && groupMembersWithBus.busId) {
                    const preferredBus = buses.find(b => b.id === groupMembersWithBus.busId);
                    if (preferredBus && preferredBus._count.registrants < preferredBus.seats) {
                        targetBusId = preferredBus.id;
                    }
                }
            }

            // 3.2 Most Available Seats
            if (!targetBusId) {
                const availableBuses = buses
                    .map(b => ({ ...b, available: b.seats - b._count.registrants }))
                    .filter(b => b.available > 0)
                    .sort((a, b) => b.available - a.available);

                if (availableBuses.length > 0) {
                    targetBusId = availableBuses[0].id;
                }
            }
        }

        // 4. Final Updates
        if (targetBusId) {
            const selectedBus = await prisma.bus.findUnique({
                where: { id: targetBusId },
                include: { _count: { select: { registrants: { where: { status: 'Approved' } } } } }
            });
            if (!selectedBus) return null;

            console.log(`[ASSIGN] Assigning Bus ID: ${targetBusId} (${selectedBus.name})`);

            // Generate Ticket Code & Seat Number
            const currentBusRegistrants = await prisma.registrant.findMany({
                where: { busId: targetBusId, status: 'Approved' },
                select: { seatNumber: true }
            });

            const usedSeatNumbers = currentBusRegistrants
                .map(r => parseInt(r.seatNumber || '0'))
                .filter(n => n > 0);

            const nextSeat = usedSeatNumbers.length > 0 ? Math.max(...usedSeatNumbers) + 1 : 1;
            const ticketCode = `TKT-${selectedBus.nopol.replace(/\s/g, '')}-${registrant.bookingCode}-${nextSeat}`;

            // Update Registrant
            await prisma.registrant.update({
                where: { id: registrantId },
                data: {
                    busId: targetBusId,
                    seatNumber: nextSeat.toString(),
                    ticketCode: ticketCode,
                    status: 'Approved'
                }
            });

            // Update Bus Status if Full (Legacy Check)
            const updatedCount = selectedBus._count.registrants + 1;
            if (selectedBus.seats > 0 && updatedCount >= selectedBus.seats) {
                await prisma.bus.update({
                    where: { id: targetBusId },
                    data: { status: 'Penuh' }
                });
            }

            return targetBusId;
        } else {
            console.log(`[ASSIGN] Failed to assign. No suitable bus or route found.`);
        }

        return null;

    } catch (error) {
        console.error("Auto Assign Error:", error);
        return null;
    }
}
