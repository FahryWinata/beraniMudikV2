'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Plus, Calendar, Clock, Edit, Trash2, CheckCircle2, AlertCircle, FolderDown, Copy, Layers } from 'lucide-react';
import { getEventsAdmin, createEvent, toggleEventStatus, deleteEvent, updateEvent } from '@/actions/quota';
import ConfirmModal from './ConfirmModal';
import { useToast } from './ToastProvider';

export default function EventManager() {
    const toast = useToast();
    const [events, setEvents] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editingEvent, setEditingEvent] = useState<any>(null);
    const [confirmAction, setConfirmAction] = useState<{ type: string; id: number; current?: any } | null>(null);

    // Form cloning options
    const [enableClone, setEnableClone] = useState(false);
    const [selectedCloneEventId, setSelectedCloneEventId] = useState<number | ''>('');
    const [copyOrigins, setCopyOrigins] = useState(true);
    const [copyDestinations, setCopyDestinations] = useState(true);
    const [copyBuses, setCopyBuses] = useState(true);

    const loadEvents = async () => {
        setIsLoading(true);
        const data = await getEventsAdmin();
        setEvents(data);
        setIsLoading(false);
    };

    useEffect(() => {
        loadEvents();
    }, []);

    const handleCreate = async (formData: FormData) => {
        const res = await createEvent(null, formData);
        if (res.success) {
            toast.success('Event Dibuat', res.message || 'Event mudik baru berhasil disimpan.');
            setShowModal(false);
            loadEvents();
        } else {
            toast.error('Gagal Membuat Event', res.message);
        }
    };

    const handleUpdate = async (formData: FormData) => {
        if (!editingEvent) return;
        const res = await updateEvent(editingEvent.id, formData);
        if (res.success) {
            toast.success('Event Diperbarui', 'Perubahan event berhasil disimpan.');
            setEditingEvent(null);
            loadEvents();
        } else {
            toast.error('Gagal Memperbarui', res.message);
        }
    };

    const handleToggle = async () => {
        if (!confirmAction) return;
        const { id, current } = confirmAction;
        const res = await toggleEventStatus(id, !current);
        if (res.success) {
            toast.info(current ? 'Event Dinonaktifkan' : 'Event Diaktifkan', current ? 'Pendaftaran kini ditutup.' : 'Event ini kini menerima pendaftaran.');
            loadEvents();
        } else {
            toast.error('Gagal Mengubah Status', res.message || 'Terjadi kesalahan saat mengubah status event.');
        }
        setConfirmAction(null);
    };

    const handleDelete = async () => {
        if (!confirmAction) return;
        const res = await deleteEvent(confirmAction.id);
        if (res.success) {
            toast.success('Event Dihapus', res.message || 'Event beserta seluruh datanya telah dihapus.');
            loadEvents();
        } else {
            toast.error('Gagal Menghapus Event', res.message || 'Terjadi kesalahan saat menghapus event.');
        }
        setConfirmAction(null);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight">Daftar Event Mudik</h3>
                    <p className="text-slate-500 text-xs font-medium">Kelola periode mudik dan status pendaftaran.</p>
                </div>
                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <Link
                        href="/admin/pengaturan"
                        className="border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 px-4 py-2.5 rounded-xl font-bold transition-all flex items-center justify-center gap-2 text-sm shadow-sm"
                        title="Ekspor & Impor Sesi Event Mudik"
                    >
                        <FolderDown size={17} className="text-blue-600" />
                        <span>Ekspor & Impor Sesi</span>
                    </Link>
                    <button
                        onClick={() => {
                            setEnableClone(false);
                            if (events.length > 0) setSelectedCloneEventId(events[0].id);
                            setShowModal(true);
                        }}
                        className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-600/10 transition-all flex items-center gap-2 flex-1 sm:flex-initial justify-center text-sm"
                    >
                        <Plus size={18} />
                        Buat Event Baru
                    </button>
                </div>
            </div>

            {isLoading ? (
                <div className="p-12 text-center text-slate-400">Loading events...</div>
            ) : events.length === 0 ? (
                <div className="p-12 text-center border border-dashed border-slate-200 rounded-2xl">
                    <p className="font-bold text-slate-500 mb-2">Belum ada event mudik.</p>
                    <button onClick={() => setShowModal(true)} className="text-blue-600 text-sm font-bold hover:underline">Buat Sekarang</button>
                </div>
            ) : (
                <div className="space-y-4">
                    {/* Desktop Table */}
                    <div className="hidden md:block bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50/80 border-b border-slate-100">
                                <tr>
                                    <th className="px-5 py-3.5 font-black text-slate-400 uppercase tracking-widest text-[10px]">Nama Event</th>
                                    <th className="px-5 py-3.5 font-black text-slate-400 uppercase tracking-widest text-[10px]">Periode Pendaftaran</th>
                                    <th className="px-5 py-3.5 font-black text-slate-400 uppercase tracking-widest text-[10px] text-center">Pendaftar</th>
                                    <th className="px-5 py-3.5 font-black text-slate-400 uppercase tracking-widest text-[10px] text-center">Status</th>
                                    <th className="px-5 py-3.5 font-black text-slate-400 uppercase tracking-widest text-[10px] text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 text-slate-700">
                                {events.map((event) => (
                                    <tr key={event.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className={`p-2 rounded-xl ${event.isActive ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-slate-100 text-slate-400'}`}>
                                                    <Calendar size={18} />
                                                </div>
                                                <span className="font-black text-slate-900">{event.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-2 font-medium text-slate-600">
                                                <Clock size={14} className="text-slate-400" />
                                                {new Date(event.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} — {new Date(event.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 text-center">
                                            <span className="inline-flex px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-black">
                                                {event._count?.registrants || 0}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 text-center">
                                            <button
                                                onClick={() => setConfirmAction({ type: 'toggleEvent', id: event.id, current: event.isActive })}
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${event.isActive ? 'bg-green-500' : 'bg-slate-200'}`}
                                            >
                                                <span className={`${event.isActive ? 'translate-x-6' : 'translate-x-1'} inline-block h-4 w-4 transform rounded-full bg-white transition-transform`} />
                                            </button>
                                            <div className="text-[9px] font-black text-slate-400 mt-1 uppercase tracking-tight">
                                                {event.isActive ? 'Aktif' : 'Nonaktif'}
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 text-right">
                                            <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button
                                                    onClick={() => setEditingEvent(event)}
                                                    className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                    title="Edit"
                                                >
                                                    <Edit size={16} />
                                                </button>
                                                <button
                                                    onClick={() => setConfirmAction({ type: 'deleteEvent', id: event.id })}
                                                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                    title="Hapus"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden space-y-3">
                        {events.map((event) => (
                            <div key={event.id} className={`bg-white rounded-2xl border p-4 shadow-sm transition-all ${event.isActive ? 'border-blue-200' : 'border-slate-100'}`}>
                                <div className="flex justify-between items-start mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2.5 rounded-xl ${event.isActive ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-400'}`}>
                                            <Calendar size={20} />
                                        </div>
                                        <div>
                                            <h4 className="font-black text-slate-900">{event.name}</h4>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{event._count?.registrants || 0} Pendaftar</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setConfirmAction({ type: 'toggleEvent', id: event.id, current: event.isActive })}
                                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${event.isActive ? 'bg-green-500' : 'bg-slate-200'}`}
                                    >
                                        <span className={`${event.isActive ? 'translate-x-5' : 'translate-x-1'} inline-block h-3 w-3 transform rounded-full bg-white transition-transform`} />
                                    </button>
                                </div>

                                <div className="bg-slate-50 rounded-xl p-3 flex items-center gap-3 mb-4">
                                    <Clock size={14} className="text-slate-400" />
                                    <div className="text-xs font-bold text-slate-600">
                                        {new Date(event.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} — {new Date(event.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                                    </div>
                                </div>

                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setEditingEvent(event)}
                                        className="flex-1 py-2 text-xs font-black uppercase tracking-widest text-blue-600 bg-blue-50 rounded-xl hover:bg-blue-100 transition-colors"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => setConfirmAction({ type: 'deleteEvent', id: event.id })}
                                        className="flex-1 py-2 text-xs font-black uppercase tracking-widest text-red-500 bg-red-50 rounded-xl hover:bg-red-100 transition-colors"
                                    >
                                        Hapus
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Create Modal */}
            {showModal && (
                <div
                    onClick={() => setShowModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm cursor-pointer"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white p-8 rounded-3xl w-full max-w-md shadow-2xl relative overflow-hidden cursor-default"
                    >
                        <div className="absolute top-0 left-0 w-full h-2 bg-blue-600" />
                        <h3 className="text-xl font-bold mb-6 text-slate-900">Buat Event Baru</h3>
                        <form action={handleCreate} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Nama Event</label>
                                <input name="name" required placeholder="Contoh: Mudik Gratis 2026" className="w-full border-slate-200 border rounded-xl p-3 text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all placeholder:text-slate-300 font-bold" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Mulai</label>
                                    <input name="startDate" type="date" required className="w-full border-slate-200 border rounded-xl p-3 text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all font-medium" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Selesai</label>
                                    <input name="endDate" type="date" required className="w-full border-slate-200 border rounded-xl p-3 text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all font-medium" />
                                </div>
                            </div>
                            <div className="bg-blue-50/80 border border-blue-100 p-3.5 rounded-2xl flex items-start gap-3">
                                <input type="checkbox" name="isActive" id="createActive" className="mt-1 w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500" />
                                <div>
                                    <label htmlFor="createActive" className="block text-sm font-bold text-blue-900 cursor-pointer">Set sebagai Event Aktif</label>
                                    <p className="text-[11px] text-blue-700/80 mt-0.5 leading-relaxed">Event aktif sebelumnya akan otomatis dinonaktifkan.</p>
                                </div>
                            </div>

                            {/* Opsi Salin / Gunakan Data Event Sebelumnya */}
                            {events.length > 0 && (
                                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-3">
                                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={enableClone}
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                setEnableClone(checked);
                                                if (checked && !selectedCloneEventId && events.length > 0) {
                                                    setSelectedCloneEventId(events[0].id);
                                                }
                                            }}
                                            className="mt-0.5 w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                                        />
                                        <div>
                                            <span className="block text-xs font-bold text-slate-800">Gunakan Data dari Event Sebelumnya</span>
                                            <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                                                Pilih data master (titik awal, tujuan, atau bus) yang ingin digunakan ulang tanpa input manual.
                                            </span>
                                        </div>
                                    </label>

                                    {enableClone && (
                                        <div className="pt-2 border-t border-slate-200/70 space-y-2.5 pl-6">
                                            <div>
                                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                                    Pilih Event Sumber
                                                </label>
                                                <select
                                                    name="copyFromEventId"
                                                    value={selectedCloneEventId}
                                                    onChange={(e) => setSelectedCloneEventId(Number(e.target.value))}
                                                    className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none"
                                                >
                                                    {events.map((ev) => {
                                                        const destList = ev.destinations || [];
                                                        const originCount = destList.filter((d: any) => d.region === 'ORIGIN').length;
                                                        const targetCount = destList.filter((d: any) => d.region !== 'ORIGIN').length;
                                                        return (
                                                            <option key={ev.id} value={ev.id}>
                                                                {ev.name} ({originCount} Titik Awal • {targetCount} Tujuan)
                                                            </option>
                                                        );
                                                    })}
                                                </select>
                                            </div>

                                            <div className="space-y-1.5 pt-0.5">
                                                <label className="flex items-center gap-2 cursor-pointer select-none">
                                                    <input
                                                        type="checkbox"
                                                        name="copyOrigins"
                                                        checked={copyOrigins}
                                                        onChange={(e) => setCopyOrigins(e.target.checked)}
                                                        className="w-3.5 h-3.5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                                                    />
                                                    <span className="text-xs font-semibold text-slate-700">
                                                        Salin Titik Awal (Keberangkatan)
                                                    </span>
                                                </label>

                                                <label className="flex items-center gap-2 cursor-pointer select-none">
                                                    <input
                                                        type="checkbox"
                                                        name="copyDestinations"
                                                        checked={copyDestinations}
                                                        onChange={(e) => setCopyDestinations(e.target.checked)}
                                                        className="w-3.5 h-3.5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                                                    />
                                                    <span className="text-xs font-semibold text-slate-700">
                                                        Salin Tujuan (Destinasi)
                                                    </span>
                                                </label>

                                                <label className="flex items-center gap-2 cursor-pointer select-none">
                                                    <input
                                                        type="checkbox"
                                                        name="copyBuses"
                                                        checked={copyBuses}
                                                        onChange={(e) => setCopyBuses(e.target.checked)}
                                                        className="w-3.5 h-3.5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                                                    />
                                                    <span className="text-xs font-semibold text-slate-700">
                                                        Salin Bus / Armada
                                                    </span>
                                                </label>
                                            </div>

                                            <p className="text-[10px] text-blue-700 bg-blue-50 p-2 rounded-lg font-medium leading-relaxed">
                                                ✨ Hanya item master yang dicentang yang disiapkan untuk event baru (rute tidak disalin otomatis agar selalu sinkron dengan lokasi & tujuan event baru).
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                            <div className="flex gap-3 pt-4">
                                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-3 font-bold text-slate-500 hover:bg-slate-50 rounded-xl transition-colors">Batal</button>
                                <button type="submit" className="flex-1 py-3 font-bold bg-blue-600 text-white rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-600/20 transition-all active:scale-95">Simpan Event</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {editingEvent && (
                <div
                    onClick={() => setEditingEvent(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm cursor-pointer"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white p-8 rounded-3xl w-full max-w-md shadow-2xl relative overflow-hidden cursor-default"
                    >
                        <div className="absolute top-0 left-0 w-full h-2 bg-blue-600" />
                        <h3 className="text-xl font-bold mb-6 text-slate-900">Edit Event</h3>
                        <form action={handleUpdate} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Nama Event</label>
                                <input name="name" required defaultValue={editingEvent.name} className="w-full border-slate-200 border rounded-xl p-3 text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all placeholder:text-slate-300 font-bold" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Mulai</label>
                                    <input name="startDate" type="date" required defaultValue={new Date(editingEvent.startDate).toISOString().split('T')[0]} className="w-full border-slate-200 border rounded-xl p-3 text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all font-medium" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Selesai</label>
                                    <input name="endDate" type="date" required defaultValue={new Date(editingEvent.endDate).toISOString().split('T')[0]} className="w-full border-slate-200 border rounded-xl p-3 text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all font-medium" />
                                </div>
                            </div>
                            <div className="bg-blue-50 p-4 rounded-xl flex items-start gap-3">
                                <input type="checkbox" name="isActive" id="editActive" defaultChecked={editingEvent.isActive} className="mt-1 w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500" />
                                <div>
                                    <label htmlFor="editActive" className="block text-sm font-bold text-blue-900">Set sebagai Event Aktif</label>
                                    <p className="text-xs text-blue-600/80 mt-0.5 leading-relaxed">Event aktif sebelumnya akan otomatis dinonaktifkan.</p>
                                </div>
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button type="button" onClick={() => setEditingEvent(null)} className="flex-1 py-3 font-bold text-slate-500 hover:bg-slate-50 rounded-xl transition-colors">Batal</button>
                                <button type="submit" className="flex-1 py-3 font-bold bg-blue-600 text-white rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-600/20 transition-all active:scale-95">Simpan Perubahan</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                isOpen={!!confirmAction}
                onClose={() => setConfirmAction(null)}
                onConfirm={async () => {
                    if (confirmAction?.type === 'toggleEvent') await handleToggle();
                    if (confirmAction?.type === 'deleteEvent') await handleDelete();
                }}
                title={
                    confirmAction?.type === 'toggleEvent' ? (confirmAction.current ? 'Nonaktifkan Event?' : 'Aktifkan Event?') :
                        'Hapus Event?'
                }
                description={
                    confirmAction?.type === 'toggleEvent' ? (confirmAction.current ? 'Pendaftaran untuk event ini akan ditutup.' : 'Event lain yang sedang aktif akan otomatis dinonaktifkan.') :
                        'Semua data terkait event ini (pendaftar, rute, lokasi) akan dihapus permanen.'
                }
                variant={confirmAction?.type === 'toggleEvent' && !confirmAction.current ? 'success' : 'danger'}
                confirmText={
                    confirmAction?.type === 'toggleEvent' ? (confirmAction.current ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan') :
                        'Hapus Sekarang'
                }
            />
        </div>
    );
}
