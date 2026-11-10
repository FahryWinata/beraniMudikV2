'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';

// Data Types for UI
export type RouteItem = {
    id: number;
    origin: { name: string };
    destination: { name: string };
    transportGroup: { name: string; type: string };
    bus: { name: string; nopol: string; seats: number } | null;
    capacityUsed: number;
    capacityTotal: number;
    departureDate: Date | null;
    isActive: boolean;
};

export type RoutePathGroup = {
    originId: number;
    destinationId: number;
    originName: string;
    destinationName: string;
    totalRoutes: number;
    activeRoutes: number;
    items: RouteItem[];
};

export type DepartureGroup = {
    date: string; // ISO Date String (YYYY-MM-DD or full ISO for specific times)
    displayDate: string;
    totalRoutes: number;
    activeRoutes: number;
    totalCapacity: number;
    usedCapacity: number;
    paths: RoutePathGroup[];
};

/**
 * Fetch all routes for an event, grouped by Departure Date -> Route Path
 */
export async function getDepartureGroups(eventId: number) {
    try {
        const routes = await prisma.route.findMany({
            where: { eventId },
            include: {
                origin: true,
                destination: true,
                transportGroup: true,
                bus: true
            },
            orderBy: { departureDate: 'asc' }
        });

        const groups: Record<string, DepartureGroup> = {};

        for (const route of routes) {
            // Group Key: Use ISO string of date, or "TBA" if null
            const dateKey = route.departureDate ? route.departureDate.toISOString() : 'TBA';

            if (!groups[dateKey]) {
                groups[dateKey] = {
                    date: dateKey,
                    displayDate: route.departureDate ? route.departureDate.toLocaleDateString('id-ID', {
                        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
                        hour: '2-digit', minute: '2-digit'
                    }) : 'Belum Ditentukan',
                    totalRoutes: 0,
                    activeRoutes: 0,
                    totalCapacity: 0,
                    usedCapacity: 0,
                    paths: [] // We will rebuild this later or use a map
                };
            }

            const group = groups[dateKey];
            group.totalRoutes++;
            if (route.isActive) group.activeRoutes++;
            group.totalCapacity += route.capacityTotal;
            group.usedCapacity += route.capacityUsed;

            // Find or Create Path Group
            let pathGroup = group.paths.find(p => p.originId === route.originId && p.destinationId === route.destinationId);
            if (!pathGroup) {
                pathGroup = {
                    originId: route.originId,
                    destinationId: route.destinationId,
                    originName: route.origin.name,
                    destinationName: route.destination.name,
                    totalRoutes: 0,
                    activeRoutes: 0,
                    items: []
                };
                group.paths.push(pathGroup);
            }

            pathGroup.totalRoutes++;
            if (route.isActive) pathGroup.activeRoutes++;

            pathGroup.items.push({
                id: route.id,
                origin: { name: route.origin.name },
                destination: { name: route.destination.name },
                transportGroup: { name: route.transportGroup.name, type: route.transportGroup.type },
                bus: route.bus ? { name: route.bus.name, nopol: route.bus.nopol, seats: route.bus.seats } : null,
                capacityUsed: route.capacityUsed,
                capacityTotal: route.capacityTotal,
                departureDate: route.departureDate,
                isActive: route.isActive
            });
        }

        // Convert to array and sort
        return Object.values(groups).sort((a, b) => {
            if (a.date === 'TBA') return 1;
            if (b.date === 'TBA') return -1;
            return new Date(a.date).getTime() - new Date(b.date).getTime();
        });

    } catch (error) {
        console.error("Error fetching departure groups:", error);
        return [];
    }
}

/**
 * Toggle active status for ALL routes on a specific Departure Date
 */
export async function toggleDepartureDate(eventId: number, dateIso: string, isActive: boolean) {
    try {
        const whereClause: any = { eventId };

        if (dateIso === 'TBA') {
            whereClause.departureDate = null;
        } else {
            whereClause.departureDate = new Date(dateIso);
        }

        await prisma.route.updateMany({
            where: whereClause,
            data: { isActive }
        });

        revalidatePath('/admin/keberangkatan');
        return { success: true };
    } catch (error) {
        console.error("Error toggling departure date:", error);
        return { success: false, message: "Gagal update status tanggal" };
    }
}

/**
 * Toggle active status for ALL routes in a specific Path (Origin -> Dest) on a specific Date
 */
export async function toggleRoutePath(eventId: number, dateIso: string, originId: number, destinationId: number, isActive: boolean) {
    try {
        const whereClause: any = {
            eventId,
            originId,
            destinationId
        };

        if (dateIso === 'TBA') {
            whereClause.departureDate = null;
        } else {
            whereClause.departureDate = new Date(dateIso);
        }

        await prisma.route.updateMany({
            where: whereClause,
            data: { isActive }
        });

        revalidatePath('/admin/keberangkatan');
        return { success: true };
    } catch (error) {
        console.error("Error toggling route path:", error);
        return { success: false, message: "Gagal update status jalur" };
    }
}

/**
 * Toggle active status for a SINGLE Route (Individual Bus)
 */
export async function toggleRouteId(routeId: number, isActive: boolean) {
    try {
        await prisma.route.update({
            where: { id: routeId },
            data: { isActive }
        });

        revalidatePath('/admin/keberangkatan');
        return { success: true };
    } catch (error) {
        console.error("Error toggling route:", error);
        return { success: false, message: "Gagal update status rute" };
    }
}

/**
 * Assign a list of routes to a specific Departure Date
 */
export async function assignRoutesToDate(eventId: number, routeIds: number[], date: Date) {
    try {
        await prisma.route.updateMany({
            where: {
                id: { in: routeIds },
                eventId
            },
            data: {
                departureDate: date
            }
        });

        revalidatePath('/admin/keberangkatan');
        revalidatePath('/admin/rute');
        return { success: true };
    } catch (error) {
        console.error("Error assigning routes:", error);
        return { success: false, message: "Gagal menetapkan jadwal" };
    }
}

/**
 * Update the date for an entire Departure Group (Re-schedule)
 */
export async function updateDepartureDate(eventId: number, oldDateIso: string, newDate: Date) {
    try {
        const whereClause: any = { eventId };

        if (oldDateIso === 'TBA') {
            whereClause.departureDate = null;
        } else {
            whereClause.departureDate = new Date(oldDateIso);
        }

        await prisma.route.updateMany({
            where: whereClause,
            data: {
                departureDate: newDate
            }
        });

        revalidatePath('/admin/keberangkatan');
        revalidatePath('/admin/rute');
        return { success: true };
    } catch (error) {
        console.error("Error updating departure date:", error);
        return { success: false, message: "Gagal mengubah jadwal" };
    }
}

/**
 * Unschedule routes (Set date to null)
 * Can be used for "Deleting a schedule" (effectively moving routes to TBA)
 * or removing specific routes from a schedule.
 */
export async function unscheduleRoutes(routeIds: number[]) {
    try {
        await prisma.route.updateMany({
            where: { id: { in: routeIds } },
            data: {
                departureDate: null
            }
        });

        revalidatePath('/admin/keberangkatan');
        revalidatePath('/admin/rute');
        return { success: true };
    } catch (error) {
        console.error("Error unscheduling routes:", error);
        return { success: false, message: "Gagal menghapus jadwal rute" };
    }
}
