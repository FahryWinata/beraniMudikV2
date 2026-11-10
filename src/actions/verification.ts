'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireAuth } from './auth';

export async function verifyRegistrant(id: string, status: 'Approved' | 'Rejected', rejectionReason?: string) {
    await requireAuth();
    try {
        // 1. Fetch the registrant and the whole group
        const mainRegistrant = await prisma.registrant.findUnique({
            where: { id }
        });

        if (!mainRegistrant) {
            return { success: false, error: 'Pendaftar tidak ditemukan.' };
        }

        if (mainRegistrant.status !== 'Pending') {
            return { success: false, error: 'Hanya pendaftar dengan status Pending yang dapat diverifikasi.' };
        }

        const primaryId = mainRegistrant.parentId || mainRegistrant.id;

        // Fetch all members in the group (using parentId/id for robustness)
        const groupMembers = await prisma.registrant.findMany({
            where: {
                OR: [
                    { id: primaryId },
                    { parentId: primaryId }
                ]
            }
        });

        const totalPassengers = groupMembers.length;

        // 2. Handle REJECTED flow (Transactional with quota release)
        if (status === 'Rejected') {
            const affectedBusId = mainRegistrant.busId;
            const idsToReject = groupMembers.map(m => m.id);

            await prisma.$transaction(async (tx) => {
                // 2.1 Get segments to know which routes to release
                const segmentsToRelease = await tx.bookingSegment.findMany({
                    where: { registrantId: { in: idsToReject } }
                });

                // 2.2 Release Quota (Decrement capacityUsed)
                const routeCounts = segmentsToRelease.reduce((acc: any, seg) => {
                    acc[seg.routeId] = (acc[seg.routeId] || 0) + 1;
                    return acc;
                }, {});

                for (const [routeId, count] of Object.entries(routeCounts)) {
                    await tx.route.update({
                        where: { id: parseInt(routeId) },
                        data: {
                            capacityUsed: { decrement: count as number },
                            isActive: true // Ensure it's active if quota is freed
                        }
                    });
                }

                // 2.3 Update Registrant Status to Rejected
                await tx.registrant.updateMany({
                    where: { id: { in: idsToReject } },
                    data: {
                        status: 'Rejected',
                        busId: null,
                        armadaId: null,
                        seatNumber: null,
                        ticketCode: null,
                        rejectionReason: rejectionReason || 'Data tidak sesuai ketentuan.'
                    }
                });
            });

            // 🔄 If they had a bus, potentially free it up (from status Penuh to Aktif)
            if (affectedBusId) {
                const bus = await prisma.bus.findUnique({
                    where: { id: affectedBusId },
                    include: { _count: { select: { registrants: { where: { status: 'Approved' } } } } }
                });

                if (bus && bus.status === 'Penuh' && bus._count.registrants < bus.seats) {
                    await prisma.bus.update({
                        where: { id: bus.id },
                        data: { status: 'Aktif' }
                    });
                }
            }

            revalidatePath('/admin/verifikasi', 'page');
            revalidatePath('/admin/data-pemudik', 'page');
            revalidatePath('/admin/armada', 'page');
            revalidatePath('/', 'page');
            return { success: true, message: 'Pendaftaran telah ditolak dan kuota rute telah dikembalikan.' };
        }

        // 3. Handle APPROVED flow (Transactional with extended timeout)
        const result = await prisma.$transaction(async (tx) => {
            // 3.0 Robust Destination Lookup (Fuzzy)
            const tujuanRaw = mainRegistrant.tujuan;
            let destination = await tx.destination.findFirst({
                where: { name: tujuanRaw }
            });

            // Fallback fuzzy match if exact name fails
            if (!destination) {
                const cleanTujuan = tujuanRaw.replace(/^(KAB\. |KABUPATEN |KOTA )/i, '').trim();
                destination = await tx.destination.findFirst({
                    where: {
                        name: { contains: cleanTujuan, mode: 'insensitive' }
                    }
                });
            }

            if (!destination) {
                throw new Error(`Tujuan "${tujuanRaw}" tidak terdaftar di sistem. Silakan hubungi pengelola data.`);
            }

            // 3.1 Try to find bus assigned to the ROUTE first (Priority)
            const registrantValues = await tx.registrant.findUnique({
                where: { id: mainRegistrant.id },
                include: {
                    segments: {
                        include: {
                            route: { include: { bus: true } }
                        }
                    }
                }
            });

            let availableBus = null;
            let buses: any[] = [];

            // Check if route has a specific bus assigned
            const routeBus = registrantValues?.segments[0]?.route?.bus;

            if (routeBus) {
                console.log(`[VERIF] Route has specific bus assigned: ${routeBus.name}`);
                // Use this bus directly
                const busWithCount = await tx.bus.findUnique({
                    where: { id: routeBus.id },
                    include: {
                        _count: {
                            select: { registrants: { where: { status: 'Approved' } } }
                        }
                    }
                });
                if (busWithCount) {
                    buses = [busWithCount];
                }
            } else {
                // Fallback: Find available bus for this destination (Pool)
                buses = await tx.bus.findMany({
                    where: { destinationId: destination.id },
                    include: {
                        _count: {
                            select: { registrants: { where: { status: 'Approved' } } }
                        }
                    }
                });
            }

            console.log(`[VERIF] Destination: ${destination.name} (ID: ${destination.id})`);
            console.log(`[VERIF] Found ${buses.length} buses candidates.`);

            // If no bus found at all for this destination, we don't error out anymore.
            // We let them be "Verified" but placed in the queue (Waiting for Fleet).
            if (buses.length === 0) {
                availableBus = null;
            } else {
                // Filter bus that has enough remaining seats
                availableBus = buses.find(bus => {
                    const remainingSeats = bus.seats - bus._count.registrants;
                    console.log(`[VERIF] Bus ${bus.name} (${bus.nopol}): Seats ${bus.seats}, Used ${bus._count.registrants}, Remaining ${remainingSeats}, Comparing to Needs ${totalPassengers}`);
                    return remainingSeats >= totalPassengers;
                });
            }

            // If no bus found, we set status to "Disetujui - Menunggu Armada"
            if (!availableBus) {
                for (const member of groupMembers) {
                    await tx.registrant.update({
                        where: { id: member.id },
                        data: {
                            status: 'Disetujui - Menunggu Armada',
                            bus: { disconnect: true },
                            armada: { disconnect: true },
                            seatNumber: null,
                            ticketCode: null
                        }
                    });
                }
                return {
                    success: true,
                    message: `Pendaftaran disetujui. Namun, rombongan masuk antrean (Menunggu Armada) karena: Tidak ada bus AKTIF yang match dengan ID Tujuan ${destination.id} (${destination.name}) atau kursi tidak cukup (Butuh ${totalPassengers} kursi).`,
                    data: {
                        status: 'Waiting',
                        totalPassengers,
                        debug: {
                            destId: destination.id,
                            busesFound: buses.length
                        }
                    }
                };
            }

            // Generate Ticket Codes and Seat Numbers for available bus
            const currentBusRegistrants = await tx.registrant.findMany({
                where: {
                    busId: availableBus.id,
                    status: 'Approved'
                }
            });

            const usedSeatNumbers = currentBusRegistrants
                .map(r => parseInt((r as any).seatNumber || '0'))
                .filter(n => n > 0);

            let lastSeat = usedSeatNumbers.length > 0 ? Math.max(...usedSeatNumbers) : 0;

            // Update all members
            for (let i = 0; i < groupMembers.length; i++) {
                const member = groupMembers[i];
                const seatNo = lastSeat + i + 1;
                const ticketCode = `TKT-${availableBus.nopol.replace(/\s/g, '')}-${mainRegistrant.bookingCode}-${seatNo}`;

                await tx.registrant.update({
                    where: { id: member.id },
                    data: {
                        status: 'Approved',
                        bus: { connect: { id: availableBus.id } },
                        armada: availableBus.armadaId ? { connect: { id: availableBus.armadaId } } : undefined,
                        seatNumber: seatNo.toString(),
                        ticketCode: ticketCode,
                        rejectionReason: null
                    }
                });
            }

            // Update bus status if now full
            // Need to fetch latest count within tx or rely on our calculation
            const updatedBus = await tx.bus.findUnique({
                where: { id: availableBus.id },
                include: { _count: { select: { registrants: { where: { status: 'Approved' } } } } }
            });

            if (updatedBus && updatedBus._count.registrants >= updatedBus.seats) {
                await tx.bus.update({
                    where: { id: availableBus.id },
                    data: { status: 'Penuh' }
                });
            }

            // Fetch more details for the ticket return
            const finalBus = await tx.bus.findUnique({
                where: { id: availableBus.id },
                include: {
                    Armada: true,
                    destination: true
                }
            });

            // Fetch trip line stops for the route
            const tripLineStop = await tx.tripLineStop.findFirst({
                where: { destinationId: destination.id },
                include: {
                    tripLine: {
                        include: {
                            stops: {
                                include: { destination: true },
                                orderBy: { stopOrder: 'asc' }
                            }
                        }
                    }
                }
            });

            const routeStops = tripLineStop?.tripLine.stops.map(s => s.destination.name) || [mainRegistrant.tujuan];

            return {
                success: true,
                message: 'Pendaftaran berhasil disetujui dan dialokasikan ke armada.',
                data: {
                    status: 'Approved',
                    busName: finalBus?.name || availableBus.name,
                    nopol: finalBus?.nopol || availableBus.nopol,
                    armada: finalBus?.Armada?.name || '---',
                    terminal: finalBus?.Armada?.terminal || '---',
                    tujuan: finalBus?.destination?.name || mainRegistrant.tujuan,
                    routeStops,
                    bookingCode: mainRegistrant.bookingCode,
                    totalPassengers
                }
            };
        }, {
            maxWait: 10000, // 10 seconds max wait
            timeout: 30000  // 30 seconds timeout
        });

        return result;

    } catch (error: any) {
        console.error("Verification Error:", error);
        return { success: false, error: error.message || 'Gagal melakukan verifikasi.' };
    }
    finally {
        revalidatePath('/admin/verifikasi', 'page');
        revalidatePath('/admin/data-pemudik', 'page');
        revalidatePath('/admin', 'page');
        revalidatePath('/', 'page');
    }
}

export async function revokeVerification(id: string) {
    try {
        const mainRegistrant = await prisma.registrant.findUnique({
            where: { id }
        });

        if (!mainRegistrant) {
            return { success: false, error: 'Pendaftar tidak ditemukan.' };
        }

        const primaryId = mainRegistrant.parentId || mainRegistrant.id;
        const groupMembers = await prisma.registrant.findMany({
            where: {
                OR: [
                    { id: primaryId },
                    { parentId: primaryId }
                ]
            }
        });

        const affectedBusId = mainRegistrant.busId;

        await prisma.registrant.updateMany({
            where: {
                OR: [
                    { id: primaryId },
                    { parentId: primaryId }
                ]
            },
            data: {
                status: 'Pending',
                busId: null,
                armadaId: null,
                seatNumber: null,
                ticketCode: null,
                rejectionReason: null
            }
        });

        if (affectedBusId) {
            const bus = await prisma.bus.findUnique({
                where: { id: affectedBusId },
                include: {
                    _count: {
                        select: { registrants: { where: { status: 'Approved' } } }
                    }
                }
            });

            if (bus && bus.status === 'Penuh' && bus._count.registrants < bus.seats) {
                await prisma.bus.update({
                    where: { id: bus.id },
                    data: { status: 'Aktif' }
                });
            }
        }

        revalidatePath('/admin/verifikasi', 'page');
        revalidatePath('/admin/data-pemudik', 'page');
        revalidatePath('/admin/armada', 'page');
        revalidatePath('/', 'page');
        return { success: true, message: 'Verifikasi dibatalkan, status kembali ke Pending.' };
    } catch (error: any) {
        console.error("Revoke Error:", error);
        return { success: false, error: error.message || 'Gagal membatalkan verifikasi.' };
    }
}

export async function changeRegistrantBus(id: string, newBusId: number) {
    await requireAuth();
    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Fetch Registrant & Group
            const registrant = await tx.registrant.findUnique({ where: { id } });
            if (!registrant) throw new Error('Pendaftar tidak ditemukan.');

            const primaryId = registrant.parentId || registrant.id;
            const groupMembers = await tx.registrant.findMany({
                where: {
                    OR: [
                        { id: primaryId },
                        { parentId: primaryId }
                    ]
                }
            });

            const oldBusId = registrant.busId;
            const totalPassengers = groupMembers.length;

            // 2. Fetch New Bus & Check Capacity
            const newBus = await tx.bus.findUnique({
                where: { id: newBusId },
                include: {
                    _count: {
                        select: { registrants: true } // Count ALL including Pending
                    },
                    Armada: true
                }
            });

            if (!newBus) throw new Error('Bus baru tidak ditemukan.');

            // Check if moving to the same bus
            if (oldBusId === newBusId) {
                throw new Error('Pendaftar sudah berada di armada ini.');
            }

            // High-level Capacity Check on the BUS first
            const currentNewBusCount = newBus._count.registrants;
            if (newBus.seats - currentNewBusCount < totalPassengers) {
                throw new Error(`Kapasitas blok kursi di bus ${newBus.name} tidak mencukupi (Tersisa ${newBus.seats - currentNewBusCount} kursi).`);
            }

            // 3. New Seat Numbers & Ticket Codes logic
            const currentNewBusRegistrants = await tx.registrant.findMany({
                where: { busId: newBusId },
                select: { seatNumber: true }
            });

            const usedSeatNumbers = currentNewBusRegistrants
                .map(r => parseInt(r.seatNumber || '0'))
                .filter(n => n > 0);

            let lastSeat = usedSeatNumbers.length > 0 ? Math.max(...usedSeatNumbers) : 0;

            // 4. Update Group Members and their BookingSegments
            for (let i = 0; i < groupMembers.length; i++) {
                const member = groupMembers[i];
                const seatNo = lastSeat + i + 1;
                const ticketCode = `TKT-${newBus.nopol.replace(/\s/g, '')}-${registrant.bookingCode}-${seatNo}`;

                // Update Registrant
                await tx.registrant.update({
                    where: { id: member.id },
                    data: {
                        busId: newBusId,
                        armadaId: newBus.armadaId,
                        seatNumber: seatNo.toString(),
                        ticketCode: ticketCode,
                        status: registrant.status // Keep existing status (Pending/Approved)
                    }
                });

                // Update BookingSegments to point to the new Route
                const segments = await tx.bookingSegment.findMany({
                    where: { registrantId: member.id },
                    include: { route: true }
                });

                for (const segment of segments) {
                    const targetRoute = await tx.route.findFirst({
                        where: {
                            busId: newBusId,
                            isActive: true,
                            destinationId: segment.route.destinationId
                        }
                    });

                    if (targetRoute) {
                        // Check ROUTE capacity too (Priority)
                        if (targetRoute.capacityUsed + 1 > targetRoute.capacityTotal) {
                            throw new Error(`Rute tujuan ${targetRoute.destinationId} pada bus baru sudah penuh (Kapasitas Rute: ${targetRoute.capacityTotal}).`);
                        }

                        // Update capacity for old route
                        if (segment.routeId) {
                            await tx.route.update({
                                where: { id: segment.routeId },
                                data: { capacityUsed: { decrement: 1 } }
                            });
                        }

                        // Update segment
                        await tx.bookingSegment.update({
                            where: { id: segment.id },
                            data: { routeId: targetRoute.id }
                        });

                        // Update capacity for new route
                        await tx.route.update({
                            where: { id: targetRoute.id },
                            data: { capacityUsed: { increment: 1 } }
                        });
                    }
                }
            }

            // 5. Update Bus Statuses
            const finalCount = await tx.registrant.count({ where: { busId: newBusId } });
            if (finalCount >= newBus.seats) {
                await tx.bus.update({ where: { id: newBusId }, data: { status: 'Penuh' } });
            } else {
                await tx.bus.update({ where: { id: newBusId }, data: { status: 'Aktif' } });
            }

            // Old bus status
            if (oldBusId) {
                const oldBus = await tx.bus.findUnique({
                    where: { id: oldBusId }
                });
                const updatedOldBusCount = await tx.registrant.count({ where: { busId: oldBusId } });

                if (oldBus && updatedOldBusCount < oldBus.seats) {
                    await tx.bus.update({ where: { id: oldBusId }, data: { status: 'Aktif' } });
                }
            }

            return { success: true, message: `Berhasil memindahkan rombongan ke ${newBus.name}.` };
        }, {
            timeout: 30000
        });

        return result;
    } catch (error: any) {
        console.error("Change Bus Error:", error);
        return { success: false, error: error.message || 'Gagal memindahkan armada.' };
    } finally {
        revalidatePath('/admin/data-pemudik');
        revalidatePath('/admin/armada');
        revalidatePath('/admin/verifikasi');
        revalidatePath('/admin/rute');
    }
}
