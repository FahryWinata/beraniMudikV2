import LandingPageClient from '@/components/landing/LandingPageClient';
import { getLandingStats } from '@/actions/landing-stats';

// Mengatur agar data selalu segar (tidak tersimpan lama di cache browser)
export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Halaman utama (Server Component)
 * Mengambil data statistik langsung dari server untuk kecepatan maksimal.
 */
export default async function Page() {
  // Mengambil data statistik dari database di sisi server
  const stats = await getLandingStats();

  // Mengirim data tersebut ke komponen client (untuk animasi & grafik)
  return <LandingPageClient initialStats={stats} />;
}
