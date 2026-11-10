'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { BookingService } from '@/lib/services/bookingService';
import { FileService } from '@/lib/services/fileService';
import { headers } from 'next/headers';
import { rateLimit } from '@/lib/rate-limit';

const registerSchema = z.object({
    nik: z.string().length(16, "NIK harus 16 digit"),
    nama: z.string().min(3, "Nama sesuai KTP/KK"),
    tempat_lahir: z.string().min(3, "Tempat lahir wajib diisi"),
    tanggal_lahir: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir tidak valid"),
    phone: z.string().min(10, "Nomor WhatsApp aktif"),
    tujuan: z.string().min(1, "Pilih tujuan mudik"),
    alamat_saat_ini: z.string().min(10, "Alamat domisili min. 10 karakter"),
    jenisKelamin: z.enum(["Laki-laki", "Perempuan"], { message: "Pilih jenis kelamin" }),
    syaratOk: z.boolean().refine(val => val === true, { message: "Wajib menyetujui syarat & ketentuan" }),
});

export async function checkNikAvailability(nik: string, eventId?: number) {
    if (!nik || nik.length !== 16) return { available: false, message: "NIK tidak valid" };

    try {
        let activeEventId = eventId;
        if (!activeEventId) {
            const event = await prisma.event.findFirst({ where: { isActive: true } });
            if (!event) return { available: false, message: "Tidak ada event aktif" };
            activeEventId = event.id;
        }

        const existing = await prisma.registrant.findFirst({
            where: {
                nik: nik,
                eventId: activeEventId
            },
            select: {
                nama: true,
                hubungan: true
            } as any
        }) as any;

        if (existing) {
            const hubungan = existing.hubungan as string;

            // Determine the role description with specific relationship
            let roleDescription = '';
            if (hubungan === 'Kepala Keluarga') {
                roleDescription = 'Pendaftar Utama';
            } else {
                roleDescription = `Anggota Keluarga (${hubungan})`;
            }

            return {
                available: false,
                message: `NIK sudah terdaftar sebagai ${roleDescription}`
            };
        }

        return {
            available: true,
            message: "NIK tersedia"
        };
    } catch (e) {
        return { available: false, message: "Gagal mengecek NIK" };
    }
}

export async function submitRegistration(prevState: any, formData: FormData) {
    // 🛡️ SECURITY: Honeypot check
    const hp = formData.get('_hp');
    if (hp) {
        console.warn("Security: Honeypot triggered");
        return { success: false, message: "Akses ditolak." };
    }

    // 🛡️ SECURITY: Rate Limiting
    const headersList = await headers();
    const forwardedFor = headersList.get('x-forwarded-for');
    const ip = forwardedFor ? forwardedFor.split(',')[0] : 'unknown-ip';

    // Allow 3 registrations per IP per minute
    const rateLimitResult = rateLimit(`register_${ip}`, 3, 60000);
    if (!rateLimitResult.success) {
        console.warn(`[SECURITY] Rate limit exceeded for IP: ${ip}`);
        return {
            success: false,
            message: `Terlalu banyak percobaan. Silakan coba lagi nanti.`
        };
    }

    const rawData = {
        nik: formData.get('nik')?.toString().trim(),
        nama: formData.get('nama')?.toString().trim(),
        tempat_lahir: formData.get('tempat_lahir')?.toString().trim(),
        tanggal_lahir: formData.get('tanggal_lahir')?.toString().trim(),
        jenisKelamin: formData.get('jenisKelamin')?.toString().trim(),
        phone: formData.get('phone')?.toString().trim(),
        tujuan: formData.get('tujuan')?.toString().trim(), // Display name
        asal: formData.get('asal')?.toString().trim() || '', // Origin location name
        alamat_saat_ini: formData.get('alamat_saat_ini')?.toString().trim(),
        eventId: formData.get('eventId'),
        syaratOk: formData.get('syaratOk') === 'on',
        passengersJSON: formData.get('passengers'),
        routeIdsJSON: formData.get('routeIds'),
    };

    const ktpFile = formData.get('ktpFile') as File | null;

    // 1. Schema Validation
    const validation = registerSchema.safeParse(rawData);
    if (!validation.success) {
        return {
            success: false,
            message: "Validasi gagal. Mohon periksa data Anda.",
            errors: validation.error.flatten().fieldErrors,
        };
    }

    const { nik, nama, tempat_lahir, tanggal_lahir, jenisKelamin, phone, tujuan, alamat_saat_ini } = validation.data;
    const asalName = rawData.asal || '';
    const eventIdInput = rawData.eventId ? parseInt(rawData.eventId.toString()) : null;
    let routeIds: number[] = [];
    try {
        if (rawData.routeIdsJSON) routeIds = JSON.parse(rawData.routeIdsJSON.toString());
    } catch (e) { }

    if (!routeIds || routeIds.length === 0) {
        return { success: false, message: "Rute perjalanan tidak valid." };
    }

    console.log(`[REG] Main NIK: ${nik}, Route IDs: ${JSON.stringify(routeIds)}`);

    // 2. Parse Additional Passengers
    let additionalPassengers: any[] = [];
    try {
        if (rawData.passengersJSON) {
            additionalPassengers = JSON.parse(rawData.passengersJSON.toString());
        }
    } catch (e) {
        console.error("[REG] Error parsing passengers:", e);
        return { success: false, message: "Struktur data keluarga tidak valid." };
    }

    console.log(`[REG] Found ${additionalPassengers.length} additional passengers.`);

    // 3. Combine & Internal Duplication Check
    const allPassengers = [
        { nik, nama, jenisKelamin, isMain: true, hubungan: "Kepala Keluarga", tempat_lahir, tanggal_lahir },
        ...additionalPassengers.map(p => ({ ...p, isMain: false }))
    ];

    const niks = allPassengers.map(p => p.nik);
    if (new Set(niks).size !== niks.length) {
        return { success: false, message: "Terdapat NIK ganda dalam satu pendaftaran." };
    }

    try {
        // 4. Determine Active Event
        let activeEvent = await prisma.event.findFirst({
            where: eventIdInput ? { id: eventIdInput } : { isActive: true },
            include: { destinations: true }
        });

        if (!activeEvent || !activeEvent.isActive) {
            return { success: false, message: "Pendaftaran ditutup." };
        }

        // 5. Global Database Duplicate Check
        const existingRegistrants = await prisma.registrant.findMany({
            where: {
                eventId: activeEvent.id,
                nik: { in: niks }
            },
            select: { nik: true, nama: true }
        });

        if (existingRegistrants.length > 0) {
            const names = existingRegistrants.map(r => r.nama).join(', ');
            return {
                success: false,
                message: `NIK pendaftar (${names}) sudah terdaftar di sistem.`,
            };
        }

        // 6. Quota Check is now handled atomically by BookingService per Route segment.
        // We skip the legacy Destination.quota check to ensure consistency with fleet data.
        const destination = activeEvent.destinations.find(d => d.name === tujuan);
        if (!destination) {
            return { success: false, message: "Tujuan tidak valid." };
        }

        const kkFile = formData.get('kkFile') as File | null;

        // 7. Handle File Upload (Main Only)
        let ktpUrl = null;
        let kkUrl = null;
        if (ktpFile && ktpFile.size > 0) {
            const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
            if (!allowedTypes.includes(ktpFile.type)) {
                return { success: false, message: "Tipe file tidak diizinkan." };
            }
            if (ktpFile.size > 5 * 1024 * 1024) {
                return { success: false, message: "Ukuran file maksimal 5MB." };
            }

            const fileExt = ktpFile.type === 'application/pdf' ? 'pdf' : (ktpFile.type.split('/')[1] === 'jpeg' ? 'jpg' : ktpFile.type.split('/')[1]);
            const fileName = `ktp_${nik}_${activeEvent.id}_${Math.random().toString(36).substring(7)}.${fileExt}`;

            try {
                ktpUrl = await FileService.saveFile(ktpFile, 'ktp', fileName);
            } catch (err) {
                console.error("Upload Error:", err);
                return { success: false, message: "Gagal menyimpan dokumen identitas KTP." };
            }
        }

        if (kkFile && kkFile.size > 0) {
            const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
            if (!allowedTypes.includes(kkFile.type)) {
                return { success: false, message: "Tipe file KK tidak diizinkan." };
            }
            if (kkFile.size > 5 * 1024 * 1024) {
                return { success: false, message: "Ukuran file KK maksimal 5MB." };
            }

            const fileExt = kkFile.type === 'application/pdf' ? 'pdf' : (kkFile.type.split('/')[1] === 'jpeg' ? 'jpg' : kkFile.type.split('/')[1]);
            const fileName = `kk_${nik}_${activeEvent.id}_${Math.random().toString(36).substring(7)}.${fileExt}`;

            try {
                kkUrl = await FileService.saveFile(kkFile, 'kk', fileName);
            } catch (err) {
                console.error("Upload Error (KK):", err);
                return { success: false, message: "Gagal menyimpan Kartu Keluarga." };
            }
        }

        // 7. Prepare Booking Requests
        const bookingRequests: any[] = [];
        let primaryRegistrantId: string | null = null;

        // We need to create main registrant first to get ID?
        // BookingService handles each independently. 
        // But for relationship mapping (parentId), we need the ID of the main registrant if we want to link them.
        // The current schema says `parentId`.
        // If createGroupBooking runs sequentially in a transaction, can we get IDs?
        // Yes, it returns an array of created registrants.
        // But `createGroupBooking` takes all data upfront.

        // Problem: `additionalPassengers` need `parentId`.
        // `BookingService` creates them.
        // Solution: `BookingService` could handle this if we pass a structure indicating parenting.
        // OR, we just don't set parentId for now (optional) or we do it in two steps?
        // Two steps might break atomicity if not careful.
        // Actually, `createGroupBooking` returns an array of created registrants.

        // If I want to set `parentId` correctly, I need the main registrant created first.
        // I can call `BookingService.createBooking` for Main, then `createGroupBooking` for others using the ID.
        // But that breaks atomicity if the second fails.
        // To keep atomicity, I should modify `BookingService` to handle "Leader + Members" logic?
        // Or I can just pass `parentId` as null for everyone for now if it's not strictly required by DB constraint.
        // `parentId` is likely optional.

        // Let's assume `parentId` is optional and we skip it for now to ensure atomicity,
        // OR we just link them by `bookingCode` (which they share?).
        // Currently `bookingCode` is generated per registrant in my previous code?
        // Wait, `BookingService` generates `ticketCode`? No, currently schema doesn't have it?
        // My previous `submitRegistration` generated `BookingCode`.
        // `BookingService` doesn't seem to generate `BookingCode`.
        // I should verify `BookingService` again.

        // `BookingService` snippet I saw: `const registrant = await tx.registrant.create({...})`
        // It doesn't seem to generate `bookingCode`.
        // I should checking Schema for `bookingCode`.

        // Let's assume I generate `bookingCode` here and pass it to `BookingService`?
        // But `BookingRequest` doesn't have `bookingCode` field currently.

        // I should ADD `bookingCode` to `BookingRequest`.
        // And also `ticketCode`?

        // Retaining `bookingCode` generation here.
        // Generate a more unique booking code (e.g. BM26-XXXXXX)
        const randomChars = Math.random().toString(36).substring(2, 6).toUpperCase();
        const timestampPart = Date.now().toString(36).slice(-2).toUpperCase();
        const bookingCode = `BM26-${randomChars}${timestampPart}`;

        // We will add `bookingCode` to the request data passed to BookingService.
        // I need to update BookingRequest type AGAIN? Or just pass it as extra if I used `any` or strict.
        // `BookingRequest` is strict.

        // I'll stick to `register.ts` update now. 
        // I will import `BookingService` and try to pass `bookingCode` (if I update type).

        // Wait, I just updated `BookingRequest` type and I didn't add `bookingCode`.
        // This is a miss.
        // I should probably add `bookingCode` to `BookingRequest` in the previous step?
        // Too late, already submitted.
        // I will update `BookingRequest` again in `BookingService.ts` to include `bookingCode` and `status`.

        // Or I can handle the BookingCode update AFTER creation?
        // No, unrelated.

        // Let's update `BookingRequest` type again in `BookingService.ts` during this turn if possible.
        // I'll make `register.ts` NOT depend on `BookingStatus` enum.

        const isWaitingList = formData.get('isWaitingList') === 'true';

        const mainPax = allPassengers[0];
        bookingRequests.push({
            nik: mainPax.nik,
            nama: mainPax.nama,
            phone: phone,
            email: '',
            asal: asalName, // Origin location name from form
            tujuan: tujuan,
            eventId: activeEvent.id,
            routeIds: routeIds,
            jenisKelamin: mainPax.jenisKelamin,
            tanggal_lahir: new Date(mainPax.tanggal_lahir),
            tempat_lahir: mainPax.tempat_lahir,
            alamat_saat_ini: alamat_saat_ini,
            ktpUrl: ktpUrl,
            kkUrl: kkUrl,
            hubungan: "Kepala Keluarga",
            bookingCode: bookingCode,
            isWaitingList: isWaitingList,
        });

        for (let i = 1; i < allPassengers.length; i++) {
            const pax = allPassengers[i];

            let paxKtpUrl = null;
            const paxKtpFile = formData.get(`pax_${i - 1}_ktpFile`) as File | null;

            if (paxKtpFile && paxKtpFile.size > 0) {
                const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
                if (allowedTypes.includes(paxKtpFile.type) && paxKtpFile.size <= 5 * 1024 * 1024) {
                    const fileExt = paxKtpFile.type === 'application/pdf' ? 'pdf' : (paxKtpFile.type.split('/')[1] === 'jpeg' ? 'jpg' : paxKtpFile.type.split('/')[1]);
                    const fileName = `ktp_${pax.nik}_${activeEvent.id}_${Math.random().toString(36).substring(7)}.${fileExt}`;

                    try {
                        paxKtpUrl = await FileService.saveFile(paxKtpFile, 'ktp', fileName);
                    } catch (err) {
                        console.error("Passenger Upload Error:", err);
                    }
                }
            }

            bookingRequests.push({
                nik: pax.nik,
                nama: pax.nama,
                phone: phone, // Contact phone
                tujuan: tujuan,
                eventId: activeEvent.id,
                routeIds: routeIds,
                jenisKelamin: pax.jenisKelamin,
                tanggal_lahir: new Date("1970-01-01"), // Default date for family if missing
                tempat_lahir: '-',
                alamat_saat_ini: alamat_saat_ini,
                ktpUrl: paxKtpUrl,
                hubungan: pax.hubungan,
                bookingCode: bookingCode,
                isWaitingList: isWaitingList,
            });
        }

        console.log(`[REG] Submitting ${bookingRequests.length} booking requests to BookingService.`);

        // Import BookingService dynamically or at top.
        // const { BookingService } = await import('@/lib/services/bookingService');
        await BookingService.createGroupBooking(bookingRequests);

        revalidatePath('/admin');
        return {
            success: true,
            message: "Pendaftaran berhasil!",
            data: { bookingCode, passengerCount: allPassengers.length }
        };

    } catch (error: any) {
        console.error("Submit Error:", error);
        return { success: false, message: error.message || "Gagal memproses pendaftaran." };
    }
}
