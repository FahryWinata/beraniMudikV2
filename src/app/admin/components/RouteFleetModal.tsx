'use client';

import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
    X, Bus, Ship, Users, ArrowRight, Navigation,
    Clock, Calendar, ChevronRight, Edit3, ShieldAlert
} from 'lucide-react';

type RouteFleetModalProps = {
    route: any; // GroupedRoute
    onClose: () => void;
    onEditRoute?: (route: any) => void;
    onViewPassengers?: (routeForBus: any) => void;
};

export default function RouteFleetModal({
    route,
    onClose,
    onEditRoute,
    onViewPassengers
}: RouteFleetModalProps) {
    // Close on Escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    if (!route) return null;

    const isShip = route.isShip || route.transportGroup?.type === 'SHIP';
    const unitLabel = isShip ? 'Kapal' : 'Bus';
    const IconComp = isShip ? Ship : Bus;
    const buses = route.buses || [];

    // Distinct PO list
    const poMap = new Map<string, any[]>();
    for (const b of buses) {
        const poName = b.transportGroup?.name || b.armada?.name || 'Armada Terdaftar';
        if (!poMap.has(poName)) poMap.set(poName, []);
        poMap.get(poName)?.push(b);
    }
    const uniquePOs = Array.from(poMap.keys());

    const totalSeats = route.capacityTotal || 0;
    const totalUsed = route.capacityUsed || 0;
    const totalRemaining = Math.max(0, totalSeats - totalUsed);
    const overallPct = totalSeats > 0 ? Math.min(Math.round((totalUsed / totalSeats) * 100), 100) : 0;

    return (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm cursor-pointer"
                onClick={onClose}
            />

            {/* Modal Dialog */}
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="relative bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] z-10 border border-slate-100"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-blue-50/80 via-indigo-50/40 to-white">
                    <div className="flex items-center gap-3.5">
                        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-md shrink-0 ${
                            isShip ? 'bg-cyan-600 text-white shadow-cyan-200' : 'bg-blue-600 text-white shadow-blue-200'
                        }`}>
                            <IconComp size={22} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">
                                    Penugasan Armada & {unitLabel}
                                </h3>
                                <span className="text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-black uppercase">
                                    {buses.length} Unit
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="text-xs text-slate-700 font-black uppercase tracking-wider">
                                    {route.origin?.name} <ArrowRight size={11} className="inline mx-1 text-blue-500" /> {route.destination?.name}
                                </span>
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:bg-white hover:text-red-500 rounded-xl transition-all border border-transparent hover:border-slate-200"
                        title="Tutup (Esc)"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Sub-header Information Strip */}
                <div className="px-6 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 text-slate-600 font-semibold flex-wrap">
                        {route.departurePoint && (
                            <span className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700">
                                <Navigation size={12} className="text-green-600 shrink-0" />
                                {route.departurePoint}
                            </span>
                        )}
                        {route.departureDate && (
                            <span className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700">
                                <Calendar size={12} className="text-blue-600 shrink-0" />
                                {new Date(route.departureDate).toLocaleDateString('id-ID', {
                                    weekday: 'short',
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric'
                                })}
                                <Clock size={11} className="text-slate-400 ml-1" />
                                {new Date(route.departureDate).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WITA
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-2 font-bold text-[11px]">
                        <span className="text-slate-500">Total Keterisian:</span>
                        <span className={`px-2 py-0.5 rounded-md font-black ${
                            overallPct >= 100 ? 'bg-red-100 text-red-700' : overallPct >= 70 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                            {totalUsed} / {totalSeats} Kursi ({overallPct}%)
                        </span>
                    </div>
                </div>

                {/* Content: Bus List */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                    {buses.length === 0 ? (
                        <div className="text-center py-12 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                            <ShieldAlert size={36} className="mx-auto text-amber-500 mb-2" />
                            <p className="text-sm font-black text-slate-700">Belum Ada Unit yang Ditugaskan</p>
                            <p className="text-xs text-slate-400 mt-1">Silakan edit rute untuk memilih unit bus.</p>
                        </div>
                    ) : (
                        buses.map((bus: any, idx: number) => {
                            const poName = bus.transportGroup?.name || bus.armada?.name || 'Armada PO';
                            const busSeats = bus.seats || bus.capacityTotal || 0;
                            const busUsed = bus.capacityUsed || 0;
                            const busRemaining = Math.max(0, busSeats - busUsed);
                            const busPct = busSeats > 0 ? Math.min(Math.round((busUsed / busSeats) * 100), 100) : 0;
                            const isBusFull = busSeats > 0 && busUsed >= busSeats;

                            return (
                                <div
                                    key={bus.id || idx}
                                    className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs hover:border-blue-300 hover:shadow-sm transition-all"
                                >
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white font-mono flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                                                {idx + 1}
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="text-xs font-black uppercase text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                                                        {poName}
                                                    </span>
                                                    <span className="text-sm font-black text-slate-900 font-mono tracking-tight">
                                                        {bus.nopol}
                                                    </span>
                                                </div>
                                                <div className="text-xs text-slate-500 font-medium mt-0.5">
                                                    {bus.name} • <strong className="text-slate-700">{busSeats} Kursi</strong>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Action: Lihat Pemudik in this bus */}
                                        <div className="flex items-center gap-2 self-end sm:self-center">
                                            {onViewPassengers && (
                                                <button
                                                    onClick={() => {
                                                        onClose();
                                                        onViewPassengers({
                                                            id: bus.routeId || route.id,
                                                            origin: route.origin,
                                                            destination: route.destination,
                                                            capacityTotal: busSeats,
                                                            capacityUsed: busUsed,
                                                            bus: {
                                                                id: bus.id,
                                                                name: bus.name,
                                                                nopol: bus.nopol,
                                                                seats: busSeats
                                                            }
                                                        });
                                                    }}
                                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-2xs ${
                                                        busUsed > 0
                                                            ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                                                            : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    <Users size={13} />
                                                    <span>{busUsed > 0 ? `${busUsed} Pemudik` : 'Kosong'}</span>
                                                    <ChevronRight size={12} className="opacity-70" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Progress Bar & Seat Details */}
                                    <div className="mt-3">
                                        <div className="flex justify-between items-center text-[11px] font-bold mb-1.5">
                                            <span className="text-slate-600">
                                                Keterisian: <strong className="text-slate-900">{busUsed} / {busSeats} Kursi</strong>
                                            </span>
                                            <span className={`font-black ${
                                                isBusFull ? 'text-red-600' : busPct >= 70 ? 'text-amber-600' : 'text-emerald-600'
                                            }`}>
                                                {busPct}% {isBusFull ? '(Penuh)' : `(Sisa ${busRemaining})`}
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
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
                    <div className="text-xs font-bold text-slate-500">
                        Total: <strong className="text-slate-900">{uniquePOs.length} PO</strong> • <strong className="text-slate-900">{buses.length} Unit Bus</strong> • <strong className="text-blue-600">{totalRemaining} Kursi Terbuka</strong>
                    </div>
                    <div className="flex items-center gap-2">
                        {onEditRoute && (
                            <button
                                onClick={() => {
                                    onClose();
                                    onEditRoute(route);
                                }}
                                className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 hover:text-blue-600 hover:border-blue-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs"
                            >
                                <Edit3 size={13} />
                                <span>Edit Penugasan Bus</span>
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-bold transition-all shadow-xs"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            </motion.div>
        </div>
    );
}

