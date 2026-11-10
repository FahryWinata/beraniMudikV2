'use client';

import React from 'react';
import { Bell } from 'lucide-react';

export default function NotifikasiPage() {
    return (
        <div className="flex flex-col items-center justify-center p-20 text-center border-2 border-dashed border-slate-100 rounded-[48px] bg-slate-50/50 min-h-[500px]">
            <div className="bg-white p-6 rounded-[32px] shadow-sm mb-6 border border-slate-100">
                <Bell size={48} className="text-slate-200" />
            </div>
            <h2 className="text-2xl font-black text-slate-800 tracking-tight uppercase">Modul Notifikasi</h2>
            <p className="text-slate-400 font-medium mt-2 max-w-sm">Fitur kirim notifikasi WhatsApp & Email sedang dalam tahap pengembangan.</p>
        </div>
    );
}
