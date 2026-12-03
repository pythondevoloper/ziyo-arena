import React, { useEffect, useRef, useState } from 'react';
import { Clock, Award, CheckCircle2, X } from 'lucide-react';
import type { Attempt, CorrectOption, LeaderboardRow, Olympiad, Question, Student } from '../types';
import { formatDuration, formatGradeRange } from '../utils/format';

interface ExamSessionModalProps {
  olympiad: Olympiad;
  questions: Omit<Question, 'correctOption'>[];
  student: Student;
  existingAttempt: Attempt | null;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
}

export const ExamSessionModal: React.FC<ExamSessionModalProps> = ({
  olympiad,
  questions,
  student,
  existingAttempt,
  onClose,
  onSubmitted,
}) => {
  const totalSeconds = olympiad.durationMinutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [answers, setAnswers] = useState<Record<string, CorrectOption>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedAttempt, setSubmittedAttempt] = useState<Attempt | null>(existingAttempt);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (submittedAttempt) {
      fetch(`/api/olympiads/${olympiad.id}/leaderboard`)
        .then((r) => r.json())
        .then((rows) => setLeaderboard(rows))
        .catch(() => {});
    }
  }, [submittedAttempt, olympiad.id]);

  const handleSubmit = async () => {
    if (submitting || submittedAttempt) return;
    setSubmitting(true);
    const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    try {
      const res = await fetch(`/api/olympiads/${olympiad.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.id,
          answers,
          durationSeconds: elapsed,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubmittedAttempt(data);
        await onSubmitted();
      }
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (submittedAttempt) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submittedAttempt]);

  const myRankRow = leaderboard.find((r) => r.studentId === student.id);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] overflow-y-auto p-4 sm:p-6">
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden my-4">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500">
              {student.firstName} {student.lastName} · {student.grade}-sinf · {formatGradeRange(olympiad.minGrade, olympiad.maxGrade)}
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">{olympiad.title}</h2>
          </div>

          <div className="flex items-center gap-4">
            {!submittedAttempt && (
              <div className="flex items-center gap-2 text-right">
                <Clock className={`w-4 h-4 ${secondsLeft < 120 ? 'text-red-600' : 'text-[#1D4ED8]'}`} />
                <span
                  className={`font-mono text-lg font-bold tabular-nums ${
                    secondsLeft < 120 ? 'text-red-600' : 'text-slate-900'
                  }`}
                >
                  {formatDuration(secondsLeft)}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Yopish"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {submittedAttempt ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3 text-[#059669]">
              <CheckCircle2 className="w-6 h-6" />
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">Test yakunlandi</h3>
                <p className="text-sm text-slate-600">Ballingiz hisoblandi va reyting jadvaliga saqlandi.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-slate-200 py-5">
              <div>
                <div className="text-xs text-slate-500">To‘plangan ball</div>
                <div className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">
                  {submittedAttempt.score} / {submittedAttempt.maxScore}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Sarflangan vaqt</div>
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatDuration(submittedAttempt.durationSeconds)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Reyting o‘rni</div>
                <div className="font-mono text-2xl font-bold text-[#059669] tabular-nums mt-1">
                  {myRankRow ? `${myRankRow.rank}-o‘rin / ${leaderboard.length}` : 'Hisoblanmoqda'}
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-6 bg-slate-50">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-slate-500">Elektron sertifikat</div>
                  <div className="font-display text-lg font-bold text-slate-900 mt-1">
                    {student.firstName} {student.lastName}
                  </div>
                  <div className="text-sm text-slate-600 mt-0.5">{student.grade}-sinf o‘quvchisi</div>
                  <p className="text-xs text-slate-600 mt-3 max-w-md">
                    “{olympiad.title}” musobaqasida {submittedAttempt.score}/{submittedAttempt.maxScore} ball to‘plaganligi
                    uchun taqdirlanadi.
                  </p>
                </div>
                <Award className="w-10 h-10 text-[#1D4ED8] shrink-0" />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Yopish
              </button>
            </div>
          </div>
        ) : questions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-slate-600 text-sm mb-4">
              O‘qituvchi hali ushbu musobaqa uchun savollar qo‘shmagan.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-900 text-white text-sm rounded-lg cursor-pointer"
            >
              Orqaga
            </button>
          </div>
        ) : (
          <div className="p-6 space-y-6">
            {questions.map((q, idx) => {
              const selected = answers[q.id];
              const options: { key: CorrectOption; text: string }[] = [
                { key: 'A', text: q.optionA },
                { key: 'B', text: q.optionB },
                { key: 'C', text: q.optionC },
                { key: 'D', text: q.optionD },
              ];
              return (
                <div key={q.id} className="border-b border-slate-200 pb-6 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                    <span>
                      {q.stageNumber}-bosqich · {idx + 1}-savol
                    </span>
                    <span className="font-mono font-semibold text-slate-700 tabular-nums">{q.points} ball</span>
                  </div>
                  <p className="text-sm sm:text-base font-medium text-slate-900 mb-3.5">{q.text}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {options.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.key }))}
                        className={`text-left px-4 py-3 rounded-lg border text-sm transition-colors cursor-pointer flex items-start gap-2.5 ${
                          selected === opt.key
                            ? 'border-[#1D4ED8] bg-blue-50/70 text-slate-900 font-medium'
                            : 'border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <span className="font-mono font-semibold text-slate-500">{opt.key}.</span>
                        <span>{opt.text}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}

            <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
              <div className="text-xs text-slate-500 tabular-nums">
                Belgilangan savollar: {Object.keys(answers).length} / {questions.length}
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="px-6 py-2.5 bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Tekshirilmoqda...' : 'Testni yakunlash va yuborish'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
