import React from 'react';
import EventManager from '../components/EventManager';

export default function EventsPage() {
    return (
        <div>
            <div className="mb-8">
                <h1 className="text-3xl font-black text-slate-900 tracking-tight">Manajemen Event</h1>
                <p className="text-slate-500 font-medium">Kelola data event mudik, periode pendaftaran, dan status aktif.</p>
            </div>

            <EventManager />
        </div>
    );
}
