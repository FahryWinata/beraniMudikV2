'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { 
    Layers, 
    Lock, 
    Unlock, 
    UserPlus, 
    RefreshCw, 
    CheckCircle2, 
    AlertCircle, 
    Bus, 
    ArrowRight, 
    Users, 
    ShieldCheck, 
    Search,
    MapPin,
    Calendar,
    Phone,
    FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getAllocationStatus, allocateRouteGroupQuota, releaseRouteGroupQuota, createManualRegistrant } from '@/actions/quota-allocation';
import { getEvents } from '@/actions/event';
import { getCurrentAdmin, AdminUser } from '@/actions/auth';

type RouteAllocation = {
    id: number;
    groupKey: string;
    eventId: number;
    originId: number;
    destinationId: number;
    origin?: string;
    destination?: string;
    busCount: number;
    busLabels?: string[];
    transportGroup?: string;
    bus?: string;
    capacityTotal: number;
    capacityUsed: number;
    quotaReserved: number;
    quotaUsedManual: number;
    quotaPublicAvailable: number;
    quotaReservedRemaining: number;
    isActive: boolean;
};

export default function KuotaAlokasiPage() {
    const [routes, setRoutes] = useState<RouteAllocation[]>([]);
    const [events, setEvents] = useState<any[]>([]);
    const [selectedEventId, setSelectedEventId] = useState<number | undefined>(undefined);
    const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [isPending, startTransition] = useTransition();

    // Modal States
    const [allocatingRoute, setAllocatingRoute] = useState<RouteAllocation | null>(null);
    const [releasingRoute, setReleasingRoute] = useState<RouteAllocation | null>(null);
    const [manualRegisterRoute, setManualRegisterRoute] = useState<RouteAllocation | null>(null);

    // Form inputs
    const [quotaAmount, setQuotaAmount] = useState<number>(5);
    const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [successTicket, setSuccessTicket] = useState<{
        bookingCode: string;
        nama: string;
        nik: string;
        tujuan: string;
    } | null>(null);

    // Close all modals on Escape
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setAllocatingRoute(null);
                setReleasingRoute(null);
                setManualRegisterRoute(null);
                setSuccessTicket(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Offline registration form
    const [regForm, setRegForm] = useState({
        nik: '',
        nama: '',
        phone: '',
        asal: 'Kota Palu',
        tanggal_lahir: '',
        jenisKelamin: 'Laki-laki',
        alamat_saat_ini: '',
    });
    const [familyMembers, setFamilyMembers] = useState<Array<{
        nama: string;
        nik: string;
        hubungan: string;
        jenisKelamin: string;
        tanggal_lahir: string;
    }>>([]);

    const loadData = async (eventId?: number) => {
        setLoading(true);
        try {
            const [routesData, eventsData, user] = await Promise.all([
                getAllocationStatus(eventId),
                getEvents(),
                getCurrentAdmin()
            ]);
            setRoutes(routesData);
            setEvents(eventsData);
            setCurrentUser(user);
            if (!eventId && eventsData.length > 0) {
                const activeEv = eventsData.find((e: any) => e.isActive) || eventsData[0];
                setSelectedEventId(activeEv.id);
            }
        } catch (e) {
            console.error('Error loading allocation data:', e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData(selectedEventId);
    }, [selectedEventId]);

    const handleAllocate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!allocatingRoute) return;
        setActionMessage(null);

        startTransition(async () => {
            const res = await allocateRouteGroupQuota(
                allocatingRoute.eventId,
                allocatingRoute.originId,
                allocatingRoute.destinationId,
                Number(quotaAmount)
            );
            if (res.success) {
                setActionMessage({ type: 'success', text: res.message });
                setAllocatingRoute(null);
                setQuotaAmount(5);
                loadData(selectedEventId);
            } else {
                setActionMessage({ type: 'error', text: res.message || 'Gagal alokasi kuota' });
            }
        });
    };

    const handleRelease = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!releasingRoute) return;
        setActionMessage(null);

        startTransition(async () => {
            const res = await releaseRouteGroupQuota(
                releasingRoute.eventId,
                releasingRoute.originId,
                releasingRoute.destinationId,
                Number(quotaAmount)
            );
            if (res.success) {
                setActionMessage({ type: 'success', text: res.message });
                setReleasingRoute(null);
                setQuotaAmount(5);
                loadData(selectedEventId);
            } else {
                setActionMessage({ type: 'error', text: res.message || 'Gagal mengembalikan kuota' });
            }
        });
    };

    const handleManualRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!manualRegisterRoute || !selectedEventId) return;
        setActionMessage(null);

        const formData = new FormData();
        formData.append('nik', regForm.nik);
        formData.append('nama', regForm.nama);
        formData.append('phone', regForm.phone);
        formData.append('asal', regForm.asal);
        formData.append('tujuan', manualRegisterRoute.destination || '');
        formData.append('tanggal_lahir', regForm.tanggal_lahir);
        formData.append('jenisKelamin', regForm.jenisKelamin);
        formData.append('alamat_saat_ini', regForm.alamat_saat_ini);
        formData.append('eventId', selectedEventId.toString());
        formData.append('originId', manualRegisterRoute.originId.toString());
        formData.append('destinationId', manualRegisterRoute.destinationId.toString());
        if (familyMembers.length > 0) {
            formData.append('familyMembers', JSON.stringify(familyMembers));
        }

        startTransition(async () => {
            const res = await createManualRegistrant(formData);
            if (res.success) {
                setActionMessage({ type: 'success', text: res.message });
                if (res.data) {
                    setSuccessTicket({
                        bookingCode: res.data.bookingCode || '',
                        nama: res.data.nama,
                        nik: res.data.nik,
                        tujuan: manualRegisterRoute.destination || ''
                    });
                }
                setManualRegisterRoute(null);
                setFamilyMembers([]);
                setRegForm({
                    nik: '',
                    nama: '',
                    phone: '',
                    asal: 'Kota Palu',
                    tanggal_lahir: '',
                    jenisKelamin: 'Laki-laki',
                    alamat_saat_ini: '',
                });
                loadData(selectedEventId);
            } else {
                setActionMessage({ type: 'error', text: res.message || 'Gagal mendaftarkan peserta offline' });
            }
        });
    };

    // Filter routes
    const filteredRoutes = routes.filter(r => {
        const q = searchQuery.toLowerCase();
        const matchSearch = (r.destination?.toLowerCase().includes(q) ||
            r.origin?.toLowerCase().includes(q) ||
            r.transportGroup?.toLowerCase().includes(q) ||
            r.bus?.toLowerCase().includes(q) ||
            r.busLabels?.some(b => b.toLowerCase().includes(q)));

        // If admin daerah has region keyword, prioritize or allow filter
        return matchSearch;
    });

    // Summary counters
    const totalPublicAvailable = filteredRoutes.reduce((acc, r) => acc + Math.max(0, r.quotaPublicAvailable), 0);
    const totalReserved = filteredRoutes.reduce((acc, r) => acc + r.quotaReserved, 0);
    const totalUsedManual = filteredRoutes.reduce((acc, r) => acc + r.quotaUsedManual, 0);
    const totalReservedRemaining = filteredRoutes.reduce((acc, r) => acc + Math.max(0, r.quotaReservedRemaining), 0);

    return (
        <div className="space-y-6 pb-12">
            {/* Top Banner / Heading */}
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-900 rounded-3xl p-6 md:p-8 text-white shadow-xl shadow-blue-500/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <span className="bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase">
                            Admin Wilayah & Pusat
                        </span>
                        {currentUser && (
                            <span className="bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 px-3 py-1 rounded-full text-xs font-semibold">
                                {currentUser.name}
                            </span>
                        )}
                    </div>
                    <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                        Manajemen Kuota Alokasi & Pendaftaran Offline
                    </h1>
                    <p className="text-blue-100 text-sm mt-1 max-w-2xl leading-relaxed">
                        Kunci kuota dari pool publik untuk pemudik yang mendaftar langsung di posko daerah. Kuota publik langsung terpotong real-time demi mencegah over-capacity.
                    </p>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                    <select
                        value={selectedEventId || ''}
                        onChange={(e) => setSelectedEventId(Number(e.target.value))}
                        className="bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl px-4 py-2.5 text-sm font-semibold text-white outline-none transition-all cursor-pointer"
                    >
                        {events.map((ev: any) => (
                            <option key={ev.id} value={ev.id} className="text-slate-900">
                                {ev.name} {ev.isActive ? '(Aktif)' : ''}
                            </option>
                        ))}
                    </select>

                    <button
                        onClick={() => loadData(selectedEventId)}
                        disabled={loading}
                        className="p-2.5 bg-white/10 hover:bg-white/20 rounded-2xl border border-white/20 text-white transition-all active:scale-95"
                        title="Segarkan Data"
                    >
                        <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* Notification alert */}
            {actionMessage && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-sm font-semibold border ${
                        actionMessage.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                >
                    <div className="flex items-center gap-2">
                        {actionMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                        <span>{actionMessage.text}</span>
                    </div>
                    <button
                        onClick={() => setActionMessage(null)}
                        className="text-xs uppercase tracking-wider font-bold opacity-60 hover:opacity-100"
                    >
                        Tutup
                    </button>
                </motion.div>
            )}

            {/* KPI Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Publik Tersedia</span>
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Users size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-black text-slate-900">{totalPublicAvailable}</span>
                        <span className="text-xs font-medium text-slate-400">Kursi Terbuka</span>
                    </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Alokasi Terkunci</span>
                        <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <Lock size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-black text-amber-600">{totalReserved}</span>
                        <span className="text-xs font-medium text-slate-400">Total Khusus</span>
                    </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Offline Terisi</span>
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <UserPlus size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-black text-emerald-600">{totalUsedManual}</span>
                        <span className="text-xs font-medium text-slate-400">Input Posko</span>
                    </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Sisa Alokasi Posko</span>
                        <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                            <Layers size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-black text-purple-600">{totalReservedRemaining}</span>
                        <span className="text-xs font-medium text-slate-400">Siap Diinput</span>
                    </div>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="relative w-full sm:w-96">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                        type="text"
                        placeholder="Cari rute, tujuan, atau armada bus..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none transition-all"
                    />
                </div>
                <div className="text-xs font-bold text-slate-400">
                    Menampilkan <span className="text-slate-800 font-black">{filteredRoutes.length}</span> rute perjalanan
                </div>
            </div>

            {/* Routes Table */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                            <tr>
                                <th className="px-5 py-4">Rute Perjalanan</th>
                                <th className="px-5 py-4">Armada & Bus</th>
                                <th className="px-4 py-4 text-center">Total Kapasitas</th>
                                <th className="px-4 py-4 text-center">Publik Tersedia</th>
                                <th className="px-4 py-4 text-center">Alokasi Dikunci</th>
                                <th className="px-4 py-4 text-center">Posko Terisi</th>
                                <th className="px-4 py-4 text-center">Sisa Alokasi</th>
                                <th className="px-5 py-4 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={8} className="text-center py-12 text-slate-400 font-medium">
                                        <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-blue-600" />
                                        Memuat data alokasi rute...
                                    </td>
                                </tr>
                            ) : filteredRoutes.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="text-center py-12 text-slate-400 font-medium">
                                        Tidak ada rute yang ditemukan.
                                    </td>
                                </tr>
                            ) : (
                                filteredRoutes.map((r) => {
                                    const publicAvailable = Math.max(0, r.quotaPublicAvailable);
                                    const reservedRemaining = Math.max(0, r.quotaReservedRemaining);

                                    return (
                                        <tr key={r.groupKey || r.id} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-slate-800">{r.origin || 'Palu'}</span>
                                                    <ArrowRight size={14} className="text-slate-400" />
                                                    <span className="font-black text-blue-700">{r.destination}</span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2">
                                                    <Bus size={15} className="text-slate-400 shrink-0" />
                                                    <div className="min-w-0">
                                                        <div className="font-semibold text-slate-800">{r.busCount} Armada Bus</div>
                                                        <div className="text-[11px] text-slate-400 truncate max-w-[220px]">
                                                            {r.busLabels && r.busLabels.length > 0 ? r.busLabels.join(', ') : 'Belum ada bus'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 text-center font-bold text-slate-700">
                                                {r.capacityTotal}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                                                    publicAvailable > 0
                                                        ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                                        : 'bg-red-50 text-red-700 border border-red-100'
                                                }`}>
                                                    {publicAvailable} kursi
                                                </span>
                                            </td>
                                            <td className="px-4 py-4 text-center font-bold text-amber-600">
                                                {r.quotaReserved}
                                            </td>
                                            <td className="px-4 py-4 text-center font-bold text-emerald-600">
                                                {r.quotaUsedManual}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                                                    reservedRemaining > 0
                                                        ? 'bg-purple-50 text-purple-700 border border-purple-100'
                                                        : 'bg-slate-100 text-slate-500'
                                                }`}>
                                                    {reservedRemaining} kursi
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {/* Button Ambil Alokasi */}
                                                    <button
                                                        onClick={() => {
                                                            setAllocatingRoute(r);
                                                            setQuotaAmount(Math.min(5, Math.max(1, publicAvailable)));
                                                        }}
                                                        disabled={publicAvailable <= 0}
                                                        className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200/60 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                                                        title="Kunci kuota dari publik ke kuota khusus posko"
                                                    >
                                                        <Lock size={12} />
                                                        <span>Kunci</span>
                                                    </button>

                                                    {/* Button Kembalikan Alokasi */}
                                                    {r.quotaReserved > r.quotaUsedManual && (
                                                        <button
                                                            onClick={() => {
                                                                setReleasingRoute(r);
                                                                setQuotaAmount(Math.min(5, reservedRemaining));
                                                            }}
                                                            className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all flex items-center gap-1"
                                                            title="Kembalikan alokasi yang belum terpakai ke pool publik"
                                                        >
                                                            <Unlock size={12} />
                                                        </button>
                                                    )}

                                                    {/* Button Input Offline */}
                                                    <button
                                                        onClick={() => {
                                                            setManualRegisterRoute(r);
                                                        }}
                                                        disabled={reservedRemaining <= 0}
                                                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                                                        title="Daftarkan warga offline yang datang ke posko"
                                                    >
                                                        <UserPlus size={13} />
                                                        <span>Input Offline</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL 1: ALOKASIKAN KUOTA */}
            <AnimatePresence>
                {allocatingRoute && (
                    <div
                        onClick={() => setAllocatingRoute(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm cursor-pointer"
                    >
                        <motion.div
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 cursor-default"
                        >
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                                    <Lock size={20} />
                                </div>
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Kunci Kuota Khusus Posko</h3>
                                    <p className="text-xs text-slate-400">Rute: {allocatingRoute.destination}</p>
                                </div>
                            </div>

                            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                                Kuota yang dikunci akan dialokasikan khusus untuk pendaftaran offline di posko daerah. Kuota publik online akan langsung berkurang secara real-time.
                            </p>

                            <form onSubmit={handleAllocate} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                        Jumlah Kursi yang Ingin Dikunci (Maks: {Math.max(0, allocatingRoute.quotaPublicAvailable)})
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={Math.max(1, allocatingRoute.quotaPublicAvailable)}
                                        value={quotaAmount}
                                        onChange={(e) => setQuotaAmount(Number(e.target.value))}
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-slate-900 font-bold focus:border-amber-500 outline-none text-base"
                                        required
                                    />
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setAllocatingRoute(null)}
                                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isPending}
                                        className="px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 shadow-md shadow-amber-500/20 transition-all disabled:opacity-50"
                                    >
                                        {isPending ? 'Memproses...' : 'Kunci Sekarang'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* MODAL 2: KEMBALIKAN KUOTA KE PUBLIK */}
            <AnimatePresence>
                {releasingRoute && (
                    <div
                        onClick={() => setReleasingRoute(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm cursor-pointer"
                    >
                        <motion.div
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 cursor-default"
                        >
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                    <Unlock size={20} />
                                </div>
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Kembalikan Kuota ke Publik</h3>
                                    <p className="text-xs text-slate-400">Rute: {releasingRoute.destination}</p>
                                </div>
                            </div>

                            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                                Kursi alokasi yang belum terpakai akan dikembalikan ke kuota umum online agar dapat dipesan kembali oleh masyarakat luas.
                            </p>

                            <form onSubmit={handleRelease} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                        Jumlah Kursi Dikembalikan (Maks: {Math.max(0, releasingRoute.quotaReservedRemaining)})
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={Math.max(1, releasingRoute.quotaReservedRemaining)}
                                        value={quotaAmount}
                                        onChange={(e) => setQuotaAmount(Number(e.target.value))}
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-slate-900 font-bold focus:border-blue-500 outline-none text-base"
                                        required
                                    />
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setReleasingRoute(null)}
                                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isPending}
                                        className="px-5 py-2.5 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all disabled:opacity-50"
                                    >
                                        {isPending ? 'Memproses...' : 'Kembalikan Kuota'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* MODAL 3: INPUT PENDAFTAR OFFLINE */}
            <AnimatePresence>
                {manualRegisterRoute && (
                    <div 
                        onClick={() => setManualRegisterRoute(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm overflow-y-auto cursor-pointer"
                    >
                        <motion.div
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-100 my-8 cursor-default"
                        >
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                    <UserPlus size={20} />
                                </div>
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Input Pendaftar Posko (Offline)</h3>
                                    <p className="text-xs text-slate-400">
                                        Tujuan: <span className="font-bold text-blue-600">{manualRegisterRoute.destination}</span> (Sisa Alokasi: {manualRegisterRoute.quotaReservedRemaining} kursi)
                                    </p>
                                </div>
                            </div>

                            <form onSubmit={handleManualRegister} className="space-y-3.5">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                        Nomor Induk Kependudukan (NIK) *
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={16}
                                        placeholder="16 digit NIK sesuai KTP"
                                        value={regForm.nik}
                                        onChange={(e) => setRegForm({ ...regForm, nik: e.target.value.replace(/\D/g, '') })}
                                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 outline-none"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                        Nama Lengkap (Sesuai KTP) *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Contoh: Ahmad Hidayat"
                                        value={regForm.nama}
                                        onChange={(e) => setRegForm({ ...regForm, nama: e.target.value })}
                                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 outline-none"
                                        required
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                            No. WhatsApp / HP *
                                        </label>
                                        <input
                                            type="tel"
                                            placeholder="08xxxxxxxxxx"
                                            value={regForm.phone}
                                            onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                                            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 outline-none"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                            Jenis Kelamin
                                        </label>
                                        <select
                                            value={regForm.jenisKelamin}
                                            onChange={(e) => setRegForm({ ...regForm, jenisKelamin: e.target.value })}
                                            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 outline-none"
                                        >
                                            <option value="Laki-laki">Laki-laki</option>
                                            <option value="Perempuan">Perempuan</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                            Tanggal Lahir
                                        </label>
                                        <input
                                            type="date"
                                            value={regForm.tanggal_lahir}
                                            onChange={(e) => setRegForm({ ...regForm, tanggal_lahir: e.target.value })}
                                            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                            Kota Asal Keberangkatan
                                        </label>
                                        <input
                                            type="text"
                                            value={regForm.asal}
                                            onChange={(e) => setRegForm({ ...regForm, asal: e.target.value })}
                                            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                        Alamat Lengkap Saat Ini
                                    </label>
                                    <textarea
                                        rows={2}
                                        placeholder="Alamat domisili/tempat tinggal saat ini..."
                                        value={regForm.alamat_saat_ini}
                                        onChange={(e) => setRegForm({ ...regForm, alamat_saat_ini: e.target.value })}
                                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:border-blue-500 outline-none resize-none"
                                    />
                                </div>

                                {/* Bagian Anggota Keluarga (Opsional) */}
                                <div className="pt-2 border-t border-slate-100">
                                    <div className="flex items-center justify-between mb-2">
                                        <div>
                                            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                                                Anggota Keluarga ({familyMembers.length})
                                            </span>
                                            <span className="text-[10px] text-slate-400">
                                                Opsional jika pendaftar membawa keluarga
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setFamilyMembers([...familyMembers, {
                                                nama: '',
                                                nik: '',
                                                hubungan: 'Istri',
                                                jenisKelamin: 'Perempuan',
                                                tanggal_lahir: ''
                                            }])}
                                            className="px-2.5 py-1 text-xs font-bold bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition-all"
                                        >
                                            + Tambah Anggota
                                        </button>
                                    </div>

                                    {familyMembers.map((member, idx) => (
                                        <div key={idx} className="p-3 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2 mb-2 relative">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[11px] font-black text-slate-600 uppercase">
                                                    Anggota #{idx + 1}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setFamilyMembers(familyMembers.filter((_, i) => i !== idx))}
                                                    className="text-red-500 hover:text-red-700 text-xs font-bold"
                                                >
                                                    Hapus
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <input
                                                    type="text"
                                                    placeholder="Nama Lengkap"
                                                    value={member.nama}
                                                    onChange={(e) => {
                                                        const updated = [...familyMembers];
                                                        updated[idx].nama = e.target.value;
                                                        setFamilyMembers(updated);
                                                    }}
                                                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:border-blue-500 outline-none bg-white"
                                                    required
                                                />
                                                <input
                                                    type="text"
                                                    placeholder="NIK (16 Digit)"
                                                    maxLength={16}
                                                    value={member.nik}
                                                    onChange={(e) => {
                                                        const updated = [...familyMembers];
                                                        updated[idx].nik = e.target.value.replace(/\D/g, '');
                                                        setFamilyMembers(updated);
                                                    }}
                                                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:border-blue-500 outline-none bg-white"
                                                    required
                                                />
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                <select
                                                    value={member.hubungan}
                                                    onChange={(e) => {
                                                        const updated = [...familyMembers];
                                                        updated[idx].hubungan = e.target.value;
                                                        setFamilyMembers(updated);
                                                    }}
                                                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:border-blue-500 outline-none bg-white"
                                                >
                                                    <option value="Istri">Istri</option>
                                                    <option value="Suami">Suami</option>
                                                    <option value="Anak">Anak</option>
                                                    <option value="Orang Tua">Orang Tua</option>
                                                    <option value="Famili Lain">Famili Lain</option>
                                                </select>
                                                <select
                                                    value={member.jenisKelamin}
                                                    onChange={(e) => {
                                                        const updated = [...familyMembers];
                                                        updated[idx].jenisKelamin = e.target.value;
                                                        setFamilyMembers(updated);
                                                    }}
                                                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:border-blue-500 outline-none bg-white"
                                                >
                                                    <option value="Laki-laki">Laki-laki</option>
                                                    <option value="Perempuan">Perempuan</option>
                                                </select>
                                                <input
                                                    type="date"
                                                    value={member.tanggal_lahir}
                                                    onChange={(e) => {
                                                        const updated = [...familyMembers];
                                                        updated[idx].tanggal_lahir = e.target.value;
                                                        setFamilyMembers(updated);
                                                    }}
                                                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:border-blue-500 outline-none bg-white"
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl text-[11px] text-blue-700 leading-relaxed">
                                    ℹ️ Total tiket: <strong>{1 + familyMembers.length} Orang</strong> (1 Kepala Keluarga {familyMembers.length > 0 ? `+ ${familyMembers.length} Anggota` : ''}). Pendaftar posko offline otomatis berstatus <strong>Approved</strong> dan memotong <strong>{1 + familyMembers.length} kursi</strong> alokasi posko.
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setManualRegisterRoute(null)}
                                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isPending}
                                        className="px-5 py-2.5 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all disabled:opacity-50"
                                    >
                                        {isPending ? 'Mendaftarkan...' : 'Simpan & Terbitkan Tiket'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
            {/* MODAL 4: SUKSES PENDAFTARAN & TIKET OFFLINE */}
            <AnimatePresence>
                {successTicket && (
                    <div 
                        onClick={() => setSuccessTicket(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm cursor-pointer"
                    >
                        <motion.div
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 text-center cursor-default"
                        >
                            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-md shadow-emerald-200">
                                <CheckCircle2 size={32} />
                            </div>
                            <h3 className="text-lg font-black text-slate-900">Pendaftaran Berhasil!</h3>
                            <p className="text-xs text-slate-500 mt-1">Tiket posko offline langsung terbit dan berstatus Approved.</p>

                            <div className="my-4 p-4 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-2">
                                <div>
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Kode Booking</span>
                                    <span className="font-mono font-black text-base text-blue-600 tracking-wider">{successTicket.bookingCode}</span>
                                </div>
                                <div className="border-t border-slate-200 pt-2 flex justify-between items-center text-xs">
                                    <span className="text-slate-500 font-bold">Nama:</span>
                                    <span className="font-extrabold text-slate-900">{successTicket.nama}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-500 font-bold">NIK:</span>
                                    <span className="font-mono text-slate-700">{successTicket.nik}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-500 font-bold">Tujuan:</span>
                                    <span className="font-extrabold text-blue-600">{successTicket.tujuan}</span>
                                </div>
                            </div>

                            <button
                                onClick={() => setSuccessTicket(null)}
                                className="w-full py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-black transition-all shadow-md"
                            >
                                Selesai
                            </button>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}

