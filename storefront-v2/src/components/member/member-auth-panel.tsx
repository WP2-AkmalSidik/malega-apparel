"use client";

import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import { useState } from "react";
import { useMember } from "@/hooks/use-member";
import { isValidIndonesianPhone } from "@/lib/order-builder";
import { useGoogleAuthAvailability } from "@/providers/google-auth-provider";

const INPUT_CLASS =
  "h-12 w-full rounded-2xl border border-ink/15 bg-wall px-4 text-base text-ink placeholder:text-muted transition-all focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25 sm:h-11 sm:rounded-xl sm:px-3.5 sm:text-sm";

interface MemberAuthPanelProps {
  initialMode?: "login" | "register";
  compact?: boolean;
  onSuccess?: () => void;
}

export function MemberAuthPanel({
  initialMode = "login",
  compact = false,
  onSuccess,
}: MemberAuthPanelProps) {
  const { login, register, loginWithGoogle } = useMember();
  const { isGoogleEnabled } = useGoogleAuthAvailability();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPasswordConfirm, setRegPasswordConfirm] = useState("");
  const [regMarketing, setRegMarketing] = useState(true);

  const handleModeSwitch = (next: "login" | "register") => {
    setMode(next);
    setErrorMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!loginIdentifier.trim() || !loginPassword) {
      setErrorMsg("Masukkan email atau nomor WhatsApp beserta kata sandi.");
      return;
    }

    setSubmitting(true);
    try {
      await login(loginIdentifier, loginPassword);
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Email/WhatsApp atau kata sandi tidak sesuai.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!regName.trim()) {
      setErrorMsg("Nama lengkap wajib diisi.");
      return;
    }
    if (!regEmail.trim() || !regEmail.includes("@")) {
      setErrorMsg("Masukkan alamat email yang valid.");
      return;
    }
    if (!isValidIndonesianPhone(regPhone)) {
      setErrorMsg(
        "Nomor WhatsApp harus format Indonesia yang valid (contoh: 081234567890).",
      );
      return;
    }
    if (regPassword.length < 8) {
      setErrorMsg("Kata sandi minimal terdiri dari 8 karakter.");
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      setErrorMsg("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: regName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
        marketingOptIn: regMarketing,
      });
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Pendaftaran member gagal. Silakan periksa kembali data Anda.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (res: CredentialResponse) => {
    const credential = res.credential;
    if (!credential) {
      setErrorMsg("Kredensial autentikasi Google tidak diterima. Silakan coba lagi.");
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithGoogle(credential);
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Autentikasi Google gagal. Silakan coba beberapa saat lagi.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleError = () => {
    setErrorMsg(
      "Autentikasi dengan Google dibatalkan atau gagal. Silakan coba kembali.",
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className={compact ? "space-y-1" : "space-y-2 text-center"}>
        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold-deep">
          Malega Atelier Privilege
        </span>
        <h2
          className={
            compact
              ? "font-serif text-2xl tracking-tight text-ink"
              : "font-serif text-3xl tracking-tight text-ink sm:text-4xl"
          }
        >
          {mode === "login" ? "Masuk ke Akun Member" : "Daftar Anggota Eksklusif"}
        </h2>
        <p className="text-xs leading-relaxed text-muted sm:text-sm">
          {mode === "login"
            ? "Akses voucher member, buku alamat tersimpan untuk checkout 1-klik, dan riwayat pesanan Anda."
            : "Gabung sebagai Member Malega menggunakan email untuk membuka voucher eksklusif dan menyimpan alamat pengiriman."}
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-full border border-ink/12 bg-wall p-1">
        <button
          type="button"
          onClick={() => handleModeSwitch("login")}
          className={`h-10 rounded-full font-mono text-xs uppercase tracking-wider transition-all ${
            mode === "login"
              ? "bg-ink font-semibold text-gold-light shadow-xs"
              : "text-muted hover:text-ink"
          }`}
        >
          Masuk
        </button>
        <button
          type="button"
          onClick={() => handleModeSwitch("register")}
          className={`h-10 rounded-full font-mono text-xs uppercase tracking-wider transition-all ${
            mode === "register"
              ? "bg-ink font-semibold text-gold-light shadow-xs"
              : "text-muted hover:text-ink"
          }`}
        >
          Daftar Member
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-red-800/30 bg-red-50/90 px-4 py-3 text-xs text-red-900 sm:text-sm"
        >
          {errorMsg}
        </div>
      )}

      {mode === "login" ? (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="mlg-login-id"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
            >
              Email atau No. WhatsApp *
            </label>
            <input
              id="mlg-login-id"
              type="text"
              autoComplete="username"
              required
              value={loginIdentifier}
              onChange={(e) => setLoginIdentifier(e.target.value)}
              placeholder="nama@email.com atau 081234567890"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="mlg-login-pw"
                className="block font-mono text-[11px] uppercase tracking-wider text-muted"
              >
                Kata Sandi *
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="font-mono text-[11px] text-gold-deep hover:underline"
              >
                {showPassword ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>
            <input
              id="mlg-login-pw"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className={INPUT_CLASS}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-12 w-full items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-gold-light transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? "Memverifikasi..." : "Masuk ke Akun Member"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="mlg-reg-name"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
            >
              Nama Lengkap *
            </label>
            <input
              id="mlg-reg-name"
              type="text"
              autoComplete="name"
              required
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Contoh: Raka Pratama"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="mlg-reg-email"
                className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
              >
                Email *
              </label>
              <input
                id="mlg-reg-email"
                type="email"
                autoComplete="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="nama@email.com"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="mlg-reg-phone"
                className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
              >
                No. WhatsApp *
              </label>
              <input
                id="mlg-reg-phone"
                type="tel"
                autoComplete="tel"
                required
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="081234567890"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="mlg-reg-pw"
                className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
              >
                Kata Sandi (Min. 8 Karakter) *
              </label>
              <input
                id="mlg-reg-pw"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="mlg-reg-pw2"
                className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
              >
                Konfirmasi Kata Sandi *
              </label>
              <input
                id="mlg-reg-pw2"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={regPasswordConfirm}
                onChange={(e) => setRegPasswordConfirm(e.target.value)}
                placeholder="Ulangi kata sandi"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={regMarketing}
                onChange={(e) => setRegMarketing(e.target.checked)}
                className="h-4 w-4 accent-gold-deep"
              />
              <span>Terima voucher eksklusif &amp; info rilis koleksi via email</span>
            </label>
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="shrink-0 font-mono text-[11px] text-gold-deep hover:underline"
            >
              {showPassword ? "Sembunyikan" : "Tampilkan"}
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-12 w-full items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-gold-light transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting
              ? "Mendaftarkan Akun..."
              : "Daftar & Aktifkan Benefit Member"}
          </button>
        </form>
      )}

      {isGoogleEnabled && (
        <div className="space-y-3 pt-1">
          <div className="relative flex items-center justify-center">
            <div className="h-px w-full border-t border-dashed border-ink/15" />
            <span className="shrink-0 bg-wall-highlight px-3 font-mono text-[10px] uppercase tracking-widest text-muted">
              {mode === "login"
                ? "atau masuk 1-klik dengan Google"
                : "atau daftar instan dengan Google"}
            </span>
            <div className="h-px w-full border-t border-dashed border-ink/15" />
          </div>

          <div className="flex min-h-[44px] w-full justify-center">
            {submitting ? (
              <div className="flex h-11 w-full items-center justify-center rounded-full border border-ink/15 bg-wall px-4 font-mono text-xs text-muted">
                Memverifikasi akun Google...
              </div>
            ) : (
              <div className="flex w-full justify-center">
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={handleGoogleError}
                  useOneTap={false}
                  theme="outline"
                  shape="pill"
                  size="large"
                  text={mode === "login" ? "signin_with" : "signup_with"}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Privilege Highlights */}
      <div className="grid grid-cols-1 gap-2 border-t border-dashed border-ink/15 pt-4 text-xs text-muted sm:grid-cols-3">
        <div className="rounded-2xl border border-ink/10 bg-wall/70 px-3 py-2.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-gold-deep">
            01 · Voucher Member
          </p>
          <p className="mt-0.5 text-[11px] text-ink/85">
            Akses kupon sambutan &amp; diskon tier Silver–Platinum.
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-wall/70 px-3 py-2.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-gold-deep">
            02 · Buku Alamat
          </p>
          <p className="mt-0.5 text-[11px] text-ink/85">
            Simpan banyak alamat &amp; checkout otomatis tanpa ketik ulang.
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-wall/70 px-3 py-2.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-gold-deep">
            03 · Riwayat &amp; Resi
          </p>
          <p className="mt-0.5 text-[11px] text-ink/85">
            Semua transaksi &amp; status pengiriman tersimpan otomatis.
          </p>
        </div>
      </div>
    </div>
  );
}
