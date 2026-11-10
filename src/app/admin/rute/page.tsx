'use client';

import React from 'react';
import RouteManager from '../components/RouteManager';

export default function RutePage() {
    return (
        <div>
            <div className="mb-8">
                <h1 className="text-3xl font-black text-slate-900 tracking-tight">Rute & Jalur Perjalanan</h1>
                <p className="text-slate-500 font-medium">Kelola rute bus, harga tiket, dan jalur perjalanan.</p>
            </div>

            <RouteManager />
        </div>
    );
}
