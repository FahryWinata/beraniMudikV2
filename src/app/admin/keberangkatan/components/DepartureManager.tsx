import React, { useState, useEffect } from 'react';
import { getEventsAdmin } from '@/actions/quota';
import { getDepartureGroups, DepartureGroup } from '@/actions/departure';
import EventSelector from '@/app/admin/components/EventSelector';
import DepartureGroupCard from './DepartureGroupCard';
import { RefreshCw, Plus } from 'lucide-react';
import ScheduleFormModal from './ScheduleFormModal';
import ManageRoutesModal from './ManageRoutesModal';

export default function DepartureManager() {
    const [events, setEvents] = useState<any[]>([]);
    const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
    const [groups, setGroups] = useState<DepartureGroup[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    // Modal States
    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isManageModalOpen, setIsManageModalOpen] = useState(false);
    const [manageDateIso, setManageDateIso] = useState<string | null>(null);
    const [editDateOld, setEditDateOld] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Initial Load
    useEffect(() => {
        const loadEvents = async () => {
            const data = await getEventsAdmin();
            setEvents(data);
            if (data.length > 0) {
                const active = data.find((e: any) => e.isActive);
                setSelectedEventId(active ? active.id : data[0].id);
            }
        };
        loadEvents();
    }, []);

    // Load Groups
    useEffect(() => {
        if (selectedEventId) {
            fetchGroups(selectedEventId);
        }
    }, [selectedEventId]);

    const fetchGroups = async (eventId: number) => {
        setIsLoading(true);
        const data = await getDepartureGroups(eventId);
        setGroups(data);
        setIsLoading(false);
    };

    const handleRefresh = () => {
        if (selectedEventId) fetchGroups(selectedEventId);
    };

    // Handlers
    const handleCreateSchedule = () => {
        setIsScheduleModalOpen(true);
    };

    const handleScheduleSubmit = (date: Date) => {
        setIsScheduleModalOpen(false);
        setManageDateIso(date.toISOString());
        setIsManageModalOpen(true);
    };

    const handleEditSchedule = (oldDateIso: string) => {
        setEditDateOld(oldDateIso);
        setIsEditModalOpen(true);
    };

    const handleEditSubmit = async (newDate: Date) => {
        if (!selectedEventId || !editDateOld) return;
        setIsSaving(true);
        try {
            const { updateDepartureDate } = await import('@/actions/departure');
            await updateDepartureDate(selectedEventId, editDateOld, newDate);
            handleRefresh();
            setIsEditModalOpen(false);
            setEditDateOld(null);
        } catch (e) {
            console.error(e);
            alert('Gagal mengubah jadwal.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleManageGroup = (dateIso: string) => {
        setManageDateIso(dateIso);
        setIsManageModalOpen(true);
    };

    const handleManageSuccess = () => {
        setIsManageModalOpen(false);
        setManageDateIso(null);
        handleRefresh();
    };


    return (
        <div className="space-y-8">
            <EventSelector
                events={events}
                selectedId={selectedEventId}
                onSelect={setSelectedEventId}
            />

            <div className="flex justify-between items-center">
                <h2 className="text-xl font-black text-slate-800 tracking-tight">
                    Jadwal Keberangkatan & Status
                </h2>
                <div className="flex gap-3">
                    <button
                        onClick={handleRefresh}
                        disabled={isLoading}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-all"
                        title="Segarkan Data"
                    >
                        <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} />
                    </button>
                    <button
                        onClick={async () => {
                            if (confirm('Sinkronkan kuota rute berdasarkan data pendaftar? Ini akan memperbaiki selisih antara bar dan jumlah pemudik.')) {
                                setIsLoading(true);
                                const { syncRouteQuota } = await import('@/actions/route');
                                await syncRouteQuota();
                                handleRefresh();
                                alert('Sinkronisasi selesai.');
                            }
                        }}
                        disabled={isLoading}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-50 transition-all active:scale-95"
                    >
                        <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
                        Sync Quota
                    </button>
                    <button
                        onClick={handleCreateSchedule}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
                    >
                        <Plus size={18} strokeWidth={3} />
                        Buat Jadwal
                    </button>
                </div>
            </div>

            {isLoading && groups.length === 0 ? (
                <div className="text-center py-20 text-slate-400">
                    <p className="animate-pulse font-bold">Memuat data keberangkatan...</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Unscheduled Summary */}
                    {groups.find(g => g.date === 'TBA') && (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex justify-between items-center text-sm">
                            <span className="text-slate-600">
                                Ada <b>{groups.find(g => g.date === 'TBA')?.totalRoutes}</b> rute belum dijadwalkan.
                            </span>
                            <button
                                onClick={handleCreateSchedule}
                                className="text-blue-600 font-bold hover:underline"
                            >
                                Buat Jadwal Sekarang
                            </button>
                        </div>
                    )}

                    {/* Groups List (Scheduled Only) */}
                    {groups.filter(g => g.date !== 'TBA').map((group, idx) => (
                        <DepartureGroupCard
                            key={group.date || idx}
                            group={group}
                            eventId={selectedEventId!}
                            onUpdate={handleRefresh}
                            onManage={() => handleManageGroup(group.date)}
                            onEdit={() => handleEditSchedule(group.date)}
                        />
                    ))}

                    {/* Empty State */}
                    {groups.filter(g => g.date !== 'TBA').length === 0 && !isLoading && (
                        <div className="text-center py-12 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl">
                            <p className="text-slate-500 font-bold mb-1">Belum ada jadwal.</p>
                            <p className="text-xs text-slate-400">Klik "Buat Jadwal" untuk mengatur keberangkatan.</p>
                        </div>
                    )}
                </div>
            )}

            {/* Modals */}
            {isScheduleModalOpen && (
                <ScheduleFormModal
                    onClose={() => setIsScheduleModalOpen(false)}
                    onSubmit={handleScheduleSubmit}
                    isSaving={false}
                    minDate={events.find(e => e.id === selectedEventId)?.startDate}
                    maxDate={events.find(e => e.id === selectedEventId)?.endDate}
                />
            )}

            {isEditModalOpen && editDateOld && (
                <ScheduleFormModal
                    initialDate={editDateOld}
                    onClose={() => setIsEditModalOpen(false)}
                    onSubmit={handleEditSubmit}
                    isSaving={isSaving}
                    minDate={events.find(e => e.id === selectedEventId)?.startDate}
                    maxDate={events.find(e => e.id === selectedEventId)?.endDate}
                />
            )}

            {isManageModalOpen && manageDateIso && selectedEventId && (
                <ManageRoutesModal
                    eventId={selectedEventId}
                    dateIso={manageDateIso}
                    onClose={() => setIsManageModalOpen(false)}
                    onSuccess={handleManageSuccess}
                />
            )}
        </div>
    );
}
