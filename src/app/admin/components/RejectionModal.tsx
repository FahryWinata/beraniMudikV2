'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertCircle, Send, Loader2 } from 'lucide-react';

type RejectionModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (reason: string) => void;
    isUpdating: boolean;
    registrantName: string;
};

const SUGGESTED_REASONS = [
    'Data tidak sesuai KTP',
    'NIK tidak valid',
    'Double registrasi',
    'KTP tidak jelas'
];

export default function RejectionModal({ isOpen, onClose, onConfirm, isUpdating, registrantName }: RejectionModalProps) {
    const [reason, setReason] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!reason.trim()) return;
        onConfirm(reason);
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
                        className="relative bg-white rounded-[32px] shadow-xl w-full max-w-sm overflow-hidden border border-slate-100"
                    >
                        <div className="p-6">
                            <div className="flex items-center gap-3 mb-5">
                                <div className="w-10 h-10 bg-red-50 text-red-500 rounded-xl flex items-center justify-center shrink-0 border border-red-100">
                                    <AlertCircle size={20} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-sm font-bold text-slate-900 truncate">Tolak Pendaftaran</h3>
                                    <p className="text-slate-400 text-[9px] font-bold uppercase tracking-wider truncate">{registrantName}</p>
                                </div>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="space-y-2">
                                    <textarea
                                        value={reason}
                                        onChange={(e) => setReason(e.target.value)}
                                        required
                                        rows={3}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-xs text-slate-900 focus:bg-white focus:border-red-500 focus:ring-4 focus:ring-red-500/5 outline-none transition-all resize-none placeholder:text-slate-300"
                                        placeholder="Berikan alasan penolakan..."
                                    />

                                    <div className="flex flex-wrap gap-1.5">
                                        {SUGGESTED_REASONS.map((r) => (
                                            <button
                                                key={r}
                                                type="button"
                                                onClick={() => setReason(r)}
                                                className={`px-2.5 py-1 rounded-lg text-[9px] font-bold transition-all border ${reason === r
                                                        ? 'bg-red-50 border-red-100 text-red-600'
                                                        : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'
                                                    }`}
                                            >
                                                {r}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="flex-1 py-2.5 rounded-xl text-slate-400 font-bold text-[10px] uppercase tracking-wider hover:bg-slate-50 transition-all"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isUpdating || !reason.trim()}
                                        className="flex-[2] py-2.5 bg-red-600 text-white rounded-xl font-bold text-[10px] uppercase tracking-wider hover:bg-red-700 transition-all shadow-md shadow-red-100 flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isUpdating ? (
                                            <Loader2 className="animate-spin" size={14} />
                                        ) : (
                                            <>
                                                <Send size={14} />
                                                Kirim Penolakan
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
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
