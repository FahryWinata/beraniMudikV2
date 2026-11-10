'use client';

import React, { useState, useEffect, useTransition, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Users,
    UserPlus,
    Shield,
    ShieldCheck,
    MapPin,
    Lock,
    Key,
    Edit2,
    Trash2,
    CheckCircle2,
    XCircle,
    Search,
    RefreshCw,
    X,
    Eye,
    EyeOff,
    Check,
    AlertCircle,
    Building2
} from 'lucide-react';
import {
    getAdminUsers,
    createAdminUser,
    updateAdminUser,
    deleteAdminUser,
    toggleAdminUserStatus
} from '@/actions/admin-users';
import { getRoutes } from '@/actions/route';
import { getCurrentAdmin, AdminUser } from '@/actions/auth';
import { useToast } from '../components/ToastProvider';

interface LogicalRoute {
    primaryRouteId: number;
    destinationId: number;
    originName: string;
    destinationName: string;
    buses: string[];
    totalSeats: number;
}

export default function KelolaPenggunaPage() {
    const toast = useToast();
    const [users, setUsers] = useState<any[]>([]);
    const [routes, setRoutes] = useState<any[]>([]);
    const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState<string>('ALL');
    const [isPending, startTransition] = useTransition();

    // Modal state: Create & Edit
    const [showModal, setShowModal] = useState(false);
    const [editingUser, setEditingUser] = useState<any | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    // Form inputs
    const [formData, setFormData] = useState({
        username: '',
        name: '',
        password: '',
        role: 'SUPER_ADMIN',
        routeId: ''
    });

    // Delete confirmation modal
    const [deletingUser, setDeletingUser] = useState<any | null>(null);

    const loadData = async () => {
        setLoading(true);
        try {
            const [usersData, routesData, curr] = await Promise.all([
                getAdminUsers(),
                getRoutes(undefined, false),
                getCurrentAdmin()
            ]);
            setUsers(usersData);
            setRoutes(routesData);
            setCurrentUser(curr);
        } catch (e) {
            console.error(e);
            toast.error('Gagal Memuat', 'Gagal memuat daftar pengguna admin');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Kelompokkan rute berdasarkan rute logis (Asal → Tujuan) sehingga tidak terpecah per bus
    const logicalRoutes = useMemo(() => {
        const map = new Map<string, {
            primaryRouteId: number;
            destinationId: number;
            originName: string;
            destinationName: string;
            buses: string[];
            totalSeats: number;
        }>();

        for (const r of routes) {
            const destId = r.destinationId || r.destination?.id;
            const origId = r.originId || r.origin?.id;
            const key = `${origId}_${destId}`;
            const busInfo = r.bus ? `${r.bus.Armada?.name || r.bus.name} (${r.bus.nopol || '-'})` : null;

            const existing = map.get(key);
            if (!existing) {
                map.set(key, {
                    primaryRouteId: r.id,
                    destinationId: destId,
                    originName: r.origin?.name || 'Palu',
                    destinationName: r.destination?.name || '',
                    buses: busInfo ? [busInfo] : [],
                    totalSeats: r.capacityTotal || r.bus?.seats || 0
                });
            } else {
                if (busInfo && !existing.buses.includes(busInfo)) {
                    existing.buses.push(busInfo);
                }
                existing.totalSeats += (r.capacityTotal || r.bus?.seats || 0);
            }
        }

        return Array.from(map.values()).sort((a, b) => a.destinationName.localeCompare(b.destinationName));
    }, [routes]);

    const openCreateModal = () => {
        setEditingUser(null);
        setFormData({
            username: '',
            name: '',
            password: 'password123',
            role: 'SUPER_ADMIN',
            routeId: ''
        });
        setShowPassword(false);
        setShowModal(true);
    };

    const openEditModal = (user: any) => {
        setEditingUser(user);
        setFormData({
            username: user.username,
            name: user.name,
            password: '',
            role: user.role,
            routeId: ''
        });
        setShowPassword(false);
        setShowModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const form = new FormData();
        form.append('name', formData.name);
        form.append('role', formData.role);

        if (!editingUser) {
            form.append('username', formData.username);
            form.append('password', formData.password);
        } else if (formData.password) {
            form.append('password', formData.password);
        }

        startTransition(async () => {
            const res = editingUser
                ? await updateAdminUser(editingUser.id, form)
                : await createAdminUser(form);

            if (res.success) {
                toast.success('Berhasil', res.message);
                setShowModal(false);
                loadData();
            } else {
                toast.error('Gagal', res.message);
            }
        });
    };

    const handleToggleStatus = (user: any) => {
        const nextStatus = !user.isActive;
        startTransition(async () => {
            const res = await toggleAdminUserStatus(user.id, nextStatus);
            if (res.success) {
                toast.success('Status Diperbarui', res.message);
                loadData();
            } else {
                toast.error('Gagal', res.message);
            }
        });
    };

    const handleDelete = () => {
        if (!deletingUser) return;
        startTransition(async () => {
            const res = await deleteAdminUser(deletingUser.id);
            if (res.success) {
                toast.success('Dihapus', res.message);
                setDeletingUser(null);
                loadData();
            } else {
                toast.error('Gagal', res.message);
            }
        });
    };

    // Filtered users
    const filteredUsers = users.filter(u => {
        const matchSearch = u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (u.destination?.name && u.destination.name.toLowerCase().includes(searchQuery.toLowerCase()));

        const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
        return matchSearch && matchRole;
    });

    // Counts
    const totalSuperAdmin = users.filter(u => u.role === 'SUPER_ADMIN').length;
    const totalDukcapil = users.filter(u => u.role === 'DUKCAPIL').length;

    const getRoleBadge = (role: string) => {
        switch (role) {
            case 'SUPER_ADMIN':
                return (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-blue-100 text-blue-800 border border-blue-200/60 inline-flex items-center gap-1">
                        <Shield size={12} />
                        <span>Super Admin</span>
                    </span>
                );
            case 'DUKCAPIL':
                return (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200/60 inline-flex items-center gap-1">
                        <ShieldCheck size={12} />
                        <span>Verifikator Dukcapil</span>
                    </span>
                );
            default:
                return (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-800 border border-slate-200/60 inline-flex items-center gap-1">
                        <span>{role}</span>
                    </span>
                );
        }
    };

    return (
        <div className="space-y-6 pb-12">
            {/* Top Banner */}
            <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-3xl p-6 md:p-8 text-white shadow-xl shadow-slate-900/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <span className="bg-white/10 border border-white/20 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase text-blue-200">
                            Super Admin Panel
                        </span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-black tracking-tight">
                        Manajemen Pengguna & Akun Petugas
                    </h1>
                    <p className="text-slate-300 text-sm mt-1 max-w-2xl leading-relaxed">
                        Kelola akun login untuk Admin Posko Kabupaten/Kota dan Petugas Verifikator Dukcapil. Setiap Admin Posko hanya memiliki hak akses mengelola kuota dan pendaftar di wilayah tujuannya.
                    </p>
                </div>

                <button
                    onClick={openCreateModal}
                    className="px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-sm shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2 shrink-0 active:scale-95"
                >
                    <UserPlus size={18} />
                    <span>Tambah Akun Petugas</span>
                </button>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Akun Petugas</span>
                        <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                            <Users size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-black text-slate-900">{users.length}</span>
                        <span className="text-xs font-medium text-slate-400">Pengguna Terdaftar</span>
                    </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Super Admin</span>
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Shield size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-black text-blue-600">{totalSuperAdmin}</span>
                        <span className="text-xs font-medium text-slate-400">Dishub Provinsi Sulteng</span>
                    </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tim Dukcapil</span>
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <ShieldCheck size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-black text-emerald-600">{totalDukcapil}</span>
                        <span className="text-xs font-medium text-slate-400">Verifikator KTP/KK</span>
                    </div>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative w-full sm:w-80">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <input
                            type="text"
                            placeholder="Cari nama atau username..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none transition-all"
                        />
                    </div>

                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none"
                    >
                        <option value="ALL">Semua Peran</option>
                        <option value="SUPER_ADMIN">Super Admin</option>
                        <option value="DUKCAPIL">Verifikator Dukcapil</option>
                    </select>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={loadData}
                        disabled={loading}
                        className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all"
                        title="Segarkan data"
                    >
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <span className="text-xs font-bold text-slate-400">
                        Total: <strong className="text-slate-800">{filteredUsers.length}</strong> akun
                    </span>
                </div>
            </div>

            {/* Users Table */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                            <tr>
                                <th className="px-6 py-4">Nama & Username</th>
                                <th className="px-6 py-4">Peran (Role)</th>
                                <th className="px-6 py-4">Kewenangan Akses</th>
                                <th className="px-4 py-4 text-center">Status</th>
                                <th className="px-6 py-4 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="text-center py-12 text-slate-400">
                                        <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-blue-600" />
                                        Memuat data pengguna...
                                    </td>
                                </tr>
                            ) : filteredUsers.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="text-center py-12 text-slate-400 text-xs font-medium">
                                        Tidak ada akun petugas yang cocok dengan pencarian.
                                    </td>
                                </tr>
                            ) : (
                                filteredUsers.map((user) => {
                                    const isSelf = currentUser?.username === user.username;

                                    return (
                                        <tr key={user.id} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center shadow-md shadow-blue-500/10 shrink-0">
                                                        {user.name.substring(0, 2).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-extrabold text-slate-900">{user.name}</span>
                                                            {isSelf && (
                                                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600">
                                                                    Anda
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-xs font-mono text-slate-400 font-semibold">
                                                            @{user.username}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {getRoleBadge(user.role)}
                                            </td>
                                            <td className="px-6 py-4">
                                                {user.role === 'DUKCAPIL' ? (
                                                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2.5 py-1 rounded-lg">
                                                        Verifikasi Dokumen KTP & KK
                                                    </span>
                                                ) : (
                                                    <span className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200/60 px-2.5 py-1 rounded-lg">
                                                        Akses Penuh Seluruh Sistem Mudik
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <button
                                                    onClick={() => handleToggleStatus(user)}
                                                    disabled={isSelf || isPending}
                                                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                                                        user.isActive
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60 hover:bg-emerald-100'
                                                            : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'
                                                    } ${isSelf ? 'opacity-70 cursor-default' : ''}`}
                                                    title={isSelf ? 'Akun Anda sendiri' : 'Klik untuk mengubah status'}
                                                >
                                                    {user.isActive ? '● Aktif' : '○ Nonaktif'}
                                                </button>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        onClick={() => openEditModal(user)}
                                                        className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-all"
                                                        title="Edit Data / Reset Password"
                                                    >
                                                        <Edit2 size={15} />
                                                    </button>
                                                    {!isSelf && (
                                                        <button
                                                            onClick={() => setDeletingUser(user)}
                                                            className="p-2 rounded-xl hover:bg-red-50 text-slate-400 hover:text-red-600 transition-all"
                                                            title="Hapus Akun"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL: TAMBAH / EDIT AKUN */}
            <AnimatePresence>
                {showModal && (
                    <div
                        onClick={() => setShowModal(false)}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm cursor-pointer"
                    >
                        <motion.div
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 cursor-default"
                        >
                            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                        <UserPlus size={18} />
                                    </div>
                                    <h3 className="text-base font-extrabold text-slate-900">
                                        {editingUser ? 'Edit Akun Petugas' : 'Tambah Akun Petugas Baru'}
                                    </h3>
                                </div>
                                <button
                                    onClick={() => setShowModal(false)}
                                    className="p-1.5 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-700"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                        Nama Lengkap Petugas *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Contoh: Ahmad Hidayat - Dishub Banggai"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:border-blue-500 outline-none"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                        Username Login *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Contoh: admin_banggai"
                                        value={formData.username}
                                        disabled={!!editingUser}
                                        onChange={(e) => setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
                                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-semibold focus:border-blue-500 outline-none ${
                                            editingUser ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : ''
                                        }`}
                                        required
                                    />
                                    {editingUser && (
                                        <span className="text-[10px] text-slate-400 mt-1 block">Username tidak dapat diubah setelah dibuat.</span>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                        {editingUser ? 'Ganti Password (Kosongkan jika tidak diubah)' : 'Password Login *'}
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder={editingUser ? '••••••••' : 'Minimal 6 karakter'}
                                            value={formData.password}
                                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                            className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:border-blue-500 outline-none"
                                            required={!editingUser}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                        >
                                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                                        Peran (Hak Akses) *
                                    </label>
                                    <select
                                        value={formData.role}
                                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 focus:border-blue-500 outline-none bg-slate-50"
                                    >
                                        <option value="SUPER_ADMIN">Super Admin (Akses Penuh Seluruh Sistem & Manajemen Mudik)</option>
                                        <option value="DUKCAPIL">Verifikator Dukcapil (Fokus Validasi Dokumen KTP & KK)</option>
                                    </select>
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setShowModal(false)}
                                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isPending}
                                        className="px-5 py-2.5 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all disabled:opacity-50"
                                    >
                                        {isPending ? 'Menyimpan...' : (editingUser ? 'Simpan Perubahan' : 'Buat Akun')}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* MODAL: KONFIRMASI HAPUS */}
            <AnimatePresence>
                {deletingUser && (
                    <div
                        onClick={() => setDeletingUser(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm cursor-pointer"
                    >
                        <motion.div
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 cursor-default"
                        >
                            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4 mx-auto">
                                <Trash2 size={24} />
                            </div>
                            <h3 className="text-base font-extrabold text-slate-900 text-center">
                                Hapus Akun Petugas?
                            </h3>
                            <p className="text-xs text-slate-500 text-center mt-1 leading-relaxed">
                                Anda akan menghapus akun <strong>{deletingUser.name}</strong> (<code>@{deletingUser.username}</code>). Petugas ini tidak akan dapat login kembali.
                            </p>

                            <div className="flex items-center justify-center gap-2 mt-5">
                                <button
                                    onClick={() => setDeletingUser(null)}
                                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all"
                                >
                                    Batal
                                </button>
                                <button
                                    onClick={handleDelete}
                                    disabled={isPending}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 shadow-md shadow-red-500/20 transition-all disabled:opacity-50"
                                >
                                    {isPending ? 'Menghapus...' : 'Ya, Hapus Akun'}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}

