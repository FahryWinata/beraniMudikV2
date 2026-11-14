'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    Search, MapPin, Filter, Download, Eye,
    X, Users, ChevronDown, ChevronLeft,
    ChevronRight, Loader2, RefreshCw, Edit, Trash2, Printer,
    Calendar, FileText, FileSpreadsheet, SlidersHorizontal,
    CheckCircle2, Clock, XCircle, Bus, RotateCcw,
    Phone, MessageCircle, Shuffle, FolderArchive
} from 'lucide-react';
import { getRegistrants, deleteRegistrant, deleteAllRegistrants } from '@/actions/dashboard';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '../../components/ToastProvider';
import dynamic from 'next/dynamic';

const RegistrantDetailModal = dynamic(() => import('../../components/RegistrantDetailModal'), { ssr: false });
const RegistrantFormModal = dynamic(() => import('../../components/RegistrantFormModal'), { ssr: false });
const DeleteConfirmationModal = dynamic(() => import('../../components/DeleteConfirmationModal'), { ssr: false });
const ConfirmationModal = dynamic(() => import('../../components/ConfirmationModal'), { ssr: false });
const ChangeArmadaModal = dynamic(() => import('../../components/ChangeArmadaModal'), { ssr: false });

type PemudikTableProps = {
    initialData: any[];
    currentPage: number;
    totalPages: number;
    totalRegistrants: number;
    events: { id: string; name: string; isActive?: boolean }[];
    destinations?: string[];
    defaultEventId?: string;
};

const STATUS_OPTIONS = [
    { val: 'All', label: 'Semua Status', icon: SlidersHorizontal, color: 'text-slate-500' },
    { val: 'Pending', label: 'Menunggu', icon: Clock, color: 'text-amber-500' },
    { val: 'Approved', label: 'Disetujui', icon: CheckCircle2, color: 'text-green-500' },
    { val: 'Rejected', label: 'Ditolak', icon: XCircle, color: 'text-red-500' },
];

export default function PemudikTable({ initialData, currentPage, totalPages, totalRegistrants, events, destinations = [], defaultEventId = 'All' }: PemudikTableProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const toast = useToast();

    // Filters State
    const [search, setSearch] = useState(searchParams.get('search') || '');
    const [status, setStatus] = useState(searchParams.get('status') || 'All');
    const [tujuan, setTujuan] = useState(searchParams.get('tujuan') || 'All');
    const [eventId, setEventId] = useState(searchParams.get('eventId') || defaultEventId);

    // UI State
    const [registrants, setRegistrants] = useState(initialData);
    const [loading, setLoading] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [isPrinting, setIsPrinting] = useState(false);
    const [detailModalId, setDetailModalId] = useState<string | null>(null);
    const [editRegistrant, setEditRegistrant] = useState<any | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [deletingName, setDeletingName] = useState<string>('');
    const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
    const [cancelVerificationId, setCancelVerificationId] = useState<string | null>(null);
    const [changingArmadaRegistrant, setChangingArmadaRegistrant] = useState<any | null>(null);
    const [showPrintMenu, setShowPrintMenu] = useState(false);

    // Dropdown State
    const [showStatusDropdown, setShowStatusDropdown] = useState(false);
    const [showTujuanDropdown, setShowTujuanDropdown] = useState(false);
    const [showEventDropdown, setShowEventDropdown] = useState(false);
    const [showSyncConfirm, setShowSyncConfirm] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);

    const printMenuRef = useRef<HTMLDivElement>(null);

    // Sync with Props
    useEffect(() => {
        setRegistrants(initialData);
        setLoading(false);
    }, [initialData]);

    // Close dropdowns on outside click
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (printMenuRef.current && !printMenuRef.current.contains(e.target as Node)) {
                setShowPrintMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    // Handle Filter Changes
    const updateFilters = (newSearch: string, newStatus: string, newTujuan: string, newEventId: string, newPage = 1) => {
        setLoading(true);
        const params = new URLSearchParams();
        if (newSearch) params.set('search', newSearch);
        if (newStatus !== 'All') params.set('status', newStatus);
        if (newTujuan !== 'All') params.set('tujuan', newTujuan);
        if (newEventId && newEventId !== defaultEventId) params.set('eventId', newEventId);
        params.set('page', newPage.toString());
        router.push(`?${params.toString()}`, { scroll: false });
    };

    // Debounced search
    useEffect(() => {
        const timeout = setTimeout(() => {
            const currentSearch = searchParams.get('search') || '';
            if (search !== currentSearch) {
                updateFilters(search, status, tujuan, eventId);
            }
        }, 400);
        return () => clearTimeout(timeout);
    }, [search]);

    const handleStatusChange = (val: string) => {
        setStatus(val);
        setShowStatusDropdown(false);
        updateFilters(search, val, tujuan, eventId);
    };

    const handleTujuanChange = (val: string) => {
        setTujuan(val);
        setShowTujuanDropdown(false);
        updateFilters(search, status, val, eventId);
    };

    const handleEventChange = (val: string) => {
        setEventId(val);
        setShowEventDropdown(false);
        updateFilters(search, status, tujuan, val);
    };

    const handlePageChange = (newPage: number) => {
        setLoading(true);
        const params = new URLSearchParams(searchParams.toString());
        params.set('page', newPage.toString());
        router.push(`?${params.toString()}`, { scroll: false });
    };

    const handleRefresh = () => {
        setLoading(true);
        router.refresh();
    };

    const handleSyncQuota = async () => {
        setIsSyncing(true);
        try {
            const { syncRouteQuota } = await import('@/actions/route');
            const result = await syncRouteQuota();
            if (result.success) {
                toast.success('Sinkronisasi Berhasil', 'Kapasitas rute telah diperbarui sesuai data pendaftar.');
                handleRefresh();
            } else {
                toast.error('Sinkronisasi Gagal', result.message || 'Terjadi kesalahan saat sinkronisasi.');
            }
        } catch (err) {
            toast.error('Kesalahan Sistem', 'Tidak dapat memproses sinkronisasi saat ini.');
        } finally {
            setIsSyncing(false);
            setShowSyncConfirm(false);
        }
    };

    const handleResetFilters = () => {
        setSearch('');
        setStatus('All');
        setTujuan('All');
        setEventId(defaultEventId);
        router.push('?page=1', { scroll: false });
    };

    const hasActiveFilters = search || status !== 'All' || tujuan !== 'All' || eventId !== defaultEventId;

    const getBase64ImageFromUrl = async (imageUrl: string): Promise<string | null> => {
        try {
            const res = await fetch(imageUrl);
            const blob = await res.blob();
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        } catch (e) {
            console.warn('Failed to load image for export', e);
            return null;
        }
    };

    // Export Excel (XLSX)
    const handleExport = async () => {
        setIsExporting(true);
        setShowPrintMenu(false);
        try {
            const res = await getRegistrants(1, -1, search, status, tujuan, true, true, eventId);

            if (res.registrants && res.registrants.length > 0) {
                const ExcelJSModule = await import('exceljs');
                const ExcelJS = ExcelJSModule as any;
                const workbook = new ExcelJS.Workbook();
                const worksheet = workbook.addWorksheet('Data Pemudik');

                // Header styling matches PDF
                worksheet.getRow(1).height = 30;
                worksheet.getRow(2).height = 20;

                const logoSultengBase64 = await getBase64ImageFromUrl('/logo-sulteng.png');
                const logoDishubBase64 = await getBase64ImageFromUrl('/logo-dishub.png');

                if (logoSultengBase64) {
                    const imgId1 = workbook.addImage({ base64: logoSultengBase64, extension: 'png' });
                    worksheet.addImage(imgId1, {
                        tl: { col: 0.2, row: 0.2 },
                        ext: { width: 45, height: 45 }
                    });
                }
                if (logoDishubBase64) {
                    const imgId2 = workbook.addImage({ base64: logoDishubBase64, extension: 'png' });
                    worksheet.addImage(imgId2, {
                        tl: { col: 11.2, row: 0.2 },
                        ext: { width: 45, height: 45 }
                    });
                }

                worksheet.mergeCells('A1:M1');
                const titleCell = worksheet.getCell('A1');
                titleCell.value = 'LAPORAN DATA PEMUDIK';
                titleCell.font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
                titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } }; // slate-900 like
                titleCell.alignment = { vertical: 'middle', horizontal: 'center' };

                worksheet.mergeCells('A2:M2');
                const subtitleCell = worksheet.getCell('A2');
                subtitleCell.value = 'Dinas Perhubungan Provinsi Sulawesi Tengah — Program Berani Mudik 2026';
                subtitleCell.font = { name: 'Arial', size: 10, color: { argb: 'FFFFFFFF' } };
                subtitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
                subtitleCell.alignment = { vertical: 'middle', horizontal: 'center' };

                // Empty row for spacing
                worksheet.addRow([]);

                // Meta Info
                let filterParts: string[] = [];
                if (eventId !== 'All') {
                    const ev = events.find(e => e.id === eventId);
                    if (ev) filterParts.push(`Event: ${ev.name}`);
                }
                if (status !== 'All') filterParts.push(`Status: ${status}`);
                if (tujuan !== 'All') filterParts.push(`Tujuan: ${tujuan}`);
                if (search) filterParts.push(`Pencarian: "${search}"`);
                const totalPeople = res.registrants.reduce((acc: number, curr: any) => acc + (curr.passengerCount || 1), 0);

                worksheet.addRow([`Dicetak: ${new Date().toLocaleString('id-ID')}`]);
                worksheet.addRow([`Filter: ${filterParts.length ? filterParts.join(' | ') : 'Semua Data'}`]);
                worksheet.addRow([`Total Data: ${totalPeople} Orang (${res.registrants.length} pendaftar utama)`]);
                worksheet.addRow([]);

                // Table Header
                const headers = ['NO.', 'KODE BOOKING', 'NIK', 'NAMA LENGKAP', 'TTL', 'NO HP', 'ALAMAT', 'TUJUAN MUDIK', 'ARMADA/NOPOL', 'STATUS VERIFIKASI', 'EVENT', 'TANGGAL DAFTAR', 'KETERANGAN'];
                const headerRow = worksheet.addRow(headers);

                headerRow.eachCell((cell: any) => {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } }; // blue-800
                    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 10 };
                    cell.alignment = { vertical: 'middle', horizontal: 'center' };
                    cell.border = {
                        top: { style: 'thin' }, left: { style: 'thin' },
                        bottom: { style: 'thin' }, right: { style: 'thin' }
                    };
                });

                // Set column widths
                worksheet.columns = [
                    { width: 5 },  // NO.
                    { width: 15 }, // KODE BOOKING
                    { width: 20 }, // NIK
                    { width: 35 }, // NAMA LENGKAP
                    { width: 25 }, // TTL
                    { width: 18 }, // NO HP
                    { width: 35 }, // ALAMAT
                    { width: 25 }, // TUJUAN MUDIK
                    { width: 25 }, // ARMADA/NOPOL
                    { width: 18 }, // STATUS VERIFIKASI
                    { width: 25 }, // EVENT
                    { width: 18 }, // TANGGAL DAFTAR
                    { width: 20 }  // KETERANGAN
                ];

                let globalIndex = 1;
                let groupIndex = 0;

                res.registrants.forEach((r: any) => {
                    groupIndex++;
                    const rowColor = groupIndex % 2 === 0 ? 'FFF8FAFC' : 'FFFFFFFF';
                    const statusStr = r.status === 'Approved' ? 'Disetujui' : r.status === 'Pending' ? 'Menunggu' : r.status === 'Rejected' ? 'Ditolak' : r.status;
                    const addr = r.asal || 'Palu';
                    const armadaName = r.armada?.name || r.bus?.Armada?.name || r.bus?.name;
                    const nopol = r.bus?.nopol && r.bus.nopol !== armadaName ? r.bus.nopol : '';
                    const armadaStr = armadaName ? (nopol ? `${armadaName} - ${nopol}` : armadaName) : 'Belum ditentukan';

                    const mainRow = worksheet.addRow([
                        globalIndex++,
                        r.bookingCode || '-',
                        r.nik ? `'${r.nik}` : '-',
                        r.nama || '-',
                        `${r.tempat_lahir || ''}${r.tempat_lahir && r.tanggal_lahir ? ', ' : ''}${r.tanggal_lahir ? new Date(r.tanggal_lahir).toLocaleDateString('id-ID') : ''}`,
                        r.phone ? `'${r.phone}` : '-',
                        addr,
                        r.tujuan || '-',
                        armadaStr,
                        statusStr,
                        r.event?.name || '-',
                        new Date(r.createdAt).toLocaleDateString('id-ID'),
                        'Pemudik Utama'
                    ]);

                    mainRow.eachCell((cell: any) => {
                        cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
                        cell.alignment = { vertical: 'middle', wrapText: true };
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowColor } };
                    });

                    if (r.groupMembers && r.groupMembers.length > 0) {
                        r.groupMembers.forEach((m: any) => {
                            const famRow = worksheet.addRow([
                                globalIndex++,
                                r.bookingCode || '-',
                                m.nik ? `'${m.nik}` : '-',
                                m.nama || '-',
                                '-', // TTL dikosongkan untuk anggota keluarga
                                r.phone ? `'${r.phone}` : '-',
                                addr,
                                r.tujuan || '-',
                                armadaStr,
                                statusStr,
                                r.event?.name || '-',
                                new Date(r.createdAt).toLocaleDateString('id-ID'),
                                'Anggota Keluarga'
                            ]);

                            famRow.eachCell((cell: any) => {
                                cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
                                cell.alignment = { vertical: 'middle', wrapText: true };
                                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowColor } };
                            });
                        });
                    }
                });

                const buffer = await workbook.xlsx.writeBuffer();
                const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `Data_Pemudik_${new Date().toISOString().split('T')[0]}.xlsx`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            } else {
                alert('Tidak ada data untuk diexport.');
            }
        } catch (error) {
            console.error('Export failed', error);
            alert('Gagal mengekspor Excel.');
        } finally {
            setIsExporting(false);
        }
    };

    // Export PDF
    const handleExportPDF = async () => {
        setIsPrinting(true);
        setShowPrintMenu(false);
        try {
            const res = await getRegistrants(1, -1, search, status, tujuan, true, true, eventId);

            if (res.registrants && res.registrants.length > 0) {
                const jsPDFModule = await import('jspdf');
                const JsPDFClass = jsPDFModule.default as any;
                const autoTableModule = await import('jspdf-autotable');
                const autoTableFn = autoTableModule.default as any;

                const doc = new JsPDFClass({ orientation: 'landscape', format: 'legal' });

                // Header Background
                doc.setFillColor(15, 23, 42); // slate-900
                doc.rect(0, 0, 355.6, 30, 'F'); // 355.6 is Legal Landscape width width

                // Header Logos (Left and Right)
                const logoSultengBase64 = await getBase64ImageFromUrl('/logo-sulteng.png');
                const logoDishubBase64 = await getBase64ImageFromUrl('/logo-dishub.png');

                if (logoSultengBase64) {
                    doc.addImage(logoSultengBase64, 'PNG', 14, 4, 20, 20); // x, y, w, h
                }
                if (logoDishubBase64) {
                    doc.addImage(logoDishubBase64, 'PNG', 320, 4, 20, 20); // right side aligned loosely
                }

                // Header Texts (Centered loosely relative to logos)
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(16);
                doc.setFont('helvetica', 'bold');
                doc.text('LAPORAN DATA PEMUDIK', 45, 14);
                doc.setFontSize(9);
                doc.setFont('helvetica', 'normal');
                doc.text('Dinas Perhubungan Provinsi Sulawesi Tengah — Program Berani Mudik 2026', 45, 21);

                // Meta info
                doc.setTextColor(60, 60, 60);
                doc.setFontSize(8);
                doc.text(`Dicetak: ${new Date().toLocaleString('id-ID')}`, 14, 38);

                let filterParts: string[] = [];
                if (eventId !== 'All') {
                    const ev = events.find(e => e.id === eventId);
                    if (ev) filterParts.push(`Event: ${ev.name}`);
                }
                if (status !== 'All') filterParts.push(`Status: ${status}`);
                if (tujuan !== 'All') filterParts.push(`Tujuan: ${tujuan}`);
                if (search) filterParts.push(`Pencarian: "${search}"`);
                const totalPeople = res.registrants.reduce((acc: number, curr: any) => acc + (curr.passengerCount || 1), 0);
                doc.text(`Filter: ${filterParts.length ? filterParts.join(' | ') : 'Semua Data'}`, 14, 44);
                doc.text(`Total Data: ${totalPeople} Orang (${res.registrants.length} pendaftar utama)`, 14, 50);

                const tableBody: any[] = [];
                let pdfGlobalIndex = 1;
                let groupIndex = 0;

                res.registrants.forEach((r: any) => {
                    groupIndex++;
                    const fillColor = groupIndex % 2 === 0 ? [248, 250, 252] : [255, 255, 255];
                    const statusStr = r.status === 'Approved' ? 'Disetujui' : r.status === 'Pending' ? 'Menunggu' : r.status === 'Rejected' ? 'Ditolak' : r.status;
                    const addr = r.asal || 'Palu';
                    const armadaName = r.armada?.name || r.bus?.Armada?.name || r.bus?.name;
                    const nopol = r.bus?.nopol && r.bus.nopol !== armadaName ? r.bus.nopol : '';
                    const armadaStr = armadaName ? (nopol ? `${armadaName} - ${nopol}` : armadaName) : 'Belum ditentukan';

                    // Main Registrant Row
                    tableBody.push({
                        id: r.id, // For grouping identifier (optional)
                        content: [
                            pdfGlobalIndex++,
                            r.bookingCode || '-',
                            r.nik || '-',
                            r.nama || '-',
                            `${r.tempat_lahir || ''}${r.tempat_lahir && r.tanggal_lahir ? ', ' : ''}${r.tanggal_lahir ? new Date(r.tanggal_lahir).toLocaleDateString('id-ID') : ''}`,
                            r.phone || '-',
                            addr,
                            r.tujuan || '-',
                            armadaStr,
                            statusStr,
                            r.event?.name || '-',
                            new Date(r.createdAt).toLocaleDateString('id-ID'),
                            'Pemudik Utama'
                        ],
                        styles: { fillColor: fillColor }
                    });

                    // Family Member Rows
                    if (r.groupMembers && r.groupMembers.length > 0) {
                        r.groupMembers.forEach((m: any) => {
                            tableBody.push({
                                content: [
                                    pdfGlobalIndex++,
                                    r.bookingCode || '-',
                                    m.nik || '-',
                                    m.nama || '-',
                                    '-', // TTL dikosongkan untuk anggota keluarga
                                    r.phone || '-',
                                    addr,
                                    r.tujuan || '-',
                                    armadaStr,
                                    statusStr,
                                    r.event?.name || '-',
                                    new Date(r.createdAt).toLocaleDateString('id-ID'),
                                    'Anggota Keluarga'
                                ],
                                styles: { fillColor: fillColor }
                            });
                        });
                    }
                });

                const finalBody = tableBody.map(row => {
                    return row.content;
                });

                autoTableFn(doc, {
                    startY: 56,
                    head: [['NO.', 'KODE BOOKING', 'NIK', 'NAMA LENGKAP', 'TTL', 'NO HP', 'ALAMAT', 'TUJUAN MUDIK', 'ARMADA/NOPOL', 'STATUS', 'EVENT', 'TGL DAFTAR', 'KETERANGAN']],
                    body: finalBody,
                    theme: 'grid',
                    headStyles: {
                        fillColor: [30, 64, 175],
                        textColor: 255,
                        fontStyle: 'bold',
                        fontSize: 6,
                        halign: 'center',
                        valign: 'middle'
                    },
                    bodyStyles: { fontSize: 6, cellPadding: 2, valign: 'middle' },
                    willDrawCell: function (data: any) {
                        // Apply identical grouping color from our tableBody config
                        if (data.section === 'body' && tableBody[data.row.index] && tableBody[data.row.index].styles) {
                            doc.setFillColor(
                                tableBody[data.row.index].styles.fillColor[0],
                                tableBody[data.row.index].styles.fillColor[1],
                                tableBody[data.row.index].styles.fillColor[2]
                            );
                        }
                    },
                    tableWidth: 'auto',
                    margin: { top: 56, right: 10, left: 10, bottom: 15 },
                    styles: { overflow: 'linebreak' },
                    columnStyles: {
                        0: { halign: 'center' }, // NO
                        // other columns will automatically size themselves dynamically around the minWidth
                    },
                    didDrawPage: (data: any) => {
                        // Footer
                        const pageCount = (doc as any).internal.getNumberOfPages();
                        doc.setFontSize(7);
                        doc.setTextColor(150);
                        doc.text(
                            `Halaman ${data.pageNumber} dari ${pageCount}`,
                            data.settings.margin.left,
                            doc.internal.pageSize.height - 5
                        );
                    }
                });

                doc.save(`Laporan-Pemudik-${new Date().toISOString().split('T')[0]}.pdf`);
            } else {
                alert('Tidak ada data untuk dicetak.');
            }
        } catch (error) {
            console.error('PDF Export failed', error);
            alert('Gagal mencetak PDF.');
        } finally {
            setIsPrinting(false);
        }
    };

    // Export Bundle ZIP (Excel + KTP & KK Foto Archive)
    const handleExportBundleZip = async () => {
        setIsExporting(true);
        setShowPrintMenu(false);
        try {
            toast.info('Memproses Bundle ZIP', 'Sedang menyiapkan Excel + arsip foto KTP & KK...');
            const query = new URLSearchParams();
            if (eventId && eventId !== 'All') query.set('eventId', eventId);
            if (status && status !== 'All') query.set('status', status);

            const res = await fetch(`/api/admin/export-bundle?${query.toString()}`);
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || 'Gagal mengunduh bundle');
            }

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Bundle-Pemudik-${status}-${new Date().toISOString().slice(0, 10)}.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            toast.success('Download Berhasil', 'Bundle ZIP berhasil diunduh!');
        } catch (error: any) {
            console.error('Export Bundle ZIP failed', error);
            toast.error('Gagal Ekspor', error?.message || 'Gagal mengekspor Bundle ZIP.');
        } finally {
            setIsExporting(false);
        }
    };

    // Delete Logic
    const handleDelete = async () => {
        if (!deletingId) return;
        setLoading(true);
        try {
            const res = await deleteRegistrant(deletingId);
            if (res.success) {
                toast.success('Hapus Data Sukses', 'Data pemudik beserta keluarganya berhasil dihapus permanen.');
                handleRefresh();
            } else {
                toast.error('Hapus Data Gagal', res.error || 'Gagal menghapus data. Silakan coba lagi.');
            }
        } finally {
            setDeletingId(null);
            setDeletingName('');
            setLoading(false);
        }
    };

    const handleDeleteAll = async () => {
        setLoading(true);
        try {
            const res = await deleteAllRegistrants();
            if (res.success) {
                toast.success('Hapus Semua Sukses', 'Seluruh data pemudik berhasil dikosongkan.');
                handleRefresh();
            } else {
                toast.error('Hapus Semua Gagal', res.error || 'Gagal menghapus semua data.');
            }
        } finally {
            setShowDeleteAllConfirm(false);
            setLoading(false);
        }
    };

    const handleRevokeVerification = async () => {
        if (!cancelVerificationId) return;
        setLoading(true);
        try {
            const { revokeVerification } = await import('@/actions/verification');
            const res = await revokeVerification(cancelVerificationId);
            if (res.success) handleRefresh();
            else alert(res.error);
        } finally {
            setCancelVerificationId(null);
            setLoading(false);
        }
    };

    const getStatusBadge = (s: string, reason?: string) => {
        if (s === 'Approved') return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                <CheckCircle2 size={10} /> Disetujui
            </span>
        );
        if (s === 'Pending') return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                <Clock size={10} /> Menunggu
            </span>
        );
        if (s === 'Rejected') return (
            <div className="flex flex-col items-end md:items-center gap-1 shrink-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-50 text-red-700 border border-red-200">
                    <XCircle size={10} /> Ditolak
                </span>
                {reason && (
                    <span className="text-[9px] text-red-500 font-medium leading-tight max-w-[100px] text-right md:text-center break-words" title={reason}>
                        ↳ {reason}
                    </span>
                )}
            </div>
        );
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                {s}
            </span>
        );
    };

    const getSeatDisplay = (reg: any) => {
        if (!reg.seatNumber) return null;

        const seats = [
            reg.seatNumber,
            ...(reg.groupMembers || []).map((m: any) => m.seatNumber)
        ].filter(Boolean).map(s => {
            const n = parseInt(s);
            return isNaN(n) ? s : n;
        });

        if (seats.length <= 1) return reg.seatNumber;

        // If all are numbers, try to show range
        const numericSeats = seats.filter(s => typeof s === 'number') as number[];
        if (numericSeats.length === seats.length) {
            numericSeats.sort((a, b) => a - b);
            const isConsecutive = numericSeats.every((s, i) => i === 0 || s === numericSeats[i - 1] + 1);
            if (isConsecutive) {
                return `${numericSeats[0]} - ${numericSeats[numericSeats.length - 1]}`;
            }
            return numericSeats.join(', ');
        }

        return seats.join(', ');
    };

    const selectedEvent = events.find(e => e.id === eventId);

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            {/* ── TOOLBAR ── */}
            <div className="p-4 sm:p-6 border-b border-slate-100 bg-white">
                {/* Row 1: Title + Action Buttons */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div>
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                            Daftar Pemudik
                            {loading && <Loader2 className="animate-spin text-blue-400" size={16} />}
                        </h3>
                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                            <span className="text-slate-900 font-bold">{totalRegistrants}</span> pendaftar utama
                            {hasActiveFilters && <span className="ml-1 text-blue-500">(difilter)</span>}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Reset Filters */}
                        {hasActiveFilters && (
                            <motion.button
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                onClick={handleResetFilters}
                                className="flex items-center gap-1.5 px-3 py-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-xl text-[11px] font-black uppercase tracking-wider hover:bg-blue-100 transition-all"
                            >
                                <RotateCcw size={12} /> Reset
                            </motion.button>
                        )}

                        {/* Sync Quota */}
                        <button
                            onClick={() => setShowSyncConfirm(true)}
                            className="p-2.5 border border-slate-200 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all"
                            title="Sinkronkan Kapasitas"
                        >
                            <RotateCcw size={15} className={loading || isSyncing ? 'animate-spin' : ''} />
                        </button>

                        {/* Refresh */}
                        <button onClick={handleRefresh} className="p-2.5 border border-slate-200 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all" title="Refresh">
                            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        </button>

                        {/* Delete All */}
                        <button
                            onClick={() => setShowDeleteAllConfirm(true)}
                            className="flex items-center gap-1.5 px-3 py-2.5 bg-red-50 text-red-600 rounded-xl hover:bg-red-600 hover:text-white transition-all border border-red-100 text-[11px] font-black uppercase tracking-wider"
                            title="Hapus Semua Data"
                        >
                            <Trash2 size={14} />
                            <span className="hidden sm:inline">Hapus Semua</span>
                        </button>

                        {/* Print/Export Dropdown */}
                        <div className="relative" ref={printMenuRef}>
                            <button
                                onClick={() => setShowPrintMenu(!showPrintMenu)}
                                className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-black transition-all shadow-lg shadow-slate-900/10"
                            >
                                {(isPrinting || isExporting) ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
                                <span>Cetak</span>
                                <ChevronDown size={13} className={`transition-transform ${showPrintMenu ? 'rotate-180' : ''}`} />
                            </button>
                            <AnimatePresence>
                                {showPrintMenu && (
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.95, y: 8 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.95, y: 8 }}
                                        className="absolute right-0 top-full mt-2 w-52 bg-white border border-slate-100 rounded-2xl shadow-2xl overflow-hidden z-50"
                                    >
                                        <div className="p-1.5 space-y-0.5">
                                            <button
                                                onClick={handleExportPDF}
                                                disabled={isPrinting}
                                                className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 hover:bg-red-50 hover:text-red-600 transition-colors flex items-center gap-3 rounded-xl"
                                            >
                                                <FileText size={16} className="text-red-500" />
                                                <div>
                                                    <p className="text-xs font-black">Cetak PDF</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">Format laporan resmi</p>
                                                </div>
                                            </button>
                                            <button
                                                onClick={handleExport}
                                                disabled={isExporting}
                                                className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 hover:bg-green-50 hover:text-green-600 transition-colors flex items-center gap-3 rounded-xl"
                                            >
                                                <FileSpreadsheet size={16} className="text-green-500" />
                                                <div>
                                                    <p className="text-xs font-black">Export Excel (XLSX)</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">Laporan terformat lengkap</p>
                                                </div>
                                            </button>
                                            <button
                                                onClick={handleExportBundleZip}
                                                disabled={isExporting}
                                                className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center gap-3 rounded-xl"
                                            >
                                                <FolderArchive size={16} className="text-blue-500" />
                                                <div>
                                                    <p className="text-xs font-black">Bundle ZIP (Excel + KTP/KK)</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">Paket arsip foto & manifest</p>
                                                </div>
                                            </button>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>

                {/* Row 2: Search + Filters */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                    {/* Search */}
                    <div className="relative flex-1">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari nama, NIK, kode booking..."
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-blue-500 outline-none transition-all placeholder:font-medium placeholder:text-slate-400"
                        />
                        {
                            search && (
                                <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                    <X size={14} />
                                </button>
                            )
                        }
                    </div >

                    {/* Filter Group */}
                    < div className="flex gap-2 flex-wrap sm:flex-nowrap" >
                        {/* Event Filter */}
                        {
                            events.length > 0 && (
                                <div className="relative">
                                    <button
                                        onClick={() => { setShowEventDropdown(!showEventDropdown); setShowStatusDropdown(false); setShowTujuanDropdown(false); }}
                                        className={`h-full px-3.5 py-2.5 border rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${eventId !== 'All' ? 'bg-purple-50 border-purple-200 text-purple-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                                    >
                                        <Calendar size={13} />
                                        <span className="max-w-[100px] truncate">{eventId === 'All' ? 'Event' : (selectedEvent?.name || 'Event')}</span>
                                        <ChevronDown size={13} className={`transition-transform ${showEventDropdown ? 'rotate-180' : ''}`} />
                                    </button>
                                    <AnimatePresence>
                                        {showEventDropdown && (
                                            <motion.div
                                                key="event-dropdown-menu"
                                                initial={{ opacity: 0, scale: 0.95, y: 8 }}
                                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                                                className="absolute top-[110%] left-0 w-64 max-h-72 overflow-y-auto bg-white border border-slate-100 rounded-2xl shadow-2xl z-50 p-1.5"
                                            >
                                                <button onClick={() => handleEventChange('All')} className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-slate-50 ${eventId === 'All' ? 'bg-purple-50 text-purple-700' : 'text-slate-600'}`}>
                                                    Semua Event
                                                </button>
                                                {events.map(e => (
                                                    <button key={e.id} onClick={() => handleEventChange(e.id)} className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-slate-50 ${eventId === e.id ? 'bg-purple-50 text-purple-700' : 'text-slate-600'}`}>
                                                        {e.name}
                                                    </button>
                                                ))}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            )
                        }

                        {/* Tujuan Filter */}
                        <div className="relative">
                            <button
                                onClick={() => { setShowTujuanDropdown(!showTujuanDropdown); setShowStatusDropdown(false); setShowEventDropdown(false); }}
                                className={`h-full px-3.5 py-2.5 border rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${tujuan !== 'All' ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                            >
                                <MapPin size={13} />
                                <span className="max-w-[90px] truncate">{tujuan === 'All' ? 'Tujuan' : tujuan.replace('Kabupaten ', 'Kab. ')}</span>
                                <ChevronDown size={13} className={`transition-transform ${showTujuanDropdown ? 'rotate-180' : ''}`} />
                            </button>
                            <AnimatePresence>
                                {showTujuanDropdown && (
                                    <motion.div
                                        key="tujuan-dropdown-menu"
                                        initial={{ opacity: 0, scale: 0.95, y: 8 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.95, y: 8 }}
                                        className="absolute top-[110%] right-0 sm:left-0 w-64 max-h-72 overflow-y-auto bg-white border border-slate-100 rounded-2xl shadow-2xl z-50 p-1.5"
                                    >
                                        <button onClick={() => handleTujuanChange('All')} className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-slate-50 ${tujuan === 'All' ? 'bg-blue-50 text-blue-700' : 'text-slate-600'}`}>
                                            Semua Tujuan
                                        </button>
                                        {destinations.map(d => (
                                            <button key={d} onClick={() => handleTujuanChange(d)} className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-slate-50 ${tujuan === d ? 'bg-blue-50 text-blue-700' : 'text-slate-600'}`}>
                                                {d}
                                            </button>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Status Filter */}
                        <div className="relative">
                            <button
                                onClick={() => { setShowStatusDropdown(!showStatusDropdown); setShowTujuanDropdown(false); setShowEventDropdown(false); }}
                                className={`h-full px-3.5 py-2.5 border rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${status !== 'All' ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                            >
                                <Filter size={13} />
                                <span>{status === 'All' ? 'Status' : STATUS_OPTIONS.find(s => s.val === status)?.label || status}</span>
                                <ChevronDown size={13} className={`transition-transform ${showStatusDropdown ? 'rotate-180' : ''}`} />
                            </button>
                            <AnimatePresence>
                                {showStatusDropdown && (
                                    <motion.div
                                        key="status-dropdown-menu"
                                        initial={{ opacity: 0, scale: 0.95, y: 8 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.95, y: 8 }}
                                        className="absolute top-[110%] right-0 w-48 bg-white border border-slate-100 rounded-2xl shadow-2xl z-50 p-1.5"
                                    >
                                        {STATUS_OPTIONS.map(s => {
                                            const Icon = s.icon;
                                            return (
                                                <button key={s.val} onClick={() => handleStatusChange(s.val)} className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-slate-50 flex items-center gap-2 ${status === s.val ? 'bg-blue-50 text-blue-700' : 'text-slate-600'}`}>
                                                    <Icon size={13} className={s.color} />
                                                    {s.label}
                                                </button>
                                            );
                                        })}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div >
                </div >

                {/* Active Filters Pills */}
                {
                    hasActiveFilters && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="flex flex-wrap gap-2 mt-3"
                        >
                            {eventId !== 'All' && selectedEvent && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-full text-[10px] font-black">
                                    <Calendar size={10} /> {selectedEvent.name}
                                    <button onClick={() => handleEventChange('All')} className="ml-0.5 hover:text-purple-900"><X size={10} /></button>
                                </span>
                            )}
                            {tujuan !== 'All' && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-[10px] font-black">
                                    <MapPin size={10} /> {tujuan.replace('Kabupaten ', 'Kab. ')}
                                    <button onClick={() => handleTujuanChange('All')} className="ml-0.5 hover:text-blue-900"><X size={10} /></button>
                                </span>
                            )}
                            {status !== 'All' && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-[10px] font-black">
                                    <Filter size={10} /> {STATUS_OPTIONS.find(s => s.val === status)?.label}
                                    <button onClick={() => handleStatusChange('All')} className="ml-0.5 hover:text-blue-900"><X size={10} /></button>
                                </span>
                            )}
                            {search && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-full text-[10px] font-black">
                                    <Search size={10} /> "{search}"
                                    <button onClick={() => setSearch('')} className="ml-0.5 hover:text-slate-900"><X size={10} /></button>
                                </span>
                            )}
                        </motion.div>
                    )
                }
            </div >

            {/* ── TABLE (Desktop) ── */}
            < div className="hidden md:block overflow-x-auto" >
                <table className="w-full min-w-[900px] border-collapse">
                    <thead>
                        <tr className="bg-slate-50/70 border-b border-slate-100">
                            <th className="px-5 py-3.5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest w-12">No.</th>
                            <th className="px-5 py-3.5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest w-28">Booking</th>
                            <th className="px-5 py-3.5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Pemudik</th>
                            <th className="px-5 py-3.5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest w-32">TTL</th>
                            <th className="px-5 py-3.5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest w-28">Kontak</th>
                            <th className="px-5 py-3.5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest w-40">Rute (Asal → Tujuan)</th>
                            <th className="px-5 py-3.5 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest w-32">Armada</th>
                            <th className="px-5 py-3.5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest w-16">Kursi</th>
                            <th className="px-5 py-3.5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest w-24">Status</th>
                            <th className="px-5 py-3.5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest w-24">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {loading ? (
                            <tr>
                                <td colSpan={8} className="px-6 py-16 text-center">
                                    <div className="flex flex-col items-center gap-3">
                                        <Loader2 className="animate-spin text-blue-400" size={28} />
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Memuat data...</p>
                                    </div>
                                </td>
                            </tr>
                        ) : registrants.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-6 py-16 text-center">
                                    <div className="flex flex-col items-center gap-3">
                                        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
                                            <Users size={24} className="text-slate-300" />
                                        </div>
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Data tidak ditemukan</p>
                                        {hasActiveFilters && (
                                            <button onClick={handleResetFilters} className="text-xs text-blue-500 font-bold hover:underline">
                                                Reset filter
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            registrants.map((row, index) => (
                                <motion.tr
                                    key={row.id}
                                    initial={{ opacity: 0, y: 4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.03 }}
                                    className="group hover:bg-blue-50/30 transition-colors"
                                >
                                    {/* No */}
                                    <td className="px-5 py-4 align-top text-center text-[11px] font-black text-slate-300">
                                        {(currentPage - 1) * 10 + index + 1}.
                                    </td>

                                    {/* Booking Code */}
                                    <td className="px-5 py-4 align-top">
                                        <div>
                                            <span className="inline-flex px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[10px] font-black text-slate-700 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-all font-mono">
                                                {row.bookingCode}
                                            </span>
                                            {row.event?.name && (
                                                <p className="text-[9px] text-slate-400 font-medium mt-1 truncate max-w-[100px]">{row.event.name}</p>
                                            )}
                                        </div>
                                    </td>

                                    {/* Pemudik Info */}
                                    <td className="px-5 py-4 align-top">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center font-black text-xs shadow-md shadow-blue-200 shrink-0">
                                                {row.nama.substring(0, 2).toUpperCase()}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-slate-900 text-[13px] group-hover:text-blue-700 transition-colors uppercase tracking-tight truncate">{row.nama}</p>
                                                <p className="text-[10px] text-slate-400 font-bold tracking-widest mt-0.5 font-mono">NIK: {row.nik}</p>
                                            </div>
                                        </div>
                                    </td>

                                    {/* TTL */}
                                    <td className="px-5 py-4 align-top">
                                        <div>
                                            <p className="text-[11px] font-bold text-slate-700">{row.tempat_lahir || '-'}</p>
                                            <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                                {row.tanggal_lahir ? new Date(row.tanggal_lahir).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                                            </p>
                                        </div>
                                    </td>

                                    {/* Kontak */}
                                    <td className="px-5 py-4 align-top">
                                        {row.phone ? (
                                            <div className="flex flex-col items-start gap-1">
                                                <div className="flex items-center gap-1.5 text-slate-600">
                                                    <Phone size={12} className="shrink-0 text-slate-400" />
                                                    <span className="text-[11px] font-bold font-mono">{row.phone}</span>
                                                </div>
                                                <a
                                                    href={`https://wa.me/${row.phone.replace(/^0/, '62').replace(/\D/g, '')}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1.5 px-2 py-1 bg-green-50 text-green-600 border border-green-200 rounded-lg hover:bg-green-100 transition-colors group/wa"
                                                >
                                                    <MessageCircle size={10} className="fill-green-600" />
                                                    <span className="text-[9px] font-black uppercase tracking-wider">Chat WA</span>
                                                </a>
                                            </div>
                                        ) : (
                                            <span className="text-[10px] text-slate-400 italic">(-)</span>
                                        )}
                                    </td>

                                    {/* Tujuan -> Rute */}
                                    <td className="px-5 py-4 align-top">
                                        <div>
                                            <div className="flex items-center gap-1.5 text-slate-700">
                                                <MapPin size={12} className="text-red-500 shrink-0" />
                                                <span className="text-xs font-black leading-tight">
                                                    {row.asal || '(-)'} <span className="text-slate-400 mx-1">→</span> {row.tujuan}
                                                </span>
                                            </div>
                                            {/* Legacy display just in case */}
                                            {/* {row.asal && <p className="text-[10px] text-slate-400 mt-1">dari {row.asal}</p>} */}
                                        </div>
                                    </td>

                                    {/* Armada */}
                                    <td className="px-5 py-4 align-top">
                                        {row.bus || row.armada ? (
                                            <div className="text-xs">
                                                <div className="flex items-center gap-1.5">
                                                    <Bus size={11} className="text-blue-500 shrink-0" />
                                                    <p className="font-bold text-slate-900 truncate max-w-[120px]" title={row.armada?.name || row.bus?.Armada?.name || row.bus?.name}>
                                                        {row.armada?.name || row.bus?.Armada?.name || row.bus?.name}
                                                    </p>
                                                </div>
                                                {row.bus?.nopol && row.bus.nopol !== (row.armada?.name || row.bus?.Armada?.name || row.bus?.name) && (
                                                    <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">{row.bus.nopol}</p>
                                                )}
                                                {row.seatNumber && <p className="text-[10px] text-blue-600 font-bold mt-0.5 whitespace-nowrap">Kursi: {getSeatDisplay(row)}</p>}
                                            </div>
                                        ) : (
                                            <span className="text-[10px] text-slate-400 italic">Belum ditentukan</span>
                                        )}
                                    </td>

                                    {/* Kursi (total penumpang) */}
                                    <td className="px-5 py-4 align-top text-center">
                                        <div className="inline-flex flex-col items-center">
                                            <div className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 rounded-full">
                                                <Users size={11} className="text-slate-500" />
                                                <span className="text-xs font-black text-slate-700">{row.passengerCount || 1}</span>
                                            </div>
                                            {(row.passengerCount || 1) > 1 && (
                                                <p className="text-[8px] font-bold text-slate-300 uppercase mt-1">+{(row.passengerCount || 1) - 1} anggota</p>
                                            )}
                                        </div>
                                    </td>

                                    {/* Status */}
                                    <td className="px-5 py-4 text-center align-top">
                                        {getStatusBadge(row.status, row.rejectionReason)}
                                    </td>

                                    {/* Aksi */}
                                    <td className="px-5 py-4 align-top">
                                        <div className="flex items-center justify-center gap-1">
                                            <button onClick={() => setDetailModalId(row.id)} className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="Lihat Detail">
                                                <Eye size={15} />
                                            </button>
                                            <button onClick={() => setEditRegistrant(row)} className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all" title="Edit">
                                                <Edit size={15} />
                                            </button>
                                            {(row.status === 'Approved' || row.status === 'Disetujui - Menunggu Armada') && (
                                                <>
                                                    <button
                                                        onClick={() => setChangingArmadaRegistrant(row)}
                                                        className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                                                        title="Ganti Armada"
                                                    >
                                                        <Shuffle size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => setCancelVerificationId(row.id)}
                                                        className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all"
                                                        title="Batalkan Verifikasi"
                                                    >
                                                        <RotateCcw size={14} />
                                                    </button>
                                                </>
                                            )}
                                            <button onClick={() => { setDeletingId(row.id); setDeletingName(row.nama); }} className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" title="Hapus">
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </td>
                                </motion.tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div >

            {/* ── CARD LIST (Mobile) ── */}
            < div className="md:hidden divide-y divide-slate-100" >
                {
                    loading ? (
                        <div className="py-16 flex flex-col items-center gap-3" >
                            <Loader2 className="animate-spin text-blue-400" size={28} />
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Memuat data...</p>
                        </div>
                    ) : registrants.length === 0 ? (
                        <div className="py-16 flex flex-col items-center gap-3">
                            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
                                <Users size={24} className="text-slate-300" />
                            </div>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Data tidak ditemukan</p>
                            {hasActiveFilters && (
                                <button onClick={handleResetFilters} className="text-xs text-blue-500 font-bold hover:underline">Reset filter</button>
                            )}
                        </div>
                    ) : (
                        registrants.map((row, index) => (
                            <motion.div
                                key={row.id}
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.04 }}
                                className="p-4 hover:bg-slate-50/50 transition-colors"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center font-black text-xs shadow-md shadow-blue-200 shrink-0">
                                            {row.nama.substring(0, 2).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-900 text-sm uppercase tracking-tight truncate">{row.nama}</p>
                                            <p className="text-[10px] text-slate-400 font-mono mt-0.5">NIK: {row.nik}</p>
                                        </div>
                                    </div>
                                    {getStatusBadge(row.status, row.rejectionReason)}
                                </div>

                                <div className="mt-3 grid grid-cols-2 gap-2">
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Booking</p>
                                        <p className="text-[11px] font-black text-slate-700 font-mono">{row.bookingCode}</p>
                                        {row.event?.name && <p className="text-[9px] text-slate-400 mt-0.5 truncate">{row.event.name}</p>}
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Tujuan</p>
                                        <div className="flex items-center gap-1">
                                            <MapPin size={10} className="text-red-500 shrink-0" />
                                            <p className="text-[11px] font-black text-slate-700 leading-tight truncate">{row.tujuan}</p>
                                        </div>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5 overflow-hidden">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Armada</p>
                                        {row.bus || row.armada ? (
                                            <div>
                                                <p className="text-[11px] font-black text-slate-700 truncate" title={row.armada?.name || row.bus?.Armada?.name || row.bus?.name}>
                                                    {row.armada?.name || row.bus?.Armada?.name || row.bus?.name}
                                                </p>
                                                {row.bus?.nopol && row.bus.nopol !== (row.armada?.name || row.bus?.Armada?.name || row.bus?.name) && (
                                                    <p className="text-[9px] text-slate-400 font-mono mt-0.5 truncate">{row.bus.nopol}</p>
                                                )}
                                                {row.seatNumber && <p className="text-[10px] text-blue-600 font-bold mt-1">Kursi: {getSeatDisplay(row)}</p>}
                                            </div>
                                        ) : (
                                            <p className="text-[10px] text-slate-400 italic">Belum ditentukan</p>
                                        )}
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-2.5">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Kursi</p>
                                        <div className="flex items-center gap-1.5">
                                            <Users size={12} className="text-blue-500" />
                                            <p className="text-[11px] font-black text-slate-700">{row.passengerCount || 1} orang</p>
                                        </div>
                                        {(row.passengerCount || 1) > 1 && (
                                            <p className="text-[9px] text-slate-400 mt-0.5">+{(row.passengerCount || 1) - 1} anggota keluarga</p>
                                        )}
                                    </div>
                                </div>

                                <div className="mt-3 flex items-center justify-end gap-1.5">
                                    {(row.status === 'Approved' || row.status === 'Disetujui - Menunggu Armada') && (
                                        <button onClick={() => setChangingArmadaRegistrant(row)} className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-black text-emerald-600 bg-emerald-50 rounded-lg hover:bg-emerald-100 transition-all">
                                            <Shuffle size={12} /> Ganti
                                        </button>
                                    )}
                                    <button onClick={() => setDetailModalId(row.id)} className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-black text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-all">
                                        <Eye size={12} /> Detail
                                    </button>
                                    <button onClick={() => setEditRegistrant(row)} className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-black text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-all">
                                        <Edit size={12} /> Edit
                                    </button>
                                    <button onClick={() => { setDeletingId(row.id); setDeletingName(row.nama); }} className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-black text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-all">
                                        <Trash2 size={12} /> Hapus
                                    </button>
                                </div>
                            </motion.div>
                        ))
                    )
                }
            </div >

            {/* ── PAGINATION ── */}
            < div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50/30 flex items-center justify-between" >
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">
                    Hal. {currentPage} / {totalPages || 1}
                    <span className="ml-2 text-slate-300">({totalRegistrants} total)</span>
                </span>
                <div className="flex gap-2">
                    <button
                        disabled={currentPage <= 1 || loading}
                        onClick={() => handlePageChange(currentPage - 1)}
                        className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-30 transition-all shadow-sm"
                    >
                        <ChevronLeft size={18} />
                    </button>
                    {/* Page numbers */}
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        const pageNum = Math.max(1, Math.min(currentPage - 2, totalPages - 4)) + i;
                        if (pageNum > totalPages) return null;
                        return (
                            <button
                                key={pageNum}
                                onClick={() => handlePageChange(pageNum)}
                                disabled={loading}
                                className={`w-9 h-9 rounded-xl text-xs font-black transition-all ${pageNum === currentPage ? 'bg-slate-900 text-white shadow-md' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                            >
                                {pageNum}
                            </button>
                        );
                    })}
                    <button
                        disabled={currentPage >= totalPages || loading}
                        onClick={() => handlePageChange(currentPage + 1)}
                        className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-30 transition-all shadow-sm"
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>
            </div >

            {/* ── MODALS ── */}
            <AnimatePresence>
                {detailModalId && <RegistrantDetailModal key="detail-modal" registrantId={detailModalId} onClose={() => setDetailModalId(null)} />}
                {editRegistrant && <RegistrantFormModal key="edit-modal" registrant={editRegistrant} onClose={() => setEditRegistrant(null)} onSuccess={() => { setEditRegistrant(null); handleRefresh(); }} />}
                <DeleteConfirmationModal
                    key="delete-single-modal"
                    isOpen={!!deletingId}
                    onClose={() => { setDeletingId(null); setDeletingName(''); }}
                    onConfirm={handleDelete}
                    title={deletingName}
                    description="Seluruh anggota keluarga dalam grup ini juga akan dihapus secara permanen."
                />
                <DeleteConfirmationModal
                    key="delete-all-modal"
                    isOpen={showDeleteAllConfirm}
                    onClose={() => setShowDeleteAllConfirm(false)}
                    onConfirm={handleDeleteAll}
                    title="Hapus SEMUA Data Pemudik"
                    description="Tindakan ini akan menghapus SELURUH data pendaftar, anggota keluarga, dan alokasi bus secara permanen. Tindakan ini tidak dapat dibatalkan!"
                />
                <ConfirmationModal
                    key="cancel-verification-modal"
                    isOpen={!!cancelVerificationId}
                    onClose={() => setCancelVerificationId(null)}
                    onConfirm={handleRevokeVerification}
                    title="Batalkan Verifikasi?"
                    description="Status pendaftar akan kembali menjadi 'Pending'. Slot kursi yang digunakan akan dibebaskan kembali."
                    confirmLabel="Ya, Batalkan"
                    variant="warning"
                />
                <ConfirmationModal
                    key="sync-quota-modal"
                    isOpen={showSyncConfirm}
                    onClose={() => setShowSyncConfirm(false)}
                    onConfirm={handleSyncQuota}
                    title="Sinkronkan Kapasitas?"
                    description="Sistem akan menghitung ulang jumlah pendaftar di database dan menyesuaikan kapasitas terpakai pada setiap rute. Ini akan memperbaiki data yang tidak sinkron."
                    confirmLabel="Ya, Sinkronkan"
                    variant="info"
                    isLoading={isSyncing}
                />
                {changingArmadaRegistrant && (
                    <ChangeArmadaModal
                        key={`change-armada-modal-${changingArmadaRegistrant.id}`}
                        registrant={changingArmadaRegistrant}
                        onClose={() => setChangingArmadaRegistrant(null)}
                        onSuccess={() => {
                            setChangingArmadaRegistrant(null);
                            handleRefresh();
                        }}
                    />
                )}
            </AnimatePresence >
        </div >
    );
}
