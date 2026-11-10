'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Bus } from 'lucide-react';

export default function Loading() {
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-blue-50/30 backdrop-blur-sm">
            <div className="relative flex flex-col items-center gap-5 px-6">

                {/* 🚌 MINIMALIST ANIMATED BUS LOGO */}
                <div className="relative">
                    {/* Pulsing Glow Effect */}
                    <motion.div
                        animate={{
                            scale: [1, 1.2, 1],
                            opacity: [0.3, 0.6, 0.3]
                        }}
                        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                        className="absolute inset-0 bg-blue-500/10 rounded-full blur-2xl"
                    />

                    {/* Rotating Ring */}
                    <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        className="absolute -inset-2.5 border border-blue-200 border-t-blue-600 rounded-full"
                    />

                    {/* Main Logo Container */}
                    <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.5 }}
                        className="relative w-16 h-16 bg-white rounded-2xl shadow-xl shadow-blue-500/10 border border-blue-100 flex items-center justify-center overflow-hidden"
                    >
                        {/* Animated Background Gradient */}
                        <motion.div
                            animate={{
                                backgroundPosition: ['0% 50%', '100% 50%', '0% 50%']
                            }}
                            transition={{ duration: 3, repeat: Infinity }}
                            className="absolute inset-0 bg-gradient-to-r from-blue-50 via-blue-100 to-blue-50 opacity-40"
                            style={{ backgroundSize: '200% 100%' }}
                        />

                        {/* Bus Icon with Bounce */}
                        <motion.div
                            animate={{
                                y: [0, -4, 0],
                                rotate: [0, -1, 1, 0]
                            }}
                            transition={{
                                duration: 2,
                                repeat: Infinity,
                                ease: "easeInOut"
                            }}
                            className="relative z-10"
                        >
                            <Bus size={28} className="text-blue-600" strokeWidth={2.5} />
                        </motion.div>

                        {/* Shine Effect */}
                        <motion.div
                            animate={{ x: [-80, 160] }}
                            transition={{ duration: 2, repeat: Infinity, repeatDelay: 1 }}
                            className="absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12"
                        />
                    </motion.div>
                </div>

                {/* 📝 COMPACT BRANDING TEXT */}
                <div className="flex flex-col items-center gap-2">
                    <div className="flex items-center gap-1.5 overflow-hidden">
                        <div className="flex">
                            {['B', 'E', 'R', 'A', 'N', 'I'].map((letter, i) => (
                                <motion.span
                                    key={i}
                                    initial={{ y: 15, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: i * 0.05, duration: 0.4 }}
                                    className="text-xl font-black text-slate-900 tracking-tighter"
                                >
                                    {letter}
                                </motion.span>
                            ))}
                        </div>
                        <div className="flex">
                            {['M', 'U', 'D', 'I', 'K'].map((letter, i) => (
                                <motion.span
                                    key={i}
                                    initial={{ y: 15, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: 0.3 + (i * 0.05), duration: 0.4 }}
                                    className="text-xl font-black bg-gradient-to-r from-blue-600 to-blue-500 bg-clip-text text-transparent tracking-tighter"
                                >
                                    {letter}
                                </motion.span>
                            ))}
                        </div>
                    </div>

                    {/* Subtitle */}
                    <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.6 }}
                        className="text-[8px] font-black text-slate-400 uppercase tracking-[0.4em] ml-1"
                    >
                        Dishub Prov. Sulteng
                    </motion.p>

                    {/* Animated Progress Bar */}
                    <div className="w-32 h-0.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                        <motion.div
                            initial={{ x: '-100%' }}
                            animate={{ x: '100%' }}
                            transition={{
                                duration: 1.5,
                                repeat: Infinity,
                                ease: "easeInOut"
                            }}
                            className="h-full w-1/2 bg-gradient-to-r from-blue-400 via-blue-600 to-blue-400 rounded-full"
                        />
                    </div>

                    {/* Loading Dots */}
                    <div className="flex items-center gap-1.5 mt-1.5">
                        {[0, 1, 2].map((i) => (
                            <motion.div
                                key={i}
                                animate={{
                                    scale: [1, 1.3, 1],
                                    opacity: [0.3, 1, 0.3]
                                }}
                                transition={{
                                    duration: 1,
                                    repeat: Infinity,
                                    delay: i * 0.2
                                }}
                                className="w-1.5 h-1.5 bg-blue-500/60 rounded-full"
                            />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
