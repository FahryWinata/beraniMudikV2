import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Hanya tangani rute /admin
    if (pathname.startsWith('/admin')) {
        const isLoggingOut = request.nextUrl.searchParams.get('logout') === 'true';

        // 1. Jika pengguna membuka halaman login (/admin/login)
        if (pathname === '/admin/login') {
            // Jika ada query ?logout=true, paksa pembersihan cookie dan biarkan tetap di login page
            if (isLoggingOut) {
                const response = NextResponse.next();
                response.cookies.delete('admin_token');
                response.cookies.delete('admin_user_session');
                response.cookies.delete('admin_region');
                response.cookies.set('admin_token', '', { path: '/', maxAge: 0, expires: new Date(0) });
                response.cookies.set('admin_user_session', '', { path: '/', maxAge: 0, expires: new Date(0) });
                response.cookies.set('admin_region', '', { path: '/', maxAge: 0, expires: new Date(0) });
                return response;
            }

            const token = request.cookies.get('admin_token')?.value;
            const sessionCookie = request.cookies.get('admin_user_session')?.value;
            const isAuthenticated = token === 'dishub_authorized_session' && !!sessionCookie;

            // Jika sudah login, redirect ke halaman sesuai perannya
            if (isAuthenticated) {
                let userRole = 'SUPER_ADMIN';
                if (sessionCookie) {
                    try {
                        const parsed = JSON.parse(sessionCookie);
                        if (parsed.role) userRole = parsed.role;
                    } catch {
                        // Ignore parse error
                    }
                }

                if (userRole === 'DUKCAPIL') {
                    return NextResponse.redirect(new URL('/admin/verifikasi-dukcapil', request.url));
                }
                return NextResponse.redirect(new URL('/admin/dashboard', request.url));
            }

            // Jika belum login, izinkan membuka halaman login
            return NextResponse.next();
        }

        const token = request.cookies.get('admin_token')?.value;
        const sessionCookie = request.cookies.get('admin_user_session')?.value;
        const isAuthenticated = token === 'dishub_authorized_session' && !!sessionCookie;

        let userRole = 'SUPER_ADMIN';
        if (sessionCookie) {
            try {
                const parsed = JSON.parse(sessionCookie);
                if (parsed.role) userRole = parsed.role;
            } catch {
                // Ignore parse error
            }
        }

        // 2. Jika membuka root /admin
        if (pathname === '/admin') {
            if (isAuthenticated) {
                return NextResponse.redirect(new URL('/admin/dashboard', request.url));
            }
            return NextResponse.redirect(new URL('/admin/login', request.url));
        }

        // 3. Untuk seluruh halaman admin lainnya: WAJIB TERAUTENTIKASI
        if (!isAuthenticated) {
            const loginUrl = new URL('/admin/login', request.url);
            const response = NextResponse.redirect(loginUrl);
            response.cookies.delete('admin_token');
            response.cookies.delete('admin_user_session');
            response.cookies.delete('admin_region');
            response.cookies.set('admin_token', '', { path: '/', maxAge: 0, expires: new Date(0) });
            response.cookies.set('admin_user_session', '', { path: '/', maxAge: 0, expires: new Date(0) });
            response.cookies.set('admin_region', '', { path: '/', maxAge: 0, expires: new Date(0) });
            return response;
        }

        // 4. Role-based Access Control
        const p = pathname.toLowerCase();
        if (userRole === 'DUKCAPIL') {
            const isAllowed = p.startsWith('/admin/verifikasi') || p.startsWith('/admin/dukcapil');
            if (!isAllowed) {
                return NextResponse.redirect(new URL('/admin/verifikasi-dukcapil', request.url));
            }
        }

        return NextResponse.next();
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        /*
         * Cocokkan semua path kecuali:
         * - api (API routes)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - uploads (file upload publik)
         * - favicon.ico, sitemap.xml, robots.txt
         */
        '/((?!api|_next/static|_next/image|uploads|favicon.ico|sitemap.xml|robots.txt).*)',
    ],
};
