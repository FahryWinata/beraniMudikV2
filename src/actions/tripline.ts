'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { serializeForClient } from '@/lib/utils';

// --- TripLine Actions ---

export async function getTripLines(eventId: number) {
    try {
        const tripLines = await prisma.tripLine.findMany({
            where: { eventId },
            include: {
                stops: {
                    include: { destination: true },
                    orderBy: { stopOrder: 'asc' }
                },
                routes: {
                    include: {
                        route: {
                            include: {
                                origin: true,
                                destination: true,
                                bus: true
                            }
                        }
                    }
                }
            },
            orderBy: { name: 'asc' }
        });
        return serializeForClient(tripLines);
    } catch (e) {
        console.error("Error fetching trip lines:", e);
        return [];
    }
}

export async function upsertTripLine(data: {
    id?: number;
    name: string;
    eventId: number;
    stops: { destinationId: number; stopOrder: number }[];
}) {
    try {
        if (data.id) {
            // Update: delete old stops and recreate
            await prisma.$transaction(async (tx) => {
                await tx.tripLineStop.deleteMany({ where: { tripLineId: data.id! } });
                await tx.tripLine.update({
                    where: { id: data.id! },
                    data: {
                        name: data.name,
                        stops: {
                            create: data.stops.map(s => ({
                                destinationId: s.destinationId,
                                stopOrder: s.stopOrder
                            }))
                        }
                    }
                });
            });
        } else {
            // Create
            await prisma.tripLine.create({
                data: {
                    name: data.name,
                    eventId: data.eventId,
                    stops: {
                        create: data.stops.map(s => ({
                            destinationId: s.destinationId,
                            stopOrder: s.stopOrder
                        }))
                    }
                }
            });
        }

        // Auto-link matching routes to this trip line
        await autoLinkRoutes(data.eventId);

        revalidatePath('/admin');
        return { success: true };
    } catch (e: any) {
        console.error("Error upserting trip line:", e);
        return { success: false, message: e.message || "Gagal menyimpan jalur." };
    }
}

export async function deleteTripLine(id: number) {
    try {
        await prisma.tripLine.delete({ where: { id } });
        revalidatePath('/admin');
        return { success: true };
    } catch (e) {
        console.error("Error deleting trip line:", e);
        return { success: false, message: "Gagal menghapus jalur." };
    }
}

/**
 * Auto-link routes to trip lines.
 * A route (origin→destination) belongs to a trip line if BOTH
 * origin and destination are stops on that line AND origin.stopOrder < destination.stopOrder.
 */
export async function autoLinkRoutes(eventId: number) {
    try {
        const [tripLines, routes] = await Promise.all([
            prisma.tripLine.findMany({
                where: { eventId },
                include: { stops: true }
            }),
            prisma.route.findMany({
                where: { eventId }
            })
        ]);

        // Clear existing links for this event's routes
        const routeIds = routes.map(r => r.id);
        if (routeIds.length > 0) {
            await prisma.routeTripLine.deleteMany({
                where: { routeId: { in: routeIds } }
            });
        }

        // Build new links
        const links: { routeId: number; tripLineId: number }[] = [];

        for (const line of tripLines) {
            const stopMap = new Map<number, number>(line.stops.map(s => [s.destinationId, s.stopOrder]));

            for (const route of routes) {
                const originOrder = stopMap.get(route.originId);
                const destOrder = stopMap.get(route.destinationId);

                if (originOrder !== undefined && destOrder !== undefined && originOrder < destOrder) {
                    links.push({ routeId: route.id, tripLineId: line.id });
                }
            }
        }

        if (links.length > 0) {
            await prisma.routeTripLine.createMany({
                data: links,
                skipDuplicates: true
            });
        }
    } catch (e) {
        console.error("Error auto-linking routes:", e);
    }
}
