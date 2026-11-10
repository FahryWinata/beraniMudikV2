import { prisma } from '@/lib/prisma';
import { Route, Destination, TransportGroup } from '../generated-prisma';

export type RouteSegment = Route & {
    origin: Destination;
    destination: Destination;
    transportGroup: TransportGroup;
};

export type RoutePath = {
    segments: RouteSegment[];
    totalDistance: number;
    totalPrice: number;
    totalDuration: number;
    isFull: boolean; // True if any segment is full
};

export class RoutingService {
    /**
     * Find all valid paths between two destinations using BFS.
     * Considers active routes within the specific Event.
     */
    static async findRoutes(originId: number, destinationId: number, eventId: number): Promise<RoutePath[]> {
        // 1. Fetch all active routes for this event
        const allRoutes = await prisma.route.findMany({
            where: {
                eventId: eventId,
                isActive: true
            },
            include: {
                origin: true,
                destination: true,
                transportGroup: true,
                bus: {
                    include: {
                        Armada: true
                    }
                }
            },
        });

        if (!allRoutes.length) return [];

        // 2. Perform BFS to find paths
        const paths: RoutePath[] = [];
        const queue: Array<{ currentId: number; path: RouteSegment[]; visited: Set<number> }> = [
            { currentId: originId, path: [], visited: new Set([originId]) },
        ];

        while (queue.length > 0) {
            const { currentId, path, visited } = queue.shift()!;

            // Limit path length (max 8 connections for long corridors)
            if (path.length > 8) continue;

            if (currentId === destinationId && path.length > 0) {
                paths.push(this.calculatePathMetrics(path));
                continue;
            }

            // Find neighbors
            const neighbors = allRoutes.filter((r) => r.originId === currentId);

            for (const route of neighbors) {
                // Prevent cycles
                if (!visited.has(route.destinationId)) {
                    const newVisited = new Set(visited);
                    newVisited.add(route.destinationId);

                    // Type assertion safe because we included relations
                    const fullRoute = route as RouteSegment;

                    queue.push({
                        currentId: route.destinationId,
                        path: [...path, fullRoute],
                        visited: newVisited,
                    });
                }
            }
        }

        // Sort: Direct routes first, then cheapest/fastest
        return paths.sort((a, b) => {
            if (a.segments.length !== b.segments.length) return a.segments.length - b.segments.length;
            return a.totalDuration - b.totalDuration;
        });
    }

    static calculatePathMetrics(segments: RouteSegment[]): RoutePath {
        let totalPrice = 0;
        let totalDuration = 0;
        let isFull = false;

        for (const seg of segments) {
            totalPrice += Number(seg.price);
            totalDuration += seg.duration || 0;

            // Capacity Check: Full if (Used + QuotaReserved) >= Total
            if ((seg.capacityUsed + (seg.quotaReserved || 0)) >= seg.capacityTotal) {
                isFull = true;
            }
        }

        return {
            segments,
            totalDistance: segments.length,
            totalPrice,
            totalDuration,
            isFull
        };
    }

    /**
     * Find routes to target destination PLUS alternatives on the same TripLine.
     */
    static async findRoutesWithAlternatives(originId: number, destinationId: number, eventId: number) {
        // 1. Get direct paths to target destination (current logic)
        const primaryPaths = await this.findRoutes(originId, destinationId, eventId);

        // 2. Find TripLines containing both origin and target destination
        const tripLines = await prisma.tripLine.findMany({
            where: {
                eventId,
                stops: { some: { destinationId: originId } }
            },
            include: {
                stops: { orderBy: { stopOrder: 'asc' } }
            }
        });

        // Filter lines that actually contain destinationId AFTER originId
        const validLines = tripLines.filter(line => {
            const originStop = line.stops.find(s => s.destinationId === originId);
            const destStop = line.stops.find(s => s.destinationId === destinationId);
            return originStop && destStop && originStop.stopOrder < destStop.stopOrder;
        });

        if (validLines.length === 0) {
            return { primaryPaths, alternatives: [] };
        }

        // 3. For each valid line, find ALL routes starting from originId to ANY stop on that line
        const alternativeRoutes: any[] = [];
        const seenRouteIds = new Set(primaryPaths.flatMap(p => p.segments.map(s => s.id)));

        for (const line of validLines) {
            const stopIds = line.stops.map(s => s.destinationId);

            const lineRoutes = await prisma.route.findMany({
                where: {
                    eventId,
                    originId,
                    destinationId: { in: stopIds },
                    id: { notIn: Array.from(seenRouteIds) },
                    isActive: true
                },
                include: {
                    origin: true,
                    destination: true,
                    transportGroup: true,
                    bus: {
                        include: {
                            Armada: true
                        }
                    }
                }
            });

            alternativeRoutes.push(...lineRoutes.map(r => ({
                ...r,
                lineName: line.name,
                isAlternative: true
            })));
        }

        return {
            primaryPaths,
            alternatives: alternativeRoutes
        };
    }

    /**
     * Check if a specific sequence of route IDs is valid, connected, and belongs to the event.
     */
    static async validateRouteSequence(routeIds: number[], eventId: number): Promise<boolean> {
        if (routeIds.length === 0) return false;

        const routes = await prisma.route.findMany({
            where: {
                id: { in: routeIds },
                isActive: true,
                eventId: eventId
            },
            include: { origin: true, destination: true }
        });

        if (routes.length !== routeIds.length) return false;

        const orderedRoutes = routeIds.map(id => routes.find(r => r.id === id)!);

        for (let i = 0; i < orderedRoutes.length - 1; i++) {
            if (orderedRoutes[i].destinationId !== orderedRoutes[i + 1].originId) {
                return false;
            }
        }

        return true;
    }
}
