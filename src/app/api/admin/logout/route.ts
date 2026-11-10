import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
    const loginUrl = new URL('/admin/login?logout=true', request.url);
    const response = NextResponse.redirect(loginUrl, { status: 303 });

    const cookieNames = ['admin_token', 'admin_user_session', 'admin_region'];
    for (const name of cookieNames) {
        response.cookies.delete(name);
        response.cookies.set(name, '', {
            path: '/',
            maxAge: 0,
            expires: new Date(0),
        });
    }

    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');

    return response;
}

export async function POST(request: NextRequest) {
    return GET(request);
}
