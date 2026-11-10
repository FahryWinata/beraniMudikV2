'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
    X, Users, Loader2, AlertCircle, Phone,
    ArrowRight, MapPin, Tag, ExternalLink,
    Shuffle, ChevronDown, ChevronUp, User, Filter
} from 'lucide-react';
import { getRouteRegistrants } from '@/actions/route';
import { useToast } from './ToastProvider';
import ChangeArmadaModal from './ChangeArmadaModal';

type RoutePassengersModalProps = {
    route: any;
    onClose: () => void;
    onSuccess?: () => void;
};

export default function RoutePassengersModal({ route, onClose, onSuccess }: RoutePassengersModalProps) {
    const toast = useToast();
    const [registrants, setRegistrants] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedRegistrant, setSelectedRegistrant] = useState<any | null>(null);
    const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
    const [statusTab, setStatusTab] = useState<'ALL' | 'APPROVED' | 'PENDING'>('ALL');

    // Close on Escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const counts = React.useMemo(() => {
        let approved = 0;
        let pending = 0;
        registrants.forEach(r => {
            const st = (r.status || '').toLowerCase();
            if (['approved', 'disetujui - menunggu armada', 'terverifikasi', 'verified'].includes(st)) {
                approved++;
            } else if (st === 'pending') {
                pending++;
            }
        });
        return { all: registrants.length, approved, pending };
    }, [registrants]);

    const filteredRegistrants = React.useMemo(() => {
        if (statusTab === 'APPROVED') {
            return registrants.filter(r => ['approved', 'disetujui - menunggu armada', 'terverifikasi', 'verified'].includes((r.status || '').toLowerCase()));
        }
        if (statusTab === 'PENDING') {
            return registrants.filter(r => (r.status || '').toLowerCase() === 'pending');
        }
        return registrants;
    }, [registrants, statusTab]);

    const groupedRegistrants = React.useMemo(() => {
        const groups: { [key: string]: { main: any; members: any[] } } = {};

        filteredRegistrants.forEach(reg => {
            const code = reg.bookingCode || 'NO-CODE';
            if (!groups[code]) {
                groups[code] = { main: null, members: [] };
            }

            // A main registrant is one with NO parentId, OR if none found, the first one encountered
            if (!reg.parentId || reg.hubungan === 'Kepala Keluarga') {
                groups[code].main = reg;
            } else {
                groups[code].members.push(reg);
            }
        });

        // Ensure every group has a 'main' (fallback if data is messy)
        return Object.values(groups).map(group => {
            if (!group.main && group.members.length > 0) {
                group.main = group.members[0];
                group.members = group.members.slice(1);
            }
            return group;
        }).sort((a, b) => (a.main?.nama || '').localeCompare(b.main?.nama || ''));
    }, [filteredRegistrants]);

    const toggleGroup = (code: string) => {
        setExpandedGroups(prev =>
            prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
        );
    };

    const fetchRegistrants = async () => {
        setLoading(true);
        try {
            const data = await getRouteRegistrants(route.id, 'all', route.bus?.id);
            setRegistrants(data);
        } catch (error) {
            console.error('Failed to fetch registrants:', error);
            toast.error('Kesalahan', 'Gagal memuat daftar pemudik.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRegistrants();
    }, [route.id, route.bus?.id]);

    const handleWhatsApp = (phone: string) => {
        if (!phone) {
            toast.error('Info', 'Nomor telepon tidak tersedia.');
            return;
        }
        const cleanPhone = phone.replace(/[^0-9]/g, '');
        const finalPhone = cleanPhone.startsWith('0') ? '62' + cleanPhone.substring(1) : cleanPhone;
        window.open(`https://wa.me/${finalPhone}`, '_blank');
    };

    const getBadgeStyle = (status: string) => {
        const s = (status || '').toLowerCase();
        if (['approved', 'terverifikasi', 'verified'].includes(s)) {
            return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
        }
        if (s.includes('menunggu') || s === 'pending') {
            return 'bg-amber-50 text-amber-700 border border-amber-200';
        }
        return 'bg-slate-100 text-slate-600 border border-slate-200';
    };

    const totalSeats = route.bus?.seats || route.capacityTotal || 0;
    const remainingSeats = Math.max(0, totalSeats - registrants.length);

    return (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-4">
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm cursor-pointer"
                onClick={onClose}
            />
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="relative bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] z-10"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-200 shrink-0">
                            <Users size={20} />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">Daftar Penumpang</h3>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                <span className="text-[11px] text-slate-600 font-bold uppercase tracking-wider">
                                    {route.origin?.name} <ArrowRight size={10} className="inline mx-1 text-slate-400" /> {route.destination?.name}
                                </span>
                                {route.bus && (
                                    <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-black uppercase tracking-wide">
                                        {route.bus.nopol} {route.bus.name ? `• ${route.bus.name}` : ''}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="p-2 text-slate-400 hover:bg-white hover:text-red-500 rounded-xl transition-all border border-transparent hover:border-slate-200"
                        title="Tutup (Esc)"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Filter Tabs if there are passengers */}
                {!loading && registrants.length > 0 && (
                    <div className="px-6 py-2.5 bg-white border-b border-slate-100 flex items-center gap-2">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider mr-1">Status:</span>
                        <button
                            onClick={() => setStatusTab('ALL')}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                statusTab === 'ALL'
                                    ? 'bg-slate-900 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Semua ({counts.all})
                        </button>
                        <button
                            onClick={() => setStatusTab('APPROVED')}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                statusTab === 'APPROVED'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                        >
                            Disetujui ({counts.approved})
                        </button>
                        <button
                            onClick={() => setStatusTab('PENDING')}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                statusTab === 'PENDING'
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                            }`}
                        >
                            Pending ({counts.pending})
                        </button>
                    </div>
                )}

                {/* Main Content */}
                <div className="flex-1 overflow-y-auto">
                    {loading ? (
                        <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
                            <Loader2 className="animate-spin text-blue-600" size={32} />
                            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Memuat Pemudik...</p>
                        </div>
                    ) : registrants.length === 0 ? (
                        <div className="py-20 text-center px-4">
                            <AlertCircle className="mx-auto text-slate-300 mb-3" size={48} />
                            <p className="text-sm font-black text-slate-600 uppercase tracking-wider">Belum Ada Pemudik</p>
                            <p className="text-xs text-slate-400 mt-1">Bus ini masih kosong atau rute belum dipilih oleh pemudik.</p>
                        </div>
                    ) : filteredRegistrants.length === 0 ? (
                        <div className="py-16 text-center px-4">
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                Tidak ada pemudik dengan status {statusTab === 'APPROVED' ? 'Disetujui' : 'Pending'}.
                            </p>
                        </div>
                    ) : (
                        <div className="p-4 sm:p-6 space-y-3">
                            {groupedRegistrants.map((group, idx) => {
                                const reg = group.main;
                                const isExpanded = expandedGroups.includes(reg.bookingCode || 'NO-CODE');
                                const hasFamily = group.members.length > 0;

                                return (
                                    <div key={reg.id} className="space-y-1">
                                        {/* Main Registrant Card */}
                                        <div
                                            className={`group relative bg-white border rounded-2xl p-4 transition-all ${
                                                isExpanded 
                                                    ? 'border-blue-400 shadow-md ring-1 ring-blue-100' 
                                                    : 'border-slate-100 hover:border-blue-200 hover:shadow-xs'
                                            }`}
                                        >
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-500 flex items-center justify-center font-black group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors shrink-0 text-sm">
                                                        {idx + 1}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <h4 className="font-black text-slate-900 leading-none">{reg.nama}</h4>
                                                            <span className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase ${getBadgeStyle(reg.status)}`}>
                                                                {reg.status}
                                                            </span>
                                                            {hasFamily && (
                                                                <button
                                                                    onClick={() => toggleGroup(reg.bookingCode || 'NO-CODE')}
                                                                    className="flex items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-full text-[9px] font-black uppercase hover:bg-indigo-100 transition-colors"
                                                                >
                                                                    +{group.members.length} Keluarga
                                                                    {isExpanded ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
                                                                </button>
                                                            )}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                                            <span className="flex items-center gap-1 text-[11px] font-mono text-slate-600 font-bold bg-slate-50 px-1.5 py-0.5 rounded">
                                                                {reg.bookingCode}
                                                            </span>
                                                            <span className="text-slate-300">•</span>
                                                            <span className="text-[11px] font-bold text-slate-500">
                                                                Kursi: <strong className="text-slate-800">{reg.seatNumber || 'Belum diatur'}</strong>
                                                            </span>
                                                            {reg.phone && (
                                                                <>
                                                                    <span className="text-slate-300">•</span>
                                                                    <span className="text-[11px] text-slate-400 font-mono">
                                                                        {reg.phone}
                                                                    </span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                                    {reg.phone && (
                                                        <button
                                                            onClick={() => handleWhatsApp(reg.phone)}
                                                            className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-green-600 hover:bg-green-50 rounded-xl transition-all border border-slate-200 shrink-0"
                                                            title="Hubungi via WhatsApp"
                                                        >
                                                            <Phone size={15} />
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => setSelectedRegistrant(reg)}
                                                        className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-900 text-white hover:bg-blue-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-sm shrink-0"
                                                    >
                                                        <Shuffle size={13} /> {hasFamily ? 'Pindah Grup' : 'Pindah Bus'}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Family Members Breakdown */}
                                        {isExpanded && hasFamily && (
                                            <div className="ml-8 sm:ml-12 space-y-2 py-2 animate-in slide-in-from-top-2 duration-200">
                                                {group.members.map((member) => (
                                                    <div key={member.id} className="flex items-center justify-between p-3 bg-slate-50/70 rounded-xl border border-slate-100">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                                                                <User size={14} />
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-black text-slate-800">{member.nama}</p>
                                                                <p className="text-[10px] text-slate-500 font-bold uppercase">{member.hubungan || 'Anggota'}</p>
                                                            </div>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="text-[11px] font-mono text-slate-600">
                                                                {member.seatNumber ? `Kursi: ${member.seatNumber}` : 'Kursi: Belum diatur'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-slate-500">
                    <div className="flex items-center gap-2">
                        <span>Total Terdaftar: <strong className="text-slate-900">{registrants.length} Orang</strong></span>
                        {counts.pending > 0 && (
                            <span className="text-amber-600 font-medium text-[11px]">({counts.pending} pending)</span>
                        )}
                    </div>
                    <span>
                        Sisa Kursi: <strong className="text-blue-600">{remainingSeats}</strong>
                    </span>
                </div>
            </motion.div>

            {/* Nested Modal for Changing Armada */}
            {selectedRegistrant && (
                <ChangeArmadaModal
                    registrant={selectedRegistrant}
                    onClose={() => setSelectedRegistrant(null)}
                    onSuccess={() => {
                        setSelectedRegistrant(null);
                        fetchRegistrants();
                        if (onSuccess) onSuccess();
                    }}
                />
            )}
        </div>
    );
}
