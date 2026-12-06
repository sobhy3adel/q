import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  ArchiveRestore,
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Crown,
  GripVertical,
  ListOrdered,
  Lock,
  Minus,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { ClassRoom, EditableCategory, Language, Student, UiStyleId } from '../types/league';
import { sortStandings } from '../utils/leagueHelpers';
import { getCategoryLabel, getStrings } from '../utils/i18n';
import { ClubCrest } from './ClubCrest';

interface PointsBoardProps {
  uiStyle: UiStyleId;
  currentClass: ClassRoom | null;
  classes: ClassRoom[];
  deletedClassesCount?: number;
  onOpenClassesTab?: () => void;
  lastOvertake: {
    studentId: string;
    studentName: string;
    newRank: number;
    passedNames: string[];
    timestamp: number;
  } | null;
  onUpdatePoints: (studentId: string, category: EditableCategory, delta: number) => void;
  onQuickBonus: (studentId: string, amount: number) => void;
  onAddStudentClick: () => void;
  onEditStudentClick: (student: Student) => void;
  onDeleteStudent: (studentId: string) => void;
  onMoveStudent: (studentId: string, fromClassId: string, toClassId: string) => void;
  onCreateDemoClass: () => void;
  onCreateClassClick: () => void;
  onImportJson: (file: File) => void;
  lang: Language;
}

interface BoardDragState {
  student: Student;
  fromClassId: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
}

const CATEGORIES: EditableCategory[] = [
  'concentration',
  'commitment',
  'oralExam',
  'behavior',
];

export const PointsBoard: React.FC<PointsBoardProps> = ({
  uiStyle,
  currentClass,
  classes,
  deletedClassesCount = 0,
  onOpenClassesTab,
  lastOvertake,
  onUpdatePoints,
  onQuickBonus,
  onAddStudentClick,
  onEditStudentClick,
  onDeleteStudent,
  onMoveStudent,
  onCreateDemoClass,
  onCreateClassClick,
  onImportJson,
  lang,
}) => {
  const [viewMode, setViewMode] = useState<'interactive' | 'table'>('interactive');
  const [searchQuery, setSearchQuery] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const s = getStrings(lang);

  const [dragState, setDragState] = useState<BoardDragState | null>(null);
  const [hoverClassId, setHoverClassId] = useState<string | null>(null);
  const [moveMenuStudentId, setMoveMenuStudentId] = useState<string | null>(null);

  const dragRef = useRef<BoardDragState | null>(null);
  const hoverClassIdRef = useRef<string | null>(null);

  useEffect(() => {
    dragRef.current = dragState;
  }, [dragState]);

  useEffect(() => {
    hoverClassIdRef.current = hoverClassId;
  }, [hoverClassId]);

  const otherClasses = useMemo(
    () => (currentClass ? classes.filter((c) => c.id !== currentClass.id) : []),
    [classes, currentClass]
  );

  useEffect(() => {
    if (!dragState) return;

    const resolveDockTarget = (clientX: number, clientY: number): string | null => {
      if (typeof document.elementsFromPoint !== 'function') return null;
      const els = document.elementsFromPoint(clientX, clientY);
      for (const el of els) {
        if (el instanceof HTMLElement) {
          const zone = el.closest('[data-points-drop-class-id]') as HTMLElement | null;
          const id = zone?.dataset.pointsDropClassId;
          if (id) return id;
        }
      }
      return null;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dx = ev.clientX - cur.startX;
      const dy = ev.clientY - cur.startY;
      const movedEnough = cur.active || Math.hypot(dx, dy) >= 6;
      const next: BoardDragState = {
        ...cur,
        x: ev.clientX,
        y: ev.clientY,
        active: movedEnough,
      };
      dragRef.current = next;
      setDragState(next);

      if (movedEnough) {
        const targetId = resolveDockTarget(ev.clientX, ev.clientY);
        const valid = targetId && targetId !== cur.fromClassId ? targetId : null;
        hoverClassIdRef.current = valid;
        setHoverClassId(valid);
      }
    };

    const finishDrag = (commit: boolean) => {
      const cur = dragRef.current;
      const targetId = hoverClassIdRef.current;
      dragRef.current = null;
      hoverClassIdRef.current = null;
      setDragState(null);
      setHoverClassId(null);

      if (commit && cur?.active && targetId && targetId !== cur.fromClassId) {
        onMoveStudent(cur.student.id, cur.fromClassId, targetId);
      }
    };

    const onPointerUp = () => finishDrag(true);
    const onPointerCancel = () => finishDrag(false);
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') finishDrag(false);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [Boolean(dragState), onMoveStudent]);

  useEffect(() => {
    if (!moveMenuStudentId) return;
    const onDocDown = (ev: PointerEvent) => {
      const t = ev.target as HTMLElement | null;
      if (t?.closest('[data-board-move-menu]')) return;
      setMoveMenuStudentId(null);
    };
    window.addEventListener('pointerdown', onDocDown);
    return () => window.removeEventListener('pointerdown', onDocDown);
  }, [moveMenuStudentId]);

  const sortedAll = useMemo(() => {
    if (!currentClass) return [];
    return sortStandings(currentClass.students);
  }, [currentClass]);

  const rankLookup = useMemo(() => {
    const map = new Map<string, number>();
    sortedAll.forEach((st, idx) => map.set(st.id, idx + 1));
    return map;
  }, [sortedAll]);

  const students = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedAll.filter((st) => (q ? st.name.toLowerCase().includes(q) : true));
  }, [sortedAll, searchQuery]);

  const maxPoints = sortedAll.length > 0 ? Math.max(sortedAll[0].points, 1) : 1;
  const totalClassPoints = useMemo(
    () => sortedAll.reduce((sum, st) => sum + st.points, 0),
    [sortedAll]
  );

  const emptyShellClass =
    uiStyle === 'ps5'
      ? 'bg-[var(--bg-surface)]/85 backdrop-blur-xl border border-[var(--border-hairline)] rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto my-8 space-y-5 shadow-xl'
      : uiStyle === 'classic'
      ? 'bg-[var(--bg-surface)] border-2 border-[var(--border-hairline)] rounded-sm p-8 sm:p-12 text-center max-w-xl mx-auto my-8 space-y-5 shadow-sm'
      : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl p-8 sm:p-12 text-center max-w-xl mx-auto my-8 space-y-5 shadow-sm';

  if (!currentClass) {
    return (
      <div className={emptyShellClass}>
        <div className="space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-black text-[var(--text-primary)]">
            {s.pointsBoard.pickClassTitle}
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
            {s.pointsBoard.emptySubtitle}
          </p>
        </div>
        <input
          ref={importInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImportJson(f);
            e.target.value = '';
          }}
        />
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onCreateClassClick}
            className={`h-12 px-6 ${
              uiStyle === 'ps5' ? 'rounded-full' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-xl'
            } bg-[var(--accent-solid)] text-[var(--accent-ink)] font-display font-black text-sm inline-flex items-center gap-2 cursor-pointer shadow-md`}
          >
            <Plus className="w-4 h-4" />
            <span>{s.pointsBoard.newClass}</span>
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className={`h-12 px-5 ${
              uiStyle === 'ps5' ? 'rounded-full' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-xl'
            } border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-bold text-sm inline-flex items-center gap-2 cursor-pointer hover:border-[var(--epl-emerald)]`}
          >
            <Upload className="w-4 h-4 text-[var(--epl-emerald)]" />
            <span>{s.pointsBoard.importBackup}</span>
          </button>
        </div>
        {deletedClassesCount > 0 && onOpenClassesTab && (
          <div
            className={`${
              uiStyle === 'ps5' ? 'rounded-2xl' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-xl'
            } border border-[var(--epl-emerald)]/40 bg-[var(--epl-emerald)]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-start`}
          >
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {s.pointsBoard.restoreDeletedHint(deletedClassesCount)}
            </span>
            <button
              type="button"
              onClick={onOpenClassesTab}
              className={`h-8 px-3 ${
                uiStyle === 'ps5' ? 'rounded-full' : 'rounded-lg'
              } bg-[var(--accent-solid)] text-[var(--accent-ink)] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer`}
            >
              <ArchiveRestore className="w-3.5 h-3.5" />
              <span>{s.pointsBoard.openTrashBtn}</span>
            </button>
          </div>
        )}
        <div>
          <button
            type="button"
            onClick={onCreateDemoClass}
            className="text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
            <span>{s.pointsBoard.demoClass}</span>
          </button>
        </div>
      </div>
    );
  }

  const hoveredDockClass = hoverClassId
    ? otherClasses.find((c) => c.id === hoverClassId) || null
    : null;

  const startBoardDrag = (ev: React.PointerEvent, student: Student) => {
    if (otherClasses.length === 0) return;
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.stopPropagation();
    setMoveMenuStudentId(null);
    const next: BoardDragState = {
      student,
      fromClassId: currentClass.id,
      startX: ev.clientX,
      startY: ev.clientY,
      x: ev.clientX,
      y: ev.clientY,
      active: false,
    };
    dragRef.current = next;
    setDragState(next);
  };

  const renderMoveDropdown = (student: Student) => (
    <div className="relative" data-board-move-menu>
      <button
        type="button"
        onClick={() =>
          setMoveMenuStudentId((cur) => (cur === student.id ? null : student.id))
        }
        title={s.pointsBoard.moveAria(student.name)}
        aria-label={s.pointsBoard.moveAria(student.name)}
        className={`w-8 h-8 ${
          uiStyle === 'ps5' ? 'rounded-full' : 'rounded'
        } inline-flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--epl-emerald)] hover:bg-[var(--bg-elevated)]`}
      >
        <ArrowRightLeft className="w-3.5 h-3.5" />
      </button>

      {moveMenuStudentId === student.id && (
        <div
          className={`absolute end-0 top-full mt-1 z-50 min-w-[185px] ${
            uiStyle === 'ps5' ? 'rounded-2xl' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-xl'
          } border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl p-1.5 space-y-1 text-start`}
        >
          <div className="px-2.5 py-1 text-[10px] font-black text-[var(--text-muted)]">
            {s.pointsBoard.moveToClassTitle(student.name)}
          </div>
          {otherClasses.map((targetCls) => (
            <button
              key={targetCls.id}
              type="button"
              onClick={() => {
                setMoveMenuStudentId(null);
                onMoveStudent(student.id, currentClass.id, targetCls.id);
              }}
              className="w-full text-start px-2.5 py-1.5 rounded-lg text-xs font-bold hover:bg-[var(--accent-solid)] hover:text-[var(--accent-ink)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <span className="truncate">{targetCls.name}</span>
              <span className="font-mono-nums text-[10px] opacity-75">
                {targetCls.students.length}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const leaderStudent = sortedAll[0] || null;

  return (
    <div className={`space-y-4 ${dragState?.active ? 'select-none' : ''}`}>
      {/* === INTERFACE-DISTINCT BOARD HEADER === */}
      {uiStyle === 'ps5' ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 backdrop-blur-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-lg">
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight truncate">
              {currentClass.name}
            </h1>
            <div className="text-xs font-bold text-[var(--text-secondary)] flex flex-wrap items-center gap-2 mt-0.5">
              <span className="font-mono-nums">{s.standings.studentsCount(sortedAll.length)}</span>
              {leaderStudent && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--epl-emerald)]">
                    {s.classesView.leaderPrefix(leaderStudent.name, leaderStudent.points)}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[175px]">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={s.pointsBoard.searchPlaceholder}
                className="w-full h-10 ps-9 pe-4 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="flex items-center p-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setViewMode('interactive')}
                className={`h-8 px-3.5 rounded-full text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'interactive'
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                <span>{s.pointsBoard.interactiveView}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`h-8 px-3.5 rounded-full text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>{s.pointsBoard.tableView}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onAddStudentClick}
              className="h-10 px-5 rounded-full bg-[var(--accent-solid)] text-[var(--accent-ink)] text-sm font-black inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <UserPlus className="w-4 h-4" />
              <span>{s.pointsBoard.addStudents}</span>
            </button>
          </div>
        </div>
      ) : uiStyle === 'classic' ? (
        <div className="rounded-sm border-2 border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="min-w-0 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-xl sm:text-2xl font-black text-[var(--text-primary)]">
              {currentClass.name}
            </h1>
            <span className="h-5 w-px bg-[var(--border-hairline)] hidden sm:inline-block" />
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[var(--text-secondary)]">
              <span className="font-mono-nums">{s.standings.studentsCount(sortedAll.length)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums text-[var(--epl-emerald)]">
                {totalClassPoints} pts
              </span>
              {leaderStudent && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{s.classesView.leaderPrefix(leaderStudent.name, leaderStudent.points)}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[165px]">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={s.pointsBoard.searchPlaceholder}
                className="w-full h-9 ps-9 pe-3 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="flex items-center p-0.5 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setViewMode('interactive')}
                className={`h-8 px-3 rounded-sm text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'interactive'
                    ? 'bg-[var(--epl-plum)] text-white'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                <span>{s.pointsBoard.interactiveView}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`h-8 px-3 rounded-sm text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[var(--epl-plum)] text-white'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>{s.pointsBoard.tableView}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onAddStudentClick}
              className="h-9 px-4 rounded-sm bg-[var(--accent-solid)] text-[var(--accent-ink)] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{s.pointsBoard.addStudents}</span>
            </button>
          </div>
        </div>
      ) : uiStyle === 'command' ? (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-black text-[var(--text-primary)] truncate">
              {currentClass.name}
            </h1>
            <span className="font-mono-nums text-xs font-black text-[var(--epl-emerald)] shrink-0">
              {s.standings.studentsCount(sortedAll.length)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative min-w-[145px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={s.pointsBoard.searchPlaceholder}
                className="w-full h-8 ps-8 pe-2.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="flex items-center p-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setViewMode('interactive')}
                className={`h-7 px-2.5 rounded text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'interactive'
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                <span>{s.pointsBoard.interactiveView}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`h-7 px-2.5 rounded text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>{s.pointsBoard.tableView}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onAddStudentClick}
              className="h-8 px-3 rounded-md bg-[var(--accent-solid)] text-[var(--accent-ink)] text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{s.pointsBoard.addStudents}</span>
            </button>
          </div>
        </div>
      ) : (
        /* Broadcast Studio Header */
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">
            {currentClass.name}
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[170px]">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={s.pointsBoard.searchPlaceholder}
                className="w-full h-10 ps-9 pe-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="flex items-center p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setViewMode('interactive')}
                className={`h-8 px-3 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'interactive'
                    ? 'bg-[var(--epl-plum)] text-white dark:bg-[var(--accent-solid)] dark:text-[var(--accent-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <ListOrdered className="w-4 h-4" />
                <span>{s.pointsBoard.interactiveView}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`h-8 px-3 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[var(--epl-plum)] text-white dark:bg-[var(--accent-solid)] dark:text-[var(--accent-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Table2 className="w-4 h-4" />
                <span>{s.pointsBoard.tableView}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onAddStudentClick}
              className="h-10 px-4 rounded-lg bg-[var(--accent-solid)] text-[var(--accent-ink)] text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{s.pointsBoard.addStudents}</span>
            </button>
          </div>
        </div>
      )}

      {/* Overtake Breaking Graphic (Positioned at bottom-center to stay clear of top buttons) */}
      <AnimatePresence>
        {lastOvertake && (
          <motion.div
            key={lastOvertake.timestamp}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-5 inset-x-0 mx-auto z-[55] pointer-events-none w-[calc(100vw-2rem)] max-w-xl"
          >
            <div
              className={`flex items-stretch overflow-hidden bg-[var(--broadcast-card)]/96 backdrop-blur-md text-white border border-[var(--broadcast-accent)] shadow-[0_18px_50px_rgba(0,0,0,0.6)] ${
                uiStyle === 'ps5' ? 'rounded-full' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-md'
              }`}
            >
              <div className="tv-wing-start bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] ps-5 pe-6 py-2.5 flex items-center gap-1.5 font-mono-nums text-2xl font-black shrink-0">
                <ArrowUp className="w-5 h-5 stroke-[3]" />
                <span>#{lastOvertake.newRank}</span>
              </div>
              <div className="px-4 py-2.5 flex items-center font-display font-black text-sm sm:text-lg truncate">
                {lastOvertake.newRank === 1
                  ? s.pointsBoard.overtakeLeader(lastOvertake.studentName)
                  : s.pointsBoard.overtakeClimb(
                      lastOvertake.studentName,
                      lastOvertake.passedNames.join(lang === 'ar' ? ' و ' : ' & '),
                      lastOvertake.newRank
                    )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {students.length === 0 ? (
        <div
          className={`bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-10 text-center ${
            uiStyle === 'ps5' ? 'rounded-3xl' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-lg'
          }`}
        >
          <p className="text-[var(--text-secondary)] mb-4">{s.pointsBoard.noStudents}</p>
          <button
            type="button"
            onClick={onAddStudentClick}
            className={`h-10 px-5 ${
              uiStyle === 'ps5' ? 'rounded-full' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-lg'
            } bg-[var(--accent-solid)] text-[var(--accent-ink)] text-sm font-bold inline-flex items-center gap-2 cursor-pointer`}
          >
            <UserPlus className="w-4 h-4" />
            <span>{s.pointsBoard.addStudents}</span>
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* === TABLE VIEW (Adapted Radius & Borders Per UI Style) === */
        <div
          className={`bg-[var(--bg-surface)] ${moveMenuStudentId ? 'overflow-visible' : 'overflow-hidden'} ${
            uiStyle === 'ps5'
              ? 'rounded-3xl border border-[var(--border-hairline)] shadow-xl'
              : uiStyle === 'classic'
              ? 'rounded-sm border-2 border-[var(--border-hairline)]'
              : 'rounded-lg border border-[var(--border-hairline)]'
          }`}
        >
          <div className={`overflow-x-auto ${moveMenuStudentId ? 'pb-36' : ''}`}>
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-[var(--broadcast-wing)] text-white text-xs sm:text-sm">
                  <th className="py-3 px-4 font-bold text-center w-16">#</th>
                  <th className="py-3 px-4 font-bold text-start">{s.pointsBoard.tableStudentCol}</th>
                  <th className="py-3 px-4 font-bold text-center">{s.pointsBoard.tablePointsCol}</th>
                  {CATEGORIES.map((cat) => (
                    <th key={cat} className="py-3 px-3 font-bold text-center whitespace-nowrap">
                      {getCategoryLabel(cat, lang)}
                    </th>
                  ))}
                  <th className="py-3 px-4 font-bold text-center">{s.pointsBoard.tableActionsCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {students.map((student) => (
                  <tr key={student.id} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-2.5 px-4 text-center font-mono-nums text-xl font-black text-[var(--epl-emerald)]">
                      {rankLookup.get(student.id)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2.5">
                        {otherClasses.length > 0 && (
                          <button
                            type="button"
                            onPointerDown={(ev) => startBoardDrag(ev, student)}
                            title={s.pointsBoard.dragToMoveAria(student.name)}
                            aria-label={s.pointsBoard.dragToMoveAria(student.name)}
                            className="w-7 h-7 rounded text-[var(--text-muted)] hover:text-[var(--epl-emerald)] inline-flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shrink-0"
                          >
                            <GripVertical className="w-4 h-4" />
                          </button>
                        )}
                        <ClubCrest student={student} size="sm" />
                        <span className="font-bold text-sm text-[var(--text-primary)]">
                          {student.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-center font-mono-nums text-2xl font-black text-[var(--epl-emerald)]">
                      {student.points}
                    </td>
                    {CATEGORIES.map((cat) => (
                      <td key={cat} className="py-2.5 px-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdatePoints(student.id, cat, 1)}
                            className={`w-8 h-8 ${
                              uiStyle === 'ps5' ? 'rounded-full' : 'rounded'
                            } bg-[var(--accent-solid)] text-[var(--accent-ink)] inline-flex items-center justify-center cursor-pointer`}
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[3]" />
                          </button>
                          <span className="font-mono-nums text-base font-black w-6 text-center">
                            {student[cat]}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdatePoints(student.id, cat, -1)}
                            className={`w-8 h-8 ${
                              uiStyle === 'ps5' ? 'rounded-full' : 'rounded'
                            } bg-[var(--bg-subtle)] text-[var(--text-secondary)] inline-flex items-center justify-center cursor-pointer`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    ))}
                    <td className="py-2.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1">
                        {otherClasses.length > 0 && renderMoveDropdown(student)}
                        <button
                          type="button"
                          onClick={() => onEditStudentClick(student)}
                          aria-label={s.pointsBoard.editAria(student.name)}
                          className="w-8 h-8 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(student.id)}
                          aria-label={s.pointsBoard.deleteAria(student.name)}
                          className="w-8 h-8 rounded text-[var(--text-secondary)] hover:text-[var(--epl-crimson)] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : uiStyle === 'ps5' ? (
        /* === PS5 HORIZON: Spatial Bento Game-Tile Grid === */
        <LayoutGroup>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {students.map((student) => {
              const rank = rankLookup.get(student.id) || 1;
              const prevRank = student.previousRank ?? rank;
              const diff = prevRank - rank;
              const pct = Math.round((student.points / maxPoints) * 100);
              const isLeader = rank === 1;
              const justOvertook = lastOvertake?.studentId === student.id;
              const isBeingDragged = Boolean(
                dragState?.active && dragState.student.id === student.id
              );
              const moveMenuOpen = moveMenuStudentId === student.id;

              return (
                <motion.article
                  key={`${student.id}-${justOvertook ? lastOvertake?.timestamp : 'ps5'}`}
                  layout="position"
                  transition={{
                    layout: { type: 'spring', stiffness: 230, damping: 24 },
                  }}
                  style={{
                    position: 'relative',
                    zIndex: moveMenuOpen ? 60 : justOvertook ? 30 : 1,
                    boxShadow: 'var(--card-glow)',
                  }}
                  className={`rounded-3xl border p-4 flex flex-col justify-between gap-3.5 backdrop-blur-xl transition-all ${
                    isBeingDragged
                      ? 'opacity-45 border-dashed border-[var(--broadcast-accent)]'
                      : justOvertook || isLeader
                      ? 'bg-[var(--leader-bg)] text-[var(--leader-ink)] border-[var(--leader-border)] ring-2 ring-[var(--leader-border)]/45'
                      : 'bg-[var(--bg-surface)]/90 text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--epl-emerald)]/60'
                  }`}
                >
                  {/* Tile Top Row: Rank Halo + Crest + Actions */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex flex-col items-center justify-center shrink-0 font-mono-nums font-black ${
                          isLeader || justOvertook
                            ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                            : 'bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--epl-emerald)]'
                        }`}
                      >
                        <span className="text-base leading-none">{rank}</span>
                      </div>
                      <ClubCrest student={student} size="md" />
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {otherClasses.length > 0 && (
                        <button
                          type="button"
                          onPointerDown={(ev) => startBoardDrag(ev, student)}
                          title={s.pointsBoard.dragToMoveAria(student.name)}
                          aria-label={s.pointsBoard.dragToMoveAria(student.name)}
                          className={`w-7 h-7 rounded-full inline-flex items-center justify-center touch-none cursor-grab active:cursor-grabbing ${
                            isLeader || justOvertook
                              ? 'text-[var(--leader-muted)] hover:bg-white/10'
                              : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {otherClasses.length > 0 && renderMoveDropdown(student)}
                      <button
                        type="button"
                        onClick={() => onEditStudentClick(student)}
                        aria-label={s.pointsBoard.editAria(student.name)}
                        className={`w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer ${
                          isLeader || justOvertook
                            ? 'text-[var(--leader-muted)] hover:bg-white/10'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStudent(student.id)}
                        aria-label={s.pointsBoard.deleteAria(student.name)}
                        className={`w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer ${
                          isLeader || justOvertook
                            ? 'text-[var(--leader-muted)] hover:text-[var(--epl-crimson)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--epl-crimson)]'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Center Hero Name + Total Points Pill */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display font-black text-lg sm:text-xl truncate leading-tight">
                          {student.name}
                        </h3>
                        {diff !== 0 && (
                          <span
                            className={`font-mono-nums text-[11px] font-black inline-flex items-center gap-0.5 ${
                              diff > 0 ? 'text-[var(--broadcast-accent)]' : 'text-[var(--epl-crimson)]'
                            }`}
                          >
                            {diff > 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                            <span>{Math.abs(diff)}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`font-mono-nums text-3xl font-black leading-none ${
                            isLeader || justOvertook ? 'text-[var(--broadcast-accent)]' : 'text-[var(--epl-emerald)]'
                          }`}
                        >
                          {student.points}
                        </span>
                        <button
                          type="button"
                          onClick={() => onQuickBonus(student.id, 3)}
                          className="h-8 px-2.5 rounded-full bg-[var(--accent-solid)] text-[var(--accent-ink)] font-mono-nums text-xs font-black cursor-pointer active:scale-90 transition-transform"
                        >
                          +3
                        </button>
                      </div>
                    </div>

                    <div
                      className={`w-full h-1.5 rounded-full overflow-hidden ${
                        isLeader || justOvertook ? 'bg-white/15' : 'bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <div
                        className="h-full rounded-full bg-[var(--broadcast-accent)] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* 2x2 Tactile Category Pads */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {CATEGORIES.map((cat) => {
                      const catLabel = getCategoryLabel(cat, lang);
                      return (
                        <div
                          key={cat}
                          className={`rounded-2xl border px-2.5 py-2 flex items-center justify-between gap-1 ${
                            isLeader || justOvertook
                              ? 'bg-black/25 border-white/15'
                              : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div
                              className={`text-[10px] font-bold truncate ${
                                isLeader || justOvertook
                                  ? 'text-[var(--leader-muted)]'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {catLabel}
                            </div>
                            <div className="font-mono-nums text-base font-black leading-tight">
                              {student[cat]}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onUpdatePoints(student.id, cat, 1)}
                              aria-label={`+1 ${catLabel} ${student.name}`}
                              className="w-7 h-7 rounded-full bg-[var(--accent-solid)] text-[var(--accent-ink)] inline-flex items-center justify-center cursor-pointer active:scale-90"
                            >
                              <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdatePoints(student.id, cat, -1)}
                              aria-label={`-1 ${catLabel} ${student.name}`}
                              className={`w-6 h-7 rounded-full inline-flex items-center justify-center cursor-pointer ${
                                isLeader || justOvertook
                                  ? 'bg-white/15 text-white hover:bg-white/25'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.article>
              );
            })}
          </div>
        </LayoutGroup>
      ) : uiStyle === 'classic' ? (
        /* === CLASSIC LEDGER: Formal Academic Championship 2-Column Sheet === */
        <LayoutGroup>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {students.map((student) => {
              const rank = rankLookup.get(student.id) || 1;
              const prevRank = student.previousRank ?? rank;
              const diff = prevRank - rank;
              const pct = Math.round((student.points / maxPoints) * 100);
              const isLeader = rank === 1;
              const justOvertook = lastOvertake?.studentId === student.id;
              const isBeingDragged = Boolean(
                dragState?.active && dragState.student.id === student.id
              );
              const moveMenuOpen = moveMenuStudentId === student.id;

              return (
                <motion.article
                  key={`${student.id}-${justOvertook ? lastOvertake?.timestamp : 'classic'}`}
                  layout="position"
                  transition={{
                    layout: { type: 'spring', stiffness: 240, damping: 26 },
                  }}
                  style={{
                    position: 'relative',
                    zIndex: moveMenuOpen ? 60 : justOvertook ? 30 : 1,
                    boxShadow: 'var(--card-glow)',
                  }}
                  className={`rounded-sm border-2 overflow-visible transition-colors ${
                    isBeingDragged
                      ? 'opacity-45 border-dashed border-[var(--epl-emerald)]'
                      : isLeader || justOvertook
                      ? 'bg-[var(--leader-bg)] text-[var(--leader-ink)] border-[var(--leader-border)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {/* Top Sheet Strip */}
                  <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-[var(--border-hairline)]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-sm border flex flex-col items-center justify-center shrink-0 font-mono-nums font-black ${
                          isLeader || justOvertook
                            ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] border-[var(--broadcast-accent)]'
                            : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="text-lg leading-none">
                          {isLeader ? <Crown className="w-4 h-4 mx-auto" /> : `#${rank}`}
                        </span>
                      </div>

                      {otherClasses.length > 0 && (
                        <button
                          type="button"
                          onPointerDown={(ev) => startBoardDrag(ev, student)}
                          title={s.pointsBoard.dragToMoveAria(student.name)}
                          className="w-6 h-8 rounded-sm flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--epl-emerald)] touch-none cursor-grab shrink-0"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <ClubCrest student={student} size="sm" />

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display font-black text-base sm:text-lg truncate">
                            {student.name}
                          </h3>
                          {diff !== 0 && (
                            <span
                              className={`font-mono-nums text-[11px] font-black inline-flex items-center ${
                                diff > 0 ? 'text-[var(--broadcast-accent)]' : 'text-[var(--epl-crimson)]'
                              }`}
                            >
                              {diff > 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                              {Math.abs(diff)}
                            </span>
                          )}
                        </div>
                        <div className="w-28 h-1 bg-black/15 dark:bg-white/15 overflow-hidden mt-1">
                          <div
                            className="h-full bg-[var(--broadcast-accent)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`font-mono-nums text-2xl sm:text-3xl font-black px-2 ${
                          isLeader || justOvertook ? 'text-[var(--broadcast-accent)]' : 'text-[var(--epl-emerald)]'
                        }`}
                      >
                        {student.points}
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickBonus(student.id, 3)}
                        className="h-8 px-2.5 rounded-sm bg-[var(--accent-solid)] text-[var(--accent-ink)] font-mono-nums text-xs font-black cursor-pointer"
                      >
                        +3
                      </button>
                      {otherClasses.length > 0 && renderMoveDropdown(student)}
                      <button
                        type="button"
                        onClick={() => onEditStudentClick(student)}
                        aria-label={s.pointsBoard.editAria(student.name)}
                        className="w-7 h-8 rounded-sm inline-flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStudent(student.id)}
                        aria-label={s.pointsBoard.deleteAria(student.name)}
                        className="w-7 h-8 rounded-sm inline-flex items-center justify-center opacity-75 hover:text-[var(--epl-crimson)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 4-Column Ledger Cells */}
                  <div
                    className={`grid grid-cols-2 sm:grid-cols-4 divide-x rtl:divide-x-reverse divide-[var(--border-hairline)] ${
                      isLeader || justOvertook ? 'bg-black/20' : 'bg-[var(--bg-elevated)]/65'
                    }`}
                  >
                    {CATEGORIES.map((cat) => {
                      const catLabel = getCategoryLabel(cat, lang);
                      return (
                        <div key={cat} className="px-2.5 py-2 flex items-center justify-between gap-1">
                          <div className="min-w-0">
                            <div
                              className={`text-[10px] font-bold truncate ${
                                isLeader || justOvertook
                                  ? 'text-[var(--leader-muted)]'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {catLabel}
                            </div>
                            <div className="font-mono-nums text-sm font-black">
                              {student[cat]}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onUpdatePoints(student.id, cat, 1)}
                              aria-label={`+1 ${catLabel} ${student.name}`}
                              className="w-6 h-6 rounded-sm bg-[var(--accent-solid)] text-[var(--accent-ink)] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdatePoints(student.id, cat, -1)}
                              aria-label={`-1 ${catLabel} ${student.name}`}
                              className="w-6 h-6 rounded-sm bg-[var(--bg-subtle)] text-[var(--text-secondary)] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.article>
              );
            })}
          </div>
        </LayoutGroup>
      ) : uiStyle === 'command' ? (
        /* === COMMAND SPLIT: High-Density 2-Column Tactical Keypad Cards === */
        <LayoutGroup>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {students.map((student) => {
              const rank = rankLookup.get(student.id) || 1;
              const isLeader = rank === 1;
              const justOvertook = lastOvertake?.studentId === student.id;
              const isBeingDragged = Boolean(
                dragState?.active && dragState.student.id === student.id
              );
              const moveMenuOpen = moveMenuStudentId === student.id;

              return (
                <motion.article
                  key={`${student.id}-${justOvertook ? lastOvertake?.timestamp : 'cmd'}`}
                  layout="position"
                  transition={{ layout: { type: 'spring', stiffness: 260, damping: 28 } }}
                  style={{
                    position: 'relative',
                    zIndex: moveMenuOpen ? 60 : justOvertook ? 30 : 1,
                  }}
                  className={`rounded-lg border p-3 space-y-2.5 transition-colors ${
                    isBeingDragged
                      ? 'opacity-45 border-dashed border-[var(--broadcast-accent)]'
                      : isLeader || justOvertook
                      ? 'bg-[var(--leader-bg)] text-[var(--leader-ink)] border-[var(--leader-border)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-md font-mono-nums text-xs font-black inline-flex items-center justify-center shrink-0 ${
                          isLeader || justOvertook
                            ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--epl-emerald)] border border-[var(--border-hairline)]'
                        }`}
                      >
                        {rank}
                      </span>
                      <ClubCrest student={student} size="sm" />
                      <h3 className="font-display font-black text-sm sm:text-base truncate">
                        {student.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`font-mono-nums text-xl font-black px-1.5 ${
                          isLeader || justOvertook ? 'text-[var(--broadcast-accent)]' : 'text-[var(--epl-emerald)]'
                        }`}
                      >
                        {student.points}
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickBonus(student.id, 3)}
                        className="h-7 px-2 rounded bg-[var(--accent-solid)] text-[var(--accent-ink)] font-mono-nums text-[11px] font-black cursor-pointer"
                      >
                        +3
                      </button>
                      {otherClasses.length > 0 && renderMoveDropdown(student)}
                      <button
                        type="button"
                        onClick={() => onEditStudentClick(student)}
                        aria-label={s.pointsBoard.editAria(student.name)}
                        className="w-7 h-7 rounded inline-flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStudent(student.id)}
                        aria-label={s.pointsBoard.deleteAria(student.name)}
                        className="w-7 h-7 rounded inline-flex items-center justify-center opacity-75 hover:text-[var(--epl-crimson)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {CATEGORIES.map((cat) => {
                      const catLabel = getCategoryLabel(cat, lang);
                      return (
                        <div
                          key={cat}
                          className={`rounded-md border px-2 py-1.5 text-center space-y-1 ${
                            isLeader || justOvertook
                              ? 'bg-black/25 border-white/15'
                              : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)]'
                          }`}
                        >
                          <div
                            className={`text-[10px] font-bold truncate ${
                              isLeader || justOvertook
                                ? 'text-[var(--leader-muted)]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {catLabel}
                          </div>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => onUpdatePoints(student.id, cat, 1)}
                              aria-label={`+1 ${catLabel} ${student.name}`}
                              className="w-6 h-6 rounded bg-[var(--accent-solid)] text-[var(--accent-ink)] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3 stroke-[3]" />
                            </button>
                            <span className="font-mono-nums text-xs font-black min-w-[16px]">
                              {student[cat]}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdatePoints(student.id, cat, -1)}
                              aria-label={`-1 ${catLabel} ${student.name}`}
                              className="w-6 h-6 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.article>
              );
            })}
          </div>
        </LayoutGroup>
      ) : (
        /* === BROADCAST STUDIO: Signature Slanted Horizontal Chyrons === */
        <LayoutGroup>
          <div className="space-y-2.5">
            {students.map((student) => {
              const rank = rankLookup.get(student.id) || 1;
              const prevRank = student.previousRank ?? rank;
              const diff = prevRank - rank;
              const pct = Math.round((student.points / maxPoints) * 100);
              const isLeader = rank === 1;
              const justOvertook = lastOvertake?.studentId === student.id;
              const isBeingDragged = Boolean(
                dragState?.active && dragState.student.id === student.id
              );
              const moveMenuOpen = moveMenuStudentId === student.id;

              return (
                <motion.article
                  key={`${student.id}-${justOvertook ? lastOvertake?.timestamp : 'base'}`}
                  layout="position"
                  transition={{
                    layout: { type: 'spring', stiffness: 220, damping: 24, mass: 0.9 },
                  }}
                  style={{
                    position: 'relative',
                    zIndex: moveMenuOpen ? 60 : justOvertook ? 30 : diff > 0 ? 15 : 1,
                    boxShadow: 'var(--card-glow)',
                  }}
                  className={`rounded-md border transition-colors duration-300 ${
                    justOvertook ? 'tv-sheen-once' : ''
                  } ${
                    isBeingDragged
                      ? 'opacity-45 border-dashed border-[var(--broadcast-accent)]'
                      : justOvertook
                      ? 'bg-[var(--leader-bg)] text-[var(--leader-ink)] border-[var(--leader-border)] ring-2 ring-[var(--leader-border)]/70 shadow-2xl'
                      : isLeader
                      ? 'bg-[var(--leader-bg)] text-[var(--leader-ink)] border-[var(--leader-border)]/80'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  <div className="flex flex-col xl:flex-row xl:items-stretch justify-between">
                    <div className="flex items-stretch xl:w-[32%] min-w-0">
                      <div
                        className={`tv-wing-start w-20 sm:w-24 ps-3 pe-5 flex flex-col items-center justify-center shrink-0 ${
                          isLeader || justOvertook
                            ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                            : rank <= 3
                            ? 'bg-[var(--broadcast-wing)] text-[var(--broadcast-accent)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-e border-[var(--border-hairline)]'
                        }`}
                      >
                        <span className="font-mono-nums text-4xl sm:text-5xl font-black leading-none">
                          {rank}
                        </span>
                        {diff !== 0 && (
                          <span
                            className={`font-mono-nums text-[11px] font-black inline-flex items-center gap-0.5 mt-0.5 ${
                              diff > 0
                                ? isLeader || justOvertook
                                  ? 'text-[var(--broadcast-accent-ink)]'
                                  : 'text-[var(--broadcast-accent)]'
                                : 'text-[var(--epl-crimson)]'
                            }`}
                          >
                            {diff > 0 ? (
                              <>
                                <ArrowUp className="w-3 h-3 stroke-[3]" />
                                <span>{diff}</span>
                              </>
                            ) : (
                              <>
                                <ArrowDown className="w-3 h-3 stroke-[3]" />
                                <span>{Math.abs(diff)}</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-3 min-w-0 flex-1">
                        {otherClasses.length > 0 && (
                          <button
                            type="button"
                            onPointerDown={(ev) => startBoardDrag(ev, student)}
                            title={s.pointsBoard.dragToMoveAria(student.name)}
                            aria-label={s.pointsBoard.dragToMoveAria(student.name)}
                            className={`w-7 h-10 rounded flex items-center justify-center shrink-0 touch-none cursor-grab active:cursor-grabbing ${
                              isLeader || justOvertook
                                ? 'text-[var(--leader-muted)] hover:text-[var(--broadcast-accent)] hover:bg-white/10'
                                : 'text-[var(--text-muted)] hover:text-[var(--epl-emerald)] hover:bg-[var(--bg-elevated)]'
                            }`}
                          >
                            <GripVertical className="w-4 h-4" />
                          </button>
                        )}

                        <ClubCrest student={student} size="md" />

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <h3 className="font-display font-black text-lg sm:text-2xl truncate leading-tight">
                            {student.name}
                          </h3>
                          <div
                            className={`w-full h-1.5 overflow-hidden ${
                              isLeader || justOvertook ? 'bg-white/15' : 'bg-[var(--bg-subtle)]'
                            }`}
                          >
                            <div
                              className="h-full bg-[var(--broadcast-accent)] transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-4 py-2.5 xl:py-3 flex-1 items-center">
                      {CATEGORIES.map((cat) => {
                        const catLabel = getCategoryLabel(cat, lang);
                        return (
                          <div
                            key={cat}
                            className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded border ${
                              isLeader || justOvertook
                                ? 'bg-black/30 border-white/15'
                                : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div
                                className={`text-[11px] font-bold truncate ${
                                  isLeader || justOvertook
                                    ? 'text-[var(--leader-muted)]'
                                    : 'text-[var(--text-secondary)]'
                                }`}
                              >
                                {catLabel}
                              </div>
                              <div className="font-mono-nums text-lg font-black leading-tight">
                                {student[cat]}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onUpdatePoints(student.id, cat, 1)}
                                aria-label={`+1 ${catLabel} ${student.name}`}
                                className="w-8 h-8 rounded bg-[var(--accent-solid)] text-[var(--accent-ink)] inline-flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                              >
                                <Plus className="w-4 h-4 stroke-[3]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdatePoints(student.id, cat, -1)}
                                aria-label={`-1 ${catLabel} ${student.name}`}
                                className={`w-7 h-8 rounded inline-flex items-center justify-center cursor-pointer active:scale-90 transition-transform ${
                                  isLeader || justOvertook
                                    ? 'bg-white/15 text-white hover:bg-white/25'
                                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--epl-crimson)]'
                                }`}
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between xl:justify-end gap-2 px-4 pb-3 xl:pb-0 xl:py-3 shrink-0">
                      <div
                        className={`font-mono-nums text-4xl font-black min-w-[54px] text-center ${
                          isLeader || justOvertook
                            ? 'text-[var(--broadcast-accent)]'
                            : 'text-[var(--epl-emerald)]'
                        }`}
                      >
                        {student.points}
                      </div>

                      <button
                        type="button"
                        onClick={() => onQuickBonus(student.id, 3)}
                        className={`h-9 px-3 rounded text-xs font-black inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                          isLeader || justOvertook
                            ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                            : 'bg-[var(--epl-plum)] text-white'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[3]" />
                        <span>3</span>
                      </button>

                      {otherClasses.length > 0 && renderMoveDropdown(student)}

                      <button
                        type="button"
                        onClick={() => onEditStudentClick(student)}
                        aria-label={s.pointsBoard.editAria(student.name)}
                        className={`w-8 h-9 rounded inline-flex items-center justify-center cursor-pointer ${
                          isLeader || justOvertook
                            ? 'text-[var(--leader-muted)] hover:bg-white/10'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStudent(student.id)}
                        aria-label={s.pointsBoard.deleteAria(student.name)}
                        className={`w-8 h-9 rounded inline-flex items-center justify-center cursor-pointer ${
                          isLeader || justOvertook
                            ? 'text-[var(--leader-muted)] hover:text-[var(--epl-crimson)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--epl-crimson)]'
                        }`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </LayoutGroup>
      )}

      {/* Bottom Target-Class Drop Dock when dragging a student on PointsBoard */}
      <AnimatePresence>
        {dragState?.active && otherClasses.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed bottom-4 inset-x-0 mx-auto z-40 w-[calc(100vw-2rem)] max-w-4xl ${
              uiStyle === 'ps5' ? 'rounded-3xl' : 'rounded-2xl'
            } border-2 border-[var(--broadcast-accent)] bg-[var(--broadcast-panel)]/95 backdrop-blur-md p-3.5 shadow-[0_24px_70px_rgba(0,0,0,0.78)] text-white`}
          >
            <div className="text-xs font-black text-[var(--broadcast-accent)] text-center mb-2.5">
              {s.pointsBoard.dropDockTitle}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {otherClasses.map((targetCls) => {
                const isOver = hoverClassId === targetCls.id;
                return (
                  <div
                    key={targetCls.id}
                    data-points-drop-class-id={targetCls.id}
                    className={`min-w-[150px] max-w-[240px] px-4 py-2.5 ${
                      uiStyle === 'ps5' ? 'rounded-full' : 'rounded-xl'
                    } border-2 transition-all flex items-center justify-between gap-2.5 ${
                      isOver
                        ? 'border-[var(--broadcast-accent)] bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] scale-105 shadow-lg'
                        : 'border-dashed border-white/30 bg-white/8 text-white'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      {targetCls.password && <Lock className="w-3.5 h-3.5 shrink-0 opacity-75" />}
                      <span className="font-display font-black text-sm truncate">
                        {targetCls.name}
                      </span>
                    </div>
                    <span
                      className={`font-mono-nums text-xs font-black px-2 py-0.5 rounded shrink-0 ${
                        isOver
                          ? 'bg-black/15 text-[var(--broadcast-accent-ink)]'
                          : 'bg-white/10 text-[var(--broadcast-accent)]'
                      }`}
                    >
                      {targetCls.students.length}
                    </span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Student Drag Card */}
      {dragState?.active && (
        <div
          dir="ltr"
          className="fixed z-50 pointer-events-none"
          style={{
            left: dragState.x,
            top: dragState.y,
            transform: 'translate(-50%, -120%)',
          }}
        >
          <div
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--broadcast-card)]/95 text-white border-2 border-[var(--broadcast-accent)] shadow-[0_20px_50px_rgba(0,0,0,0.65)] min-w-[205px]"
          >
            <ClubCrest student={dragState.student} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="font-display font-black text-sm truncate">
                {dragState.student.name}
              </div>
              <div className="text-[11px] font-bold text-[var(--broadcast-accent)] truncate">
                {hoveredDockClass
                  ? s.pointsBoard.dropHereAction(hoveredDockClass.name)
                  : `${dragState.student.points}`}
              </div>
            </div>
            <ArrowRightLeft className="w-4 h-4 text-[var(--broadcast-accent)] shrink-0" />
          </div>
        </div>
      )}
    </div>
  );
};
