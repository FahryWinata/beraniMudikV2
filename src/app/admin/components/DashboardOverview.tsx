import React from 'react';
import { motion } from 'framer-motion';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, Legend
} from 'recharts';
import { Users, CheckCircle2, Clock, AlertCircle, ArrowUpRight } from 'lucide-react';

const COLORS = ['#1e3a8a', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe', '#dbeafe'];

type DashboardOverviewProps = {
    realStats: any;
    trafficData: any[];
    trafficFilter: { type: 'yearly' | 'monthly' | 'daily'; year: number; month: number };
    setTrafficFilter: (filter: any) => void;
    isLoading?: boolean;
};

export default function DashboardOverview({ realStats, trafficData, trafficFilter, setTrafficFilter, isLoading = false }: DashboardOverviewProps) {
    const stats = [
        { label: 'Total Pendaftar', value: realStats?.stats.total.toString() || '...', icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
        { label: 'Terverifikasi', value: realStats?.stats.verified.toString() || '...', icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50' },
        { label: 'Menunggu', value: realStats?.stats.pending.toString() || '...', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
        { label: 'Ditolak', value: realStats?.stats.rejected.toString() || '...', icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-50' },
    ];

    const recentRegistrants = realStats?.recentRegistrants || [];

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Header Section */}
            <div>
                <h2 className="text-xl font-black text-slate-900 tracking-tight">Ringkasan Program</h2>
                <p className="text-xs text-slate-500 font-medium tracking-tight">Pantau perkembangan mudik secara real-time.</p>
            </div>


            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {isLoading ? (
                    // Skeleton Loading State
                    Array.from({ length: 4 }).map((_, i) => (
                        <div
                            key={i}
                            className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm animate-pulse"
                        >
                            <div className="flex justify-between items-start mb-3">
                                <div className="w-10 h-10 bg-slate-100 rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <div className="h-6 bg-slate-100 rounded w-16" />
                                <div className="h-2.5 bg-slate-50 rounded w-20" />
                            </div>
                        </div>
                    ))
                ) : (
                    stats.map((stat, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                            className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all group"
                        >
                            <div className="flex justify-between items-start mb-3">
                                <div className={`p-2.5 rounded-xl ${stat.bg} group-hover:scale-110 transition-transform`}>
                                    <stat.icon className={`${stat.color} w-5 h-5`} />
                                </div>
                            </div>
                            <div>
                                <p className="text-2xl font-black text-slate-900 tracking-tight leading-none">{stat.value}</p>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1.5">{stat.label}</p>
                            </div>
                        </motion.div>
                    ))
                )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Traffic Chart */}
                <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm h-[340px] flex flex-col">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                        <div>
                            <h3 className="text-base font-bold text-slate-900">Analitik Pendaftaran</h3>
                            <p className="text-[10px] text-slate-400 font-medium">Tren pendaftaran peserta mudik</p>
                        </div>
                        <div className="flex bg-slate-50 p-1 rounded-lg">
                            <button
                                onClick={() => setTrafficFilter({ ...trafficFilter, type: 'yearly' })}
                                className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all ${trafficFilter.type === 'yearly' ? 'bg-white shadow-sm text-blue-700' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Tahunan
                            </button>
                            <button
                                onClick={() => setTrafficFilter({ ...trafficFilter, type: 'monthly' })}
                                className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all ${trafficFilter.type === 'monthly' ? 'bg-white shadow-sm text-blue-700' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Bulanan
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 w-full min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={trafficData}>
                                <defs>
                                    <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 600 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 600 }} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 40px -10px rgba(0,0,0,0.1)', fontSize: '11px' }}
                                    itemStyle={{ color: '#1e293b', fontWeight: 'bold' }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#3b82f6"
                                    strokeWidth={3}
                                    fillOpacity={1}
                                    fill="url(#colorVal)"
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Recent Registrants List */}
                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm h-[340px] flex flex-col">
                    <div className="flex justify-between items-center mb-5">
                        <div>
                            <h3 className="text-base font-bold text-slate-900">Pendaftar Terbaru</h3>
                            <p className="text-[10px] text-slate-400 font-medium">5 Aktifitas Terakhir</p>
                        </div>
                        <button className="p-1.5 bg-slate-50 text-slate-400 rounded-lg hover:bg-slate-100 transition-colors">
                            <ArrowUpRight size={16} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-2">
                        {recentRegistrants.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-slate-400">
                                <Users size={24} className="mb-2 opacity-20" />
                                <p className="text-[10px] font-bold">Belum ada data</p>
                            </div>
                        ) : (
                            recentRegistrants.slice(0, 5).map((reg: any, i: number) => (
                                <div key={i} className="flex items-center gap-3 p-2.5 hover:bg-slate-50 rounded-xl transition-colors group cursor-default border border-transparent hover:border-slate-100">
                                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-[10px]">
                                        {reg.nama.substring(0, 2).toUpperCase()}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-bold text-slate-900 truncate">{reg.nama}</p>
                                        <p className="text-[10px] text-slate-500 truncate">{reg.tujuan}</p>
                                    </div>
                                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter ${reg.status === 'Approved' ? 'bg-green-100 text-green-700' :
                                        reg.status === 'Pending' ? 'bg-amber-100 text-amber-700' :
                                            'bg-red-100 text-red-700'
                                        }`}>
                                        {reg.status === 'Approved' ? 'Disetujui' : reg.status === 'Pending' ? 'Menunggu' : 'Ditolak'}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Quota Usage Bar Chart */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h3 className="text-base font-bold text-slate-900">Penggunaan Kuota Per Wilayah</h3>
                        <p className="text-[10px] text-slate-400 font-medium tracking-tight">Realisasi pendaftar dibandingkan kuota yang tersedia</p>
                    </div>
                </div>
                <div className="h-[220px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={realStats?.chartData || []} barGap={4}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 600 }} dy={10} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 600 }} />
                            <Tooltip
                                cursor={{ fill: '#f8fafc' }}
                                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 40px -10px rgba(0,0,0,0.1)', fontSize: '11px' }}
                            />
                            <Legend wrapperStyle={{ paddingTop: '15px', fontSize: '11px', fontWeight: 600 }} />
                            <Bar dataKey="used" name="Terisi" stackId="a" fill="#3b82f6" radius={[0, 0, 4, 4]} barSize={32} />
                            <Bar dataKey="available" name="Kosong" stackId="a" fill="#e2e8f0" radius={[6, 6, 0, 0]} barSize={32} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
