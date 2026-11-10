'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X, Loader2, CheckCircle2, Info } from 'lucide-react';

type ConfirmationModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void> | void;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: 'danger' | 'warning' | 'success' | 'info';
    isLoading?: boolean;
    showCancel?: boolean;
};

export default function ConfirmationModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    description,
    confirmLabel = 'Konfirmasi',
    cancelLabel = 'Batal',
    variant = 'warning',
    isLoading = false,
    showCancel = true
}: ConfirmationModalProps) {

    const variantStyles = {
        danger: {
            bg: 'bg-red-50',
            text: 'text-red-600',
            border: 'border-red-100',
            btnBg: 'bg-red-600',
            btnHover: 'hover:bg-red-700',
            icon: <AlertTriangle size={24} strokeWidth={2} />
        },
        warning: {
            bg: 'bg-amber-50',
            text: 'text-amber-600',
            border: 'border-amber-100',
            btnBg: 'bg-amber-500',
            btnHover: 'hover:bg-amber-600',
            icon: <AlertTriangle size={24} strokeWidth={2} />
        },
        success: {
            bg: 'bg-emerald-50',
            text: 'text-emerald-600',
            border: 'border-emerald-100',
            btnBg: 'bg-emerald-600',
            btnHover: 'hover:bg-emerald-700',
            icon: <CheckCircle2 size={24} strokeWidth={2} />
        },
        info: {
            bg: 'bg-blue-50',
            text: 'text-blue-600',
            border: 'border-blue-100',
            btnBg: 'bg-blue-600',
            btnHover: 'hover:bg-blue-700',
            icon: <Info size={24} strokeWidth={2} />
        }
    };

    const style = variantStyles[variant];

    const [localIsLoading, setLocalIsLoading] = useState(false);

    const handleConfirm = async () => {
        if (!onConfirm) return;

        try {
            setLocalIsLoading(true);
            await onConfirm();
        } finally {
            setLocalIsLoading(false);
            // Note: We don't auto-close here because the parent might want to control closure, 
            // or the parent updates state that unmounts this modal (like in RouteManager).
            // Actually, in ConfirmModal it did close. 
            // In RouteManager: onClose={() => setActionConfirmation(null)}
            // validation might fail. 
            // But typically confirmation modals close on success.
            // Let's NOT auto-close strictly, but RouteManager closes it manually in onConfirm.
            // Wait, RouteManager's onConfirm calls setActionConfirmation(null) at the end. 
            // So we just need to wait for onConfirm to finish so the spinner shows.
        }
    };

    const isBusy = isLoading || localIsLoading;

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 10 }}
                        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-[420px] overflow-hidden border border-slate-100"
                    >
                        {/* Top Accent Line */}
                        <div className={`h-1.5 w-full ${variant === 'danger' ? 'bg-red-500' : variant === 'warning' ? 'bg-amber-500' : variant === 'success' ? 'bg-emerald-500' : 'bg-blue-600'}`} />

                        <div className="p-6">
                            <div className="flex flex-col items-center text-center">
                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-4 border shadow-sm ${style.bg} ${style.text} ${style.border}`}>
                                    {style.icon}
                                </div>

                                <h3 className="text-lg font-black text-slate-900 mb-2 leading-tight">
                                    {title}
                                </h3>

                                <div className="text-slate-600 text-xs font-medium leading-relaxed mb-6 px-3 py-3 rounded-2xl bg-slate-50/80 border border-slate-100 whitespace-pre-line text-left w-full">
                                    {description}
                                </div>

                                <div className="flex gap-3 w-full">
                                    {showCancel && (
                                        <button
                                            onClick={onClose}
                                            disabled={isBusy}
                                            className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs uppercase tracking-wider hover:bg-slate-200 transition-all border border-slate-200"
                                        >
                                            {cancelLabel}
                                        </button>
                                    )}
                                    <button
                                        onClick={handleConfirm}
                                        disabled={isBusy}
                                        className={`${showCancel ? 'flex-[1.5]' : 'w-full'} py-3 rounded-xl text-white font-bold text-xs uppercase tracking-wider active:scale-95 transition-all shadow-md flex items-center justify-center gap-2 ${style.btnBg} ${style.btnHover} disabled:opacity-70 disabled:cursor-not-allowed`}
                                    >
                                        {isBusy ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            confirmLabel
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={onClose}
                            className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                        >
                            <X size={18} />
                        </button>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
