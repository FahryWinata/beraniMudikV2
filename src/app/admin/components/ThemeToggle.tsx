'use client';

import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Moon, Sun } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';

const SPRING_PRESS = { type: 'spring' as const, stiffness: 550, damping: 30, restSpeed: 10 };
const TRANSITION_SPIN = { duration: 0.3, ease: [0.23, 1, 0.32, 1] as const };

export default function ThemeToggle() {
    const [isDark, setIsDark] = useState(false);
    const [mounted, setMounted] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        setMounted(true);
        const saved = localStorage.getItem('admin_theme');
        const dark = saved === 'dark';
        setIsDark(dark);
        document.documentElement.classList.toggle('dark', dark);
    }, []);

    const applyTheme = (next: boolean) => {
        setIsDark(next);
        localStorage.setItem('admin_theme', next ? 'dark' : 'light');
        document.documentElement.classList.toggle('dark', next);
        window.dispatchEvent(new CustomEvent('admin-theme-change', { detail: next }));
    };

    const toggleTheme = async () => {
        const next = !isDark;
        const prefersReduced =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const doc = document as Document & {
            startViewTransition?: (cb: () => void) => { ready: Promise<void> };
        };

        if (!doc.startViewTransition || prefersReduced || !buttonRef.current) {
            applyTheme(next);
            return;
        }

        const { top, left, width, height } = buttonRef.current.getBoundingClientRect();
        const x = left + width / 2;
        const y = top + height / 2;
        const maxRadius = Math.hypot(
            Math.max(left, window.innerWidth - left),
            Math.max(top, window.innerHeight - top)
        );

        const transition = doc.startViewTransition(() => {
            flushSync(() => {
                applyTheme(next);
            });
        });

        await transition.ready;

        document.documentElement.animate(
            {
                clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${maxRadius}px at ${x}px ${y}px)`,
                ],
            },
            {
                duration: 450,
                easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
                pseudoElement: '::view-transition-new(root)',
            }
        );
    };

    if (!mounted) {
        return (
            <div
                aria-hidden="true"
                className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50"
            />
        );
    }

    return (
        <MotionConfig reducedMotion="user">
            <motion.button
                ref={buttonRef}
                type="button"
                onClick={toggleTheme}
                whileTap={{ scale: 0.97 }}
                transition={SPRING_PRESS}
                aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
                title={isDark ? 'Mode Terang' : 'Mode Gelap'}
                className="relative flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
                <span className="relative inline-flex items-center justify-center w-5 h-5 pointer-events-none">
                    <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                            key={isDark ? 'sun' : 'moon'}
                            initial={{ opacity: 0, scale: 0.5, rotate: -90, filter: 'blur(2px)' }}
                            animate={{
                                opacity: 1,
                                scale: 1,
                                rotate: 0,
                                filter: 'blur(0px)',
                                transition: TRANSITION_SPIN,
                            }}
                            exit={{
                                opacity: 0,
                                scale: 0.5,
                                rotate: 90,
                                filter: 'blur(2px)',
                                transition: TRANSITION_SPIN,
                            }}
                            className="inline-flex items-center justify-center"
                        >
                            {isDark ? <Sun size={18} /> : <Moon size={18} />}
                        </motion.span>
                    </AnimatePresence>
                </span>
            </motion.button>
        </MotionConfig>
    );
}
