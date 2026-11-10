'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, X, Loader2, AlertCircle } from 'lucide-react';

type DeleteConfirmationModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void>;
    title: string;
    description: string;
};

export default function DeleteConfirmationModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    description
}: DeleteConfirmationModalProps) {
    const [isDeleting, setIsDeleting] = useState(false);

    const handleConfirm = async () => {
        setIsDeleting(true);
        try {
            await onConfirm();
        } finally {
            setIsDeleting(false);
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
                                <div className="w-12 h-12 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mb-4 border border-red-100">
                                    <Trash2 size={24} strokeWidth={2} />
                                </div>

                                <h3 className="text-lg font-bold text-slate-900 mb-1 leading-tight">
                                    Hapus Data?
                                </h3>
                                <div className="space-y-3 px-2 mb-6">
                                    <p className="text-slate-500 text-xs leading-relaxed">
                                        Anda akan menghapus data <span className="text-slate-900 font-bold underline decoration-red-200 underline-offset-2 italic">"{title}"</span>.
                                    </p>
                                    <div className="flex items-start gap-2 text-left justify-center">
                                        <AlertCircle className="text-red-500 mt-0.5 shrink-0" size={12} />
                                        <p className="text-[10px] text-red-600 font-semibold leading-normal tracking-tight">
                                            {description}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex gap-2 w-full">
                                    <button
                                        onClick={onClose}
                                        disabled={isDeleting}
                                        className="flex-1 py-2.5 rounded-xl bg-slate-50 text-slate-500 font-bold text-[11px] uppercase tracking-wider hover:bg-slate-100 transition-all border border-slate-100"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        onClick={handleConfirm}
                                        disabled={isDeleting}
                                        className="flex-[1.2] py-2.5 rounded-xl bg-red-600 text-white font-bold text-[11px] uppercase tracking-wider hover:bg-red-700 active:scale-95 transition-all shadow-md shadow-red-100 flex items-center justify-center gap-2"
                                    >
                                        {isDeleting ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            'Hapus Permanen'
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>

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
