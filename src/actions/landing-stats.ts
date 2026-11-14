'use server';

import { prisma } from '@/lib/prisma';

export async function getLandingStats() {
    try {
        // Get active event and hero image config in parallel
        const [activeEvent, heroConfig] = await Promise.all([
            prisma.event.findFirst({
                where: { isActive: true },
                orderBy: { startDate: 'desc' }
            }),
            prisma.appConfig.findUnique({
                where: { key: 'hero_image' }
            })
        ]);

        const heroImageUrl = heroConfig?.value
            ? `/api/hero-image?v=${encodeURIComponent(heroConfig.value)}`
            : '/pimpinan.jpeg';

        if (!activeEvent) {
            return {
                totalQuota: 0,
                totalRegistered: 0,
                remainingQuota: 0,
                totalVerified: 0,
                eventName: 'Belum Ada Event Aktif',
                eventYear: new Date().getFullYear(),
                registrationStart: null,
                registrationEnd: null,
                departureDate: null,
                destinationsStats: [],
                destinationQuotas: [],
                transportTypes: [],
                heroImageUrl
            };
        }

        // Fetch active routes for this event with destination and transportGroup
        const routesWithDest = await prisma.route.findMany({
            where: { eventId: activeEvent.id, isActive: true },
            include: { destination: true, transportGroup: true }
        });

        let totalQuota = 0;
        let totalUsedForPublic = 0;
        const destinationQuotaMap: Record<string, { total: number; used: number; remaining: number }> = {};
        const transportTypesSet = new Set<string>();

        routesWithDest.forEach(r => {
            if (r.transportGroup?.type) {
                transportTypesSet.add(r.transportGroup.type.toUpperCase());
            }

            const capTotal = r.capacityTotal || 0;
            const capUsed = r.capacityUsed || 0;
            const unusedReserved = Math.max(0, (r.quotaReserved || 0) - (r.quotaUsedManual || 0));
            const routeRemaining = Math.max(0, capTotal - capUsed - unusedReserved);
            const routeUsedForPublic = Math.max(0, capTotal - routeRemaining);

            totalQuota += capTotal;
            totalUsedForPublic += routeUsedForPublic;

            if (r.destination && r.destination.name) {
                const destName = r.destination.name;
                if (!destinationQuotaMap[destName]) {
                    destinationQuotaMap[destName] = { total: 0, used: 0, remaining: 0 };
                }
                destinationQuotaMap[destName].total += capTotal;
                destinationQuotaMap[destName].used += routeUsedForPublic;
                destinationQuotaMap[destName].remaining += routeRemaining;
            }
        });

        // Get registrants stats
        const [totalRegistered, totalVerified, destinationsStats] = await Promise.all([
            prisma.registrant.count({
                where: { eventId: activeEvent.id }
            }),
            prisma.registrant.count({
                where: { eventId: activeEvent.id, status: 'Approved' }
            }),
            prisma.registrant.groupBy({
                by: ['tujuan'],
                _count: { tujuan: true },
                where: { eventId: activeEvent.id },
                orderBy: { _count: { tujuan: 'desc' } }
            })
        ]);

        const formattedDestinations = destinationsStats.map((stat) => ({
            name: stat.tujuan,
            count: stat._count.tujuan
        }));

        const destinationQuotas = Object.entries(destinationQuotaMap).map(([name, data]) => ({
            name,
            totalQuota: data.total,
            usedQuota: data.used,
            remainingQuota: data.remaining
        })).sort((a, b) => b.totalQuota - a.totalQuota);

        const transportTypes = Array.from(transportTypesSet);

        // Refined Departure Date: Use Event's departureDate, or earliest from active routes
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
            remainingQuota: Math.max(0, totalQuota - totalUsedForPublic),
            totalVerified,
            destinationsStats: formattedDestinations,
            destinationQuotas,
            transportTypes,
            eventName: activeEvent.name,
            eventYear: activeEvent.startDate.getFullYear(),
            registrationStart: activeEvent.startDate,
            registrationEnd: activeEvent.endDate,
            departureDate: refinedDepartureDate,
            heroImageUrl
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
            transportTypes: [],
            eventName: 'Error',
            eventYear: new Date().getFullYear(),
            registrationStart: null,
            registrationEnd: null,
            departureDate: null,
            heroImageUrl: '/pimpinan.jpeg'
        };
    }
}
