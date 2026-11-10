'use client';

import React from 'react';
import DepartureManager from './components/DepartureManager';

export default function KeberangkatanPage() {
    return (
        <div>
            <div className="mb-8">
                <h1 className="text-3xl font-black text-slate-900 tracking-tight">Manajemen Keberangkatan</h1>
                <p className="text-slate-500 font-medium">Atur jadwal keberangkatan dan buka/tutup pendaftaran per tanggal atau rute.</p>
            </div>

            <DepartureManager />
        </div>
    );
}
