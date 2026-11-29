import React, { useState } from 'react';
import { useWarung } from '../context/WarungContext';
import { HannaBeeLogo } from './HannaBeeLogo';
import {
  Mail,
  User,
  Phone,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  LogIn,
  UserPlus,
} from 'lucide-react';

export const AuthScreen: React.FC = () => {
  const { login, registerUser, users } = useWarung();
  const [isRegisterMode, setIsRegisterMode] = useState(false);

  // Form Fields
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  // State
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg('Silakan masukkan alamat email Gmail Anda.');
      return;
    }

    if (!cleanEmail.includes('@')) {
      setErrorMsg('Format email tidak valid. Gunakan format seperti nama@gmail.com.');
      return;
    }

    setLoading(true);

    setTimeout(() => {
      if (isRegisterMode) {
        if (!fullName.trim()) {
          setErrorMsg('Nama lengkap pengguna wajib diisi.');
          setLoading(false);
          return;
        }

        const res = registerUser({
          name: fullName.trim(),
          email: cleanEmail,
          password: '',
          phone: phoneNumber.trim(),
        });

        if (!res.success) {
          setErrorMsg(res.message || 'Gagal mendaftar.');
          setLoading(false);
        } else {
          setSuccessMsg('Akun berhasil dibuat! Mengalihkan ke sistem...');
        }
      } else {
        const res = login(cleanEmail);
        if (!res.success) {
          setErrorMsg(res.message || 'Login gagal.');
          setLoading(false);
        } else {
          setSuccessMsg('Login berhasil! Selamat datang.');
        }
      }
    }, 300);
  };

  const handleQuickLogin = (demoEmail: string) => {
    setEmail(demoEmail);
    setErrorMsg('');
    setSuccessMsg('');
    const res = login(demoEmail);
    if (!res.success) {
      setErrorMsg(res.message || 'Login gagal.');
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#faf8ff] flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden">
      {/* Subtle Material Tonal Background Accents */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-[#dce1ff]/60 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-[#ffddb8]/50 rounded-full blur-3xl pointer-events-none" />

      {/* Main Authentication Box */}
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-[#c4c5d7]/40 overflow-hidden relative z-10">
        {/* Brand Header */}
        <div className="bg-[#0037b0] px-6 sm:px-8 pt-7 pb-6 text-center text-white">
          <div className="flex justify-center mb-3">
            <HannaBeeLogo size="md" variant="full" />
          </div>
          <p className="text-xs text-[#ffddb8] font-semibold tracking-wide">
            Jajanan Wareg Seger • 0821-7886-7116
          </p>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white text-[11px] font-medium mt-3">
            <ShieldCheck size={13} className="text-[#4edea3]" />
            <span>Sistem Otentikasi Akses Warung</span>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-[#c4c5d7]/30 bg-[#f2f3ff] p-1.5 gap-1">
          <button
            type="button"
            id="auth-tab-login"
            onClick={() => {
              setIsRegisterMode(false);
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              !isRegisterMode
                ? 'bg-[#1d4ed8] text-white shadow-xs'
                : 'text-[#434655] hover:text-[#131b2e] hover:bg-[#e2e7ff]'
            }`}
          >
            <LogIn size={15} />
            <span>Masuk (Log In)</span>
          </button>

          <button
            type="button"
            id="auth-tab-register"
            onClick={() => {
              setIsRegisterMode(true);
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              isRegisterMode
                ? 'bg-[#1d4ed8] text-white shadow-xs'
                : 'text-[#434655] hover:text-[#131b2e] hover:bg-[#e2e7ff]'
            }`}
          >
            <UserPlus size={15} />
            <span>Daftar Akun Baru</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-[#ffdad6] border border-[#ba1a1a]/30 rounded-xl text-xs text-[#93000a] flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 text-[#ba1a1a] mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-[#006a48]/10 border border-[#006a48]/30 rounded-xl text-xs text-[#004f35] flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0 text-[#004f35]" />
              <span>{successMsg}</span>
            </div>
          )}

          {isRegisterMode && (
            <div>
              <label className="block text-xs font-bold text-[#131b2e] mb-1.5">
                Nama Lengkap Pengguna <span className="text-[#ba1a1a]">*</span>
              </label>
              <div className="relative">
                <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#747686]" />
                <input
                  id="auth-fullname-input"
                  type="text"
                  required
                  placeholder="Contoh: Iyan / Kasir Siang"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#f2f3ff] border border-[#c4c5d7]/70 rounded-xl text-sm text-[#131b2e] placeholder-[#747686] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8] transition"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#131b2e] mb-1.5">
              Alamat Gmail <span className="text-[#ba1a1a]">*</span>
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#747686]" />
              <input
                id="auth-email-input"
                type="email"
                required
                placeholder="nama.user@gmail.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 bg-[#f2f3ff] border border-[#c4c5d7]/70 rounded-xl text-sm text-[#131b2e] placeholder-[#747686] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8] transition"
              />
            </div>
            <p className="text-[10px] text-[#747686] mt-1">
              Gunakan akun Gmail Anda untuk identitas login.
            </p>
          </div>

          {isRegisterMode && (
            <div>
              <label className="block text-xs font-bold text-[#131b2e] mb-1.5">
                Nomor WhatsApp (Opsional)
              </label>
              <div className="relative">
                <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#747686]" />
                <input
                  id="auth-phone-input"
                  type="tel"
                  placeholder="082178867116"
                  value={phoneNumber}
                  onChange={e => setPhoneNumber(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#f2f3ff] border border-[#c4c5d7]/70 rounded-xl text-sm text-[#131b2e] placeholder-[#747686] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#1d4ed8] transition"
                />
              </div>
            </div>
          )}

          {!isRegisterMode && (
            <div className="p-3 bg-[#ffddb8]/50 border border-[#fea619]/40 rounded-xl text-xs text-[#2a1700] flex items-center gap-2">
              <Sparkles size={16} className="shrink-0 text-[#855300]" />
              <span>Password telah dinonaktifkan. Anda dapat langsung masuk hanya dengan memilih akun atau memasukkan email Gmail.</span>
            </div>
          )}

          <button
            type="submit"
            id="auth-submit-button"
            disabled={loading}
            className="w-full py-3 bg-[#1d4ed8] hover:bg-[#0037b0] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Memproses...</span>
              </span>
            ) : isRegisterMode ? (
              <>
                <UserPlus size={16} />
                <span>Buat Akun &amp; Masuk Langsung</span>
              </>
            ) : (
              <>
                <LogIn size={16} />
                <span>Masuk ke Aplikasi</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        {/* Quick Demo Access Bar */}
        {!isRegisterMode && (
          <div className="px-6 sm:px-7 pb-6 pt-3 border-t border-[#c4c5d7]/30 bg-[#f2f3ff]/60">
            <p className="text-[11px] font-semibold text-[#434655] mb-2.5 flex items-center gap-1.5">
              <Sparkles size={13} className="text-[#855300]" />
              <span>Pilih Akun (Masuk 1-Klik Tanpa Password):</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {users.filter(u => u.isActive).map(u => (
                <button
                  key={u.id}
                  type="button"
                  id={`quick-login-${u.id}`}
                  onClick={() => handleQuickLogin(u.email)}
                  className="p-2.5 bg-white border border-[#c4c5d7]/50 hover:border-[#1d4ed8] hover:bg-[#eaedff]/50 rounded-xl text-left transition text-xs shadow-2xs group cursor-pointer"
                >
                  <div className="font-bold text-[#131b2e] flex items-center gap-1.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-[#1d4ed8]" />
                    <span className="truncate">{u.name}</span>
                  </div>
                  <div className="text-[10px] text-[#747686] truncate">{u.email}</div>
                  <div className="text-[10px] text-[#0037b0] font-semibold mt-1 group-hover:underline">Masuk Langsung →</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer Note */}
        <div className="p-3 bg-[#eaedff]/60 border-t border-[#c4c5d7]/30 text-center">
          <p className="text-[10px] text-[#434655]">
            HannaBee POS • Seluruh staf &amp; operator memiliki tingkat hak akses yang setara.
          </p>
        </div>
      </div>
    </div>
  );
};
