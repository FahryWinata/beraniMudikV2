'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
    ArrowRight, Edit, Trash2, Check, ChevronDown, Plus, MapPin,
    Bus, Ship, Search, Filter, Users, Zap,
    AlertCircle, CheckCircle, RefreshCw, X, Route, Navigation, Calendar,
    ChevronLeft, ChevronRight, Printer, RotateCcw, Download
} from "lucide-react";
import { getEventsAdmin } from '@/actions/quota';
import { getLocations, getRoutes, upsertRoute, deleteRoute, getTransportGroups, toggleRouteStatus, getRouteRegistrants, syncRouteQuota } from '@/actions/route';
import { getBuses } from '@/actions/bus';
import ConfirmationModal from './ConfirmationModal';
import TripLineManager from './TripLineManager';
import ManifestFilterModal from './ManifestFilterModal';
import EventSelector from './EventSelector';
import RoutePassengersModal from './RoutePassengersModal';
import RouteFleetModal from './RouteFleetModal';
import { useToast } from './ToastProvider';

interface Bus {
    id: number;
    name: string;
    nopol: string;
    seats: number;
    transportGroupId: number;
}

export default function RouteManager() {
    const toast = useToast();
    const [events, setEvents] = useState<any[]>([]);
    const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
    const [locations, setLocations] = useState<any[]>([]);
    const [routes, setRoutes] = useState<any[]>([]);
    const [transportGroups, setTransportGroups] = useState<any[]>([]);
    const [buses, setBuses] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [showRouteModal, setShowRouteModal] = useState(false);
    const [editingRoute, setEditingRoute] = useState<any>(null);
    const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [viewingFleetRoute, setViewingFleetRoute] = useState<any | null>(null);
    const [actionConfirmation, setActionConfirmation] = useState<{
        type: 'delete' | 'toggle';
        id: number;
        routeIds?: number[];
        isActive?: boolean; // For toggle
        title: string;
        description: string;
        variant: 'danger' | 'warning' | 'info';
    } | null>(null);
    const [alertModal, setAlertModal] = useState<{
        isOpen: boolean;
        title: string;
        description: string;
        variant: 'danger' | 'warning' | 'info' | 'success';
        confirmLabel?: string;
        cancelLabel?: string;
        showCancel?: boolean;
        onConfirm?: () => Promise<void> | void;
    } | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState('ALL');
    const [activeTab, setActiveTab] = useState<'routes' | 'triplines'>('routes');
    const [currentPage, setCurrentPage] = useState(1);
    const [isPrinting, setIsPrinting] = useState(false);
    const [isPrintingManifest, setIsPrintingManifest] = useState(false);
    const [showManifestFilterModal, setShowManifestFilterModal] = useState(false);
    const [selectedRoutesForManifest, setSelectedRoutesForManifest] = useState<any[]>([]);
    const [showSyncConfirm, setShowSyncConfirm] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [viewPassengersRoute, setViewPassengersRoute] = useState<any | null>(null);
    const [originFilter, setOriginFilter] = useState('ALL');
    const [destinationFilter, setDestinationFilter] = useState('ALL');
    const [armadaFilter, setArmadaFilter] = useState('ALL');
    const itemsPerPage = 10;

    const loadData = async (silent: boolean | React.MouseEvent = false) => {
        const isSilent = typeof silent === 'boolean' ? silent : false;
        if (!isSilent) setIsLoading(true);
        const [eventsData, gps, busesData] = await Promise.all([
            getEventsAdmin(),
            getTransportGroups(),
            getBuses()
        ]);
        setEvents(eventsData);
        setTransportGroups(gps);
        setBuses(busesData);

        let eventToFetch = selectedEventId;
        if (!eventToFetch) {
            const active = eventsData.find((e: any) => e.isActive);
            if (active) eventToFetch = active.id;
            else if (eventsData.length > 0) eventToFetch = eventsData[0].id;
        }

        if (eventToFetch) {
            if (!selectedEventId) setSelectedEventId(eventToFetch);
            const [locs, rts] = await Promise.all([
                getLocations(),
                getRoutes(eventToFetch)
            ]);
            setLocations(locs.filter((l: any) => l.eventId === eventToFetch));
            setRoutes(rts);
        }
        if (!isSilent) setIsLoading(false);
    };

    useEffect(() => { loadData(); }, []);

    useEffect(() => {
        if (!selectedEventId) return;
        const fetchDetails = async () => {
            const locs = await getLocations();
            setLocations(locs.filter((l: any) => l.eventId === selectedEventId));
            const rts = await getRoutes(selectedEventId);
            setRoutes(rts);
        };
        fetchDetails();
        setCurrentPage(1);
    }, [selectedEventId]);

    useEffect(() => {
        if (editingRoute) setSelectedGroupId(editingRoute.transportGroupId);
        else setSelectedGroupId(null);
    }, [editingRoute, showRouteModal]);

    const executeSaveRoute = async (data: any) => {
        setIsSaving(true);
        try {
            const res = editingRoute
                ? await upsertRoute({ ...data, id: editingRoute.id })
                : await upsertRoute(data);

            if (!res?.success) {
                setAlertModal({
                    isOpen: true,
                    title: 'Gagal Menyimpan Rute',
                    description: res?.message || 'Terjadi kesalahan saat menyimpan rute.',
                    variant: 'danger',
                    confirmLabel: 'Tutup',
                    showCancel: false,
                    onConfirm: () => setAlertModal(null)
                });
                return;
            }

            setEditingRoute(null);
            setShowRouteModal(false);
            if (selectedEventId) {
                const rts = await getRoutes(selectedEventId);
                setRoutes(rts);
            }
        } catch (e) {
            console.error(e);
            setAlertModal({
                isOpen: true,
                title: 'Kesalahan Sistem',
                description: 'Gagal menghubungi server saat menyimpan rute.',
                variant: 'danger',
                confirmLabel: 'Tutup',
                showCancel: false,
                onConfirm: () => setAlertModal(null)
            });
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveRoute = async (formData: FormData) => {
        if (!selectedEventId || isSaving) return;

        const originId = Number(formData.get('originId'));
        const destinationId = Number(formData.get('destinationId'));
        const transportGroupIdRaw = formData.get('transportGroupId');
        const busIdStr = formData.get('busId');
        const busId = busIdStr ? Number(busIdStr) : null;
        const busIds = formData.getAll('busIds').map(id => Number(id));
        // Combine separate date + time inputs into a single Date
        const dateStr = formData.get('departureDate') as string;
        const timeStr = formData.get('departureTime') as string;
        const departureDate = (dateStr && timeStr) ? new Date(`${dateStr}T${timeStr}`) : dateStr ? new Date(dateStr) : null;
        const departurePoint = (formData.get('departurePoint') as string)?.trim() || null;

        if (!originId || !destinationId || !departureDate || !departurePoint) {
            setAlertModal({
                isOpen: true,
                title: 'Data Belum Lengkap',
                description: 'Kota Asal, Kota Tujuan, Titik Keberangkatan, serta Tanggal & Jam Keberangkatan wajib diisi sebelum menyimpan rute.',
                variant: 'warning',
                confirmLabel: 'Lengkapi Data',
                showCancel: false,
                onConfirm: () => setAlertModal(null)
            });
            return;
        }

        if (!editingRoute && busIds.length === 0) {
            setAlertModal({
                isOpen: true,
                title: 'Pilih Unit Bus',
                description: 'Rute baru tidak dapat disimpan tanpa armada. Silakan pilih minimal satu unit bus yang ditugaskan.',
                variant: 'warning',
                confirmLabel: 'Pilih Bus',
                showCancel: false,
                onConfirm: () => setAlertModal(null)
            });
            return;
        }

        // Temukan transportGroupId dari bus yang dipilih atau fallback
        const firstBus = buses.find(b => busIds.includes(b.id) || b.id === busId);
        const transportGroupId = firstBus?.transportGroupId || (transportGroupIdRaw ? Number(transportGroupIdRaw) : (transportGroups[0]?.id || 1));

        const data = {
            originId, destinationId, transportGroupId,
            capacityTotal: 0, price: 0, duration: 0,
            departureDate, departurePoint, isActive: true,
            eventId: selectedEventId,
            busId: busId || undefined,
            busIds: busIds.length > 0 ? busIds : undefined
        };

        if (editingRoute) {
            const currentPassengers = editingRoute.capacityUsed || 0;
            const oldBusId = editingRoute.busId;

            // 1. Cek jika bus dikosongkan padahal ada penumpang terdaftar
            if (currentPassengers > 0 && busIds.length === 0) {
                setAlertModal({
                    isOpen: true,
                    title: 'Tidak Dapat Mengosongkan Bus',
                    description: `Rute ini telah memiliki ${currentPassengers} pemudik terdaftar!\n\nAnda tidak dapat mengosongkan unit bus tanpa memilih bus pengganti yang mencukupi.`,
                    variant: 'danger',
                    confirmLabel: 'Mengerti',
                    showCancel: false,
                    onConfirm: () => setAlertModal(null)
                });
                return;
            }

            // 2. Cek jika bus lama di-uncheck dan diganti bus baru
            const isOldBusKept = oldBusId && busIds.includes(oldBusId);
            if (!isOldBusKept && oldBusId && currentPassengers > 0) {
                const replacementBusId = busIds[0];
                const replacementBus = buses.find(b => b.id === replacementBusId);
                const oldBus = buses.find(b => b.id === oldBusId);

                if (!replacementBus) {
                    setAlertModal({
                        isOpen: true,
                        title: 'Pilih Unit Pengganti',
                        description: `Rute ini memiliki ${currentPassengers} pemudik terdaftar. Silakan pilih minimal 1 unit bus pengganti!`,
                        variant: 'warning',
                        confirmLabel: 'Pilih Bus',
                        showCancel: false,
                        onConfirm: () => setAlertModal(null)
                    });
                    return;
                }

                if (replacementBus.seats < currentPassengers) {
                    setAlertModal({
                        isOpen: true,
                        title: 'Kapasitas Tidak Cukup',
                        description: `Unit pengganti ${replacementBus.nopol} (${replacementBus.name}) hanya berkapasitas ${replacementBus.seats} kursi.\n\nSedangkan rute ini sudah memiliki ${currentPassengers} pemudik terdaftar.\n\nSilakan pilih unit bus dengan kapasitas minimal ${currentPassengers} kursi!`,
                        variant: 'danger',
                        confirmLabel: 'Pilih Unit Lain',
                        showCancel: false,
                        onConfirm: () => setAlertModal(null)
                    });
                    return;
                }

                // Munculkan Popup Modal Konfirmasi Pengalihan Pemudik (Warning / Accent Kuning)
                setAlertModal({
                    isOpen: true,
                    title: 'Konfirmasi Pengalihan Pemudik',
                    description:
                        `• Unit sebelumnya: ${oldBus?.nopol || 'Bus Lama'} (${currentPassengers} pemudik terdaftar)\n` +
                        `• Unit pengganti: ${replacementBus.nopol} (${replacementBus.name} - ${replacementBus.seats} kursi)\n\n` +
                        `Sistem akan memindahkan seluruh ${currentPassengers} pemudik ke unit baru secara otomatis.\n\n` +
                        `Apakah Anda yakin ingin melanjutkan penggantian armada?`,
                    variant: 'warning',
                    confirmLabel: 'Ya, Alihkan & Simpan',
                    cancelLabel: 'Batal',
                    showCancel: true,
                    onConfirm: async () => {
                        setAlertModal(null);
                        await executeSaveRoute(data);
                    }
                });
                return;
            }
        }

        // Simpan langsung jika tidak perlu konfirmasi pengalihan
        await executeSaveRoute(data);
    };

    const handleDeleteRoute = async (routeIdOrIds: number | number[]) => {
        if (!selectedEventId) return;
        const ids = Array.isArray(routeIdOrIds) ? routeIdOrIds : [routeIdOrIds];
        let hasError = false;
        let errorMessage = '';

        for (const id of ids) {
            const res = await deleteRoute(id);
            if (!res?.success) {
                hasError = true;
                errorMessage = res?.message || 'Gagal menghapus rute.';
                break;
            }
        }

        if (hasError) {
            setAlertModal({
                isOpen: true,
                title: 'Gagal Menghapus Rute',
                description: errorMessage,
                variant: 'danger',
                confirmLabel: 'Tutup',
                showCancel: false,
                onConfirm: () => setAlertModal(null)
            });
        }

        const rts = await getRoutes(selectedEventId);
        setRoutes(rts);
    };

    const handleToggleRoute = async (routeIdOrIds: number | number[], isActive: boolean) => {
        if (!selectedEventId) return;
        const ids = Array.isArray(routeIdOrIds) ? routeIdOrIds : [routeIdOrIds];
        await Promise.all(ids.map(id => toggleRouteStatus(id, isActive)));
        const rts = await getRoutes(selectedEventId);
        setRoutes(rts);
    };

    const handleSyncQuota = async () => {
        setIsSyncing(true);
        try {
            const { syncRouteQuota } = await import('@/actions/route');
            const result = await syncRouteQuota();
            if (result.success) {
                // Refresh local data
                if (selectedEventId) {
                    const rts = await getRoutes(selectedEventId);
                    setRoutes(rts);
                }
                toast.success('Sinkronisasi Berhasil', 'Kapasitas rute telah diperbarui.');
            } else {
                toast.error('Sinkronisasi Gagal', result.message || 'Gagal melakukan sinkronisasi.');
            }
        } catch (err) {
            console.error(err);
            toast.error('Kesalahan Sistem', 'Terjadi kesalahan saat memproses sinkronisasi.');
        } finally {
            setIsSyncing(false);
            setShowSyncConfirm(false);
        }
    };

    const assignedBusIds = new Set(routes.map((r: any) => r.busId).filter(Boolean));
    const allAvailableBuses = buses.filter((b: any) => !assignedBusIds.has(b.id) || b.id === editingRoute?.busId);
    const availableBuses = buses
        .filter((b: any) => b.transportGroupId === selectedGroupId)
        .filter((b: any) => !assignedBusIds.has(b.id) || b.id === editingRoute?.busId);

    const passengerCountsMap = useMemo(() => {
        const map: Record<number, number> = {};
        routes.forEach((r: any) => {
            if (r.busId && r.capacityUsed > 0) {
                map[r.busId] = (map[r.busId] || 0) + r.capacityUsed;
            }
        });
        return map;
    }, [routes]);

    const origins = useMemo(() => locations.filter((l: any) => l.region === 'ORIGIN'), [locations]);
    const destinations = useMemo(() => locations.filter((l: any) => l.region !== 'ORIGIN'), [locations]);

    const filteredRoutes = useMemo(() => {
        const filtered = routes.filter(r => {
            const matchSearch = !searchTerm ||
                r.origin?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                r.destination?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                r.transportGroup?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                r.bus?.nopol?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                r.departurePoint?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchType = typeFilter === 'ALL' || r.transportGroup?.type === typeFilter;
            const matchOrigin = originFilter === 'ALL' || r.originId === Number(originFilter);
            const matchDest = destinationFilter === 'ALL' || r.destinationId === Number(destinationFilter);
            const matchArmada = armadaFilter === 'ALL' || r.transportGroupId === Number(armadaFilter);

            return matchSearch && matchType && matchOrigin && matchDest && matchArmada;
        });
        return filtered;
    }, [routes, searchTerm, typeFilter, originFilter, destinationFilter, armadaFilter]);

    // Pengelompokan rute menjadi 1 entitas rute logis jika asal, tujuan, waktu, dan titik kumpulnya sama
    const groupedRoutes = useMemo(() => {
        const map = new Map<string, any>();

        for (const r of filteredRoutes) {
            const dateKey = r.departureDate ? new Date(r.departureDate).toISOString() : 'no-date';
            const pointKey = (r.departurePoint || '').trim().toLowerCase();
            const groupKey = `${r.eventId}_${r.originId}_${r.destinationId}_${dateKey}_${pointKey}`;

            if (!map.has(groupKey)) {
                map.set(groupKey, {
                    id: r.id, // Primary route id
                    groupKey,
                    originId: r.originId,
                    destinationId: r.destinationId,
                    origin: r.origin,
                    destination: r.destination,
                    departureDate: r.departureDate,
                    departurePoint: r.departurePoint,
                    eventId: r.eventId,
                    transportGroupId: r.transportGroupId,
                    transportGroup: r.transportGroup,
                    capacityTotal: 0,
                    capacityUsed: 0,
                    isActive: false,
                    isShip: r.transportGroup?.type === 'SHIP',
                    routes: [],
                    buses: [],
                    busIds: []
                });
            }

            const group = map.get(groupKey);
            group.routes.push(r);
            group.capacityTotal += (r.capacityTotal || 0);
            group.capacityUsed += (r.capacityUsed || 0);
            if (r.isActive) group.isActive = true;

            if (r.bus) {
                if (!group.busIds.includes(r.bus.id)) {
                    group.buses.push({
                        ...r.bus,
                        routeId: r.id,
                        capacityUsed: r.capacityUsed || 0,
                        capacityTotal: r.capacityTotal || r.bus.seats || 0,
                        isActive: r.isActive,
                        transportGroup: r.transportGroup || r.bus.armada || r.bus.transportGroup
                    });
                    group.busIds.push(r.bus.id);
                }
            }
        }

        return Array.from(map.values());
    }, [filteredRoutes]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, typeFilter, originFilter, destinationFilter, armadaFilter]);

    const totalPages = Math.ceil(groupedRoutes.length / itemsPerPage);

    const paginatedRoutes = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return groupedRoutes.slice(start, start + itemsPerPage);
    }, [groupedRoutes, currentPage]);

    const handlePrintManifest = async (routesToPrint: any[], format: 'pdf' | 'xlsx') => {
        if (routesToPrint.length === 0) return alert('Tidak ada data rute untuk dicetak.');
        setIsPrintingManifest(true);
        try {
            // Auto sync and repair orphans before exporting manifest
            try {
                await syncRouteQuota();
            } catch (e) {
                console.warn('Sync quota warning:', e);
            }

            if (format === 'pdf') {
                const { jsPDF } = await import('jspdf');
                const autoTable = (await import('jspdf-autotable')).default;
                const doc = new jsPDF('p', 'mm', 'a4');

                for (let i = 0; i < routesToPrint.length; i++) {
                    const r = routesToPrint[i];
                    const registrants = await getRouteRegistrants(r.id);

                    if (i > 0) doc.addPage();

                    // Header BG
                    doc.setFillColor(248, 250, 252);
                    doc.rect(0, 0, 210, 52, 'F');

                    doc.setFontSize(16);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(30, 41, 59);
                    doc.text('MANIFEST PENUMPANG - BERANI MUDIK 2026', 105, 18, { align: 'center' });

                    doc.setFontSize(9);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(100, 116, 139);
                    doc.text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 105, 24, { align: 'center' });

                    // Divider
                    doc.setDrawColor(226, 232, 240);
                    doc.line(14, 30, 196, 30);

                    // Route Info
                    doc.setFontSize(11);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(30, 41, 59);
                    doc.text(`${(r.origin?.name || '').toUpperCase()}  -  ${(r.destination?.name || '').toUpperCase()}`, 14, 38);

                    // Armada Info with Wrapping
                    doc.setFontSize(9);
                    doc.setFont('helvetica', 'normal');
                    const armadaText = `Armada: ${r.transportGroup?.name} (${r.bus?.name || '-'})`;
                    const wrappedArmada = doc.splitTextToSize(armadaText, 65);
                    doc.text(wrappedArmada, 135, 38);

                    doc.setTextColor(71, 85, 105);
                    const departureTime = r.departureDate ? new Date(r.departureDate).toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
                    doc.text(`Jadwal: ${departureTime} WITA`, 14, 44);

                    const platText = `No. Plat: ${r.bus?.nopol || '-'}`;
                    doc.text(platText, 135, 48);

                    const pointText = `Titik Kumpul: ${r.departurePoint || '-'}`;
                    const wrappedPoint = doc.splitTextToSize(pointText, 115);
                    doc.text(wrappedPoint, 14, 49);

                    // Group passengers
                    const groups: { [key: string]: any[] } = {};
                    registrants.forEach((reg: any) => {
                        const code = reg.bookingCode || 'NO-CODE';
                        if (!groups[code]) groups[code] = [];
                        groups[code].push(reg);
                    });

                    const tableBody: any[] = [];
                    let counter = 1;
                    Object.values(groups).forEach((members: any[]) => {
                        members.forEach((m, mIdx) => {
                            tableBody.push([
                                mIdx === 0 ? counter++ : '',
                                m.nama,
                                m.nik,
                                m.bookingCode,
                                m.hubungan === 'Kepala Keluarga' ? 'Utama' : (m.hubungan || (m.parentId ? 'Anggota' : 'Utama')),
                                m.seatNumber || '---'
                            ]);
                        });
                    });

                    autoTable(doc, {
                        startY: 58,
                        head: [['NO.', 'NAMA PENUMPANG', 'NIK', 'KODE BOOKING', 'HUBUNGAN', 'KURSI']],
                        body: tableBody,
                        theme: 'grid',
                        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8, fontStyle: 'bold', halign: 'center' },
                        columnStyles: {
                            0: { cellWidth: 10, halign: 'center' },
                            1: { fontStyle: 'bold' },
                            2: { fontStyle: 'normal' },
                            3: { cellWidth: 30, halign: 'center' },
                            5: { cellWidth: 20, halign: 'center', fontStyle: 'bold' }
                        },
                        styles: { fontSize: 8, cellPadding: 2.5 },
                        margin: { top: 20 },
                        didDrawPage: (data) => {
                            doc.setFontSize(7);
                            doc.setTextColor(148, 163, 184);
                            doc.text(`Manifest Online - Berani Mudik 2026 | Halaman ${(doc as any).internal.getNumberOfPages()}`, 105, 285, { align: 'center' });
                        }
                    });
                }

                const fileName = routesToPrint.length === 1
                    ? `Manifest-${routesToPrint[0].bus?.nopol || 'Bus'}-${new Date().toISOString().slice(0, 10)}.pdf`
                    : `Manifest-Gabungan-${new Date().toISOString().slice(0, 10)}.pdf`;

                doc.save(fileName);
            } else if (format === 'xlsx') {
                const ExcelJS = await import('exceljs');
                const workbook = new ExcelJS.Workbook();

                for (const r of routesToPrint) {
                    const registrants = await getRouteRegistrants(r.id);
                    const sheetName = (r.bus?.nopol || `Route-${r.id}`).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 31);
                    const sheet = workbook.addWorksheet(sheetName);

                    // Header styling
                    sheet.mergeCells('A1:F1');
                    const titleRow = sheet.getCell('A1');
                    titleRow.value = `MANIFEST PENUMPANG - ${r.origin?.name} TO ${r.destination?.name}`;
                    titleRow.font = { bold: true, size: 14 };
                    titleRow.alignment = { horizontal: 'center' };

                    sheet.addRow([`Armada: ${r.transportGroup?.name} (${r.bus?.name || '-'})`, '', '', `Plat: ${r.bus?.nopol || '-'}`]);
                    sheet.addRow([`Jadwal: ${r.departureDate ? new Date(r.departureDate).toLocaleString() : '-'}`, '', '', `Titik Kumpul: ${r.departurePoint || '-'}`]);
                    sheet.addRow([]); // Blank spacer

                    const tableHeader = ['NO.', 'NAMA PENUMPANG', 'NIK', 'KODE BOOKING', 'HUBUNGAN', 'KURSI'];
                    sheet.addRow(tableHeader);

                    // Style table header
                    const headerRow = sheet.getRow(5);
                    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
                    headerRow.eachCell(cell => {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
                        cell.alignment = { horizontal: 'center' };
                    });

                    // Group passengers
                    const groups: { [key: string]: any[] } = {};
                    registrants.forEach((reg: any) => {
                        const code = reg.bookingCode || 'NO-CODE';
                        if (!groups[code]) groups[code] = [];
                        groups[code].push(reg);
                    });

                    let counter = 1;
                    Object.values(groups).forEach((members: any[]) => {
                        members.forEach((m, mIdx) => {
                            const row = sheet.addRow([
                                mIdx === 0 ? counter++ : '',
                                m.nama,
                                m.nik,
                                m.bookingCode,
                                m.hubungan === 'Kepala Keluarga' ? 'Utama' : (m.hubungan || (m.parentId ? 'Anggota' : 'Utama')),
                                m.seatNumber || '---'
                            ]);
                            if (mIdx === 0) row.getCell(1).font = { bold: true };
                        });
                    });

                    // Auto-filter and column widths
                    sheet.columns.forEach((col, idx) => {
                        col.width = idx === 1 ? 30 : idx === 2 ? 20 : 15;
                    });
                }

                const buffer = await workbook.xlsx.writeBuffer();
                const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `Manifest-Mudik-${new Date().toISOString().slice(0, 10)}.xlsx`;
                a.click();
            }
        } catch (err) {
            console.error(err);
            alert('Gagal mengekspor Manifest.');
        } finally {
            setIsPrintingManifest(false);
        }
    };

    const handleGenerateManifest = (routes: any[], format: 'pdf' | 'xlsx') => {
        setSelectedRoutesForManifest(routes);
        handlePrintManifest(routes, format);
        setShowManifestFilterModal(false);
    };

    const handlePrintPDF = async () => {
        if (filteredRoutes.length === 0) return alert('Tidak ada data rute untuk dicetak.');
        setIsPrinting(true);
        try {
            const { jsPDF } = await import('jspdf');
            const autoTable = (await import('jspdf-autotable')).default;
            const doc = new jsPDF('l', 'mm', 'a4');

            // Header PDF
            doc.setFontSize(18);
            doc.text('LAPORAN DAFTAR RUTE PERJALANAN', 14, 20);
            doc.setFontSize(11);
            doc.text(`Event: ${selectedEvent?.name || '-'}`, 14, 28);
            doc.text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 14, 34);

            const tableBody = filteredRoutes.map((r, index) => [
                index + 1,
                `${r.origin?.name} - ${r.destination?.name}`,
                r.departurePoint || '-',
                `${r.transportGroup?.name}${r.bus ? ` - ${r.bus.name} (${r.bus.nopol})` : ''}`,
                r.departureDate ? `${new Date(r.departureDate).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} ${new Date(r.departureDate).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : '-',
                `${r.capacityUsed}/${r.capacityTotal}`,
                r.isActive ? 'AKTIF' : 'NONAKTIF'
            ]);

            autoTable(doc, {
                startY: 40,
                head: [['NO.', 'RUTE (ASAL - TUJUAN)', 'TITIK KUMPUL', 'ARMADA / PLAT', 'WAKTU KEBERANGKATAN', 'KUOTA', 'STATUS']],
                body: tableBody,
                theme: 'grid',
                headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 9, fontStyle: 'bold' },
                styles: { fontSize: 8, cellPadding: 2 }
            });

            doc.save(`Daftar-Rute-Mudik-${new Date().toISOString().slice(0, 10)}.pdf`);
        } catch (err) {
            console.error(err);
            alert('Gagal mencetak PDF.');
        } finally {
            setIsPrinting(false);
        }
    };

    const stats = useMemo(() => {
        const totalCapacity = routes.reduce((s, r) => s + (r.capacityTotal || 0), 0);
        const totalUsed = routes.reduce((s, r) => s + (r.capacityUsed || 0), 0);
        const busRoutes = routes.filter(r => r.transportGroup?.type === 'BUS').length;
        const shipRoutes = routes.filter(r => r.transportGroup?.type === 'SHIP').length;
        return { totalCapacity, totalUsed, busRoutes, shipRoutes };
    }, [routes]);

    const handleResetFilters = () => {
        setSearchTerm('');
        setTypeFilter('ALL');
        setOriginFilter('ALL');
        setDestinationFilter('ALL');
        setArmadaFilter('ALL');
        setCurrentPage(1);
    };

    const selectedEvent = events.find(e => e.id === selectedEventId);

    return (
        <div className="space-y-6">
            {/* Standard EventSelector — same as Lokasi page */}
            <EventSelector
                events={events}
                selectedId={selectedEventId}
                onSelect={setSelectedEventId}
            />

            {selectedEventId && (
                <>
                    {/* Stats Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-blue-50 rounded-xl"><Route size={18} className="text-blue-600" /></div>
                                <div>
                                    <div className="text-2xl font-black text-slate-900">{routes.length}</div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Rute</div>
                                </div>
                            </div>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-indigo-50 rounded-xl"><Bus size={18} className="text-indigo-600" /></div>
                                <div>
                                    <div className="text-2xl font-black text-slate-900">{stats.busRoutes}</div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Rute Bus</div>
                                </div>
                            </div>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-cyan-50 rounded-xl"><Ship size={18} className="text-cyan-600" /></div>
                                <div>
                                    <div className="text-2xl font-black text-slate-900">{stats.shipRoutes}</div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Rute Kapal</div>
                                </div>
                            </div>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-green-50 rounded-xl"><Users size={18} className="text-green-600" /></div>
                                <div>
                                    <div className="text-2xl font-black text-slate-900">
                                        {stats.totalUsed}<span className="text-sm text-slate-400 font-bold">/{stats.totalCapacity}</span>
                                    </div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Terisi</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Tabs */}
                    <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
                        <button
                            onClick={() => setActiveTab('routes')}
                            className={`px-5 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'routes' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            Rute Perjalanan
                        </button>
                        <button
                            onClick={() => setActiveTab('triplines')}
                            className={`px-5 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'triplines' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            Koridor / Trip Line
                        </button>
                    </div>

                    {activeTab === 'routes' && (
                        <div className="space-y-4">
                            {/* Toolbar */}
                            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                                <div className="flex flex-wrap gap-2 flex-1">
                                    <div className="relative flex-1 min-w-[200px]">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                                        <input
                                            type="text"
                                            placeholder="Cari rute, armada, plat, terminal..."
                                            value={searchTerm}
                                            onChange={e => setSearchTerm(e.target.value)}
                                            className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                        />
                                    </div>
                                    <div className="relative">
                                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                        <select
                                            value={typeFilter}
                                            onChange={e => setTypeFilter(e.target.value)}
                                            className="pl-9 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none appearance-none cursor-pointer font-bold text-slate-700 hover:border-blue-300 transition-colors"
                                        >
                                            <option value="ALL">Tipe</option>
                                            <option value="BUS">Bus Darat</option>
                                            <option value="SHIP">Kapal Laut</option>
                                        </select>
                                        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={12} />
                                    </div>

                                    {/* Origin Search/Filter */}
                                    <div className="relative">
                                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                        <select
                                            value={originFilter}
                                            onChange={e => setOriginFilter(e.target.value)}
                                            className="pl-9 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none appearance-none cursor-pointer font-bold text-slate-700 hover:border-blue-300 transition-colors"
                                        >
                                            <option value="ALL">Asal</option>
                                            {origins.map(loc => (
                                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                                            ))}
                                        </select>
                                        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={12} />
                                    </div>

                                    {/* Destination Filter */}
                                    <div className="relative">
                                        <Navigation className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                        <select
                                            value={destinationFilter}
                                            onChange={e => setDestinationFilter(e.target.value)}
                                            className="pl-9 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none appearance-none cursor-pointer font-bold text-slate-700 hover:border-blue-300 transition-colors"
                                        >
                                            <option value="ALL">Tujuan</option>
                                            {destinations.map(loc => (
                                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                                            ))}
                                        </select>
                                        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={12} />
                                    </div>

                                    {/* Armada Filter */}
                                    <div className="relative">
                                        <Bus className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                        <select
                                            value={armadaFilter}
                                            onChange={e => setArmadaFilter(e.target.value)}
                                            className="pl-9 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none appearance-none cursor-pointer font-bold text-slate-700 hover:border-blue-300 transition-colors"
                                        >
                                            <option value="ALL">Armada</option>
                                            {transportGroups.map(gp => (
                                                <option key={gp.id} value={gp.id}>{gp.name}</option>
                                            ))}
                                        </select>
                                        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={12} />
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={handleResetFilters}
                                        className="p-2.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors border border-slate-200 bg-white"
                                        title="Reset Filter"
                                    >
                                        <RefreshCw size={16} />
                                    </button>
                                    <button
                                        onClick={handlePrintPDF}
                                        disabled={isPrinting || filteredRoutes.length === 0}
                                        className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors border border-slate-200 bg-white"
                                        title="Cetak Ringkasan"
                                    >
                                        <Printer size={16} className={isPrinting ? 'animate-pulse' : ''} />
                                    </button>
                                    <button
                                        onClick={() => setShowManifestFilterModal(true)}
                                        disabled={isPrintingManifest || filteredRoutes.length === 0}
                                        className="p-2.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors border border-slate-200 bg-white"
                                        title={`Cetak Manifest (${filteredRoutes.length} Rute)`}
                                    >
                                        <Users size={16} className={isPrintingManifest ? 'animate-pulse' : ''} />
                                    </button>
                                    <button
                                        onClick={() => setShowSyncConfirm(true)}
                                        disabled={isLoading || isSyncing}
                                        className="p-2.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors border border-slate-200 bg-white"
                                        title="Sinkronkan Kapasitas"
                                    >
                                        <RotateCcw size={16} className={isLoading || isSyncing ? 'animate-spin' : ''} />
                                    </button>
                                    <button
                                        onClick={() => { setEditingRoute(null); setShowRouteModal(true); }}
                                        className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-600/20 transition-all flex items-center gap-2 text-sm whitespace-nowrap"
                                    >
                                        <Plus size={18} /> Tambah Rute
                                    </button>
                                </div>
                            </div>

                            {/* Loading */}
                            {isLoading ? (
                                <div className="flex items-center justify-center py-16 text-slate-400">
                                    <RefreshCw size={24} className="animate-spin mr-2" /> Memuat data...
                                </div>
                            ) : filteredRoutes.length === 0 ? (
                                <div className="text-center py-16 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                                    <Route size={40} className="mx-auto text-slate-300 mb-3" />
                                    <p className="font-bold text-slate-500">
                                        {searchTerm || typeFilter !== 'ALL' ? 'Tidak ada rute yang sesuai filter.' : 'Belum ada rute. Tambahkan rute baru.'}
                                    </p>
                                    {!searchTerm && typeFilter === 'ALL' && (
                                        <button
                                            onClick={() => { setEditingRoute(null); setShowRouteModal(true); }}
                                            className="mt-4 bg-blue-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-blue-700 transition-all text-sm inline-flex items-center gap-2"
                                        >
                                            <Plus size={16} /> Tambah Rute Pertama
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {/* Desktop Table */}
                                    <div className="hidden md:block bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-sm">
                                                <thead className="bg-slate-50/80 border-b border-slate-100">
                                                    <tr>
                                                        <th className="px-5 py-3.5 font-black text-slate-400 uppercase tracking-widest text-[10px]">Asal - Tujuan</th>
                                                        <th className="px-5 py-3.5 font-black text-slate-400 uppercase tracking-widest text-[10px]">Titik Keberangkatan</th>
                                                        <th className="px-5 py-3.5 font-black text-slate-400 uppercase tracking-widest text-[10px]">Armada / Unit</th>
                                                        <th className="px-5 py-3.5 font-black text-slate-400 uppercase tracking-widest text-[10px]">Tgl & Waktu</th>
                                                        <th className="px-5 py-3.5 text-center font-black text-slate-400 uppercase tracking-widest text-[10px]">Kapasitas</th>
                                                        <th className="px-5 py-3.5 text-center font-black text-slate-400 uppercase tracking-widest text-[10px]">Status</th>
                                                        <th className="px-5 py-3.5 text-right font-black text-slate-400 uppercase tracking-widest text-[10px]">Aksi</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-50">
                                                    {paginatedRoutes.map(route => {
                                                        const isShip = route.transportGroup?.type === 'SHIP';
                                                        const fillPct = route.capacityTotal > 0 ? Math.min((route.capacityUsed / route.capacityTotal) * 100, 100) : 0;
                                                        const isFull = fillPct >= 100;
                                                        return (
                                                            <tr key={route.id} className="hover:bg-slate-50/50 transition-colors group">
                                                                <td className="px-5 py-4">
                                                                    <div className="flex items-center gap-2">
                                                                        <div className="flex flex-col">
                                                                            <span className="text-[10px] text-slate-400 font-bold uppercase">Dari</span>
                                                                            <span className="font-black text-slate-700 text-sm">{route.origin?.name}</span>
                                                                        </div>
                                                                        <ArrowRight size={14} className="text-blue-400 shrink-0" />
                                                                        <div className="flex flex-col">
                                                                            <span className="text-[10px] text-slate-400 font-bold uppercase">Ke</span>
                                                                            <span className="font-black text-slate-900 text-sm">{route.destination?.name}</span>
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                                <td className="px-5 py-4">
                                                                    {route.departurePoint ? (
                                                                        <div className="flex items-center gap-1.5">
                                                                            <Navigation size={13} className="text-green-500 shrink-0" />
                                                                            <span className="text-sm font-bold text-slate-700">{route.departurePoint}</span>
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-xs text-slate-300 italic">—</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-5 py-4">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setViewingFleetRoute(route)}
                                                                        className="group text-left p-2 -m-2 rounded-2xl hover:bg-blue-50/70 transition-all border border-transparent hover:border-blue-200 flex items-center gap-2.5 w-full max-w-[280px]"
                                                                        title="Klik untuk melihat detail armada & bus pada rute ini"
                                                                    >
                                                                        <div className={`p-2 rounded-xl shrink-0 transition-transform group-hover:scale-105 shadow-xs ${
                                                                            isShip ? 'bg-cyan-100 text-cyan-700' : 'bg-blue-100 text-blue-700'
                                                                        }`}>
                                                                            {isShip ? <Ship size={16} /> : <Bus size={16} />}
                                                                        </div>
                                                                        <div className="min-w-0 flex-1">
                                                                            {route.buses && route.buses.length > 0 ? (
                                                                                <>
                                                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                                                        <span className="font-black text-slate-900 text-sm">
                                                                                            {route.buses.length} Unit {isShip ? 'Kapal' : 'Bus'}
                                                                                        </span>
                                                                                        <span className="text-[10px] bg-slate-100 text-slate-700 font-extrabold px-1.5 py-0.5 rounded-md">
                                                                                            {Array.from(new Set(route.buses.map((b: any) => b.transportGroup?.name || b.armada?.name || 'PO'))).length} PO
                                                                                        </span>
                                                                                    </div>
                                                                                    <div className="text-[11px] text-slate-500 font-mono font-medium truncate mt-0.5">
                                                                                        {route.buses.map((b: any) => b.nopol).join(', ')}
                                                                                    </div>
                                                                                    <div className="text-[10px] text-blue-600 font-bold flex items-center gap-1 mt-0.5 group-hover:translate-x-0.5 transition-transform">
                                                                                        <span>Lihat detail armada</span>
                                                                                        <ChevronRight size={11} />
                                                                                    </div>
                                                                                </>
                                                                            ) : (
                                                                                <div>
                                                                                    <div className="font-bold text-slate-800 text-sm">{route.transportGroup?.name || 'Armada'}</div>
                                                                                    <div className="text-[11px] text-slate-400 italic">Belum ada unit</div>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </button>
                                                                </td>
                                                                <td className="px-5 py-4">
                                                                    {route.departureDate ? (
                                                                        <div className="flex flex-col">
                                                                            <span className="text-sm font-bold text-slate-700">
                                                                                {new Date(route.departureDate).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                                                                            </span>
                                                                            <span className="text-xs text-slate-400 font-medium">
                                                                                🕐 {new Date(route.departureDate).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WITA
                                                                            </span>
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-slate-300 text-xs italic">Belum diatur</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-5 py-4 text-center">
                                                                    <div className="flex flex-col items-center gap-1 min-w-[80px]">
                                                                        <span className="text-sm font-bold text-slate-700">
                                                                            {route.capacityUsed} <span className="text-slate-400 font-normal">/</span> {route.capacityTotal}
                                                                        </span>
                                                                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                                            <div
                                                                                className={`h-full rounded-full transition-all ${isFull ? 'bg-red-500' : fillPct > 70 ? 'bg-amber-500' : 'bg-green-500'}`}
                                                                                style={{ width: `${fillPct}%` }}
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                                <td className="px-5 py-4 text-center">
                                                                    <button
                                                                        onClick={() => setActionConfirmation({
                                                                            type: 'toggle',
                                                                            id: route.id,
                                                                            routeIds: route.routes.map((r: any) => r.id),
                                                                            isActive: !route.isActive,
                                                                            title: route.isActive ? 'Nonaktifkan Rute?' : 'Aktifkan Rute?',
                                                                            description: route.isActive
                                                                                ? 'Rute ini tidak akan muncul di form pendaftaran, namun data yang sudah ada tetap aman.'
                                                                                : 'Rute ini akan kembali muncul di form pendaftaran dan dapat dipilih oleh pemudik.',
                                                                            variant: route.isActive ? 'warning' : 'info'
                                                                        })}
                                                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${route.isActive ? 'bg-green-500' : 'bg-slate-200'}`}
                                                                    >
                                                                        <span
                                                                            className={`${route.isActive ? 'translate-x-6' : 'translate-x-1'
                                                                                } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                                                                        />
                                                                    </button>
                                                                    <div className="text-[10px] font-bold text-slate-400 mt-1 uppercase">
                                                                        {route.isActive ? 'Aktif' : 'Nonaktif'}
                                                                    </div>
                                                                </td>
                                                                <td className="px-5 py-4 text-right">
                                                                    <div className="flex justify-end gap-1 opacity-100 transition-opacity">
                                                                        <button
                                                                            onClick={() => handlePrintManifest(route.routes, 'pdf')}
                                                                            className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                                                            title="Cetak Manifest PDF"
                                                                        >
                                                                            <Printer size={15} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handlePrintManifest(route.routes, 'xlsx')}
                                                                            className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                                                            title="Export XLSX"
                                                                        >
                                                                            <Download size={15} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => {
                                                                                if (route.buses && route.buses.length > 1) {
                                                                                    setViewingFleetRoute(route);
                                                                                } else {
                                                                                    setViewPassengersRoute(route.routes[0] || route);
                                                                                }
                                                                            }}
                                                                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                                                            title="Lihat Daftar Pemudik"
                                                                        >
                                                                            <Users size={15} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => { setEditingRoute(route); setShowRouteModal(true); }}
                                                                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                                            title="Edit Rute & Armada"
                                                                        >
                                                                            <Edit size={15} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => {
                                                                                if (route.capacityUsed > 0) {
                                                                                    setAlertModal({
                                                                                        isOpen: true,
                                                                                        title: 'Tidak Dapat Menghapus Rute',
                                                                                        description: `Rute ini tidak dapat dihapus karena telah memiliki ${route.capacityUsed} pemudik terdaftar pada armadanya!`,
                                                                                        variant: 'danger',
                                                                                        confirmLabel: 'Mengerti',
                                                                                        showCancel: false,
                                                                                        onConfirm: () => setAlertModal(null)
                                                                                    });
                                                                                } else {
                                                                                    setActionConfirmation({
                                                                                        type: 'delete',
                                                                                        id: route.id,
                                                                                        routeIds: route.routes.map((r: any) => r.id),
                                                                                        title: 'Hapus Rute & Penugasan Armada?',
                                                                                        description: `Apakah Anda yakin ingin menghapus rute ${route.origin?.name} → ${route.destination?.name} beserta ${route.buses.length} unit bus yang ditugaskan? Tindakan ini tidak dapat dibatalkan.`,
                                                                                        variant: 'danger'
                                                                                    });
                                                                                }
                                                                            }}
                                                                            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                                            title="Hapus Rute"
                                                                        >
                                                                            <Trash2 size={15} />
                                                                        </button>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {/* Mobile Cards */}
                                    <div className="md:hidden space-y-3">
                                        {paginatedRoutes.map(route => {
                                            const isShip = route.transportGroup?.type === 'SHIP';
                                            const fillPct = route.capacityTotal > 0 ? Math.min((route.capacityUsed / route.capacityTotal) * 100, 100) : 0;
                                            const isFull = fillPct >= 100;
                                            return (
                                                <div key={route.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                                                    <div className="flex items-center justify-between mb-3">
                                                        <div className="flex items-center gap-2 flex-1 min-w-0">
                                                            <MapPin size={14} className="text-slate-400 shrink-0" />
                                                            <span className="font-bold text-slate-700 text-sm truncate">{route.origin?.name}</span>
                                                            <ArrowRight size={14} className="text-blue-400 shrink-0" />
                                                            <span className="font-black text-slate-900 text-sm truncate">{route.destination?.name}</span>
                                                        </div>
                                                        <div className="ml-2 shrink-0 flex flex-col items-end gap-1">
                                                            <button
                                                                onClick={() => setActionConfirmation({
                                                                    type: 'toggle',
                                                                    id: route.id,
                                                                    isActive: !route.isActive,
                                                                    title: route.isActive ? 'Nonaktifkan Rute?' : 'Aktifkan Rute?',
                                                                    description: route.isActive
                                                                        ? 'Rute ini tidak akan muncul di form pendaftaran, namun data yang sudah ada tetap aman.'
                                                                        : 'Rute ini akan kembali muncul di form pendaftaran dan dapat dipilih oleh pemudik.',
                                                                    variant: route.isActive ? 'warning' : 'info'
                                                                })}
                                                                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${route.isActive ? 'bg-green-500' : 'bg-slate-200'}`}
                                                            >
                                                                <span
                                                                    className={`${route.isActive ? 'translate-x-5' : 'translate-x-1'
                                                                        } inline-block h-3 w-3 transform rounded-full bg-white transition-transform`}
                                                                />
                                                            </button>
                                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                                                                {route.isActive ? 'Aktif' : 'Nonaktif'}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Departure Point */}
                                                    {route.departurePoint && (
                                                        <div className="flex items-center gap-1.5 mb-2 bg-green-50 rounded-lg px-3 py-1.5">
                                                            <Navigation size={12} className="text-green-600 shrink-0" />
                                                            <span className="text-xs font-bold text-green-700">{route.departurePoint}</span>
                                                        </div>
                                                    )}

                                                    <div className="grid grid-cols-2 gap-2 mb-3">
                                                        <div className="bg-slate-50 rounded-xl p-2.5">
                                                            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Armada</div>
                                                            <button
                                                                type="button"
                                                                onClick={() => setViewingFleetRoute(route)}
                                                                className="w-full text-left"
                                                            >
                                                                <div className="flex items-center gap-1.5">
                                                                    {isShip ? <Ship size={12} className="text-cyan-600" /> : <Bus size={12} className="text-blue-600" />}
                                                                    <span className="text-xs font-bold text-slate-700 truncate">
                                                                        {route.buses && route.buses.length > 0 ? `${route.buses.length} Unit Bus` : (route.transportGroup?.name || 'Belum ada')}
                                                                    </span>
                                                                </div>
                                                                {route.buses && route.buses.length > 0 && (
                                                                    <div className="text-[10px] text-blue-600 font-bold mt-0.5 flex items-center gap-1">
                                                                        <span>Lihat {route.buses.length} bus</span>
                                                                        <ChevronRight size={10} />
                                                                    </div>
                                                                )}
                                                            </button>
                                                        </div>
                                                        <div className="bg-slate-50 rounded-xl p-2.5">
                                                            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Berangkat</div>
                                                            {route.departureDate ? (
                                                                <div>
                                                                    <div className="text-xs font-bold text-slate-700">
                                                                        {new Date(route.departureDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                                    </div>
                                                                    <div className="text-[10px] text-slate-500 font-medium">
                                                                        🕐 {new Date(route.departureDate).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WITA
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs text-slate-400 italic">-</span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="mb-3">
                                                        <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                                                            <span>Kapasitas</span>
                                                            <span>{route.capacityUsed}/{route.capacityTotal} kursi</span>
                                                        </div>
                                                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full ${isFull ? 'bg-red-500' : fillPct > 70 ? 'bg-amber-500' : 'bg-green-500'}`}
                                                                style={{ width: `${fillPct}%` }}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="flex gap-2 mb-2">
                                                        <button
                                                            onClick={() => handlePrintManifest(route.routes, 'pdf')}
                                                            className="flex-1 py-2.5 text-xs font-black text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl hover:bg-emerald-100 transition-all flex items-center justify-center gap-2 uppercase tracking-widest"
                                                        >
                                                            <Printer size={14} /> Cetak Manifest
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                if (route.buses && route.buses.length > 1) {
                                                                    setViewingFleetRoute(route);
                                                                } else {
                                                                    setViewPassengersRoute(route.routes[0] || route);
                                                                }
                                                            }}
                                                            className="flex-1 py-2.5 text-xs font-black text-indigo-600 bg-indigo-50/50 border border-indigo-100 rounded-xl hover:bg-indigo-100 transition-all flex items-center justify-center gap-2 uppercase tracking-widest"
                                                        >
                                                            <Users size={14} /> List Pemudik
                                                        </button>
                                                    </div>

                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() => { setEditingRoute(route); setShowRouteModal(true); }}
                                                            className="flex-1 py-2 text-sm font-bold text-blue-600 bg-blue-50 rounded-xl hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5"
                                                        >
                                                            <Edit size={14} /> Edit
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                if (route.capacityUsed > 0) {
                                                                    setAlertModal({
                                                                        isOpen: true,
                                                                        title: 'Tidak Dapat Menghapus Rute',
                                                                        description: `Rute ini tidak dapat dihapus karena telah memiliki ${route.capacityUsed} pemudik terdaftar pada armadanya!`,
                                                                        variant: 'danger',
                                                                        confirmLabel: 'Mengerti',
                                                                        showCancel: false,
                                                                        onConfirm: () => setAlertModal(null)
                                                                    });
                                                                } else {
                                                                    setActionConfirmation({
                                                                        type: 'delete',
                                                                        id: route.id,
                                                                        routeIds: route.routes.map((r: any) => r.id),
                                                                        title: 'Hapus Rute & Penugasan Armada?',
                                                                        description: `Apakah Anda yakin ingin menghapus rute ${route.origin?.name} → ${route.destination?.name} beserta ${route.buses.length} unit bus yang ditugaskan? Tindakan ini tidak dapat dibatalkan.`,
                                                                        variant: 'danger'
                                                                    });
                                                                }
                                                            }}
                                                            className="flex-1 py-2 text-sm font-bold text-red-500 bg-red-50 rounded-xl hover:bg-red-100 transition-colors flex items-center justify-center gap-1.5"
                                                        >
                                                            <Trash2 size={14} /> Hapus
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </>
                            )}

                            {/* Pagination Controls — Matching PemudikTable style */}
                            {groupedRoutes.length > 0 && (
                                <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50/30 rounded-2xl flex items-center justify-between shadow-sm mt-4">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">
                                        Hal. {currentPage} / {totalPages || 1}
                                        <span className="ml-2 text-slate-300">({groupedRoutes.length} TOTAL RUTE)</span>
                                    </span>
                                    <div className="flex gap-2">
                                        <button
                                            disabled={currentPage <= 1}
                                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                            className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-20 transition-all shadow-sm"
                                        >
                                            <ChevronLeft size={18} />
                                        </button>
                                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                            const pageNum = Math.max(1, Math.min(currentPage - 2, totalPages - 4)) + i;
                                            if (pageNum <= 0 || pageNum > totalPages) return null;
                                            return (
                                                <button
                                                    key={pageNum}
                                                    onClick={() => setCurrentPage(pageNum)}
                                                    className={`w-9 h-9 rounded-xl text-xs font-black transition-all ${pageNum === currentPage ? 'bg-slate-900 text-white shadow-md' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                                                >
                                                    {pageNum}
                                                </button>
                                            );
                                        })}
                                        <button
                                            disabled={currentPage >= totalPages}
                                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                            className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-20 transition-all shadow-sm"
                                        >
                                            <ChevronRight size={18} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'triplines' && (
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
                            <TripLineManager eventId={selectedEventId} locations={locations} />
                        </div>
                    )}
                </>
            )}

            {/* Route Modal */}
            {(showRouteModal || editingRoute) && (
                <div
                    onClick={() => { setShowRouteModal(false); setEditingRoute(null); }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm cursor-pointer"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl cursor-default"
                    >
                        {/* Modal Header */}
                        <div className={`p-6 pb-4 border-b border-slate-100 ${editingRoute ? 'bg-amber-50' : 'bg-blue-50'}`}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-xl font-black text-slate-900">
                                        {editingRoute ? '✏️ Edit Rute' : '➕ Tambah Rute Baru'}
                                    </h3>
                                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                                        {selectedEvent?.name}
                                    </p>
                                </div>
                                <button
                                    onClick={() => { setShowRouteModal(false); setEditingRoute(null); }}
                                    className="p-2 text-slate-400 hover:text-slate-600 hover:bg-white rounded-xl transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        <form action={handleSaveRoute} className="p-6 space-y-5">
                            {/* Origin */}
                            <div>
                                <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                    <MapPin size={12} className="text-green-500" /> Kota / Wilayah Asal
                                </label>
                                <div className="relative">
                                    <select
                                        name="originId"
                                        required
                                        defaultValue={editingRoute?.originId || ''}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 bg-white text-slate-900 font-bold focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all appearance-none text-sm"
                                    >
                                        <option value="">-- Pilih Kota Asal --</option>
                                        {origins.map((l: any) => (
                                            <option key={l.id} value={l.id}>{l.name}</option>
                                        ))}
                                    </select>
                                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                </div>
                                {origins.length === 0 && (
                                    <p className="text-[11px] text-amber-600 font-bold mt-1.5 flex items-center gap-1">
                                        <AlertCircle size={11} /> Belum ada lokasi asal. Tambahkan di halaman Lokasi.
                                    </p>
                                )}
                            </div>

                            {/* Destination */}
                            <div>
                                <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                    <MapPin size={12} className="text-red-500" /> Kota / Wilayah Tujuan
                                </label>
                                <div className="relative">
                                    <select
                                        name="destinationId"
                                        required
                                        defaultValue={editingRoute?.destinationId || ''}
                                        className="w-full border border-slate-200 rounded-xl p-3.5 bg-white text-slate-900 font-bold focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all appearance-none text-sm"
                                    >
                                        <option value="">-- Pilih Kota Tujuan --</option>
                                        {destinations.map((l: any) => (
                                            <option key={l.id} value={l.id}>{l.name}</option>
                                        ))}
                                    </select>
                                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                </div>
                                {destinations.length === 0 && (
                                    <p className="text-[11px] text-amber-600 font-bold mt-1.5 flex items-center gap-1">
                                        <AlertCircle size={11} /> Belum ada lokasi tujuan. Tambahkan di halaman Lokasi.
                                    </p>
                                )}
                            </div>

                            {/* Departure Point */}
                            <div>
                                <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                    <Navigation size={12} className="text-green-600" /> Titik Keberangkatan <span className="text-red-500">*</span>
                                    <span className="text-slate-300 font-normal normal-case tracking-normal">(Terminal / Pelabuhan)</span>
                                </label>
                                <input
                                    name="departurePoint"
                                    type="text"
                                    required
                                    defaultValue={editingRoute?.departurePoint || ''}
                                    placeholder="Contoh: Terminal Mamboro, Pelabuhan Pantoloan"
                                    className="w-full border border-slate-200 rounded-xl p-3.5 text-slate-900 font-bold focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all text-sm placeholder:font-normal placeholder:text-slate-400"
                                />
                                <p className="text-[10px] text-slate-400 mt-1.5 font-medium">
                                    Isi nama terminal, pelabuhan, atau titik kumpul keberangkatan.
                                </p>
                            </div>

                            {/* Departure Date & Time — split into two clean inputs */}
                            <div>
                                <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                    <Calendar size={12} className="text-blue-500" /> Tanggal & Waktu Keberangkatan
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="relative">
                                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-xs font-bold">📅</span>
                                        <input
                                            name="departureDate"
                                            type="date"
                                            required
                                            defaultValue={editingRoute?.departureDate ? new Date(editingRoute.departureDate).toISOString().slice(0, 10) : ''}
                                            className="w-full border border-slate-200 rounded-xl pl-9 pr-3.5 py-3.5 text-slate-900 font-bold focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all text-sm bg-white cursor-pointer"
                                        />
                                    </div>
                                    <div className="relative">
                                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-xs font-bold">🕐</span>
                                        <input
                                            name="departureTime"
                                            type="time"
                                            required
                                            defaultValue={editingRoute?.departureDate ? new Date(editingRoute.departureDate).toISOString().slice(11, 16) : ''}
                                            className="w-full border border-slate-200 rounded-xl pl-9 pr-3.5 py-3.5 text-slate-900 font-bold focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all text-sm bg-white cursor-pointer"
                                        />
                                    </div>
                                </div>
                                <p className="text-[10px] text-slate-400 mt-1.5 font-medium">
                                    Pilih tanggal dan jam keberangkatan. Klik kolom untuk membuka picker.
                                </p>
                            </div>

                            {/* Penugasan Armada & Unit Bus */}
                            <div className="space-y-2">
                                <label className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center justify-between">
                                    <span className="flex items-center gap-1.5">
                                        <Bus size={12} className="text-blue-500" /> Penugasan Armada & Unit Bus
                                    </span>
                                    <span className="text-[10px] text-blue-600 font-bold normal-case tracking-normal">
                                        Bisa pilih banyak unit lintas armada / PO
                                    </span>
                                </label>

                                <MultiSelectBus
                                    buses={allAvailableBuses}
                                    transportGroups={transportGroups}
                                    name="busIds"
                                    singleSelect={false}
                                    initialSelectedIds={editingRoute?.busIds && editingRoute.busIds.length > 0 ? editingRoute.busIds : (editingRoute?.busId ? [editingRoute.busId] : [])}
                                    passengerCounts={passengerCountsMap}
                                    lockedBusId={editingRoute?.capacityUsed > 0 ? (editingRoute?.buses?.find((b: any) => b.capacityUsed > 0)?.id || editingRoute.busId) : undefined}
                                />
                            </div>

                            {/* Info Box */}
                            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-xs text-blue-700">
                                <p className="font-black mb-1.5 flex items-center gap-1.5"><Zap size={12} /> Informasi Otomatis:</p>
                                <ul className="space-y-1 font-medium opacity-80 list-disc pl-4">
                                    <li>Kapasitas mengikuti jumlah kursi unit yang dipilih</li>
                                    <li>Tiket gratis (Rp 0)</li>
                                    <li>Rute langsung aktif setelah disimpan</li>
                                </ul>
                                <input type="hidden" name="price" value="0" />
                                <input type="hidden" name="duration" value="0" />
                                <input type="hidden" name="isActive" value="true" />
                            </div>

                            {/* Buttons */}
                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => { setShowRouteModal(false); setEditingRoute(null); }}
                                    className="flex-1 py-3.5 font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className={`flex-1 py-3.5 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2 ${isSaving ? 'bg-slate-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/20'
                                        }`}
                                >
                                    {isSaving ? <><RefreshCw size={16} className="animate-spin" /> Menyimpan...</> : <><Check size={16} /> Simpan Rute</>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmationModal
                isOpen={!!actionConfirmation}
                onClose={() => setActionConfirmation(null)}
                onConfirm={async () => {
                    if (actionConfirmation?.type === 'delete') {
                        await handleDeleteRoute(actionConfirmation.routeIds || actionConfirmation.id);
                    } else if (actionConfirmation?.type === 'toggle' && actionConfirmation.isActive !== undefined) {
                        await handleToggleRoute(actionConfirmation.routeIds || actionConfirmation.id, actionConfirmation.isActive);
                    }
                    setActionConfirmation(null);
                }}
                title={actionConfirmation?.title || ''}
                description={actionConfirmation?.description || ''}
                variant={actionConfirmation?.variant || 'info'}
                confirmLabel="Ya, Lanjutkan"
                cancelLabel="Batal"
            />

            <ConfirmationModal
                key="sync-quota-route-modal"
                isOpen={showSyncConfirm}
                onClose={() => setShowSyncConfirm(false)}
                onConfirm={handleSyncQuota}
                title="Sinkronkan Kapasitas?"
                description="Sistem akan menghitung ulang jumlah pendaftar untuk semua rute di database. Ini akan memperbaiki ketidakcocokan data kapasitas."
                confirmLabel="Ya, Sinkronkan"
                variant="info"
                isLoading={isSyncing}
            />

            {/* Manifest Filter Modal */}
            {showManifestFilterModal && (
                <ManifestFilterModal
                    isOpen={showManifestFilterModal}
                    onClose={() => setShowManifestFilterModal(false)}
                    routes={filteredRoutes}
                    onPrint={handlePrintManifest}
                    isPrinting={isPrintingManifest}
                />
            )}

            {/* Route Fleet (Armada & Bus Penugasan) Modal */}
            {viewingFleetRoute && (
                <RouteFleetModal
                    route={viewingFleetRoute}
                    onClose={() => setViewingFleetRoute(null)}
                    onEditRoute={(grouped) => {
                        setViewingFleetRoute(null);
                        setEditingRoute(grouped);
                        setShowRouteModal(true);
                    }}
                    onViewPassengers={(busRoute) => {
                        setViewingFleetRoute(null);
                        setViewPassengersRoute(busRoute);
                    }}
                />
            )}

            {/* Route Passengers Modal */}
            {viewPassengersRoute && (
                <RoutePassengersModal
                    route={viewPassengersRoute}
                    onClose={() => setViewPassengersRoute(null)}
                    onSuccess={() => loadData(true)}
                />
            )}

            {/* Alert / Warning / Confirmation Modal */}
            {alertModal && (
                <ConfirmationModal
                    isOpen={alertModal.isOpen}
                    onClose={() => setAlertModal(null)}
                    onConfirm={alertModal.onConfirm || (() => setAlertModal(null))}
                    title={alertModal.title}
                    description={alertModal.description}
                    variant={alertModal.variant}
                    confirmLabel={alertModal.confirmLabel || 'OK'}
                    cancelLabel={alertModal.cancelLabel || 'Batal'}
                    showCancel={alertModal.showCancel !== false}
                />
            )}
        </div>
    );
}

// --- MultiSelectBus Component ---
function MultiSelectBus({
    buses,
    transportGroups,
    name,
    singleSelect = false,
    initialSelectedIds = [],
    passengerCounts = {},
    lockedBusId
}: {
    buses: any[];
    transportGroups: any[];
    name: string;
    singleSelect?: boolean;
    initialSelectedIds?: number[];
    passengerCounts?: Record<number, number>;
    lockedBusId?: number | null;
}) {
    const [selectedIds, setSelectedIds] = useState<number[]>(initialSelectedIds);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeGroupFilter, setActiveGroupFilter] = useState<number | 'ALL'>('ALL');

    useEffect(() => {
        setSelectedIds(initialSelectedIds);
    }, [initialSelectedIds.join(',')]);

    const toggleSelection = (id: number) => {
        if (singleSelect) {
            setSelectedIds(prev => prev.includes(id) ? [] : [id]);
        } else {
            setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
        }
    };

    const toggleGroupSelection = (groupBusIds: number[]) => {
        if (singleSelect) return;
        const allSelected = groupBusIds.every(id => selectedIds.includes(id));
        if (allSelected) {
            setSelectedIds(prev => prev.filter(id => !groupBusIds.includes(id)));
        } else {
            setSelectedIds(prev => Array.from(new Set([...prev, ...groupBusIds])));
        }
    };

    const filteredBuses = useMemo(() => {
        return buses.filter(b => {
            const matchSearch = (b.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (b.nopol || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (b.transportGroup?.name || b.Armada?.name || '').toLowerCase().includes(searchTerm.toLowerCase());
            const matchGroup = activeGroupFilter === 'ALL' || b.transportGroupId === activeGroupFilter;
            return matchSearch && matchGroup;
        });
    }, [buses, searchTerm, activeGroupFilter]);

    const grouped = useMemo(() => {
        const map = new Map<number, { group: any; buses: any[] }>();
        transportGroups.forEach(g => {
            map.set(g.id, { group: g, buses: [] });
        });
        filteredBuses.forEach(b => {
            const entry = map.get(b.transportGroupId);
            if (entry) {
                entry.buses.push(b);
            } else {
                map.set(b.transportGroupId, {
                    group: b.transportGroup || b.Armada || { id: b.transportGroupId, name: 'Armada Lain' },
                    buses: [b]
                });
            }
        });
        return Array.from(map.values()).filter(g => g.buses.length > 0);
    }, [filteredBuses, transportGroups]);

    const totalSelectedSeats = useMemo(() => {
        return buses.filter(b => selectedIds.includes(b.id)).reduce((sum, b) => sum + (b.seats || 0), 0);
    }, [buses, selectedIds]);

    const totalSelectedArmadaCount = useMemo(() => {
        const groupIds = new Set(buses.filter(b => selectedIds.includes(b.id)).map(b => b.transportGroupId));
        return groupIds.size;
    }, [buses, selectedIds]);

    return (
        <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50/70 space-y-3">
            {singleSelect ? (
                <input type="hidden" name={name} value={selectedIds[0] || ''} />
            ) : (
                selectedIds.map(id => (
                    <input key={id} type="hidden" name={name} value={id} />
                ))
            )}

            {/* Filter by Armada Pills */}
            <div className="flex flex-wrap gap-1.5 items-center">
                <button
                    type="button"
                    onClick={() => setActiveGroupFilter('ALL')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                        activeGroupFilter === 'ALL'
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    Semua PO ({buses.length} unit)
                </button>
                {transportGroups.map(g => {
                    const count = buses.filter(b => b.transportGroupId === g.id).length;
                    if (count === 0) return null;
                    return (
                        <button
                            key={g.id}
                            type="button"
                            onClick={() => setActiveGroupFilter(g.id)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                activeGroupFilter === g.id
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                            {g.name} ({count})
                        </button>
                    );
                })}
            </div>

            {/* Search */}
            <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                    type="text"
                    placeholder="Cari nopol atau nama bus..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-blue-500"
                />
            </div>

            {/* Grouped Bus Cards */}
            <div className="max-h-60 overflow-y-auto space-y-2.5 pr-1">
                {grouped.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400 font-bold bg-white rounded-xl border border-dashed border-slate-200">
                        Tidak ada unit bus yang tersedia.
                    </div>
                ) : (
                    grouped.map(({ group, buses: grpBuses }) => {
                        const grpBusIds = grpBuses.map(b => b.id);
                        const isAllSelected = grpBusIds.every(id => selectedIds.includes(id));
                        const selectedInGrp = grpBusIds.filter(id => selectedIds.includes(id)).length;

                        return (
                            <div key={group.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                                <div className="px-3 py-2 bg-slate-100/70 border-b border-slate-200 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm">{group.type === 'SHIP' ? '🚢' : '🚌'}</span>
                                        <span className="text-xs font-black text-slate-800">{group.name}</span>
                                        <span className="text-[10px] text-slate-400 font-bold">
                                            ({selectedInGrp}/{grpBuses.length} dipilih)
                                        </span>
                                    </div>
                                    {!singleSelect ? (
                                        <button
                                            type="button"
                                            onClick={() => toggleGroupSelection(grpBusIds)}
                                            className="text-[10px] font-bold text-blue-600 hover:text-blue-800"
                                        >
                                            {isAllSelected ? 'Batal Pilih' : 'Pilih Semua'}
                                        </button>
                                    ) : selectedInGrp > 0 ? (
                                        <span className="text-[10px] font-extrabold text-blue-600 bg-blue-100/70 px-2 py-0.5 rounded-full">
                                            Unit Dipilih Dari PO Ini
                                        </span>
                                    ) : null}
                                </div>

                                <div className="p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    {grpBuses.map(bus => {
                                        const isSelected = selectedIds.includes(bus.id);
                                        const pCount = passengerCounts[bus.id] || 0;
                                        return (
                                            <div
                                                key={bus.id}
                                                onClick={() => toggleSelection(bus.id)}
                                                className={`p-2.5 rounded-xl border text-left cursor-pointer flex items-center justify-between transition-all ${
                                                    isSelected
                                                        ? 'bg-blue-50/80 border-blue-400 ring-1 ring-blue-400 shadow-sm'
                                                        : 'border-slate-100 hover:border-slate-300 hover:bg-slate-50/50'
                                                }`}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div className={`w-4 h-4 ${singleSelect ? 'rounded-full' : 'rounded'} flex items-center justify-center border text-white transition-colors shrink-0 ${
                                                        isSelected ? 'bg-blue-600 border-blue-600' : 'border-slate-300'
                                                    }`}>
                                                        {isSelected && (
                                                            singleSelect ? (
                                                                <div className="w-1.5 h-1.5 bg-white rounded-full" />
                                                            ) : (
                                                                <Check size={10} />
                                                            )
                                                        )}
                                                    </div>
                                                    <div className="truncate">
                                                        <div className="text-xs font-extrabold text-slate-800 truncate flex items-center gap-1.5">
                                                            <span>{bus.nopol}</span>
                                                            {pCount > 0 && (
                                                                <span className="text-[9px] font-black text-amber-700 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded-md inline-flex items-center gap-0.5 shrink-0">
                                                                    <Users size={9} /> {pCount}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400 font-semibold truncate">
                                                            {bus.name} • {bus.seats} Kursi
                                                        </div>
                                                    </div>
                                                </div>
                                                {isSelected && (
                                                    <span className="text-[10px] font-black text-blue-600 bg-blue-100/60 px-1.5 py-0.5 rounded ml-1 shrink-0">
                                                        +{bus.seats}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Total Selected Summary Badge */}
            <div className="p-2.5 bg-blue-50/90 border border-blue-200/80 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle size={15} className="text-blue-600 shrink-0" />
                    {singleSelect ? (
                        selectedIds.length === 0 ? (
                            <span className="text-xs font-bold text-amber-700">
                                Belum ada unit bus dipilih
                            </span>
                        ) : (
                            (() => {
                                const selBus = buses.find(b => b.id === selectedIds[0]);
                                return (
                                    <span className="text-xs font-extrabold text-blue-900 truncate">
                                        Unit Terpilih: {selBus?.nopol} ({selBus?.name || 'Bus'})
                                    </span>
                                );
                            })()
                        )
                    ) : (
                        <span className="text-xs font-extrabold text-blue-900">
                            {selectedIds.length === 0
                                ? 'Belum ada unit dipilih'
                                : `${selectedIds.length} Unit Bus Dipilih (${totalSelectedArmadaCount} PO/Armada)`}
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {singleSelect && selectedIds.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setSelectedIds([])}
                            className="text-[11px] font-bold text-red-500 hover:text-red-700 hover:underline px-1"
                        >
                            Lepas Unit
                        </button>
                    )}
                    <span className="text-xs font-black text-blue-700 bg-white px-2.5 py-1 rounded-lg border border-blue-200 shadow-xs">
                        {totalSelectedSeats} Total Kursi
                    </span>
                </div>
            </div>
        </div>
    );
}

