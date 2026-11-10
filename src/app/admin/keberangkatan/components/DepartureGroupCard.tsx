'use client';

import React, { useState } from 'react';
import { Calendar, ChevronDown, Users, Bus, Settings, Trash2, Edit } from 'lucide-react';
import { DepartureGroup, toggleDepartureDate, unscheduleRoutes } from '@/actions/departure';
import RoutePathGroup from './RoutePathGroup';

interface DepartureGroupCardProps {
    group: DepartureGroup;
    eventId: number;
    onUpdate: () => void;
    onManage: () => void;
    onEdit?: () => void;
}

export default function DepartureGroupCard({ group, eventId, onUpdate, onManage, onEdit }: DepartureGroupCardProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isToggling, setIsToggling] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Calculate stats
    const isActive = group.activeRoutes > 0;
    const isFullyActive = group.activeRoutes === group.totalRoutes;
    const isTBA = group.date === 'TBA';

    const handleToggleDate = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isToggling) return;
        setIsToggling(true);
        try {
            const newState = !isFullyActive;
            await toggleDepartureDate(eventId, group.date, newState);
            onUpdate();
        } catch (error) {
            console.error(error);
        } finally {
            setIsToggling(false);
        }
    };

    const handleDeleteSchedule = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Apakah Anda yakin ingin menghapus jadwal ini? Semua rute akan kembali menjadi "Belum Ditentukan".')) return;

        setIsDeleting(true);
        try {
            // Collect all route IDs
            const allRouteIds = group.paths.flatMap(p => p.items.map(i => i.id));
            await unscheduleRoutes(allRouteIds);
            onUpdate();
        } catch (error) {
            console.error(error);
            alert('Gagal menghapus jadwal.');
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all hover:shadow-md ${isTBA ? 'border-slate-200 bg-slate-50/50' : 'border-slate-200'
            }`}>
            {/* Header / Summary */}
            <div
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer group/card"
            >
                {/* Left: Date Info */}
                <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-xl ${isTBA ? 'bg-slate-200 text-slate-500' : isFullyActive ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                        <Calendar size={24} strokeWidth={2.5} />
                    </div>
                    <div>
                        <h3 className={`text-lg font-black leading-tight ${isTBA ? 'text-slate-500 italic' : 'text-slate-900'}`}>
                            {isTBA ? 'Belum Ditentukan (Unscheduled)' : group.displayDate}
                        </h3>
                        <div className="flex items-center gap-4 mt-2 text-sm font-medium text-slate-500">
                            <span className="flex items-center gap-1.5">
                                <Bus size={16} />
                                <b>{group.totalRoutes}</b> Rute ({group.activeRoutes} Aktif)
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Users size={16} />
                                <b>{group.usedCapacity}</b> / {group.totalCapacity} Kursi
                            </span>
                        </div>
                    </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-4 md:gap-6">

                    {/* Toolbar (Visible on Hover/Expand) */}
                    <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                        {!isTBA && onEdit && (
                            <button
                                onClick={onEdit}
                                className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Ubah Waktu Jadwal"
                            >
                                <Edit size={18} strokeWidth={2.5} />
                            </button>
                        )}

                        <button
                            onClick={onManage}
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Kelola Rute (Tambah/Kurang)"
                        >
                            <Settings size={18} strokeWidth={2.5} />
                        </button>

                        {!isTBA && (
                            <button
                                onClick={handleDeleteSchedule}
                                disabled={isDeleting}
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Hapus Jadwal (Unschedule Semua)"
                            >
                                <Trash2 size={18} strokeWidth={2.5} />
                            </button>
                        )}
                    </div>

                    <div className="h-8 w-px bg-slate-200 hidden md:block"></div>

                    <div className="text-right hidden md:block">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Status Pendaftaran</p>
                        <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${isFullyActive ? 'bg-green-100 text-green-700' :
                            isActive ? 'bg-yellow-100 text-yellow-700' :
                                'bg-red-100 text-red-600'
                            }`}>
                            {isFullyActive ? 'DIBUKA (SEMUA)' : isActive ? 'DIBUKA (SEBAGIAN)' : 'DITUTUP'}
                        </span>
                    </div>

                    {/* Master Toggle */}
                    <div
                        onClick={handleToggleDate}
                        className={`relative w-14 h-8 rounded-full transition-colors cursor-pointer border ${isFullyActive ? 'bg-green-500 border-green-600' : 'bg-slate-200 border-slate-300'
                            }`}
                    >
                        <div className={`absolute top-1 left-1 bg-white w-5 h-5 rounded-full shadow-sm transition-transform ${isFullyActive ? 'translate-x-6' : 'translate-x-0'
                            }`} />
                    </div>

                    <div className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
                        <ChevronDown size={20} className="text-slate-400" />
                    </div>
                </div>
            </div>

            {/* Expanded Content: Route Paths */}
            {isExpanded && (
                <div className="border-t border-slate-100 bg-slate-50/30 p-4 space-y-3">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Daftar Jalur Perjalanan</p>

                    {group.paths.map((path, idx) => (
                        <RoutePathGroup
                            key={`${path.originId}-${path.destinationId}-${idx}`}
                            pathGroup={path}
                            eventId={eventId}
                            dateIso={group.date}
                            onUpdate={onUpdate}
                        />
                    ))}

                    {group.paths.length === 0 && (
                        <p className="text-sm text-slate-400 italic text-center p-4">Tidak ada rute di tanggal ini.</p>
                    )}
                </div>
            )}
        </div>
    );
}
