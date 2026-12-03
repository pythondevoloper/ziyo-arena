import React, { useEffect, useState } from 'react';
import { X, CreditCard, CheckCircle2, AlertCircle, Play, Trophy } from 'lucide-react';
import type { Attempt, LeaderboardRow, Olympiad, Question, Registration, Student } from '../types';
import {
  formatDuration,
  formatGradeRange,
  formatUzs,
  getPaymentLabel,
  getStatusLabel,
  getStatusTextClass,
} from '../utils/format';

interface OlympiadDetailModalProps {
  olympiad: Olympiad;
  onClose: () => void;
  onStartExam: (
    olympiad: Olympiad,
    student: Student,
    questions: Omit<Question, 'correctOption'>[],
    existingAttempt: Attempt | null,
  ) => void;
}

export const OlympiadDetailModal: React.FC<OlympiadDetailModalProps> = ({
  olympiad,
  onClose,
  onStartExam,
}) => {
  const [questionsTotal, setQuestionsTotal] = useState(olympiad.actualQuestionsCount || olympiad.questionsCount);
  const [topRows, setTopRows] = useState<LeaderboardRow[]>([]);

  // Student entry form: ONLY firstName, lastName, grade
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [grade, setGrade] = useState(8);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Verified state after Check 1 + Check 2
  const [verifiedStudent, setVerifiedStudent] = useState<Student | null>(null);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [sanitizedQuestions, setSanitizedQuestions] = useState<Omit<Question, 'correctOption'>[]>([]);

  // Payment simulation
  const [payMethod, setPayMethod] = useState('Payme');
  const [receiptCode, setReceiptCode] = useState('');

  useEffect(() => {
    fetch(`/api/olympiads/${olympiad.id}`)
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.questionsCount === 'number') setQuestionsTotal(data.questionsCount);
      })
      .catch(() => {});
    fetch(`/api/olympiads/${olympiad.id}/leaderboard`)
      .then((r) => r.json())
      .then((rows) => setTopRows(rows.slice(0, 5)))
      .catch(() => {});
  }, [olympiad.id]);

  const handleEntrySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch(`/api/olympiads/${olympiad.id}/entry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, grade }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerifiedStudent(null);
        setRegistration(null);
        setError(data.error || 'Kirish rad etildi.');
        return;
      }
      setVerifiedStudent(data.student);
      setRegistration(data.registration);
      setAttempt(data.attempt);
      setSanitizedQuestions(data.questions || []);

      if (data.attempt?.isSubmitted) {
        onStartExam(olympiad, data.student, data.questions || [], data.attempt);
      } else if (data.registration.paymentStatus === 'free' || data.registration.paymentStatus === 'paid') {
        onStartExam(olympiad, data.student, data.questions || [], null);
      }
    } catch {
      setError('Server bilan bog‘lanishda xatolik.');
    } finally {
      setBusy(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registration || !verifiedStudent) return;
    setError('');
    setBusy(true);
    try {
      const res = await fetch(`/api/registrations/${registration.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: payMethod, receiptCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'To‘lov tasdiqlanmadi');
      setRegistration(data.registration);
      setSanitizedQuestions(data.questions || []);
      onStartExam(olympiad, verifiedStudent, data.questions || [], null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'To‘lov xatosi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[2px] overflow-y-auto p-4 sm:p-6">
      <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden my-6">
        <div className="flex items-start justify-between gap-6 px-6 py-5 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
              <span>{olympiad.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{formatGradeRange(olympiad.minGrade, olympiad.maxGrade)}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${getStatusTextClass(olympiad.status)}`}>
                {getStatusLabel(olympiad.status)}
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900">{olympiad.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{olympiad.description}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-slate-200 py-5">
              <div>
                <div className="text-xs text-slate-500">Bosqichlar</div>
                <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">{olympiad.stagesCount} ta</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Savollar soni</div>
                <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">{questionsTotal} ta</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Davomiyligi</div>
                <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                  {olympiad.durationMinutes} daqiqa
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Qatnashish narxi</div>
                <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                  {formatUzs(olympiad.priceUzs)}
                </div>
              </div>
            </div>

            <div>
              <h3 className="font-display text-base font-bold text-slate-900 mb-2">Musobaqa qoidalari</h3>
              <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">{olympiad.rules}</p>
            </div>

            <div>
              <h3 className="font-display text-base font-bold text-slate-900 mb-2">Mukofot va sertifikat</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{olympiad.prizeInfo}</p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/70">
              <h3 className="font-display text-sm font-bold text-slate-900 mb-1">Testga kirish</h3>
              <p className="text-xs text-slate-500 mb-4">
                O‘qituvchi bazasida mavjud ism, familiya va sinfingizni kiriting.
              </p>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {registration && registration.paymentStatus === 'pending' && verifiedStudent ? (
                <form onSubmit={handlePaySubmit} className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#D97706]">
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {verifiedStudent.firstName} {verifiedStudent.lastName} · {getPaymentLabel(registration.paymentStatus)}
                    </span>
                  </div>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="Payme">Payme orqali tezkor to‘lov</option>
                    <option value="Click">Click orqali to‘lov</option>
                    <option value="Kvitansiya">Bank kvitansiyasi raqami</option>
                  </select>
                  <input
                    type="text"
                    value={receiptCode}
                    onChange={(e) => setReceiptCode(e.target.value)}
                    placeholder="Kvitansiya kodi (ixtiyoriy)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 px-4 bg-[#D97706] text-white text-xs font-semibold rounded-lg hover:bg-[#B45309] cursor-pointer"
                  >
                    {busy ? 'Tasdiqlanmoqda...' : `To‘lovni tasdiqlash (${formatUzs(olympiad.priceUzs)})`}
                  </button>
                </form>
              ) : verifiedStudent && registration && (registration.paymentStatus === 'free' || registration.paymentStatus === 'paid') ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#059669]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {verifiedStudent.firstName} {verifiedStudent.lastName} ({verifiedStudent.grade}-sinf) tasdiqlandi
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartExam(olympiad, verifiedStudent, sanitizedQuestions, attempt)}
                    className="w-full py-2.5 px-4 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    {attempt?.isSubmitted ? 'Natijani ko‘rish' : 'Testni boshlash'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEntrySubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Ism</label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Masalan: Ali"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Familiya</label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Masalan: Valiyev"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Sinf</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#1D4ED8]"
                    >
                      {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
                        <option key={g} value={g}>
                          {g}-sinf
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 px-4 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? 'Tekshirilmoqda...' : 'Tekshirish va testga o‘tish'}
                  </button>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Namuna bazadagi o‘quvchilar: Ali Valiyev (8-sinf), Madina Tursunova (7-sinf), Jasur Qodirov (10-sinf).
                  </p>
                </form>
              )}
            </div>

            <div className="border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Trophy className="w-4 h-4 text-[#1D4ED8]" />
                <h3 className="font-display text-sm font-bold text-slate-900">Top natijalar</h3>
              </div>
              {topRows.length === 0 ? (
                <p className="text-xs text-slate-500">Hali topshirilgan natijalar yo‘q.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {topRows.map((row) => (
                    <div key={row.studentId} className="py-2 flex items-center justify-between text-xs gap-2">
                      <div className="truncate">
                        <span className="font-mono text-slate-400 mr-1.5 tabular-nums">{row.rank}.</span>
                        <span className="font-medium text-slate-900">{row.studentName}</span>
                      </div>
                      <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                        {row.score} b · {formatDuration(row.durationSeconds)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
