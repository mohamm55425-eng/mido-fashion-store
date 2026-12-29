import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, X, Loader2 } from 'lucide-react';
import type { AdminSession } from '../types/store';
import { callRpc } from '../lib/supabase';
import { extractErrorMessage } from '../lib/format';
import { BrandLogo } from './BrandLogo';

interface AdminLoginModalProps {
  open: boolean;
  logoUrl?: string;
  storeName?: string;
  onClose: () => void;
  onSuccess: (session: AdminSession) => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  open,
  logoUrl,
  storeName,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'admin' | 'staff'>('admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!password.trim()) {
      setError('يرجى إدخال كلمة السر.');
      return;
    }
    if (mode === 'staff' && !username.trim()) {
      setError('يرجى إدخال اسم المستخدم.');
      return;
    }

    setLoading(true);
    try {
      const res = await callRpc<AdminSession & { ok: boolean }>('admin_login', {
        p_password: password,
        p_username: mode === 'staff' ? username.trim() : null,
      });
      if (!res?.token) {
        throw new Error('لم يتم إنشاء جلسة دخول صالحة.');
      }
      setPassword('');
      onSuccess({
        token: res.token,
        expires_at: res.expires_at,
        actor_type: res.actor_type,
        actor_name: res.actor_name,
        permissions: res.permissions ?? {},
        is_default_password: Boolean(res.is_default_password),
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 text-[#14162B] shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="إغلاق"
          className="absolute left-4 top-4 rounded-xl p-2 text-[#5C6178] hover:bg-black/5 hover:text-[#14162B] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6 flex flex-col items-center text-center">
          <BrandLogo logoUrl={logoUrl} storeName={storeName} size="lg" className="mb-3" />
          <h2 id="admin-login-title" className="text-xl font-extrabold text-[#14162B]">
            الدخول إلى لوحة التحكم
          </h2>
          <p className="mt-1 text-sm text-[#5C6178]">
            التحقق يتم مباشرة داخل قاعدة البيانات مع حماية ضد المحاولات الخاطئة
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-[#F2EFEA] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('admin');
              setError('');
            }}
            className={`rounded-lg py-2 text-sm font-bold transition-colors cursor-pointer ${
              mode === 'admin' ? 'bg-white text-[#14162B] shadow-sm' : 'text-[#5C6178]'
            }`}
          >
            المدير الرئيسي
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('staff');
              setError('');
            }}
            className={`rounded-lg py-2 text-sm font-bold transition-colors cursor-pointer ${
              mode === 'staff' ? 'bg-white text-[#14162B] shadow-sm' : 'text-[#5C6178]'
            }`}
          >
            حساب موظف
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'staff' && (
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[#14162B]">
                اسم المستخدم
              </label>
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="مثال: ahmed"
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-3 text-sm text-[#14162B] outline-none transition-colors focus:border-[#14162B] focus:bg-white"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#14162B]">
              كلمة السر
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="أدخل كلمة السر"
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] py-3 pl-11 pr-4 text-sm text-[#14162B] outline-none transition-colors focus:border-[#14162B] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5C6178] hover:text-[#14162B] cursor-pointer"
              >
                {showPass ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#14162B] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1f2242] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جاري التحقق...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>دخول آمن</span>
              </>
            )}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-[#5C6178]">
          الاختصار على الكمبيوتر: Ctrl + Shift + A · على الموبايل: ضغطة مطولة على اللوجو
        </p>
      </div>
    </div>
  );
};
