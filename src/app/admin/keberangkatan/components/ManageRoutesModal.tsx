'use client';

import React, { useState, useEffect } from 'react';
import { X, Check, Search, Bus, Filter } from 'lucide-react';
import { assignRoutesToDate, getDepartureGroups, RouteItem, unscheduleRoutes } from '@/actions/departure';
import { getRoutes } from '@/actions/route';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';

interface ManageRoutesModalProps {
    eventId: number;
    dateIso: string; // The target schedule date
    onClose: () => void;
    onSuccess: () => void;
}

export default function ManageRoutesModal({ eventId, dateIso, onClose, onSuccess }: ManageRoutesModalProps) {
    const [routes, setRoutes] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState<'ALL' | 'UNSCHEDULED' | 'CURRENT'>('ALL');

    // Selection State
    const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
    const [originalIds, setOriginalIds] = useState<Set<number>>(new Set()); // IDs already in this schedule
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        loadRoutes();
    }, []);

    const loadRoutes = async () => {
        setIsLoading(true);
        const allRoutes = await getRoutes(eventId);

        const targetDate = dateIso === 'TBA' ? null : new Date(dateIso).toISOString();

        // Mark initially selected routes (those already assigned to this date)
        const currentScheduleIds = new Set<number>();

        allRoutes.forEach((r: any) => {
            const rDate = r.departureDate ? new Date(r.departureDate).toISOString() : null;
            // logic check: if dates match down to minute or both null
            if (rDate === targetDate) {
                currentScheduleIds.add(r.id);
            }
        });

        setOriginalIds(currentScheduleIds);
        setSelectedIds(currentScheduleIds);
        setRoutes(allRoutes);
        setIsLoading(false);
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            // Calculate changes
            const addedIds: number[] = [];
            const removedIds: number[] = [];

            // Find Added
            selectedIds.forEach(id => {
                if (!originalIds.has(id)) addedIds.push(id);
            });

            // Find Removed
            originalIds.forEach(id => {
                if (!selectedIds.has(id)) removedIds.push(id);
            });

            const promises = [];
            if (addedIds.length > 0 && dateIso !== 'TBA') {
                promises.push(assignRoutesToDate(eventId, addedIds, new Date(dateIso)));
            }
            if (removedIds.length > 0) {
                promises.push(unscheduleRoutes(removedIds));
            }

            await Promise.all(promises);
            onSuccess();
        } catch (e) {
            console.error(e);
            alert('Gagal menyimpan perubahan rute.');
        } finally {
            setIsSaving(false);
        }
    };

    const toggleSelection = (id: number) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedIds(newSet);
    };

    // Filtering Logic
    const filteredRoutes = routes.filter(r => {
        // Search Filter
        const searchMatch =
            r.origin.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            r.destination.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            r.bus?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            r.bus?.nopol?.toLowerCase().includes(searchTerm.toLowerCase());

        if (!searchMatch) return false;

        // Type Filter
        const rDate = r.departureDate ? new Date(r.departureDate).toISOString() : null;
        const targetDate = dateIso === 'TBA' ? null : new Date(dateIso).toISOString();
        const isInCurrent = rDate === targetDate;
        const isUnscheduled = !r.departureDate;

        if (filterType === 'CURRENT') return isInCurrent;
        if (filterType === 'UNSCHEDULED') return isUnscheduled;

        return true;
    });

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl relative overflow-hidden">
                {/* Header */}
                <div className="p-6 border-b border-slate-100 flex justify-between items-start bg-slate-50/50">
                    <div>
                        <h3 className="text-xl font-black text-slate-900">Kelola Rute</h3>
                        <p className="text-sm font-medium text-slate-500 mt-1">
                            {dateIso === 'TBA'
                                ? 'Rute Tanpa Jadwal'
                                : `Jadwal: ${format(new Date(dateIso), 'EEEE, d MMMM yyyy HH:mm', { locale: id })}`}
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Toolbar */}
                <div className="p-4 border-b border-slate-100 flex gap-4 bg-white z-10">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Cari Asal, Tujuan, atau Bus..."
                            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="flex bg-slate-100 p-1 rounded-xl">
                        {(['ALL', 'UNSCHEDULED', 'CURRENT'] as const).map(type => (
                            <button
                                key={type}
                                onClick={() => setFilterType(type)}
                                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${filterType === type ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                {type === 'ALL' && 'Semua'}
                                {type === 'UNSCHEDULED' && 'Belum Ada Jadwal'}
                                {type === 'CURRENT' && 'Terpilih'}
                            </button>
                        ))}
                    </div>
                </div>

                {/* List */}
                <div className="flex-1 overflow-y-auto p-2 bg-slate-50 space-y-1">
                    {isLoading ? (
                        <div className="py-20 text-center text-slate-400 font-medium animate-pulse">Memuat rute...</div>
                    ) : filteredRoutes.length === 0 ? (
                        <div className="py-20 text-center text-slate-400 font-medium">Tidak ada rute ditemukan.</div>
                    ) : (
                        filteredRoutes.map(route => {
                            const isSelected = selectedIds.has(route.id);
                            const hasOtherSchedule = route.departureDate && !selectedIds.has(route.id) && !originalIds.has(route.id);

                            return (
                                <div
                                    key={route.id}
                                    onClick={() => toggleSelection(route.id)}
                                    className={`p-3 rounded-xl border flex items-center gap-4 cursor-pointer transition-all group ${isSelected
                                            ? 'bg-blue-50/50 border-blue-200 shadow-sm'
                                            : 'bg-white border-slate-100 hover:border-blue-200 hover:shadow-sm'
                                        }`}
                                >
                                    {/* Checkbox */}
                                    <div className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${isSelected ? 'bg-blue-600 border-blue-600' : 'bg-white border-slate-300 group-hover:border-blue-400'
                                        }`}>
                                        {isSelected && <Check size={14} className="text-white" strokeWidth={3} />}
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-sm font-bold text-slate-800">{route.origin.name}</span>
                                            <span className="text-slate-400">→</span>
                                            <span className="text-sm font-bold text-slate-800">{route.destination.name}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                                            <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600">{route.transportGroup.name}</span>
                                            <span>•</span>
                                            {route.bus ? (
                                                <span className="flex items-center gap-1 text-blue-600 font-bold">
                                                    <Bus size={10} /> {route.bus.name} ({route.bus.nopol})
                                                </span>
                                            ) : (
                                                <span className="italic">Any Bus</span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Status Badge */}
                                    <div className="text-right shrink-0">
                                        {hasOtherSchedule ? (
                                            <div className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-lg">
                                                Jadwal Lain:<br />
                                                {new Date(route.departureDate).toLocaleString('id-ID', {
                                                    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                                                })}
                                            </div>
                                        ) : isSelected ? (
                                            <div className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-lg">
                                                Akan Dijadwalkan
                                            </div>
                                        ) : (
                                            <div className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-lg">
                                                Belum Dijadwalkan
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-slate-100 bg-white flex justify-between items-center">
                    <p className="text-xs text-slate-500 font-bold">
                        {selectedIds.size} Rute Dipilih
                    </p>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="px-6 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-50 transition-colors"
                        >
                            Batal
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={isSaving}
                            className="px-6 py-2.5 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-600/20 disabled:scale-100 disabled:opacity-70 transition-all active:scale-95"
                        >
                            {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
