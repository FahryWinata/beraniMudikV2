'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
    Image as ImageIcon,
    Upload,
    RotateCcw,
    CheckCircle2,
    Loader2,
    Sparkles,
    Eye,
    Info,
} from 'lucide-react';
import { getHeroImageConfig, uploadHeroImage, resetHeroImage } from '@/actions/site-config';
import { useToast } from '../components/ToastProvider';

export default function TampilanPage() {
    const toast = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [currentImageUrl, setCurrentImageUrl] = useState<string>('/pimpinan.jpeg');
    const [activeEventName, setActiveEventName] = useState<string>('Memuat...');
    const [isCustom, setIsCustom] = useState<boolean>(false);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [isResetting, setIsResetting] = useState<boolean>(false);

    const loadConfig = async () => {
        setIsLoading(true);
        try {
            const config = await getHeroImageConfig();
            setCurrentImageUrl(config.heroImageUrl);
            setIsCustom(config.isCustom);
            setActiveEventName(config.activeEventName);
        } catch (err) {
            console.error('Failed to load hero config:', err);
            toast.error('Gagal Memuat', 'Tidak dapat mengambil konfigurasi gambar hero.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadConfig();
    }, []);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            toast.error('Format Tidak Didukung', 'Gunakan gambar berformat JPG, PNG, atau WEBP.');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast.error('Ukuran Terlalu Besar', 'Ukuran file gambar maksimal 5 MB.');
            return;
        }

        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setSelectedFile(file);
        setPreviewUrl(URL.createObjectURL(file));
    };

    const handleCancelSelection = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setSelectedFile(null);
        setPreviewUrl(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSave = async () => {
        if (!selectedFile) {
            toast.error('Pilih Gambar', 'Silakan pilih gambar baru terlebih dahulu.');
            return;
        }

        setIsSaving(true);
        try {
            const formData = new FormData();
            formData.append('heroImage', selectedFile);

            const res = await uploadHeroImage(formData);
            if (res.success) {
                setCurrentImageUrl(res.heroImageUrl || '/pimpinan.jpeg');
                setIsCustom(true);
                handleCancelSelection();
                toast.success('Berhasil Disimpan', res.message || 'Gambar Hero Section berhasil diperbarui.');
            } else {
                toast.error('Gagal Menyimpan', res.message || 'Terjadi kesalahan saat mengunggah gambar.');
            }
        } catch (err: any) {
            toast.error('Error', err.message || 'Gagal mengunggah gambar.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleReset = async () => {
        setIsResetting(true);
        try {
            const res = await resetHeroImage();
            if (res.success) {
                setCurrentImageUrl(res.heroImageUrl || '/pimpinan.jpeg');
                setIsCustom(false);
                handleCancelSelection();
                toast.success('Reset Berhasil', res.message || 'Gambar dikembalikan ke default.');
            } else {
                toast.error('Gagal Reset', res.message || 'Tidak dapat mereset gambar.');
            }
        } catch (err: any) {
            toast.error('Error', err.message || 'Gagal mereset gambar.');
        } finally {
            setIsResetting(false);
        }
    };

    const displayedImage = previewUrl || currentImageUrl;

    return (
        <div className="space-y-8">
            {/* Page Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Tampilan Beranda</h1>
                    <p className="text-slate-500 font-medium">
                        Kelola gambar banner utama (Hero Section) yang tampil di halaman depan publik.
                    </p>
                </div>
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-xl border border-blue-100 text-xs font-bold">
                    <Sparkles size={15} />
                    <span>Event Aktif: {activeEventName}</span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Column: Live Preview */}
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 md:p-8 space-y-5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                <Eye size={18} />
                            </div>
                            <div>
                                <h2 className="text-base font-black text-slate-900">Pratinjau Hero Section</h2>
                                <p className="text-xs text-slate-500 font-medium">
                                    {previewUrl ? 'Menampilkan gambar baru yang dipilih (belum disimpan)' : isCustom ? 'Menggunakan gambar kustom saat ini' : 'Menggunakan gambar bawaan (default)'}
                                </p>
                            </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${previewUrl ? 'bg-amber-100 text-amber-700' : isCustom ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                            {previewUrl ? 'Preview Baru' : isCustom ? 'Kustom Aktif' : 'Default'}
                        </span>
                    </div>

                    {isLoading ? (
                        <div className="aspect-[21/9] rounded-[24px] bg-slate-100 animate-pulse flex items-center justify-center">
                            <Loader2 className="animate-spin text-slate-400" size={28} />
                        </div>
                    ) : (
                        <div className="space-y-5">
                            <div className="relative aspect-[16/9] md:aspect-[21/9] rounded-[24px] overflow-hidden shadow-lg border border-slate-200 bg-slate-100">
                                <img
                                    src={displayedImage}
                                    alt="Preview Hero Section"
                                    className="w-full h-full object-cover"
                                />
                            </div>

                            <div className="text-center py-3 px-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <p className="text-xs font-black text-amber-600 uppercase tracking-widest">Mudik Aman, Berbagi Harapan</p>
                                <p className="text-xl font-black italic text-blue-950 mt-1">
                                    BERANI <span className="text-amber-500 not-italic">MUDIK GRATIS</span>
                                </p>
                                <p className="text-xs font-bold text-blue-800/70 uppercase tracking-widest mt-1">
                                    {activeEventName}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Right Column: Upload Controls */}
                <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 md:p-8 flex flex-col justify-between space-y-6">
                    <div className="space-y-5">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                                <ImageIcon size={18} />
                            </div>
                            <div>
                                <h2 className="text-base font-black text-slate-900">Unggah Gambar Baru</h2>
                                <p className="text-xs text-slate-500 font-medium">Ganti foto banner utama di halaman publik.</p>
                            </div>
                        </div>

                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="border-2 border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 rounded-2xl p-8 text-center cursor-pointer transition-all group"
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleFileSelect}
                                className="hidden"
                            />
                            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 group-hover:scale-110 transition-transform flex items-center justify-center mx-auto mb-3">
                                <Upload size={22} />
                            </div>
                            <p className="text-sm font-bold text-slate-800">
                                {selectedFile ? selectedFile.name : 'Klik untuk memilih gambar'}
                            </p>
                            <p className="text-xs text-slate-400 font-medium mt-1">
                                Format: JPG, PNG, WEBP • Maksimal 5 MB
                            </p>
                            {selectedFile && (
                                <p className="text-xs font-bold text-emerald-600 mt-2">
                                    Ukuran: {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                                </p>
                            )}
                        </div>

                        <div className="flex items-start gap-2.5 p-4 bg-blue-50/60 rounded-2xl border border-blue-100 text-xs text-blue-800 font-medium leading-relaxed">
                            <Info size={16} className="shrink-0 mt-0.5 text-blue-600" />
                            <span>
                                Disarankan menggunakan gambar lanskap (rasio lebar <strong>21:9</strong> atau <strong>16:9</strong>, misal 1920×820 px) agar hasil tampilan di halaman utama tidak terpotong.
                            </span>
                        </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={!selectedFile || isSaving || isResetting}
                            className="w-full py-3.5 px-5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-blue-600/20 disabled:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                        >
                            {isSaving ? (
                                <>
                                    <Loader2 size={16} className="animate-spin" />
                                    <span>Menyimpan Gambar...</span>
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 size={16} />
                                    <span>Simpan Gambar Hero</span>
                                </>
                            )}
                        </button>

                        {selectedFile && (
                            <button
                                type="button"
                                onClick={handleCancelSelection}
                                disabled={isSaving}
                                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                            >
                                Batal Pilih
                            </button>
                        )}

                        {isCustom && (
                            <button
                                type="button"
                                onClick={handleReset}
                                disabled={isResetting || isSaving}
                                className="w-full py-3 px-4 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs uppercase tracking-wider rounded-xl border border-rose-100 transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                                {isResetting ? (
                                    <>
                                        <Loader2 size={15} className="animate-spin" />
                                        <span>Mereset...</span>
                                    </>
                                ) : (
                                    <>
                                        <RotateCcw size={15} />
                                        <span>Kembalikan ke Gambar Default</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
