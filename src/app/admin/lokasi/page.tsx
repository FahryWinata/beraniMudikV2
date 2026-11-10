import React from 'react';
import LocationManager from '../components/LocationManager';

export default function LokasiPage() {
    return (
        <div>
            <div className="mb-8">
                <h1 className="text-3xl font-black text-slate-900 tracking-tight">Manajemen Lokasi</h1>
                <p className="text-slate-500 font-medium">Kelola titik keberangkatan dan tujuan mudik.</p>
            </div>

            <LocationManager />
        </div>
    );
}
