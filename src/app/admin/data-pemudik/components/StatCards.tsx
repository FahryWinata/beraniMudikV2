'use client';

import { Users, UserCheck, UserPlus, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';

type StatCardsProps = {
    stats: {
        total: number;
        totalMain: number;
        totalFamily: number;
        verified: number;
    };
    isLoading?: boolean;
};

export default function StatCards({ stats, isLoading = false }: StatCardsProps) {
    const cards = [
        {
            label: 'Total Pemudik',
            value: stats.total,
            subtext: 'Utama + Anggota',
            icon: Users,
            color: 'text-blue-600',
            bg: 'bg-blue-50',
            border: 'border-blue-100'
        },
        {
            label: 'Pemudik Utama',
            value: stats.totalMain,
            subtext: 'Kepala Keluarga',
            icon: UserCheck,
            color: 'text-indigo-600',
            bg: 'bg-indigo-50',
            border: 'border-indigo-100'
        },
        {
            label: 'Anggota Keluarga',
            value: stats.totalFamily,
            subtext: 'Penumpang Tambahan',
            icon: UserPlus,
            color: 'text-purple-600',
            bg: 'bg-purple-50',
            border: 'border-purple-100'
        },
        {
            label: 'Disetujui',
            value: stats.verified,
            subtext: 'Siap Berangkat',
            icon: CheckCircle2,
            color: 'text-green-600',
            bg: 'bg-green-50',
            border: 'border-green-100'
        }
    ];

    if (isLoading) {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
                {[...Array(4)].map((_, i) => (
                    <div key={i} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm animate-pulse h-28">
                        <div className="w-8 h-8 bg-slate-100 rounded-lg mb-3" />
                        <div className="space-y-2">
                            <div className="h-5 bg-slate-100 rounded w-12" />
                            <div className="h-2 bg-slate-50 rounded w-20" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((card, i) => (
                <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={`bg-white p-4 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all group relative overflow-hidden`}
                >
                    <div className="flex justify-between items-start mb-3">
                        <div className={`p-2.5 rounded-xl ${card.bg} group-hover:scale-110 transition-transform`}>
                            <card.icon className={`${card.color} w-5 h-5`} />
                        </div>
                    </div>
                    <div>
                        <p className="text-2xl font-black text-slate-900 tracking-tight leading-none">{card.value.toLocaleString()}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1.5">{card.label}</p>
                    </div>
                </motion.div>
            ))}
        </div>
    );
}
