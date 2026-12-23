import { useState, useEffect, useMemo } from 'react';
import { useTodayKey } from '../lib/useTodayKey';
import { CalendarDays, Plus, Trash2, Award, Clock, Calendar as CalendarIcon, X, Edit3 } from 'lucide-react';
import { COLLECTIONS } from '../firebase';
import { migrateLocalArray } from '../lib/migrateLocal';
import { useFirestoreCollection } from '../lib/useFirestoreCollection';

interface ExamItem {
  id: string;
  courseName: string;
  date: string;
  time: string;
  grade: string;
}

function dateInfo(value: string) {
  const empty = { day: '', month: '', label: 'טרם נקבע תאריך', shortLabel: 'טרם נקבע תאריך', countdown: '', past: false, soon: false };
  if (!value) return empty;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return { ...empty, label: value, shortLabel: value };
  const date = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((date.getTime() - today.getTime()) / 86400000);
  let countdown = '';
  if (diff === 0) countdown = 'היום';
  else if (diff === 1) countdown = 'מחר';
  else if (diff > 1) countdown = `בעוד ${diff} ימים`;
  return {
    day: String(d),
    month: date.toLocaleDateString('he-IL', { month: 'short' }),
    label: date.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    shortLabel: date.toLocaleDateString('he-IL', { weekday: 'long' }),
    countdown,
    past: diff < 0,
    soon: diff >= 0 && diff <= 7,
  };
}

export function ExamsPage() {
  useTodayKey(); // רענון הספירה לאחור כשהיום מתחלף
  const { items, add, save, remove } = useFirestoreCollection<ExamItem>(COLLECTIONS.exams);
  const exams = useMemo(() => {
    // מיון לפי תאריך ואז לפי שעה; מבחנים בלי תאריך מופיעים בסוף
    return [...items].sort((a, b) => {
      if (!a.date && !b.date) return (a.courseName || '').localeCompare(b.courseName || '');
      if (!a.date) return 1;
      if (!b.date) return -1;
      const byDate = a.date.localeCompare(b.date);
      if (byDate !== 0) return byDate;
      return (a.time || '').localeCompare(b.time || '');
    });
  }, [items]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [courseName, setCourseName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examTime, setExamTime] = useState('');
  const [examGrade, setExamGrade] = useState('');

  useEffect(() => {
    void migrateLocalArray('academic-hub-exams-data', COLLECTIONS.exams);
  }, []);

  const closeModal = () => {
    setCourseName('');
    setExamDate('');
    setExamTime('');
    setExamGrade('');
    setEditingId(null);
    setIsModalOpen(false);
  };

  const openAdd = () => {
    closeModal();
    setIsModalOpen(true);
  };

  const openEdit = (exam: ExamItem) => {
    setEditingId(exam.id);
    setCourseName(exam.courseName ?? '');
    setExamDate(exam.date ?? '');
    setExamTime(exam.time ?? '');
    setExamGrade(exam.grade ?? '');
    setIsModalOpen(true);
  };

  const addExam = async () => {
    if (!courseName.trim()) return;

    const data = {
      courseName: courseName.trim(),
      date: examDate.trim(),
      time: examTime.trim(),
      grade: examGrade.trim(),
    };

    if (editingId) {
      // עדכון מבחן קיים בלבד (merge) — שאר השדות נשמרים כמו שהם
      const existing = items.find((e) => e.id === editingId);
      if (existing) await save({ ...existing, ...data });
    } else {
      await add(data);
    }

    closeModal();
  };

  const deleteExam = (id: string) => {
    void remove(id);
  };

  return (
    <div dir="rtl" className="w-full max-w-6xl mx-auto bg-white rounded-2xl md:rounded-3xl shadow-sm border border-stone-100 p-4 md:p-8 font-sans">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-stone-900 flex items-center gap-2">
            <CalendarDays className="w-6 h-6 md:w-7 md:h-7 text-indigo-600" />
            לוח מבחנים
          </h1>
          <p className="text-stone-500 text-xs md:text-sm mt-1">מעקב אחר כל מועדי המבחנים, השעות והציונים בתואר.</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 bg-stone-900 text-white px-5 py-2.5 rounded-2xl font-medium hover:bg-stone-800 transition shadow-xs cursor-pointer text-sm"
        >
          <Plus size={18} />
          הוספת מבחן חדש
        </button>
      </div>

      {exams.length === 0 ? (
        <div className="text-center py-16 bg-stone-50 rounded-2xl border border-dashed border-stone-200">
          <CalendarDays className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <h3 className="text-stone-700 font-bold text-base">אין עדיין מבחנים ברשימה</h3>
          <p className="text-stone-400 text-xs mt-1 mb-4">הוסיפי את המבחן הראשון שלך כדי לעקוב אחרי התאריכים והציונים.</p>
          <button
            onClick={openAdd}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-medium hover:bg-indigo-700 transition cursor-pointer"
          >
            הוסף מבחן ראשון
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-stone-100 overflow-hidden rounded-3xl border border-stone-200/70 bg-white">
          {exams.map((exam) => {
            const info = dateInfo(exam.date);
            return (
              <li
                key={exam.id}
                className={`flex items-center gap-3 px-3 py-3.5 transition hover:bg-stone-50/70 sm:gap-4 sm:px-5 sm:py-4 ${info.past ? 'opacity-60' : ''}`}
              >
                {/* בלוק תאריך */}
                <div
                  className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl sm:h-16 sm:w-16 ${
                    info.day ? (info.past ? 'bg-stone-100 text-stone-500' : 'bg-indigo-50 text-indigo-700') : 'bg-stone-50 text-stone-300'
                  }`}
                >
                  {info.day ? (
                    <>
                      <span className="text-xl font-bold leading-none sm:text-2xl">{info.day}</span>
                      <span className="mt-1 text-[10px] font-medium sm:text-[11px]">{info.month}</span>
                    </>
                  ) : (
                    <CalendarIcon size={20} />
                  )}
                </div>

                {/* פרטי המבחן */}
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-stone-900 sm:truncate sm:text-base">{exam.courseName}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                    <span className="hidden sm:inline">{info.label}</span>
                    <span className="sm:hidden">{info.shortLabel}</span>
                    {exam.time && (
                      <span className="flex items-center gap-1">
                        <Clock size={12} className="text-stone-400" />
                        {exam.time}
                      </span>
                    )}
                    {info.countdown && (
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${info.soon ? 'bg-rose-50 text-rose-700' : 'bg-stone-100 text-stone-600'}`}>
                        {info.countdown}
                      </span>
                    )}
                  </div>
                </div>

                {/* ציון */}
                <span
                  className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold sm:px-3 ${
                    exam.grade ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-400'
                  }`}
                  title="ציון מבחן"
                >
                  <Award size={13} className="hidden sm:block" />
                  {exam.grade ? exam.grade : '—'}
                </span>

                {/* פעולות */}
                <div className="flex shrink-0 items-center">
                  <button
                    onClick={() => openEdit(exam)}
                    className="rounded-xl p-1.5 text-stone-400 transition hover:bg-white hover:text-indigo-600 cursor-pointer"
                    title="עריכת מבחן"
                  >
                    <Edit3 size={16} />
                  </button>
                  <button
                    onClick={() => deleteExam(exam.id)}
                    className="rounded-xl p-1.5 text-stone-400 transition hover:bg-white hover:text-rose-600 cursor-pointer"
                    title="מחיקת מבחן"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* מודאל הוספת מבחן */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-stone-900/20 backdrop-blur-xs flex items-center justify-center z-50 p-4" onClick={closeModal}>
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-sm p-6 space-y-4 border border-stone-100" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <h3 className="font-bold text-stone-900 text-base">{editingId ? 'עריכת מבחן' : 'הוספת מבחן חדש'}</h3>
              <button onClick={closeModal} className="p-1.5 rounded-xl hover:bg-stone-100 text-stone-400 hover:text-stone-600 transition cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">שם הקורס / מבחן (חובה)</label>
                <input
                  type="text"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="למשל: מבני נתונים"
                  className="w-full text-sm border border-stone-200 rounded-2xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">תאריך (אופציונלי)</label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full text-sm border border-stone-200 rounded-2xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">שעה (אופציונלי)</label>
                  <input
                    type="text"
                    value={examTime}
                    onChange={(e) => setExamTime(e.target.value)}
                    placeholder="למשל: 09:00"
                    className="w-full text-sm border border-stone-200 rounded-2xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">ציון סופי (אופציונלי)</label>
                <input
                  type="text"
                  value={examGrade}
                  onChange={(e) => setExamGrade(e.target.value)}
                  placeholder="למשל: 92"
                  className="w-full text-sm border border-stone-200 rounded-2xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={addExam}
                disabled={!courseName.trim()}
                className="bg-stone-900 text-white text-sm font-medium px-5 py-2.5 rounded-2xl hover:bg-stone-800 transition disabled:opacity-30 cursor-pointer shadow-xs"
              >
                {editingId ? 'שמור שינויים' : 'שמור מבחן'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}