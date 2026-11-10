'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X, FileText, Download, Printer, Filter,
    Bus, MapPin, Check, ChevronDown, Loader2, FolderArchive
} from 'lucide-react';

type ManifestFilterModalProps = {
    isOpen: boolean;
    onClose: () => void;
    routes: any[];
    onPrint: (selectedRoutes: any[], format: 'pdf' | 'xlsx') => Promise<void>;
    isPrinting: boolean;
};

export default function ManifestFilterModal({
    isOpen,
    onClose,
    routes,
    onPrint,
    isPrinting
}: ManifestFilterModalProps) {
    const [filterArmada, setFilterArmada] = useState<string>('all');
    const [filterTujuan, setFilterTujuan] = useState<string>('all');
    const [filterBus, setFilterBus] = useState<string>('all');
    const [isExportingZip, setIsExportingZip] = useState(false);

    // Close on Escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    // Get unique values for filters
    const armadas = useMemo(() => {
        const unique = new Set(routes.map(r => r.transportGroup?.name).filter(Boolean));
        return Array.from(unique).sort();
    }, [routes]);

    const tujuans = useMemo(() => {
        const unique = new Set(routes.map(r => r.destination?.name).filter(Boolean));
        return Array.from(unique).sort();
    }, [routes]);

    const filteredOptions = useMemo(() => {
        return routes.filter(r => {
            const matchArmada = filterArmada === 'all' || r.transportGroup?.name === filterArmada;
            const matchTujuan = filterTujuan === 'all' || r.destination?.name === filterTujuan;
            return matchArmada && matchTujuan;
        });
    }, [routes, filterArmada, filterTujuan]);

    const buses = useMemo(() => {
        const unique = new Set(filteredOptions.map(r => r.bus?.nopol).filter(Boolean));
        return Array.from(unique).sort();
    }, [filteredOptions]);

    const finalSelectedRoutes = useMemo(() => {
        return filteredOptions.filter(r => {
            return filterBus === 'all' || r.bus?.nopol === filterBus;
        });
    }, [filteredOptions, filterBus]);

    const handlePrint = (format: 'pdf' | 'xlsx') => {
        if (finalSelectedRoutes.length === 0) {
            alert('Tidak ada rute yang dipilih.');
            return;
        }
        onPrint(finalSelectedRoutes, format);
    };

    const handleExportZip = async () => {
        if (finalSelectedRoutes.length === 0) return;
        setIsExportingZip(true);
        try {
            const routeIdParam = finalSelectedRoutes.length === 1 ? finalSelectedRoutes[0].id : 'all';
            const res = await fetch(`/api/admin/export-bundle?routeId=${routeIdParam}&status=Approved`);
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || 'Gagal download ZIP');
            }
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Bundle-Rute-Manifest-${new Date().toISOString().slice(0, 10)}.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        } catch (e: any) {
            alert(e.message || 'Gagal ekspor bundle ZIP');
        } finally {
            setIsExportingZip(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                onClick={onClose}
            />
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="relative bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden"
            >
                {/* Header */}
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-200">
                            <FileText size={20} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">Cetak Manifest</h3>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Pilih rute & format laporan</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:bg-white hover:text-red-500 rounded-xl transition-all border border-transparent hover:border-slate-100">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 space-y-6">
                    {/* Filters */}
                    <div className="grid grid-cols-1 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Filter Armada</label>
                            <div className="relative">
                                <Bus className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                <select
                                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all appearance-none font-bold text-slate-700"
                                    value={filterArmada}
                                    onChange={(e) => {
                                        setFilterArmada(e.target.value);
                                        setFilterBus('all'); // Reset bus filter when armada changes
                                    }}
                                >
                                    <option value="all">Semua Armada</option>
                                    {armadas.map(a => <option key={a} value={a}>{a}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Filter Tujuan</label>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                <select
                                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all appearance-none font-bold text-slate-700"
                                    value={filterTujuan}
                                    onChange={(e) => {
                                        setFilterTujuan(e.target.value);
                                        setFilterBus('all'); // Reset bus filter when tujuan changes
                                    }}
                                >
                                    <option value="all">Semua Tujuan</option>
                                    {tujuans.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Pilih Bus Spesifik</label>
                            <div className="relative">
                                <Bus className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                <select
                                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all appearance-none font-bold text-slate-700 disabled:opacity-50"
                                    value={filterBus}
                                    onChange={(e) => setFilterBus(e.target.value)}
                                    disabled={buses.length === 0}
                                >
                                    <option value="all">Semua Bus ({buses.length})</option>
                                    {buses.map(b => <option key={b} value={b}>{b}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest leading-none">Total Rute Terpilih</p>
                            <p className="text-xl font-black text-emerald-700 mt-1">{finalSelectedRoutes.length} <span className="text-xs font-bold uppercase">Bus</span></p>
                        </div>
                        <Check className="text-emerald-400" size={24} />
                    </div>

                    {/* Actions */}
                    <div className="space-y-2.5 pt-2">
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={() => handlePrint('pdf')}
                                disabled={isPrinting || isExportingZip || finalSelectedRoutes.length === 0}
                                className="flex items-center justify-center gap-2 py-3 bg-slate-900 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all hover:bg-black active:scale-95 disabled:opacity-50 disabled:scale-100 shadow-sm"
                            >
                                {isPrinting ? <Loader2 className="animate-spin" size={16} /> : <Printer size={16} />}
                                Cetak PDF
                            </button>
                            <button
                                onClick={() => handlePrint('xlsx')}
                                disabled={isPrinting || isExportingZip || finalSelectedRoutes.length === 0}
                                className="flex items-center justify-center gap-2 py-3 bg-emerald-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all hover:bg-emerald-700 active:scale-95 disabled:opacity-50 disabled:scale-100 shadow-sm shadow-emerald-200"
                            >
                                {isPrinting ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
                                Export XLSX
                            </button>
                        </div>
                        <button
                            onClick={handleExportZip}
                            disabled={isPrinting || isExportingZip || finalSelectedRoutes.length === 0}
                            className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-600 hover:text-white rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 shadow-xs"
                        >
                            {isExportingZip ? <Loader2 className="animate-spin" size={16} /> : <FolderArchive size={16} />}
                            Download Bundle ZIP (Excel + KTP/KK)
                        </button>
                    </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 text-center">
                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">
                        Manifest akan digenerate otomatis per halaman untuk setiap bus
                    </p>
                </div>
            </motion.div>
        </div>
    );
}
