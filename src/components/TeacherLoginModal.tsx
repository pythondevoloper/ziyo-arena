import React, { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../firebase';
import { loginTeacher, signInTeacherWithGoogle } from '../services/firestoreDb';
import type { TeacherUser } from '../types';

interface TeacherLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (teacher: TeacherUser) => void;
}

export const TeacherLoginModal: React.FC<TeacherLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setFbUser(u));
    return () => unsub();
  }, []);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleBusy(true);
    try {
      await signInTeacherWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google bilan kirishda xatolik yuz berdi.');
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const teacher = await loginTeacher(username, password);
      setUsername('');
      setPassword('');
      onSuccess(teacher);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login yoki parol noto‘g‘ri.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-slate-900">O‘qituvchi kirishi</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-600">
            Ma’lumotlar doimiy saqlanishi uchun Google hisobingizni ulang, so‘ng panel login va parolini kiriting. Boshlang‘ich: <span className="font-mono text-slate-800">ustoz</span> / <span className="font-mono text-slate-800">ustoz123</span>
          </p>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {fbUser ? (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span className="truncate font-medium">{fbUser.email}</span>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="text-[11px] font-semibold text-emerald-700 hover:underline shrink-0 cursor-pointer"
              >
                Almashtirish
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={googleBusy}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 border border-slate-300 bg-white text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              {googleBusy ? 'Ulanmoqda...' : '1. Google hisob bilan ulanish'}
            </button>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Foydalanuvchi nomi (username)</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ustoz"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Parol</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !fbUser}
              className="w-full py-2.5 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Tekshirilmoqda...' : 'Kirish'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
