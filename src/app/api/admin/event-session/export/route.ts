import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentAdmin } from '@/actions/auth';
import { FileService } from '@/lib/services/fileService';
import JSZip from 'jszip';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const admin = await getCurrentAdmin();
        if (!admin || admin.role !== 'SUPER_ADMIN') {
            return NextResponse.json(
                { success: false, message: 'Akses ditolak: Hanya Super Admin yang berhak mengekspor sesi event.' },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(req.url);
        const eventIdParam = searchParams.get('eventId');

        if (!eventIdParam) {
            return NextResponse.json(
                { success: false, message: 'Parameter eventId wajib diisi.' },
                { status: 400 }
            );
        }

        const eventId = parseInt(eventIdParam);
        const event = await prisma.event.findUnique({
            where: { id: eventId }
        });

        if (!event) {
            return NextResponse.json(
                { success: false, message: `Event dengan ID ${eventId} tidak ditemukan.` },
                { status: 404 }
            );
        }

        // 1. Fetch all event-scoped data
        const destinations = await prisma.destination.findMany({
            where: { eventId },
            orderBy: { id: 'asc' }
        });

        const routes = await prisma.route.findMany({
            where: { eventId },
            include: {
                origin: true,
                destination: true,
                bus: true,
                transportGroup: true
            },
            orderBy: { id: 'asc' }
        });

        const registrants = await prisma.registrant.findMany({
            where: { eventId },
            include: {
                bus: true,
                armada: true,
                segments: {
                    include: {
                        route: {
                            include: {
                                origin: true,
                                destination: true,
                                bus: true
                            }
                        }
                    },
                    orderBy: { sequence: 'asc' }
                }
            },
            orderBy: { createdAt: 'asc' }
        });

        // Map for parent linking using NIK
        const regIdToNikMap = new Map<string, string>();
        registrants.forEach(r => regIdToNikMap.set(r.id, r.nik));

        // Extract distinct buses and transport groups
        const transportGroupsMap = new Map<string, { name: string; type: string }>();
        const busesMap = new Map<string, { name: string; nopol: string; seats: number; status: string; transportGroupName: string }>();

        routes.forEach(r => {
            if (r.transportGroup) {
                transportGroupsMap.set(r.transportGroup.name, {
                    name: r.transportGroup.name,
                    type: r.transportGroup.type
                });
            }
            if (r.bus) {
                busesMap.set(r.bus.nopol, {
                    name: r.bus.name,
                    nopol: r.bus.nopol,
                    seats: r.bus.seats,
                    status: r.bus.status,
                    transportGroupName: r.transportGroup?.name || 'UMUM'
                });
            }
        });

        registrants.forEach(reg => {
            if (reg.bus) {
                busesMap.set(reg.bus.nopol, {
                    name: reg.bus.name,
                    nopol: reg.bus.nopol,
                    seats: reg.bus.seats,
                    status: reg.bus.status,
                    transportGroupName: reg.armada?.name || 'UMUM'
                });
            }
        });

        // 2. Setup JSZip
        const zip = new JSZip();
        const ktpFolder = zip.folder('KTP');
        const kkFolder = zip.folder('KK');

        // 3. Serialize Registrants & bundle images
        const serializedRegistrants = registrants.map((reg) => {
            let ktpFileName: string | null = null;
            let kkFileName: string | null = null;

            // KTP file packaging
            if (reg.ktpUrl) {
                try {
                    const fullKtpPath = FileService.getFullPath(reg.ktpUrl);
                    if (fs.existsSync(fullKtpPath)) {
                        const ext = path.extname(fullKtpPath) || '.jpg';
                        const safeName = reg.nama.replace(/[^a-zA-Z0-9]/g, '_');
                        ktpFileName = `${reg.nik}_${safeName}_KTP${ext}`;
                        const fileBuffer = fs.readFileSync(fullKtpPath);
                        ktpFolder?.file(ktpFileName, fileBuffer);
                    }
                } catch (e) {
                    console.error('[Export] Error bundling KTP:', reg.ktpUrl, e);
                }
            }

            // KK file packaging
            if (reg.kkUrl) {
                try {
                    const fullKkPath = FileService.getFullPath(reg.kkUrl);
                    if (fs.existsSync(fullKkPath)) {
                        const ext = path.extname(fullKkPath) || '.jpg';
                        const safeName = reg.nama.replace(/[^a-zA-Z0-9]/g, '_');
                        kkFileName = `${reg.nik}_${safeName}_KK${ext}`;
                        const fileBuffer = fs.readFileSync(fullKkPath);
                        kkFolder?.file(kkFileName, fileBuffer);
                    }
                } catch (e) {
                    console.error('[Export] Error bundling KK:', reg.kkUrl, e);
                }
            }

            return {
                nik: reg.nik,
                nama: reg.nama,
                phone: reg.phone,
                email: reg.email,
                asal: reg.asal,
                tujuan: reg.tujuan,
                status: reg.status,
                bookingType: reg.bookingType,
                bookingCode: reg.bookingCode,
                alamat_saat_ini: reg.alamat_saat_ini,
                hubungan: reg.hubungan,
                parentNik: reg.parentId ? regIdToNikMap.get(reg.parentId) || null : null,
                tanggal_lahir: reg.tanggal_lahir ? reg.tanggal_lahir.toISOString() : null,
                tempat_lahir: reg.tempat_lahir,
                seatNumber: reg.seatNumber,
                ticketCode: reg.ticketCode,
                jenisKelamin: reg.jenisKelamin,
                rejectionReason: reg.rejectionReason,
                registrationSource: (reg as any).registrationSource || 'ONLINE',
                inputByAdmin: (reg as any).inputByAdmin || null,
                busNopol: reg.bus?.nopol || null,
                armadaName: reg.armada?.name || null,
                ktpFileName,
                kkFileName,
                createdAt: reg.createdAt.toISOString(),
                segments: reg.segments.map(seg => ({
                    originName: seg.route.origin.name,
                    destinationName: seg.route.destination.name,
                    busNopol: seg.route.bus?.nopol || null,
                    sequence: seg.sequence
                }))
            };
        });

        // 4. Construct Manifest
        const manifest = {
            exportVersion: '2.0',
            exportedAt: new Date().toISOString(),
            exportedBy: admin.username,
            system: 'BERANI_MUDIK_SULTENG',
            event: {
                id: event.id,
                name: event.name,
                startDate: event.startDate.toISOString(),
                endDate: event.endDate.toISOString(),
                cancellationDeadline: event.cancellationDeadline ? event.cancellationDeadline.toISOString() : null,
                departureDate: event.departureDate ? event.departureDate.toISOString() : null
            },
            destinations: destinations.map(d => ({
                id: d.id,
                name: d.name,
                city: d.city,
                region: d.region,
                code: d.code,
                quota: d.quota,
                isOpen: d.isOpen
            })),
            transportGroups: Array.from(transportGroupsMap.values()),
            buses: Array.from(busesMap.values()),
            routes: routes.map(r => ({
                originName: r.origin.name,
                destinationName: r.destination.name,
                transportGroupName: r.transportGroup.name,
                busNopol: r.bus?.nopol || null,
                capacityTotal: r.capacityTotal,
                quotaReserved: r.quotaReserved,
                quotaUsedManual: r.quotaUsedManual,
                quota: r.quota,
                price: Number(r.price),
                duration: r.duration,
                departureDate: r.departureDate ? r.departureDate.toISOString() : null,
                departurePoint: r.departurePoint,
                isActive: r.isActive
            })),
            registrants: serializedRegistrants
        };

        zip.file('event_manifest.json', JSON.stringify(manifest, null, 2));

        // Generate ZIP binary
        const zipBuffer = await zip.generateAsync({
            type: 'nodebuffer',
            compression: 'DEFLATE',
            compressionOptions: { level: 6 }
        });

        const cleanEventName = event.name.replace(/[^a-zA-Z0-9]/g, '_');
        const timestamp = new Date().toISOString().slice(0, 10);
        const filename = `PAKET_EVENT_${cleanEventName}_${timestamp}.zip`;

        return new NextResponse(zipBuffer as unknown as BodyInit, {
            headers: {
                'Content-Type': 'application/zip',
                'Content-Disposition': `attachment; filename="${filename}"`
            }
        });
    } catch (error: any) {
        console.error('[Export Event Error]:', error);
        return NextResponse.json(
            { success: false, message: 'Gagal mengekspor sesi event: ' + (error?.message || error) },
            { status: 500 }
        );
    }
}

