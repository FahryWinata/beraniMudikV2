'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Bus, Lock, User, Eye, EyeOff, AlertCircle, ShieldCheck, MapPin, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { loginAdmin, getCurrentAdmin } from '@/actions/auth';

export default function AdminLogin() {
    const router = useRouter();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Periksa jika user sudah memiliki sesi aktif, arahkan sesuai peran (kecuali jika baru saja logout)
    useEffect(() => {
        if (typeof window !== 'undefined' && window.location.search.includes('logout=true')) {
            // Pengguna baru saja keluar, bersihkan cookie di client untuk kepastian ekstra
            document.cookie = 'admin_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;';
            document.cookie = 'admin_user_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;';
            document.cookie = 'admin_region=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;';
            return;
        }

        const checkExistingSession = async () => {
            try {
                const user = await getCurrentAdmin();
                if (user) {
                    if (user.role === 'DUKCAPIL') {
                        router.replace('/admin/verifikasi-dukcapil');
                    } else {
                        router.replace('/admin/dashboard');
                    }
                }
            } catch (e) {
                // Sesi belum ada, biarkan tetap di login page
            }
        };
        checkExistingSession();
    }, [router]);

    const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            const formData = new FormData();
            formData.append('username', username.trim());
            formData.append('password', password);

            const res = await loginAdmin(formData);
            if (res.success && res.user) {
                // Arahkan ke portal sesuai peran masing-masing
                if (res.user.role === 'DUKCAPIL') {
                    router.replace('/admin/verifikasi-dukcapil');
                } else {
                    router.replace('/admin/dashboard');
                }
            } else {
                setError(res.message || 'Username atau password salah.');
                setLoading(false);
            }
        } catch (err: any) {
            setError(err.message || 'Terjadi kesalahan sistem.');
            setLoading(false);
        }
    };

    const fillCredentials = (u: string, p: string) => {
        setUsername(u);
        setPassword(p);
        setError(null);
    };

    return (
        <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4 font-sans">
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-[420px] bg-white rounded-[28px] shadow-2xl overflow-hidden relative z-10"
            >
                {/* 📘 HEADER */}
                <div className="bg-[#1e3a8a] p-8 text-center text-white relative">
                    <div className="w-14 h-14 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-4 border border-white/20 shadow-inner">
                        <Bus size={28} strokeWidth={2.5} />
                    </div>
                    <h1 className="text-xl font-black tracking-tight uppercase">Portal Petugas & Admin</h1>
                    <p className="text-blue-200/80 text-[10px] mt-1 uppercase tracking-[0.2em] font-bold">Dishub Prov. Sulawesi Tengah</p>

                    <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-[#f59e0b] text-[#78350f] px-3.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider shadow-md">
                        Login Multi-Peran
                    </div>
                </div>

                {/* 📝 FORM SECTION */}
                <form onSubmit={handleLogin} className="p-7 pt-8 space-y-4">
                    <AnimatePresence>
                        {error && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl flex items-center gap-2 text-xs font-bold leading-snug"
                            >
                                <AlertCircle size={16} className="shrink-0" />
                                <span>{error}</span>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Username Akun</label>
                        <div className="relative group">
                            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors w-4 h-4" />
                            <input
                                name="username"
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 focus:bg-white transition-all text-sm font-bold text-slate-900 placeholder:text-slate-400"
                                placeholder="Contoh: admin / admin_dukcapil"
                                required
                            />
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Kata Sandi</label>
                        <div className="relative group">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors w-4 h-4" />
                            <input
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full pl-10 pr-10 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 focus:bg-white transition-all text-sm font-bold text-slate-900 placeholder:text-slate-400"
                                placeholder="Masukkan kata sandi"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors"
                            >
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    <div className="pt-2">
                        <button
                            type="submit"
                            disabled={loading}
                            className={`w-full h-11 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-blue-700/20 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                        >
                            {loading ? (
                                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                            ) : (
                                'Masuk ke Portal'
                            )}
                        </button>
                    </div>

                    {/* Quick account shortcut helper for testing */}
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block text-center">
                            Pilih Akun Demo / Uji Coba:
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => fillCredentials('admin', 'password123')}
                                className="p-2.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 text-left transition-all"
                            >
                                <span className="block text-[10px] font-black text-slate-800 leading-tight">Super Admin</span>
                                <span className="text-[9px] text-slate-400 font-mono">admin</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => fillCredentials('admin_dukcapil', '12345678')}
                                className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50 text-left transition-all"
                            >
                                <span className="block text-[10px] font-black text-slate-800 leading-tight">Dukcapil</span>
                                <span className="text-[9px] text-slate-400 font-mono">admin_dukcapil</span>
                            </button>
                        </div>
                    </div>
                </form>
            </motion.div>
        </div>
    );
}
