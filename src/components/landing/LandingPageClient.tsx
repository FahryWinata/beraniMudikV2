'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
    Bus,
    MapPin,
    Menu,
    X,
    Users,
    CheckCircle2,
    Calendar,
    Clock,
    ShieldCheck,
    Smartphone,
    ArrowRight,
    Phone,
    Mail,
    Facebook,
    Instagram,
    Loader2,
    Ship
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface LandingPageProps {
    initialStats: any;
}

export default function LandingPageClient({ initialStats }: LandingPageProps) {
    const [scrolled, setScrolled] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [realStats] = useState(initialStats);

    const formatDate = (date: any) => {
        if (!date) return '-';
        const d = new Date(date);
        return d.toLocaleDateString('id-ID', {
            day: '2-digit', month: 'long', year: 'numeric'
        });
    };

    const formatShortDate = (date: any) => {
        if (!date) return '-';
        const d = new Date(date);
        return d.toLocaleDateString('id-ID', {
            day: '2-digit'
        });
    };

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 50);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    return (
        <div className="min-h-screen bg-blue-50 font-sans selection:bg-blue-100 selection:text-blue-900">
            {/* Header / Nav */}
            <nav className={`fixed w-full z-[100] transition-all duration-500 ${scrolled ? 'bg-white/95 backdrop-blur-xl shadow-lg py-3 border-b border-blue-100' : 'bg-transparent py-6'}`}>
                <div className="container mx-auto px-4 md:px-8 flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        <div className="relative group">
                            <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-amber-500 rounded-lg blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
                            <div className="relative flex items-center gap-3 bg-white px-3 py-1.5 rounded-lg border border-blue-50">
                                <img src="/logo-sulteng.png" alt="Logo" className="h-8 w-auto" />
                                <div className="h-8 w-px bg-slate-200" />
                                <img src="/logo-dishub.png" alt="Logo" className="h-8 w-auto" />
                            </div>
                        </div>
                        <div className="hidden lg:block">
                            <h1 className="font-black text-blue-900 text-lg leading-tight tracking-tighter uppercase">
                                BERANI MUDIK <span className="text-amber-500">{realStats.eventYear}</span>
                            </h1>
                            <p className="text-[9px] uppercase font-bold text-blue-600/70 tracking-[0.2em]">Dinas Perhubungan Prov. Sulteng</p>
                        </div>
                    </div>

                    <div className="hidden md:flex items-center gap-8">
                        {['Beranda', 'Kategori', 'Rekap Kuota', 'Tata Cara', 'Cek Status'].map((item) => (
                            <a
                                key={item}
                                href={item === 'Cek Status' ? '/cek-status' : `#${item.toLowerCase().replace(' ', '-')}`}
                                className="text-sm font-bold text-blue-700 hover:text-blue-500 transition-all hover:-translate-y-0.5"
                            >
                                {item}
                            </a>
                        ))}
                        <Link
                            href="/register"
                            className="bg-blue-600 text-white px-6 py-2.5 rounded-full font-bold text-sm shadow-xl shadow-blue-900/10 hover:bg-blue-700 transition-all active:scale-95 flex items-center gap-2"
                        >
                            Daftar Sekarang <ArrowRight size={16} />
                        </Link>
                    </div>

                    <button
                        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                        className="md:hidden bg-blue-100 p-2.5 rounded-xl text-blue-900 active:scale-95 transition-transform"
                    >
                        {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                    </button>
                </div>

                {/* Mobile Nav Dropdown */}
                <AnimatePresence>
                    {isMobileMenuOpen && (
                        <motion.div
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            className="absolute top-full left-0 w-full bg-white shadow-2xl border-b border-blue-100 flex flex-col p-4 gap-2 md:hidden"
                        >
                            {['Beranda', 'Kategori', 'Rekap Kuota', 'Tata Cara', 'Cek Status'].map((item) => (
                                <a
                                    key={item}
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    href={item === 'Cek Status' ? '/cek-status' : `#${item.toLowerCase().replace(' ', '-')}`}
                                    className="px-4 py-3 text-sm font-bold text-blue-900 hover:bg-blue-50 rounded-xl transition-all"
                                >
                                    {item}
                                </a>
                            ))}
                            <div className="pt-2 mt-2 border-t border-slate-100">
                                <Link
                                    href="/register"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="w-full bg-blue-600 text-white px-6 py-3.5 rounded-xl font-bold text-sm shadow-xl shadow-blue-900/10 flex items-center justify-center gap-2 active:scale-95 transition-all"
                                >
                                    Daftar Sekarang <ArrowRight size={16} />
                                </Link>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </nav>

            {/* Hero Section */}
            <section className="relative pt-32 pb-16 lg:pt-40 lg:pb-24 overflow-hidden bg-white">
                <div className="absolute top-0 right-0 w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-50/50 via-transparent to-transparent -z-10" />

                <div className="container mx-auto px-4 md:px-8">
                    <div className="flex flex-col items-center">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.8 }}
                            className="relative w-full max-w-5xl mx-auto mb-12"
                        >
                            <div className="relative aspect-[16/9] md:aspect-[21/9] rounded-[32px] overflow-hidden shadow-[0_20px_50px_rgba(30,58,138,0.15)] group">
                                <div className="absolute inset-0 bg-blue-900/10 mix-blend-overlay z-10 pointer-events-none" />
                                <img
                                    src="/pimpinan.jpeg"
                                    alt="Pimpinan"
                                    className="w-full h-full object-cover transform transition-transform duration-1000 group-hover:scale-[1.02] contrast-[1.05] brightness-[1.05]"
                                />
                            </div>

                            {/* Stats Badge */}
                            <div className="absolute -right-2 md:-right-20 -bottom-8 md:-bottom-20 w-28 h-28 md:w-44 md:h-44 bg-blue-900 rounded-full flex flex-col items-center justify-center text-white border-8 border-white shadow-2xl rotate-12 z-20 hover:scale-110 hover:rotate-0 transition-transform duration-500 cursor-default">
                                <p className="text-[9px] md:text-[10px] uppercase font-bold opacity-60 mb-0.5 md:mb-1">Sisa Kuota</p>
                                <p className="text-xl md:text-4xl font-black">{realStats.remainingQuota.toLocaleString('id-ID')}</p>
                                <p className="text-[8px] md:text-[9px] uppercase font-bold text-amber-500 mt-1 tracking-widest">Kursi Tersedia</p>
                            </div>
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="text-center space-y-6 max-w-4xl relative"
                        >
                            <div className="inline-block px-6 py-2 bg-amber-500 text-white rounded-full font-black text-xs uppercase tracking-[0.2em] shadow-xl mb-4">
                                Mudik Aman, Berbagi Harapan
                            </div>
                            <h2 className="text-5xl md:text-8xl font-black italic tracking-tighter text-blue-950 leading-[0.85] mb-2">
                                BERANI <span className="block text-amber-500 not-italic tracking-normal mt-2">MUDIK GRATIS</span>
                            </h2>
                            <p className="text-lg md:text-2xl font-bold text-blue-800/60 uppercase tracking-widest">
                                Liburan Hari Raya Tahun <span className="text-blue-600">{realStats.eventYear}</span>
                            </p>
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* Stats Summary Section */}
            <section className="pb-12 pt-8 bg-transparent relative z-20">
                <div className="container mx-auto px-4 md:px-8">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="bg-white rounded-[32px] shadow-2xl p-8 md:p-12 border border-blue-50"
                    >
                        <div className="text-center mb-8">
                            <h3 className="text-2xl font-black text-blue-950 uppercase tracking-tight">Statistik Pendaftar</h3>
                            <p className="text-sm font-bold text-blue-600/70 uppercase tracking-widest mt-1">Real-Time Data</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="flex flex-col items-center justify-center p-6 bg-blue-50/50 rounded-2xl">
                                <Users size={28} className="text-blue-500 mb-4" />
                                <p className="text-4xl font-black text-blue-900">{realStats.totalQuota.toLocaleString('id-ID')}</p>
                                <p className="text-xs font-black text-blue-600 uppercase tracking-widest mt-2">Total Kuota</p>
                            </div>
                            <div className="flex flex-col items-center justify-center p-6 bg-amber-50/50 rounded-2xl">
                                <CheckCircle2 size={28} className="text-amber-500 mb-4" />
                                <p className="text-4xl font-black text-amber-900">{realStats.totalRegistered.toLocaleString('id-ID')}</p>
                                <p className="text-xs font-black text-amber-600 uppercase tracking-widest mt-2">Pendaftar</p>
                            </div>
                            <div className="flex flex-col items-center justify-center p-6 bg-emerald-50/50 rounded-2xl">
                                <Bus size={28} className="text-emerald-500 mb-4" />
                                <p className="text-4xl font-black text-emerald-900">{realStats.remainingQuota.toLocaleString('id-ID')}</p>
                                <p className="text-xs font-black text-emerald-600 uppercase tracking-widest mt-2">Sisa Kuota</p>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Kategori Section */}
            {(realStats.transportTypes?.includes('BUS') || realStats.transportTypes?.some((t: string) => ['KAPAL', 'SHIP', 'LAUT'].includes(t.toUpperCase()))) && (
                <section id="kategori" className="py-24 bg-white relative overflow-hidden">
                    <div className="container mx-auto px-4 md:px-8">
                        <div className="text-center mb-16">
                            <h2 className="text-3xl md:text-5xl font-black text-blue-950 uppercase tracking-tight mb-4">Pilih Jalur Mudik</h2>
                            <p className="text-blue-800/50 font-medium text-lg uppercase tracking-widest italic">"Silakan pilih moda transportasi sesuai kebutuhan Anda"</p>
                        </div>

                        <div className={`grid grid-cols-1 ${realStats.transportTypes?.includes('BUS') && realStats.transportTypes?.some((t: string) => ['KAPAL', 'SHIP', 'LAUT'].includes(t.toUpperCase())) ? 'md:grid-cols-2' : 'max-w-2xl mx-auto'} gap-8 max-w-6xl mx-auto`}>
                            {/* Angkutan Darat */}
                            {realStats.transportTypes?.includes('BUS') && (
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    whileInView={{ opacity: 1, x: 0 }}
                                    whileHover={{ y: -10 }}
                                    viewport={{ once: true }}
                                    className="bg-white rounded-[40px] overflow-hidden shadow-[0_30px_60px_rgba(30,58,138,0.08)] border border-blue-50 group"
                                >
                                    <div className="relative aspect-[4/3] w-full">
                                        <img src="/darat-vector.png" alt="Darat" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                                        <div className="absolute inset-0 bg-gradient-to-t from-blue-900/80 via-blue-900/20 to-transparent flex flex-col justify-end p-8">
                                            <div className="flex items-center gap-3 mb-2">
                                                <div className="p-2.5 bg-white/20 backdrop-blur-md rounded-xl text-white">
                                                    <Bus size={24} />
                                                </div>
                                                <p className="text-[10px] font-black text-blue-100 uppercase tracking-widest">Pusat Pendaftaran</p>
                                            </div>
                                            <h3 className="text-3xl font-black text-white uppercase tracking-tight">Angkutan Darat</h3>
                                        </div>
                                    </div>
                                    <div className="p-8 space-y-6">
                                        <div className="flex items-center gap-4 p-5 bg-blue-50/50 rounded-2xl border border-blue-100/50">
                                            <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center text-blue-600">
                                                <Calendar size={20} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">Periode Pendaftaran</p>
                                                <p className="text-sm font-black text-slate-900">
                                                    {formatShortDate(realStats.registrationStart)} s/d {formatDate(realStats.registrationEnd)}
                                                </p>
                                                <p className="text-[9px] font-bold text-blue-400 uppercase mt-0.5">Sistem Pendaftaran Online 24 Jam</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 p-5 bg-amber-50/50 rounded-2xl border border-amber-100/50">
                                            <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center text-amber-600">
                                                <Clock size={20} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1">Pemberangkatan</p>
                                                <p className="text-sm font-black text-slate-900">{formatDate(realStats.departureDate)}</p>
                                                <p className="text-[9px] font-bold text-amber-500/70 uppercase mt-0.5">Titik: Kantor Dishub Prov. Sulteng</p>
                                            </div>
                                        </div>
                                        <Link href="/register" className="block w-full py-5 bg-blue-900 text-white rounded-[24px] font-black uppercase text-xs tracking-[0.2em] text-center hover:bg-blue-800 transition-all shadow-xl shadow-blue-900/10 active:scale-95">
                                            Daftar Jalur Darat
                                        </Link>
                                    </div>
                                </motion.div>
                            )}

                            {/* Angkutan Laut */}
                            {realStats.transportTypes?.some((t: string) => ['KAPAL', 'SHIP', 'LAUT'].includes(t.toUpperCase())) && (
                                <motion.div
                                    initial={{ opacity: 0, x: 20 }}
                                    whileInView={{ opacity: 1, x: 0 }}
                                    whileHover={{ y: -10 }}
                                    viewport={{ once: true }}
                                    className="bg-white rounded-[40px] overflow-hidden shadow-[0_30px_60px_rgba(30,58,138,0.08)] border border-blue-50 group"
                                >
                                    <div className="relative aspect-[4/3] w-full">
                                        <img src="/laut-vector.png" alt="Laut" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                                        <div className="absolute inset-0 bg-gradient-to-t from-indigo-900/80 via-indigo-900/20 to-transparent flex flex-col justify-end p-8">
                                            <div className="flex items-center gap-3 mb-2">
                                                <div className="p-2.5 bg-white/20 backdrop-blur-md rounded-xl text-white">
                                                    <Ship size={24} />
                                                </div>
                                                <p className="text-[10px] font-black text-indigo-100 uppercase tracking-widest">Pusat Pendaftaran</p>
                                            </div>
                                            <h3 className="text-3xl font-black text-white uppercase tracking-tight">Angkutan Laut</h3>
                                        </div>
                                    </div>
                                    <div className="p-8 space-y-6">
                                        <div className="flex items-center gap-4 p-5 bg-indigo-50/50 rounded-2xl border border-indigo-100/50">
                                            <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center text-indigo-600">
                                                <Calendar size={20} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-indigo-100 uppercase tracking-widest mb-1">Periode Pendaftaran</p>
                                                <p className="text-sm font-black text-slate-900">
                                                    {formatShortDate(realStats.registrationStart)} s/d {formatDate(realStats.registrationEnd)}
                                                </p>
                                                <p className="text-[9px] font-bold text-indigo-400 uppercase mt-0.5">Sistem Pendaftaran Online 24 Jam</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 p-5 bg-rose-50/50 rounded-2xl border border-rose-100/50">
                                            <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center text-rose-600">
                                                <Clock size={20} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-1">Pemberangkatan</p>
                                                <p className="text-sm font-black text-slate-900">{formatDate(realStats.departureDate)}</p>
                                                <p className="text-[9px] font-bold text-rose-500/70 uppercase mt-0.5">Titik: Pelabuhan Utama</p>
                                            </div>
                                        </div>
                                        <div className="w-full py-5 bg-slate-200 text-slate-400 rounded-[24px] font-black uppercase text-xs tracking-[0.2em] text-center">
                                            Segera Hadir
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </div>
                    </div>
                </section>
            )}

            {/* Rekap Kuota Section */}
            <section id="rekap-kuota" className="py-24 bg-blue-950 text-white relative overflow-hidden">
                <div className="container mx-auto px-4 md:px-8 relative z-10">
                    <div className="text-center mb-16 space-y-4 max-w-3xl mx-auto">
                        <h3 className="text-3xl md:text-5xl font-black uppercase tracking-tight text-white mt-4">Ketersediaan Kursi</h3>
                        <p className="text-blue-200/60 font-medium text-lg italic pt-2">"Pantau sisa kuota untuk setiap daerah tujuan."</p>
                    </div>

                    <div className="flex overflow-x-auto gap-6 md:gap-8 pb-12 hide-scrollbar">
                        {realStats.destinationQuotas.map((dest: any, i: number) => {
                            const percentage = dest.totalQuota > 0 ? (dest.usedQuota / dest.totalQuota) * 100 : 0;
                            const isFull = dest.remainingQuota <= 0;
                            return (
                                <div key={i} className="flex-none w-[280px] sm:w-[320px] md:w-[380px]">
                                    <div className="bg-white/5 backdrop-blur-sm p-6 md:p-8 rounded-[38px] border border-white/10 hover:border-blue-400/50 transition-all duration-500 h-full flex flex-col justify-between overflow-hidden group">
                                        <div>
                                            <div className="flex items-center justify-between mb-6">
                                                <div className="w-12 h-12 bg-blue-500/20 text-blue-400 rounded-2xl flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-all">
                                                    <MapPin size={24} />
                                                </div>
                                                <span className={`text-[9px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest ${isFull ? 'bg-rose-500 text-white' : 'bg-emerald-500/20 text-emerald-400'}`}>
                                                    {isFull ? 'PENUH' : `${dest.remainingQuota} Tersedia`}
                                                </span>
                                            </div>
                                            <h5 className="font-black text-white text-xl md:text-3xl mb-2 uppercase tracking-tight group-hover:text-amber-400 transition-colors">{dest.name}</h5>

                                            <div className="flex justify-between mb-4">
                                                <p className="text-[10px] font-bold text-blue-300 uppercase">Status Kuota</p>
                                                <span className="text-2xl font-black">{Math.round(percentage)}%</span>
                                            </div>
                                            <div className="h-2.5 bg-white/10 rounded-full overflow-hidden mb-6">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-1000 ${isFull ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                                    style={{ width: `${Math.min(100, percentage)}%` }}
                                                />
                                            </div>
                                            <div className="grid grid-cols-3 gap-2 bg-black/30 rounded-3xl p-4 border border-white/5">
                                                <div className="text-center">
                                                    <p className="text-[8px] font-black text-blue-300/40 uppercase mb-1">Total</p>
                                                    <p className="text-xs font-black text-white">{dest.totalQuota}</p>
                                                </div>
                                                <div className="text-center border-x border-white/10">
                                                    <p className="text-[8px] font-black text-blue-300/40 uppercase mb-1">Terisi</p>
                                                    <p className="text-xs font-black text-white">{dest.usedQuota}</p>
                                                </div>
                                                <div className="text-center">
                                                    <p className="text-[8px] font-black text-blue-300/40 uppercase mb-1">Sisa</p>
                                                    <p className="text-xs font-black text-amber-500">{dest.remainingQuota}</p>
                                                </div>
                                            </div>
                                        </div>
                                        <MapPin size={160} className="absolute -bottom-10 -right-10 text-white/[0.04] -rotate-12 pointer-events-none group-hover:scale-110 group-hover:rotate-0 transition-transform duration-1000" />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Footer & Final CTA */}
            <footer className="bg-slate-950 text-white pt-24 pb-12 border-t border-blue-900/50">
                <div className="container mx-auto px-4 md:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl md:text-6xl font-black uppercase mb-8 leading-none">Ayo Pulang Kampung!</h2>
                        <div className="flex flex-col sm:flex-row gap-4 justify-center">
                            <Link href="/register" className="px-10 py-5 bg-blue-600 rounded-2xl font-black hover:bg-blue-700 transition-all active:scale-95 uppercase tracking-wider">Daftar Sekarang</Link>
                            <Link href="/cek-status" className="px-10 py-5 border-2 border-blue-600 rounded-2xl font-black hover:bg-blue-600/10 transition-all uppercase tracking-wider">Cek Status</Link>
                        </div>
                    </div>
                    <div className="pt-10 border-t border-blue-900/30 flex justify-between items-center text-[10px] font-black opacity-30 uppercase tracking-[0.4em]">
                        <p>© {realStats.eventYear} Dinas Perhubungan Provinsi Sulawesi Tengah</p>
                        <p>Berani Mudik Aman</p>
                    </div>
                </div>
            </footer>

            <style jsx global>{`
        html { scroll-behavior: smooth; }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
        </div>
    );
}
