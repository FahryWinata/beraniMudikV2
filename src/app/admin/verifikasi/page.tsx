'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getRegistrants } from '@/actions/dashboard';
import { verifyRegistrant } from '@/actions/verification';
import { getLocations } from '@/actions/route';
import { getEvents } from '@/actions/event';
import { getBuses } from '@/actions/bus';
import { ShieldCheck, AlertCircle, Users, CheckCircle2, Clock, Search, RotateCcw, ChevronDown, ListFilter, XCircle, Calendar, MapPin, X } from 'lucide-react';
import VerificationTable from '../components/VerificationTable';
import RejectionModal from '../components/RejectionModal';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../components/ToastProvider';

export default function VerifikasiPage() {
    const toast = useToast();
    const [registrantsData, setRegistrantsData] = useState<any[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedForKtp, setSelectedForKtp] = useState<any>(null);
    const [selectedForRejection, setSelectedForRejection] = useState<any>(null);
    const [isUpdating, setIsUpdating] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterDestination, setFilterDestination] = useState('All');
    const [filterEvent, setFilterEvent] = useState('All');
    const [locations, setLocations] = useState<any[]>([]);
    const [eventsList, setEventsList] = useState<any[]>([]);
    const [buses, setBuses] = useState<any[]>([]);
    const [confirmApproval, setConfirmApproval] = useState<any>(null);
    const [showEventDropdown, setShowEventDropdown] = useState(false);
    const [showTujuanDropdown, setShowTujuanDropdown] = useState(false);

    // Fetch locations & events for filters
    useEffect(() => {
        const fetchFilters = async () => {
            const [locs, evts, busList] = await Promise.all([getLocations(), getEvents(), getBuses()]);
            setLocations(locs);
            setEventsList(evts);
            setBuses(busList);
        };
        fetchFilters();
    }, []);

    // Fetch only Pending status for verification page
    useEffect(() => {
        const fetchPending = async () => {
            setIsLoading(true);
            const res = await getRegistrants(currentPage, 10, searchTerm, 'Pending', filterDestination, false, true, filterEvent);
            setRegistrantsData(res.registrants);
            setTotalCount(res.total);
            setTotalPages(res.totalPages || Math.ceil((res.total || 0) / 10));
            setIsLoading(false);
        };
        fetchPending();
    }, [refreshKey, currentPage, searchTerm, filterDestination, filterEvent]);

    const handlePageChange = (newPage: number) => {
        setCurrentPage(newPage);
    };

    const resetFilters = () => {
        setSearchTerm('');
        setFilterDestination('All');
        setFilterEvent('All');
        setCurrentPage(1);
    };

    const handleVerify = async (id: string, status: 'Approved' | 'Rejected', reason?: string) => {
        if (status === 'Approved' && !confirmApproval) {
            setConfirmApproval({ id, status, reason });
            return;
        }

        setIsUpdating(true);
        try {
            const res = await verifyRegistrant(id, status, reason);
            if (res.success) {
                setSelectedForRejection(null);
                if (status === 'Rejected') {
                    setSelectedForKtp(null);
                    toast.success('Pendaftaran Ditolak', 'Data pendaftar berhasil ditolak.');
                } else {
                    toast.success('Pendaftaran Disetujui', 'Tiket dan kursi berhasil dialokasikan.');
                    setSelectedForKtp(null);
                }
                setConfirmApproval(null);
                setRefreshKey(prev => prev + 1);
            } else {
                toast.error('Verifikasi Gagal', (res as any).error || 'Terjadi kesalahan.');
            }
            return res;
        } catch (err) {
            toast.error('Kesalahan Sistem', 'Terjadi kesalahan yang tidak terduga.');
            return { success: false };
        } finally {
            setIsUpdating(false);
        }
    };

    return (
        <div className="space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Compact Header */}
            <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 rounded-2xl md:rounded-3xl p-6 md:p-8 text-white shadow-xl">
                <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-blue-600/15 to-transparent pointer-events-none" />
                <div className="absolute -bottom-16 -right-16 w-48 h-48 bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                    {/* Left: Title */}
                    <div>
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-500/20 border border-blue-500/30 rounded-full text-blue-400 text-[10px] font-black uppercase tracking-widest mb-3">
                            <ShieldCheck size={11} /> Panel Verifikasi
                        </div>
                        <h2 className="text-2xl md:text-3xl font-black tracking-tight leading-tight">
                            Verifikasi <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-300">Pendaftaran</span>
                        </h2>
                        <p className="text-slate-400 mt-1.5 text-xs font-medium leading-relaxed max-w-sm">
                            Verifikasi pendaftar utama — anggota keluarga otomatis ikut disetujui/ditolak.
                        </p>
                    </div>

                    {/* Right: Stats + Refresh */}
                    <div className="flex items-center gap-3 shrink-0">
                        <div className="bg-white/5 backdrop-blur-md border border-white/10 px-5 py-3 rounded-2xl text-center">
                            <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Menunggu</p>
                            <p className="text-2xl font-black text-white leading-none mt-1">{totalCount}</p>
                            <div className="flex items-center gap-1 mt-1 text-slate-500 text-[9px] font-bold justify-center">
                                <Clock size={9} /> Antrian
                            </div>
                        </div>
                        <button
                            onClick={() => setRefreshKey(prev => prev + 1)}
                            className="bg-white/5 backdrop-blur-md border border-white/10 p-4 rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-white/10 transition-all active:scale-95"
                            title="Refresh"
                        >
                            <RotateCcw size={20} className={`text-slate-400 ${isLoading ? 'animate-spin text-blue-400' : ''}`} />
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Refresh</p>
                        </button>
                    </div>
                </div>
            </div>

            {/* Warning Message */}
            <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-100 px-4 py-3 rounded-xl max-w-xl">
                <AlertCircle size={15} className="text-amber-500 shrink-0" />
                <p className="text-[11px] font-bold text-amber-700 leading-tight">Pastikan KTP terbaca jelas sebelum menyetujui. Keputusan verifikasi bersifat permanen.</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                {/* ── TOOLBAR ── */}
                <div className="p-4 sm:p-6 border-b border-slate-100 bg-white">
                    {/* Row 1: Title */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                        <div>
                            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                Daftar Antrian
                                {isLoading && <RotateCcw className="animate-spin text-blue-400" size={16} />}
                            </h3>
                            <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                                <span className="text-slate-900 font-bold">{totalCount}</span> pendaftar menunggu verifikasi
                                {(searchTerm || filterDestination !== 'All' || filterEvent !== 'All') && <span className="ml-1 text-blue-500">(difilter)</span>}
                            </p>
                        </div>
                    </div>

                    {/* Row 2: Search & Filters */}
                    <div className="flex flex-col sm:flex-row gap-2.5">
                        {/* Search */}
                        <div className="relative flex-1">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                            <input
                                type="text"
                                placeholder="Cari nama, NIK, kode booking..."
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-blue-500 outline-none transition-all placeholder:font-medium placeholder:text-slate-400"
                            />
                            {searchTerm && (
                                <button onClick={() => { setSearchTerm(''); setCurrentPage(1); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                    <X size={14} />
                                </button>
                            )}
                        </div>

                        {/* Filters Group */}
                        <div className="flex gap-2 flex-wrap sm:flex-nowrap">
                            {/* Event Filter */}
                            <div className="relative">
                                <button
                                    onClick={() => { setShowEventDropdown(!showEventDropdown); setShowTujuanDropdown(false); }}
                                    className={`h-full px-3.5 py-2.5 border rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${filterEvent !== 'All' ? 'bg-purple-50 border-purple-200 text-purple-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                                >
                                    <Calendar size={13} />
                                    <span className="max-w-[100px] truncate">{filterEvent === 'All' ? 'Event' : (eventsList.find(e => e.id.toString() === filterEvent)?.name || 'Event')}</span>
                                    <ChevronDown size={13} className={`transition-transform ${showEventDropdown ? 'rotate-180' : ''}`} />
                                </button>
                                <AnimatePresence>
                                    {showEventDropdown && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.95, y: 8 }}
                                            animate={{ opacity: 1, scale: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95, y: 8 }}
                                            className="absolute top-[110%] left-0 w-64 max-h-72 overflow-y-auto bg-white border border-slate-100 rounded-2xl shadow-2xl z-50 p-1.5"
                                        >
                                            <button onClick={() => { setFilterEvent('All'); setShowEventDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-slate-50 ${filterEvent === 'All' ? 'bg-purple-50 text-purple-700' : 'text-slate-600'}`}>
                                                Semua Event
                                            </button>
                                            {eventsList.map(e => (
                                                <button key={e.id} onClick={() => { setFilterEvent(e.id.toString()); setShowEventDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-slate-50 ${filterEvent === e.id.toString() ? 'bg-purple-50 text-purple-700' : 'text-slate-600'}`}>
                                                    {e.name}
                                                </button>
                                            ))}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            {/* Tujuan Filter */}
                            <div className="relative">
                                <button
                                    onClick={() => { setShowTujuanDropdown(!showTujuanDropdown); setShowEventDropdown(false); }}
                                    className={`h-full px-3.5 py-2.5 border rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${filterDestination !== 'All' ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                                >
                                    <MapPin size={13} />
                                    <span className="max-w-[90px] truncate">{filterDestination === 'All' ? 'Tujuan' : filterDestination.replace('Kabupaten ', 'Kab. ')}</span>
                                    <ChevronDown size={13} className={`transition-transform ${showTujuanDropdown ? 'rotate-180' : ''}`} />
                                </button>
                                <AnimatePresence>
                                    {showTujuanDropdown && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.95, y: 8 }}
                                            animate={{ opacity: 1, scale: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95, y: 8 }}
                                            className="absolute top-[110%] right-0 w-64 max-h-72 overflow-y-auto bg-white border border-slate-100 rounded-2xl shadow-2xl z-50 p-1.5"
                                        >
                                            <button onClick={() => { setFilterDestination('All'); setShowTujuanDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-slate-50 ${filterDestination === 'All' ? 'bg-blue-50 text-blue-700' : 'text-slate-600'}`}>
                                                Semua Tujuan
                                            </button>
                                            {locations.filter(l => l.region !== 'ORIGIN').map(loc => (
                                                <button key={loc.id} onClick={() => { setFilterDestination(loc.name); setShowTujuanDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-slate-50 ${filterDestination === loc.name ? 'bg-blue-50 text-blue-700' : 'text-slate-600'}`}>
                                                    {loc.name}
                                                </button>
                                            ))}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                    </div>

                    {/* Active Filters Pills */}
                    {(searchTerm || filterDestination !== 'All' || filterEvent !== 'All') && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="flex flex-wrap gap-2 mt-3"
                        >
                            {filterEvent !== 'All' && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-full text-[10px] font-black">
                                    <Calendar size={10} /> {eventsList.find(e => e.id.toString() === filterEvent)?.name}
                                    <button onClick={() => setFilterEvent('All')} className="ml-0.5 hover:text-purple-900"><X size={10} /></button>
                                </span>
                            )}
                            {filterDestination !== 'All' && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-[10px] font-black">
                                    <MapPin size={10} /> {filterDestination.replace('Kabupaten ', 'Kab. ')}
                                    <button onClick={() => setFilterDestination('All')} className="ml-0.5 hover:text-blue-900"><X size={10} /></button>
                                </span>
                            )}
                            {searchTerm && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-full text-[10px] font-black">
                                    <Search size={10} /> "{searchTerm}"
                                    <button onClick={() => setSearchTerm('')} className="ml-0.5 hover:text-slate-900"><X size={10} /></button>
                                </span>
                            )}
                        </motion.div>
                    )}
                </div>

                {/* Verification Table */}
                <VerificationTable
                    registrants={registrantsData}
                    buses={buses}
                    loading={isLoading}
                    currentPage={currentPage}
                    totalPages={totalPages}
                    totalRegistrants={totalCount}
                    onApprove={(reg) => handleVerify(reg.id, 'Approved')}
                    onReject={(reg) => setSelectedForRejection(reg)}
                    onViewKtp={(reg) => setSelectedForKtp(reg)}
                    onPageChange={handlePageChange}
                />
            </div>

            {/* Modals Container */}
            <AnimatePresence>
                {/* Rejection Reason Modal */}
                {selectedForRejection && (
                    <RejectionModal
                        key="rejection-modal"
                        isOpen={!!selectedForRejection}
                        onClose={() => setSelectedForRejection(null)}
                        registrantName={selectedForRejection.nama}
                        isUpdating={isUpdating}
                        onConfirm={(reason) => handleVerify(selectedForRejection.id, 'Rejected', reason)}
                    />
                )}


            </AnimatePresence>

            <ConfirmModal
                isOpen={!!confirmApproval}
                onClose={() => setConfirmApproval(null)}
                onConfirm={async () => {
                    if (confirmApproval) {
                        await handleVerify(confirmApproval.id, 'Approved');
                    }
                }}
                title="Konfirmasi Persetujuan"
                description={`Apakah Anda yakin ingin menyetujui pendaftaran ini? Sistem akan otomatis mencetak tiket dan mengalokasikan kursi untuk pemudik ini.`}
                variant="success"
                confirmText="Setujui Sekarang"
            />
        </div>
    );
}
