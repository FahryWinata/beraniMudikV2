'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { getActiveEvent } from '@/actions/event';
import { submitRegistration, checkNikAvailability } from '@/actions/register';
import { getLocations, getRoutes, findRoutesAction } from '@/actions/route';
import { getTripLines } from '@/actions/tripline';
import Link from 'next/link';
import {
    User,
    CreditCard,
    Phone,
    MapPin,
    Upload,
    ArrowRight,
    ArrowLeft,
    CheckCircle2,
    AlertCircle,
    Users,
    Home,
    X,
    Info,
    Check,
    Calendar,
    ChevronDown,
    Map,
    Activity,
    UserPlus,
    Loader2,
    Bus
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// --- Types ---
type Passenger = {
    nik: string;
    nama: string;
    hubungan: string;
    jenisKelamin: string;
    ktpFile?: File | null;
    nikValidating?: boolean;
    nikError?: string;
    nikAvailable?: boolean | null;
};

export default function RegistrationForm() {
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        nik: '',
        nama: '',
        tempat_lahir: '',
        tanggal_lahir: '',
        jenisKelamin: '',
        phone: '',
        tujuan: '',
        alamat_saat_ini: '',
        syaratOk: false
    });

    const [locations, setLocations] = useState<any[]>([]);
    const [eventRoutes, setEventRoutes] = useState<any[]>([]);
    const [originId, setOriginId] = useState<number | null>(null);
    const [originName, setOriginName] = useState<string>('');
    const [destinationId, setDestinationId] = useState<number | null>(null);
    const [tripLines, setTripLines] = useState<any[]>([]);
    const [routeOptions, setRouteOptions] = useState<any[]>([]);
    const [selectedRouteIds, setSelectedRouteIds] = useState<number[]>([]);
    const [isSearchingRoutes, setIsSearchingRoutes] = useState(false);
    const [isWaitingListMode, setIsWaitingListMode] = useState(false);

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [ktpFile, setKtpFile] = useState<File | null>(null);
    const [ktpPreview, setKtpPreview] = useState<string | null>(null);
    const [kkFile, setKkFile] = useState<File | null>(null);
    const [kkPreview, setKkPreview] = useState<string | null>(null);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [bookingResult, setBookingResult] = useState<any>(null);

    const [passengers, setPassengers] = useState<Passenger[]>([]);
    const [activeEvent, setActiveEvent] = useState<any>(null);
    const [isLoadingEvent, setIsLoadingEvent] = useState(true);

    const [nikValidating, setNikValidating] = useState(false);
    const [nikAvailable, setNikAvailable] = useState<boolean | null>(null);

    useEffect(() => {
        const fetchEvent = async () => {
            try {
                const event = await getActiveEvent();
                setActiveEvent(event);
                if (event) {
                    const [locs, rts, lines] = await Promise.all([
                        getLocations(),
                        getRoutes(event.id, true),
                        getTripLines(event.id)
                    ]);
                    const eventLocs = locs.filter((l: any) => l.eventId === event.id);
                    setLocations(eventLocs);
                    setEventRoutes(rts);
                    setTripLines(lines);
                }
            } catch (error) {
                console.error("Error:", error);
            } finally {
                setIsLoadingEvent(false);
            }
        };
        fetchEvent();
    }, []);

    const handleRouteSearch = useCallback(async () => {
        if (!originId || !destinationId || !activeEvent) return;
        setIsSearchingRoutes(true);
        setRouteOptions([]);
        try {
            const res = await findRoutesAction(originId, destinationId, activeEvent.id);
            if (res.success) setRouteOptions(res.routes);
            else alert(res.message);
        } finally {
            setIsSearchingRoutes(false);
        }
    }, [originId, destinationId, activeEvent]);

    // Auto-search when selection changes in Step 2
    useEffect(() => {
        if (step === 2 && originId && destinationId) {
            handleRouteSearch();
        }
    }, [step, originId, destinationId, handleRouteSearch]);

    useEffect(() => {
        const timer = setTimeout(async () => {
            if (formData.nik.length === 16) {
                setNikValidating(true);
                const res = await checkNikAvailability(formData.nik, activeEvent?.id);
                setNikAvailable(res.available);
                if (!res.available) setErrors(prev => ({ ...prev, nik: res.message }));
                else setErrors(prev => { const n = { ...prev }; delete n.nik; return n; });
                setNikValidating(false);
            } else setNikAvailable(null);
        }, 600);
        return () => clearTimeout(timer);
    }, [formData.nik, activeEvent?.id]);

    const checkPassengerNik = useCallback(async (index: number, nikValue: string) => {
        if (nikValue.length !== 16) return;
        if (nikValue === formData.nik) {
            updatePassenger(index, { nikAvailable: false, nikError: "NIK sudah digunakan pendaftar utama" });
            return;
        }
        const otherNiks = passengers.filter((_, i) => i !== index).map(p => p.nik);
        if (otherNiks.includes(nikValue)) {
            updatePassenger(index, { nikAvailable: false, nikError: "NIK duplikat dalam daftar" });
            return;
        }
        updatePassenger(index, { nikValidating: true, nikError: undefined });
        const res = await checkNikAvailability(nikValue, activeEvent?.id);
        updatePassenger(index, { nikValidating: false, nikAvailable: res.available, nikError: res.available ? undefined : res.message });
    }, [formData.nik, passengers, activeEvent?.id]);

    const updatePassenger = (index: number, data: Partial<Passenger>) => {
        setPassengers(prev => {
            const next = [...prev];
            next[index] = { ...next[index], ...data };
            return next;
        });
    };

    const handlePassengerChange = (index: number, field: keyof Passenger, value: string) => {
        updatePassenger(index, { [field]: value });
        if (field === 'nik' && value.length === 16) checkPassengerNik(index, value);
        else if (field === 'nik') updatePassenger(index, { nikAvailable: null, nikError: undefined });
    };

    const addPassenger = () => {
        if (passengers.length >= 4) return;
        setPassengers([...passengers, { nik: '', nama: '', hubungan: 'Anak', jenisKelamin: '', ktpFile: null, nikAvailable: null }]);
    };

    const removePassenger = (index: number) => setPassengers(passengers.filter((_, i) => i !== index));

    const handlePassengerFileChange = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
        const maxSize = 5 * 1024 * 1024; // 5MB

        if (!allowedTypes.includes(file.type)) {
            setErrors(prev => ({ ...prev, [`pax_${index}_ktpFile`]: 'Format file harus JPG, PNG, atau PDF' }));
            return;
        }

        if (file.size > maxSize) {
            setErrors(prev => ({ ...prev, [`pax_${index}_ktpFile`]: 'Ukuran file maksimal 5MB' }));
            return;
        }

        updatePassenger(index, { ktpFile: file });
        setErrors(prev => { const n = { ...prev }; delete n[`pax_${index}_ktpFile`]; return n; });
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'ktp' | 'kk') => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Real-time file validation
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
        const maxSize = 5 * 1024 * 1024; // 5MB

        const errorKey = type === 'ktp' ? 'ktpFile' : 'kkFile';

        if (!allowedTypes.includes(file.type)) {
            setErrors(prev => ({ ...prev, [errorKey]: 'Format file harus JPG, PNG, atau PDF' }));
            return;
        }

        if (file.size > maxSize) {
            setErrors(prev => ({ ...prev, [errorKey]: 'Ukuran file maksimal 5MB' }));
            return;
        }

        // File is valid
        if (type === 'ktp') {
            setKtpFile(file);
        } else {
            setKkFile(file);
        }
        setErrors(prev => { const n = { ...prev }; delete n[errorKey]; return n; });

        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onloadend = () => {
                if (type === 'ktp') setKtpPreview(reader.result as string);
                else setKkPreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        } else {
            if (type === 'ktp') setKtpPreview('pdf');
            else setKkPreview('pdf');
        }
    };

    // Phone number validation
    useEffect(() => {
        if (formData.phone.length > 0) {
            if (!formData.phone.startsWith('08')) {
                setErrors(prev => ({ ...prev, phone: 'Nomor harus diawali dengan 08' }));
            } else if (formData.phone.length < 10) {
                setErrors(prev => ({ ...prev, phone: 'Nomor minimal 10 digit' }));
            } else if (formData.phone.length > 13) {
                setErrors(prev => ({ ...prev, phone: 'Nomor maksimal 13 digit' }));
            } else {
                setErrors(prev => { const n = { ...prev }; delete n.phone; return n; });
            }
        }
    }, [formData.phone]);

    const validateStep = () => {
        const n: Record<string, string> = {};
        if (step === 1) {
            if (formData.nik.length !== 16) n.nik = "NIK harus 16 digit";
            if (nikAvailable === false) n.nik = errors.nik || "NIK tidak tersedia";
            if (formData.nama.length < 3) n.nama = "Nama minimal 3 karakter";
            if (!formData.tempat_lahir) n.tempat_lahir = "Wajib diisi";
            if (!formData.tanggal_lahir) n.tanggal_lahir = "Wajib diisi";
            if (!formData.jenisKelamin) n.jenisKelamin = "Pilih jenis kelamin";
            if (formData.phone.length < 10) n.phone = "Nomor tidak valid";
            if (formData.alamat_saat_ini.length < 10) n.alamat_saat_ini = "Alamat terlalu singkat";
            if (!ktpFile) n.ktpFile = "Upload Foto KTP diperlukan";
            if (passengers.length > 0 && !kkFile) n.kkFile = "Upload Foto KK diperlukan karena membawa keluarga";

            passengers.forEach((p, i) => {
                if (p.nik.length !== 16) n[`pax_${i}_nik`] = "NIK 16 digit";
                if (p.nama.length < 3) n[`pax_${i}_nama`] = "Nama terlalu pendek";
                if (!p.jenisKelamin) n[`pax_${i}_jenisKelamin`] = "Pilih jenis kelamin";
                if (p.nikAvailable === false) n[`pax_${i}_nik`] = p.nikError || "NIK tidak valid";
                if (!p.ktpFile) n[`pax_${i}_ktpFile`] = "Wajib lampirkan dokumen (E-KTP/KIA)";
            });
        }
        if (step === 2) {
            if (!formData.tujuan) n.tujuan = "Pilih rute perjalanan";
            if (selectedRouteIds.length === 0) n.tujuan = "Pilih rute perjalanan";
        }
        setErrors(n);
        return Object.keys(n).length === 0;
    };

    const nextStep = () => validateStep() && setStep(s => s + 1);
    const prevStep = () => setStep(s => s - 1);

    const isNikBlocked = () => {
        if (nikAvailable === false) return true;
        return passengers.some(p => p.nikAvailable === false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e && e.preventDefault();
        if (!validateStep()) return;
        setIsSubmitting(true);
        const p = new FormData();
        Object.entries(formData).forEach(([k, v]) => p.append(k, k === 'syaratOk' ? (v ? 'on' : '') : v.toString()));
        if (ktpFile) p.append('ktpFile', ktpFile);
        if (kkFile) p.append('kkFile', kkFile);

        passengers.forEach((pax, i) => {
            if (pax.ktpFile) p.append(`pax_${i}_ktpFile`, pax.ktpFile);
        });
        if (activeEvent) p.append('eventId', activeEvent.id.toString());
        if (originName) p.append('asal', originName); // Send origin name for DB
        if (selectedRouteIds.length > 0) p.append('routeIds', JSON.stringify(selectedRouteIds));
        if (isWaitingListMode) p.append('isWaitingList', 'true');
        p.append('passengers', JSON.stringify(passengers.map(({ nik, nama, hubungan, jenisKelamin }) => ({
            nik,
            nama,
            hubungan,
            jenisKelamin
        }))));
        try {
            const res = await submitRegistration(null, p);
            setBookingResult(res); // Store full result
            if (res.success) { setIsSuccess(true); }
        } catch (err) { alert("Terjadi kesalahan sistem, silakan coba lagi."); } finally { setIsSubmitting(false); }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target as any;
        setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value }));

        // Clear error when user types
        if (errors[name]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[name];
                return newErrors;
            });
        }
    };

    if (isLoadingEvent) return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-blue-50/30 backdrop-blur-sm">
            <div className="relative flex flex-col items-center gap-5 px-6">
                <div className="relative">
                    <motion.div
                        animate={{
                            scale: [1, 1.2, 1],
                            opacity: [0.3, 0.6, 0.3]
                        }}
                        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                        className="absolute inset-0 bg-blue-500/10 rounded-full blur-2xl"
                    />
                    <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        className="absolute -inset-2.5 border border-blue-200 border-t-blue-600 rounded-full"
                    />
                    <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.5 }}
                        className="relative w-16 h-16 bg-white rounded-2xl shadow-xl shadow-blue-500/10 border border-blue-100 flex items-center justify-center overflow-hidden"
                    >
                        <motion.div
                            animate={{
                                backgroundPosition: ['0% 50%', '100% 50%', '0% 50%']
                            }}
                            transition={{ duration: 3, repeat: Infinity }}
                            className="absolute inset-0 bg-gradient-to-r from-blue-50 via-blue-100 to-blue-50 opacity-40"
                            style={{ backgroundSize: '200% 100%' }}
                        />
                        <motion.div
                            animate={{
                                y: [0, -4, 0],
                                rotate: [0, -1, 1, 0]
                            }}
                            transition={{
                                duration: 2,
                                repeat: Infinity,
                                ease: "easeInOut"
                            }}
                            className="relative z-10"
                        >
                            <Bus size={28} className="text-blue-600" strokeWidth={2.5} />
                        </motion.div>
                        <motion.div
                            animate={{ x: [-80, 160] }}
                            transition={{ duration: 2, repeat: Infinity, repeatDelay: 1 }}
                            className="absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12"
                        />
                    </motion.div>
                </div>

                <div className="flex flex-col items-center gap-2">
                    <div className="flex items-center gap-1.5 overflow-hidden">
                        <div className="flex">
                            {['B', 'E', 'R', 'A', 'N', 'I'].map((letter, i) => (
                                <motion.span
                                    key={i}
                                    initial={{ y: 15, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: i * 0.05, duration: 0.4 }}
                                    className="text-xl font-black text-slate-900 tracking-tighter"
                                >
                                    {letter}
                                </motion.span>
                            ))}
                        </div>
                        <div className="flex">
                            {['M', 'U', 'D', 'I', 'K'].map((letter, i) => (
                                <motion.span
                                    key={i}
                                    initial={{ y: 15, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: 0.3 + (i * 0.05), duration: 0.4 }}
                                    className="text-xl font-black bg-gradient-to-r from-blue-600 to-blue-500 bg-clip-text text-transparent tracking-tighter"
                                >
                                    {letter}
                                </motion.span>
                            ))}
                        </div>
                    </div>
                    <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.6 }}
                        className="text-[8px] font-black text-slate-400 uppercase tracking-[0.4em] ml-1"
                    >
                        Dishub Prov. Sulteng
                    </motion.p>
                    <div className="w-32 h-0.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                        <motion.div
                            initial={{ x: '-100%' }}
                            animate={{ x: '100%' }}
                            transition={{
                                duration: 1.5,
                                repeat: Infinity,
                                ease: "easeInOut"
                            }}
                            className="h-full w-1/2 bg-gradient-to-r from-blue-400 via-blue-600 to-blue-400 rounded-full"
                        />
                    </div>
                    <div className="flex items-center gap-1.5 mt-1.5">
                        {[0, 1, 2].map((i) => (
                            <motion.div
                                key={i}
                                animate={{
                                    scale: [1, 1.3, 1],
                                    opacity: [0.3, 1, 0.3]
                                }}
                                transition={{
                                    duration: 1,
                                    repeat: Infinity,
                                    delay: i * 0.2
                                }}
                                className="w-1.5 h-1.5 bg-blue-500/60 rounded-full"
                            />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );

    const renderRouteCard = (option: any, idx: number) => {
        const isSelected = selectedRouteIds.length > 0 && JSON.stringify(selectedRouteIds) === JSON.stringify(option.segments.map((s: any) => s.id));
        const totalDuration = option.totalDuration;
        const isTransit = option.segments.length > 1;

        // Calculate dynamic remaining quota (subtracting quota reserved by admin daerah)
        const totalPassengers = passengers.length + 1;
        const minRemaining = Math.max(0, Math.min(...option.segments.map((s: any) => (s.capacityTotal || 0) - (s.capacityUsed || 0) - (s.quotaReserved || 0))));
        const isFull = minRemaining < totalPassengers;
        const isAlternative = option.isAlternative;

        return (
            <div
                key={idx}
                onClick={() => {
                    // Even if full, allow selecting to enter waiting list mode
                    setIsWaitingListMode(isFull);
                    setSelectedRouteIds(option.segments.map((s: any) => s.id));
                    setFormData(prev => ({ ...prev, tujuan: option.segments[option.segments.length - 1].destination.name }));
                    setErrors(prev => { const n = { ...prev }; delete n.tujuan; return n; });
                }}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all relative ${isSelected ? (isFull ? 'border-amber-500 bg-amber-50/50' : 'border-blue-500 bg-blue-50/50') : 'border-slate-100 bg-white hover:border-blue-200'} ${isAlternative ? 'border-dashed' : ''} ${isFull && !isSelected ? 'opacity-80' : ''}`}
            >
                {isAlternative && option.lineName && (
                    <div className="absolute -top-2.5 left-4 px-2 py-0.5 bg-slate-100 rounded text-[9px] font-bold text-slate-500 border border-slate-200 uppercase tracking-tighter">
                        Koridor: {option.lineName}
                    </div>
                )}

                <div className="flex justify-between items-start mb-3">
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${isTransit ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'}`}>
                                {isTransit ? 'Transit' : 'Langsung'}
                            </span>
                            {isFull ? (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-700 flex items-center gap-1">
                                    <AlertCircle size={10} /> Penuh (Daftar Tunggu)
                                </span>
                            ) : (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-600 flex items-center gap-1">
                                    <Check size={10} /> Kursi Tersedia
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="text-right">
                        <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-tight">Jadwal Keberangkatan</span>
                        {option.segments[0].departureDate ? (
                            <div className="flex flex-col items-end">
                                <span className="block text-sm font-black text-slate-900">
                                    {new Date(option.segments[0].departureDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </span>
                                <span className="text-[10px] font-bold text-blue-600">
                                    Pukul {new Date(option.segments[0].departureDate).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                            </div>
                        ) : (
                            <span className="block text-sm font-black text-slate-900">
                                {totalDuration ? `${Math.floor(totalDuration / 60)}j ${totalDuration % 60}m` : 'Belum ditentukan'}
                            </span>
                        )}
                    </div>
                </div>

                <div className="space-y-3 mb-4">
                    {option.segments.map((seg: any, i: number) => {
                        const busName = seg.bus?.Armada?.name || seg.bus?.name || seg.transportGroup?.name || "Bus Mudik";
                        const plate = seg.bus?.nopol;
                        const terminal = seg.bus?.Armada?.terminal;

                        return (
                            <div key={i} className="relative pl-4 border-l-2 border-slate-100 space-y-2">
                                <div className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-slate-200" />

                                <div className="flex items-center gap-2 text-sm text-slate-700">
                                    <span className="font-bold">{seg.origin.name}</span>
                                    <ArrowRight size={12} className="text-slate-400" />
                                    <span className="font-bold">{seg.destination.name}</span>
                                </div>

                                <div className="flex flex-wrap gap-2 text-[10px]">
                                    <div className="flex items-center gap-1 bg-slate-50 border border-slate-100 px-2 py-1 rounded-md text-slate-600 font-bold">
                                        <Bus size={10} /> {busName}
                                    </div>
                                    {plate && (
                                        <div className="flex items-center gap-1 bg-blue-50 border border-blue-100 px-2 py-1 rounded-md text-blue-600 font-bold">
                                            {plate}
                                        </div>
                                    )}
                                    {terminal && (
                                        <div className="flex items-center gap-1 bg-slate-50 border border-slate-100 px-2 py-1 rounded-md text-slate-500">
                                            <MapPin size={10} /> {terminal}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="flex justify-between items-center border-t border-slate-100 pt-3">
                    <div className="flex flex-col">
                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Sisa Kursi</span>
                        <span className={`text-xs font-black ${isFull ? 'text-red-500' : 'text-green-600'}`}>
                            {minRemaining > 0 ? `${minRemaining} Bangku Kosong` : 'Sudah Penuh'}
                        </span>
                    </div>
                    {isSelected && (
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className={`text-white p-1.5 rounded-full ${isFull ? 'bg-amber-500' : 'bg-blue-600'}`}
                        >
                            <Check size={14} strokeWidth={3} />
                        </motion.div>
                    )}
                </div>
            </div>
        );
    };

    if (isSuccess) return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="bg-white w-full max-w-sm rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden"
            >
                {/* Header Clean */}
                <div className="bg-slate-900 p-8 text-center relative overflow-hidden">
                    <div className="relative z-10">
                        <div className="w-14 h-14 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm border border-white/20 text-green-400">
                            <CheckCircle2 size={28} strokeWidth={3} />
                        </div>
                        <h2 className="text-xl font-bold text-white mb-1">Pendaftaran Berhasil</h2>
                        <p className="text-xs text-slate-300">Data pemudik telah tersimpan di sistem.</p>
                    </div>
                    {/* Subtle decoration */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                </div>

                {/* Content Body */}
                <div className="p-6">
                    {/* Minimalist Ticket */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-center mb-6 relative">
                        <p className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold mb-2">Kode Booking Anda</p>
                        <div className="py-2 border-y-2 border-dashed border-slate-200 my-2">
                            <p className="text-3xl font-mono font-bold text-slate-800 tracking-wider">
                                {bookingResult?.data?.bookingCode || '...'}
                            </p>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-2 flex items-center justify-center gap-1">
                            <Info size={12} /> Menunggu Verifikasi Admin (1x24 Jam)
                        </p>
                    </div>

                    <div className="space-y-3">
                        {(() => {
                            // Generate lists
                            const familyList = passengers.map((p, i) => `${i + 1}. ${p.nama} (${p.hubungan})`).join('\n');
                            const totalPax = passengers.length + 1;

                            const msg = encodeURIComponent(`*BUKTI PENDAFTARAN MUDIK GRATIS 2026*\n--------------------------------\n*KODE BOOKING: ${bookingResult?.data?.bookingCode}*\n--------------------------------\n\n*DATA UTAMA:*\nNama: ${formData.nama}\nNIK: ${formData.nik}\nTujuan: ${formData.tujuan}\n\n*ANGGOTA KELUARGA (${passengers.length}):*\n${familyList || '-'}\n\n*TOTAL: ${totalPax} Orang*\n\n*Status: Menunggu Verifikasi (1x24 Jam)*\n\nSimpan pesan ini sebagai bukti pendaftaran yang sah.\n_Dinas Perhubungan Prov. Sulawesi Tengah_`);

                            return (
                                <button
                                    onClick={() => {
                                        // KONFIGURASI WA TUJUAN:
                                        const ADMIN_WA = '';
                                        let userPhone = formData.phone.replace(/\D/g, '');
                                        if (userPhone.startsWith('0')) userPhone = '62' + userPhone.slice(1);
                                        const targetPhone = ADMIN_WA || userPhone;
                                        window.open(`https://api.whatsapp.com/send?phone=${targetPhone}&text=${msg}`, '_blank');
                                    }}
                                    className="w-full bg-[#25D366] hover:bg-[#22c55e] text-white py-3 rounded-lg font-bold text-xs uppercase tracking-widest transition-all shadow-sm flex items-center justify-center gap-2"
                                >
                                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" /></svg>
                                    Simpan Bukti ke WhatsApp
                                </button>
                            );
                        })()}

                        <button
                            onClick={() => window.location.href = '/'}
                            className="w-full bg-white border border-slate-200 text-slate-500 py-3 rounded-lg font-bold text-[10px] uppercase tracking-widest hover:bg-slate-50 hover:text-slate-700 transition-all font-sans"
                        >
                            Tutup & Kembali
                        </button>
                    </div>
                </div>
            </motion.div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/20 to-slate-100 py-6 px-4 md:py-10">
            <div className="max-w-3xl mx-auto space-y-6">
                {/* Modern Hero Header */}
                <div className="bg-white rounded-3xl shadow-xl shadow-blue-900/5 border border-slate-100 overflow-hidden relative z-10">
                    {/* Main Banner */}
                    <div className="relative bg-gradient-to-br from-slate-900 via-blue-900 to-blue-800 px-6 py-8 md:px-10 md:py-10 overflow-hidden text-white">

                        {/* Decorative Background Elements */}
                        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                        <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />
                        <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5 pointer-events-none" />

                        <div className="relative z-10">
                            {/* Navigation Row */}
                            <div className="flex justify-between items-start mb-8">
                                <Link
                                    href="/"
                                    className="group flex items-center gap-2 pl-3 pr-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 hover:border-white/30 backdrop-blur-md transition-all duration-300"
                                >
                                    <div className="bg-white/20 p-1 rounded-full group-hover:bg-white/30 transition-colors">
                                        <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
                                    </div>
                                    <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-white/90 group-hover:text-white">
                                        Kembali
                                    </span>
                                </Link>

                                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-500/20 border border-blue-400/20 backdrop-blur-sm">
                                    <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                                    <span className="text-[10px] font-bold text-blue-200 tracking-widest uppercase">Official Program</span>
                                </div>
                            </div>

                            {/* Logos & Branding */}
                            <div className="flex flex-col md:flex-row items-center gap-6 md:gap-8">
                                {/* Glassmorphism Logo Container */}
                                <div className="flex items-center gap-4 bg-white/10 p-4 rounded-2xl border border-white/10 backdrop-blur-sm shadow-lg shadow-black/10">
                                    <img src="/logo-sulteng.png" alt="Prov Sulteng" className="h-10 md:h-14 w-auto drop-shadow-md" />
                                    <div className="w-px h-10 md:h-12 bg-gradient-to-b from-transparent via-white/30 to-transparent" />
                                    <img src="/logo-dishub.png" alt="Dishub" className="h-10 md:h-14 w-auto drop-shadow-md" />
                                </div>

                                {/* Typography */}
                                <div className="text-center md:text-left space-y-2">
                                    <div className="inline-block px-3 py-1 rounded-md bg-blue-600/30 border border-blue-400/30 backdrop-blur-sm mb-1">
                                        <h3 className="text-[10px] font-bold tracking-[0.15em] uppercase text-blue-200">
                                            Dinas Perhubungan Prov. Sulawesi Tengah
                                        </h3>
                                    </div>
                                    <h1 className="text-3xl md:text-4xl font-black tracking-tight leading-none bg-clip-text text-transparent bg-gradient-to-r from-white via-blue-100 to-blue-200 drop-shadow-sm">
                                        BERANI MUDIK
                                    </h1>
                                    <p className="text-xs md:text-sm font-medium text-blue-100/80">
                                        Sistem Pendaftaran Angkutan Mudik Gratis Tahun 2026
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Accent Line */}
                    <div className="h-1 w-full bg-gradient-to-r from-yellow-400 via-orange-500 to-red-500" />

                    {/* Form Intro Section */}
                    <div className="px-6 py-5 bg-slate-50 border-b border-slate-100">
                        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                            <div className="text-center md:text-left">
                                <h2 className="text-lg font-bold text-slate-800 flex items-center justify-center md:justify-start gap-2">
                                    <Users size={18} className="text-blue-600" />
                                    Formulir Pendaftaran
                                </h2>
                                <p className="text-xs text-slate-500 mt-1">
                                    Isi data dengan benar sesuai identitas KTP (Kartu Tanda Penduduk) atau KK
                                </p>
                            </div>
                            <div className="text-center md:text-right">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Periode Pendaftaran</p>
                                {isLoadingEvent ? (
                                    <div className="h-4 w-36 bg-slate-200 animate-pulse rounded mx-auto md:ml-auto md:mr-0" />
                                ) : activeEvent ? (
                                    <>
                                        <p className="text-xs font-black text-slate-800">
                                            {new Date(activeEvent.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                                            {' — '}
                                            {new Date(activeEvent.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                                        </p>
                                        <p className="text-[10px] text-blue-600 font-bold mt-0.5 flex items-center gap-1 justify-center md:justify-end">
                                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block" />
                                            {activeEvent.name}
                                        </p>
                                    </>
                                ) : (
                                    <p className="text-xs font-bold text-red-500">Tidak ada event aktif</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Form Card */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden">
                    {/* Modern Stepper */}
                    <div className="bg-gradient-to-r from-slate-50 to-white border-b border-slate-200 px-6 py-4">
                        <div className="flex justify-between items-center max-w-md mx-auto">
                            {[
                                { num: 1, label: 'Identitas', icon: User },
                                { num: 2, label: 'Tujuan', icon: Map },
                                { num: 3, label: 'Konfirmasi', icon: CheckCircle2 }
                            ].map((s, i) => (
                                <React.Fragment key={s.num}>
                                    <div className={`flex flex-col items-center gap-2 transition-all ${step >= s.num ? 'scale-100' : 'scale-95 opacity-60'}`}>
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black transition-all shadow-sm ${step >= s.num ? 'bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow-blue-200' : 'bg-slate-100 text-slate-400'}`}>
                                            {s.num}
                                        </div>
                                        <span className={`text-[9px] font-bold uppercase tracking-wider hidden sm:block ${step >= s.num ? 'text-blue-600' : 'text-slate-400'}`}>
                                            {s.label}
                                        </span>
                                    </div>
                                    {i < 2 && (
                                        <div className="flex-1 h-[2px] mx-2 relative">
                                            <div className="absolute inset-0 bg-slate-200 rounded-full" />
                                            <div className={`absolute inset-0 bg-gradient-to-r from-blue-600 to-blue-700 rounded-full transition-all duration-500 ${step > s.num ? 'w-full' : 'w-0'}`} />
                                        </div>
                                    )}
                                </React.Fragment>
                            ))}
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="p-5 md:p-6">
                        <input type="text" name="_hp" className="hidden" tabIndex={-1} autoComplete="off" />

                        <AnimatePresence mode="wait">
                            {step === 1 && (
                                <motion.div key="step1" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-5">
                                    <div className="pb-4 border-b border-slate-100 bg-gradient-to-r from-blue-50/50 to-transparent -mx-5 md:-mx-6 px-5 md:px-6 py-3 rounded-t-lg">
                                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                                                <User size={16} className="text-white" />
                                            </div>
                                            Data Identitas Pendaftar
                                        </h3>
                                        <p className="text-[10px] text-slate-600 mt-1 ml-10">Lengkapi data diri sesuai KTP/KK asli</p>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                        {/* NIK Field */}
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                                <CreditCard size={12} className="text-blue-600" />
                                                NIK (Sesuai KTP/KK)
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    name="nik"
                                                    maxLength={16}
                                                    placeholder="16 Digit NIK"
                                                    className={`w-full px-4 py-2.5 rounded-lg border text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md placeholder:text-xs ${errors.nik ? 'border-red-400 bg-red-50/30' : 'border-slate-200 bg-white'}`}
                                                    value={formData.nik}
                                                    onChange={handleInputChange}
                                                    required
                                                />
                                                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                                    {nikValidating && <Loader2 size={14} className="text-blue-500 animate-spin" />}
                                                    {nikAvailable === true && <Check size={16} className="text-green-500" />}
                                                    {nikAvailable === false && <X size={16} className="text-red-500" />}
                                                </div>
                                            </div>
                                            {nikAvailable === true && <p className="text-[10px] text-green-600 font-medium flex items-center gap-1 mt-0.5"><Check size={10} /> NIK tersedia</p>}
                                            {errors.nik && <p className="text-red-500 text-[10px] font-medium flex items-center gap-1 mt-0.5 leading-tight"><AlertCircle size={10} className="shrink-0" /> {errors.nik}</p>}
                                        </div>

                                        {/* Nama */}
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                                <User size={12} className="text-blue-600" />
                                                Nama Lengkap
                                            </label>
                                            <input type="text" name="nama" placeholder="Nama sesuai KTP/KK" className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md placeholder:text-xs" value={formData.nama} onChange={handleInputChange} required />
                                            {errors.nama && <p className="text-red-500 text-[10px] font-medium flex items-center gap-1"><AlertCircle size={10} /> {errors.nama}</p>}
                                        </div>

                                        {/* Tempat Lahir */}
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                                <Home size={12} className="text-blue-600" />
                                                Tempat Lahir
                                            </label>
                                            <input type="text" name="tempat_lahir" placeholder="Kota/Kabupaten" className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md placeholder:text-xs" value={formData.tempat_lahir} onChange={handleInputChange} required />
                                            {errors.tempat_lahir && <p className="text-red-500 text-[10px] font-medium flex items-center gap-1"><AlertCircle size={10} /> {errors.tempat_lahir}</p>}
                                        </div>

                                        {/* Tanggal Lahir */}
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                                <Calendar size={12} className="text-blue-600" />
                                                Tanggal Lahir
                                            </label>
                                            <input type="date" name="tanggal_lahir" className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md" value={formData.tanggal_lahir} onChange={handleInputChange} required />
                                            {errors.tanggal_lahir && <p className="text-red-500 text-[10px] font-medium flex items-center gap-1"><AlertCircle size={10} /> {errors.tanggal_lahir}</p>}
                                        </div>

                                        {/* Jenis Kelamin */}
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                                <Activity size={12} className="text-blue-600" />
                                                Jenis Kelamin
                                            </label>
                                            <div className="relative">
                                                <select
                                                    name="jenisKelamin"
                                                    value={formData.jenisKelamin}
                                                    onChange={handleInputChange}
                                                    required
                                                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md appearance-none cursor-pointer pr-10"
                                                >
                                                    <option value="" disabled>Pilih Jenis Kelamin</option>
                                                    <option value="Laki-laki">Laki-laki</option>
                                                    <option value="Perempuan">Perempuan</option>
                                                </select>
                                                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                            </div>
                                            {errors.jenisKelamin && <p className="text-red-500 text-[9px] font-medium flex items-center gap-1 mt-0.5"><AlertCircle size={8} /> {errors.jenisKelamin}</p>}
                                        </div>

                                        {/* Phone */}
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                                <Phone size={12} className="text-blue-600" />
                                                WhatsApp Aktif
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="tel"
                                                    name="phone"
                                                    placeholder="08..."
                                                    maxLength={13}
                                                    className={`w-full px-4 py-2.5 rounded-lg border text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md placeholder:text-xs ${errors.phone ? 'border-red-400 bg-red-50/30' : 'border-slate-200 bg-white'}`}
                                                    value={formData.phone}
                                                    onChange={handleInputChange}
                                                    required
                                                />
                                                {!errors.phone && formData.phone.length >= 10 && formData.phone.startsWith('08') && (
                                                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                                        <Check size={14} className="text-green-500" />
                                                    </div>
                                                )}
                                            </div>
                                            {errors.phone ? (
                                                <p className="text-red-500 text-[8px] font-medium flex items-center gap-1 mt-0.5"><AlertCircle size={8} /> {errors.phone}</p>
                                            ) : (
                                                <p className="text-[8px] text-slate-400 mt-0.5">10-13 digit, contoh: 0812...</p>
                                            )}
                                        </div>

                                        {/* Alamat */}
                                        <div className="md:col-span-2 space-y-1.5">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                                <MapPin size={12} className="text-blue-600" />
                                                Alamat Domisili Saat Ini
                                            </label>
                                            <div className="relative">
                                                <textarea
                                                    name="alamat_saat_ini"
                                                    placeholder="Isi alamat lengkap tempat tinggal saat ini (jalan, desa/kelurahan, kecamatan, kabupaten/kota)"
                                                    className="w-full px-4 py-3 rounded-lg border border-slate-200 bg-white text-sm font-medium min-h-[80px] focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none resize-none placeholder:text-xs shadow-sm hover:shadow-md pr-10"
                                                    value={formData.alamat_saat_ini}
                                                    onChange={handleInputChange}
                                                    required
                                                />
                                                {!errors.alamat_saat_ini && formData.alamat_saat_ini.length >= 10 && (
                                                    <div className="absolute right-3 top-3">
                                                        <Check size={16} className="text-green-500" />
                                                    </div>
                                                )}
                                            </div>
                                            <p className="text-[8px] text-slate-500 italic flex items-center gap-1">
                                                <Info size={8} />
                                                Wajib diisi dengan alamat lengkap dan jelas
                                            </p>
                                            {errors.alamat_saat_ini && <p className="text-red-500 text-[10px] font-medium flex items-center gap-1"><AlertCircle size={10} /> {errors.alamat_saat_ini}</p>}
                                        </div>

                                        {/* KTP Upload */}
                                        <div className="md:col-span-1 space-y-1.5">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                                <Upload size={12} className="text-blue-600" />
                                                Lampiran Foto E-KTP
                                            </label>
                                            <label className={`flex items-center justify-between h-[42px] px-4 rounded-lg border border-dashed cursor-pointer transition-all ${errors.ktpFile ? 'border-red-400 bg-red-50/30' : ktpFile ? 'border-green-400 bg-green-50/30' : 'border-slate-300 bg-slate-50/50 hover:bg-white'}`}>
                                                <div className="flex items-center gap-3 truncate">
                                                    <Upload size={14} className={`shrink-0 ${ktpFile ? 'text-green-500' : 'text-slate-400'}`} />
                                                    <span className={`text-xs font-medium truncate ${ktpFile ? 'text-green-700' : 'text-slate-500'}`}>
                                                        {ktpFile ? ktpFile.name : 'Pilih foto KTP'}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    {ktpFile && !errors.ktpFile && <Check size={14} className="text-green-500" />}
                                                    {ktpFile && <X size={12} className="text-red-400 cursor-pointer hover:bg-red-100 rounded-full p-0.5" onClick={(e) => { e.preventDefault(); setKtpFile(null); setKtpPreview(null); }} />}
                                                </div>
                                                <input type="file" className="hidden" accept="image/*,.pdf" onChange={(e) => handleFileChange(e, 'ktp')} />
                                            </label>
                                            {errors.ktpFile && <p className="text-red-500 text-[10px] font-medium flex items-center gap-1 mt-0.5"><AlertCircle size={10} /> {errors.ktpFile}</p>}
                                        </div>

                                        {/* KK Upload */}
                                        <div className="md:col-span-1 space-y-1.5">
                                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                                <Upload size={12} className="text-slate-500" />
                                                Lampiran KK {passengers.length > 0 ? <span className="text-red-500">*</span> : <span className="font-normal text-slate-400 lowercase">(opsional)</span>}
                                            </label>
                                            <label className={`flex items-center justify-between h-[42px] px-4 rounded-lg border border-dashed cursor-pointer transition-all ${errors.kkFile ? 'border-red-400 bg-red-50/30' : kkFile ? 'border-green-400 bg-green-50/30' : 'border-slate-300 bg-slate-50/50 hover:bg-white'}`}>
                                                <div className="flex items-center gap-3 truncate">
                                                    <Upload size={14} className={`shrink-0 ${kkFile ? 'text-green-500' : 'text-slate-400'}`} />
                                                    <span className={`text-xs font-medium truncate ${kkFile ? 'text-green-700' : 'text-slate-500'}`}>
                                                        {kkFile ? kkFile.name : 'Pilih foto KK'}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    {kkFile && !errors.kkFile && <Check size={14} className="text-green-500" />}
                                                    {kkFile && <X size={12} className="text-red-400 cursor-pointer hover:bg-red-100 rounded-full p-0.5" onClick={(e) => { e.preventDefault(); setKkFile(null); setKkPreview(null); }} />}
                                                </div>
                                                <input type="file" className="hidden" accept="image/*,.pdf" onChange={(e) => handleFileChange(e, 'kk')} />
                                            </label>
                                            {errors.kkFile && <p className="text-red-500 text-[10px] font-medium flex items-center gap-1 mt-0.5"><AlertCircle size={10} /> {errors.kkFile}</p>}
                                        </div>

                                        {/* Info Note Full Width */}
                                        <div className="md:col-span-2">
                                            <div className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/50 opacity-90 transition-all">
                                                <div className="flex items-start gap-2">
                                                    <Info size={14} className="shrink-0 mt-0.5 text-blue-500" />
                                                    <div className="space-y-0.5">
                                                        <p className="text-[10px] font-bold text-slate-600 leading-tight">
                                                            Unggah foto asli yang jelas dan terbaca. Format JPG, PNG, PDF (Maks. 5MB)
                                                        </p>
                                                        <p className="text-[9px] text-slate-500">
                                                            Jika Anda menambahkan anggota keluarga, maka <span className="font-bold underline">wajib melampirkan foto KK</span>.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Family Members */}
                                    <div className="pt-4 border-t border-slate-100">
                                        <div className="flex justify-between items-center mb-3">
                                            <div>
                                                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                                                    <Users size={13} className="text-blue-600" />
                                                    Anggota Keluarga ({passengers.length}/4)
                                                </h4>
                                                <p className="text-[10px] text-slate-500">Keluarga inti yang ikut mudik</p>
                                            </div>
                                            {passengers.length < 4 && (
                                                <button type="button" onClick={addPassenger} className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white border border-blue-100 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm">
                                                    <UserPlus size={11} />
                                                    Tambah
                                                </button>
                                            )}
                                        </div>

                                        <div className="space-y-4">
                                            {passengers.length > 0 && (
                                                <motion.div
                                                    initial={{ opacity: 0, y: -10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex items-start gap-3 shadow-sm border-l-4 border-l-amber-500"
                                                >
                                                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0 border border-amber-200">
                                                        <AlertCircle size={20} className="text-amber-600" />
                                                    </div>
                                                    <div className="space-y-1.5">
                                                        <h5 className="text-[11px] font-black text-amber-900 uppercase tracking-widest leading-none">Peringatan Penting</h5>
                                                        <p className="text-[10px] text-amber-800 leading-relaxed font-semibold">
                                                            1. Anda <span className="underline">WAJIB</span> mengunggah foto <span className="font-bold">Kartu Keluarga (KK)</span> asli pada bagian lampiran di atas.<br />
                                                            2. Jika anggota keluarga memiliki nomor KK yang <span className="underline">BERBEDA</span> dengan pendaftar utama, silakan daftar sebagai <span className="font-bold underline italic">pendaftar utama tersendiri</span>.
                                                        </p>
                                                    </div>
                                                </motion.div>
                                            )}

                                            <div className="space-y-3">
                                                {passengers.map((p, i) => (
                                                    <div key={i} className="p-5 bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all relative group">
                                                        <button
                                                            type="button"
                                                            onClick={() => removePassenger(i)}
                                                            className="absolute top-3 right-3 p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                                            title="Hapus anggota"
                                                        >
                                                            <X size={16} strokeWidth={2.5} />
                                                        </button>

                                                        {/* Header */}
                                                        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                                                            <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center">
                                                                <User size={14} className="text-blue-600" />
                                                            </div>
                                                            <h4 className="text-xs font-black text-slate-700 uppercase tracking-wide">Anggota Keluarga #{i + 1}</h4>
                                                        </div>

                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            {/* NIK */}
                                                            <div className="space-y-1.5">
                                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">NIK (16 Digit)</label>
                                                                <div className="relative">
                                                                    <input
                                                                        maxLength={16}
                                                                        placeholder="Nomor Induk Kependudukan"
                                                                        className={`w-full px-3 py-2.5 rounded-lg border text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-xs ${p.nikAvailable === false || errors[`pax_${i}_nik`] ? 'border-red-400 bg-red-50/30' : 'border-slate-200 bg-slate-50'}`}
                                                                        value={p.nik}
                                                                        onChange={(e) => handlePassengerChange(i, 'nik', e.target.value)}
                                                                    />
                                                                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                                                        {p.nikValidating && <Loader2 size={14} className="text-blue-500 animate-spin" />}
                                                                        {p.nikAvailable === true && <Check size={16} className="text-green-500" />}
                                                                        {p.nikAvailable === false && <X size={16} className="text-red-500" />}
                                                                    </div>
                                                                </div>
                                                                {p.nikAvailable === true && <p className="text-[9px] text-green-600 font-medium flex items-center gap-1"><Check size={9} /> NIK tersedia</p>}
                                                                {(p.nikAvailable === false || errors[`pax_${i}_nik`]) && (
                                                                    <p className="text-red-500 text-[9px] font-medium flex items-center gap-1 leading-tight mt-1">
                                                                        <AlertCircle size={9} className="shrink-0" />
                                                                        <span>{p.nikError || errors[`pax_${i}_nik`] || "NIK sudah terdaftar"}</span>
                                                                    </p>
                                                                )}
                                                            </div>

                                                            {/* Nama */}
                                                            <div className="space-y-1.5">
                                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nama Lengkap</label>
                                                                <input
                                                                    placeholder="Sesuai KTP"
                                                                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-xs"
                                                                    value={p.nama}
                                                                    onChange={(e) => handlePassengerChange(i, 'nama', e.target.value)}
                                                                />
                                                            </div>

                                                            {/* Hubungan */}
                                                            <div className="space-y-1.5">
                                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Hubungan Keluarga</label>
                                                                <div className="relative">
                                                                    <select
                                                                        className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium appearance-none cursor-pointer outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all pr-9"
                                                                        value={p.hubungan}
                                                                        onChange={(e) => handlePassengerChange(i, 'hubungan', e.target.value)}
                                                                    >
                                                                        {['Istri', 'Suami', 'Anak', 'Orang Tua', 'Kerabat'].map(h => <option key={h}>{h}</option>)}
                                                                    </select>
                                                                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
                                                                </div>
                                                            </div>

                                                            {/* Jenis Kelamin */}
                                                            <div className="space-y-1.5">
                                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jenis Kelamin</label>
                                                                <div className="relative">
                                                                    <select
                                                                        value={p.jenisKelamin}
                                                                        onChange={(e) => handlePassengerChange(i, 'jenisKelamin', e.target.value)}
                                                                        required
                                                                        className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium appearance-none cursor-pointer outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all pr-9"
                                                                    >
                                                                        <option value="" disabled>Pilih Jenis Kelamin</option>
                                                                        <option value="Laki-laki">Laki-laki</option>
                                                                        <option value="Perempuan">Perempuan</option>
                                                                    </select>
                                                                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
                                                                </div>
                                                                {errors[`pax_${i}_jenisKelamin`] && <p className="text-red-500 text-[9px] font-medium flex items-center gap-1 mt-1"><AlertCircle size={8} /> {errors[`pax_${i}_jenisKelamin`]}</p>}
                                                            </div>

                                                            {/* KTP Upload */}
                                                            <div className="md:col-span-2 space-y-1.5 mt-1 border-t border-slate-100 pt-3">
                                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                                                    <Upload size={10} className="text-blue-600" />
                                                                    Lampiran Foto E-KTP / KIA
                                                                </label>
                                                                <label className={`flex items-center justify-between h-[38px] px-3 rounded-lg border border-dashed cursor-pointer transition-all ${errors[`pax_${i}_ktpFile`] ? 'border-red-400 bg-red-50/30' : p.ktpFile ? 'border-green-400 bg-green-50/30' : 'border-slate-300 bg-slate-50 hover:bg-white'}`}>
                                                                    <div className="flex items-center gap-2 truncate">
                                                                        <Upload size={12} className={`shrink-0 ${p.ktpFile ? 'text-green-500' : 'text-slate-400'}`} />
                                                                        <span className={`text-[10px] font-medium truncate ${p.ktpFile ? 'text-green-700' : 'text-slate-500'}`}>
                                                                            {p.ktpFile ? p.ktpFile.name : 'Upload Foto (JPG/PNG/PDF)'}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex items-center gap-2 shrink-0">
                                                                        {p.ktpFile && !errors[`pax_${i}_ktpFile`] && <Check size={12} className="text-green-500" />}
                                                                        {p.ktpFile && <X size={10} className="text-red-400 cursor-pointer hover:bg-red-100 rounded-full p-0.5" onClick={(e) => { e.preventDefault(); updatePassenger(i, { ktpFile: null }); }} />}
                                                                    </div>
                                                                    <input type="file" className="hidden" accept="image/*,.pdf" onChange={(e) => handlePassengerFileChange(i, e)} />
                                                                </label>
                                                                {errors[`pax_${i}_ktpFile`] && <p className="text-red-500 text-[9px] font-medium flex items-center gap-1 mt-0.5"><AlertCircle size={8} /> {errors[`pax_${i}_ktpFile`]}</p>}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                                {passengers.length === 0 && (
                                                    <div className="p-5 border-2 border-dashed border-slate-200/60 rounded-lg text-center bg-slate-50/30">
                                                        <Users size={16} className="text-slate-300 mx-auto mb-1.5" />
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest text-center">Tidak ada anggota keluarga</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <button type="button" onClick={nextStep} disabled={nikValidating || isNikBlocked()} className={`w-full bg-slate-900 text-white font-bold py-2.5 rounded-lg shadow-sm hover:bg-black transition-all text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 ${nikValidating || isNikBlocked() ? 'opacity-40 cursor-not-allowed' : ''}`}>
                                        Lanjutkan <ArrowRight size={13} />
                                    </button>
                                </motion.div>
                            )}

                            {step === 2 && (
                                <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5">
                                    <div className="pb-4 border-b border-slate-100 bg-gradient-to-r from-blue-50/50 to-transparent -mx-5 md:-mx-6 px-5 md:px-6 py-3 rounded-t-lg">
                                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                                                <MapPin size={16} className="text-white" />
                                            </div>
                                            Pilih Rute Perjalanan
                                        </h3>
                                        <p className="text-[10px] text-slate-600 mt-1 ml-10">Cari rute mudik sesuai kota asal dan tujuan</p>
                                    </div>

                                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Kota Asal</label>
                                                <div className="relative">
                                                    <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-400 pointer-events-none z-10" />
                                                    <select
                                                        className="w-full border border-slate-200 rounded-xl pl-9 pr-10 py-3 bg-white font-semibold text-slate-700 text-sm appearance-none outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 hover:border-blue-300 transition-all cursor-pointer"
                                                        value={originId || ''}
                                                        onChange={(e) => {
                                                            const id = Number(e.target.value);
                                                            const loc = locations.find(l => l.id === id);
                                                            setOriginId(id);
                                                            setOriginName(loc?.name || '');
                                                            setRouteOptions([]);
                                                            setSelectedRouteIds([]);
                                                        }}
                                                    >
                                                        <option value="">Pilih Kota Asal</option>
                                                        {(() => {
                                                            const originIds = [...new Set(eventRoutes.map((r: any) => r.originId))];
                                                            return locations
                                                                .filter(l => l.region === 'ORIGIN' && originIds.includes(l.id))
                                                                .map(l => <option key={l.id} value={l.id}>{l.name}</option>);
                                                        })()}
                                                    </select>
                                                    <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Kota Tujuan</label>
                                                <div className="relative">
                                                    <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-red-400 pointer-events-none z-10" />
                                                    <select
                                                        className="w-full border border-slate-200 rounded-xl pl-9 pr-10 py-3 bg-white font-semibold text-slate-700 text-sm appearance-none outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 hover:border-blue-300 transition-all cursor-pointer"
                                                        value={destinationId || ''}
                                                        onChange={(e) => {
                                                            setDestinationId(Number(e.target.value));
                                                            setRouteOptions([]);
                                                            setSelectedRouteIds([]);
                                                        }}
                                                    >
                                                        <option value="">Pilih Kota Tujuan</option>
                                                        {(() => {
                                                            const directDestIds = eventRoutes
                                                                .filter((r: any) => !originId || r.originId === originId)
                                                                .map((r: any) => r.destinationId);

                                                            const corridorDestIds: number[] = [];
                                                            if (originId) {
                                                                tripLines.forEach(line => {
                                                                    const originStop = line.stops?.find((s: any) => s.destinationId === originId);
                                                                    if (originStop) {
                                                                        line.stops?.forEach((s: any) => {
                                                                            if (s.stopOrder > originStop.stopOrder) {
                                                                                corridorDestIds.push(s.destinationId);
                                                                            }
                                                                        });
                                                                    }
                                                                });
                                                            }

                                                            const finalDestIds = [...new Set([...directDestIds, ...corridorDestIds])];
                                                            return locations
                                                                .filter(l => l.region !== 'ORIGIN' && finalDestIds.includes(l.id))
                                                                .map(l => <option key={l.id} value={l.id}>{l.name}</option>);
                                                        })()}
                                                    </select>
                                                    <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                </div>
                                            </div>
                                        </div>

                                        {isSearchingRoutes && (
                                            <div className="flex flex-col items-center justify-center py-6 gap-3">
                                                <div className="relative">
                                                    <Loader2 size={32} className="text-blue-600 animate-spin" />
                                                    <Bus size={14} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-blue-400" />
                                                </div>
                                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] animate-pulse">Mencari Rute Terbaik...</p>
                                            </div>
                                        )}
                                    </div>

                                    <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1 md:pr-2 pb-2">
                                        {routeOptions.length > 0 ? (() => {
                                            const primary = routeOptions.filter(r => !r.isAlternative);
                                            const alternatives = routeOptions.filter(r => r.isAlternative);

                                            return (
                                                <>
                                                    {primary.length > 0 && (
                                                        <div className="space-y-3">
                                                            <div className="flex items-center justify-between">
                                                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Rute Pilihan Anda ({primary.length})</p>
                                                                <span className="text-[10px] font-medium text-slate-400 italic">Ditemukan berdasarkan asal & tujuan</span>
                                                            </div>
                                                            {primary.map((option, idx) => renderRouteCard(option, idx))}
                                                        </div>
                                                    )}

                                                    {alternatives.length > 0 && (
                                                        <div className="space-y-3 mt-6">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <div className="h-px flex-1 bg-slate-200" />
                                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Opsi Rute Satu Koridor</p>
                                                                <div className="h-px flex-1 bg-slate-200" />
                                                            </div>
                                                            <p className="text-[9px] text-slate-500 text-center mb-4 italic">Berikut adalah rute lain yang melewati wilayah tujuan Anda:</p>
                                                            {alternatives.map((option, idx) => renderRouteCard(option, idx + primary.length))}
                                                        </div>
                                                    )}
                                                </>
                                            );
                                        })() : !isSearchingRoutes && originId && destinationId && (
                                            <div className="text-center py-10 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200">
                                                <AlertCircle size={24} className="mx-auto text-slate-300 mb-2" />
                                                <p className="text-sm font-bold text-slate-500">Maaf, tidak ada rute aktif yang tersedia untuk rute tersebut.</p>
                                                <p className="text-xs text-slate-400 mt-1">Silakan coba pilih kota asal atau tujuan lain.</p>
                                            </div>
                                        )}
                                    </div>

                                    {errors.tujuan && (
                                        <div className="bg-red-50 border border-red-100 p-3 rounded-xl flex items-start gap-2">
                                            <AlertCircle size={16} className="text-red-500 shrink-0 mt-0.5" />
                                            <p className="text-xs text-red-600 font-medium">{errors.tujuan}</p>
                                        </div>
                                    )}

                                    <div className="flex gap-2.5 pt-3">
                                        <button type="button" onClick={prevStep} className="flex-1 bg-white border border-slate-200 text-slate-600 py-2.5 rounded-lg font-bold text-[10px] uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm flex items-center justify-center gap-2">
                                            <ArrowLeft size={13} /> Kembali
                                        </button>
                                        <button
                                            type="button"
                                            onClick={nextStep}
                                            disabled={!formData.tujuan || selectedRouteIds.length === 0}
                                            className={`flex-[2] font-bold py-2.5 rounded-lg shadow-sm transition-all text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 ${(!formData.tujuan || selectedRouteIds.length === 0)
                                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                                : isWaitingListMode
                                                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-200/50'
                                                    : 'bg-slate-900 hover:bg-black text-white'
                                                }`}
                                        >
                                            {isWaitingListMode ? 'Lanjutkan Daftar Tunggu' : 'Lanjutkan Pendaftaran'}
                                            <ArrowRight size={13} />
                                        </button>
                                    </div>
                                </motion.div>
                            )}

                            {step === 3 && (
                                <motion.div key="step3" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5">
                                    <div className={`pb-3 border-b flex justify-between items-center ${isWaitingListMode ? 'border-amber-100' : 'border-slate-100'}`}>
                                        <div>
                                            <h3 className="text-sm font-bold text-slate-900">Konfirmasi Pendaftaran</h3>
                                            <p className="text-[10px] text-slate-500 mt-0.5">Pastikan seluruh data di bawah sudah benar</p>
                                        </div>
                                        <div className={`px-3 py-1.5 rounded-full border-2 flex items-center gap-2 ${isWaitingListMode ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-blue-50 border-blue-200 text-blue-700'}`}>
                                            <div className={`w-2 h-2 rounded-full animate-pulse ${isWaitingListMode ? 'bg-amber-500' : 'bg-blue-500'}`} />
                                            <p className="text-[9px] font-black uppercase tracking-[0.15em] leading-none">
                                                {isWaitingListMode ? 'Mode: Daftar Tunggu' : 'Mode: Reguler'}
                                            </p>
                                        </div>
                                    </div>

                                    {isWaitingListMode && (
                                        <div className="bg-amber-50 border border-amber-100 p-3 rounded-xl flex items-start gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
                                                <AlertCircle size={16} className="text-amber-600" />
                                            </div>
                                            <div>
                                                <p className="text-[11px] font-bold text-amber-800 uppercase tracking-wide">Pemberitahuan Kuota Penuh</p>
                                                <p className="text-[10px] text-amber-700 leading-relaxed mt-0.5">
                                                    Rute yang Anda pilih saat ini sudah penuh. Pendaftaran Anda akan masuk ke <strong>Daftar Tunggu</strong> dan akan diprioritaskan jika terdapat pembatalan.
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {/* Card 1: Data Identitas */}
                                        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden group hover:border-blue-300 transition-all">
                                            <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110" />
                                            <div className="relative">
                                                <div className="flex items-center gap-2 mb-4">
                                                    <div className="p-2 bg-blue-100/50 rounded-lg text-blue-600">
                                                        <User size={18} />
                                                    </div>
                                                    <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Data Pemudik Utama</h4>
                                                </div>
                                                <div className="space-y-4">
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Nama Lengkap</p>
                                                            <p className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">{formData.nama}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">NIK</p>
                                                            <p className="text-xs font-mono font-medium text-slate-700 bg-slate-50 px-2 py-1 rounded w-fit">{formData.nik}</p>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Tempat, Tanggal Lahir</p>
                                                            <p className="text-xs font-medium text-slate-800">{formData.tempat_lahir}, {formData.tanggal_lahir}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">WhatsApp</p>
                                                            <p className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                                                                <Phone size={10} className="text-green-500" /> {formData.phone}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Jenis Kelamin</p>
                                                        <p className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded w-fit">{formData.jenisKelamin}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Alamat Domisili</p>
                                                        <p className="text-xs text-slate-600 leading-relaxed italic pr-2">{formData.alamat_saat_ini}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Card 2: Tujuan & Keluarga */}
                                        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden group hover:border-indigo-300 transition-all">
                                            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110" />
                                            <div className="relative">
                                                <div className="flex items-center gap-2 mb-4">
                                                    <div className="p-2 bg-indigo-100/50 rounded-lg text-indigo-600">
                                                        <Map size={18} />
                                                    </div>
                                                    <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Tujuan & Perjalanan</h4>
                                                </div>
                                                <div className="space-y-4">
                                                    <div>
                                                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Jalur Mudik Terpilih</p>
                                                        <div className="space-y-2">
                                                            {(() => {
                                                                const selectedRoute = routeOptions.find(r => JSON.stringify(r.segments.map((s: any) => s.id)) === JSON.stringify(selectedRouteIds));
                                                                if (!selectedRoute) return (
                                                                    <div className="flex items-center gap-2 text-indigo-700 bg-indigo-50/50 p-2 rounded-lg border border-indigo-100">
                                                                        <MapPin size={16} />
                                                                        <p className="text-sm font-bold">{formData.tujuan}</p>
                                                                    </div>
                                                                );

                                                                return selectedRoute.segments.map((seg: any, i: number) => (
                                                                    <div key={i} className="flex flex-col gap-1.5 p-3 bg-indigo-50/30 rounded-xl border border-indigo-100">
                                                                        <div className="flex items-center gap-2 text-indigo-700">
                                                                            <span className="text-xs font-bold">{seg.origin.name}</span>
                                                                            <ArrowRight size={10} className="text-indigo-400" />
                                                                            <span className="text-xs font-bold">{seg.destination.name}</span>
                                                                        </div>
                                                                        <div className="flex items-center gap-2">
                                                                            <div className="flex items-center gap-1 text-[9px] font-bold text-indigo-600 bg-white px-2 py-0.5 rounded shadow-sm border border-indigo-50">
                                                                                <Bus size={9} /> {seg.bus?.Armada?.name || seg.bus?.name || "Bus Mudik"}
                                                                            </div>
                                                                            {seg.bus?.nopol && (
                                                                                <span className="text-[9px] font-mono text-indigo-400">{seg.bus.nopol}</span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                ));
                                                            })()}
                                                        </div>
                                                        <p className="text-[10px] text-slate-400 mt-1.5 italic">Pastikan rute yang Anda pilih sudah sesuai.</p>
                                                    </div>

                                                    <div className="pt-2 border-t border-slate-100">
                                                        <div className="flex justify-between items-center mb-2">
                                                            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Total Penumpang</p>
                                                            <span className="text-xs font-bold bg-slate-100 px-2 py-0.5 rounded-full text-slate-700">{passengers.length + 1} Orang</span>
                                                        </div>

                                                        {passengers.length > 0 ? (
                                                            <div className="space-y-2 max-h-[120px] overflow-y-auto pr-1">
                                                                {passengers.map((p, i) => (
                                                                    <div key={i} className="flex justify-between items-center text-xs p-2 bg-slate-50 rounded border border-slate-100">
                                                                        <div className="truncate">
                                                                            <span className="font-bold text-slate-700 block truncate">{p.nama}</span>
                                                                            <span className="text-[10px] text-slate-500">{p.hubungan} · {p.jenisKelamin}</span>
                                                                        </div>
                                                                        <CheckCircle2 size={12} className="text-green-500 shrink-0" />
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <div className="text-center py-3 bg-slate-50 rounded border border-dashed border-slate-200">
                                                                <p className="text-[10px] text-slate-400 italic">Hanya pendaftar utama (Sendiri)</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Pakta Integritas */}
                                    <div className="bg-red-50/30 rounded-xl border border-red-100 p-5 mt-4">
                                        <div className="flex gap-3">
                                            <div className="mt-0.5">
                                                <input
                                                    type="checkbox"
                                                    id="integrityCheck"
                                                    name="syaratOk"
                                                    checked={formData.syaratOk}
                                                    onChange={handleInputChange}
                                                    className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                />
                                            </div>
                                            <label htmlFor="integrityCheck" className="cursor-pointer select-none">
                                                <h4 className="text-sm font-bold text-red-900 uppercase tracking-wide mb-1 flex items-center gap-2">
                                                    Pakta Integritas
                                                </h4>
                                                <p className="text-xs text-slate-700 leading-relaxed text-justify">
                                                    Dengan ini saya menyatakan bahwa seluruh data yang saya inputkan adalah benar,
                                                    sesuai dengan dokumen resmi (KTP/KK), dan dapat dipertanggungjawabkan secara hukum.
                                                    Saya memahami bahwa pemalsuan data dapat mengakibatkan pembatalan pendaftaran.
                                                </p>
                                                <p className="text-[10px] text-slate-500 mt-2 italic flex items-center gap-1">
                                                    <Info size={10} />
                                                    Silakan centang kotak ini untuk mengaktifkan tombol pendaftaran.
                                                </p>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Error Message Display */}
                                    {bookingResult?.success === false && (
                                        <div className="bg-red-50 text-red-600 p-3 rounded-lg text-xs font-semibold border border-red-100 flex items-center gap-2 mb-3">
                                            <AlertCircle size={16} />
                                            {bookingResult.message || "Gagal memproses pendaftaran"}
                                        </div>
                                    )}

                                    <div className="flex flex-col-reverse md:flex-row gap-3 pt-2">
                                        <button
                                            type="button"
                                            onClick={prevStep}
                                            className="w-full md:w-1/3 bg-white border border-slate-200 text-slate-600 py-2.5 rounded-lg font-bold text-[10px] uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm flex items-center justify-center gap-2"
                                        >
                                            <ArrowLeft size={13} /> Kembali
                                        </button>
                                        <button
                                            type="submit"
                                            onClick={handleSubmit}
                                            disabled={!formData.syaratOk || isSubmitting}
                                            className={`w-full md:w-2/3 bg-slate-900 text-white font-bold py-2.5 rounded-lg shadow-sm hover:bg-black transition-all text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 ${(!formData.syaratOk || isSubmitting) ? 'opacity-50 cursor-not-allowed' : ''}`}
                                        >
                                            {isSubmitting ? (
                                                <>
                                                    <Loader2 size={13} className="animate-spin" />
                                                    Memproses...
                                                </>
                                            ) : (
                                                <>
                                                    Daftar Sekarang <ArrowRight size={13} />
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </form>
                </div>
            </div>
        </div>
    );
}
