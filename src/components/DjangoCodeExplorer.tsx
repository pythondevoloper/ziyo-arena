import React, { useEffect, useState } from 'react';
import { Copy, Check, FileCode2 } from 'lucide-react';
import type { DjangoFileEntry } from '../types';

export const DjangoCodeExplorer: React.FC = () => {
  const [files, setFiles] = useState<DjangoFileEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('contests/views.py');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/django-files')
      .then((r) => r.json())
      .then((data: DjangoFileEntry[]) => {
        setFiles(data);
        if (data.length > 0 && !data.some((f) => f.path === 'contests/views.py')) {
          setSelectedPath(data[0].path);
        }
      })
      .catch(() => {});
  }, []);

  const currentFile = files.find((f) => f.path === selectedPath) || files[0];

  const handleCopy = async () => {
    if (!currentFile) return;
    await navigator.clipboard.writeText(currentFile.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-8">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Django (Python) loyiha fayllari (`contests` ilovasi)
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Quyida <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">django_olympiad/</code> papkasidagi
          barcha ishga tayyor fayllar: <code className="font-mono text-xs">views.py</code>,{' '}
          <code className="font-mono text-xs">urls.py</code>, <code className="font-mono text-xs">models.py</code>,{' '}
          <code className="font-mono text-xs">forms.py</code> va{' '}
          <code className="font-mono text-xs">templates/contests/</code> shablonlari jamlangan.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-6">
        <div className="text-xs font-semibold text-slate-700 mb-2">SQLite bilan ishga tushirish buyruqlari</div>
        <pre className="font-mono text-xs bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto leading-relaxed">
{`cd django_olympiad
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python manage.py makemigrations contests
python manage.py migrate
python manage.py seed_contests
python manage.py runserver`}
        </pre>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500 mb-3 px-2">Loyiha fayllari</div>
          <div className="space-y-1 max-h-[580px] overflow-y-auto">
            {files.map((f) => {
              const active = currentFile?.path === f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-mono flex items-center gap-2 transition-colors cursor-pointer ${
                    active ? 'bg-[#1D4ED8] text-white font-semibold' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{f.path}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
            <span className="font-mono text-xs font-semibold text-slate-800 truncate">
              {currentFile ? `django_olympiad/${currentFile.path}` : 'Yuklanmoqda...'}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Nusxalandi' : 'Nusxa olish'}
            </button>
          </div>
          <pre className="p-5 font-mono text-xs text-slate-800 overflow-x-auto max-h-[580px] leading-relaxed bg-white">
            {currentFile?.content || ''}
          </pre>
        </div>
      </div>
    </section>
  );
};
