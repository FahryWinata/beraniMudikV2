import { prisma } from '@/lib/prisma';
import { RoutingService } from './routingService';
import { BookingStatus, Prisma } from '../generated-prisma';

export type BookingRequest = {
    nik: string;
    nama: string;
    phone: string;
    email?: string;
    asal?: string;
    tujuan: string;
    eventId: number;
    routeIds: number[];
    jenisKelamin: string;
    tanggal_lahir: Date;
    tempat_lahir: string;
    alamat_saat_ini: string;
    ktpUrl?: string;
    kkUrl?: string;
    hubungan?: string;
    parentId?: string; // For dependent bookings
    bookingCode?: string;
    isWaitingList?: boolean;
};

export class BookingService {
    /**
     * Create a new booking with transactional safety.
     * Verifies capacity for ALL segments before committing.
     */
    static async createBooking(data: BookingRequest) {
        return await prisma.$transaction(async (tx) => {
            return await this._createBookingInTx(tx, data);
        }, {
            maxWait: 10000,
            timeout: 20000
        });
    }

    /**
     * Create multiple bookings atomically.
     * Links subsequent bookings to the first one via parentId.
     */
    static async createGroupBooking(datas: BookingRequest[]) {
        return await prisma.$transaction(async (tx) => {
            if (datas.length === 0) return [];

            const count = datas.length;
            const mainData = datas[0];

            // 1. Validate Route Sequence once for the whole group
            const isValid = await RoutingService.validateRouteSequence(mainData.routeIds, mainData.eventId);
            if (!isValid) {
                throw new Error("Rute tidak valid, tidak terhubung, atau tidak aktif.");
            }

            // 2. Atomic Capacity Check for the entire group
            if (!mainData.isWaitingList) {
                for (const routeId of mainData.routeIds) {
                    const result = await tx.$executeRaw`
                        UPDATE "Route" 
                        SET "capacityUsed" = "capacityUsed" + ${count},
                            "isActive" = CASE WHEN "capacityUsed" + ${count} + "quotaReserved" >= "capacityTotal" THEN false ELSE "isActive" END
                        WHERE "id" = ${routeId} 
                          AND "capacityUsed" + ${count} + "quotaReserved" <= "capacityTotal"
                          AND "isActive" = true
                    `;

                    if (result === 0) {
                        const route = await tx.route.findUnique({ where: { id: routeId }, include: { origin: true, destination: true } });
                        throw new Error(`Kursi tidak cukup untuk grup Anda (${count} orang) pada rute ${route?.origin.name} - ${route?.destination.name}`);
                    }
                }
            }

            const results = [];

            // 3. Create Main Registrant (skip individual capacity check)
            const mainRegistrant = await this._createBookingInTx(tx, datas[0], true);
            results.push(mainRegistrant);

            // 4. Create Family Members linked to Main (skip individual capacity check)
            for (let i = 1; i < datas.length; i++) {
                const memberData = {
                    ...datas[i],
                    parentId: mainRegistrant.id // Establish the link
                };
                results.push(await this._createBookingInTx(tx, memberData, true));
            }
            return results;
        }, {
            maxWait: 15000,
            timeout: 30000
        });
    }

    private static async _createBookingInTx(tx: Prisma.TransactionClient, data: BookingRequest, skipCapacityCheck: boolean = false) {
        // 1. Validate Route Sequence (Unless skipped by Group Logic)
        if (!skipCapacityCheck) {
            const isValid = await RoutingService.validateRouteSequence(data.routeIds, data.eventId);
            if (!isValid) {
                throw new Error("Rute tidak valid, tidak terhubung, atau tidak aktif.");
            }
        }

        // 2. Capacity Check (Skipped for Waiting List or Group Parent logic)
        if (!data.isWaitingList && !skipCapacityCheck) {
            for (const routeId of data.routeIds) {
                const result = await tx.$executeRaw`
                    UPDATE "Route" 
                    SET "capacityUsed" = "capacityUsed" + 1,
                        "isActive" = CASE WHEN "capacityUsed" + 1 + "quotaReserved" >= "capacityTotal" THEN false ELSE "isActive" END
                    WHERE "id" = ${routeId} 
                      AND "capacityUsed" + "quotaReserved" < "capacityTotal"
                      AND "isActive" = true
                `;

                if (result === 0) {
                    const route = await tx.route.findUnique({ where: { id: routeId }, include: { origin: true, destination: true } });
                    throw new Error(`Kursi habis untuk rute ${route?.origin.name} - ${route?.destination.name}`);
                }
            }
        }

        // 3. Create Registrant
        const bookingType = data.isWaitingList ? "WAITING_LIST" : (data.routeIds.length > 1 ? "PARTIAL_TRIP" : "FULL_TRIP");
        const status = data.isWaitingList ? "Waiting" : "Pending";

        const registrant = await tx.registrant.create({
            data: {
                nik: data.nik,
                nama: data.nama,
                phone: data.phone,
                email: data.email,
                asal: data.asal,
                tujuan: data.tujuan,
                status: status as any,
                bookingType: bookingType as any,
                jenisKelamin: data.jenisKelamin,
                tanggal_lahir: data.tanggal_lahir,
                tempat_lahir: data.tempat_lahir,
                alamat_saat_ini: data.alamat_saat_ini,
                ktpUrl: data.ktpUrl,
                kkUrl: data.kkUrl,
                hubungan: data.hubungan,
                parentId: data.parentId,
                bookingCode: data.bookingCode,
                event: { connect: { id: data.eventId } },
            }
        });

        // 4. Create BookingSegments
        for (let i = 0; i < data.routeIds.length; i++) {
            await tx.bookingSegment.create({
                data: {
                    sequence: i + 1,
                    registrant: { connect: { id: registrant.id } },
                    route: { connect: { id: data.routeIds[i] } }
                }
            });
        }

        // 5. Create Waiting List Entry
        if (data.isWaitingList) {
            const firstRoute = await tx.route.findUnique({ where: { id: data.routeIds[0] } });
            const lastRoute = await tx.route.findUnique({ where: { id: data.routeIds[data.routeIds.length - 1] } });

            if (firstRoute && lastRoute) {
                await tx.waitingList.create({
                    data: {
                        requiredRouteIds: data.routeIds,
                        status: "WAITING",
                        registrant: { connect: { id: registrant.id } },
                        eventId: data.eventId,
                        originId: firstRoute.originId,
                        destinationId: lastRoute.destinationId,
                    }
                });
            }
        }

        return registrant;
    }
}
