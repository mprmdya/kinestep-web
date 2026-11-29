import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Activity,
  Heart,
  Baby,
} from 'lucide-react';
import { KinoMascot } from './KinoMascot';
import { useAuth } from '../context/useAuth';

export default function LoginScreen() {
  const { login, loginWithGoogle, register } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Form State Login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Form State Register
  const [regName, setRegName] = useState('');
  const [regChildName, setRegChildName] = useState('');
  const [regChildAge, setRegChildAge] = useState('7 tahun');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');

  // Handler Login
  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!email.trim() || !password) {
      setErrorMessage('Silakan isi email dan kata sandi terlebih dahulu.');
      return;
    }

    try {
      setIsSubmitting(true);
      await login(email, password);
    } catch (err) {
      setErrorMessage(err.message || 'Gagal masuk. Periksa kembali akun Anda.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMessage('');
    try {
      setIsSubmitting(true);
      await loginWithGoogle();
    } catch (err) {
      setErrorMessage(err.message || 'Gagal masuk dengan Google.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handler Demo Login Cepat
  const handleQuickDemoLogin = async () => {
    setErrorMessage('');
    setEmail('rani.kusuma@email.com');
    setPassword('password123');
    try {
      setIsSubmitting(true);
      await login('rani.kusuma@email.com', 'password123');
    } catch (err) {
      setErrorMessage(err.message || 'Gagal menggunakan akun demo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handler Register
  const handleRegister = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!regName.trim() || !regEmail.trim() || !regPassword) {
      setErrorMessage('Harap lengkapi semua bidang yang bertanda wajib.');
      return;
    }

    if (regPassword.length < 6) {
      setErrorMessage('Kata sandi minimal harus terdiri dari 6 karakter.');
      return;
    }

    if (regPassword !== regPasswordConfirm) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    try {
      setIsSubmitting(true);
      await register({
        name: regName,
        email: regEmail,
        password: regPassword,
        childName: regChildName || 'Si Kecil',
        childAge: regChildAge,
      });
      setSuccessMessage('Pendaftaran berhasil! Mengalihkan ke ruang terapi...');
    } catch (err) {
      setErrorMessage(err.message || 'Pendaftaran gagal. Silakan coba kembali.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-gradient-to-br from-blue-50 via-indigo-50/50 to-pink-50 flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      {/* Header Bar */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-500 via-indigo-500 to-purple-500 flex items-center justify-center text-white font-extrabold shadow-sm">
            K
          </div>
          <div>
            <span className="font-extrabold text-slate-900 tracking-tight text-lg">
              Langkah<span className="text-blue-600">Ceria</span>
            </span>
            <span className="hidden sm:inline-block ml-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 bg-white border border-slate-200/80 px-2 py-0.5 rounded-full shadow-2xs">
              Kinestep
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 bg-white/80 backdrop-blur px-3 py-1.5 rounded-full border border-slate-200/60 shadow-2xs">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Sesi Aman & Terenkripsi</span>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl w-full mx-auto my-auto py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Kolom Kiri: Branding & Maskot Kino */}
        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left space-y-6">
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-100/90 to-purple-100/80 text-blue-800 text-xs font-bold px-3.5 py-1.5 rounded-full shadow-2xs border border-blue-200/60">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Platform Terapi & Koordinasi Motorik Anak</span>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 leading-tight">
              Latih Motorik & Refleks Anak Bersama{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600">
                Kino
              </span>
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-3 max-w-lg">
              Hubungkan karpet pintar sensor ESP32, rekam waktu reaksi motorik, dan pantau keseimbangan pijakan si kecil dalam suasana bermain yang seru.
            </p>
          </div>

          {/* Area Interaktif Maskot */}
          <div className="bg-white/80 backdrop-blur border border-white/80 shadow-xl shadow-indigo-100/60 rounded-3xl p-5 flex items-center gap-4 max-w-md">
            <div className="relative shrink-0">
              <KinoMascot mood="happy" className="w-20 h-20 sm:w-24 sm:h-24" />
              <span className="absolute -bottom-1 -right-1 bg-amber-400 text-amber-950 font-extrabold text-[10px] px-2 py-0.5 rounded-full shadow-2xs">
                Kino
              </span>
            </div>
            <div className="text-left">
              <p className="text-xs font-extrabold text-slate-800">
                &ldquo;Halo Bunda & Ayah!&rdquo;
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Kino siap menemani si kecil melatih langkah kaki dan fokus visual hari ini. Yuk masuk ke akun Anda!
              </p>
            </div>
          </div>

          {/* Fitur Utama */}
          <div className="grid grid-cols-2 gap-3 max-w-md w-full pt-1">
            <div className="bg-white/70 border border-slate-100 rounded-2xl p-3 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4" />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-800">Sensor ESP32</p>
                <p className="text-[10px] text-slate-600">Load Cell HX711</p>
              </div>
            </div>

            <div className="bg-white/70 border border-slate-100 rounded-2xl p-3 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-pink-100 text-pink-600 flex items-center justify-center shrink-0">
                <Heart className="w-4 h-4" />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-800">Ruang Terapi</p>
                <p className="text-[10px] text-slate-600">Ramah & Positif</p>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Card Form Login / Register */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl shadow-indigo-100/70 border border-slate-100">
            {/* Tab Navigasi Masuk / Daftar */}
            <div className="flex bg-slate-100 p-1 rounded-2xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold transition duration-200 ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold transition duration-200 ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Daftar Akun Baru
              </button>
            </div>

            {/* Notifikasi Error */}
            {errorMessage && (
              <div className="mb-5 bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-2xl text-xs flex items-center gap-2.5 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span className="font-semibold">{errorMessage}</span>
              </div>
            )}

            {/* Notifikasi Sukses */}
            {successMessage && (
              <div className="mb-5 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-2xl text-xs flex items-center gap-2.5 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span className="font-semibold">{successMessage}</span>
              </div>
            )}

            {/* 1. FORM LOGIN */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1.5">
                    Alamat Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="contoh: rani.kusuma@email.com"
                      autoComplete="email"
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                      Kata Sandi
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        alert(
                          'Untuk reset sandi akun demo, Anda dapat menggunakan email: rani.kusuma@email.com dengan sandi: password123'
                        )
                      }
                      className="text-[11px] font-bold text-blue-600 hover:underline"
                    >
                      Lupa sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      required
                      className="w-full pl-10 pr-11 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-400"
                    />
                    <span className="text-xs font-semibold text-slate-600">Ingat sesi saya</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 sm:py-3.5 px-4 rounded-2xl text-white font-extrabold text-xs sm:text-sm bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 hover:opacity-95 shadow-md shadow-indigo-200 flex items-center justify-center gap-2 transition disabled:opacity-70 cursor-pointer"
                >
                  {isSubmitting ? (
                    <span>Memverifikasi akun...</span>
                  ) : (
                    <>
                      <span>Masuk ke Ruang Terapi</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {/* Divider Akun Demo */}
                <div className="relative my-4 flex items-center justify-center">
                  <div className="border-t border-slate-200 w-full" />
                  <span className="bg-white px-3 text-[10px] font-bold uppercase tracking-wider text-slate-600 shrink-0">
                    Atau Coba Cepat
                  </span>
                </div>

                {/* Tombol Login Google */}
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isSubmitting}
                  className="w-full py-2.5 sm:py-3 px-4 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer mb-2.5 shadow-sm"
                >
                  <span>Masuk dengan Google</span>
                </button>

                {/* Tombol Demo Cepat */}
                <button
                  type="button"
                  onClick={handleQuickDemoLogin}
                  disabled={isSubmitting}
                  className="w-full py-2.5 sm:py-3 px-4 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Masuk Cepat sebagai Bunda Rani (Demo)</span>
                </button>
              </form>
            )}

            {/* 2. FORM REGISTER (DAFTAR AKUN BARU) */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                    Nama Bunda / Ayah / Terapis *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="contoh: Bunda Siti / Ayah Budi"
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                      Nama Anak *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Baby className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={regChildName}
                        onChange={(e) => setRegChildName(e.target.value)}
                        placeholder="contoh: Rayyan"
                        required
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                      Usia Anak
                    </label>
                    <input
                      type="text"
                      value={regChildAge}
                      onChange={(e) => setRegChildAge(e.target.value)}
                      placeholder="contoh: 7 tahun"
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                    Email Pengguna *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="nama@email.com"
                      autoComplete="email"
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                      Kata Sandi *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="min. 6 digit"
                        required
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                      Ulangi Sandi *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={regPasswordConfirm}
                        onChange={(e) => setRegPasswordConfirm(e.target.value)}
                        placeholder="Ulangi sandi"
                        required
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-4 rounded-2xl text-white font-extrabold text-xs sm:text-sm bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 hover:opacity-95 shadow-md shadow-indigo-200 flex items-center justify-center gap-2 transition disabled:opacity-70 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <span>Membuat akun Anda...</span>
                    ) : (
                      <>
                        <span>Daftar & Masuk Ruang Terapi</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          <p className="text-center text-[11px] text-slate-600 mt-4">
            Terhubung dengan Karpet Pijakan Sensor ESP32 Multi-Pad Kinestep
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-6xl w-full mx-auto text-center text-xs text-slate-600 py-2">
        <p>© 2026 LangkahCeria • Aplikasi Terapi Refleks & Motorik Anak</p>
      </footer>
    </div>
  );
}
