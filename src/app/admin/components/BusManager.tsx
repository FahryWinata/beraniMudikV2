'use client';

import React, { useState, useEffect } from 'react';
import { Bus, Plus, Filter, Edit, Trash2 } from 'lucide-react';
import { getBuses, createBus, updateBus, deleteBus } from '@/actions/bus';
import { getEventsAdmin } from '@/actions/quota';
import ConfirmModal from './ConfirmModal';
import { motion, AnimatePresence } from 'framer-motion';

export default function BusManager() {
    const [busesData, setBusesData] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [eventsData, setEventsData] = useState<any[]>([]);
    const [selectedBusDest, setSelectedBusDest] = useState<number | null>(null);
    const [showBusModal, setShowBusModal] = useState(false);
    const [editingBus, setEditingBus] = useState<any>(null);
    const [deletingBusId, setDeletingBusId] = useState<number | null>(null);

    const fetchBusesData = async () => {
        setIsLoading(true);
        const res = await getBuses(selectedBusDest || undefined);
        setBusesData(res);
        setIsLoading(false);

        if (eventsData.length === 0) {
            const events = await getEventsAdmin();
            setEventsData(events);
        }
    };

    useEffect(() => {
        fetchBusesData();
    }, [selectedBusDest]);

    const handleSaveBus = async (formData: FormData) => {
        const name = formData.get('name') as string;
        const nopol = formData.get('nopol') as string;
        const seats = Number(formData.get('seats'));
        const destinationId = Number(formData.get('destinationId'));

        if (!destinationId) {
            alert("Pilih tujuan terlebih dahulu");
            return;
        }

        try {
            if (editingBus) {
                const res = await updateBus(editingBus.id, { name, nopol, seats, destinationId });
                if (res.success) {
                    setBusesData(prev => prev.map(b => b.id === editingBus.id ? res.bus : b));
                    setEditingBus(null);
                    setShowBusModal(false);
                } else {
                    alert(res.error);
                }
            } else {
                const res = await createBus({ name, nopol, seats, destinationId });
                if (res.success) {
                    setBusesData(prev => [...prev, res.bus]);
                    setShowBusModal(false);
                } else {
                    alert(res.error);
                }
            }
        } catch (e) {
            alert("Terjadi kesalahan teknis");
        }
    };

    const handleDeleteBus = async () => {
        if (!deletingBusId) return;
        const res = await deleteBus(deletingBusId);
        if (res.success) {
            setBusesData(prev => prev.filter(b => b.id !== deletingBusId));
            setDeletingBusId(null);
        } else {
            alert(res.error);
        }
    };

    const uniqueBusDestinations = Array.from(new Set(eventsData.flatMap(e => e.destinations).map((d: any) => JSON.stringify({ id: d.id, name: d.name })))).map((s: any) => JSON.parse(s));

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">Armada Bus</h2>
                    <p className="text-slate-500 font-medium">Kelola armada bus untuk setiap tujuan.</p>
                </div>
                <button
                    onClick={() => { setEditingBus(null); setShowBusModal(true); }}
                    className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-blue-700 transition-all flex items-center gap-2 shadow-lg shadow-blue-200"
                >
                    <Plus size={20} /> Tambah Bus
                </button>
            </div>

            {/* Filter Destination */}
            <div className="bg-white p-4 rounded-3xl border border-slate-100 flex items-center gap-4 shadow-sm">
                <Filter size={20} className="text-slate-400" />
                <select
                    className="bg-slate-50 border-none text-sm font-bold text-slate-700 rounded-xl p-2.5 focus:ring-0 cursor-pointer outline-none"
                    value={selectedBusDest || ''}
                    onChange={(e) => setSelectedBusDest(Number(e.target.value) || null)}
                >
                    <option value="">Semua Tujuan</option>
                    {uniqueBusDestinations.map((d: any) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {isLoading ? (
                    <div className="col-span-full text-center py-12 text-slate-400 font-medium">Memuat data bus...</div>
                ) : busesData.length === 0 ? (
                    <div className="col-span-full text-center py-20 text-slate-400 flex flex-col items-center border-2 border-dashed border-slate-100 rounded-[32px] bg-slate-50/50">
                        <Bus size={48} className="mb-4 opacity-20" />
                        <p className="font-bold">Belum ada data bus.</p>
                        <p className="text-sm">Silakan tambahkan armada baru.</p>
                    </div>
                ) : (
                    busesData.map((bus) => (
                        <div key={bus.id} className="bg-white border border-slate-100 rounded-[32px] p-6 shadow-sm hover:shadow-md transition-all relative group flex flex-col">
                            <div className="flex justify-between items-start mb-6">
                                <div className="bg-blue-50 p-4 rounded-2xl text-blue-600 group-hover:scale-110 transition-transform duration-300">
                                    <Bus size={28} />
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => { setEditingBus(bus); setShowBusModal(true); }}
                                        className="p-2 text-slate-400 hover:bg-slate-50 hover:text-blue-600 rounded-xl transition-colors"
                                    >
                                        <Edit size={18} />
                                    </button>
                                    <button
                                        onClick={() => setDeletingBusId(bus.id)}
                                        className="p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 rounded-xl transition-colors"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>

                            <div className="flex-1">
                                <h4 className="font-black text-xl text-slate-900 mb-1">{bus.name}</h4>
                                <div className="flex items-center gap-2 mb-4">
                                    <span className="bg-slate-100 text-slate-600 text-[10px] font-black font-mono px-2 py-1 rounded-lg uppercase tracking-wider">{bus.nopol}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">{bus.destination?.name}</span>
                                </div>
                            </div>

                            <div className="mt-6 pt-6 border-t border-slate-50">
                                <div className="flex items-center justify-between text-sm mb-3">
                                    <span className="text-slate-400 font-bold uppercase text-[10px] tracking-wider">Kapasitas Kursi</span>
                                    <span className="font-black text-slate-900">
                                        {bus._count?.registrants || 0} <span className="text-slate-300 font-normal">/</span> {bus.seats}
                                    </span>
                                </div>
                                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-500 ${(bus._count?.registrants || 0) >= bus.seats ? 'bg-red-500' : 'bg-blue-600'
                                            }`}
                                        style={{ width: `${Math.min(100, ((bus._count?.registrants || 0) / bus.seats) * 100)}%` }}
                                    ></div>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Bus Modal */}
            {showBusModal && (
                <div
                    onClick={() => { setShowBusModal(false); setEditingBus(null); }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 cursor-pointer"
                >
                    <motion.div
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-white p-8 rounded-[32px] w-full max-w-md shadow-2xl cursor-default"
                    >
                        <h3 className="text-2xl font-black mb-6 text-slate-900 tracking-tight">
                            {editingBus ? 'Edit Armada' : 'Tambah Armada'}
                        </h3>
                        <form action={handleSaveBus} className="space-y-5">
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Nama Armada</label>
                                <input name="name" required placeholder="Contoh: Bus Pariwisata 01" defaultValue={editingBus?.name} className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Nomor Polisi</label>
                                <input name="nopol" required placeholder="Contoh: DN 1234 XX" defaultValue={editingBus?.nopol} className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-black uppercase" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Kapasitas</label>
                                    <input name="seats" type="number" required min="1" placeholder="50" defaultValue={editingBus?.seats} className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Tujuan</label>
                                    <select
                                        name="destinationId"
                                        required
                                        defaultValue={editingBus?.destinationId || ''}
                                        className="w-full border border-slate-200 rounded-2xl p-4 text-slate-900 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold appearance-none"
                                    >
                                        <option value="" disabled>Pilih</option>
                                        {uniqueBusDestinations.map((d: any) => (
                                            <option key={d.id} value={d.id}>{d.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="flex gap-3 pt-6">
                                <button type="button" onClick={() => setShowBusModal(false)} className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-50 rounded-2xl transition-colors uppercase text-xs tracking-widest">Batal</button>
                                <button type="submit" className="flex-1 py-4 font-black bg-blue-600 text-white rounded-2xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all uppercase text-xs tracking-widest">Simpan</button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}

            <ConfirmModal
                isOpen={!!deletingBusId}
                onClose={() => setDeletingBusId(null)}
                onConfirm={handleDeleteBus}
                title="Hapus Armada Bus?"
                description="Tindakan ini akan menghapus data armada bus secara permanen. Pastikan tidak ada pendaftar yang teralokasi ke bus ini."
                variant="danger"
                confirmText="Hapus Armada"
            />
        </div>
    );
}
