'use client';

import React, { useState, useMemo } from 'react';
import {
    Bus as BusIcon,
    Plus,
    Search,
    Filter,
    MoreVertical,
    Edit,
    Trash2,
    MapPin,
    Phone,
    Info,
    ChevronDown,
    ChevronUp,
    CheckCircle2,
    AlertCircle,
    Loader2,
    Database,
    Building2,
    UserCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { createArmada, updateArmada, deleteArmada, createBus, updateBus, deleteBus } from '@/actions/armada';

interface ArmadaManagerProps {
    initialArmadas: any[];
    events: any[]; // To get destinations
}

export default function ArmadaManager({ initialArmadas, events }: ArmadaManagerProps) {
    const [armadas, setArmadas] = useState(initialArmadas);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterDest, setFilterDest] = useState('all');
    const [isProcessing, setIsProcessing] = useState(false);

    // Modals
    const [showArmadaModal, setShowArmadaModal] = useState<any>(null); // null, 'create', or armada object
    const [showBusModal, setShowBusModal] = useState<any>(null); // null, {type: 'create', armadaId}, or bus object
    const [expandedArmada, setExpandedArmada] = useState<number | null>(null);

    // Derived Data
    const allDestinations = useMemo(() => {
        const dests: any[] = [];
        events.forEach(event => {
            event.destinations.forEach((d: any) => {
                if (d.region !== 'ORIGIN') { // Ensure we only pick actual destinations
                    dests.push({ ...d, eventName: event.name });
                }
            });
        });
        return dests;
    }, [events]);

    const filteredArmadas = useMemo(() => {
        return armadas.filter(a => {
            const matchesSearch = a.name.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesDest = filterDest === 'all' || a.destinationId.toString() === filterDest;
            return matchesSearch && matchesDest;
        });
    }, [armadas, searchTerm, filterDest]);

    const stats = useMemo(() => {
        let totalBuses = 0;
        let totalSeats = 0;
        let usedSeats = 0;
        armadas.forEach(a => {
            a.buses.forEach((b: any) => {
                totalBuses++;
                totalSeats += b.seats;
                usedSeats += b._count?.registrants || 0;
            });
        });
        return { totalBuses, totalSeats, usedSeats };
    }, [armadas]);

    // Helper for standardized loading
    const runAsyncWithLoading = async (fn: () => Promise<void>) => {
        setIsProcessing(true);
        const minWait = new Promise(resolve => setTimeout(resolve, 800));
        try {
            await fn();
            await minWait;
        } finally {
            setIsProcessing(false);
        }
    };

    // Handlers
    const handleArmadaSubmit = async (formData: FormData) => {
        await runAsyncWithLoading(async () => {
            const res = showArmadaModal === 'create'
                ? await createArmada(formData)
                : await updateArmada(showArmadaModal.id, formData);

            if (res.success) {
                // In a real app, refresh data from server or update state
                window.location.reload(); // Simple refresh to see changes
            } else {
                alert(res.message);
            }
        });
    };

    const handleBusSubmit = async (formData: FormData) => {
        await runAsyncWithLoading(async () => {
            const res = showBusModal.type === 'create'
                ? await createBus(formData)
                : await updateBus(showBusModal.id, formData);

            if (res.success) {
                window.location.reload();
            } else {
                alert(res.message);
            }
        });
    };

    const handleDeleteArmada = async (id: number) => {
        if (!confirm('Hapus armada ini beserta seluruh data bus di dalamnya?')) return;
        await runAsyncWithLoading(async () => {
            const res = await deleteArmada(id);
            if (res.success) window.location.reload();
            else alert(res.message);
        });
    };

    const handleDeleteBus = async (id: number) => {
        if (!confirm('Hapus bus ini?')) return;
        await runAsyncWithLoading(async () => {
            const res = await deleteBus(id);
            if (res.success) window.location.reload();
            else alert(res.message);
        });
    };

    return (
        <div className="max-w-7xl mx-auto space-y-12 pb-24">
            {/* Header & Stats Section */}
            <div className="space-y-10">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
                    <div className="space-y-2">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center shadow-2xl shadow-slate-200">
                                <BusIcon className="text-white" size={24} />
                            </div>
                            <h1 className="text-3xl font-black text-slate-900 tracking-tighter">Manajemen Armada</h1>
                        </div>
                        <p className="text-slate-400 font-bold text-[11px] uppercase tracking-[0.3em] pl-1">Sistem Logistik & Alokasi Kursi</p>
                    </div>

                    <button
                        onClick={() => setShowArmadaModal('create')}
                        className="bg-blue-600 text-white px-10 py-4 rounded-[20px] font-black text-[10px] uppercase tracking-[0.25em] hover:bg-blue-700 transition-all shadow-xl shadow-blue-100 active:scale-95 flex items-center gap-3"
                    >
                        <Plus size={14} strokeWidth={4} />
                        Tambah Armada
                    </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { label: 'Total PO', value: armadas.length, color: 'text-slate-900', icon: Building2 },
                        { label: 'Unit Bus', value: stats.totalBuses, color: 'text-blue-600', icon: BusIcon },
                        { label: 'Total Kursi', value: stats.totalSeats, color: 'text-indigo-600', icon: Database },
                        { label: 'Okupansi', value: stats.usedSeats, color: 'text-emerald-600', icon: CheckCircle2 },
                    ].map((stat, i) => (
                        <div key={i} className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all group cursor-default">
                            <div className="flex justify-between items-start mb-4">
                                <div className="p-3 bg-slate-50 rounded-2xl group-hover:bg-slate-900 group-hover:text-white transition-all duration-300">
                                    <stat.icon size={18} />
                                </div>
                                <span className={`text-3xl font-black ${stat.color}`}>{stat.value}</span>
                            </div>
                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">{stat.label}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Filter Section */}
            <div className="flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-1 w-full group">
                    <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600 transition-colors" size={18} />
                    <input
                        type="text"
                        placeholder="Cari Nama PO atau Armada..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-white border border-slate-100 rounded-[24px] py-5 pl-16 pr-8 font-bold text-slate-900 placeholder:text-slate-300 focus:ring-8 focus:ring-slate-50 focus:border-slate-200 transition-all outline-none text-sm shadow-sm"
                    />
                </div>
                <div className="relative w-full md:w-72 group">
                    <Filter className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600" size={18} />
                    <select
                        value={filterDest}
                        onChange={(e) => setFilterDest(e.target.value)}
                        className="w-full bg-white border border-slate-100 rounded-[24px] py-5 pl-16 pr-12 font-black text-[10px] uppercase tracking-[0.2em] text-slate-500 focus:ring-8 focus:ring-slate-50 focus:border-slate-200 transition-all outline-none appearance-none cursor-pointer shadow-sm"
                    >
                        <option value="all">Semua Rute</option>
                        {allDestinations.map(d => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none transition-transform duration-300 group-hover:translate-y-[-2px]" size={16} />
                </div>
            </div>

            {/* Armada Listing */}
            <div className="grid grid-cols-1 gap-12">
                <AnimatePresence mode='popLayout'>
                    {filteredArmadas.map((armada) => (
                        <motion.div
                            layout
                            key={armada.id}
                            initial={{ opacity: 0, y: 30 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            className="bg-white rounded-[48px] border border-slate-100 shadow-sm overflow-hidden hover:shadow-2xl hover:shadow-slate-200/50 transition-all duration-500"
                        >
                            <div className="p-10 lg:p-14">
                                <div className="flex flex-col lg:flex-row gap-12">
                                    {/* PO Profile */}
                                    <div className="lg:w-[350px] space-y-10">
                                        <div className="space-y-6">
                                            <div className="flex justify-between items-start">
                                                <div className="space-y-2">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className={`w-2 h-2 rounded-full ${armada.status ? 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.5)]' : 'bg-slate-300'}`} />
                                                        <span className="text-[11px] font-black uppercase tracking-[0.3em] text-slate-400">
                                                            {armada.status ? 'Operasional' : 'Nonaktif'}
                                                        </span>
                                                    </div>
                                                    <h3 className="text-3xl font-black text-slate-900 tracking-tighter leading-none">{armada.name}</h3>
                                                </div>
                                                <div className="flex gap-1.5">
                                                    <button onClick={() => setShowArmadaModal(armada)} className="p-3 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded-2xl transition-all">
                                                        <Edit size={18} />
                                                    </button>
                                                    <button onClick={() => handleDeleteArmada(armada.id)} className="p-3 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all">
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="p-8 bg-slate-50/50 rounded-[40px] border border-slate-100/50 space-y-6">
                                                <div className="flex items-center gap-5">
                                                    <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center border border-slate-100">
                                                        <MapPin size={20} className="text-blue-600" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Rute Mudik Utama</p>
                                                        <p className="text-base font-black text-slate-900 truncate">{armada.destination?.name}</p>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-8">
                                                    <div className="space-y-1.5">
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Hub Terminal</p>
                                                        <p className="text-xs font-bold text-slate-700 leading-relaxed">{armada.terminal || '-'}</p>
                                                    </div>
                                                    <div className="space-y-1.5">
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Layanan Hotline</p>
                                                        <p className="text-xs font-bold text-slate-700 leading-relaxed">{armada.phone || '-'}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            onClick={() => setShowBusModal({ type: 'create', armadaId: armada.id })}
                                            className="w-full py-5 rounded-[28px] bg-slate-900 text-white font-black text-[10px] uppercase tracking-[0.3em] hover:bg-blue-600 transition-all flex items-center justify-center gap-4 group shadow-xl shadow-slate-200 outline-none"
                                        >
                                            <div className="w-8 h-8 bg-white/10 rounded-xl flex items-center justify-center group-hover:bg-white group-hover:text-blue-600 transition-all">
                                                <Plus size={14} strokeWidth={4} />
                                            </div>
                                            Inbound Unit Bus
                                        </button>
                                    </div>

                                    {/* Bus Listing */}
                                    <div className="flex-1 lg:pl-14 lg:border-l lg:border-slate-50">
                                        <div className="flex justify-between items-center mb-10">
                                            <div className="flex items-center gap-5">
                                                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center shadow-inner">
                                                    <BusIcon className="text-slate-900" size={24} />
                                                </div>
                                                <h4 className="text-[14px] font-black text-slate-900 uppercase tracking-[0.25em]">
                                                    Unit Tersedia ({armada.buses?.length || 0})
                                                </h4>
                                            </div>
                                            <button
                                                onClick={() => setExpandedArmada(expandedArmada === armada.id ? null : armada.id)}
                                                className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:text-blue-700 px-6 py-3 hover:bg-blue-50/50 rounded-2xl transition-all"
                                            >
                                                {expandedArmada === armada.id ? 'Tutup Daftar' : 'Lihat Seluruhnya'}
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                                            <AnimatePresence mode='popLayout'>
                                                {(expandedArmada === armada.id ? armada.buses : armada.buses?.slice(0, 3)).map((bus: any) => {
                                                    const used = bus._count?.registrants || 0;
                                                    const percent = Math.min(100, (used / bus.seats) * 100);

                                                    return (
                                                        <motion.div
                                                            layout
                                                            key={bus.id}
                                                            initial={{ opacity: 0, scale: 0.95 }}
                                                            animate={{ opacity: 1, scale: 1 }}
                                                            className="p-8 rounded-[40px] border border-slate-100 bg-white hover:border-blue-200 hover:shadow-2xl hover:shadow-blue-100/40 transition-all group/bus relative overflow-hidden"
                                                        >
                                                            <div className="flex justify-between items-start mb-8">
                                                                <div className="space-y-3">
                                                                    <div className="flex items-center gap-2.5">
                                                                        <span className="text-[11px] font-black px-3 py-1.5 bg-slate-900 text-white rounded-xl tracking-wider uppercase shadow-lg shadow-slate-200">
                                                                            {bus.nopol}
                                                                        </span>
                                                                        {used >= bus.seats && (
                                                                            <span className="text-[10px] font-black text-rose-600 px-3 py-1.5 bg-rose-50 rounded-xl uppercase tracking-tighter shadow-sm border border-rose-100">Full</span>
                                                                        )}
                                                                    </div>
                                                                    <h5 className="font-black text-slate-900 text-lg tracking-tighter truncate max-w-[160px]">{bus.name}</h5>
                                                                </div>
                                                                <div className="flex gap-1.5 opacity-0 group-hover/bus:opacity-100 transition-all translate-y-3 group-hover:translate-y-0">
                                                                    <button onClick={() => setShowBusModal(bus)} className="p-2.5 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all">
                                                                        <Edit size={16} />
                                                                    </button>
                                                                    <button onClick={() => handleDeleteBus(bus.id)} className="p-2.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                                                                        <Trash2 size={16} />
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            <div className="space-y-4">
                                                                <div className="flex justify-between items-end">
                                                                    <span className="text-[11px] font-black text-slate-300 uppercase tracking-widest">Okupansi</span>
                                                                    <span className="text-sm font-black text-slate-900">{used} / {bus.seats} Kursi</span>
                                                                </div>
                                                                <div className="h-2.5 bg-slate-50 rounded-full overflow-hidden border border-slate-100/50 p-0.5">
                                                                    <motion.div
                                                                        initial={{ width: 0 }}
                                                                        animate={{ width: `${percent}%` }}
                                                                        className={`h-full rounded-full transition-colors duration-500 ${percent >= 100 ? 'bg-rose-500' : 'bg-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.5)]'}`}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </motion.div>
                                                    );
                                                })}
                                            </AnimatePresence>

                                            {(!armada.buses || armada.buses.length === 0) && (
                                                <div className="col-span-full py-24 text-center border-2 border-dashed border-slate-100 rounded-[48px] bg-slate-50/20 group hover:bg-slate-50/50 transition-all duration-500">
                                                    <div className="w-20 h-20 bg-white rounded-[32px] flex items-center justify-center mx-auto mb-6 shadow-sm border border-slate-100 group-hover:scale-110 group-hover:shadow-xl transition-all duration-500">
                                                        <BusIcon className="text-slate-200" size={32} />
                                                    </div>
                                                    <p className="text-[12px] font-black text-slate-300 uppercase tracking-[0.4em]">Kosong / Belum Ada Unit</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    ))}

                    {filteredArmadas.length === 0 && (
                        <div className="py-48 text-center">
                            <motion.div
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                className="w-40 h-40 bg-slate-50 text-slate-100 rounded-[64px] flex items-center justify-center mx-auto mb-12 shadow-inner"
                            >
                                <Search size={64} />
                            </motion.div>
                            <h3 className="text-3xl font-black text-slate-900 mb-4 tracking-tighter">Pencarian Tidak Ditemukan</h3>
                            <p className="text-slate-400 font-bold text-[12px] uppercase tracking-[0.4em]">Cobalah kata kunci lain atau bersihkan rute</p>
                        </div>
                    )}
                </AnimatePresence>
            </div>

            {/* Modals Section */}
            <AnimatePresence>
                {showArmadaModal && (
                    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowArmadaModal(null)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl" />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 30 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 30 }}
                            className="relative bg-white rounded-[40px] w-full max-w-xl shadow-2xl p-10 border border-slate-100 overflow-hidden"
                        >
                            <div className="mb-10 flex items-center gap-6">
                                <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200 shrink-0">
                                    <Building2 className="text-white" size={24} />
                                </div>
                                <div>
                                    <span className="text-[10px] font-black text-blue-600 uppercase tracking-[0.4em] mb-1 block">Fleet Management</span>
                                    <h3 className="text-2xl font-black text-slate-900 tracking-tighter">
                                        {showArmadaModal === 'create' ? 'Daftarkan Armada' : 'Perbarui Armada'}
                                    </h3>
                                </div>
                            </div>

                            <form action={handleArmadaSubmit} className="space-y-6">
                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Entitas Bisnis / Nama PO Bus</label>
                                    <input name="name" required defaultValue={showArmadaModal?.name || ''} placeholder="PO. Berani Mudik" className="w-full border border-slate-100 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200 transition-all outline-none font-bold text-sm shadow-sm" />
                                </div>

                                <div className="grid grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Kontak Admin</label>
                                        <input name="phone" required defaultValue={showArmadaModal?.phone || ''} placeholder="08..." className="w-full border border-slate-100 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200 transition-all outline-none font-bold text-sm shadow-sm" />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Base Terminal</label>
                                        <input name="terminal" defaultValue={showArmadaModal?.terminal || ''} placeholder="Terminal Utama" className="w-full border border-slate-100 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200 transition-all outline-none font-bold text-sm shadow-sm" />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Delegasi Rute Mudik</label>
                                    <div className="relative">
                                        <select name="destinationId" required defaultValue={showArmadaModal?.destinationId || ''} className="w-full border border-slate-100 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200 transition-all outline-none font-bold text-sm shadow-sm appearance-none cursor-pointer">
                                            <option value="">Pilih rute mudik...</option>
                                            {allDestinations.map(d => (
                                                <option key={d.id} value={d.id}>{d.name} ({d.eventName})</option>
                                            ))}
                                        </select>
                                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Alamat Kantor</label>
                                    <textarea name="address" defaultValue={showArmadaModal?.address || ''} rows={2} className="w-full border border-slate-100 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200 transition-all outline-none font-bold text-sm shadow-sm resize-none" />
                                </div>

                                <input type="hidden" name="status" value="true" />

                                <div className="flex gap-4 pt-6">
                                    <button type="button" disabled={isProcessing} onClick={() => setShowArmadaModal(null)} className="flex-1 py-4 font-black text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-2xl transition-all uppercase text-[10px] tracking-widest">Batal</button>
                                    <button type="submit" disabled={isProcessing} className="flex-[2] py-4 font-black bg-blue-600 text-white rounded-2xl hover:bg-blue-700 shadow-xl shadow-blue-100 transition-all active:scale-95 uppercase text-[10px] tracking-widest flex items-center justify-center gap-3">
                                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan Data"}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}

                {showBusModal && (
                    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowBusModal(null)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl" />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 30 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 30 }}
                            className="relative bg-white rounded-[40px] w-full max-w-md shadow-2xl p-10 border border-slate-100 overflow-hidden"
                        >
                            <div className="mb-10 flex items-center gap-6">
                                <div className="w-14 h-14 bg-slate-900 rounded-2xl flex items-center justify-center shadow-lg shadow-slate-200 shrink-0">
                                    <BusIcon className="text-white" size={24} />
                                </div>
                                <div>
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mb-1 block">Unit Inventory</span>
                                    <h3 className="text-2xl font-black text-slate-900 tracking-tighter">
                                        {showBusModal.type === 'create' ? 'Tambah Unit' : 'Edit Unit'}
                                    </h3>
                                </div>
                            </div>

                            <form action={handleBusSubmit} className="space-y-6">
                                {showBusModal.type === 'create' && <input type="hidden" name="armadaId" value={showBusModal.armadaId} />}

                                {/* Helper field for name to mirror nopol if needed, or backend can handle it */}
                                <input type="hidden" name="name" value="" />

                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nomor Plat / Identitas Unit</label>
                                    <input
                                        name="nopol"
                                        required
                                        defaultValue={showBusModal?.nopol || ''}
                                        placeholder="Contoh: DN 1234 YX atau KM. LABOBAR"
                                        className="w-full border border-slate-100 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-slate-100 focus:border-slate-200 transition-all outline-none font-bold text-sm shadow-sm uppercase"
                                    />
                                    <p className="text-[10px] text-slate-400 font-medium ml-1">
                                        Gunakan Nomor Polisi untuk Bus atau Nama Kapal untuk Kapal Laut.
                                    </p>
                                </div>

                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Kapasitas Kursi</label>
                                    <input
                                        name="seats"
                                        type="number"
                                        min="1"
                                        required
                                        defaultValue={showBusModal?.seats || 40}
                                        className="w-full border border-slate-100 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-slate-100 focus:border-slate-200 transition-all outline-none font-bold text-sm shadow-sm"
                                    />
                                </div>

                                {showBusModal.type !== 'create' && (
                                    <div className="space-y-2">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Status Operasi</label>
                                        <div className="relative">
                                            <select name="status" required defaultValue={showBusModal?.status || 'Aktif'} className="w-full border border-slate-100 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-slate-100 focus:border-slate-200 transition-all outline-none font-bold text-sm shadow-sm appearance-none cursor-pointer">
                                                <option value="Aktif">Aktif / Tersedia</option>
                                                <option value="Penuh">Penuh</option>
                                                <option value="Perbaikan">Maintenance</option>
                                            </select>
                                            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                        </div>
                                    </div>
                                )}

                                <div className="flex gap-4 pt-6">
                                    <button type="button" disabled={isProcessing} onClick={() => setShowBusModal(null)} className="flex-1 py-4 font-black text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-2xl transition-all uppercase text-[10px] tracking-widest">Batal</button>
                                    <button type="submit" disabled={isProcessing} className="flex-[2] py-4 font-black bg-slate-900 text-white rounded-2xl hover:bg-black shadow-xl shadow-slate-100 transition-all active:scale-95 uppercase text-[10px] tracking-widest flex items-center justify-center gap-3">
                                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Deploy Unit"}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Global Loader Overlay */}
            <AnimatePresence>
                {isProcessing && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[500] flex items-center justify-center bg-slate-900/40 backdrop-blur-[40px]"
                    >
                        <div className="flex flex-col items-center gap-10 bg-white p-16 rounded-[60px] shadow-2xl border border-slate-100 scale-110">
                            <div className="relative">
                                <motion.div
                                    animate={{ rotate: 360, scale: [1, 1.05, 1] }}
                                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                                    className="w-24 h-24 border-[6px] border-slate-50 border-t-blue-600 rounded-full"
                                />
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Database className="text-blue-600" size={32} />
                                </div>
                            </div>
                            <div className="text-center space-y-2">
                                <h4 className="font-black text-slate-900 tracking-tighter uppercase text-sm">Synchronizing Dynamics</h4>
                                <p className="text-slate-400 text-[10px] font-black tracking-[0.4em] uppercase animate-pulse">Processing Allocation</p>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
