import React from 'react';
import { getDashboardStats, getRegistrants } from '@/actions/dashboard';
import { getEventsAdmin } from '@/actions/quota';
import StatCards from './components/StatCards';
import PemudikTable from './components/PemudikTable';

type SearchParams = {
    page?: string;
    search?: string;
    status?: string;
    tujuan?: string;
    eventId?: string;
};

export default async function DataPemudikPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
    const params = await searchParams;
    const page = parseInt(params.page || '1');
    const search = params.search || '';
    const status = params.status || 'All';
    const tujuan = params.tujuan || 'All';

    // Fetch events first to determine active event as default filter
    const events = await getEventsAdmin();
    const activeEvent = events.find((e: any) => e.isActive);
    const defaultEventId = activeEvent ? String(activeEvent.id) : 'All';
    const eventId = params.eventId || defaultEventId;

    const [statsData, tableData] = await Promise.all([
        getDashboardStats(eventId),
        getRegistrants(page, 10, search, status, tujuan, false, true, eventId),
    ]);

    const defaultStats = { total: 0, totalMain: 0, totalFamily: 0, verified: 0 };
    const stats = statsData ? statsData.stats : defaultStats;

    // Serialize events to plain objects (remove non-serializable fields)
    const serializedEvents = JSON.parse(JSON.stringify(events)).map((e: any) => ({
        id: String(e.id),
        name: e.name,
        isActive: Boolean(e.isActive),
    }));

    // Extract unique destination names for the filter
    // If an event is selected, show only destinations from that event
    // Otherwise show all unique destinations from all events
    let filteredDestinations: string[] = [];
    if (eventId !== 'All') {
        const currentEvent = events.find((e: any) => e.id === parseInt(eventId));
        if (currentEvent) {
            filteredDestinations = currentEvent.destinations.map((d: any) => d.name);
        }
    } else {
        filteredDestinations = events.flatMap((e: any) => e.destinations.map((d: any) => d.name));
    }
    const uniqueDestinations = Array.from(new Set(filteredDestinations)).sort();

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div>
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">Data Pemudik</h2>
                <p className="text-slate-500 font-medium">Monitoring, verifikasi dan kelola data pendaftaran mudik gratis.</p>
            </div>

            {/* Summary Cards */}
            <StatCards stats={stats} />

            {/* Data Table */}
            <PemudikTable
                initialData={tableData.registrants}
                currentPage={tableData.currentPage}
                totalPages={tableData.totalPages}
                totalRegistrants={tableData.total}
                events={serializedEvents}
                destinations={uniqueDestinations}
                defaultEventId={defaultEventId}
            />
        </div>
    );
}
