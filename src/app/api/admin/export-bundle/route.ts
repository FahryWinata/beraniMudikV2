import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { FileService } from '@/lib/services/fileService';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const eventIdParam = searchParams.get('eventId');
        const routeIdParam = searchParams.get('routeId');
        const statusParam = searchParams.get('status') || 'Approved';

        const whereCondition: any = {};

        if (statusParam && statusParam !== 'all') {
            whereCondition.status = statusParam;
        }

        if (eventIdParam && eventIdParam !== 'all') {
            whereCondition.eventId = parseInt(eventIdParam);
        }

        if (routeIdParam && routeIdParam !== 'all') {
            whereCondition.segments = {
                some: { routeId: parseInt(routeIdParam) }
            };
        }

        const registrants = await prisma.registrant.findMany({
            where: whereCondition,
            include: {
                bus: true,
                armada: true,
                event: true,
                segments: {
                    include: {
                        route: {
                            include: {
                                destination: true,
                                origin: true,
                                bus: true
                            }
                        }
                    }
                }
            },
            orderBy: [
                { tujuan: 'asc' },
                { nama: 'asc' }
            ]
        });

        if (registrants.length === 0) {
            return NextResponse.json(
                { success: false, message: 'Tidak ada data pemudik untuk diekspor.' },
                { status: 404 }
            );
        }

        // 1. Generate Excel Manifest
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Data Pemudik');

        // Title row
        sheet.mergeCells('A1:L1');
        const titleCell = sheet.getCell('A1');
        titleCell.value = 'DATA MANIFEST & DOKUMEN PEMUDIK - BERANI MUDIK 2026';
        titleCell.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
        titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
        titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
        sheet.getRow(1).height = 35;

        // Subtitle info
        sheet.addRow([`Total Data: ${registrants.length} Orang`, '', '', `Filter Status: ${statusParam}`, '', '', `Tanggal Export: ${new Date().toLocaleString('id-ID')}`]);
        sheet.addRow([]);

        // Header Table
        const headers = [
            'NO',
            'KODE BOOKING',
            'NIK',
            'NAMA LENGKAP',
            'NO TELEPON/WA',
            'KOTA ASAL',
            'KOTA TUJUAN',
            'HUBUNGAN',
            'ARMADA / BUS',
            'NO KURSI',
            'STATUS',
            'FILE KTP',
            'FILE KK',
            'SUMBER PENDAFTARAN'
        ];
        sheet.addRow(headers);

        const headerRow = sheet.getRow(4);
        headerRow.height = 24;
        headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        headerRow.eachCell((cell) => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
        });

        // Setup Zip archive
        const zip = new JSZip();
        const ktpFolder = zip.folder('KTP');
        const kkFolder = zip.folder('KK');

        // Populate Rows & Archive Files
        registrants.forEach((reg, index) => {
            const cleanName = reg.nama.replace(/[^a-zA-Z0-9]/g, '_');
            const busInfo = reg.bus?.nopol 
                ? `${reg.armada?.name || 'Bus'} (${reg.bus.nopol})`
                : (reg.armada?.name || '-');

            let ktpFileName = '-';
            let kkFileName = '-';

            // KTP file processing
            if (reg.ktpUrl) {
                try {
                    const fullKtpPath = FileService.getFullPath(reg.ktpUrl);
                    if (fs.existsSync(fullKtpPath)) {
                        const ext = path.extname(fullKtpPath) || '.jpg';
                        ktpFileName = `${reg.nik}_${cleanName}_KTP${ext}`;
                        const fileBuffer = fs.readFileSync(fullKtpPath);
                        ktpFolder?.file(ktpFileName, fileBuffer);
                    }
                } catch (e) {
                    console.error('Error bundling KTP:', reg.ktpUrl, e);
                }
            }

            // KK file processing
            if (reg.kkUrl) {
                try {
                    const fullKkPath = FileService.getFullPath(reg.kkUrl);
                    if (fs.existsSync(fullKkPath)) {
                        const ext = path.extname(fullKkPath) || '.jpg';
                        kkFileName = `${reg.nik}_${cleanName}_KK${ext}`;
                        const fileBuffer = fs.readFileSync(fullKkPath);
                        kkFolder?.file(kkFileName, fileBuffer);
                    }
                } catch (e) {
                    console.error('Error bundling KK:', reg.kkUrl, e);
                }
            }

            const row = sheet.addRow([
                index + 1,
                reg.bookingCode || '-',
                reg.nik,
                reg.nama,
                reg.phone,
                reg.asal || 'Palu',
                reg.tujuan,
                reg.hubungan === 'Kepala Keluarga' ? 'Utama' : (reg.hubungan || (reg.parentId ? 'Anggota' : 'Utama')),
                busInfo,
                reg.seatNumber || '---',
                reg.status,
                ktpFileName,
                kkFileName,
                (reg as any).registrationSource || 'ONLINE'
            ]);

            row.eachCell((cell, colNum) => {
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                    right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
                };
                if ([1, 2, 8, 10, 11, 14].includes(colNum)) {
                    cell.alignment = { horizontal: 'center' };
                }
            });
        });

        // Set column widths
        sheet.columns.forEach((col, idx) => {
            if (idx === 0) col.width = 6;
            else if (idx === 1) col.width = 16;
            else if (idx === 2) col.width = 20;
            else if (idx === 3) col.width = 28;
            else if (idx === 4) col.width = 18;
            else if (idx === 5 || idx === 6) col.width = 20;
            else col.width = 18;
        });

        const excelBuffer = await workbook.xlsx.writeBuffer();
        zip.file('Manifest-Pemudik-Berani-Mudik-2026.xlsx', excelBuffer);

        const zipBuffer = await zip.generateAsync({
            type: 'nodebuffer',
            compression: 'DEFLATE',
            compressionOptions: { level: 6 }
        });

        const dateStr = new Date().toISOString().slice(0, 10);
        const filename = `Bundle-Pemudik-${statusParam}-${dateStr}.zip`;

        return new NextResponse(zipBuffer as unknown as BodyInit, {
            headers: {
                'Content-Type': 'application/zip',
                'Content-Disposition': `attachment; filename="${filename}"`
            }
        });

    } catch (error: any) {
        console.error('Export Bundle Error:', error);
        return NextResponse.json(
            { success: false, message: 'Gagal membuat file export bundle: ' + (error?.message || error) },
            { status: 500 }
        );
    }
}

