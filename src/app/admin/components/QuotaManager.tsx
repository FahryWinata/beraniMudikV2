import React, { useState, useEffect } from 'react';
import { Plus, Calendar, Clock, Edit, Trash2, MapPin, Database, Info, Loader2 } from 'lucide-react';
import { getEventsAdmin, createEvent, toggleEventStatus, addDestination, updateEvent, deleteEvent, updateDestination, deleteDestination, initializeOfficialDestinations } from '@/actions/quota';
import ConfirmModal from './ConfirmModal';
import { motion, AnimatePresence } from 'framer-motion';

export default function QuotaManager() {
    const [eventsData, setEventsData] = useState<any[]>([]);
    const [isLoadingEvents, setIsLoadingEvents] = useState(false);
    const [showEventModal, setShowEventModal] = useState(false);
    const [showDestinationModal, setShowDestinationModal] = useState<number | null>(null);
    const [editingEvent, setEditingEvent] = useState<any>(null);
    const [editingDestination, setEditingDestination] = useState<{ eventId: number; dest: any } | null>(null);
    const [confirmAction, setConfirmAction] = useState<{ type: string; id: number; current?: any } | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    // Helper for standardized loading with minimum time to show overlay & skeletal loading
    const runAsyncWithLoading = async (fn: () => Promise<void>) => {
        setIsProcessing(true);
        setIsLoadingEvents(true); // Trigger skeleton loading
        const minWait = new Promise(resolve => setTimeout(resolve, 1000));
        try {
            await fn();
            await minWait;
        } finally {
            setIsProcessing(false);
            setIsLoadingEvents(false);
        }
    };

    // Fetch Events logic
    useEffect(() => {
        const loadEvents = async () => {
            setIsLoadingEvents(true);
            const data = await getEventsAdmin();
            setEventsData(data);
            setIsLoadingEvents(false);
        };
        loadEvents();
    }, []);

    const handleCreateEvent = async (formData: FormData) => {
        await runAsyncWithLoading(async () => {
            const res = await createEvent(null, formData);
            if (res.success) {
                setShowEventModal(false);
                const data = await getEventsAdmin();
                setEventsData(data);
            } else {
                alert(res.message);
            }
        });
    };

    const handleToggleEvent = async () => {
        if (!confirmAction) return;
        await runAsyncWithLoading(async () => {
            const { id, current } = confirmAction;
            await toggleEventStatus(id, !current);
            const data = await getEventsAdmin();
            setEventsData(data);
            setConfirmAction(null);
        });
    };

    const handleUpdateEvent = async (formData: FormData) => {
        if (!editingEvent) return;
        await runAsyncWithLoading(async () => {
            const res = await updateEvent(editingEvent.id, formData);
            if (res.success) {
                const data = await getEventsAdmin();
                setEventsData(data);
                setEditingEvent(null); // Close after data is fetched
            } else {
                alert(res.message);
            }
        });
    };

    const handleDeleteEvent = async () => {
        if (!confirmAction) return;
        await runAsyncWithLoading(async () => {
            const res = await deleteEvent(confirmAction.id);
            if (res.success) {
                const data = await getEventsAdmin();
                setEventsData(data);
                setConfirmAction(null);
            } else {
                alert(res.message);
            }
        });
    };

    const handleUpdateDestination = async (formData: FormData) => {
        if (!editingDestination) return;
        await runAsyncWithLoading(async () => {
            const res = await updateDestination(editingDestination.dest.id, formData);
            if (res.success) {
                const data = await getEventsAdmin();
                setEventsData(data);
                setEditingDestination(null); // Close after data refreshed
            } else {
                alert(res.message);
            }
        });
    };

    const handleDeleteDestination = async () => {
        if (!confirmAction) return;
        await runAsyncWithLoading(async () => {
            const res = await deleteDestination(confirmAction.id);
            if (res.success) {
                const data = await getEventsAdmin();
                setEventsData(data);
                setConfirmAction(null);
            } else {
                alert(res.message);
            }
        });
    };

    const handleInitOfficial = async (eventId: number) => {
        await runAsyncWithLoading(async () => {
            const res = await initializeOfficialDestinations(eventId);
            if (res.success) {
                const data = await getEventsAdmin();
                setEventsData(data);
            } else {
                alert(res.message);
            }
        });
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-end">
                <button
                    onClick={() => setShowEventModal(true)}
                    className="bg-blue-600 text-white px-5 py-3 rounded-2xl font-black hover:bg-blue-700 shadow-[0_10px_20px_-5px_rgba(37,99,235,0.3)] transition-all active:scale-95 flex items-center gap-2 group text-xs uppercase tracking-widest"
                >
                    <Plus size={18} className="group-hover:rotate-90 transition-transform duration-300" />
                    Buat Event Mudik
                </button>
            </div>

            {isLoadingEvents ? (
                <div className="grid grid-cols-1 gap-6">
                    {[1, 2].map(i => (
                        <div key={i} className="bg-white/50 border border-slate-100 rounded-[32px] h-[400px] animate-pulse" />
                    ))}
                </div>
            ) : eventsData.length === 0 ? (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-16 text-center border-2 border-dashed border-slate-200 rounded-[40px] bg-slate-50/50"
                >
                    <div className="w-20 h-20 bg-blue-50 text-blue-400 rounded-3xl flex items-center justify-center mx-auto mb-6">
                        <Calendar size={40} strokeWidth={1.5} />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 mb-2">Belum ada event mudik</h3>
                    <p className="text-slate-500 mb-8 max-w-xs mx-auto text-sm font-medium">Buat event mudik pertama Anda untuk mulai mengelola tujuan dan kuota pendaftaran.</p>
                    <button
                        onClick={() => setShowEventModal(true)}
                        className="bg-slate-900 text-white px-8 py-3.5 rounded-2xl font-bold hover:shadow-xl transition-all active:scale-95"
                    >
                        Buat Event Sekarang
                    </button>
                </motion.div>
            ) : (
                <div className="space-y-8 pb-20">
                    {eventsData.map(event => (
                        <motion.div
                            layout
                            key={event.id}
                            className={`bg-white rounded-[40px] border shadow-sm transition-all relative ${event.isActive ? 'border-blue-100 shadow-[0_15px_40px_-20px_rgba(37,99,235,0.15)] ring-1 ring-blue-50' : 'border-slate-100'}`}
                        >
                            <div className="p-6 md:p-8 border-b border-slate-50 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                                <div className="flex items-center gap-5">
                                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${event.isActive ? 'bg-blue-600 text-white shadow-[0_15px_30px_-10px_rgba(37,99,235,0.4)]' : 'bg-slate-100 text-slate-400'}`}>
                                        <Calendar size={28} />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-3">
                                            <h4 className="text-xl font-black text-slate-900 tracking-tight leading-none">{event.name}</h4>
                                            {event.isActive && (
                                                <span className="bg-green-100 text-green-700 text-[9px] font-black px-2 py-1 rounded-lg uppercase tracking-wider animate-pulse">
                                                    Event Aktif
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-400 uppercase tracking-tight">
                                            <div className="flex items-center gap-1.5">
                                                <Clock size={12} className="text-slate-300" />
                                                <span>{new Date(event.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} - {new Date(event.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                                            </div>
                                            <span className="text-slate-200">|</span>
                                            <span className="text-blue-600/60 lowercase">{event.destinations.length} tujuan aktif</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 w-full md:w-auto self-end md:self-center">
                                    <div className="flex items-center bg-slate-50 p-1 rounded-2xl border border-slate-100">
                                        <button
                                            onClick={() => setEditingEvent(event)}
                                            className="p-3 text-slate-400 hover:text-blue-600 hover:bg-white hover:shadow-sm rounded-xl transition-all"
                                            title="Edit Event"
                                        >
                                            <Edit size={18} />
                                        </button>
                                        <button
                                            onClick={() => setConfirmAction({ type: 'deleteEvent', id: event.id })}
                                            className="p-3 text-slate-400 hover:text-red-500 hover:bg-white hover:shadow-sm rounded-xl transition-all"
                                            title="Hapus Event"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                    <button
                                        onClick={() => setConfirmAction({ type: 'toggleEvent', id: event.id, current: event.isActive })}
                                        className={`px-6 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex-1 md:flex-none border shadow-sm active:scale-95 ${event.isActive ? 'border-red-100 bg-red-50/30 text-red-500 hover:bg-red-50' : 'border-green-100 bg-green-50/30 text-green-600 hover:bg-green-50'}`}
                                    >
                                        {event.isActive ? 'Nonaktifkan' : 'Aktifkan Event'}
                                    </button>
                                </div>
                            </div>

                            <div className="p-5">
                                <div className="flex justify-between items-center mb-5">
                                    <h5 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.1em] flex items-center gap-2">
                                        <MapPin size={14} className="text-blue-500" /> Daftar Tujuan & Kuota
                                    </h5>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => handleInitOfficial(event.id)}
                                            className="text-[10px] font-black uppercase tracking-wider text-slate-500 hover:bg-slate-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 border border-slate-200"
                                        >
                                            <Database size={12} /> Sync Tujuan Resmi
                                        </button>
                                        <button
                                            onClick={() => setShowDestinationModal(event.id)}
                                            className="text-[10px] font-black uppercase tracking-wider text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 border border-blue-100"
                                        >
                                            <Plus size={12} /> Tambah Tujuan
                                        </button>
                                    </div>
                                </div>

                                <div className="bg-blue-50/50 border border-blue-100/50 rounded-2xl p-4 mb-5 flex items-start gap-3">
                                    <Info size={16} className="text-blue-500 shrink-0 mt-0.5" />
                                    <p className="text-[11px] text-blue-700 font-medium leading-relaxed italic">
                                        "Total kuota adalah jumlah maksimal kursi pemudik (pemudik utama + anggota keluarga) yang diperbolehkan untuk tujuan ini."
                                    </p>
                                </div>

                                <div className="border border-slate-100 rounded-2xl overflow-hidden overflow-x-auto shadow-sm">
                                    <table className="w-full text-left text-xs min-w-[700px]">
                                        <thead className="bg-slate-50/50">
                                            <tr>
                                                <th className="px-5 py-3 font-black text-slate-400 uppercase tracking-widest text-[10px]">Tujuan Mudik</th>
                                                <th className="px-5 py-3 font-black text-slate-400 uppercase tracking-widest text-[10px] text-center">Total Kuota</th>
                                                <th className="px-5 py-3 font-black text-slate-400 uppercase tracking-widest text-[10px]">Progress Penggunaan</th>
                                                <th className="px-5 py-3 font-black text-slate-400 uppercase tracking-widest text-[10px] text-center w-24">Sisa</th>
                                                <th className="px-5 py-3 font-black text-slate-400 uppercase tracking-widest text-[10px] text-center w-24">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {event.destinations.map((dest: any) => (
                                                <tr key={dest.id} className="group hover:bg-blue-50/20 transition-colors">
                                                    <td className="px-5 py-4">
                                                        <p className="font-bold text-slate-900 text-sm tracking-tight">{dest.name}</p>
                                                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">SULAWESI TENGAH</p>
                                                    </td>
                                                    <td className="px-5 py-4 text-center">
                                                        <span className="inline-flex px-3 py-1 bg-slate-100 rounded-lg font-black text-slate-700">{dest.quota}</span>
                                                    </td>
                                                    <td className="px-5 py-4">
                                                        <div className="space-y-1.5">
                                                            <div className="flex justify-between text-[10px] font-black uppercase tracking-tighter">
                                                                <span className="text-slate-400">Terisi: <span className="text-slate-900">{dest.used} Kursi</span></span>
                                                                <span className={dest.percentage > 90 ? 'text-red-500' : 'text-blue-600'}>{dest.percentage}%</span>
                                                            </div>
                                                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                                                <motion.div
                                                                    initial={{ width: 0 }}
                                                                    animate={{ width: `${dest.percentage}%` }}
                                                                    className={`h-full rounded-full ${dest.percentage > 90 ? 'bg-gradient-to-r from-red-500 to-orange-500' : 'bg-gradient-to-r from-blue-600 to-indigo-500'}`}
                                                                />
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-4 text-center">
                                                        <span className={`text-xs font-black px-2.5 py-1 rounded-lg ${dest.remaining > 0 ? 'bg-green-50 text-green-600 border border-green-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>
                                                            {dest.remaining}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 text-center">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            <button
                                                                onClick={() => setEditingDestination({ eventId: event.id, dest })}
                                                                className="p-2 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                                                                title="Edit"
                                                            >
                                                                <Edit size={16} />
                                                            </button>
                                                            <button
                                                                onClick={() => setConfirmAction({ type: 'deleteDestination', id: dest.id })}
                                                                className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                                                title="Hapus"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {event.destinations.length === 0 && (
                                                <tr><td colSpan={5} className="p-4 text-center text-slate-300 italic text-[10px]">Belum ada tujuan aktif</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {/* Create Event Modal */}
            <AnimatePresence>
                {showEventModal && (
                    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowEventModal(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative bg-white rounded-[32px] w-full max-w-md shadow-2xl p-8 border border-slate-100 overflow-hidden">
                            <h3 className="text-2xl font-black mb-6 text-slate-900 tracking-tight">Buat Event Baru</h3>
                            <form action={handleCreateEvent} className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Nama Event</label>
                                    <input name="name" required placeholder="Contoh: Mudik Gratis 2026" className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Mulai</label>
                                        <input name="startDate" type="date" required className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Selesai</label>
                                        <input name="endDate" type="date" required className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                    <input type="checkbox" name="isActive" id="active" className="w-5 h-5 rounded-lg border-slate-300 text-blue-600 focus:ring-blue-500" />
                                    <label htmlFor="active" className="font-bold text-slate-700 text-sm">Set sebagai Event Aktif</label>
                                </div>
                                <div className="flex gap-3 pt-4">
                                    <button type="button" disabled={isProcessing} onClick={() => setShowEventModal(false)} className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-50 rounded-2xl transition-all uppercase text-[10px] tracking-widest disabled:opacity-50">Batal</button>
                                    <button type="submit" disabled={isProcessing} className="flex-[2] py-4 font-black bg-blue-600 text-white rounded-2xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95 uppercase text-[10px] tracking-widest flex items-center justify-center gap-2">
                                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan Event"}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Add Destination Modal */}
            <AnimatePresence>
                {showDestinationModal && (
                    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowDestinationModal(null)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative bg-white rounded-[32px] w-full max-w-sm shadow-2xl p-8 border border-slate-100 overflow-hidden">
                            <h3 className="text-2xl font-black mb-6 text-slate-900 tracking-tight">Tambah Tujuan</h3>
                            <form action={async (formData) => {
                                if (!showDestinationModal) return;
                                await runAsyncWithLoading(async () => {
                                    formData.append('eventId', showDestinationModal.toString());
                                    await addDestination(null, formData);
                                    setShowDestinationModal(null);
                                    const data = await getEventsAdmin();
                                    setEventsData(data);
                                });
                            }} className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Nama Kota Tujuan</label>
                                    <input name="name" required placeholder="Contoh: Morowali" className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Kapasitas Kursi (Kuota)</label>
                                    <input name="quota" type="number" required min="1" placeholder="100" className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                </div>
                                <div className="flex gap-3 pt-4">
                                    <button type="button" disabled={isProcessing} onClick={() => setShowDestinationModal(null)} className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-50 rounded-2xl transition-all uppercase text-[10px] tracking-widest disabled:opacity-50">Batal</button>
                                    <button type="submit" disabled={isProcessing} className="flex-[2] py-4 font-black bg-blue-600 text-white rounded-2xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95 uppercase text-[10px] tracking-widest flex items-center justify-center gap-2">
                                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan Tujuan"}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Edit Event Modal */}
            <AnimatePresence>
                {editingEvent && (
                    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingEvent(null)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative bg-white rounded-[32px] w-full max-w-md shadow-2xl p-8 border border-slate-100 overflow-hidden">
                            <h3 className="text-2xl font-black mb-6 text-slate-900 tracking-tight">Edit Event Mudik</h3>
                            <form action={handleUpdateEvent} className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Nama Event</label>
                                    <input name="name" required defaultValue={editingEvent.name} className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Mulai</label>
                                        <input name="startDate" type="date" required defaultValue={new Date(editingEvent.startDate).toISOString().split('T')[0]} className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Selesai</label>
                                        <input name="endDate" type="date" required defaultValue={new Date(editingEvent.endDate).toISOString().split('T')[0]} className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                    <input type="checkbox" name="isActive" id="editActive" className="w-5 h-5 rounded-lg border-slate-300 text-blue-600 focus:ring-blue-500" defaultChecked={editingEvent.isActive} />
                                    <label htmlFor="editActive" className="font-bold text-slate-700 text-sm">Set sebagai Event Aktif</label>
                                </div>
                                <div className="flex gap-3 pt-4">
                                    <button type="button" disabled={isProcessing} onClick={() => setEditingEvent(null)} className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-50 rounded-2xl transition-all uppercase text-[10px] tracking-widest disabled:opacity-50">Batal</button>
                                    <button type="submit" disabled={isProcessing} className="flex-[2] py-4 font-black bg-blue-600 text-white rounded-2xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95 uppercase text-[10px] tracking-widest flex items-center justify-center gap-2">
                                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan Perubahan"}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Edit Destination Modal */}
            <AnimatePresence>
                {editingDestination && (
                    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingDestination(null)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative bg-white rounded-[32px] w-full max-w-sm shadow-2xl p-8 border border-slate-100 overflow-hidden">
                            <h3 className="text-2xl font-black mb-6 text-slate-900 tracking-tight">Edit Tujuan</h3>
                            <form action={handleUpdateDestination} className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Nama Kota Tujuan</label>
                                    <input name="name" required defaultValue={editingDestination.dest.name} className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Kapasitas Kursi (Kuota)</label>
                                    <input name="quota" type="number" required min="1" defaultValue={editingDestination.dest.quota} className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                </div>
                                <div className="flex gap-3 pt-4">
                                    <button type="button" disabled={isProcessing} onClick={() => setEditingDestination(null)} className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-50 rounded-2xl transition-all uppercase text-[10px] tracking-widest disabled:opacity-50">Batal</button>
                                    <button type="submit" disabled={isProcessing} className="flex-[2] py-4 font-black bg-blue-600 text-white rounded-2xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95 uppercase text-[10px] tracking-widest flex items-center justify-center gap-2">
                                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan Perubahan"}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <ConfirmModal
                isOpen={!!confirmAction}
                onClose={() => setConfirmAction(null)}
                onConfirm={async () => {
                    if (confirmAction?.type === 'toggleEvent') await handleToggleEvent();
                    if (confirmAction?.type === 'deleteEvent') await handleDeleteEvent();
                    if (confirmAction?.type === 'deleteDestination') await handleDeleteDestination();
                }}
                title={
                    confirmAction?.type === 'toggleEvent' ? (confirmAction.current ? 'Nonaktifkan Event?' : 'Aktifkan Event?') :
                        confirmAction?.type === 'deleteEvent' ? 'Hapus Event?' :
                            'Hapus Tujuan?'
                }
                description={
                    confirmAction?.type === 'toggleEvent' ? (confirmAction.current ? 'Menonaktifkan event akan menutup pendaftaran untuk semua tujuan di dalamnya.' : 'Mengaktifkan event ini akan mematikan event aktif lainnya.') :
                        confirmAction?.type === 'deleteEvent' ? 'Semua tujuan dan kuota dalam event ini akan dihapus secara permanen.' :
                            'Tujuan ini akan dihapus secara permanen dari daftar kuota.'
                }
                variant={confirmAction?.type === 'toggleEvent' && !confirmAction.current ? 'warning' : 'danger'}
                confirmText={
                    confirmAction?.type === 'toggleEvent' ? (confirmAction.current ? 'Nonaktifkan' : 'Aktifkan') :
                        'Hapus Sekarang'
                }
            />

            {/* Lazy Load Overlay / Processing state */}
            <AnimatePresence>
                {isProcessing && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-md"
                    >
                        <div className="flex flex-col items-center gap-6 bg-white p-12 rounded-[48px] shadow-2xl border border-slate-100 scale-110">
                            <div className="relative">
                                <motion.div
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                    className="w-16 h-16 border-4 border-blue-600/20 border-t-blue-600 rounded-full"
                                />
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Database className="text-blue-600 animate-pulse" size={24} />
                                </div>
                            </div>
                            <div className="text-center">
                                <h4 className="font-black text-slate-900 tracking-tight uppercase text-[10px] mb-1">Memproses Data</h4>
                                <p className="text-slate-400 text-[10px] font-bold animate-pulse">Mohon tunggu sebentar...</p>
                            </div>

                            {/* Decorative Progress bar */}
                            <div className="w-48 h-1 bg-slate-100 rounded-full overflow-hidden mt-2">
                                <motion.div
                                    initial={{ x: "-100%" }}
                                    animate={{ x: "100%" }}
                                    transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                                    className="w-full h-full bg-blue-600"
                                />
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
