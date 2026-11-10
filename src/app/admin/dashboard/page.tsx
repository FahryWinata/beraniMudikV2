'use client';

import React, { useState, useEffect } from 'react';
import { getDashboardStats, getTrafficStats } from '@/actions/dashboard';
import DashboardOverview from '../components/DashboardOverview';
import { useLoading } from '../layout';

export default function DashboardPage() {
    const [realStats, setRealStats] = useState<any>(null);
    const [trafficData, setTrafficData] = useState<any[]>([]);
    const { setIsLoading: setGlobalLoading } = useLoading();
    const [isLoading, setIsLoading] = useState(true);
    const [trafficFilter, setTrafficFilter] = useState({
        type: 'monthly' as 'yearly' | 'monthly' | 'daily',
        year: new Date().getFullYear(),
        month: new Date().getMonth()
    });

    useEffect(() => {
        const loadStats = async () => {
            setGlobalLoading(true);
            setIsLoading(true);
            try {
                const data = await getDashboardStats();
                if (data) setRealStats(data);
            } finally {
                setIsLoading(false);
                setGlobalLoading(false);
            }
        };
        loadStats();
    }, [setGlobalLoading]);

    useEffect(() => {
        const fetchTraffic = async () => {
            const data = await getTrafficStats({
                type: trafficFilter.type,
                year: trafficFilter.year,
                month: trafficFilter.month
            });
            setTrafficData(data);
        };
        fetchTraffic();
    }, [trafficFilter]);

    return (
        <DashboardOverview
            realStats={realStats}
            trafficData={trafficData}
            trafficFilter={trafficFilter}
            setTrafficFilter={setTrafficFilter}
            isLoading={isLoading}
        />
    );
}
