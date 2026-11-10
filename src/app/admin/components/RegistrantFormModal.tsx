'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save, AlertCircle, Calendar, MapPin, User, Phone, Home, Plus, Trash2, Users, Loader2, Activity, Info, CreditCard, FileText, Image as ImageIcon, Upload } from 'lucide-react';
import { createRegistrantAdmin, updateRegistrantAdmin, getRegistrantDetail } from '@/actions/dashboard';
import { getLocations } from '@/actions/route';
import { useToast } from './ToastProvider';

type RegistrantFormModalProps = {
    registrant?: any;
    onClose: () => void;
    onSuccess: () => void;
};

export default function RegistrantFormModal({ registrant, onClose, onSuccess }: RegistrantFormModalProps) {
    const toast = useToast();
    const isEdit = !!registrant;
    const [isLoading, setIsLoading] = useState(false);
    const [isFetching, setIsFetching] = useState(true); // Always true initially to fetch locations
    const [error, setError] = useState<string | null>(null);
    const [passengers, setPassengers] = useState<any[]>([]);
    const [locations, setLocations] = useState<any[]>([]);
    const [selectedFiles, setSelectedFiles] = useState<{ [key: string]: string }>({});

    // State for main registrant fields
    const [mainData, setMainData] = useState<any>(registrant || {});

    useEffect(() => {
        const fetchInitialData = async () => {
            setIsFetching(true);
            try {
                // Fetch active locations
                const locs = await getLocations();
                setLocations(locs);

                // Fetch full detail if editing
                if (isEdit && registrant.id) {
                    const res = await getRegistrantDetail(registrant.id);
                    if (res) {
                        setMainData(res.main);
                        setPassengers(res.family || []);
                    }
                }
            } catch (err) {
                console.error("Failed to load modal data:", err);
            } finally {
                setIsFetching(false);
            }
        };

        fetchInitialData();
    }, [isEdit, registrant?.id]);

    const formatDate = (date: any) => {
        if (!date) return '';
        const d = new Date(date);
        return d.toISOString().split('T')[0];
    };

    const addPassenger = () => {
        setPassengers([...passengers, { nama: '', nik: '', jenisKelamin: '', hubungan: 'Anak' }]);
    };

    const removePassenger = (index: number) => {
        const newPassengers = [...passengers];
        newPassengers.splice(index, 1);
        setPassengers(newPassengers);
    };

    const updatePassenger = (index: number, field: string, value: string) => {
        const newPassengers = [...passengers];
        newPassengers[index] = { ...newPassengers[index], [field]: value };
        setPassengers(newPassengers);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, key: string) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFiles(prev => ({ ...prev, [key]: file.name }));
        }
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        const formData = new FormData(e.currentTarget);

        // Ensure NIK is included even if it's disabled/readonly by using state or hidden input
        if (isEdit) {
            formData.set('nik', mainData.nik);
        }

        // Add passengers JSON
        formData.append('passengers', JSON.stringify(passengers));

        try {
            let res;
            if (isEdit) {
                res = await updateRegistrantAdmin(mainData.id, formData);
            } else {
                res = await createRegistrantAdmin(formData);
            }

            if (res.success) {
                toast.success(
                    isEdit ? 'Data Berhasil Diperbarui' : 'Pendaftar Berhasil Ditambahkan',
                    isEdit ? `Data ${mainData.nama} berhasil disimpan.` : 'Pendaftar baru berhasil didaftarkan oleh admin.'
                );
                onSuccess();
            } else {
                setError(res.message || 'Terjadi kesalahan.');
                toast.error('Gagal Menyimpan', res.message || 'Terjadi kesalahan.');
            }
        } catch (err) {
            setError('Gagal memproses data.');
            toast.error('Kesalahan Sistem', 'Gagal memproses data.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md overflow-hidden" onClick={onClose}>
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-[40px] w-full max-w-4xl shadow-2xl overflow-hidden relative z-10 flex flex-col max-h-[90vh]"
            >
                {/* Header */}
                <div className="pb-4 border-b border-slate-100 bg-gradient-to-r from-blue-50/50 to-transparent p-6 rounded-t-[40px] flex justify-between items-center relative overflow-hidden">
                    <div className="relative z-10 flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm ${isEdit ? 'bg-indigo-600' : 'bg-blue-600'}`}>
                            <User size={20} className="text-white" />
                        </div>
                        <div>
                            <h3 className="font-bold text-lg text-slate-900 tracking-tight">
                                {isEdit ? 'Koreksi Data Pemudik' : 'Pendaftaran Baru (Admin)'}
                            </h3>
                            <p className="text-[10px] text-slate-500 mt-0.5">Berani Mudik SULTENG 2026</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white border border-transparent hover:border-slate-200 rounded-xl transition-all text-slate-400 hover:text-red-500 active:scale-95 shadow-sm relative z-10">
                        <X size={20} />
                    </button>
                    {/* Decorative blurred blob */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                </div>

                {isFetching ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-24 space-y-4">
                        <div className="relative">
                            <motion.div
                                animate={{ rotate: 360 }}
                                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                                className="w-12 h-12 border-4 border-slate-100 border-t-blue-600 rounded-full"
                            />
                        </div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Sinkronisasi Data...</p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} id="edit-registrant-form" className="flex flex-col flex-1 min-h-0">
                        <div className="flex-1 overflow-y-auto no-scrollbar p-10 space-y-10">
                            {error && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center gap-3"
                                >
                                    <AlertCircle size={18} />
                                    {error}
                                </motion.div>
                            )}

                            {/* Main Info Section */}
                            <div className="space-y-6">
                                <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
                                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                                            <Info size={16} strokeWidth={2} className="text-blue-600" />
                                        </div>
                                        Data Pendaftar Utama
                                    </h4>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    {/* Nama */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                            <User size={12} className="text-blue-600" />
                                            Nama Lengkap (Sesuai KTP)
                                        </label>
                                        <input
                                            name="nama"
                                            required
                                            defaultValue={mainData.nama}
                                            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md placeholder:text-xs"
                                            placeholder="Ex: Ahmad Jabarani"
                                        />
                                    </div>

                                    {/* NIK */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                            <CreditCard size={12} className="text-blue-600" />
                                            NIK (Nomor Induk Kependudukan)
                                        </label>
                                        <input
                                            name="nik"
                                            readOnly={isEdit}
                                            required
                                            defaultValue={mainData.nik}
                                            maxLength={16}
                                            className={`w-full px-4 py-2.5 rounded-lg border text-sm font-medium focus:ring-2 focus:ring-blue-500/20 outline-none transition-all shadow-sm hover:shadow-md placeholder:text-xs ${isEdit ? 'bg-slate-100 text-slate-500 cursor-not-allowed border-slate-200' : 'border-slate-200 bg-white focus:border-blue-500'}`}
                                            placeholder="16 Digit NIK"
                                        />
                                    </div>

                                    {/* Tempat Lahir */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                            <Home size={12} className="text-blue-600" />
                                            Tempat Lahir
                                        </label>
                                        <input
                                            name="tempat_lahir"
                                            required
                                            defaultValue={mainData.tempat_lahir}
                                            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md placeholder:text-xs"
                                            placeholder="Kota/Kabupaten"
                                        />
                                    </div>

                                    {/* Tanggal Lahir */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                            <Calendar size={12} className="text-blue-600" />
                                            Tanggal Lahir
                                        </label>
                                        <input
                                            type="date"
                                            name="tanggal_lahir"
                                            required
                                            defaultValue={formatDate(mainData.tanggal_lahir)}
                                            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md"
                                        />
                                    </div>

                                    {/* WhatsApp */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                            <Phone size={12} className="text-blue-600" />
                                            Nomor WhatsApp Aktif
                                        </label>
                                        <input
                                            type="tel"
                                            name="phone"
                                            required
                                            defaultValue={mainData.phone}
                                            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md placeholder:text-xs"
                                            placeholder="08..."
                                            maxLength={13}
                                        />
                                    </div>

                                    {/* Jenis Kelamin */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                            <Activity size={12} className="text-blue-600" />
                                            Jenis Kelamin
                                        </label>
                                        <select
                                            name="jenisKelamin"
                                            required
                                            defaultValue={mainData.jenisKelamin}
                                            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md cursor-pointer"
                                        >
                                            <option value="" disabled>Pilih Jenis Kelamin</option>
                                            <option value="Laki-laki">Laki-laki</option>
                                            <option value="Perempuan">Perempuan</option>
                                        </select>
                                    </div>

                                    {/* Asal */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                            <MapPin size={12} className="text-blue-600" />
                                            Asal Mudik
                                        </label>
                                        <select
                                            name="asal"
                                            required
                                            defaultValue={mainData.asal}
                                            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md cursor-pointer"
                                        >
                                            <option value="" disabled>Pilih Asal Mudik</option>
                                            {locations.filter(l => l.region === 'ORIGIN').map(loc => (
                                                <option key={loc.id} value={loc.name}>{loc.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Tujuan */}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                            <MapPin size={12} className="text-red-400" />
                                            Tujuan Mudik
                                        </label>
                                        <select
                                            name="tujuan"
                                            required
                                            defaultValue={mainData.tujuan}
                                            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none shadow-sm hover:shadow-md cursor-pointer"
                                        >
                                            <option value="" disabled>Pilih Tujuan Mudik</option>
                                            {locations.filter(l => l.region !== 'ORIGIN').map(loc => (
                                                <option key={loc.id} value={loc.name}>{loc.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Status - Only if Edit */}
                                    {isEdit && (
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Status Pendaftaran</label>
                                            <select
                                                name="status"
                                                defaultValue={mainData.status}
                                                className={`w-full px-4 py-3.5 border rounded-2xl font-bold text-sm focus:outline-none transition-all cursor-pointer appearance-none ${mainData.status === 'Approved' ? 'bg-green-50 border-green-200 text-green-700' :
                                                    mainData.status === 'Rejected' ? 'bg-red-50 border-red-200 text-red-700' :
                                                        'bg-amber-50 border-amber-200 text-amber-700'
                                                    }`}
                                            >
                                                <option value="Pending">🟡 Pending / Menunggu</option>
                                                <option value="Approved">🟢 Approved / Disetujui</option>
                                                <option value="Rejected">🔴 Rejected / Ditolak</option>
                                            </select>
                                        </div>
                                    )}
                                </div>

                                {/* Alamat */}
                                <div className="space-y-1.5 pt-2">
                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                        <Home size={12} className="text-blue-600" />
                                        Alamat Domisili Saat Ini
                                    </label>
                                    <textarea
                                        name="alamat_saat_ini"
                                        required
                                        defaultValue={mainData.alamat_saat_ini}
                                        rows={3}
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-xs resize-none shadow-sm h-[80px]"
                                        placeholder="Tuliskan alamat lengkap..."
                                    />
                                </div>

                                {/* Dokumen Utama */}
                                <div className="md:col-span-2 space-y-1.5 pt-2">
                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                        <Upload size={12} className="text-blue-600" />
                                        Upload KTP Baru {mainData.ktpUrl && <span className="text-slate-400 lowercase">(opsional - ganti lama)</span>}
                                    </label>
                                    <label className="flex items-center justify-between h-[42px] px-4 rounded-lg border border-dashed border-slate-300 bg-slate-50/50 hover:bg-white cursor-pointer transition-all">
                                        <div className="flex items-center gap-3 truncate">
                                            <Upload size={14} className="shrink-0 text-slate-400" />
                                            <span className={`text-xs font-medium truncate ${selectedFiles['ktp'] ? 'text-blue-600 font-bold' : 'text-slate-500'}`}>
                                                {selectedFiles['ktp'] || 'Pilih foto KTP baru'}
                                            </span>
                                        </div>
                                        <input
                                            type="file"
                                            name="ktpFile"
                                            accept="image/jpeg,image/png,application/pdf"
                                            className="hidden"
                                            onChange={(e) => handleFileChange(e, 'ktp')}
                                        />
                                    </label>
                                </div>

                                <div className="md:col-span-2 space-y-1.5">
                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                                        <Upload size={12} className="text-slate-500" />
                                        Upload KK Baru {mainData.kkUrl && <span className="text-slate-400 lowercase">(opsional - ganti lama)</span>}
                                    </label>
                                    <label className="flex items-center justify-between h-[42px] px-4 rounded-lg border border-dashed border-slate-300 bg-slate-50/50 hover:bg-white cursor-pointer transition-all">
                                        <div className="flex items-center gap-3 truncate">
                                            <Upload size={14} className="shrink-0 text-slate-400" />
                                            <span className={`text-xs font-medium truncate ${selectedFiles['kk'] ? 'text-blue-600 font-bold' : 'text-slate-500'}`}>
                                                {selectedFiles['kk'] || 'Pilih foto KK baru'}
                                            </span>
                                        </div>
                                        <input
                                            type="file"
                                            name="kkFile"
                                            accept="image/jpeg,image/png,application/pdf"
                                            className="hidden"
                                            onChange={(e) => handleFileChange(e, 'kk')}
                                        />
                                    </label>
                                </div>
                            </div>

                            {/* Family Section */}
                            <div className="space-y-4 pt-4 border-t border-slate-100">
                                <div className="flex justify-between items-center mb-3">
                                    <div>
                                        <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                                            <Users size={13} className="text-blue-600" />
                                            Anggota Keluarga ({passengers.length}/4)
                                        </h4>
                                        <p className="text-[10px] text-slate-500">Keluarga inti yang ikut mudik</p>
                                    </div>
                                    {passengers.length < 4 && (
                                        <button
                                            type="button"
                                            onClick={addPassenger}
                                            className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white border border-blue-100 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm"
                                        >
                                            <Plus size={11} />
                                            Tambah
                                        </button>
                                    )}
                                </div>

                                {passengers.length === 0 ? (
                                    <div className="py-8 flex flex-col items-center justify-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                                        <Users size={24} className="text-slate-300 mb-2" />
                                        <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Belum ada anggota keluarga</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        <AnimatePresence>
                                            {passengers.map((p, index) => (
                                                <motion.div
                                                    key={p.id || `new-${index}`}
                                                    initial={{ opacity: 0, y: -10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, scale: 0.95 }}
                                                    className="p-5 bg-white border border-slate-200 rounded-xl relative group hover:shadow-md transition-all"
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => removePassenger(index)}
                                                        className="absolute top-3 right-3 p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                                    >
                                                        <X size={16} strokeWidth={2.5} />
                                                    </button>

                                                    <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                                                        <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center">
                                                            <User size={14} className="text-blue-600" />
                                                        </div>
                                                        <h4 className="text-xs font-black text-slate-700 uppercase tracking-wide">Anggota Keluarga #{index + 1}</h4>
                                                    </div>

                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        <div className="space-y-1.5">
                                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nama Lengkap</label>
                                                            <input
                                                                value={p.nama}
                                                                onChange={(e) => updatePassenger(index, 'nama', e.target.value)}
                                                                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-xs"
                                                                placeholder="Nama Anggota"
                                                                required
                                                            />
                                                        </div>
                                                        <div className="space-y-1.5">
                                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">NIK (16 Digit)</label>
                                                            <input
                                                                value={p.nik}
                                                                readOnly={!!p.id}
                                                                onChange={(e) => updatePassenger(index, 'nik', e.target.value)}
                                                                className={`w-full px-3 py-2.5 rounded-lg border text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-xs ${p.id ? 'bg-slate-100 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                                                                placeholder="Nomor Induk Kependudukan"
                                                                required
                                                                maxLength={16}
                                                            />
                                                        </div>
                                                        <div className="space-y-1.5">
                                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jenis Kelamin</label>
                                                            <select
                                                                value={p.jenisKelamin}
                                                                onChange={(e) => updatePassenger(index, 'jenisKelamin', e.target.value)}
                                                                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all cursor-pointer"
                                                                required
                                                            >
                                                                <option value="" disabled>Pilih</option>
                                                                <option value="Laki-laki">Laki-laki</option>
                                                                <option value="Perempuan">Perempuan</option>
                                                            </select>
                                                        </div>
                                                        <div className="space-y-1.5">
                                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Hubungan</label>
                                                            <select
                                                                value={p.hubungan}
                                                                onChange={(e) => updatePassenger(index, 'hubungan', e.target.value)}
                                                                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all cursor-pointer"
                                                            >
                                                                <option value="Istri">Istri</option>
                                                                <option value="Suami">Suami</option>
                                                                <option value="Anak">Anak</option>
                                                                <option value="Orang Tua">Orang Tua</option>
                                                                <option value="Kerabat">Kerabat</option>
                                                                <option value="Lainnya">Lainnya</option>
                                                            </select>
                                                        </div>
                                                        <div className="space-y-1.5 md:col-span-2 mt-2 pt-2">
                                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                                                Upload KTP Anggota {p.id && <span className="text-slate-400 lowercase">(Opsional: Ganti KTP)</span>}
                                                            </label>
                                                            <label className="flex items-center justify-between h-[42px] px-4 rounded-lg border border-dashed border-slate-300 bg-slate-50/50 hover:bg-white cursor-pointer transition-all">
                                                                <div className="flex items-center gap-3 truncate">
                                                                    <Upload size={14} className="shrink-0 text-slate-400" />
                                                                    <span className={`text-xs font-medium truncate ${selectedFiles[`pax_${index}`] ? 'text-blue-600 font-bold' : 'text-slate-500'}`}>
                                                                        {selectedFiles[`pax_${index}`] || 'Pilih file foto'}
                                                                    </span>
                                                                </div>
                                                                <input
                                                                    type="file"
                                                                    name={`pax_${index}_ktpFile`}
                                                                    accept="image/jpeg,image/png,application/pdf"
                                                                    className="hidden"
                                                                    onChange={(e) => handleFileChange(e, `pax_${index}`)}
                                                                />
                                                            </label>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            ))}
                                        </AnimatePresence>
                                    </div>
                                )}
                            </div>
                        </div>


                        {/* Footer Actions */}
                        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex gap-3 mt-auto">
                            <button
                                type="button"
                                onClick={onClose}
                                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 text-slate-600 font-bold text-[10px] uppercase tracking-widest hover:bg-slate-100 transition-all flex justify-center items-center"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={isLoading || isFetching}
                                className="flex-[2] py-2.5 bg-slate-900 text-white rounded-lg font-bold text-[10px] uppercase tracking-widest hover:bg-black transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                            >
                                {isLoading ? (
                                    <Loader2 className="animate-spin" size={14} />
                                ) : (
                                    <>
                                        <Save size={14} />
                                        {isEdit ? 'Simpan' : 'Daftar'}
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </motion.div>
        </div >
    );
}
