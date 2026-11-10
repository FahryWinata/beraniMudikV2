'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
    Download, 
    Upload, 
    Database, 
    Calendar, 
    FileArchive, 
    CheckCircle2, 
    AlertCircle, 
    ShieldCheck, 
    HardDrive, 
    RefreshCw, 
    Layers, 
    Users, 
    Bus, 
    MapPin, 
    FileText, 
    Check,
    Loader2
} from 'lucide-react';
import { getEventsAdmin } from '@/actions/quota';
import { useToast } from '../components/ToastProvider';

export default function PengaturanPage() {
    const toast = useToast();
    const [events, setEvents] = useState<any[]>([]);
    const [isLoadingEvents, setIsLoadingEvents] = useState(false);

    // Export State
    const [selectedExportEventId, setSelectedExportEventId] = useState<number | ''>('');
    const [isExporting, setIsExporting] = useState(false);

    // Import State
    const [importFile, setImportFile] = useState<File | null>(null);
    const [importKtp, setImportKtp] = useState(true);
    const [importKk, setImportKk] = useState(true);
    const [customEventName, setCustomEventName] = useState('');
    const [isImporting, setIsImporting] = useState(false);
    const [importResult, setImportResult] = useState<any | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const loadEvents = async () => {
        setIsLoadingEvents(true);
        try {
            const data = await getEventsAdmin();
            setEvents(data);
            if (data.length > 0 && !selectedExportEventId) {
                // Default to active event, or the first event
                const active = data.find((e: any) => e.isActive) || data[0];
                setSelectedExportEventId(active.id);
            }
        } catch (e) {
            console.error('Failed to load events:', e);
        } finally {
            setIsLoadingEvents(false);
        }
    };

    useEffect(() => {
        loadEvents();
    }, []);

    const selectedExportEvent = events.find((e) => e.id === Number(selectedExportEventId));

    const handleExport = async () => {
        if (!selectedExportEventId) {
            toast.error('Pilih Event', 'Silakan pilih event yang ingin diekspor terlebih dahulu.');
            return;
        }

        setIsExporting(true);
        try {
            const res = await fetch(`/api/admin/event-session/export?eventId=${selectedExportEventId}`);
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.message || 'Gagal mengekspor sesi event.');
            }

            const blob = await res.blob();
            const disposition = res.headers.get('content-disposition');
            let filename = `PAKET_EVENT_${selectedExportEventId}.zip`;
            if (disposition && disposition.includes('filename=')) {
                filename = disposition.split('filename=')[1].replace(/["']/g, '');
            }

            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(downloadUrl);

            toast.success('Ekspor Berhasil', `Paket event "${selectedExportEvent?.name}" telah berhasil diunduh.`);
        } catch (err: any) {
            console.error(err);
            toast.error('Ekspor Gagal', err.message || 'Terjadi kesalahan saat mengekspor event.');
        } finally {
            setIsExporting(false);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const f = e.target.files[0];
            if (!f.name.toLowerCase().endsWith('.zip')) {
                toast.error('Format Tidak Sesuai', 'Harap pilih berkas arsip dengan ekstensi .zip.');
                return;
            }
            setImportFile(f);
            setImportResult(null);
        }
    };

    const handleImport = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!importFile) {
            toast.error('Pilih Berkas', 'Silakan unggah berkas paket .zip terlebih dahulu.');
            return;
        }

        setIsImporting(true);
        setImportResult(null);

        try {
            const formData = new FormData();
            formData.append('file', importFile);
            formData.append('importKtp', importKtp ? 'true' : 'false');
            formData.append('importKk', importKk ? 'true' : 'false');
            if (customEventName.trim()) {
                formData.append('name', customEventName.trim());
            }

            const res = await fetch('/api/admin/event-session/import', {
                method: 'POST',
                body: formData
            });

            const result = await res.json();
            if (!res.ok || !result.success) {
                throw new Error(result.message || 'Gagal mengimpor sesi event.');
            }

            setImportResult(result.data);
            toast.success('Impor Berhasil', result.message);
            setImportFile(null);
            setCustomEventName('');
            if (fileInputRef.current) fileInputRef.current.value = '';
            loadEvents();
        } catch (err: any) {
            console.error(err);
            toast.error('Impor Gagal', err.message || 'Terjadi kesalahan saat memproses arsip event.');
        } finally {
            setIsImporting(false);
        }
    };

    return (
        <div className="space-y-8 pb-12">
            {/* Page Header */}
            <div>
                <h1 className="text-3xl font-black text-slate-900 tracking-tight">Pengaturan & Cadangan Sesi Event</h1>
                <p className="text-slate-500 font-medium mt-1">
                    Kelola ekspor dan impor sesi mudik, arsip pendaftar, serta sinkronisasi berkas dokumen fisik (KTP/KK).
                </p>
            </div>

            {/* Architecture Banner */}
            <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-blue-950/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-200 text-xs font-bold border border-blue-400/20">
                        <ShieldCheck size={14} className="text-blue-300" />
                        <span>Isolasi Sesi Aman & Multi-Event</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                        Sistem Ekspor & Impor Berbasis Sesi Mandiri
                    </h2>
                    <p className="text-blue-100/80 text-xs sm:text-sm leading-relaxed">
                        Setiap paket ekspor mengemas konfigurasi rute, unit bus, pendaftar, dan berkas foto KTP & KK dalam satu arsip ZIP. Proses impor bersifat non-destruktif: tidak menimpa event yang sedang aktif dan mengecualikan akun login demi keamanan sistem.
                    </p>
                </div>
                <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-4 flex items-center gap-4 min-w-[220px]">
                    <div className="p-3 bg-white/20 rounded-xl text-white">
                        <HardDrive size={24} />
                    </div>
                    <div>
                        <div className="text-[10px] font-black uppercase tracking-wider text-blue-200">Total Sesi Terdaftar</div>
                        <div className="text-2xl font-black text-white">{events.length} Event</div>
                    </div>
                </div>
            </div>

            {/* Grid 2 Kolom: Ekspor & Impor */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* 1. KARTU EKSPOR */}
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col justify-between">
                    <div className="space-y-6">
                        <div className="flex items-center gap-3">
                            <div className="p-3 rounded-2xl bg-blue-50 text-blue-600">
                                <Download size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-slate-900">Ekspor Paket Sesi Event</h3>
                                <p className="text-xs text-slate-500 font-medium">Unduh database lengkap beserta foto KTP & KK ke format .ZIP.</p>
                            </div>
                        </div>

                        {/* Select Event */}
                        <div className="space-y-2">
                            <label className="block text-xs font-black text-slate-500 uppercase tracking-wider">
                                Pilih Sesi Event yang Ingin Diekspor
                            </label>
                            {isLoadingEvents ? (
                                <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-400 font-medium animate-pulse">
                                    Memuat daftar event...
                                </div>
                            ) : events.length === 0 ? (
                                <div className="p-4 bg-amber-50 rounded-xl text-xs text-amber-700 font-medium border border-amber-200">
                                    Belum ada data event di sistem.
                                </div>
                            ) : (
                                <select
                                    value={selectedExportEventId}
                                    onChange={(e) => setSelectedExportEventId(Number(e.target.value))}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all"
                                >
                                    {events.map((ev) => (
                                        <option key={ev.id} value={ev.id}>
                                            {ev.name} {ev.isActive ? '• (SEDANG AKTIF)' : ''}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {/* Event Stats Preview */}
                        {selectedExportEvent && (
                            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-3">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Ringkasan Data Sesi</span>
                                    {selectedExportEvent.isActive ? (
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px]">
                                            Event Aktif
                                        </span>
                                    ) : (
                                        <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 font-black text-[10px]">
                                            Nonaktif
                                        </span>
                                    )}
                                </div>

                                <div className="grid grid-cols-3 gap-2 pt-1">
                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm text-center">
                                        <div className="flex justify-center mb-1 text-blue-600"><MapPin size={16} /></div>
                                        <div className="text-base font-black text-slate-900">
                                            {selectedExportEvent._count?.destinations || selectedExportEvent.destinations?.length || 0}
                                        </div>
                                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lokasi</div>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm text-center">
                                        <div className="flex justify-center mb-1 text-indigo-600"><Bus size={16} /></div>
                                        <div className="text-base font-black text-slate-900">
                                            {selectedExportEvent._count?.routes || 0}
                                        </div>
                                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Rute & Bus</div>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm text-center">
                                        <div className="flex justify-center mb-1 text-emerald-600"><Users size={16} /></div>
                                        <div className="text-base font-black text-slate-900">
                                            {selectedExportEvent._count?.registrants || 0}
                                        </div>
                                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pemudik</div>
                                    </div>
                                </div>

                                <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5 pt-1">
                                    <Calendar size={13} className="text-slate-400" />
                                    <span>
                                        Periode: {new Date(selectedExportEvent.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} s/d {new Date(selectedExportEvent.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Security Notice */}
                        <div className="p-3.5 bg-amber-50/80 border border-amber-200/60 rounded-2xl flex items-start gap-2.5">
                            <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                            <div className="text-xs text-amber-800 leading-relaxed font-medium">
                                <span className="font-bold">Privasi Akun:</span> Data akun login petugas posko daerah dan dukcapil tidak disertakan dalam arsip ekspor untuk menjaga keamanan kredensial sistem.
                            </div>
                        </div>
                    </div>

                    {/* Download Button */}
                    <div className="pt-6">
                        <button
                            type="button"
                            onClick={handleExport}
                            disabled={isExporting || !selectedExportEventId}
                            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-blue-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed text-sm"
                        >
                            {isExporting ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    <span>Mengemas Berkas Arsip .ZIP...</span>
                                </>
                            ) : (
                                <>
                                    <Download size={18} />
                                    <span>Unduh Paket Arsip Event (.ZIP)</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* 2. KARTU IMPOR */}
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col justify-between">
                    <form onSubmit={handleImport} className="space-y-6">
                        <div className="flex items-center gap-3">
                            <div className="p-3 rounded-2xl bg-indigo-50 text-indigo-600">
                                <Upload size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-slate-900">Impor Paket Sesi Event</h3>
                                <p className="text-xs text-slate-500 font-medium">Pulihkan atau muat sesi event baru dari berkas arsip .ZIP.</p>
                            </div>
                        </div>

                        {/* File Upload Zone */}
                        <div className="space-y-2">
                            <label className="block text-xs font-black text-slate-500 uppercase tracking-wider">
                                Unggah Berkas Paket Event (.ZIP)
                            </label>
                            <div 
                                onClick={() => fileInputRef.current?.click()}
                                className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                                    importFile ? 'border-blue-400 bg-blue-50/50' : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50/50'
                                }`}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".zip"
                                    onChange={handleFileChange}
                                    className="hidden"
                                />
                                <div className="flex flex-col items-center gap-2">
                                    <div className={`p-3 rounded-2xl ${importFile ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
                                        <FileArchive size={28} />
                                    </div>
                                    {importFile ? (
                                        <div>
                                            <p className="text-sm font-black text-slate-900">{importFile.name}</p>
                                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                                {(importFile.size / (1024 * 1024)).toFixed(2)} MB • Klik untuk ganti berkas
                                            </p>
                                        </div>
                                    ) : (
                                        <div>
                                            <p className="text-sm font-bold text-slate-700">Pilih atau seret berkas .ZIP ke sini</p>
                                            <p className="text-xs text-slate-400 font-medium mt-0.5">Mendukung berkas ekspor sistem Berani Mudik</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Optional Custom Event Name */}
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                Nama Event Baru (Opsional)
                            </label>
                            <input
                                type="text"
                                value={customEventName}
                                onChange={(e) => setCustomEventName(e.target.value)}
                                placeholder="Biarkan kosong untuk memakai nama bawaan di arsip"
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                            />
                        </div>

                        {/* Checkbox Options KTP & KK */}
                        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3">
                            <span className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                                Pilihan Ekstraksi Dokumen
                            </span>
                            
                            <label className="flex items-start gap-3 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={importKtp}
                                    onChange={(e) => setImportKtp(e.target.checked)}
                                    className="mt-0.5 w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                                />
                                <div>
                                    <span className="block text-xs font-bold text-slate-800">
                                        Ekstrak & Pulihkan Berkas KTP Fisik
                                    </span>
                                    <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                                        Ekstrak berkas gambar foto KTP pemudik dari dalam zip ke direktori server.
                                    </span>
                                </div>
                            </label>

                            <label className="flex items-start gap-3 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={importKk}
                                    onChange={(e) => setImportKk(e.target.checked)}
                                    className="mt-0.5 w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                                />
                                <div>
                                    <span className="block text-xs font-bold text-slate-800">
                                        Ekstrak & Pulihkan Berkas Kartu Keluarga (KK) Fisik
                                    </span>
                                    <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                                        Ekstrak berkas gambar foto KK pemudik dari dalam zip ke direktori server.
                                    </span>
                                </div>
                            </label>

                            <p className="text-[11px] text-slate-500 bg-white p-2.5 rounded-xl border border-slate-200/60 font-medium leading-relaxed">
                                💡 <strong>Tips:</strong> Jika Anda hanya ingin memuat data registrasi pemudik tanpa mengunggah berkas gambar yang besar, matikan kedua centang di atas untuk proses impor kilat.
                            </p>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={isImporting || !importFile}
                            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed text-sm"
                        >
                            {isImporting ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    <span>Mengekstrak & Memulihkan Database...</span>
                                </>
                            ) : (
                                <>
                                    <Upload size={18} />
                                    <span>Proses & Buat Sesi Event Baru</span>
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </div>

            {/* Hasil Impor Report Banner (Jika baru saja berhasil impor) */}
            {importResult && (
                <div className="bg-emerald-50 border-2 border-emerald-200 rounded-3xl p-6 sm:p-8 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-emerald-600 text-white rounded-xl">
                            <CheckCircle2 size={24} />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-emerald-950">
                                Sesi Event Berhasil Dipulihkan!
                            </h3>
                            <p className="text-xs text-emerald-700 font-medium">
                                Event baru <strong>"{importResult.eventName}"</strong> telah tersimpan rapi sebagai sesi independen.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                        <div className="bg-white p-3.5 rounded-2xl border border-emerald-100 text-center">
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider text-[10px]">Lokasi Tujuan</div>
                            <div className="text-xl font-black text-slate-900 mt-1">{importResult.destinationsCount}</div>
                        </div>
                        <div className="bg-white p-3.5 rounded-2xl border border-emerald-100 text-center">
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider text-[10px]">Rute & Bus</div>
                            <div className="text-xl font-black text-slate-900 mt-1">{importResult.routesCount}</div>
                        </div>
                        <div className="bg-white p-3.5 rounded-2xl border border-emerald-100 text-center">
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider text-[10px]">Total Pemudik</div>
                            <div className="text-xl font-black text-slate-900 mt-1">{importResult.registrantsCount}</div>
                        </div>
                        <div className="bg-white p-3.5 rounded-2xl border border-emerald-100 text-center">
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider text-[10px]">Berkas KTP</div>
                            <div className="text-xl font-black text-emerald-600 mt-1">{importResult.ktpExtractedCount} file</div>
                        </div>
                        <div className="bg-white p-3.5 rounded-2xl border border-emerald-100 text-center col-span-2 sm:col-span-1">
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider text-[10px]">Berkas KK</div>
                            <div className="text-xl font-black text-emerald-600 mt-1">{importResult.kkExtractedCount} file</div>
                        </div>
                    </div>

                    <p className="text-xs text-emerald-800 font-medium leading-relaxed bg-white/60 p-3 rounded-xl border border-emerald-100/60">
                        📌 <strong>Status:</strong> Event ini disimpan dalam status <strong>Nonaktif</strong>. Anda dapat memeriksanya di menu <strong>Manajemen Event</strong> dan mengaktifkannya kapan saja.
                    </p>
                </div>
            )}

            {/* Server Storage Info Card */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
                        <Database size={20} />
                    </div>
                    <div>
                        <h4 className="text-base font-black text-slate-900">Informasi Penyimpanan Server</h4>
                        <p className="text-xs text-slate-500 font-medium">Struktur direktori penyimpanan berkas pendaftar.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                        <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Direktori Berkas KTP</div>
                        <code className="text-xs font-mono font-bold text-slate-800">uploads/ktp/</code>
                        <p className="text-[11px] text-slate-500 font-medium">Tempat penyimpanan berkas gambar identitas KTP pendaftar.</p>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                        <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Direktori Berkas KK</div>
                        <code className="text-xs font-mono font-bold text-slate-800">uploads/kk/</code>
                        <p className="text-[11px] text-slate-500 font-medium">Tempat penyimpanan berkas gambar Kartu Keluarga pendaftar.</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
