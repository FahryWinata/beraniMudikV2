'use server';

import { prisma } from '@/lib/prisma';
import { unstable_cache } from 'next/cache';

export const getLandingStats = unstable_cache(
    async () => {
        try {
            // Get active event
            const activeEvent = await prisma.event.findFirst({
                where: { isActive: true },
                orderBy: { startDate: 'desc' } // Get most recent active event
            });

            if (!activeEvent) {
                return {
                    totalQuota: 0,
                    totalRegistered: 0,
                    remainingQuota: 0,
                    totalVerified: 0,
                    eventName: 'Belum Ada Event',
                    eventYear: new Date().getFullYear(),
                    registrationStart: null,
                    registrationEnd: null,
                    departureDate: null,
                    destinationsStats: [],
                    destinationQuotas: []
                };
            }

            // Calculate total quota from all routes of this event
            const routes = await prisma.route.findMany({
                where: { eventId: activeEvent.id, isActive: true },
                select: { capacityTotal: true, capacityUsed: true }
            });

            const totalQuota = routes.reduce((sum, route) => sum + route.capacityTotal, 0);
            const totalUsed = routes.reduce((sum, route) => sum + route.capacityUsed, 0);

            // Get registrants stats
            const totalRegistered = await prisma.registrant.count({
                where: {
                    eventId: activeEvent.id
                }
            });

            const totalVerified = await prisma.registrant.count({
                where: {
                    eventId: activeEvent.id,
                    status: 'Approved'
                }
            });

            const destinationsStats = await prisma.registrant.groupBy({
                by: ['tujuan'],
                _count: {
                    tujuan: true,
                },
                where: {
                    eventId: activeEvent.id,
                },
                orderBy: {
                    _count: {
                        tujuan: 'desc'
                    }
                }
            });

            const formattedDestinations = destinationsStats.map((stat) => ({
                name: stat.tujuan,
                count: stat._count.tujuan
            }));

            // 6. Calculate Quota Per Destination
            const routesWithDest = await prisma.route.findMany({
                where: { eventId: activeEvent.id, isActive: true },
                include: { destination: true, transportGroup: true }
            });

            const destinationQuotaMap: Record<string, { total: number, used: number }> = {};
            const transportTypesSet = new Set<string>();

            routesWithDest.forEach(r => {
                transportTypesSet.add(r.transportGroup.type.toUpperCase());
                if (r.destination && r.destination.name) {
                    const destName = r.destination.name;
                    if (!destinationQuotaMap[destName]) {
                        destinationQuotaMap[destName] = { total: 0, used: 0 };
                    }
                    destinationQuotaMap[destName].total += r.capacityTotal;
                    destinationQuotaMap[destName].used += r.capacityUsed;
                }
            });

            const destinationQuotas = Object.entries(destinationQuotaMap).map(([name, data]) => ({
                name,
                totalQuota: data.total,
                usedQuota: data.used,
                remainingQuota: Math.max(0, data.total - data.used)
            })).sort((a, b) => b.totalQuota - a.totalQuota);

            const transportTypes = Array.from(transportTypesSet);

            // 7. Refined Departure Date
            // Use Event's departureDate, but if null, take the earliest from active routes
            let refinedDepartureDate = activeEvent.departureDate;
            if (!refinedDepartureDate && routesWithDest.length > 0) {
                const routeDates = routesWithDest
                    .map(r => r.departureDate)
                    .filter(d => d !== null) as Date[];

                if (routeDates.length > 0) {
                    refinedDepartureDate = new Date(Math.min(...routeDates.map(d => d.getTime())));
                }
            }

            return {
                totalQuota,
                totalRegistered,
                remainingQuota: Math.max(0, totalQuota - totalUsed),
                totalVerified,
                destinationsStats: formattedDestinations,
                destinationQuotas,
                transportTypes,
                eventName: activeEvent.name,
                eventYear: activeEvent.startDate.getFullYear(),
                registrationStart: activeEvent.startDate,
                registrationEnd: activeEvent.endDate,
                departureDate: refinedDepartureDate
            };
        } catch (error) {
            console.error('Error fetching stats:', error);
            return {
                totalQuota: 0,
                totalRegistered: 0,
                remainingQuota: 0,
                totalVerified: 0,
                destinationsStats: [],
                destinationQuotas: [],
                eventName: 'Error',
                eventYear: new Date().getFullYear(),
                registrationStart: null,
                registrationEnd: null,
                departureDate: null
            };
        }
    },
    ['landing-stats'],
    { revalidate: 60, tags: ['stats', 'landing'] } // Revalidate every 60 seconds or on demand
);
