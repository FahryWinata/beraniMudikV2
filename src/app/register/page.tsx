import RegistrationForm from '@/components/RegistrationForm';

export default function RegisterPage() {
    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 relative">
            <main className="py-8 px-4">
                <RegistrationForm />
            </main>
        </div>
    );
}
