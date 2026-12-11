'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // UI-only placeholder: siap dihubungkan ke API login eksternal Anda
    setNotice(
      'Form login dalam mode tampilan (UI-only). Mengarahkan ke dashboard...'
    );
    setTimeout(() => {
      router.push('/');
    }, 600);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#0B438C] via-[#095d82] to-[#009990] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(242,140,27,0.18),_transparent_55%)]" />
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="relative h-12 w-12 rounded-2xl bg-white p-1.5 shadow-md">
            <Image
              src="/images/avisena-logo.png"
              alt="RSU Avisena Cimahi"
              fill
              className="object-contain p-1"
              priority
            />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">RSU Avisena Cimahi</p>
            <p className="text-xs text-teal-100/90">Executive Management Portal</p>
          </div>
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <h1 className="text-3xl font-bold leading-tight">
            Pantau Operasional &amp; Kinerja Rumah Sakit Secara Real-Time
          </h1>
          <p className="text-sm text-teal-100/80 leading-relaxed">
            Akses ringkasan kunjungan Rawat Jalan, IGD, tingkat okupansi tempat
            tidur (BOR), serta arus pendapatan rumah sakit dalam satu layar
            terpadu.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 backdrop-blur-xs">
              <p className="text-xs text-teal-200">Sumber Data</p>
              <p className="text-sm font-semibold mt-1">PostgreSQL SIMRS</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 backdrop-blur-xs">
              <p className="text-xs text-teal-200">Status Akses</p>
              <p className="text-sm font-semibold mt-1">Read-Only Analytics</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-teal-200/60">
          &copy; {new Date().getFullYear()} Avisena Management Dashboard
        </p>
      </div>

      {/* Right Login Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex lg:hidden items-center gap-3 justify-center">
            <div className="relative h-10 w-10 rounded-xl bg-white p-1 ring-1 ring-slate-200 shadow-2xs">
              <Image
                src="/images/avisena-logo.png"
                alt="RSU Avisena Cimahi"
                fill
                className="object-contain p-0.5"
              />
            </div>
            <span className="text-lg font-bold text-[#0B438C]">
              RSU Avisena Cimahi
            </span>
          </div>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="space-y-1.5 pb-4">
              <CardTitle className="text-xl font-bold text-slate-900">
                Masuk ke Dashboard
              </CardTitle>
              <CardDescription className="text-sm text-slate-500">
                Gunakan akun manajemen Anda untuk mengakses laporan rumah sakit.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="username"
                    className="text-xs font-medium text-slate-700"
                  >
                    Username / Email
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <Input
                      id="username"
                      type="text"
                      placeholder="nama@avisena.co.id"
                      className="pl-9"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="text-xs font-medium text-slate-700"
                    >
                      Kata Sandi
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setNotice(
                          'Hubungi administrator IT untuk reset kata sandi.'
                        )
                      }
                      className="text-xs text-teal-600 hover:text-teal-700 font-medium cursor-pointer"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Masukkan kata sandi"
                      className="pl-9 pr-10"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    Ingat sesi saya
                  </label>
                </div>

                {notice && (
                  <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-800">
                    {notice}
                  </div>
                )}

                <Button type="submit" className="w-full h-10">
                  Masuk
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Mode UI Login (tanpa backend auth)</span>
                <Link
                  href="/"
                  className="text-teal-600 hover:text-teal-700 font-medium"
                >
                  Lihat Dashboard &rarr;
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
