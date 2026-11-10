'use client';

import React from 'react';
import { X } from 'lucide-react';

interface ScheduleFormModalProps {
    onClose: () => void;
    onSubmit: (date: Date) => void;
    isSaving: boolean;
    initialDate?: string | null; // ISO string
    minDate?: Date | string;
    maxDate?: Date | string;
}

export default function ScheduleFormModal({
    onClose,
    onSubmit,
    isSaving,
    initialDate,
    minDate,
    maxDate
}: ScheduleFormModalProps) {
    const isEdit = !!initialDate;

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const dateStr = formData.get('date') as string;
        if (dateStr) {
            onSubmit(new Date(dateStr));
        }
    };

    // Format dates for datetime-local input (YYYY-MM-DDTHH:mm)
    const formatDateForInput = (date: Date | string | undefined | null) => {
        if (!date) return undefined;
        const d = new Date(date);
        return d.toISOString().slice(0, 16);
    };

    const defaultDateValue = formatDateForInput(initialDate) || '';
    const minDateValue = formatDateForInput(minDate);
    const maxDateValue = formatDateForInput(maxDate);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6 relative">
                <button onClick={onClose} className="absolute top-4 right-4 text-slate-300 hover:text-slate-500 transition-colors">
                    <X size={20} />
                </button>

                <h3 className="text-lg font-black text-slate-900 mb-1">
                    {isEdit ? 'Ubah Waktu Keberangkatan' : 'Buat Jadwal Baru'}
                </h3>
                <p className="text-xs text-slate-500 font-medium mb-6">
                    {isEdit
                        ? 'Pindahkan semua rute di jadwal ini ke waktu baru.'
                        : 'Tentukan waktu keberangkatan untuk grup rute baru.'}
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Waktu Keberangkatan</label>
                        <input
                            name="date"
                            type="datetime-local"
                            required
                            defaultValue={defaultDateValue}
                            min={minDateValue}
                            max={maxDateValue}
                            className="w-full border-slate-200 border rounded-xl p-3 text-slate-900 font-bold focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all"
                        />
                        {minDate && maxDate && (
                            <p className="text-[10px] text-slate-400 mt-1.5 font-medium">
                                * Rentang yang diizinkan: <br />
                                <span className="text-slate-600">
                                    {new Date(minDate).toLocaleDateString()} - {new Date(maxDate).toLocaleDateString()}
                                </span>
                            </p>
                        )}
                    </div>

                    <div className="pt-2 flex gap-3">
                        <button type="button" onClick={onClose} className="flex-1 py-2.5 font-bold text-slate-500 hover:bg-slate-50 rounded-xl transition-colors">
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="flex-1 py-2.5 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-600/20 active:scale-95 transition-all"
                        >
                            {isSaving ? 'Menyimpan...' : (isEdit ? 'Simpan Perubahan' : 'Buat Jadwal')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
