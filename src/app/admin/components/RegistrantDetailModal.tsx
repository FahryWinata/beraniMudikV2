'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, User, MapPin, Calendar, Users, Loader2, Phone, CreditCard, Home, Bus, Ticket, Activity } from 'lucide-react';
import { getRegistrantDetail } from '@/actions/dashboard';

type RegistrantDetailModalProps = {
    registrantId: string;
    onClose: () => void;
};

export default function RegistrantDetailModal({ registrantId, onClose }: RegistrantDetailModalProps) {
    const [data, setData] = useState<{ main: any, family: any[] } | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            if (!registrantId) return;
            const res = await getRegistrantDetail(registrantId);
            setData(res);
            setLoading(false);
        };
        fetchData();
    }, [registrantId]);

    const getStatusBadge = (status: string) => {
        const styles = status === 'Approved' ? 'bg-green-100 text-green-700 border-green-200' :
            status === 'Pending' ? 'bg-amber-100 text-amber-700 border-amber-200' :
                status === 'Rejected' ? 'bg-red-100 text-red-700 border-red-200' :
                    status === 'Disetujui - Menunggu Armada' ? 'bg-indigo-100 text-indigo-700 border-indigo-200' :
                        'bg-slate-100 text-slate-700 border-slate-200';

        const label = status === 'Approved' ? 'Disetujui' :
            status === 'Pending' ? 'Tertunda' :
                status === 'Rejected' ? 'Ditolak' :
                    status === 'Disetujui - Menunggu Armada' ? 'Menunggu Bus' : status;

        return (
            <span className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border shadow-sm ${styles}`}>
                {label}
            </span>
        );
    };

    const formatDate = (dateString: string | null) => {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto" onClick={onClose}>
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-[32px] w-full max-w-4xl shadow-2xl overflow-hidden my-auto"
            >
                {/* Header */}
                <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-gradient-to-r from-slate-50 to-blue-50/30">
                    <div>
                        <h3 className="font-black text-xl text-slate-900 tracking-tight">Detail Pendaftaran Pemudik</h3>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Berani Mudik SULTENG 2026</p>
                    </div>
                    <button onClick={onClose} className="p-2.5 hover:bg-white rounded-2xl transition-all text-slate-400 hover:text-slate-600">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-8 max-h-[80vh] overflow-y-auto">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-16 space-y-4">
                            <Loader2 className="animate-spin text-blue-600" size={36} strokeWidth={2.5} />
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Memuat Data Pemudik...</p>
                        </div>
                    ) : !data ? (
                        <div className="text-center py-16">
                            <p className="text-red-500 font-bold text-sm">Data tidak ditemukan.</p>
                            <p className="text-slate-400 text-xs mt-2">Silakan coba lagi atau hubungi administrator.</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* Header Info Card */}
                            <div className="bg-gradient-to-br from-blue-50 to-indigo-50/50 p-6 rounded-3xl border border-blue-100 shadow-sm">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div>
                                        <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                            <Ticket size={12} />
                                            Kode Booking
                                        </p>
                                        <p className="text-2xl font-black text-blue-900 tracking-tight font-mono">{data.main.bookingCode || '-'}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2">Status Pendaftaran</p>
                                        {getStatusBadge(data.main.status)}
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2">Total Orang Berangkat</p>
                                        <p className="text-2xl font-black text-slate-800 flex items-center gap-2">
                                            <Users size={20} className="text-blue-600" />
                                            {1 + data.family.length} Orang
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Main Registrant - Data Pemudik Utama */}
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 pb-3 border-b-2 border-slate-100">
                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-sm">
                                        <User size={18} strokeWidth={2.5} />
                                    </div>
                                    <h4 className="text-base font-black text-slate-900 uppercase tracking-wide">Data Pemudik Utama</h4>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 bg-slate-50 p-6 rounded-2xl border border-slate-200">
                                    {/* Nama Lengkap */}
                                    <div className="space-y-1.5">
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                            <User size={10} />
                                            Nama Lengkap
                                        </p>
                                        <p className="font-bold text-slate-900 text-base">{data.main.nama}</p>
                                    </div>

                                    {/* NIK */}
                                    <div className="space-y-1.5">
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                            <CreditCard size={10} />
                                            NIK
                                        </p>
                                        <p className="font-mono font-bold text-slate-700 text-sm">{data.main.nik}</p>
                                    </div>

                                    {/* Jenis Kelamin */}
                                    <div className="space-y-1.5">
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                            <Activity size={10} />
                                            Jenis Kelamin
                                        </p>
                                        <p className="font-bold text-slate-900">{data.main.jenisKelamin || '-'}</p>
                                    </div>

                                    {/* Tempat Lahir */}
                                    <div className="space-y-1.5">
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                            <Home size={10} />
                                            Tempat Lahir
                                        </p>
                                        <p className="font-bold text-slate-900">{data.main.tempat_lahir || '-'}</p>
                                    </div>

                                    {/* Tanggal Lahir */}
                                    <div className="space-y-1.5">
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                            <Calendar size={10} />
                                            Tanggal Lahir
                                        </p>
                                        <p className="font-bold text-slate-900">{formatDate(data.main.tanggal_lahir)}</p>
                                    </div>

                                    {/* Nomor WhatsApp */}
                                    <div className="space-y-1.5">
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                            <Phone size={10} />
                                            Nomor WhatsApp Aktif
                                        </p>
                                        <p className="font-bold text-slate-900 flex items-center gap-2">
                                            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                                            {data.main.phone}
                                        </p>
                                    </div>

                                    {/* Tujuan Mudik */}
                                    <div className="space-y-1.5">
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                            <MapPin size={10} />
                                            Tujuan Mudik
                                        </p>
                                        <p className="font-bold text-blue-700 flex items-center gap-2">
                                            <MapPin size={14} className="text-red-500" />
                                            {data.main.tujuan}
                                        </p>
                                    </div>

                                    {/* Alamat Domisili */}
                                    <div className="md:col-span-2 space-y-1.5">
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Alamat Domisili Saat Ini</p>
                                        <p className="font-medium text-slate-700 text-sm leading-relaxed bg-white p-3 rounded-lg border border-slate-200">{data.main.alamat_saat_ini || '-'}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Family Members - Data Anggota Keluarga */}
                            {data.family.length > 0 && (
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 pb-3 border-b-2 border-slate-100">
                                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                                            <Users size={18} strokeWidth={2.5} />
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="text-base font-black text-slate-900 uppercase tracking-wide">Data Anggota Keluarga</h4>
                                            <p className="text-[10px] text-slate-500 font-medium mt-0.5">{data.family.length} orang terdaftar</p>
                                        </div>
                                    </div>

                                    <div className="space-y-3">
                                        {data.family.map((member: any, index: number) => (
                                            <div key={member.id} className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-indigo-300 transition-all">
                                                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                                                    <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-xs">
                                                        {index + 1}
                                                    </div>
                                                    <h5 className="font-bold text-slate-800">Anggota Keluarga #{index + 1}</h5>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                                    <div className="space-y-1">
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Nama Lengkap</p>
                                                        <p className="font-bold text-slate-900 text-sm">{member.nama}</p>
                                                    </div>
                                                    <div className="space-y-1">
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">NIK</p>
                                                        <p className="font-mono text-slate-700 text-xs">{member.nik}</p>
                                                    </div>
                                                    <div className="space-y-1">
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Jenis Kelamin</p>
                                                        <p className="font-bold text-slate-900 text-sm">{member.jenisKelamin || '-'}</p>
                                                    </div>
                                                    <div className="space-y-1">
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Hubungan Keluarga</p>
                                                        <span className="inline-block bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide">
                                                            {member.hubungan}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Travel Details - Only for Approved */}
                            {data.main.status === 'Approved' && (
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 pb-3 border-b-2 border-slate-100">
                                        <div className="w-9 h-9 flex items-center justify-center bg-[#05c46b] text-white rounded-[14px]">
                                            <Bus size={18} strokeWidth={2.5} />
                                        </div>
                                        <h4 className="text-xl font-black text-[#1e272e] uppercase tracking-wide">Data Perjalanan</h4>
                                    </div>

                                    {(() => {
                                        const segment = data.main.segments?.[0]?.route;
                                        const actualDepartureDate = segment?.departureDate || data.main.event?.departureDate;
                                        const departurePoint = segment?.departurePoint || '-';

                                        return (
                                            <div className="bg-[#f4fcf6] border border-[#d1f2dd] px-8 py-6 rounded-3xl mt-4">
                                                <div className="flex flex-col md:flex-row gap-6 md:gap-8 justify-between">
                                                    {/* Armada / Bus */}
                                                    <div className="space-y-2 flex-1 group">
                                                        <p className="text-[10px] font-black text-[#05c46b] uppercase tracking-widest flex items-center gap-1.5">
                                                            <Bus size={12} className="opacity-70 group-hover:opacity-100 transition-opacity" />
                                                            ARMADA / PO
                                                        </p>
                                                        <p className="text-xl font-black text-slate-900 tracking-tight">
                                                            {data.main.armada?.name || data.main.bus?.Armada?.name || data.main.bus?.name || '-'}
                                                        </p>
                                                    </div>

                                                    {/* Plat Nomor */}
                                                    <div className="space-y-2 flex-1 group">
                                                        <p className="text-[10px] font-black text-[#05c46b] uppercase tracking-widest">
                                                            PLAT NOMOR
                                                        </p>
                                                        <p className="text-lg font-black font-mono tracking-widest text-[#2f3542]">
                                                            {data.main.bus?.nopol || '-'}
                                                        </p>
                                                    </div>

                                                    {/* Titik Kumpul */}
                                                    <div className="space-y-2 flex-1 group border-l-0 md:border-l border-[#d1f2dd] md:pl-6">
                                                        <p className="text-[10px] font-black text-[#05c46b] uppercase tracking-widest flex items-center gap-1.5">
                                                            <MapPin size={12} className="opacity-70 group-hover:opacity-100 transition-opacity" />
                                                            TITIK KUMPUL
                                                        </p>
                                                        <p className="font-bold text-slate-800 text-sm">
                                                            {departurePoint}
                                                        </p>
                                                    </div>

                                                    {/* Nomor Kursi */}
                                                    {(data.main.seatNumber) && (
                                                        <div className="space-y-2 flex-1 group border-l-0 md:border-l border-[#d1f2dd] md:pl-6">
                                                            <p className="text-[10px] font-black text-[#05c46b] uppercase tracking-widest flex items-center gap-1.5">
                                                                <Ticket size={12} className="opacity-70 group-hover:opacity-100 transition-opacity" />
                                                                NOMOR KURSI
                                                            </p>
                                                            <p className="font-black text-blue-700 text-lg">
                                                                {(() => {
                                                                    const seats = [
                                                                        data.main.seatNumber,
                                                                        ...(data.family || []).map((m: any) => m.seatNumber)
                                                                    ].filter(Boolean).map(s => {
                                                                        const n = parseInt(s);
                                                                        return isNaN(n) ? s : n;
                                                                    });

                                                                    if (seats.length <= 1) return data.main.seatNumber;
                                                                    const numericSeats = seats.filter(s => typeof s === 'number') as number[];
                                                                    if (numericSeats.length === seats.length) {
                                                                        numericSeats.sort((a, b) => a - b);
                                                                        const isConsecutive = numericSeats.every((s, i) => i === 0 || s === numericSeats[i - 1] + 1);
                                                                        if (isConsecutive) return `${numericSeats[0]} - ${numericSeats[numericSeats.length - 1]}`;
                                                                        return numericSeats.join(', ');
                                                                    }
                                                                    return seats.join(', ');
                                                                })()}
                                                            </p>
                                                        </div>
                                                    )}

                                                    {/* Tanggal Keberangkatan */}
                                                    <div className="space-y-2 flex-sub group border-l-0 md:border-l border-[#d1f2dd] md:pl-6">
                                                        <p className="text-[10px] font-black text-[#05c46b] uppercase tracking-widest flex items-center gap-1.5">
                                                            <Calendar size={12} className="opacity-70 group-hover:opacity-100 transition-opacity" />
                                                            TANGGAL KEBERANGKATAN
                                                        </p>
                                                        <p className="font-bold text-slate-800 text-sm">
                                                            {actualDepartureDate ? formatDate(actualDepartureDate) : '-'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </motion.div>
        </div>
    );
}
