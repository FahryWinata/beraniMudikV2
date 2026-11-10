'use client';

import React, { useState, useEffect } from 'react';
import { MapPin, Edit, Trash2, Plus, ChevronLeft, ChevronRight, MapPinOff } from 'lucide-react';
import { getLocations, createLocation, updateLocation, deleteLocation } from '@/actions/route';
import { getEventsAdmin } from '@/actions/quota';
import ConfirmModal from './ConfirmModal';
import EventSelector from './EventSelector';
import { useToast } from './ToastProvider';

export default function LocationManager() {
    const toast = useToast();
    const [events, setEvents] = useState<any[]>([]);
    const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
    const [locations, setLocations] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    // Pagination States
    const ITEMS_PER_PAGE = 10;
    const [originPage, setOriginPage] = useState(1);
    const [destPage, setDestPage] = useState(1);

    // Modals
    const [showModal, setShowModal] = useState(false);
    const [editingLocation, setEditingLocation] = useState<any>(null);
    const [modalType, setModalType] = useState<'ORIGIN' | 'DESTINATION'>('DESTINATION'); // To know which type we are adding
    const [confirmAction, setConfirmAction] = useState<{ type: string; id: number } | null>(null);

    const loadData = async () => {
        setIsLoading(true);
        const [eventsData, locsData] = await Promise.all([
            getEventsAdmin(),
            getLocations()
        ]);
        setEvents(eventsData);
        setLocations(locsData);

        // Auto-select active event
        if (!selectedEventId) {
            const active = eventsData.find((e: any) => e.isActive);
            if (active) setSelectedEventId(active.id);
            else if (eventsData.length > 0) setSelectedEventId(eventsData[0].id);
        }
        setIsLoading(false);
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleSave = async (formData: FormData) => {
        const name = formData.get('name') as string;
        const city = '';
        const code = '';
        const region = editingLocation ? editingLocation.region : modalType;

        if (editingLocation) {
            await updateLocation(editingLocation.id, { name, code, city, region });
            toast.success('Lokasi Diperbarui', `Lokasi "${name}" berhasil diperbarui.`);
            setEditingLocation(null);
        } else {
            if (!selectedEventId) return;
            await createLocation({ name, code, city, region, eventId: selectedEventId });
            toast.success('Lokasi Ditambahkan', `Lokasi "${name}" berhasil ditambahkan.`);
            setShowModal(false);
        }

        const locs = await getLocations();
        setLocations(locs);
    };

    const handleDelete = async () => {
        if (!confirmAction) return;
        await deleteLocation(confirmAction.id);
        toast.success('Lokasi Dihapus', 'Lokasi beserta rute terkait telah dihapus.');
        setConfirmAction(null);
        const locs = await getLocations();
        setLocations(locs);
    };

    const filteredLocations = selectedEventId
        ? locations.filter(l => l.eventId === selectedEventId)
        : [];

    const origins = filteredLocations.filter(l => l.region === 'ORIGIN');
    const destinations = filteredLocations.filter(l => l.region !== 'ORIGIN');

    const renderTable = (
        title: string,
        data: any[],
        page: number,
        setPage: (p: number) => void,
        type: 'ORIGIN' | 'DESTINATION',
        icon: React.ReactNode,
        colorClass: string
    ) => {
        const totalPages = Math.ceil(data.length / ITEMS_PER_PAGE);
        const paginatedData = data.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

        return (
            <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm flex flex-col h-full">
                <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                    <h4 className={`font-black flex items-center gap-2 text-base ${colorClass}`}>
                        {icon} {title}
                        <span className="bg-slate-100 text-slate-500 text-[10px] px-2 py-0.5 rounded-full">{data.length}</span>
                    </h4>
                    <button
                        onClick={() => {
                            setModalType(type);
                            setEditingLocation(null);
                            setShowModal(true);
                        }}
                        className={`text-white px-3 py-1.5 rounded-lg font-bold shadow-md transition-all flex items-center gap-1.5 text-xs ${type === 'ORIGIN' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-200' : 'bg-green-600 hover:bg-green-700 shadow-green-200'}`}
                    >
                        <Plus size={14} />
                        Tambah
                    </button>
                </div>

                <div className="flex-1 overflow-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50/50 sticky top-0 z-10">
                            <tr>
                                <th className="px-5 py-3 font-black text-slate-400 uppercase tracking-widest text-[10px]">Nama Lokasi</th>
                                <th className="px-5 py-3 text-right font-black text-slate-400 uppercase tracking-widest text-[10px]">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {paginatedData.map(loc => (
                                <tr key={loc.id} className="hover:bg-slate-50/50 transition-colors group">
                                    <td className="px-5 py-3 font-bold text-slate-700">{loc.name}</td>
                                    <td className="px-5 py-3 text-right">
                                        <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => {
                                                    setModalType(type); // Ensure we keep the type when editing
                                                    setEditingLocation(loc);
                                                }}
                                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                title="Edit"
                                            >
                                                <Edit size={14} />
                                            </button>
                                            <button
                                                onClick={() => setConfirmAction({ type: 'deleteLocation', id: loc.id })}
                                                className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                                                title="Hapus"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {paginatedData.length === 0 && (
                                <tr>
                                    <td colSpan={2} className="p-8 text-center text-slate-400 italic text-xs">
                                        Tidak ada data
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls — Harmonized */}
                {totalPages > 1 && (
                    <div className="p-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/30">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">
                            Hal. {page} / {totalPages}
                            <span className="ml-1 opacity-50">({data.length} TOTAL)</span>
                        </span>
                        <div className="flex gap-1.5">
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage(page - 1)}
                                className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-20 transition-all shadow-sm"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <button
                                disabled={page >= totalPages}
                                onClick={() => setPage(page + 1)}
                                className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-20 transition-all shadow-sm"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-6">
            <EventSelector
                events={events}
                selectedId={selectedEventId}
                onSelect={setSelectedEventId}
            />

            {selectedEventId && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    {/* Origins Column */}
                    {renderTable(
                        'Lokasi Asal (Keberangkatan)',
                        origins,
                        originPage,
                        setOriginPage,
                        'ORIGIN',
                        <MapPin size={18} />,
                        'text-blue-700'
                    )}

                    {/* Destinations Column */}
                    {renderTable(
                        'Lokasi Tujuan (Mudik)',
                        destinations,
                        destPage,
                        setDestPage,
                        'DESTINATION',
                        <MapPinOff size={18} />, // Different icon for contrast
                        'text-green-700'
                    )}
                </div>
            )}

            {/* Modal */}
            {(showModal || editingLocation) && (
                <div
                    onClick={() => { setShowModal(false); setEditingLocation(null); }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm cursor-pointer"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white p-6 rounded-3xl w-full max-w-sm shadow-2xl relative overflow-hidden cursor-default"
                    >
                        <div className={`absolute top-0 left-0 w-full h-2 ${editingLocation?.region === 'ORIGIN' || modalType === 'ORIGIN' ? 'bg-blue-600' : 'bg-green-600'}`} />
                        <h3 className="text-lg font-bold mb-4 text-slate-900">
                            {editingLocation ? 'Edit Lokasi' : 'Tambah Lokasi Baru'}
                            <span className={`block text-xs font-medium mt-1 ${editingLocation?.region === 'ORIGIN' || modalType === 'ORIGIN' ? 'text-blue-600' : 'text-green-600'}`}>
                                {editingLocation ? (editingLocation.region === 'ORIGIN' ? 'Titik Keberangkatan' : 'Titik Tujuan') : (modalType === 'ORIGIN' ? 'Titik Keberangkatan' : 'Titik Tujuan')}
                            </span>
                        </h3>

                        <form action={handleSave} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Nama Lokasi</label>
                                <input
                                    name="name"
                                    required
                                    placeholder={modalType === 'ORIGIN' ? "Contoh: Kota Palu" : "Contoh: Kab. Banggai"}
                                    defaultValue={editingLocation?.name}
                                    className="w-full border-slate-200 border rounded-xl p-3 text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all placeholder:text-slate-300 font-bold text-sm"
                                />
                            </div>

                            {/* Hidden fields */}
                            <input type="hidden" name="city" value="" />
                            <input type="hidden" name="code" value="" />

                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => { setShowModal(false); setEditingLocation(null); }} className="flex-1 py-2.5 font-bold text-slate-500 hover:bg-slate-50 rounded-xl transition-colors text-sm">Batal</button>
                                <button
                                    type="submit"
                                    className={`flex-1 py-2.5 font-bold text-white rounded-xl shadow-lg transition-all active:scale-95 text-sm ${editingLocation?.region === 'ORIGIN' || modalType === 'ORIGIN' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20' : 'bg-green-600 hover:bg-green-700 shadow-green-600/20'}`}
                                >
                                    Simpan
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                isOpen={!!confirmAction}
                onClose={() => setConfirmAction(null)}
                onConfirm={handleDelete}
                title="Hapus Lokasi?"
                description="Hati-hati! Menghapus lokasi ini juga akan menghapus semua rute yang terhubung dengan lokasi ini."
                variant="danger"
                confirmText="Hapus Permanen"
            />
        </div>
    );
}
