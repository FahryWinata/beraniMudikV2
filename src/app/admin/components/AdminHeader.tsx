import React, { useState, useRef, useEffect } from 'react';
import { LogOut, Menu, ChevronDown, User, Settings, Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { UserRole } from '@/actions/auth';

type AdminHeaderProps = {
    title: string;
    adminRegion?: string;
    userRole?: UserRole;
    onToggleSidebar: () => void;
    onLogout: () => void;
};

export default function AdminHeader({ title, adminRegion = 'Admin', userRole, onToggleSidebar, onLogout }: AdminHeaderProps) {
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const getInitials = (name: string) => {
        const parts = name.split(' ');
        if (parts.length >= 2 && parts[0].toLowerCase() === 'admin') return parts[1].substring(0, 2).toUpperCase();
        return name.substring(0, 2).toUpperCase();
    };

    const isSuperAdmin = adminRegion.toLowerCase().includes('super') || userRole === 'SUPER_ADMIN';

    const getRoleLabel = () => {
        if (userRole === 'SUPER_ADMIN') return 'Super Admin';
        if (userRole === 'DUKCAPIL') return 'Verifikator Dukcapil';
        return isSuperAdmin ? 'Super Admin' : 'Admin';
    };

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsProfileOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <header className="h-20 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-40 shadow-sm lg:shadow-none">
            <div className="flex items-center gap-4">
                <button
                    onClick={onToggleSidebar}
                    className="p-2 -ml-2 text-slate-500 hover:bg-slate-100 rounded-lg lg:hidden"
                >
                    <Menu size={24} />
                </button>

                <div>
                    <h2 className="text-lg lg:text-xl font-bold text-slate-900 tracking-tight">{title}</h2>
                    <p className="text-[10px] sm:text-xs text-slate-400 font-medium italic hidden sm:block" suppressHydrationWarning>
                        {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-4 sm:gap-6">
                {/* 🔔 Notifications (Hidden on very small screens) */}
                <button className="hidden sm:flex p-2.5 text-slate-400 hover:bg-slate-50 rounded-xl transition-all relative group">
                    <Bell size={20} className="group-hover:scale-110 transition-transform" />
                    <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
                </button>

                {/* 👤 User Profile Dropdown */}
                <div className="relative" ref={dropdownRef}>
                    <button
                        onClick={() => setIsProfileOpen(!isProfileOpen)}
                        className={`flex items-center gap-2 lg:gap-3 p-1.5 pr-3 rounded-2xl transition-all border ${isProfileOpen ? 'bg-slate-50 border-slate-200 shadow-sm' : 'border-transparent hover:bg-slate-50'
                            }`}
                    >
                        <div className="w-9 h-9 lg:w-10 lg:h-10 bg-blue-100 border border-blue-200 rounded-xl flex items-center justify-center text-blue-700 font-black text-[10px] lg:text-xs shadow-sm">
                            {getInitials(adminRegion)}
                        </div>
                        <div className="text-left hidden sm:block">
                            <p className="text-xs lg:text-sm font-bold text-slate-900 leading-none">{adminRegion}</p>
                            <p className="text-[8px] text-slate-400 font-black uppercase mt-1 tracking-wider">{getRoleLabel()}</p>
                        </div>
                        <motion.div
                            animate={{ rotate: isProfileOpen ? 180 : 0 }}
                            transition={{ duration: 0.3 }}
                            className="text-slate-400"
                        >
                            <ChevronDown size={16} strokeWidth={2.5} />
                        </motion.div>
                    </button>

                    {/* Dropdown Menu */}
                    <AnimatePresence>
                        {isProfileOpen && (
                            <motion.div
                                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                transition={{ duration: 0.2, ease: "easeOut" }}
                                className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-[0_20px_40px_-12px_rgba(0,0,0,0.12)] border border-slate-200 py-1.5 z-50 overflow-hidden"
                            >
                                <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-100">
                                    <p className="text-xs font-black text-slate-900 leading-tight truncate">{adminRegion}</p>
                                    <div className="flex items-center gap-1.5 mt-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">{getRoleLabel()}</span>
                                    </div>
                                </div>

                                <button
                                    onClick={() => {
                                        setIsProfileOpen(false);
                                        onLogout();
                                    }}
                                    className="w-full flex items-center gap-2.5 px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition-colors group cursor-pointer"
                                >
                                    <LogOut size={16} className="text-red-500 group-hover:scale-110 transition-transform" />
                                    <span className="font-black uppercase tracking-wider text-[11px]">Keluar Aplikasi</span>
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </header>
    );
}

