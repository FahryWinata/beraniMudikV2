'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, XCircle, AlertCircle, Info, X } from 'lucide-react';

// --- Types ---
export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
    id: string;
    type: ToastType;
    title: string;
    message?: string;
    duration?: number;
}

interface ToastContextType {
    showToast: (toast: Omit<Toast, 'id'>) => void;
    success: (title: string, message?: string) => void;
    error: (title: string, message?: string) => void;
    warning: (title: string, message?: string) => void;
    info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextType>({
    showToast: () => { },
    success: () => { },
    error: () => { },
    warning: () => { },
    info: () => { },
});

export const useToast = () => useContext(ToastContext);

// --- Config ---
const toastConfig: Record<ToastType, {
    icon: React.ElementType;
    bg: string;
    border: string;
    iconColor: string;
    titleColor: string;
    progress: string;
    glow: string;
}> = {
    success: {
        icon: CheckCircle2,
        bg: 'bg-white',
        border: 'border-emerald-200',
        iconColor: 'text-emerald-500',
        titleColor: 'text-emerald-800',
        progress: 'bg-emerald-500',
        glow: 'shadow-emerald-100',
    },
    error: {
        icon: XCircle,
        bg: 'bg-white',
        border: 'border-red-200',
        iconColor: 'text-red-500',
        titleColor: 'text-red-800',
        progress: 'bg-red-500',
        glow: 'shadow-red-100',
    },
    warning: {
        icon: AlertCircle,
        bg: 'bg-white',
        border: 'border-amber-200',
        iconColor: 'text-amber-500',
        titleColor: 'text-amber-800',
        progress: 'bg-amber-500',
        glow: 'shadow-amber-100',
    },
    info: {
        icon: Info,
        bg: 'bg-white',
        border: 'border-blue-200',
        iconColor: 'text-blue-500',
        titleColor: 'text-blue-800',
        progress: 'bg-blue-500',
        glow: 'shadow-blue-100',
    },
};

// --- Individual Toast Component ---
function ToastItem({ toast, onRemove }: { toast: Toast; onRemove: (id: string) => void }) {
    const [progress, setProgress] = useState(100);
    const duration = toast.duration ?? 4000;
    const cfg = toastConfig[toast.type];
    const Icon = cfg.icon;

    useEffect(() => {
        const interval = setInterval(() => {
            setProgress(prev => {
                const next = prev - (100 / (duration / 50));
                if (next <= 0) {
                    clearInterval(interval);
                    return 0;
                }
                return next;
            });
        }, 50);

        const timeout = setTimeout(() => onRemove(toast.id), duration);
        return () => {
            clearInterval(interval);
            clearTimeout(timeout);
        };
    }, [toast.id, duration, onRemove]);

    return (
        <motion.div
            layout
            initial={{ opacity: 0, x: 80, scale: 0.93 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 80, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className={`relative w-full max-w-sm rounded-2xl border ${cfg.bg} ${cfg.border} shadow-xl ${cfg.glow} overflow-hidden pointer-events-auto`}
        >
            {/* Main content */}
            <div className="flex items-start gap-3 p-4 pr-10">
                {/* Icon */}
                <div className={`shrink-0 mt-0.5 ${cfg.iconColor}`}>
                    <Icon size={20} strokeWidth={2} />
                </div>

                {/* Text */}
                <div className="flex-1 min-w-0">
                    <p className={`text-sm font-black leading-snug ${cfg.titleColor}`}>{toast.title}</p>
                    {toast.message && (
                        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed font-medium">{toast.message}</p>
                    )}
                </div>
            </div>

            {/* Close button */}
            <button
                onClick={() => onRemove(toast.id)}
                className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
            >
                <X size={14} strokeWidth={2.5} />
            </button>

            {/* Progress bar */}
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-100">
                <motion.div
                    className={`h-full ${cfg.progress}`}
                    style={{ width: `${progress}%` }}
                    transition={{ ease: 'linear' }}
                />
            </div>
        </motion.div>
    );
}

// --- Provider ---
export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const removeToast = useCallback((id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    const showToast = useCallback((toast: Omit<Toast, 'id'>) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).substring(7)}`;
        setToasts(prev => [...prev.slice(-4), { ...toast, id }]); // max 5 toasts
    }, []);

    const success = useCallback((title: string, message?: string) =>
        showToast({ type: 'success', title, message }), [showToast]);
    const error = useCallback((title: string, message?: string) =>
        showToast({ type: 'error', title, message }), [showToast]);
    const warning = useCallback((title: string, message?: string) =>
        showToast({ type: 'warning', title, message }), [showToast]);
    const info = useCallback((title: string, message?: string) =>
        showToast({ type: 'info', title, message }), [showToast]);

    return (
        <ToastContext.Provider value={{ showToast, success, error, warning, info }}>
            {children}

            {/* Toast Container */}
            <div className="fixed bottom-5 right-5 z-[99999] flex flex-col gap-2.5 w-[340px] max-w-[calc(100vw-2.5rem)] pointer-events-none">
                <AnimatePresence mode="sync">
                    {toasts.map(toast => (
                        <ToastItem key={toast.id} toast={toast} onRemove={removeToast} />
                    ))}
                </AnimatePresence>
            </div>
        </ToastContext.Provider>
    );
}
