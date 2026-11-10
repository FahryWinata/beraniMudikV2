'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getCurrentAdmin } from '@/actions/auth';

export default function AdminRootPage() {
    const router = useRouter();

    useEffect(() => {
        const check = async () => {
            try {
                const user = await getCurrentAdmin();
                if (!user) {
                    router.replace('/admin/login');
                } else if (user.role === 'DUKCAPIL') {
                    router.replace('/admin/verifikasi-dukcapil');
                } else {
                    router.replace('/admin/dashboard');
                }
            } catch {
                router.replace('/admin/login');
            }
        };
        check();
    }, [router]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
            <div className="flex flex-col items-center gap-4">
                <div className="animate-spin w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full"></div>
                <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">Mengarahkan...</p>
            </div>
        </div>
    );
}
