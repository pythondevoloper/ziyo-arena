import React, { useEffect, useState } from 'react';
import type { LeaderboardRow, Olympiad } from '../types';
import { fetchLeaderboard } from '../services/firestoreDb';
import { formatDuration, formatGradeRange, getStatusLabel } from '../utils/format';

interface LeaderboardViewProps {
  olympiads: Olympiad[];
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ olympiads }) => {
  const [selectedId, setSelectedId] = useState<string>(olympiads[0]?.id || '');
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedId && olympiads[0]) {
      setSelectedId(olympiads[0].id);
    }
  }, [olympiads, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    fetchLeaderboard(selectedId)
      .then((data) => setRows(data))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [selectedId]);

  const current = olympiads.find((o) => o.id === selectedId);

  return (
    <section className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Umumiy reyting jadvali
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Musobaqa natijalari to‘plangan ball va sarflangan vaqt asosida tartiblanadi.
          </p>
        </div>

        <div className="w-full md:w-80">
          <label className="block text-xs font-medium text-slate-600 mb-1">Musobaqani tanlang</label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
          >
            {olympiads.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title} ({getStatusLabel(o.status)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {current && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mb-4">
          <span>{current.subject}</span>
          <span aria-hidden="true">·</span>
          <span>{formatGradeRange(current.minGrade, current.maxGrade)}</span>
          <span aria-hidden="true">·</span>
          <span>{getStatusLabel(current.status)}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
            <tr>
              <th className="px-5 py-3.5 font-semibold">O‘rin</th>
              <th className="px-5 py-3.5 font-semibold">O‘quvchi</th>
              <th className="px-5 py-3.5 font-semibold">Sinf</th>
              <th className="px-5 py-3.5 font-semibold text-right">Ball</th>
              <th className="px-5 py-3.5 font-semibold text-right">Sarflangan vaqt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                  Yuklanmoqda...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                  Ushbu musobaqa bo‘yicha hali yakunlangan test natijalari mavjud emas.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.studentId} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-3.5 font-mono font-bold text-slate-900 tabular-nums">
                    {row.rank}-o‘rin
                  </td>
                  <td className="px-5 py-3.5 font-medium text-slate-900">{row.studentName}</td>
                  <td className="px-5 py-3.5 text-slate-600 tabular-nums">{row.grade}-sinf</td>
                  <td className="px-5 py-3.5 text-right font-mono font-bold text-[#1D4ED8] tabular-nums">
                    {row.score} / {row.maxScore}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-slate-600 tabular-nums">
                    {formatDuration(row.durationSeconds)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
