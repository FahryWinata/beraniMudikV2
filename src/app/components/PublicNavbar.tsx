import React, { useState, useEffect } from 'react';
import { Bus, Menu, X, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function PublicNavbar() {
    const [scrolled, setScrolled] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const pathname = usePathname();

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 50);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const menuItems = [
        { label: 'Beranda', href: '/' },
        { label: 'Tata Cara', href: '/#tata-cara' },
        { label: 'Cek Kuota', href: '/#kuota' },
        { label: 'Info', href: '/#info' },
        { label: 'Kontak', href: '/#kontak' },
    ];

    const toggleMenu = () => setIsOpen(!isOpen);

    return (
        <nav className={`fixed w-full z-50 transition-all duration-300 ${scrolled ? 'bg-white/90 backdrop-blur-md shadow-sm py-3' : 'bg-transparent py-5'}`}>
            <div className="container mx-auto px-4 md:px-6 flex justify-between items-center">
                <Link href="/" className="flex items-center gap-3 group">
                    <div className="bg-blue-900 p-2 rounded-xl group-hover:scale-105 transition-transform duration-300">
                        <Bus className="text-white w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="font-bold text-lg leading-tight text-blue-900">
                            BERANI MUDIK <span className="text-amber-500">2026</span>
                        </h1>
                        <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 group-hover:text-blue-600 transition-colors">Dishub Prov. Sulawesi Tengah</p>
                    </div>
                </Link>

                {/* Desktop Menu */}
                <div className="hidden md:flex items-center gap-8 text-sm font-bold text-slate-600">
                    {menuItems.map((item) => (
                        <Link
                            key={item.label}
                            href={item.href}
                            className="hover:text-blue-600 transition-colors relative after:content-[''] after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-[2px] after:bg-blue-600 hover:after:w-full after:transition-all"
                        >
                            {item.label}
                        </Link>
                    ))}
                    <div className="h-6 w-[1px] bg-slate-200"></div>
                    <Link href="/cek-status" className="hover:text-amber-600 transition-colors">Cek Status</Link>
                    <Link
                        href="/login"
                        className="bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 active:scale-95 flex items-center gap-2"
                    >
                        Masuk
                        <ChevronRight size={16} />
                    </Link>
                </div>

                {/* Mobile Hamburger */}
                <button onClick={toggleMenu} className="md:hidden text-slate-700 p-2 hover:bg-slate-100 rounded-lg transition-colors">
                    {isOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
            </div>

            {/* Mobile Menu Overlay */}
            {isOpen && (
                <div className="absolute top-full left-0 w-full bg-white border-t border-slate-100 shadow-xl p-4 flex flex-col gap-4 md:hidden animate-in slide-in-from-top-4 duration-300">
                    {menuItems.map((item) => (
                        <Link
                            key={item.label}
                            href={item.href}
                            onClick={() => setIsOpen(false)}
                            className="text-slate-600 font-bold p-2 hover:bg-slate-50 rounded-lg"
                        >
                            {item.label}
                        </Link>
                    ))}
                    <hr className="border-slate-100" />
                    <Link
                        href="/cek-status"
                        onClick={() => setIsOpen(false)}
                        className="text-amber-600 font-bold p-2 hover:bg-amber-50 rounded-lg"
                    >
                        Cek Status Pendaftaran
                    </Link>
                    <Link
                        href="/register"
                        onClick={() => setIsOpen(false)}
                        className="bg-blue-600 text-white text-center font-bold py-3 rounded-xl shadow-lg shadow-blue-200"
                    >
                        Daftar Sekarang
                    </Link>
                </div>
            )}
        </nav>
    );
}
