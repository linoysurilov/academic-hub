import { useMemo, useState } from 'react';
import { useTodayKey } from '../lib/useTodayKey';
import { ListChecks, Plus, Trash2, Edit3, X, Check, GraduationCap, Sparkles, Calendar as CalendarIcon, StickyNote, RotateCcw } from 'lucide-react';
import { COLLECTIONS } from '../firebase';
import { useFirestoreCollection } from '../lib/useFirestoreCollection';

type TaskCategory = 'academic' | 'general';
type StoredCategory = TaskCategory | 'makeup';

interface TaskItem {
  id: string;
  category: StoredCategory;
  title: string;
  kind?: string;
  number?: string;
  course?: string;
  dueDate?: string;
  weight?: string;
  grade?: string;
  notes?: string;
  done?: boolean;
  createdAt?: number;
}

interface CourseRef {
  id: string;
  name: string;
}

const OTHER = '__other__';

function dateInfo(value?: string) {
  const empty = { day: '', month: '', label: 'ללא תאריך', countdown: '', overdue: false, soon: false };
  if (!value) return empty;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return { ...empty, label: value };
  const date = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((date.getTime() - today.getTime()) / 86400000);
  let countdown = '';
  if (diff === 0) countdown = 'היום';
  else if (diff === 1) countdown = 'מחר';
  else if (diff > 1) countdown = `בעוד ${diff} ימים`;
  else countdown = `עבר לפני ${Math.abs(diff)} ימים`;
  return {
    day: String(d),
    month: date.toLocaleDateString('he-IL', { month: 'short' }),
    label: date.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }),
    countdown,
    overdue: diff < 0,
    soon: diff >= 0 && diff <= 3,
  };
}

function sortByDate(a: TaskItem, b: TaskItem) {
  if (!a.dueDate && !b.dueDate) return (a.createdAt ?? 0) - (b.createdAt ?? 0);
  if (!a.dueDate) return 1;
  if (!b.dueDate) return -1;
  return a.dueDate.localeCompare(b.dueDate);
}

const inputClass =
  'w-full text-sm border border-stone-200 rounded-2xl px-4 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500';

export function TasksPage() {
  useTodayKey(); // רענון הספירה לאחור כשהיום מתחלף
  const { items, loading, error, add, save, remove } = useFirestoreCollection<TaskItem>(COLLECTIONS.todos);
  // קריאה בלבד של שמות הקורסים ממרכז הלימודים
  const { items: courseDocs } = useFirestoreCollection<CourseRef>(COLLECTIONS.tasks);
  const courseNames = useMemo(
    () => Array.from(new Set(courseDocs.map((c) => (c.name ?? '').trim()).filter(Boolean))),
    [courseDocs],
  );

  const academic = useMemo(() => items.filter((t) => t.category === 'academic').sort(sortByDate), [items]);
  const general = useMemo(() => items.filter((t) => t.category !== 'academic' && t.category !== 'makeup').sort(sortByDate), [items]);

  const makeups = useMemo(() => items.filter((t) => t.category === 'makeup').sort(sortByDate), [items]);

  const [modal, setModal] = useState<{ category: TaskCategory; editingId: string | null } | null>(null);
  const [title, setTitle] = useState('');
  const [courseChoice, setCourseChoice] = useState('');
  const [otherCourse, setOtherCourse] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [weight, setWeight] = useState('');
  const [grade, setGrade] = useState('');
  const [notes, setNotes] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);

  const openAdd = (category: TaskCategory) => {
    setTitle('');
    setCourseChoice(courseNames[0] ?? OTHER);
    setOtherCourse('');
    setDueDate('');
    setWeight('');
    setGrade('');
    setNotes('');
    setSaveError(null);
    setModal({ category, editingId: null });
  };

  const openEdit = (task: TaskItem) => {
    setTitle(task.title ?? '');
    const course = task.course ?? '';
    if (course && courseNames.includes(course)) {
      setCourseChoice(course);
      setOtherCourse('');
    } else {
      setCourseChoice(OTHER);
      setOtherCourse(course);
    }
    setDueDate(task.dueDate ?? '');
    setWeight(task.weight ?? '');
    setGrade(task.grade ?? '');
    setNotes(task.notes ?? '');
    setSaveError(null);
    setModal({ category: task.category === 'academic' ? 'academic' : 'general', editingId: task.id });
  };

  const closeModal = () => setModal(null);

  const course = courseChoice === OTHER ? otherCourse.trim() : courseChoice;
  const canSave = !!title.trim() && (modal?.category !== 'academic' || (!!course && !!dueDate));

  const submit = async () => {
    if (!modal || !canSave) return;
    const data =
      modal.category === 'academic'
        ? { category: 'academic' as const, title: title.trim(), course, dueDate, weight: weight.trim().replace('%', ''), grade: grade.trim(), notes: notes.trim() }
        : { category: 'general' as const, title: title.trim(), dueDate, notes: notes.trim() };
    try {
      if (modal.editingId) {
        const existing = items.find((t) => t.id === modal.editingId);
        if (existing) await save({ ...existing, ...data });
      } else {
        await add({ ...data, done: false, createdAt: Date.now() });
      }
      closeModal();
    } catch (err) {
      console.error(err);
      setSaveError('השמירה נכשלה. ייתכן שצריך לעדכן את הרשאות Firebase למטלות.');
    }
  };

  const toggleDone = (task: TaskItem) => {
    void save({ ...task, done: !task.done });
  };

  const renderTask = (task: TaskItem) => {
    const info = dateInfo(task.dueDate);
    const isAcademic = task.category === 'academic';
    return (
      <li
        key={task.id}
        className={`flex items-start gap-3 px-3 py-3.5 transition hover:bg-stone-50/70 sm:gap-4 sm:px-5 sm:py-4 ${task.done ? 'opacity-60' : ''}`}
      >
        {/* וי הוגש */}
        <button
          type="button"
          onClick={() => toggleDone(task)}
          className={`mt-4 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition cursor-pointer sm:mt-5 ${
            task.done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-stone-300 bg-white text-transparent hover:border-emerald-400'
          }`}
          title={isAcademic ? (task.done ? 'סמן כלא הוגש' : 'סמן כהוגש') : task.done ? 'סמן כלא בוצע' : 'סמן כבוצע'}
          aria-label={isAcademic ? 'הוגש' : 'בוצע'}
        >
          <Check size={14} strokeWidth={3} />
        </button>

        {/* בלוק תאריך */}
        <div
          className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl sm:h-16 sm:w-16 ${
            !info.day
              ? 'bg-stone-50 text-stone-300'
              : task.done
                ? 'bg-stone-100 text-stone-500'
                : info.overdue
                  ? 'bg-rose-50 text-rose-600'
                  : isAcademic
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'bg-amber-50 text-amber-700'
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

        {/* פרטים */}
        <div className="min-w-0 flex-1 pt-0.5">
          <h3 className={`text-sm font-semibold leading-snug text-stone-900 sm:text-base ${task.done ? 'line-through decoration-stone-400' : ''}`}>
            {task.title}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
            {isAcademic && task.course && (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">{task.course}</span>
            )}
            {isAcademic && (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-600">
                {task.weight ? `${task.weight}% מהציון` : 'ללא אחוז'}
              </span>
            )}
            {isAcademic && (
              <span
                className={`rounded-full px-2 py-0.5 font-medium ${
                  task.grade ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'
                }`}
              >
                {task.grade ? `ציון: ${task.grade}` : 'לא ניתן ציון'}
              </span>
            )}
            <span className={`px-0.5 ${info.day ? 'hidden sm:inline' : ''}`}>{info.label}</span>
            {info.countdown && !task.done && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  info.overdue ? 'bg-rose-50 text-rose-700' : info.soon ? 'bg-amber-50 text-amber-800' : 'bg-stone-100 text-stone-600'
                }`}
              >
                {info.countdown}
              </span>
            )}
            {task.done && (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                {isAcademic ? 'הוגש' : 'בוצע'}
              </span>
            )}
          </div>
          {task.notes && (
            <p className="mt-2 flex items-start gap-1.5 whitespace-pre-wrap rounded-xl bg-stone-50 px-2.5 py-1.5 text-xs text-stone-600">
              <StickyNote size={12} className="mt-0.5 shrink-0 text-stone-400" />
              {task.notes}
            </p>
          )}
        </div>

        {/* פעולות */}
        <div className="flex shrink-0 items-center pt-3 sm:pt-4">
          <button
            onClick={() => openEdit(task)}
            className="rounded-xl p-1.5 text-stone-400 transition hover:bg-white hover:text-indigo-600 cursor-pointer"
            title="עריכה"
          >
            <Edit3 size={16} />
          </button>
          <button
            onClick={() => void remove(task.id)}
            className="rounded-xl p-1.5 text-stone-400 transition hover:bg-white hover:text-rose-600 cursor-pointer"
            title="מחיקה"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </li>
    );
  };

  const renderSection = (category: TaskCategory, list: TaskItem[]) => {
    const isAcademic = category === 'academic';
    const Icon = isAcademic ? GraduationCap : Sparkles;
    const doneCount = list.filter((t) => t.done).length;
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-stone-900 sm:text-lg">
            <Icon className={`h-5 w-5 ${isAcademic ? 'text-indigo-600' : 'text-amber-500'}`} />
            {isAcademic ? 'מטלות אקדמיות' : 'מטלות כלליות'}
            {list.length > 0 && (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-500">
                {doneCount}/{list.length}
              </span>
            )}
          </h2>
          <button
            onClick={() => openAdd(category)}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-white shadow-xs transition cursor-pointer ${
              isAcademic ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-stone-900 hover:bg-stone-800'
            }`}
          >
            <Plus size={14} />
            הוספה
          </button>
        </div>

        {list.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-stone-200 bg-stone-50 py-8 text-center text-xs text-stone-400">
            {loading ? 'טוען...' : isAcademic ? 'אין עדיין מטלות אקדמיות.' : 'אין עדיין מטלות כלליות.'}
          </div>
        ) : (
          <ul className="divide-y divide-stone-100 overflow-hidden rounded-3xl border border-stone-200/70 bg-white">
            {list.map(renderTask)}
          </ul>
        )}
      </section>
    );
  };

  return (
    <div dir="rtl" className="w-full max-w-6xl mx-auto bg-white rounded-2xl md:rounded-3xl shadow-sm border border-stone-100 p-4 md:p-8 font-sans">
      <div className="mb-8">
        <h1 className="text-xl md:text-2xl font-bold text-stone-900 flex items-center gap-2">
          <ListChecks className="w-6 h-6 md:w-7 md:h-7 text-indigo-600" />
          מטלות
        </h1>
        <p className="text-stone-500 text-xs md:text-sm mt-1">כל המטלות במקום אחד, מסודרות לפי תאריך ההגשה.</p>
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          לא ניתן לטעון את המטלות כרגע ({error}).
        </div>
      )}

      <div className="space-y-10">
        {renderSection('academic', academic)}
        {renderSection('general', general)}
        <MakeupsSection
          items={makeups}
          courseNames={courseNames}
          loading={loading}
          onAdd={(data) => add(data as Omit<TaskItem, 'id'>)}
          onSave={(task) => save(task)}
          onRemove={(id) => remove(id)}
        />
      </div>

      {modal && (
        <div className="fixed inset-0 bg-stone-900/20 backdrop-blur-xs flex items-center justify-center z-50 p-4" onClick={closeModal}>
          <div
            className="bg-white rounded-3xl shadow-xl w-full max-w-sm p-6 space-y-4 border border-stone-100 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <h3 className="font-bold text-stone-900 text-base">
                {modal.editingId ? 'עריכת מטלה' : modal.category === 'academic' ? 'מטלה אקדמית חדשה' : 'מטלה כללית חדשה'}
              </h3>
              <button onClick={closeModal} className="p-1.5 rounded-xl hover:bg-stone-100 text-stone-400 hover:text-stone-600 transition cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              {modal.category === 'academic' && (
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">קורס</label>
                  <select value={courseChoice} onChange={(e) => setCourseChoice(e.target.value)} className={inputClass}>
                    {courseNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                    <option value={OTHER}>אחר (הקלדה ידנית)</option>
                  </select>
                  {courseChoice === OTHER && (
                    <input
                      value={otherCourse}
                      onChange={(e) => setOtherCourse(e.target.value)}
                      placeholder="שם הקורס"
                      className={`${inputClass} mt-2`}
                    />
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">שם המטלה</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={modal.category === 'academic' ? 'למשל: תרגיל בית 3' : 'למשל: לחדש מנוי לחדר כושר'}
                  className={inputClass}
                  autoFocus
                />
              </div>

              <div className={modal.category === 'academic' ? 'grid grid-cols-2 gap-2' : ''}>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">
                    {modal.category === 'academic' ? 'תאריך הגשה' : 'תאריך (אופציונלי)'}
                  </label>
                  <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
                </div>
                {modal.category === 'academic' && (
                  <div>
                    <label className="block text-xs font-medium text-stone-500 mb-1">אחוז (אופציונלי)</label>
                    <input
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      inputMode="decimal"
                      placeholder="למשל: 10"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>

              {modal.category === 'academic' && (
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">ציון (אופציונלי)</label>
                  <input
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    inputMode="decimal"
                    placeholder="למשל: 95"
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">הערות (אופציונלי)</label>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={inputClass} />
              </div>

              {saveError && <p className="text-xs text-rose-600">{saveError}</p>}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => void submit()}
                disabled={!canSave}
                className="bg-stone-900 text-white text-sm font-medium px-5 py-2.5 rounded-2xl hover:bg-stone-800 transition disabled:opacity-30 cursor-pointer shadow-xs"
              >
                {modal.editingId ? 'שמור שינויים' : 'הוסף מטלה'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const MAKEUP_KINDS = ['הרצאה', 'תרגול', 'מעבדה'];

// סדר: הרצאות, תרגולים, מעבדות, אחר — ובתוך כל סוג לפי מספר ואז תאריך
function sortMakeups(a: TaskItem, b: TaskItem) {
  const rank = (k?: string) => {
    const i = MAKEUP_KINDS.indexOf(k ?? '');
    return i === -1 ? MAKEUP_KINDS.length : i;
  };
  const byKind = rank(a.kind) - rank(b.kind);
  if (byKind !== 0) return byKind;
  if (rank(a.kind) === MAKEUP_KINDS.length) {
    const byName = (a.kind ?? '').localeCompare(b.kind ?? '');
    if (byName !== 0) return byName;
  }
  const na = parseFloat(a.number ?? '');
  const nb = parseFloat(b.number ?? '');
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
  if (Number.isNaN(na) !== Number.isNaN(nb)) return Number.isNaN(na) ? 1 : -1;
  return sortByDate(a, b);
}

function formatShort(value?: string) {
  if (!value) return 'ללא תאריך';
  const [y, m, d] = value.split('-');
  return y && m && d ? `${Number(d)}/${Number(m)}` : value;
}

function MakeupsSection({
  items,
  courseNames,
  loading,
  onAdd,
  onSave,
  onRemove,
}: {
  items: TaskItem[];
  courseNames: string[];
  loading: boolean;
  onAdd: (data: Omit<TaskItem, 'id'>) => Promise<unknown>;
  onSave: (task: TaskItem) => Promise<unknown>;
  onRemove: (id: string) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [courseChoice, setCourseChoice] = useState('');
  const [otherCourse, setOtherCourse] = useState('');
  const [kind, setKind] = useState('הרצאה');
  const [otherKind, setOtherKind] = useState('');
  const [number, setNumber] = useState('');
  const [date, setDate] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastDone, setLastDone] = useState<TaskItem | null>(null);

  const openAdd = (presetCourse?: string) => {
    setEditingId(null);
    if (presetCourse && courseNames.includes(presetCourse)) {
      setCourseChoice(presetCourse);
      setOtherCourse('');
    } else if (presetCourse) {
      setCourseChoice(OTHER);
      setOtherCourse(presetCourse);
    } else {
      setCourseChoice(courseNames[0] ?? OTHER);
      setOtherCourse('');
    }
    setKind('הרצאה');
    setOtherKind('');
    setNumber('');
    setDate('');
    setSaveError(null);
    setOpen(true);
  };

  const openEdit = (task: TaskItem) => {
    setEditingId(task.id);
    const course = task.course ?? '';
    if (course && courseNames.includes(course)) {
      setCourseChoice(course);
      setOtherCourse('');
    } else {
      setCourseChoice(OTHER);
      setOtherCourse(course);
    }
    const k = task.kind ?? '';
    if (MAKEUP_KINDS.includes(k)) {
      setKind(k);
      setOtherKind('');
    } else {
      setKind(OTHER);
      setOtherKind(k);
    }
    setNumber(task.number ?? '');
    setDate(task.dueDate ?? '');
    setSaveError(null);
    setOpen(true);
  };

  // קבוצה לכל קורס: כל הקורסים ממרכז הלימודים + קורסים "אחר" שיש להם השלמות
  const groups = useMemo(() => {
    const names = [...courseNames];
    for (const t of items) {
      const c = (t.course ?? '').trim();
      if (c && !names.includes(c)) names.push(c);
    }
    return names.map((name) => ({
      name,
      list: items.filter((t) => (t.course ?? '').trim() === name).sort(sortMakeups),
    }));
  }, [courseNames, items]);

  const course = courseChoice === OTHER ? otherCourse.trim() : courseChoice;
  const kindValue = kind === OTHER ? otherKind.trim() : kind;
  const canSave = !!course && !!kindValue && !!date;

  const submit = async () => {
    if (!canSave) return;
    const data = {
      category: 'makeup' as const,
      title: `${kindValue}${number.trim() ? ` ${number.trim()}` : ''}`,
      course,
      kind: kindValue,
      number: number.trim(),
      dueDate: date,
    };
    try {
      if (editingId) {
        const existing = items.find((t) => t.id === editingId);
        if (existing) await onSave({ ...existing, ...data });
      } else {
        await onAdd({ ...data, done: false, createdAt: Date.now() });
      }
      setOpen(false);
    } catch (err) {
      console.error(err);
      setSaveError('השמירה נכשלה. נסי שוב.');
    }
  };

  // סימון וי = ההשלמה בוצעה ונמחקת מהרשימה (עם אפשרות לבטל לכמה שניות)
  const complete = (task: TaskItem) => {
    setLastDone(task);
    void onRemove(task.id);
    window.setTimeout(() => setLastDone((cur) => (cur?.id === task.id ? null : cur)), 6000);
  };

  const undo = () => {
    if (!lastDone) return;
    const { id: _id, ...rest } = lastDone;
    void onAdd(rest);
    setLastDone(null);
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-stone-900 sm:text-lg">
          <RotateCcw className="h-5 w-5 text-teal-600" />
          השלמות
          {items.length > 0 && (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-500">{items.length}</span>
          )}
        </h2>
        <button
          onClick={() => openAdd()}
          className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-teal-700 cursor-pointer"
        >
          <Plus size={14} />
          הוספה
        </button>
      </div>

      {lastDone && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-stone-900 px-4 py-2.5 text-xs text-white">
          <span>
            ✓ {lastDone.title} ב{lastDone.course} סומנה כהושלמה
          </span>
          <button onClick={undo} className="font-semibold text-teal-300 hover:text-teal-200 cursor-pointer">
            ביטול
          </button>
        </div>
      )}

      {courseNames.length === 0 && items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-200 bg-stone-50 py-8 text-center text-xs text-stone-400">
          {loading ? 'טוען...' : 'אין עדיין קורסים או השלמות.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {groups.map(({ name, list }) => (
            <div key={name} className="overflow-hidden rounded-3xl border border-stone-200/70 bg-white">
              <div className="flex items-center justify-between gap-2 border-b border-stone-100 bg-stone-50/60 px-4 py-3">
                <h3 className="flex min-w-0 items-center gap-2 text-sm font-bold text-stone-900">
                  <span className="truncate">{name}</span>
                  {list.length > 0 && (
                    <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">{list.length}</span>
                  )}
                </h3>
                <button
                  onClick={() => openAdd(name)}
                  className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-teal-700 transition hover:bg-teal-50 cursor-pointer"
                  title={`הוספת השלמה ל${name}`}
                >
                  <Plus size={13} />
                  הוספה
                </button>
              </div>

              {list.length === 0 ? (
                <p className="px-4 py-4 text-xs text-stone-400">אין השלמות לקורס זה ✓</p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {list.map((task) => {
                    const info = dateInfo(task.dueDate);
                    return (
                      <li key={task.id} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-stone-50/70">
                        <button
                          type="button"
                          onClick={() => complete(task)}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-stone-300 bg-white text-transparent transition hover:border-teal-500 hover:text-teal-500 cursor-pointer"
                          title="סיימתי — הסר מההשלמות"
                          aria-label="סיימתי"
                        >
                          <Check size={12} strokeWidth={3} />
                        </button>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-stone-800">{task.title}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            !info.day ? 'bg-stone-100 text-stone-400' : info.overdue ? 'bg-rose-50 text-rose-700' : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {formatShort(task.dueDate)}
                        </span>
                        <div className="flex shrink-0 items-center">
                          <button
                            onClick={() => openEdit(task)}
                            className="rounded-lg p-1 text-stone-400 transition hover:text-indigo-600 cursor-pointer"
                            title="עריכה"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => void onRemove(task.id)}
                            className="rounded-lg p-1 text-stone-400 transition hover:text-rose-600 cursor-pointer"
                            title="מחיקה"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 bg-stone-900/20 backdrop-blur-xs flex items-center justify-center z-50 p-4" onClick={() => setOpen(false)}>
          <div
            className="bg-white rounded-3xl shadow-xl w-full max-w-sm p-6 space-y-4 border border-stone-100 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <h3 className="font-bold text-stone-900 text-base">{editingId ? 'עריכת השלמה' : 'השלמה חדשה'}</h3>
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-xl hover:bg-stone-100 text-stone-400 hover:text-stone-600 transition cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">קורס</label>
                <select value={courseChoice} onChange={(e) => setCourseChoice(e.target.value)} className={inputClass}>
                  {courseNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                  <option value={OTHER}>אחר (הקלדה ידנית)</option>
                </select>
                {courseChoice === OTHER && (
                  <input value={otherCourse} onChange={(e) => setOtherCourse(e.target.value)} placeholder="שם הקורס" className={`${inputClass} mt-2`} />
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">סוג</label>
                  <select value={kind} onChange={(e) => setKind(e.target.value)} className={inputClass}>
                    {MAKEUP_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                    <option value={OTHER}>אחר</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-500 mb-1">מספר (אופציונלי)</label>
                  <input value={number} onChange={(e) => setNumber(e.target.value)} inputMode="numeric" placeholder="למשל: 4" className={inputClass} />
                </div>
              </div>
              {kind === OTHER && (
                <input value={otherKind} onChange={(e) => setOtherKind(e.target.value)} placeholder="מה צריך להשלים? למשל: סיכום פרק" className={inputClass} />
              )}

              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">תאריך</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
              </div>

              {saveError && <p className="text-xs text-rose-600">{saveError}</p>}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => void submit()}
                disabled={!canSave}
                className="bg-stone-900 text-white text-sm font-medium px-5 py-2.5 rounded-2xl hover:bg-stone-800 transition disabled:opacity-30 cursor-pointer shadow-xs"
              >
                {editingId ? 'שמור שינויים' : 'הוסף השלמה'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
