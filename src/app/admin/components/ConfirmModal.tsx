'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X, Loader2 } from 'lucide-react';

type ConfirmModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void>;
    title: string;
    description: string;
    variant?: 'danger' | 'success' | 'warning' | 'info';
    confirmText?: string;
    cancelText?: string;
};

export default function ConfirmModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    description,
    variant = 'info',
    confirmText = 'Konfirmasi',
    cancelText = 'Batal'
}: ConfirmModalProps) {
    const [isLoading, setIsLoading] = useState(false);

    const getVariantStyles = () => {
        switch (variant) {
            case 'danger':
                return {
                    bg: 'bg-red-50',
                    accent: 'bg-red-500',
                    gradient: 'from-red-600 to-red-500',
                    text: 'text-red-600',
                    border: 'border-red-100',
                    icon: AlertCircle
                };
            case 'success':
                return {
                    bg: 'bg-emerald-50',
                    accent: 'bg-emerald-500',
                    gradient: 'from-emerald-600 to-emerald-500',
                    text: 'text-emerald-600',
                    border: 'border-emerald-100',
                    icon: CheckCircle2
                };
            case 'warning':
                return {
                    bg: 'bg-amber-50',
                    accent: 'bg-amber-500',
                    gradient: 'from-amber-600 to-amber-500',
                    text: 'text-amber-600',
                    border: 'border-amber-100',
                    icon: AlertCircle
                };
            default:
                return {
                    bg: 'bg-blue-50',
                    accent: 'bg-blue-500',
                    gradient: 'from-blue-600 to-blue-500',
                    text: 'text-blue-600',
                    border: 'border-blue-100',
                    icon: Info
                };
        }
    };

    const styles = getVariantStyles();
    const Icon = styles.icon;

    const handleConfirm = async () => {
        setIsLoading(true);
        try {
            await onConfirm();
        } finally {
            setIsLoading(false);
            onClose();
        }
    };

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
                        className="relative bg-white rounded-3xl shadow-xl w-full max-w-[340px] overflow-hidden border border-slate-100"
                    >
                        <div className="p-6">
                            <div className="flex flex-col items-center text-center">
                                <div className={`w-12 h-12 ${styles.bg} ${styles.text} rounded-2xl flex items-center justify-center mb-4 border ${styles.border}`}>
                                    <Icon size={24} strokeWidth={2} />
                                </div>

                                <h3 className="text-lg font-bold text-slate-900 mb-1 leading-tight">
                                    {title}
                                </h3>
                                <p className="text-slate-500 text-xs leading-relaxed px-2 mb-6">
                                    {description}
                                </p>

                                <div className="flex gap-2 w-full">
                                    <button
                                        onClick={onClose}
                                        disabled={isLoading}
                                        className="flex-1 py-2.5 rounded-xl bg-slate-50 text-slate-500 font-bold text-[11px] uppercase tracking-wider hover:bg-slate-100 transition-all border border-slate-100"
                                    >
                                        {cancelText}
                                    </button>
                                    <button
                                        onClick={handleConfirm}
                                        disabled={isLoading}
                                        className={`flex-1 py-2.5 rounded-xl ${styles.accent} text-white font-bold text-[11px] uppercase tracking-wider hover:brightness-110 active:scale-95 transition-all shadow-md shadow-slate-200 flex items-center justify-center gap-2`}
                                    >
                                        {isLoading ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            confirmText
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Top Close Icon - Super Minimal */}
                        <button
                            onClick={onClose}
                            className="absolute top-3 right-3 p-1 text-slate-300 hover:text-slate-500 transition-colors"
                        >
                            <X size={16} />
                        </button>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
