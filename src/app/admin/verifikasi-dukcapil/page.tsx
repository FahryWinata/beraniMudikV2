'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    ShieldCheck, 
    CheckCircle2, 
    XCircle, 
    AlertCircle, 
    Search, 
    RefreshCw, 
    Eye, 
    User, 
    Users, 
    MapPin, 
    Calendar, 
    Phone, 
    FileText, 
    ZoomIn,
    Check,
    X,
    ChevronLeft,
    ChevronRight,
    Sparkles,
    SlidersHorizontal,
    IdCard,
    ArrowUpRight
} from 'lucide-react';
import { getRegistrants } from '@/actions/dashboard';
import { verifyRegistrant } from '@/actions/verification';
import { getEvents } from '@/actions/event';
import { getCurrentAdmin, AdminUser } from '@/actions/auth';
import { useToast } from '../components/ToastProvider';

const DUKCAPIL_REJECTION_REASONS = [
    'NIK Tidak Terdaftar di Database SIAK/Kependudukan',
    'Foto KTP Buram, Gelap, atau Tidak Terbaca',
    'Nama Lengkap Tidak Sesuai dengan NIK',
    'Bukan KTP / Warga Domisili Sulawesi Tengah',
    'Foto Dokumen Bukan KTP / KK Asli (Foto Fotokopi / Tidak Valid)',
    'Dokumen Kartu Keluarga (KK) Tidak Dilampirkan',
    'Jumlah Anggota Keluarga Tidak Sesuai Dokumen KK',
    'Lainnya (Data Tidak Sesuai Persyaratan)'
];

export default function VerifikasiDukcapilPage() {
    const toast = useToast();
    const [registrants, setRegistrants] = useState<any[]>([]);

    const getDocUrl = (url?: string | null) => {
        if (!url) return '';
        if (url.startsWith('http')) return url;
        const clean = url.replace(/^\/+/, '');
        if (clean.startsWith('api/documents/')) return `/${clean}`;
        return `/api/documents/${clean}`;
    };

    const isPdfDoc = (url?: string | null) => {
        if (!url) return false;
        return url.toLowerCase().includes('.pdf');
    };
    const [totalPending, setTotalPending] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const [selectedRegistrant, setSelectedRegistrant] = useState<any | null>(null);
    const [events, setEvents] = useState<any[]>([]);
    const [selectedEventId, setSelectedEventId] = useState<string>('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'Pending' | 'Approved' | 'Rejected'>('Pending');
    const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
    const [loading, setLoading] = useState(true);
    const [isPending, startTransition] = useTransition();

    // Modal state for zoom/preview
    const [zoomImage, setZoomImage] = useState<{ url: string; title: string } | null>(null);

    // Rejection prompt state
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectionReason, setRejectionReason] = useState(DUKCAPIL_REJECTION_REASONS[0]);
    const [customReason, setCustomReason] = useState('');

    // Track failed image loads without mutating DOM
    const [docErrors, setDocErrors] = useState<Record<string, boolean>>({});

    const handleDocError = (docUrl: string) => {
        setDocErrors(prev => ({ ...prev, [docUrl]: true }));
    };

    const loadData = async (page: number = currentPage) => {
        setLoading(true);
        try {
            const [regRes, evts, user] = await Promise.all([
                getRegistrants(page, pageSize, searchQuery, statusFilter, 'All', false, true, selectedEventId),
                getEvents(),
                getCurrentAdmin()
            ]);

            const list = regRes.registrants || [];
            setRegistrants(list);
            setTotalPending(regRes.total || 0);
            setTotalPages(regRes.totalPages || Math.ceil((regRes.total || 0) / pageSize) || 1);
            setCurrentPage(regRes.currentPage || page);
            setEvents(evts || []);
            setCurrentUser(user);

            // Auto-select first item if none selected or if selected is not in list
            if (list.length > 0) {
                if (!selectedRegistrant || !list.some((r: any) => r.id === selectedRegistrant.id)) {
                    setSelectedRegistrant(list[0]);
                }
            } else {
                setSelectedRegistrant(null);
            }
        } catch (err) {
            console.error('Error fetching Dukcapil data:', err);
            toast.error('Gagal Memuat', 'Gagal memuat data verifikasi');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setCurrentPage(1);
        loadData(1);
    }, [selectedEventId, statusFilter, searchQuery, pageSize]);

    // Navigasi cepat antar pendaftar (Next / Previous Applicant)
    const currentIdx = selectedRegistrant 
        ? registrants.findIndex(r => r.id === selectedRegistrant.id)
        : -1;

    const handleSelectNext = () => {
        if (currentIdx >= 0 && currentIdx < registrants.length - 1) {
            setSelectedRegistrant(registrants[currentIdx + 1]);
        }
    };

    const handleSelectPrev = () => {
        if (currentIdx > 0) {
            setSelectedRegistrant(registrants[currentIdx - 1]);
        }
    };

    // Keyboard Shortcuts & Escape Key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Check if active element is an input, textarea, or select
            const tag = (document.activeElement?.tagName || '').toLowerCase();
            const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

            if (e.key === 'Escape') {
                if (zoomImage) {
                    setZoomImage(null);
                    return;
                }
                if (showRejectModal) {
                    setShowRejectModal(false);
                    return;
                }
            }

            if (isTyping) return;

            if (e.key === 'v' || e.key === 'V') {
                if (selectedRegistrant && selectedRegistrant.status !== 'Approved' && !isPending && !showRejectModal) {
                    e.preventDefault();
                    handleApprove(selectedRegistrant);
                }
            } else if (e.key === 't' || e.key === 'T' || e.key === 'r' || e.key === 'R') {
                if (selectedRegistrant && selectedRegistrant.status !== 'Rejected' && !isPending && !showRejectModal) {
                    e.preventDefault();
                    setShowRejectModal(true);
                }
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                e.preventDefault();
                handleSelectNext();
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                e.preventDefault();
                handleSelectPrev();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [zoomImage, showRejectModal, selectedRegistrant, registrants, isPending, currentIdx]);

    const handleApprove = async (reg: any) => {
        if (!reg) return;
        const nextTarget = currentIdx < registrants.length - 1 
            ? registrants[currentIdx + 1] 
            : null;

        startTransition(async () => {
            const res = await verifyRegistrant(reg.id, 'Approved');
            if (res.success) {
                toast.success('Verifikasi Berhasil', `Data pendaftar ${reg.nama} disetujui.`);
                if (nextTarget) setSelectedRegistrant(nextTarget);
                loadData(currentPage);
            } else {
                toast.error('Gagal Verifikasi', (res as any).error || (res as any).message || 'Gagal memverifikasi pendaftar');
            }
        });
    };

    const handleReject = async () => {
        if (!selectedRegistrant) return;
        const finalReason = rejectionReason === 'Lainnya (Data Tidak Sesuai Persyaratan)' && customReason.trim()
            ? customReason.trim()
            : rejectionReason;

        const nextTarget = currentIdx < registrants.length - 1 
            ? registrants[currentIdx + 1] 
            : null;

        startTransition(async () => {
            const res = await verifyRegistrant(selectedRegistrant.id, 'Rejected', finalReason);
            if (res.success) {
                toast.info('Pendaftaran Ditolak', `Pendaftaran ${selectedRegistrant.nama} ditolak.`);
                setShowRejectModal(false);
                setCustomReason('');
                if (nextTarget) setSelectedRegistrant(nextTarget);
                loadData(currentPage);
            } else {
                toast.error('Gagal Menolak', (res as any).error || (res as any).message || 'Gagal menolak pendaftar');
            }
        });
    };

    return (
        <div className="space-y-6 pb-12">
            {/* Header / Portal Banner */}
            <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-slate-900 rounded-3xl p-6 md:p-8 text-white shadow-xl shadow-emerald-500/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <span className="bg-emerald-500/30 border border-emerald-400/30 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase text-emerald-200">
                            Portal Verifikator Dukcapil
                        </span>
                        {currentUser && (
                            <span className="bg-white/10 px-3 py-1 rounded-full text-xs font-semibold text-slate-200">
                                Petugas: {currentUser.name}
                            </span>
                        )}
                    </div>
                    <h1 className="text-2xl md:text-3xl font-black tracking-tight">
                        Pencocokan NIK, Foto KTP & Kartu Keluarga
                    </h1>
                    <p className="text-emerald-100 text-sm mt-1 max-w-2xl leading-relaxed">
                        Verifikasi keaslian dokumen kependudukan calon pemudik. Cocokkan NIK, nama lengkap, dan data anggota keluarga dengan arsip KTP/KK secara teliti.
                    </p>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                    <select
                        value={selectedEventId}
                        onChange={(e) => setSelectedEventId(e.target.value)}
                        className="bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl px-4 py-2.5 text-sm font-semibold text-white outline-none transition-all cursor-pointer"
                    >
                        <option value="All" className="text-slate-900">Semua Event Mudik</option>
                        {events.map((ev: any) => (
                            <option key={ev.id} value={ev.id.toString()} className="text-slate-900">
                                {ev.name}
                            </option>
                        ))}
                    </select>

                    <button
                        onClick={() => loadData(currentPage)}
                        disabled={loading}
                        className="p-2.5 bg-white/10 hover:bg-white/20 rounded-2xl border border-white/20 text-white transition-all active:scale-95"
                        title="Segarkan Data"
                    >
                        <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* Status Tabs and Quick Search */}
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 rounded-xl w-full md:w-auto">
                    {(['Pending', 'Approved', 'Rejected'] as const).map((st) => (
                        <button
                            key={st}
                            onClick={() => setStatusFilter(st)}
                            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                                statusFilter === st
                                    ? 'bg-white text-slate-900 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-800'
                            }`}
                        >
                            {st === 'Pending' ? 'Menunggu Verifikasi' : st === 'Approved' ? 'Sudah Disetujui' : 'Ditolak'}
                            {st === 'Pending' && totalPending > 0 && (
                                <span className="ml-1.5 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px]">
                                    {totalPending}
                                </span>
                            )}
                        </button>
                    ))}
                </div>

                <div className="relative w-full md:w-80">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                        type="text"
                        placeholder="Cari NIK atau Nama pendaftar..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none transition-all"
                    />
                </div>
            </div>

            {/* Quick Keyboard Shortcut Bar */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4 text-xs text-slate-600 flex-wrap">
                <div className="flex items-center gap-1.5 font-bold text-slate-700">
                    <Sparkles size={14} className="text-emerald-600" />
                    <span className="text-[11px] uppercase tracking-wider text-slate-500 font-black">Shortcut Keyboard:</span>
                </div>
                <div className="flex items-center gap-4 flex-wrap text-[11px] font-medium">
                    <span className="flex items-center gap-1.5">
                        <kbd className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 font-mono font-bold rounded border border-emerald-300 shadow-2xs">V</kbd>
                        <span className="text-slate-600 font-semibold">Setujui Cepat</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                        <kbd className="px-1.5 py-0.5 bg-red-100 text-red-800 font-mono font-bold rounded border border-red-300 shadow-2xs">T</kbd>
                        <span className="text-slate-600 font-semibold">Tolak / Alasan</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                        <kbd className="px-1.5 py-0.5 bg-white text-slate-700 font-mono font-bold rounded border border-slate-300 shadow-2xs">↑</kbd>
                        <kbd className="px-1.5 py-0.5 bg-white text-slate-700 font-mono font-bold rounded border border-slate-300 shadow-2xs">↓</kbd>
                        <span className="text-slate-600 font-semibold">Navigasi Antrean</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                        <kbd className="px-1.5 py-0.5 bg-white text-slate-700 font-mono font-bold rounded border border-slate-300 shadow-2xs">Esc</kbd>
                        <span className="text-slate-600 font-semibold">Tutup Modal</span>
                    </span>
                </div>
            </div>

            {/* Main Split View: Queue List on Left, Document Cross-Check on Right */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Queue List (4 cols) */}
                <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col h-[750px]">
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
                        <div>
                            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                                Antrean ({totalPending})
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">
                                Menampilkan {registrants.length} data
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <select
                                value={pageSize}
                                onChange={(e) => setPageSize(Number(e.target.value))}
                                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-600 outline-none"
                                title="Jumlah per halaman"
                            >
                                <option value={10}>10 / hal</option>
                                <option value={15}>15 / hal</option>
                                <option value={25}>25 / hal</option>
                                <option value={50}>50 / hal</option>
                            </select>
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md shrink-0">
                                Live
                            </span>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto divide-y divide-slate-100 no-scrollbar">
                        {loading ? (
                            <div className="p-12 text-center text-slate-400">
                                <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-emerald-600" />
                                Memuat pendaftar...
                            </div>
                        ) : registrants.length === 0 ? (
                            <div className="p-12 text-center text-slate-400 text-xs font-medium">
                                Tidak ada data pendaftar pada filter ini.
                            </div>
                        ) : (
                            registrants.map((reg, idx) => {
                                const isSelected = selectedRegistrant?.id === reg.id;
                                const hasGroup = reg.groupMembers && reg.groupMembers.length > 0;

                                return (
                                    <div
                                        key={reg.id}
                                        onClick={() => setSelectedRegistrant(reg)}
                                        className={`p-3.5 cursor-pointer transition-all flex items-start justify-between gap-3 ${
                                            isSelected
                                                ? 'bg-emerald-50/70 border-l-4 border-emerald-600'
                                                : 'hover:bg-slate-50/70'
                                        }`}
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                                                    {(currentPage - 1) * pageSize + idx + 1}
                                                </span>
                                                <span className="font-extrabold text-sm text-slate-900 truncate">
                                                    {reg.nama}
                                                </span>
                                                {hasGroup && (
                                                    <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 text-[9px] font-bold shrink-0">
                                                        +{reg.groupMembers.length} KK
                                                    </span>
                                                )}
                                            </div>
                                            <div className="font-mono text-xs font-semibold text-slate-500 tracking-tight">
                                                NIK: {reg.nik}
                                            </div>
                                            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-1">
                                                <MapPin size={11} className="text-slate-400 shrink-0" />
                                                <span className="truncate">Tujuan: {reg.tujuan}</span>
                                            </div>
                                        </div>

                                        <ChevronRight size={16} className={`shrink-0 transition-transform ${isSelected ? 'text-emerald-600 translate-x-1' : 'text-slate-300'}`} />
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Pagination Footer */}
                    <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-[11px] font-semibold text-slate-500">
                            Hal <strong className="text-slate-800">{currentPage}</strong> dari <strong className="text-slate-800">{totalPages}</strong>
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                onClick={() => {
                                    if (currentPage > 1) {
                                        const p = currentPage - 1;
                                        setCurrentPage(p);
                                        loadData(p);
                                    }
                                }}
                                disabled={currentPage <= 1 || loading}
                                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 font-bold text-[11px] shadow-sm transition-all"
                            >
                                <ChevronLeft size={13} />
                                <span>Prev</span>
                            </button>
                            <button
                                onClick={() => {
                                    if (currentPage < totalPages) {
                                        const p = currentPage + 1;
                                        setCurrentPage(p);
                                        loadData(p);
                                    }
                                }}
                                disabled={currentPage >= totalPages || loading}
                                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 font-bold text-[11px] shadow-sm transition-all"
                            >
                                <span>Next</span>
                                <ChevronRight size={13} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right Column: Detailed Document Cross-Check (8 cols) */}
                <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-100 shadow-sm p-6 flex flex-col min-h-[750px]">
                    {selectedRegistrant ? (
                        <div className="space-y-6">
                            {/* Card Header & Action Buttons */}
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <h2 className="text-xl font-black text-slate-900">
                                            {selectedRegistrant.nama}
                                        </h2>
                                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                                            selectedRegistrant.status === 'Approved'
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : selectedRegistrant.status === 'Rejected'
                                                ? 'bg-red-100 text-red-800'
                                                : 'bg-amber-100 text-amber-800'
                                        }`}>
                                            {selectedRegistrant.status}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-400 font-medium">
                                        Kode Booking: <span className="font-mono font-bold text-slate-700">{selectedRegistrant.bookingCode}</span> • Mendaftar pada {new Date(selectedRegistrant.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                                    </p>
                                </div>

                                <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                                    {/* Quick Next/Prev Applicant Buttons */}
                                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                                        <button
                                            onClick={handleSelectPrev}
                                            disabled={currentIdx <= 0}
                                            className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:shadow-sm disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                                            title="Pendaftar Sebelumnya"
                                        >
                                            <ChevronLeft size={16} />
                                        </button>
                                        <span className="text-[11px] font-bold text-slate-500 px-1.5">
                                            {currentIdx >= 0 ? currentIdx + 1 : 0} / {registrants.length}
                                        </span>
                                        <button
                                            onClick={handleSelectNext}
                                            disabled={currentIdx >= registrants.length - 1}
                                            className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:shadow-sm disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                                            title="Pendaftar Berikutnya"
                                        >
                                            <ChevronRight size={16} />
                                        </button>
                                    </div>

                                    {statusFilter === 'Pending' && (
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => setShowRejectModal(true)}
                                                disabled={isPending}
                                                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-red-50 text-red-600 hover:bg-red-100 border border-red-200/60 transition-all flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50"
                                            >
                                                <XCircle size={15} />
                                                <span>Tolak</span>
                                            </button>
                                            <button
                                                onClick={() => handleApprove(selectedRegistrant)}
                                                disabled={isPending}
                                                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50"
                                            >
                                                <CheckCircle2 size={15} />
                                                <span>✓ Setujui (Valid)</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Side-by-Side Photos: KTP & KK */}
                            <div>
                                <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider mb-3">
                                    Dokumen Kependudukan Pemudik
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* KTP Document Card */}
                                    <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50 flex flex-col group">
                                        <div className="p-3 bg-white border-b border-slate-100 flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <IdCard size={16} className="text-emerald-600" />
                                                <span className="text-xs font-bold text-slate-800">
                                                    Dokumen KTP {isPdfDoc(selectedRegistrant.ktpUrl) ? '(Format PDF)' : ''}
                                                </span>
                                            </div>
                                            {selectedRegistrant.ktpUrl && (
                                                <div className="flex items-center gap-1">
                                                    <a
                                                        href={getDocUrl(selectedRegistrant.ktpUrl)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-emerald-700 transition-colors flex items-center gap-1 text-[11px] font-semibold"
                                                        title="Buka dokumen di tab baru"
                                                    >
                                                        <ArrowUpRight size={14} />
                                                        <span>Buka</span>
                                                    </a>
                                                    {!isPdfDoc(selectedRegistrant.ktpUrl) && (
                                                        <button
                                                            onClick={() => setZoomImage({ url: getDocUrl(selectedRegistrant.ktpUrl), title: `KTP - ${selectedRegistrant.nama}` })}
                                                            className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700"
                                                            title="Perbesar Foto KTP"
                                                        >
                                                            <ZoomIn size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <div className="relative aspect-[16/10] flex items-center justify-center bg-slate-100 p-2 overflow-hidden">
                                            {selectedRegistrant.ktpUrl ? (
                                                isPdfDoc(selectedRegistrant.ktpUrl) ? (
                                                    <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-white rounded-lg border border-slate-200/60 shadow-sm">
                                                        <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mb-1.5">
                                                            <FileText size={22} />
                                                        </div>
                                                        <p className="text-xs font-bold text-slate-800 mb-0.5">Dokumen KTP (PDF)</p>
                                                        <p className="text-[10px] text-slate-400 mb-2 truncate max-w-[200px]">{selectedRegistrant.ktpUrl.split('/').pop()}</p>
                                                        <a
                                                            href={getDocUrl(selectedRegistrant.ktpUrl)}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                                                        >
                                                            <ArrowUpRight size={13} />
                                                            <span>Buka / Unduh Dokumen</span>
                                                        </a>
                                                    </div>
                                                ) : docErrors[selectedRegistrant.ktpUrl] ? (
                                                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                                                        <IdCard size={28} className="text-slate-300 mb-1" />
                                                        <span className="text-xs text-slate-400 font-medium">Dokumen KTP tidak dapat dimuat</span>
                                                        <span className="text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-[200px]">
                                                            {selectedRegistrant.ktpUrl.split('/').pop()}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <img
                                                        key={selectedRegistrant.ktpUrl}
                                                        src={getDocUrl(selectedRegistrant.ktpUrl)}
                                                        alt="Foto KTP"
                                                        className="w-full h-full object-contain rounded-lg cursor-pointer hover:scale-105 transition-transform"
                                                        onClick={() => setZoomImage({ url: getDocUrl(selectedRegistrant.ktpUrl), title: `KTP - ${selectedRegistrant.nama}` })}
                                                        onError={() => handleDocError(selectedRegistrant.ktpUrl)}
                                                    />
                                                )
                                            ) : (
                                                <div className="text-center p-6 text-slate-400">
                                                    <IdCard size={32} className="mx-auto mb-1 opacity-40" />
                                                    <p className="text-xs">Foto KTP tidak dilampirkan</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* KK Document Card */}
                                    <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50 flex flex-col group">
                                        <div className="p-3 bg-white border-b border-slate-100 flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <FileText size={16} className="text-blue-600" />
                                                <span className="text-xs font-bold text-slate-800">
                                                    Dokumen KK {isPdfDoc(selectedRegistrant.kkUrl) ? '(Format PDF)' : ''}
                                                </span>
                                            </div>
                                            {selectedRegistrant.kkUrl && (
                                                <div className="flex items-center gap-1">
                                                    <a
                                                        href={getDocUrl(selectedRegistrant.kkUrl)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-blue-700 transition-colors flex items-center gap-1 text-[11px] font-semibold"
                                                        title="Buka dokumen di tab baru"
                                                    >
                                                        <ArrowUpRight size={14} />
                                                        <span>Buka</span>
                                                    </a>
                                                    {!isPdfDoc(selectedRegistrant.kkUrl) && (
                                                        <button
                                                            onClick={() => setZoomImage({ url: getDocUrl(selectedRegistrant.kkUrl), title: `KK - ${selectedRegistrant.nama}` })}
                                                            className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700"
                                                            title="Perbesar Foto KK"
                                                        >
                                                            <ZoomIn size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <div className="relative aspect-[16/10] flex items-center justify-center bg-slate-100 p-2 overflow-hidden">
                                            {selectedRegistrant.kkUrl ? (
                                                isPdfDoc(selectedRegistrant.kkUrl) ? (
                                                    <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-white rounded-lg border border-slate-200/60 shadow-sm">
                                                        <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mb-1.5">
                                                            <FileText size={22} />
                                                        </div>
                                                        <p className="text-xs font-bold text-slate-800 mb-0.5">Dokumen Kartu Keluarga (PDF)</p>
                                                        <p className="text-[10px] text-slate-400 mb-2 truncate max-w-[200px]">{selectedRegistrant.kkUrl.split('/').pop()}</p>
                                                        <a
                                                            href={getDocUrl(selectedRegistrant.kkUrl)}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                                                        >
                                                            <ArrowUpRight size={13} />
                                                            <span>Buka / Unduh Dokumen</span>
                                                        </a>
                                                    </div>
                                                ) : docErrors[selectedRegistrant.kkUrl] ? (
                                                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                                                        <FileText size={28} className="text-slate-300 mb-1" />
                                                        <span className="text-xs text-slate-400 font-medium">Dokumen KK tidak dapat dimuat</span>
                                                        <span className="text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-[200px]">
                                                            {selectedRegistrant.kkUrl.split('/').pop()}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <img
                                                        key={selectedRegistrant.kkUrl}
                                                        src={getDocUrl(selectedRegistrant.kkUrl)}
                                                        alt="Foto KK"
                                                        className="w-full h-full object-contain rounded-lg cursor-pointer hover:scale-105 transition-transform"
                                                        onClick={() => setZoomImage({ url: getDocUrl(selectedRegistrant.kkUrl), title: `KK - ${selectedRegistrant.nama}` })}
                                                        onError={() => handleDocError(selectedRegistrant.kkUrl)}
                                                    />
                                                )
                                            ) : (
                                                <div className="text-center p-6 text-slate-400">
                                                    <FileText size={32} className="mx-auto mb-1 opacity-40" />
                                                    <p className="text-xs">Foto Kartu Keluarga tidak dilampirkan</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Data Comparison Checklist */}
                            <div>
                                <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider mb-3">
                                    Data Pemudik Utama (Pemohon)
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">NIK KTP</span>
                                        <p className="text-sm font-mono font-black text-slate-800 mt-0.5">{selectedRegistrant.nik}</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Nama Lengkap</span>
                                        <p className="text-sm font-black text-slate-800 mt-0.5">{selectedRegistrant.nama}</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">No. WhatsApp / HP</span>
                                        <p className="text-sm font-semibold text-slate-800 mt-0.5">{selectedRegistrant.phone}</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Kota Asal</span>
                                        <p className="text-sm font-semibold text-slate-800 mt-0.5">{selectedRegistrant.asal || 'Kota Palu'}</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Kota Tujuan</span>
                                        <p className="text-sm font-bold text-blue-700 mt-0.5">{selectedRegistrant.tujuan}</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Jenis Kelamin</span>
                                        <p className="text-sm font-semibold text-slate-800 mt-0.5">{selectedRegistrant.jenisKelamin || '-'}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Group Members (if any) */}
                            {selectedRegistrant.groupMembers && selectedRegistrant.groupMembers.length > 0 && (
                                <div>
                                    <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                        <Users size={14} />
                                        <span>Anggota Keluarga yang Didaftarkan ({selectedRegistrant.groupMembers.length} Orang)</span>
                                    </h3>
                                    <div className="border border-slate-100 rounded-2xl overflow-hidden">
                                        <table className="w-full text-left text-xs">
                                            <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                                                <tr>
                                                    <th className="px-4 py-2.5">No</th>
                                                    <th className="px-4 py-2.5">NIK Anggota</th>
                                                    <th className="px-4 py-2.5">Nama Anggota</th>
                                                    <th className="px-4 py-2.5">Hubungan</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                                                {selectedRegistrant.groupMembers.map((m: any, idx: number) => (
                                                    <tr key={m.id} className="hover:bg-slate-50">
                                                        <td className="px-4 py-2 font-bold text-slate-400">{idx + 1}</td>
                                                        <td className="px-4 py-2 font-mono font-semibold">{m.nik}</td>
                                                        <td className="px-4 py-2 font-bold text-slate-800">{m.nama}</td>
                                                        <td className="px-4 py-2 text-slate-500">{m.hubungan || 'Anggota Keluarga'}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* Rejection Reason (if rejected) */}
                            {selectedRegistrant.status === 'Rejected' && selectedRegistrant.rejectionReason && (
                                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs">
                                    <span className="font-bold">Alasan Penolakan: </span>
                                    <span>{selectedRegistrant.rejectionReason}</span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center p-12 text-slate-400">
                            <ShieldCheck size={48} className="opacity-30 mb-2" />
                            <p className="text-sm font-semibold">Pilih salah satu pendaftar dari antrean sebelah kiri</p>
                        </div>
                    )}
                </div>
            </div>

            {/* MODAL: IMAGE ZOOM / PREVIEW */}
            <AnimatePresence>
                {zoomImage && (
                    <div 
                        onClick={() => setZoomImage(null)}
                        className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md cursor-pointer"
                    >
                        <motion.div
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            className="bg-white rounded-3xl p-4 max-w-4xl w-full shadow-2xl overflow-hidden relative max-h-[90vh] flex flex-col cursor-default"
                        >
                            <div className="flex items-center justify-between pb-3 px-2 border-b border-slate-100">
                                <h3 className="font-extrabold text-sm text-slate-800">{zoomImage.title}</h3>
                                <button
                                    onClick={() => setZoomImage(null)}
                                    className="p-1.5 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-700"
                                    title="Tutup (Esc)"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-50 rounded-2xl mt-3 min-h-[400px]">
                                {isPdfDoc(zoomImage.url) ? (
                                    <iframe
                                        src={zoomImage.url}
                                        title={zoomImage.title}
                                        className="w-full h-[70vh] rounded-xl border-0 shadow-sm"
                                    />
                                ) : (
                                    <img
                                        src={zoomImage.url}
                                        alt={zoomImage.title}
                                        className="max-h-[70vh] object-contain rounded-xl shadow-sm"
                                    />
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* MODAL: REJECTION REASON PICKER */}
            <AnimatePresence>
                {showRejectModal && selectedRegistrant && (
                    <div 
                        onClick={() => setShowRejectModal(false)}
                        className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm cursor-pointer"
                    >
                        <motion.div
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 cursor-default"
                        >
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
                                    <XCircle size={20} />
                                </div>
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">Tolak Pendaftaran</h3>
                                    <p className="text-xs text-slate-400">Pendaftar: {selectedRegistrant.nama}</p>
                                </div>
                            </div>

                            <div className="space-y-3 mb-4">
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                                    Pilih Alasan Penolakan Dukcapil:
                                </label>
                                <select
                                    value={rejectionReason}
                                    onChange={(e) => setRejectionReason(e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-red-500 bg-slate-50"
                                >
                                    {DUKCAPIL_REJECTION_REASONS.map((reason, idx) => (
                                        <option key={idx} value={reason}>
                                            {reason}
                                        </option>
                                    ))}
                                </select>

                                {rejectionReason === 'Lainnya (Data Tidak Sesuai Persyaratan)' && (
                                    <textarea
                                        rows={3}
                                        placeholder="Tuliskan catatan detail alasan penolakan..."
                                        value={customReason}
                                        onChange={(e) => setCustomReason(e.target.value)}
                                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-red-500"
                                        required
                                    />
                                )}
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    onClick={() => setShowRejectModal(false)}
                                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all"
                                >
                                    Batal (Esc)
                                </button>
                                <button
                                    onClick={handleReject}
                                    disabled={isPending}
                                    className="px-5 py-2.5 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 shadow-md shadow-red-500/20 transition-all disabled:opacity-50"
                                >
                                    {isPending ? 'Menolak...' : 'Konfirmasi Tolak'}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
