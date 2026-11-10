'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit, ArrowRight, Save, X, MoveUp, MoveDown } from 'lucide-react';
import { getTripLines, upsertTripLine, deleteTripLine } from '@/actions/tripline';

interface TripLineManagerProps {
    eventId: number;
    locations: any[];
}

export default function TripLineManager({ eventId, locations }: TripLineManagerProps) {
    const [tripLines, setTripLines] = useState<any[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [editingLine, setEditingLine] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(false);

    // Form State
    const [lineName, setLineName] = useState('');
    const [selectedStops, setSelectedStops] = useState<{ destinationId: number; name: string }[]>([]);

    const fetchTripLines = async () => {
        setIsLoading(true);
        const data = await getTripLines(eventId);
        setTripLines(data);
        setIsLoading(false);
    };

    useEffect(() => {
        if (eventId) fetchTripLines();
    }, [eventId]);

    const handleOpenModal = (line?: any) => {
        if (line) {
            setEditingLine(line);
            setLineName(line.name);
            setSelectedStops(line.stops.map((s: any) => ({
                destinationId: s.destinationId,
                name: s.destination.name
            })));
        } else {
            setEditingLine(null);
            setLineName('');
            setSelectedStops([]);
        }
        setShowModal(true);
    };

    const handleAddStop = (destId: number) => {
        if (!destId) return;
        const loc = locations.find(l => l.id === destId);
        if (loc && !selectedStops.find(s => s.destinationId === destId)) {
            setSelectedStops([...selectedStops, { destinationId: loc.id, name: loc.name }]);
        }
    };

    const handleMoveStop = (index: number, direction: 'up' | 'down') => {
        const newStops = [...selectedStops];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= newStops.length) return;

        [newStops[index], newStops[targetIndex]] = [newStops[targetIndex], newStops[index]];
        setSelectedStops(newStops);
    };

    const handleRemoveStop = (index: number) => {
        setSelectedStops(selectedStops.filter((_, i) => i !== index));
    };

    const handleSave = async () => {
        if (!lineName || selectedStops.length < 2) {
            alert("Harap isi nama jalur dan minimal 2 pemberhentian.");
            return;
        }

        setIsLoading(true);
        const res = await upsertTripLine({
            id: editingLine?.id,
            name: lineName,
            eventId,
            stops: selectedStops.map((s, idx) => ({
                destinationId: s.destinationId,
                stopOrder: idx + 1
            }))
        });

        if (res.success) {
            setShowModal(false);
            fetchTripLines();
        } else {
            alert(res.message);
        }
        setIsLoading(false);
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Hapus jalur ini?")) return;
        const res = await deleteTripLine(id);
        if (res.success) fetchTripLines();
    };

    return (
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight">Jalur Perjalanan (Corridor)</h3>
                    <p className="text-slate-500 text-xs font-medium">Atur urutan kota dalam satu trayek.</p>
                </div>
                <button
                    onClick={() => handleOpenModal()}
                    className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-blue-700 transition-colors"
                >
                    <Plus size={16} /> Jalur Baru
                </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
                {tripLines.length === 0 ? (
                    <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed">
                        <p className="text-slate-400 text-sm">Belum ada jalur yang dikonfigurasi.</p>
                    </div>
                ) : (
                    tripLines.map(line => (
                        <div key={line.id} className="p-5 border border-slate-100 rounded-2xl bg-slate-50/50 hover:bg-white hover:shadow-md transition-all group">
                            <div className="flex justify-between items-start mb-3">
                                <h4 className="font-black text-slate-800 tracking-tight">{line.name}</h4>
                                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => handleOpenModal(line)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"><Edit size={16} /></button>
                                    <button onClick={() => handleDelete(line.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 size={16} /></button>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {line.stops.map((stop: any, idx: number) => (
                                    <React.Fragment key={stop.id}>
                                        <div className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 shadow-sm">
                                            {stop.destination.name}
                                        </div>
                                        {idx < line.stops.length - 1 && <ArrowRight size={14} className="text-slate-300" />}
                                    </React.Fragment>
                                ))}
                            </div>
                            <div className="mt-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                {line.routes.length} Rute Terhubung
                            </div>
                        </div>
                    ))
                )}
            </div>

            {showModal && (
                <div
                    onClick={() => setShowModal(false)}
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 cursor-pointer"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-100 cursor-default"
                    >
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <h3 className="text-lg font-black text-slate-900 tracking-tight">{editingLine ? 'Edit Jalur' : 'Buat Jalur Baru'}</h3>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 p-2"><X size={20} /></button>
                        </div>
                        <div className="p-6 space-y-6">
                            <div>
                                <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-2 block">Nama Jalur</label>
                                <input
                                    value={lineName}
                                    onChange={(e) => setLineName(e.target.value)}
                                    placeholder="Contoh: Surabaya - Banggai Laut"
                                    className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 outline-none font-bold text-slate-700"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-black text-slate-500 uppercase tracking-widest mb-2 block">Urutan Pemberhentian</label>
                                <div className="space-y-2 mb-4">
                                    {selectedStops.map((stop, idx) => (
                                        <div key={idx} className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-100 group">
                                            <div className="bg-white w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black text-blue-600 border border-slate-200 shadow-sm">
                                                {idx + 1}
                                            </div>
                                            <div className="flex-1 font-bold text-slate-700 text-sm">
                                                {stop.name}
                                            </div>
                                            <div className="flex gap-1">
                                                <button onClick={() => handleMoveStop(idx, 'up')} disabled={idx === 0} className="p-1.5 text-slate-400 hover:text-blue-600 disabled:opacity-30"><MoveUp size={14} /></button>
                                                <button onClick={() => handleMoveStop(idx, 'down')} disabled={idx === selectedStops.length - 1} className="p-1.5 text-slate-400 hover:text-blue-600 disabled:opacity-30"><MoveDown size={14} /></button>
                                                <button onClick={() => handleRemoveStop(idx)} className="p-1.5 text-slate-400 hover:text-red-600"><Trash2 size={14} /></button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <select
                                    className="w-full p-3 rounded-xl border border-slate-200 outline-none font-bold text-slate-700 text-sm"
                                    onChange={(e) => {
                                        handleAddStop(Number(e.target.value));
                                        e.target.value = "";
                                    }}
                                    value=""
                                >
                                    <option value="">+ Tambah Kota ke Jalur</option>
                                    {locations.map(loc => (
                                        <option key={loc.id} value={loc.id}>{loc.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    onClick={handleSave}
                                    disabled={isLoading}
                                    className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-blue-700 disabled:bg-slate-300 transition-colors shadow-lg shadow-blue-500/20"
                                >
                                    {isLoading ? 'Menyimpan...' : 'Simpan Jalur'}
                                </button>
                                <button
                                    onClick={() => setShowModal(false)}
                                    className="flex-1 bg-slate-100 text-slate-600 py-3 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-slate-200 transition-colors"
                                >
                                    Batal
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
