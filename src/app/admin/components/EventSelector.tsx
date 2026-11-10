'use client';

import React from 'react';
import { Trash2 } from 'lucide-react';

interface EventSelectorProps {
    events: any[];
    selectedId: number | null;
    onSelect: (id: number) => void;
}

export default function EventSelector({ events, selectedId, onSelect }: EventSelectorProps) {
    if (events.length === 0) {
        return (
            <div className="p-6 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50">
                <p className="text-slate-500 font-medium text-sm">Belum ada event yang dibuat.</p>
            </div>
        );
    }

    return (
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden mb-6">
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h3 className="text-lg font-black text-slate-900 tracking-tight">Pilih Event</h3>
                    <p className="text-slate-500 text-xs font-medium">Pilih event untuk mengelola data terkait.</p>
                </div>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                {events.map(event => (
                    <div
                        key={event.id}
                        onClick={() => onSelect(event.id)}
                        role="button"
                        className={`flex flex-col items-start p-4 rounded-2xl border min-w-[200px] transition-all relative cursor-pointer select-none ${selectedId === event.id ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200' : 'border-slate-100 bg-white hover:border-blue-200/60 hover:shadow-sm'}`}
                    >
                        <span className={`text-[10px] font-black uppercase tracking-wider mb-1 flex items-center gap-1 ${event.isActive ? 'text-green-600' : 'text-slate-400'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${event.isActive ? 'bg-green-500 animate-pulse' : 'bg-slate-300'}`}></span>
                            {event.isActive ? 'Aktif' : 'Tidak Aktif'}
                        </span>
                        <span className="font-bold text-slate-900 text-sm mb-1 line-clamp-1" title={event.name}>{event.name}</span>
                        <span className="text-[10px] text-slate-500 font-medium">
                            {new Date(event.startDate).toLocaleDateString()} - {new Date(event.endDate).toLocaleDateString()}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}
