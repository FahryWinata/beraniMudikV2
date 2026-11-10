'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Bus } from 'lucide-react';
import { RoutePathGroup as PathGroupType, toggleRoutePath, toggleRouteId } from '@/actions/departure';

interface RoutePathGroupProps {
    pathGroup: PathGroupType;
    eventId: number;
    dateIso: string;
    onUpdate: () => void;
}

export default function RoutePathGroup({ pathGroup, eventId, dateIso, onUpdate }: RoutePathGroupProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isToggling, setIsToggling] = useState(false);

    // Calculate if all routes in this path are active
    const allActive = pathGroup.items.every(item => item.isActive);
    const someActive = pathGroup.items.some(item => item.isActive);

    // Determining status for the master toggle of this path
    const isPathActive = allActive;

    const handleTogglePath = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isToggling) return;
        setIsToggling(true);
        try {
            await toggleRoutePath(eventId, dateIso, pathGroup.originId, pathGroup.destinationId, !isPathActive);
            onUpdate();
        } catch (error) {
            console.error(error);
        } finally {
            setIsToggling(false);
        }
    };

    const handleToggleRoute = async (routeId: number, currentStatus: boolean) => {
        if (isToggling) return;
        // Optimistic update could happen here, but for now we wait
        try {
            await toggleRouteId(routeId, !currentStatus);
            onUpdate();
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="border border-slate-100 rounded-xl bg-slate-50/50 overflow-hidden">
            <div
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-3 flex items-center justify-between cursor-pointer hover:bg-slate-100 transition-colors"
            >
                <div className="flex items-center gap-3">
                    <div className="text-slate-400">
                        {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                    </div>
                    <div>
                        <h5 className="text-sm font-bold text-slate-800">
                            {pathGroup.originName} <span className="text-slate-400 mx-1">→</span> {pathGroup.destinationName}
                        </h5>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">
                            {pathGroup.totalRoutes} Armada • {pathGroup.activeRoutes} Aktif
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <div className={`text-xs font-bold px-2 py-1 rounded ${isPathActive ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-500'}`}>
                        {isPathActive ? 'OPEN' : 'CLOSED'}
                    </div>
                    {/* Path Master Toggle */}
                    <button
                        onClick={handleTogglePath}
                        className={`w-10 h-5 rounded-full flex items-center transition-colors px-1 ${isPathActive ? 'bg-green-500' : 'bg-slate-300'
                            }`}
                    >
                        <div className={`w-3.5 h-3.5 bg-white rounded-full shadow-md transform transition-transform ${isPathActive ? 'translate-x-[18px]' : 'translate-x-0'
                            }`} />
                    </button>
                </div>
            </div>

            {/* Individual Routes List */}
            {isExpanded && (
                <div className="border-t border-slate-100 bg-white">
                    {pathGroup.items.map(route => (
                        <div key={route.id} className="p-3 pl-10 border-b border-slate-50 last:border-0 flex justify-between items-center hover:bg-slate-50 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                                    <Bus size={14} />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-slate-700">
                                        {route.bus ? `${route.bus.name} (${route.bus.nopol})` : 'Armada Belum Ditentukan'}
                                    </p>
                                    <p className="text-[10px] text-slate-500 font-medium">
                                        {route.transportGroup.name} • Gap: {route.capacityUsed}/{route.capacityTotal}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <span className={`text-[10px] font-bold ${route.isActive ? 'text-green-600' : 'text-red-500'}`}>
                                    {route.isActive ? 'Aktif' : 'Non-Aktif'}
                                </span>
                                <button
                                    onClick={(e) => { e.stopPropagation(); handleToggleRoute(route.id, route.isActive); }}
                                    className={`w-8 h-4 rounded-full flex items-center transition-colors px-0.5 ${route.isActive ? 'bg-blue-500' : 'bg-slate-200'
                                        }`}
                                >
                                    <div className={`w-3 h-3 bg-white rounded-full shadow-sm transform transition-transform ${route.isActive ? 'translate-x-4' : 'translate-x-0'
                                        }`} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
