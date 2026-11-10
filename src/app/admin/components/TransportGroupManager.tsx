'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
    Plus, Trash2, BusFront, Ship, ChevronDown, ChevronUp,
    Search, Filter, Edit2, Printer, Users, ArrowRight,
    Clock, CheckCircle2, AlertTriangle, ShieldCheck, RefreshCw, Sparkles
} from 'lucide-react';
import {
    getTransportGroups, createTransportGroup, updateTransportGroup,
    deleteTransportGroup, createBus, updateBus, deleteBus
} from '@/actions/route';
import { getEventsAdmin } from '@/actions/quota';
import EventSelector from './EventSelector';
import RoutePassengersModal from './RoutePassengersModal';
import ConfirmationModal from './ConfirmationModal';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function TransportGroupManager() {
    const [groups, setGroups] = useState<any[]>([]);
    const [events, setEvents] = useState<any[]>([]);
    const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [showBusModal, setShowBusModal] = useState<number | null>(null); // groupId
    const [expandedGroup, setExpandedGroup] = useState<number | null>(null);

    // Selected Route for RoutePassengersModal
    const [viewPassengersRoute, setViewPassengersRoute] = useState<any | null>(null);

    // Alert / Confirmation Modal State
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

    // Filter & Search state
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState('ALL'); // ALL, BUS, SHIP

    // Edit state
    const [editingGroup, setEditingGroup] = useState<any | null>(null);
    const [editingBus, setEditingBus] = useState<any | null>(null);

    const loadData = async (eventId?: number | null) => {
        setIsLoading(true);
        try {
            const evs = await getEventsAdmin();
            setEvents(evs);
            let activeEvId = eventId;
            if (activeEvId === undefined || activeEvId === null) {
                const active = evs.find((e: any) => e.isActive);
                activeEvId = active ? active.id : (evs[0]?.id || null);
                setSelectedEventId(activeEvId);
            }

            const data = await getTransportGroups(activeEvId || undefined);
            setGroups(data);
        } catch (err) {
            console.error('Failed to load transport groups:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleEventChange = async (eventId: number) => {
        setSelectedEventId(eventId);
        setIsLoading(true);
        const data = await getTransportGroups(eventId);
        setGroups(data);
        setIsLoading(false);
    };

    const handleCreate = async (formData: FormData) => {
        const name = formData.get('name') as string;
        const type = formData.get('type') as string;

        let res;
        if (editingGroup) {
            res = await updateTransportGroup(editingGroup.id, { name, type });
        } else {
            res = await createTransportGroup({ name, type });
        }

        if (res.success) {
            setShowModal(false);
            setEditingGroup(null);
            loadData(selectedEventId);
        } else {
            setAlertModal({
                isOpen: true,
                title: 'Gagal Menyimpan Armada',
                description: res.message || 'Terjadi kesalahan saat menyimpan armada.',
                variant: 'danger',
                confirmLabel: 'Tutup',
                showCancel: false,
                onConfirm: () => setAlertModal(null)
            });
        }
    };

    const handleDeleteGroupPrompt = (group: any) => {
        const buses = group.buses || [];
        const totalUsed = buses.reduce((acc: number, b: any) => acc + (b.routes?.[0]?.capacityUsed || 0), 0);

        if (totalUsed > 0) {
            setAlertModal({
                isOpen: true,
                title: 'Tidak Dapat Menghapus Armada',
                description: `Armada "${group.name}" saat ini memiliki ${totalUsed} pemudik terdaftar pada unit busnya. Anda harus memindahkan pemudik terlebih dahulu di menu Rute sebelum armada ini dapat dihapus.`,
                variant: 'danger',
                confirmLabel: 'Mengerti',
                showCancel: false,
                onConfirm: () => setAlertModal(null)
            });
            return;
        }

        setAlertModal({
            isOpen: true,
            title: `Hapus Armada ${group.name}?`,
            description: `Menghapus armada ini akan menghapus seluruh data unit kendaraan di dalamnya (${buses.length} unit). Tindakan ini tidak dapat dibatalkan.`,
            variant: 'danger',
            confirmLabel: 'Ya, Hapus Armada',
            cancelLabel: 'Batal',
            showCancel: true,
            onConfirm: async () => {
                const res = await deleteTransportGroup(group.id);
                setAlertModal(null);
                if (res.success) {
                    loadData(selectedEventId);
                } else {
                    setAlertModal({
                        isOpen: true,
                        title: 'Gagal Hapus',
                        description: res.message || 'Gagal menghapus armada.',
                        variant: 'danger',
                        confirmLabel: 'Tutup',
                        showCancel: false,
                        onConfirm: () => setAlertModal(null)
                    });
                }
            }
        });
    };

    const handleAddBus = async (formData: FormData) => {
        if (!showBusModal && !editingBus) return;
        const nopol = (formData.get('nopol') as string)?.trim().toUpperCase();
        const seats = Number(formData.get('seats'));
        const groupId = showBusModal || editingBus.transportGroupId;

        if (!nopol) {
            setAlertModal({
                isOpen: true,
                title: 'Identitas Wajib Diisi',
                description: 'Nomor Plat Kendaraan / Kode Lambung wajib diisi.',
                variant: 'warning',
                confirmLabel: 'Lengkapi',
                showCancel: false,
                onConfirm: () => setAlertModal(null)
            });
            return;
        }

        const activeGroup = groups.find(g => g.id === groupId);
        const groupName = activeGroup ? activeGroup.name : nopol;

        let res;
        if (editingBus) {
            res = await updateBus(editingBus.id, { name: groupName, nopol, seats, transportGroupId: groupId });
        } else {
            res = await createBus({ name: groupName, nopol, seats, transportGroupId: groupId });
        }

        if (res.success) {
            setShowBusModal(null);
            setEditingBus(null);
            loadData(selectedEventId);
        } else {
            setAlertModal({
                isOpen: true,
                title: 'Gagal Menyimpan Unit',
                description: res.message || 'Terjadi kesalahan saat menyimpan unit.',
                variant: 'danger',
                confirmLabel: 'Tutup',
                showCancel: false,
                onConfirm: () => setAlertModal(null)
            });
        }
    };

    const handleDeleteBusPrompt = (bus: any) => {
        const busUsed = bus.routes?.[0]?.capacityUsed || 0;
        if (busUsed > 0) {
            setAlertModal({
                isOpen: true,
                title: 'Unit Masih Memiliki Pemudik',
                description: `Unit ${bus.nopol} saat ini memiliki ${busUsed} pemudik terdaftar! Anda tidak dapat menghapus unit ini. Silakan pindahkan pemudik ke unit lain melalui menu Rute terlebih dahulu.`,
                variant: 'danger',
                confirmLabel: 'Mengerti',
                showCancel: false,
                onConfirm: () => setAlertModal(null)
            });
            return;
        }

        setAlertModal({
            isOpen: true,
            title: `Hapus Unit ${bus.nopol}?`,
            description: `Unit kendaraan ${bus.name} (${bus.seats} kursi) akan dihapus secara permanen dari sistem inventaris armada.`,
            variant: 'danger',
            confirmLabel: 'Ya, Hapus Unit',
            cancelLabel: 'Batal',
            showCancel: true,
            onConfirm: async () => {
                const res = await deleteBus(bus.id);
                setAlertModal(null);
                if (res.success) {
                    loadData(selectedEventId);
                } else {
                    setAlertModal({
                        isOpen: true,
                        title: 'Gagal Hapus Unit',
                        description: res.message || 'Gagal menghapus unit bus.',
                        variant: 'danger',
                        confirmLabel: 'Tutup',
                        showCancel: false,
                        onConfirm: () => setAlertModal(null)
                    });
                }
            }
        });
    };

    // Filter & Search
    const filteredGroups = useMemo(() => {
        const normalizedSearch = searchTerm.toLowerCase().trim();
        const searchWithoutSpaces = normalizedSearch.replace(/\s+/g, '');

        if (!normalizedSearch && typeFilter === 'ALL') return groups;

        return groups.map(group => {
            if (typeFilter !== 'ALL' && group.type !== typeFilter) return null;
            if (!normalizedSearch) return group;

            const groupName = group.name.toLowerCase();
            const groupNameNoSpaces = groupName.replace(/\s+/g, '');
            const groupMatches = groupName.includes(normalizedSearch) || groupNameNoSpaces.includes(searchWithoutSpaces);

            const buses = group.buses || [];
            const matchingBuses = buses.filter((bus: any) => {
                const busName = (bus.name || '').toLowerCase();
                const busNopol = (bus.nopol || '').toLowerCase();
                const busRouteOrigin = (bus.routes?.[0]?.origin?.name || '').toLowerCase();
                const busRouteDest = (bus.routes?.[0]?.destination?.name || '').toLowerCase();
                const busNameNoSpaces = busName.replace(/\s+/g, '');
                const busNopolNoSpaces = busNopol.replace(/\s+/g, '');

                return busName.includes(normalizedSearch) ||
                    busNopol.includes(normalizedSearch) ||
                    busRouteOrigin.includes(normalizedSearch) ||
                    busRouteDest.includes(normalizedSearch) ||
                    busNameNoSpaces.includes(searchWithoutSpaces) ||
                    busNopolNoSpaces.includes(searchWithoutSpaces);
            });

            if (groupMatches) return group;
            if (matchingBuses.length > 0) return { ...group, buses: matchingBuses };

            return null;
        }).filter(Boolean) as any[];
    }, [groups, searchTerm, typeFilter]);

    // Statistics Calculation (Real-time Fleet Capacity)
    const stats = useMemo(() => {
        const allGroups = groups;
        const landGroups = allGroups.filter(g => g.type === 'BUS');
        const seaGroups = allGroups.filter(g => g.type === 'SHIP');

        const totalBuses = landGroups.reduce((acc, g) => acc + (g.buses?.length || 0), 0);
        const totalShips = seaGroups.reduce((acc, g) => acc + (g.buses?.length || 0), 0);

        let totalCapacity = 0;
        let totalUsed = 0;

        allGroups.forEach(g => {
            (g.buses || []).forEach((b: any) => {
                totalCapacity += (b.seats || 0);
                totalUsed += (b.routes?.[0]?.capacityUsed || 0);
            });
        });

        const overallPercent = totalCapacity > 0 ? Math.min(Math.round((totalUsed / totalCapacity) * 100), 100) : 0;

        return {
            totalGroups: allGroups.length,
            totalLandGroups: landGroups.length,
            totalSeaGroups: seaGroups.length,
            totalBuses,
            totalShips,
            totalCapacity,
            totalUsed,
            overallPercent
        };
    }, [groups]);

    const handleExportPDF = () => {
        const doc = new jsPDF();

        // Title
        doc.setFontSize(18);
        doc.text('Laporan Monitoring Armada & Keterisian Bus', 14, 20);
        doc.setFontSize(10);
        doc.text(`Dicetak pada: ${new Date().toLocaleString('id-ID')} | Event: ${events.find(e => e.id === selectedEventId)?.name || 'Semua'}`, 14, 28);

        // Filter Info
        let filterText = 'Filter: ';
        if (typeFilter !== 'ALL') filterText += `Tipe ${typeFilter === 'BUS' ? 'Darat' : 'Laut'}, `;
        if (searchTerm) filterText += `Pencarian "${searchTerm}"`;
        if (filterText === 'Filter: ') filterText += 'Semua Data';

        doc.text(filterText, 14, 34);

        // Prepare Table Data
        const tableBody: any[] = [];

        filteredGroups.forEach((group: any) => {
            const buses = group.buses || [];
            if (buses.length === 0) {
                tableBody.push([
                    group.name,
                    group.type === 'SHIP' ? 'Laut (Kapal)' : 'Darat (Bus)',
                    '-',
                    '-',
                    '-',
                    '-'
                ]);
            } else {
                buses.forEach((bus: any) => {
                    const route = bus.routes?.[0];
                    const routeStr = route ? `${route.origin?.name} -> ${route.destination?.name}` : 'Standby';
                    const used = route?.capacityUsed || 0;
                    const seats = bus.seats || 0;
                    const pct = seats > 0 ? Math.round((used / seats) * 100) : 0;

                    tableBody.push([
                        group.name,
                        group.type === 'SHIP' ? 'Laut' : 'Darat',
                        bus.nopol,
                        routeStr,
                        `${seats} Kursi`,
                        `${used} / ${seats} (${pct}%)`
                    ]);
                });
            }
        });

        autoTable(doc, {
            startY: 40,
            head: [['Nama PO/Armada', 'Tipe', 'No. Plat / ID', 'Rute Penugasan', 'Kapasitas', 'Keterisian Penumpang']],
            body: tableBody,
            theme: 'grid',
            headStyles: { fillColor: [30, 58, 138], textColor: 255 },
            styles: { fontSize: 8.5, cellPadding: 3 },
            columnStyles: {
                0: { fontStyle: 'bold' },
                2: { fontStyle: 'bold' },
                5: { halign: 'right', fontStyle: 'bold' }
            }
        });

        doc.save(`monitoring-armada-${new Date().toISOString().split('T')[0]}.pdf`);
    };

    return (
        <div className="space-y-6">
            {/* Standard EventSelector */}
            <EventSelector
                events={events}
                selectedId={selectedEventId}
                onSelect={handleEventChange}
            />

            {/* Header with Title & Refresh */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <div>
                    <span className="text-[10px] font-black tracking-widest uppercase text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full inline-block mb-1">
                        Fleet Monitoring System
                    </span>
                    <h2 className="text-xl font-black text-slate-900 tracking-tight">
                        Manajemen & Monitoring Armada
                    </h2>
                    <p className="text-xs text-slate-400 font-medium">
                        Pantau kapasitas kursi, penugasan rute, dan keterisian penumpang per armada secara real-time.
                    </p>
                </div>

                <button
                    onClick={() => loadData(selectedEventId)}
                    disabled={isLoading}
                    className="px-4 py-2.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-2xl transition-all border border-slate-200 bg-white font-bold text-xs flex items-center gap-2"
                    title="Segarkan Data"
                >
                    <RefreshCw size={14} className={isLoading ? 'animate-spin text-blue-600' : ''} />
                    <span>Segarkan</span>
                </button>
            </div>

            {/* Statistics Cards (Real-time Fleet Capacity) */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Operator</div>
                        <div className="text-2xl font-black text-slate-900">{stats.totalGroups}</div>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-2 font-medium">
                        {stats.totalLandGroups} PO Darat • {stats.totalSeaGroups} Laut
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-1">Total Unit Bus</div>
                        <div className="text-2xl font-black text-indigo-600 flex items-center gap-2">
                            {stats.totalBuses} <BusFront size={18} className="text-indigo-400" />
                        </div>
                    </div>
                    <div className="text-[10px] text-indigo-400/80 mt-2 font-medium">Unit Siap Operasi</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">Total Kursi Armada</div>
                        <div className="text-2xl font-black text-blue-600">{stats.totalCapacity}</div>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-2 font-medium">Kapasitas Keseluruhan</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">Kursi Terisi</div>
                        <div className="text-2xl font-black text-emerald-600 flex items-center gap-1.5">
                            {stats.totalUsed} <Users size={18} className="text-emerald-400" />
                        </div>
                    </div>
                    <div className="text-[10px] text-emerald-600/80 mt-2 font-bold">Pemudik Terverifikasi</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Keterisian Global</div>
                        <div className="flex items-center gap-2">
                            <span className="text-2xl font-black text-slate-900">{stats.overallPercent}%</span>
                            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                                stats.overallPercent >= 90
                                    ? 'bg-red-100 text-red-700'
                                    : stats.overallPercent >= 70
                                        ? 'bg-amber-100 text-amber-700'
                                        : 'bg-emerald-100 text-emerald-700'
                            }`}>
                                {stats.overallPercent >= 100 ? 'PENUH' : 'TERSEDIA'}
                            </span>
                        </div>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
                        <div
                            className={`h-full rounded-full transition-all duration-700 ${
                                stats.overallPercent >= 90 ? 'bg-red-500' : stats.overallPercent >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${stats.overallPercent}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* Filter, Search & Action Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pt-2">
                <div>
                    <h3 className="text-lg font-black text-slate-900 tracking-tight">Daftar PO & Keterisian Unit</h3>
                    <p className="text-slate-500 text-xs font-medium">Klik pada kartu armada untuk melihat rincian unit bus dan daftar pemudik.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                    {/* Search Bar */}
                    <div className="relative flex-1 md:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                        <input
                            type="text"
                            placeholder="Cari PO, nopol, atau rute..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-700"
                        />
                    </div>

                    {/* Filter Type */}
                    <div className="relative">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            className="pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all appearance-none cursor-pointer text-slate-700"
                        >
                            <option value="ALL">Semua Tipe</option>
                            <option value="BUS">Bus Darat</option>
                            <option value="SHIP">Kapal Laut</option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={13} />
                    </div>

                    <button
                        onClick={handleExportPDF}
                        className="bg-white border border-slate-200 text-slate-700 px-3.5 py-2 rounded-xl font-bold hover:bg-slate-50 transition-all flex items-center gap-2 text-xs whitespace-nowrap shadow-xs"
                        title="Export PDF"
                    >
                        <Printer size={15} />
                        <span className="hidden sm:inline">Cetak PDF</span>
                    </button>

                    <button
                        onClick={() => {
                            setEditingGroup(null);
                            setShowModal(true);
                        }}
                        className="bg-blue-600 text-white px-4 py-2 rounded-xl font-bold hover:bg-blue-700 shadow-md shadow-blue-600/20 transition-all flex items-center gap-2 text-xs whitespace-nowrap"
                    >
                        <Plus size={16} />
                        Tambah Armada
                    </button>
                </div>
            </div>

            {/* List of Armada Cards */}
            {isLoading ? (
                <div className="flex items-center justify-center py-16 text-slate-400">
                    <RefreshCw size={24} className="animate-spin mr-2" /> Memuat data armada...
                </div>
            ) : filteredGroups.length === 0 ? (
                <div className="text-center py-16 border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/50">
                    <BusFront size={40} className="mx-auto text-slate-300 mb-3" />
                    <p className="font-bold text-slate-500 text-sm">
                        {searchTerm || typeFilter !== 'ALL' ? 'Tidak ada armada yang sesuai kriteria pencarian.' : 'Belum ada armada terdaftar.'}
                    </p>
                </div>
            ) : (
                <div className="space-y-3.5">
                    {filteredGroups.map(group => {
                        const isExpanded = searchTerm ? true : expandedGroup === group.id;
                        const buses = group.buses || [];
                        const unitLabel = group.type === 'SHIP' ? 'Kapal' : 'Bus';
                        const IconComp = group.type === 'SHIP' ? Ship : BusFront;

                        // Per-Group Capacity Calculations
                        const groupSeats = buses.reduce((acc: number, b: any) => acc + (b.seats || 0), 0);
                        const groupUsed = buses.reduce((acc: number, b: any) => acc + (b.routes?.[0]?.capacityUsed || 0), 0);
                        const groupPct = groupSeats > 0 ? Math.min(Math.round((groupUsed / groupSeats) * 100), 100) : 0;
                        const isGroupFull = groupSeats > 0 && groupUsed >= groupSeats;

                        return (
                            <div key={group.id} className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden transition-all hover:border-slate-200">
                                {/* Group Header (Card) */}
                                <div
                                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/50 transition-colors"
                                    onClick={() => setExpandedGroup(isExpanded ? null : group.id)}
                                    role="button"
                                >
                                    {/* Left: Info PO */}
                                    <div className="flex items-center gap-3.5 min-w-0">
                                        <div className={`p-3 rounded-2xl shrink-0 ${
                                            group.type === 'SHIP' ? 'bg-cyan-50 text-cyan-600' : 'bg-blue-50 text-blue-600'
                                        }`}>
                                            <IconComp size={22} />
                                        </div>
                                        <div className="truncate">
                                            <div className="flex items-center gap-2">
                                                <h4 className="font-black text-slate-900 text-base truncate">{group.name}</h4>
                                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                                                    {buses.length} {unitLabel}
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-slate-400 font-medium truncate mt-0.5">
                                                {group.type === 'SHIP' ? 'Armada Transportasi Laut' : 'Perusahaan Otobus (PO) Darat'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Center: Real-time Capacity Progress Bar */}
                                    <div className="flex items-center gap-4 justify-between md:justify-end">
                                        <div className="flex flex-col items-start md:items-end min-w-[200px]">
                                            <div className="flex items-center gap-2 mb-1.5">
                                                <span className="text-xs font-black text-slate-800">
                                                    {groupUsed} <span className="text-slate-400 font-normal">/</span> {groupSeats} Kursi Terisi
                                                </span>
                                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                                    isGroupFull
                                                        ? 'bg-red-100 text-red-700'
                                                        : groupPct >= 70
                                                            ? 'bg-amber-100 text-amber-700'
                                                            : 'bg-emerald-100 text-emerald-700'
                                                }`}>
                                                    {groupPct}%
                                                </span>
                                            </div>
                                            <div className="w-full md:w-48 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-500 ${
                                                        isGroupFull
                                                            ? 'bg-red-500'
                                                            : groupPct >= 70
                                                                ? 'bg-amber-500'
                                                                : 'bg-emerald-500'
                                                    }`}
                                                    style={{ width: `${groupPct}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* Right: Actions & Expand Chevron */}
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setEditingGroup(group);
                                                    setShowModal(true);
                                                }}
                                                className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                                                title="Edit Armada"
                                            >
                                                <Edit2 size={16} />
                                            </button>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDeleteGroupPrompt(group);
                                                }}
                                                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                                title="Hapus Armada"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                            <div className="p-2 text-slate-400">
                                                {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Expanded Content: Unit Bus Cards */}
                                {isExpanded && (
                                    <div className="border-t border-slate-100 bg-slate-50/40 p-5 space-y-3">
                                        <div className="flex justify-between items-center pb-1">
                                            <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                                <BusFront size={13} className="text-blue-500" />
                                                Daftar Unit {unitLabel} ({buses.length})
                                            </span>
                                            <button
                                                onClick={() => {
                                                    setEditingBus(null);
                                                    setShowBusModal(group.id);
                                                }}
                                                className="text-xs font-bold bg-white text-blue-600 hover:bg-blue-600 hover:text-white px-3 py-1.5 rounded-xl border border-blue-200 transition-all flex items-center gap-1.5 shadow-xs"
                                            >
                                                <Plus size={14} /> Tambah {unitLabel} Baru
                                            </button>
                                        </div>

                                        {buses.length === 0 ? (
                                            <div className="p-6 text-center bg-white rounded-2xl border border-dashed border-slate-200 text-xs text-slate-400 font-bold">
                                                Belum ada unit {unitLabel.toLowerCase()} yang didaftarkan pada armada ini.
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 gap-2.5">
                                                {buses.map((bus: any) => {
                                                    const route = bus.routes?.[0];
                                                    const busUsed = route?.capacityUsed || 0;
                                                    const busSeats = bus.seats || 0;
                                                    const busPct = busSeats > 0 ? Math.min(Math.round((busUsed / busSeats) * 100), 100) : 0;
                                                    const isBusFull = busSeats > 0 && busUsed >= busSeats;
                                                    const isAssigned = !!route;

                                                    return (
                                                        <div
                                                            key={bus.id}
                                                            className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-blue-200 transition-all"
                                                        >
                                                            {/* Unit Plate & Name */}
                                                            <div className="flex items-center gap-3 min-w-[200px]">
                                                                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white font-mono flex items-center justify-center font-black text-xs shrink-0 shadow-sm">
                                                                    🚌
                                                                </div>
                                                                <div>
                                                                    <div className="text-sm font-black text-slate-900 font-mono tracking-tight flex items-center gap-2">
                                                                        <span>{bus.nopol}</span>
                                                                        {isAssigned && (
                                                                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                                                                                Aktif
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <div className="text-[11px] text-slate-400 font-medium">
                                                                        {bus.name} • <strong className="text-slate-600">{bus.seats} Kursi</strong>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Route Assignment Info */}
                                                            <div className="min-w-[220px]">
                                                                {isAssigned ? (
                                                                    <div>
                                                                        <div className="inline-flex items-center gap-1.5 bg-blue-50/80 border border-blue-100 px-2.5 py-1 rounded-lg text-xs font-black text-blue-900">
                                                                            <span>{route.origin?.name}</span>
                                                                            <ArrowRight size={12} className="text-blue-500" />
                                                                            <span>{route.destination?.name}</span>
                                                                        </div>
                                                                        {route.departureDate && (
                                                                            <div className="text-[10px] text-slate-400 font-medium mt-1 flex items-center gap-1">
                                                                                <Clock size={10} />
                                                                                {new Date(route.departureDate).toLocaleDateString('id-ID', {
                                                                                    day: 'numeric',
                                                                                    month: 'short',
                                                                                    year: 'numeric'
                                                                                })}
                                                                                {route.departurePoint ? ` • ${route.departurePoint}` : ''}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-500 px-2.5 py-1 rounded-lg text-xs font-bold border border-slate-200">
                                                                        Standby (Belum Ada Rute)
                                                                    </span>
                                                                )}
                                                            </div>

                                                            {/* Seat Progress Bar */}
                                                            <div className="min-w-[160px] flex-1 max-w-xs">
                                                                {isAssigned ? (
                                                                    <div>
                                                                        <div className="flex justify-between items-center text-[11px] font-bold mb-1">
                                                                            <span className="text-slate-700">
                                                                                {busUsed} / {busSeats} Kursi
                                                                            </span>
                                                                            <span className={`text-[10px] font-black ${
                                                                                isBusFull ? 'text-red-600' : busPct >= 70 ? 'text-amber-600' : 'text-emerald-600'
                                                                            }`}>
                                                                                {busPct}%
                                                                            </span>
                                                                        </div>
                                                                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                                                            <div
                                                                                className={`h-full rounded-full transition-all duration-500 ${
                                                                                    isBusFull ? 'bg-red-500' : busPct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
                                                                                }`}
                                                                                style={{ width: `${busPct}%` }}
                                                                            />
                                                                        </div>
                                                                        <div className="text-[10px] text-slate-400 mt-1">
                                                                            {isBusFull ? 'Kursi Penuh' : `Sisa ${busSeats - busUsed} kursi terbuka`}
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <div className="text-xs text-slate-400 font-bold">
                                                                        {busSeats} Kursi Siap Ditugaskan
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Actions */}
                                                            <div className="flex items-center gap-1.5 shrink-0 justify-end">
                                                                {isAssigned && busUsed > 0 && (
                                                                    <button
                                                                        onClick={() => setViewPassengersRoute({
                                                                            ...route,
                                                                            bus: {
                                                                                id: bus.id,
                                                                                name: bus.name,
                                                                                nopol: bus.nopol,
                                                                                seats: bus.seats
                                                                            }
                                                                        })}
                                                                        className="bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all border border-blue-100 shadow-xs"
                                                                        title="Lihat Daftar Penumpang di Bus Ini"
                                                                    >
                                                                        <Users size={13} />
                                                                        <span>{busUsed} Pemudik</span>
                                                                    </button>
                                                                )}

                                                                <button
                                                                    onClick={() => {
                                                                        setEditingBus({ ...bus, transportGroupId: group.id });
                                                                        setShowBusModal(null);
                                                                    }}
                                                                    className="p-2 text-slate-400 hover:text-blue-600 hover:bg-slate-50 rounded-xl transition-all"
                                                                    title="Edit Unit"
                                                                >
                                                                    <Edit2 size={15} />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDeleteBusPrompt(bus)}
                                                                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                                                    title="Hapus Unit"
                                                                >
                                                                    <Trash2 size={15} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Create/Edit Armada Modal */}
            {showModal && (
                <div
                    onClick={() => {
                        setShowModal(false);
                        setEditingGroup(null);
                    }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 cursor-pointer"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white p-8 rounded-3xl w-full max-w-md shadow-2xl cursor-default"
                    >
                        <h3 className="text-xl font-bold mb-4 text-slate-900">
                            {editingGroup ? 'Edit Armada' : 'Tambah Armada'}
                        </h3>
                        <form action={handleCreate} className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">Nama Armada / PO</label>
                                <input
                                    name="name"
                                    required
                                    defaultValue={editingGroup?.name || ''}
                                    placeholder="Contoh: PO Haryanto"
                                    className="w-full border rounded-xl p-3 text-slate-900"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1">Tipe Transportasi</label>
                                <select
                                    name="type"
                                    defaultValue={editingGroup?.type || 'BUS'}
                                    className="w-full border rounded-xl p-3 text-slate-900 bg-white"
                                >
                                    <option value="BUS">Bus Darat</option>
                                    <option value="SHIP">Kapal Laut</option>
                                </select>
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowModal(false);
                                        setEditingGroup(null);
                                    }}
                                    className="flex-1 py-3 font-bold text-slate-500 hover:bg-slate-50 rounded-xl"
                                >
                                    Batal
                                </button>
                                <button type="submit" className="flex-1 py-3 font-bold bg-blue-600 text-white rounded-xl hover:bg-blue-700">
                                    {editingGroup ? 'Simpan Perubahan' : 'Simpan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Add/Edit Bus Modal */}
            {(showBusModal || editingBus) && (
                <div
                    onClick={() => {
                        setShowBusModal(null);
                        setEditingBus(null);
                    }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 cursor-pointer"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white p-8 rounded-3xl w-full max-w-md shadow-2xl cursor-default"
                    >
                        <h3 className="text-xl font-bold mb-4 text-slate-900">
                            {editingBus ? 'Edit Unit Kendaraan' : 'Tambah Unit Kendaraan Baru'}
                        </h3>
                        <form action={handleAddBus} className="space-y-4">
                            {(() => {
                                const activeGroupId = showBusModal || editingBus?.transportGroupId;
                                const activeGroup = groups.find(g => g.id === activeGroupId);
                                const isShip = activeGroup?.type === 'SHIP';

                                return (
                                    <>
                                        <div>
                                            <label className="block text-sm font-bold text-slate-700 mb-1">
                                                {isShip ? 'Nama Kapal / Kode Lambung' : 'Nomor Plat Kendaraan'}
                                            </label>
                                            <input
                                                name="nopol"
                                                required
                                                defaultValue={editingBus?.nopol || ''}
                                                placeholder={isShip ? "Contoh: KM. LABOBAR" : "Contoh: DN 1234 XY"}
                                                className="w-full border rounded-xl p-3 text-slate-900 font-mono uppercase"
                                            />
                                            <p className="text-[10px] text-slate-400 mt-1">
                                                {isShip ? 'Masukkan nama kapal beserta kode lambung jika ada.' : 'Pastikan nomor plat sesuai dengan STNK.'}
                                            </p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-bold text-slate-700 mb-1">
                                                {isShip ? 'Kapasitas Penumpang' : 'Jumlah Kursi'}
                                            </label>
                                            <input
                                                name="seats"
                                                type="number"
                                                required
                                                min={1}
                                                defaultValue={editingBus?.seats || (isShip ? 200 : 50)}
                                                placeholder={isShip ? "200" : "50"}
                                                className="w-full border rounded-xl p-3 text-slate-900 font-bold"
                                            />
                                        </div>
                                    </>
                                );
                            })()}

                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowBusModal(null);
                                        setEditingBus(null);
                                    }}
                                    className="flex-1 py-3 font-bold text-slate-500 hover:bg-slate-50 rounded-xl"
                                >
                                    Batal
                                </button>
                                <button type="submit" className="flex-1 py-3 font-bold bg-blue-600 text-white rounded-xl hover:bg-blue-700">
                                    {editingBus ? 'Simpan Perubahan' : 'Simpan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Route Passengers Modal (Inspect Bus Manifest) */}
            {viewPassengersRoute && (
                <RoutePassengersModal
                    route={viewPassengersRoute}
                    onClose={() => setViewPassengersRoute(null)}
                    onSuccess={() => loadData(selectedEventId)}
                />
            )}

            {/* Custom Alert & Warning Confirmation Modal */}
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
