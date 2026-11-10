'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Bus, Loader2, AlertCircle, Check, Users, MapPin, ChevronRight } from 'lucide-react';
import { getBuses } from '@/actions/bus';
import { changeRegistrantBus } from '@/actions/verification';
import { useToast } from './ToastProvider';

type ChangeArmadaModalProps = {
    registrant: any;
    onClose: () => void;
    onSuccess: () => void;
};

export default function ChangeArmadaModal({ registrant, onClose, onSuccess }: ChangeArmadaModalProps) {
    const toast = useToast();
    const [buses, setBuses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedBusId, setSelectedBusId] = useState<number | null>(null);

    useEffect(() => {
        const fetchBuses = async () => {
            setLoading(true);
            try {
                // If the registrant already has a bus, we use that destinationId
                let destId = registrant.bus?.destinationId;

                // If not (e.g., status is "Disetujui - Menunggu Armada"), 
                // we'll fetch all buses first and filter by destination name manually or 
                // better: find destination by name first (but we don't have getDestinationByName here)
                // For now, let's fetch ALL active buses and filter by the 'tujuan' string
                const allBuses = await getBuses();
                const filteredBuses = allBuses.filter((b: any) => {
                    const cleanTujuan = registrant.tujuan?.replace(/^(KAB\. |KABUPATEN |KOTA )/i, '').trim().toLowerCase();

                    // Check direct destination mapping
                    const directMatch = b.destination?.name && (
                        b.destination.name.toLowerCase() === registrant.tujuan?.toLowerCase() ||
                        b.destination.name.toLowerCase().includes(cleanTujuan) ||
                        cleanTujuan?.includes(b.destination.name.toLowerCase().replace(/^(kab\. |kabupaten |kota )/i, '').trim())
                    );

                    // Check route-based mapping
                    const routeMatch = b.routes?.some((r: any) =>
                        (r.eventId === registrant.eventId) &&
                        r.destination?.name && (
                            r.destination.name.toLowerCase() === registrant.tujuan?.toLowerCase() ||
                            r.destination.name.toLowerCase().includes(cleanTujuan) ||
                            cleanTujuan?.includes(r.destination.name.toLowerCase().replace(/^(kab\. |kabupaten |kota )/i, '').trim())
                        )
                    );

                    return directMatch || routeMatch;
                });

                setBuses(filteredBuses);
            } catch (error) {
                console.error('Failed to fetch buses:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchBuses();
    }, [registrant.bus?.destinationId, registrant.tujuan]);

    const handleConfirm = async () => {
        if (!selectedBusId) return;
        setIsSubmitting(true);
        try {
            const res = await changeRegistrantBus(registrant.id, selectedBusId);
            if (res.success) {
                toast.success('Berhasil!', (res as any).message || 'Armada berhasil dipindahkan.');
                onSuccess();
            } else {
                toast.error('Gagal', (res as any).error || 'Terjadi kesalahan saat memindahkan armada.');
            }
        } catch (error) {
            toast.error('Kesalahan Sistem', 'Gagal menghubungi server.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const passengerCount = registrant.passengerCount || 1;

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
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="relative bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
                {/* Header */}
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-200">
                            <Bus size={20} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">Ganti Armada</h3>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{registrant.bookingCode}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:bg-white hover:text-red-500 rounded-xl transition-all border border-transparent hover:border-slate-100">
                        <X size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* User Info Card */}
                    <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center font-black text-blue-600 shadow-sm border border-blue-100">
                                {registrant.nama.substring(0, 2).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="font-black text-slate-900 truncate">{registrant.nama}</p>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-[9px] font-black uppercase">
                                        <Users size={8} /> {passengerCount} Penumpang
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[9px] font-black uppercase">
                                        <MapPin size={8} /> {registrant.tujuan}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Current Armada (Hidden if none) */}
                    {registrant.bus && (
                        <div className="space-y-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Armada Saat Ini</p>
                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 opacity-60">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-xs italic">
                                            {registrant.bus.Armada?.name?.substring(0, 1) || 'B'}
                                        </div>
                                        <div>
                                            <p className="text-xs font-black text-slate-700">{registrant.bus.Armada?.name || registrant.bus.transportGroup?.name || registrant.bus.name}</p>
                                            <p className="text-[10px] text-slate-500 font-mono mt-0.5">{registrant.bus.nopol}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-black text-blue-600 uppercase">Kursi {registrant.seatNumber}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Bus Selection */}
                    <div className="space-y-3">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Pilih Armada Baru</p>

                        {loading ? (
                            <div className="py-12 flex flex-col items-center gap-3">
                                <Loader2 className="animate-spin text-blue-600" size={32} />
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Mencari Armada...</p>
                            </div>
                        ) : buses.length === 0 ? (
                            <div className="p-8 text-center bg-slate-50 rounded-3xl border border-dashed border-slate-200">
                                <AlertCircle className="text-slate-300 mx-auto mb-3" size={32} />
                                <p className="text-xs font-bold text-slate-400 uppercase">Tidak ada armada lain tersedia</p>
                                <p className="text-[10px] text-slate-400 mt-1">Pastikan ada bus lain dengan tujuan yang sama.</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {buses.map((bus) => {
                                    // Find matching active route for this registrant's destination
                                    const matchingRoute = bus.routes?.find((r: any) => {
                                        const cleanTujuan = registrant.tujuan?.toLowerCase()
                                            .replace(/^(kab\. |kabupaten |kota )/i, '')
                                            .trim();
                                        return r.destination?.name && (
                                            r.destination.name.toLowerCase() === registrant.tujuan?.toLowerCase() ||
                                            r.destination.name.toLowerCase().includes(cleanTujuan) ||
                                            cleanTujuan?.includes(r.destination.name.toLowerCase().replace(/^(kab\. |kabupaten |kota )/i, '').trim())
                                        );
                                    });

                                    // Bus physical capacity
                                    const physicalAvailable = bus.seats - (bus._count?.registrants || 0);

                                    // Route capacity (if specific route found)
                                    const routeAvailable = matchingRoute
                                        ? matchingRoute.capacityTotal - matchingRoute.capacityUsed
                                        : physicalAvailable;

                                    // Use the most restrictive one
                                    const available = Math.min(physicalAvailable, routeAvailable);

                                    const isCurrent = bus.id === registrant.busId;
                                    const canFit = available >= passengerCount;
                                    const isFull = available <= 0;
                                    const isSelected = selectedBusId === bus.id;

                                    return (
                                        <button
                                            key={bus.id}
                                            disabled={isCurrent || !canFit || isSubmitting}
                                            onClick={() => setSelectedBusId(bus.id)}
                                            className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-center justify-between group ${isSelected
                                                ? 'border-blue-600 bg-blue-50/50 shadow-md shadow-blue-100'
                                                : isCurrent
                                                    ? 'border-slate-100 bg-slate-50 opacity-40 cursor-not-allowed'
                                                    : !canFit
                                                        ? 'border-rose-100 bg-rose-50/30 opacity-60 cursor-not-allowed'
                                                        : 'border-slate-100 hover:border-blue-200 hover:bg-slate-50/50'
                                                }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black transition-colors ${isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400 group-hover:bg-blue-100 group-hover:text-blue-600'
                                                    }`}>
                                                    <Bus size={18} />
                                                </div>
                                                <div>
                                                    <p className={`text-[10px] font-black uppercase tracking-widest mb-0.5 ${isSelected ? 'text-blue-400' : 'text-slate-400'}`}>
                                                        {bus.Armada?.name || bus.transportGroup?.name || bus.name}
                                                    </p>
                                                    <p className={`text-sm font-black tracking-tight ${isSelected ? 'text-blue-900' : 'text-slate-700'}`}>
                                                        {bus.nopol}
                                                    </p>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${isFull ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-700'
                                                            }`}>
                                                            {isFull ? 'Penuh' : `${available} Kursi Sisa`}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center">
                                                {isCurrent ? (
                                                    <span className="text-[9px] font-black text-slate-400 uppercase bg-slate-200 px-2 py-1 rounded-lg">Aktif</span>
                                                ) : !canFit ? (
                                                    <span className="text-[9px] font-black text-rose-400 uppercase">Sisa {available}</span>
                                                ) : isSelected ? (
                                                    <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-200 animate-in zoom-in">
                                                        <Check size={14} strokeWidth={3} />
                                                    </div>
                                                ) : (
                                                    <ChevronRight size={18} className="text-slate-300 group-hover:text-blue-400 transition-colors" />
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex flex-col gap-3">
                    {!selectedBusId && buses.length > 0 && (
                        <div className="flex items-center gap-2 text-[10px] font-bold text-amber-600 bg-amber-50 px-3 py-2 rounded-xl mb-1 border border-amber-100">
                            <AlertCircle size={12} /> Pilih salah satu armada cadangan di atas.
                        </div>
                    )}
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 px-6 py-3.5 border border-slate-200 text-slate-600 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-white hover:text-slate-900 transition-all font-mono"
                        >
                            Batal
                        </button>
                        <button
                            disabled={!selectedBusId || isSubmitting}
                            onClick={handleConfirm}
                            className={`flex-[2] px-6 py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-xl ${!selectedBusId || isSubmitting
                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                : 'bg-slate-900 text-white hover:bg-black hover:shadow-black/20'
                                }`}
                        >
                            {isSubmitting ? <Loader2 className="animate-spin" size={16} /> : <Check size={16} strokeWidth={3} />}
                            {isSubmitting ? 'Memproses...' : 'Konfirmasi Pindah'}
                        </button>
                    </div>
                </div>
            </motion.div>
        </div>
    );
}
