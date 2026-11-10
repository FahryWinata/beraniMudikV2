'use client';

import React, { useRef } from 'react';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { checkStatus } from '@/actions/check-status';
import Link from 'next/link';
import { ArrowLeft, Search, Users, MapPin, Calendar, Clock, XCircle, AlertCircle, Info, Download, Bus, QrCode } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
// Removed manual jspdf and html2canvas imports, using dynamic html2pdf.js

function SubmitButton() {
    const { pending } = useFormStatus();
    return (
        <button
            type="submit"
            disabled={pending}
            className="w-full bg-blue-600 text-white font-bold py-4 rounded-xl hover:bg-blue-700 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-blue-200"
        >
            {pending ? (
                <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Memeriksa...
                </>
            ) : (
                <>
                    <Search size={20} />
                    Cek Status Pendaftaran
                </>
            )}
        </button>
    );
}

const initialState = {
    success: false,
    message: '',
    data: null as any
};

export default function CheckStatusPage() {
    const [state, formAction] = useActionState(checkStatus, initialState);
    const ticketRef = useRef<HTMLDivElement>(null);

    const handlePrint = async () => {
        if (!ticketRef.current) return;

        try {
            const html2pdf = (await import('html2pdf.js')).default;
            const element = ticketRef.current;
            const bookingCode = (state.data as any)?.bookingCode || 'tiket';

            const opt: any = {
                margin: 0,
                filename: `Tiket-Mudik-${bookingCode}.pdf`,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: {
                    scale: 3,
                    useCORS: true,
                    logging: false,
                    backgroundColor: '#ffffff',
                    scrollY: 0,
                    scrollX: 0
                },
                jsPDF: {
                    unit: 'px',
                    format: [element.scrollWidth, element.scrollHeight + 5],
                    orientation: 'landscape'
                }
            };

            await html2pdf().set(opt).from(element).save();
        } catch (error) {
            console.error('PDF Generation error:', error);
            window.print(); // Fallback to browser print
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 font-sans py-12 px-4 print:p-0 print:bg-white">
            {/* Navigation - Hidden on Print */}
            <div className="max-w-xl mx-auto print:hidden">
                <Link href="/" className="inline-flex items-center text-slate-500 hover:text-blue-600 mb-8 transition-colors font-medium">
                    <ArrowLeft size={20} className="mr-2" />
                    Kembali ke Beranda
                </Link>
            </div>

            <div className="max-w-xl mx-auto print:max-w-none print:w-full">
                {/* Search Form - Hidden on Print */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100 print:hidden mb-10"
                >
                    <div className="bg-slate-900 px-8 py-8 text-white text-center relative overflow-hidden">
                        <div className="relative z-10">
                            <h1 className="text-2xl font-bold mb-2">Cek Status Pendaftaran</h1>
                            <p className="text-slate-300 text-sm">Masukan Kode Booking untuk melihat e-Tiket Mudik.</p>
                        </div>
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                        <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />
                    </div>

                    <div className="p-8">
                        <form action={formAction} className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-slate-700 uppercase tracking-wider block">Kode Booking</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        name="kode_booking"
                                        placeholder="Contoh: BM26-1234"
                                        required
                                        className="w-full px-5 py-4 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-slate-900 placeholder-slate-400 bg-slate-50 font-mono text-lg tracking-wider text-center"
                                    />
                                    <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                                        <Search size={20} />
                                    </div>
                                </div>
                            </div>
                            <SubmitButton />
                        </form>
                    </div>
                </motion.div>

                {/* Status Messages */}
                <div className="print:hidden">
                    <AnimatePresence mode="wait">
                        {state.message && !state.success && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                className="mb-6 bg-red-50 text-red-600 p-4 rounded-xl flex items-start gap-3 border border-red-100"
                            >
                                <AlertCircle size={20} className="shrink-0 mt-0.5" />
                                <p className="text-sm font-medium">{state.message}</p>
                            </motion.div>
                        )}

                        {state.success && state.data && state.data.status !== 'Approved' && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100 p-8 text-center"
                            >
                                <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${state.data.status === 'Rejected' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
                                    {state.data.status === 'Rejected' ? <XCircle size={40} /> : <Clock size={40} />}
                                </div>
                                <h2 className={`text-2xl font-bold mb-2 ${state.data.status === 'Rejected' ? 'text-red-600' : 'text-amber-600'}`}>
                                    {state.data.status === 'Rejected' ? 'Pendaftaran Ditolak' : 'Menunggu Verifikasi'}
                                </h2>
                                <div className="text-slate-500 text-sm leading-relaxed max-w-sm mx-auto">
                                    {state.data.status === 'Rejected' ? (
                                        <div className="space-y-4">
                                            <p>Mohon maaf, pendaftaran Anda tidak dapat kami proses saat ini.</p>

                                            {state.data.rejectionReason && (
                                                <div className="p-4 bg-red-50 text-red-700 border border-red-100 rounded-2xl font-bold italic flex flex-col items-center gap-2">
                                                    <span className="flex items-center gap-2 text-xs uppercase tracking-widest text-red-400">Alasan Penolakan</span>
                                                    <span>"{state.data.rejectionReason}"</span>
                                                </div>
                                            )}

                                            <div className="pt-2 border-t border-slate-100">
                                                <p className="text-xs text-slate-400 mb-2">Jika Anda merasa ini adalah kesalahan, silakan hubungi:</p>
                                                <a href="https://wa.me/6281234567890" target="_blank" className="inline-flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg font-bold text-sm hover:bg-green-600 transition-colors">
                                                    Chat Admin Dishub (WhatsApp)
                                                </a>
                                            </div>
                                        </div>
                                    ) : (
                                        "Data pendaftaran Anda sedang dalam proses verifikasi oleh tim Dinas Perhubungan. Mohon cek kembali secara berkala dalam 1x24 jam."
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* TICKET - Approved status only */}
                {state.success && state.data && state.data.status === 'Approved' && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <div className="flex justify-end mb-4 print:hidden">
                            <button onClick={handlePrint} className="bg-slate-900 text-white px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-slate-800 transition-colors">
                                <Download size={16} /> Unduh Tiket (PDF)
                            </button>
                        </div>

                        <div className="w-full overflow-x-auto pb-8 print:overflow-visible">
                            {(() => {
                                const data = state.data as any;
                                return (
                                    <div ref={ticketRef} className="bg-white text-slate-900 rounded-xl overflow-hidden shadow-2xl print:shadow-none border border-slate-200 min-w-[800px] max-w-4xl mx-auto flex flex-row font-sans min-h-[250px] transform origin-top-left">
                                        {/* MAIN SECTION */}
                                        <div className="flex-[3] relative bg-white border-r-2 border-dashed border-slate-200">
                                            {/* Colored Header Strip */}
                                            <div className="h-16 bg-blue-900 w-full flex items-center px-6 justify-between">
                                                <div className="flex gap-4 items-center">
                                                    <div className="flex items-center gap-3">
                                                        <img src="/logo-sulteng.png" alt="Logo Sulteng" className="h-10 w-auto" />
                                                        <div className="w-px h-6 bg-white opacity-20" />
                                                        <img src="/logo-dishub.png" alt="Logo Dishub" className="h-10 w-auto" />
                                                    </div>
                                                    <div className="flex flex-col ml-1">
                                                        <div className="flex gap-0.5">
                                                            {['B', 'E', 'R', 'A', 'N', 'I'].map((l, i) => (
                                                                <span key={i} className="text-[10px] font-black text-white leading-none tracking-tighter">{l}</span>
                                                            ))}
                                                            <span className="w-1" />
                                                            {['M', 'U', 'D', 'I', 'K'].map((l, i) => (
                                                                <span key={i} className="text-[10px] font-black text-amber-500 leading-none tracking-tighter">{l}</span>
                                                            ))}
                                                        </div>
                                                        <p className="text-[6px] font-black text-white opacity-60 uppercase tracking-[0.2em] leading-none mt-1 text-left">Dishub Prov. Sulteng</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <span className="text-[8px] font-black text-white opacity-30 uppercase tracking-[0.2em] block leading-none">Official</span>
                                                    <span className="text-[10px] font-black text-white italic uppercase tracking-tighter">Boarding Pass</span>
                                                </div>
                                            </div>

                                            <div className="p-6 grid grid-cols-12 gap-y-4">
                                                {/* Top Row: Departure Point, Date/Time & Booking code */}
                                                <div className="col-span-4 space-y-0.5">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Keberangkatan</p>
                                                    <p className="text-sm font-black text-slate-800 uppercase leading-tight line-clamp-2 pr-2 pb-1">
                                                        {data.segments?.[0]?.route?.departurePoint
                                                            || data.bus?.route?.departurePoint
                                                            || '---'}
                                                    </p>
                                                </div>

                                                {/* NEW: Date & Time */}
                                                <div className="col-span-4 space-y-0.5">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Tanggal/Waktu</p>
                                                    <div>
                                                        <p className="text-sm font-black text-slate-800 uppercase leading-tight pb-1">
                                                            {data.segments?.[0]?.route?.departureDate
                                                                ? new Date(data.segments[0].route.departureDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                                                                : (data.event?.departureDate
                                                                    ? new Date(data.event.departureDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                                                                    : '---')}
                                                        </p>
                                                        <p className="text-[9px] font-bold text-slate-500 mt-0.5 font-mono">
                                                            {data.segments?.[0]?.route?.departureDate
                                                                ? new Date(data.segments[0].route.departureDate).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':') + ' WITA'
                                                                : '08:00 WITA'}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="col-span-4 text-right space-y-0.5">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Booking Ref</p>
                                                    <p className="text-sm font-black text-blue-900 font-mono tracking-tighter">{data.bookingCode}</p>
                                                </div>

                                                <div className="col-span-12 py-2">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Tujuan Mudik</p>
                                                    <h2 className="text-4xl font-black text-slate-900 tracking-tighter uppercase leading-none italic pb-1 mr-2 -mt-1.5">{data.tujuan}</h2>
                                                    <p className="text-[10px] font-bold text-slate-500 mt-0.5">Dari: {data.segments?.[0]?.route?.origin?.name || data.asal || 'Kota Palu'}</p>
                                                </div>

                                                {/* Bottom Row: Name & Fleet */}
                                                <div className="col-span-8 space-y-0.5 pt-2">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Nama Pendaftar Utama</p>
                                                    <p className="text-sm font-black text-slate-800 uppercase truncate pr-4 pb-1">{data.nama}</p>
                                                    <p className="text-[9px] font-bold text-slate-400 font-mono">NIK: {data.nik}</p>

                                                </div>
                                                <div className="col-span-4 pt-2 text-right">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Total Peserta</p>
                                                    <p className="text-4xl font-black text-blue-700 leading-none mr-1 pb-1.5">{1 + (data.groupMembers?.length || 0)}</p>
                                                    <p className="text-[8px] font-bold text-slate-400 uppercase mt-1">Orang</p>
                                                </div>

                                                {/* NEW: LIST OF FAMILY MEMBERS */}
                                                <div className="col-span-12">
                                                    {data.groupMembers && data.groupMembers.length > 0 && (
                                                        <div className="mt-1 py-2 px-3 bg-slate-50 rounded-xl border border-slate-100">
                                                            <p className="text-[7px] font-black text-blue-500 uppercase tracking-widest mb-1.5">Peserta Tambahan / Keluarga</p>
                                                            <div className="grid grid-cols-1 gap-y-1.5 max-h-[100px] overflow-y-auto pr-1">
                                                                {data.groupMembers.map((member: any, idx: number) => (
                                                                    <div key={member.id} className="flex items-center justify-between gap-2 border-b border-white pb-1 italic">
                                                                        <div className="flex items-center gap-1.5 min-w-0">
                                                                            <span className="text-[8px] font-bold text-slate-400">{idx + 2}.</span>
                                                                            <p className="text-[9px] font-black text-slate-700 uppercase truncate">{member.nama}</p>
                                                                        </div>
                                                                        <span className="text-[8px] text-slate-400 font-mono shrink-0">{member.nik}</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Fleet Info Footer */}
                                                <div className="col-span-12 pt-4 border-t border-slate-50 flex justify-between items-end">
                                                    <div className="flex gap-4">
                                                        <div>
                                                            <p className="text-[7px] font-black text-slate-300 uppercase tracking-widest mb-0.5">Armada</p>
                                                            <p className="text-[10px] font-black text-slate-600 truncate max-w-[120px] pb-1">
                                                                {data.armada?.name || data.bus?.transportGroup?.name || data.bus?.Armada?.name || data.bus?.name || 'Menunggu Armada'}
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <p className="text-[7px] font-black text-slate-300 uppercase tracking-widest mb-0.5">Nomor Polisi</p>
                                                            <p className="text-[10px] font-bold text-slate-600 font-mono">{data.bus?.nopol || '---'}</p>
                                                        </div>
                                                    </div>
                                                    <p className="text-[8px] font-black text-blue-600 italic tracking-tighter">Dishub Prov. Sulawesi Tengah</p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* STUB SECTION (Counterfoil) */}
                                        <div className="flex-1 bg-slate-50 p-6 flex flex-col justify-between relative">
                                            {/* Ticket Stub Punches */}
                                            <div className="absolute -left-3 top-[-12px] w-6 h-6 bg-white rounded-full border border-slate-200" />
                                            <div className="absolute -left-3 bottom-[-12px] w-6 h-6 bg-white rounded-full border border-slate-200" />

                                            {/* Stub Header */}
                                            <div className="space-y-4">
                                                <div className="flex justify-between items-start">
                                                    <div className="space-y-0.5">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Booking</p>
                                                        <p className="text-sm font-black text-slate-900 leading-none">{data.bookingCode}</p>
                                                    </div>
                                                    <div className="bg-slate-100 p-1 rounded">
                                                        <p className="text-[7px] font-black text-slate-800 leading-none">STUB</p>
                                                    </div>
                                                </div>

                                                <div className="space-y-0.5">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Nama</p>
                                                    <p className="text-[10px] font-black text-slate-800 uppercase truncate pb-1">{data.nama}</p>
                                                </div>

                                                <div className="space-y-0.5 pt-2">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Tujuan Mudik</p>
                                                    <p className="text-sm font-black text-slate-900 uppercase leading-tight pb-1">{data.tujuan}</p>
                                                </div>

                                                {/* NEW: LIST OF FAMILY MEMBERS (STUB) */}
                                                {data.groupMembers && data.groupMembers.length > 0 && (
                                                    <div className="mt-2 py-1.5 px-2 bg-white rounded-lg border border-slate-200">
                                                        <p className="text-[6px] font-black text-blue-500 uppercase tracking-widest mb-1">Peserta Tambahan</p>
                                                        <div className="grid grid-cols-1 gap-y-1 max-h-[60px] overflow-y-auto pr-1 no-scrollbar">
                                                            {data.groupMembers.map((member: any, idx: number) => (
                                                                <div key={member.id} className="flex items-center gap-1 min-w-0">
                                                                    <span className="text-[6px] font-bold text-slate-400">{idx + 2}.</span>
                                                                    <p className="text-[7px] font-black text-slate-700 uppercase truncate italic">{member.nama}</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Stub Footer */}
                                            <div className="flex justify-between items-end border-t border-slate-200 pt-4 mt-auto">
                                                <div>
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Peserta</p>
                                                    <p className="text-2xl font-black text-blue-900 leading-none">{1 + (data.groupMembers?.length || 0)}</p>
                                                </div>
                                                <div className="flex flex-col items-end gap-2">
                                                    <div className="p-1.5 bg-white rounded-lg border border-slate-100">
                                                        <QrCode size={20} className="text-slate-400" />
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-[6px] font-black text-slate-300 uppercase leading-none">Berani Mudik</p>
                                                        <p className="text-[6px] font-black text-slate-300 leading-none">2026 Official</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    </motion.div>
                )}
            </div>
        </div>
    );
}
