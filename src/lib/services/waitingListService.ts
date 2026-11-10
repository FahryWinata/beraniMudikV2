import { prisma } from '@/lib/prisma';
import { BookingStatus } from '../generated-prisma';
import { BookingService } from './bookingService';

export class WaitingListService {

    static async addToWaitingList(data: {
        registrantId: string;
        originId: number;
        destinationId: number;
        requiredRouteIds: number[];
    }) {
        return await prisma.waitingList.create({
            data: {
                registrantId: data.registrantId,
                originId: data.originId,
                destinationId: data.destinationId,
                requiredRouteIds: data.requiredRouteIds,
                eventId: 1, // Default or pass from data
                status: "WAITING"
            }
        });
    }

    /**
     * Process waiting list for a specific route that just had a cancellation.
     * Finds the oldest eligible waiter and promotes them if possible.
     */
    static async processWaitingList(freedRouteId: number) {
        // 1. Find all waiting list entries that need this route, ordered by FIFO (createdAt)
        // We can't easily query array contains in Prisma without some tricks or specific DB filter.
        // PostgreSQL: requiredRouteIds @> [freedRouteId]

        const candidates = await prisma.waitingList.findMany({
            where: {
                requiredRouteIds: {
                    has: freedRouteId
                },
                status: "WAITING"
            },
            orderBy: {
                createdAt: 'asc'
            },
            include: {
                registrant: true
            }
        });

        for (const candidate of candidates) {
            // 2. Check if ALL their required routes are now available
            // preventing half-booking

            const allAvailable = await this.checkAllRoutesAvailable(candidate.requiredRouteIds);

            if (allAvailable) {
                // 3. Promote!
                // We need to execute a booking.
                // Reuse BookingService logic but customized?
                // BookingService.createBooking expects full data. 
                // Here we have existing registrant.

                try {
                    await prisma.$transaction(async (tx) => {
                        // Re-verify availability and lock in transaction
                        for (const routeId of candidate.requiredRouteIds) {
                            const updated = await tx.route.updateMany({
                                where: {
                                    id: routeId,
                                    capacityUsed: { lt: prisma.route.fields.capacityTotal }
                                },
                                data: { capacityUsed: { increment: 1 } }
                            });
                            if (updated.count === 0) throw new Error("Seat taken");
                        }

                        // Update Registrant status
                        await tx.registrant.update({
                            where: { id: candidate.registrantId },
                            data: { status: "Approved" } // or Reserved
                        });

                        // Update WaitingList status
                        await tx.waitingList.update({
                            where: { id: candidate.id },
                            data: { status: "Promoted" } // Or whatever status implies done
                        });

                        // Create Segments
                        const segmentsData = candidate.requiredRouteIds.map((rid, idx) => ({
                            registrantId: candidate.registrantId,
                            routeId: rid,
                            sequence: idx + 1
                        }));

                        await tx.bookingSegment.createMany({ data: segmentsData });
                    });

                    // Successful promotion
                    return candidate.registrantId;

                } catch (e) {
                    // Promotion failed (maybe another route was full), try next candidate
                    continue;
                }
            }
        }

        return null;
    }

    static async checkAllRoutesAvailable(routeIds: number[]): Promise<boolean> {
        const routes = await prisma.route.findMany({
            where: {
                id: { in: routeIds },
                isActive: true
            }
        });
        // Detailed check for each
        const allAvailable = routes.every(r => r.capacityUsed < r.capacityTotal);
        return routes.length === routeIds.length && allAvailable;
    }
}
