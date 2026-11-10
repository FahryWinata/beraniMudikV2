import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentAdmin } from '@/actions/auth';
import { FileService } from '@/lib/services/fileService';
import JSZip from 'jszip';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

// Helper to safely write file avoiding Zip Slip
function safeWriteEntry(targetFolder: string, fileName: string, buffer: Buffer): string | null {
    try {
        const cleanBaseName = path.basename(fileName);
        if (!cleanBaseName || cleanBaseName === '.' || cleanBaseName === '..') return null;

        const uploadRoot = path.join(process.cwd(), 'uploads', targetFolder);
        if (!fs.existsSync(uploadRoot)) {
            fs.mkdirSync(uploadRoot, { recursive: true });
        }

        const safeFullPath = path.resolve(uploadRoot, cleanBaseName);
        if (!safeFullPath.startsWith(path.resolve(uploadRoot))) {
            console.warn('[Security] Path traversal attempt detected for file:', fileName);
            return null;
        }

        fs.writeFileSync(safeFullPath, buffer);
        return `${targetFolder}/${cleanBaseName}`;
    } catch (e) {
        console.error(`[Import] Failed to write file ${fileName}:`, e);
        return null;
    }
}

export async function POST(req: NextRequest) {
    try {
        const admin = await getCurrentAdmin();
        if (!admin || admin.role !== 'SUPER_ADMIN') {
            return NextResponse.json(
                { success: false, message: 'Akses ditolak: Hanya Super Admin yang berhak mengimpor sesi event.' },
                { status: 403 }
            );
        }

        const formData = await req.formData();
        const file = formData.get('file') as File | null;
        const importKtp = formData.get('importKtp') === 'true' || formData.get('importKtp') === 'on' || formData.get('importKtp') === '1';
        const importKk = formData.get('importKk') === 'true' || formData.get('importKk') === 'on' || formData.get('importKk') === '1';
        const customName = (formData.get('name') as string)?.trim();

        if (!file) {
            return NextResponse.json(
                { success: false, message: 'Berkas paket zip (.zip) belum dipilih.' },
                { status: 400 }
            );
        }

        // 1. Read ZIP
        const arrayBuffer = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(arrayBuffer);

        // Find event_manifest.json
        const manifestEntry = zip.file('event_manifest.json') || zip.file(/event_manifest\.json$/i)[0];
        if (!manifestEntry) {
            return NextResponse.json(
                { success: false, message: 'Berkas zip tidak valid: event_manifest.json tidak ditemukan dalam paket arsip.' },
                { status: 400 }
            );
        }

        const manifestText = await manifestEntry.async('text');
        const manifest = JSON.parse(manifestText);

        if (!manifest.event || !manifest.event.name) {
            return NextResponse.json(
                { success: false, message: 'Format manifest tidak valid: Data event utama tidak ditemukan.' },
                { status: 400 }
            );
        }

        // 2. Perform Transactional Import
        let ktpExtractedCount = 0;
        let kkExtractedCount = 0;

        const importResult = await prisma.$transaction(async (tx) => {
            // Determine unique event name
            const baseName = customName || manifest.event.name;
            const existingWithName = await tx.event.findFirst({
                where: { name: baseName }
            });
            const eventName = existingWithName ? `${baseName} (Impor ${new Date().toLocaleDateString('id-ID')})` : baseName;

            // Create New Event Record (always non-destructive, isActive: false)
            const newEvent = await tx.event.create({
                data: {
                    name: eventName,
                    startDate: new Date(manifest.event.startDate),
                    endDate: new Date(manifest.event.endDate),
                    cancellationDeadline: manifest.event.cancellationDeadline ? new Date(manifest.event.cancellationDeadline) : null,
                    departureDate: manifest.event.departureDate ? new Date(manifest.event.departureDate) : null,
                    isActive: false
                }
            });

            // 3. Map & Create Destinations
            const destMapByName = new Map<string, number>();
            const destMapByOldId = new Map<number, number>();

            if (Array.isArray(manifest.destinations)) {
                for (const d of manifest.destinations) {
                    const uniqueCode = d.code ? `${d.code}-ev${newEvent.id}` : null;
                    const newDest = await tx.destination.create({
                        data: {
                            name: d.name,
                            city: d.city || '',
                            region: d.region || null,
                            code: uniqueCode,
                            quota: d.quota || 0,
                            isOpen: d.isOpen ?? true,
                            eventId: newEvent.id
                        }
                    });
                    destMapByName.set(d.name.toLowerCase().trim(), newDest.id);
                    if (d.id) destMapByOldId.set(d.id, newDest.id);
                }
            }

            // Fallback: Ensure Palu exists as origin if needed
            if (!destMapByName.has('palu')) {
                const palu = await tx.destination.create({
                    data: {
                        name: 'Palu',
                        city: '',
                        region: 'ORIGIN',
                        quota: 0,
                        isOpen: true,
                        eventId: newEvent.id
                    }
                });
                destMapByName.set('palu', palu.id);
            }

            // 4. Map or Create TransportGroups
            const tgMapByName = new Map<string, number>();
            if (Array.isArray(manifest.transportGroups)) {
                for (const tg of manifest.transportGroups) {
                    let existingTg = await tx.transportGroup.findFirst({
                        where: { name: { equals: tg.name, mode: 'insensitive' } }
                    });
                    if (!existingTg) {
                        existingTg = await tx.transportGroup.create({
                            data: {
                                name: tg.name,
                                type: tg.type || 'BUS'
                            }
                        });
                    }
                    tgMapByName.set(tg.name.toLowerCase().trim(), existingTg.id);
                }
            }

            // Default TransportGroup fallback
            let defaultTg = await tx.transportGroup.findFirst();
            if (!defaultTg) {
                defaultTg = await tx.transportGroup.create({
                    data: { name: 'PO Armada Umum', type: 'BUS' }
                });
            }

            // 5. Map or Create Buses
            const busMapByNopol = new Map<string, number>();
            if (Array.isArray(manifest.buses)) {
                for (const b of manifest.buses) {
                    let existingBus = await tx.bus.findUnique({
                        where: { nopol: b.nopol }
                    });
                    if (!existingBus) {
                        const tgId = b.transportGroupName && tgMapByName.has(b.transportGroupName.toLowerCase().trim())
                            ? tgMapByName.get(b.transportGroupName.toLowerCase().trim())
                            : defaultTg.id;

                        existingBus = await tx.bus.create({
                            data: {
                                name: b.name,
                                nopol: b.nopol,
                                seats: b.seats || 12,
                                status: b.status || 'Aktif',
                                transportGroupId: tgId
                            }
                        });
                    }
                    busMapByNopol.set(b.nopol.toUpperCase().trim(), existingBus.id);
                }
            }

            // 6. Create Routes
            const routeMapByKey = new Map<string, number>();
            let routeCount = 0;

            if (Array.isArray(manifest.routes)) {
                for (const r of manifest.routes) {
                    const originNameLower = (r.originName || 'Palu').toLowerCase().trim();
                    const destNameLower = (r.destinationName || '').toLowerCase().trim();

                    const originId = destMapByName.get(originNameLower) || destMapByName.get('palu')!;
                    const destinationId = destMapByName.get(destNameLower);

                    if (!originId || !destinationId) continue;

                    const tgId = r.transportGroupName && tgMapByName.has(r.transportGroupName.toLowerCase().trim())
                        ? tgMapByName.get(r.transportGroupName.toLowerCase().trim())!
                        : defaultTg.id;

                    const busId = r.busNopol ? busMapByNopol.get(r.busNopol.toUpperCase().trim()) || null : null;

                    const createdRoute = await tx.route.create({
                        data: {
                            eventId: newEvent.id,
                            originId,
                            destinationId,
                            transportGroupId: tgId,
                            busId,
                            capacityTotal: r.capacityTotal || 12,
                            capacityUsed: 0,
                            quotaReserved: r.quotaReserved || 0,
                            quotaUsedManual: 0,
                            quota: r.quota || r.capacityTotal || 12,
                            price: r.price || 0,
                            duration: r.duration || 0,
                            departureDate: r.departureDate ? new Date(r.departureDate) : null,
                            departurePoint: r.departurePoint || 'Terminal Mamboro',
                            isActive: r.isActive ?? true
                        }
                    });

                    routeCount++;
                    const routeKey = `${originNameLower}->${destNameLower}->${r.busNopol || 'none'}`;
                    routeMapByKey.set(routeKey, createdRoute.id);
                    routeMapByKey.set(`${originNameLower}->${destNameLower}`, createdRoute.id);
                }
            }

            // 7. Create Registrants & Extract Files
            const oldNikToNewIdMap = new Map<string, string>();
            let registrantCount = 0;
            const registrantsList = Array.isArray(manifest.registrants) ? manifest.registrants : [];

            // Sort so Kepala Keluarga comes first
            const sortedRegistrants = [...registrantsList].sort((a, b) => {
                if (!a.parentNik && b.parentNik) return -1;
                if (a.parentNik && !b.parentNik) return 1;
                return 0;
            });

            for (const reg of sortedRegistrants) {
                let ktpUrl: string | null = null;
                let kkUrl: string | null = null;

                // Extract KTP file if option checked
                if (importKtp && reg.ktpFileName) {
                    const zipKtpEntry = zip.file(`KTP/${reg.ktpFileName}`) ||
                        zip.file(new RegExp(`KTP[/\\\\]${reg.ktpFileName}$`, 'i'))[0] ||
                        zip.file(new RegExp(reg.ktpFileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'))[0];

                    if (zipKtpEntry) {
                        const buffer = await zipKtpEntry.async('nodebuffer');
                        const savedPath = safeWriteEntry('ktp', reg.ktpFileName, buffer);
                        if (savedPath) {
                            ktpUrl = savedPath;
                            ktpExtractedCount++;
                        }
                    }
                }

                // Extract KK file if option checked
                if (importKk && reg.kkFileName) {
                    const zipKkEntry = zip.file(`KK/${reg.kkFileName}`) ||
                        zip.file(new RegExp(`KK[/\\\\]${reg.kkFileName}$`, 'i'))[0] ||
                        zip.file(new RegExp(reg.kkFileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'))[0];

                    if (zipKkEntry) {
                        const buffer = await zipKkEntry.async('nodebuffer');
                        const savedPath = safeWriteEntry('kk', reg.kkFileName, buffer);
                        if (savedPath) {
                            kkUrl = savedPath;
                            kkExtractedCount++;
                        }
                    }
                }

                const busId = reg.busNopol ? busMapByNopol.get(reg.busNopol.toUpperCase().trim()) || null : null;
                const parentId = reg.parentNik ? oldNikToNewIdMap.get(reg.parentNik) || null : null;

                const createdReg = await tx.registrant.create({
                    data: {
                        nik: reg.nik,
                        eventId: newEvent.id,
                        nama: reg.nama,
                        phone: reg.phone || '-',
                        email: reg.email || null,
                        asal: reg.asal || 'Palu',
                        tujuan: reg.tujuan,
                        status: reg.status || 'Approved',
                        bookingType: reg.bookingType || 'FULL_TRIP',
                        bookingCode: reg.bookingCode || null,
                        alamat_saat_ini: reg.alamat_saat_ini || null,
                        hubungan: reg.hubungan || 'Kepala Keluarga',
                        parentId,
                        tanggal_lahir: reg.tanggal_lahir ? new Date(reg.tanggal_lahir) : null,
                        tempat_lahir: reg.tempat_lahir || null,
                        seatNumber: reg.seatNumber || null,
                        ticketCode: reg.ticketCode || null,
                        jenisKelamin: reg.jenisKelamin || null,
                        rejectionReason: reg.rejectionReason || null,
                        registrationSource: reg.registrationSource || 'ONLINE',
                        inputByAdmin: reg.inputByAdmin || null,
                        busId,
                        ktpUrl,
                        kkUrl
                    }
                });

                oldNikToNewIdMap.set(reg.nik, createdReg.id);
                registrantCount++;

                // 8. Recreate Booking Segments
                if (Array.isArray(reg.segments) && reg.segments.length > 0) {
                    for (const seg of reg.segments) {
                        const segOriginLower = (seg.originName || 'Palu').toLowerCase().trim();
                        const segDestLower = (seg.destinationName || '').toLowerCase().trim();
                        const segKeyWithBus = `${segOriginLower}->${segDestLower}->${seg.busNopol || 'none'}`;
                        const matchedRouteId = routeMapByKey.get(segKeyWithBus) || routeMapByKey.get(`${segOriginLower}->${segDestLower}`);

                        if (matchedRouteId) {
                            await tx.bookingSegment.create({
                                data: {
                                    registrantId: createdReg.id,
                                    routeId: matchedRouteId,
                                    sequence: seg.sequence || 1
                                }
                            });

                            // Increment capacity used on that route
                            if (createdReg.status !== 'Rejected' && createdReg.status !== 'Cancelled') {
                                await tx.route.update({
                                    where: { id: matchedRouteId },
                                    data: { capacityUsed: { increment: 1 } }
                                });
                            }
                        }
                    }
                }
            }

            return {
                eventId: newEvent.id,
                eventName: newEvent.name,
                destinationsCount: destMapByName.size,
                routesCount: routeCount,
                registrantsCount: registrantCount,
                ktpExtractedCount,
                kkExtractedCount
            };
        }, {
            timeout: 60000 // 60s transaction timeout for large packages
        });

        return NextResponse.json({
            success: true,
            message: `Sesi event "${importResult.eventName}" berhasil diimpor tanpa mengubah event yang sedang aktif.`,
            data: importResult
        });
    } catch (error: any) {
        console.error('[Import Event Error]:', error);
        return NextResponse.json(
            { success: false, message: 'Gagal mengimpor sesi event: ' + (error?.message || error) },
            { status: 500 }
        );
    }
}

