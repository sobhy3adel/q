import React, { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ArrowDown, ArrowUp, Crown, FileSpreadsheet, Minus, Plus, Swords, TrendingUp, Trophy, X } from 'lucide-react';
import { ClassRoom, CompetitionImpact, EditableCategory, Language, UiStyleId } from '../types/league';
import { sortStandings } from '../utils/leagueHelpers';
import { getCategoryLabel, getStrings } from '../utils/i18n';
import { ClubCrest } from './ClubCrest';
import { AnimatedPointsChangeCard } from './AnimatedPointsChangeCard';

interface StandingsTableProps {
  uiStyle: UiStyleId;
  currentClass: ClassRoom | null;
  onUpdatePoints: (studentId: string, category: EditableCategory, delta: number) => void;
  onSendToMatch: (studentId: string, side: 'home' | 'away') => void;
  onOpenStudentStatement?: (studentId: string) => void;
  competitionImpact?: CompetitionImpact | null;
  onDismissImpact?: () => void;
  lang: Language;
}

const CATEGORIES: EditableCategory[] = ['concentration', 'commitment', 'oralExam', 'behavior'];

export const StandingsTable: React.FC<StandingsTableProps> = ({
  uiStyle,
  currentClass,
  onUpdatePoints,
  onSendToMatch,
  onOpenStudentStatement,
  competitionImpact,
  onDismissImpact,
  lang,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const s = getStrings(lang);

  const sortedStudents = useMemo(() => {
    if (!currentClass) return [];
    return sortStandings(currentClass.students);
  }, [currentClass]);

  const maxPoints = sortedStudents.length > 0 ? Math.max(sortedStudents[0].points, 1) : 1;

  if (!currentClass || currentClass.students.length === 0) {
    return (
      <div
        className={`bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-12 text-center ${
          uiStyle === 'ps5' ? 'rounded-3xl' : uiStyle === 'classic' ? 'rounded-sm border-2' : 'rounded-md'
        }`}
      >
        <Trophy className="w-10 h-10 mx-auto mb-3 text-[var(--text-muted)]" />
        <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
          {s.standings.emptyTitle}
        </h2>
      </div>
    );
  }

  const topThree = sortedStudents.slice(0, 3);
  const impactEntries = competitionImpact ? Object.values(competitionImpact.changes) : [];
  const champion = sortedStudents[0];
  const restForPs5 = sortedStudents.slice(1);

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div
        className={`flex items-center justify-between gap-4 pb-3 ${
          uiStyle === 'classic'
            ? 'border-b-2 border-[var(--epl-emerald)]/35'
            : 'border-b border-[var(--border-hairline)]'
        }`}
      >
        <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--text-primary)]">
          {s.standings.title}
        </h1>
        <span className="font-mono-nums text-base font-bold text-[var(--text-secondary)]">
          {s.standings.studentsCount(sortedStudents.length)}
        </span>
      </div>

      {/* Post-Competition Before -> After Impact Report */}
      <AnimatePresence>
        {competitionImpact && impactEntries.length > 0 && (
          <motion.section
            key={competitionImpact.id}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className={`${
              uiStyle === 'ps5' ? 'rounded-3xl' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-lg'
            } overflow-hidden bg-[var(--broadcast-panel)] text-white border-2 border-[var(--broadcast-accent)] shadow-[0_20px_50px_rgba(0,0,0,0.45)]`}
          >
            <div className="bg-[var(--broadcast-header)] border-b border-white/15 flex flex-wrap items-center justify-between gap-3 pe-4">
              <div className="flex items-center min-w-0">
                <div className="tv-wing-start bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] ps-5 pe-8 py-2.5 font-display font-black text-sm sm:text-base flex items-center gap-2 whitespace-nowrap">
                  <TrendingUp className="w-4 h-4 shrink-0" />
                  <span>{s.standings.progressBannerTitle}</span>
                </div>
                <span className="px-4 text-xs sm:text-sm font-black text-white/90 truncate">
                  {competitionImpact.winnerSide === 'draw'
                    ? s.standings.progressDrawTitle
                    : s.standings.progressWinnerLabel(
                        competitionImpact.winnerName,
                        competitionImpact.pointsAwarded
                      )}
                </span>
              </div>

              {onDismissImpact && (
                <button
                  type="button"
                  onClick={onDismissImpact}
                  className={`h-8 px-3 ${
                    uiStyle === 'ps5' ? 'rounded-full' : 'rounded'
                  } bg-white/10 hover:bg-white/20 text-xs font-bold text-white/85 inline-flex items-center gap-1 cursor-pointer my-1.5`}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{s.standings.dismissProgress}</span>
                </button>
              )}
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {impactEntries.map((entry, idx) => (
                <AnimatedPointsChangeCard
                  key={entry.studentId}
                  entry={entry}
                  student={sortedStudents.find((st) => st.id === entry.studentId)}
                  maxPointsRef={maxPoints}
                  delayMs={100 + idx * 110}
                  uiStyle={uiStyle}
                  lang={lang}
                />
              ))}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ============================================================
          INTERFACE 1: CLASSIC LEDGER — 3-Step Olympic Cup Podium + Academic Ledger Table
      ============================================================ */}
      {uiStyle === 'classic' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 items-end gap-4 pt-2">
            {topThree.map((student, idx) => {
              const rank = idx + 1;
              const isFirst = rank === 1;
              const podiumOrder =
                rank === 1 ? 'md:order-2' : rank === 2 ? 'md:order-1' : 'md:order-3';
              const podiumHeight =
                rank === 1
                  ? 'md:min-h-[205px] border-2 border-[var(--leader-border)] bg-[var(--leader-bg)] text-[var(--leader-ink)]'
                  : rank === 2
                  ? 'md:min-h-[165px] border-2 border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'md:min-h-[145px] border-2 border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]';

              return (
                <div
                  key={student.id}
                  style={{ boxShadow: 'var(--card-glow)' }}
                  className={`${podiumOrder} ${podiumHeight} rounded-sm p-5 flex flex-col items-center justify-between text-center gap-3`}
                >
                  <div className="flex items-center gap-2 font-mono-nums font-black text-sm">
                    {isFirst ? (
                      <Crown className="w-5 h-5 text-[var(--broadcast-accent)]" />
                    ) : (
                      <Trophy
                        className={`w-4 h-4 ${
                          rank === 2 ? 'text-slate-400' : 'text-amber-500'
                        }`}
                      />
                    )}
                    <span>#{rank}</span>
                  </div>

                  <div className="flex flex-col items-center gap-2 min-w-0">
                    <ClubCrest student={student} size={isFirst ? 'lg' : 'md'} />
                    <div className="font-display font-black text-xl truncate max-w-[200px]">
                      {student.name}
                    </div>
                  </div>

                  <div
                    className={`font-mono-nums text-4xl font-black leading-none ${
                      isFirst ? 'text-[var(--broadcast-accent)]' : 'text-[var(--epl-emerald)]'
                    }`}
                  >
                    {student.points}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-sm border-2 border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="bg-[var(--broadcast-wing)] text-white text-xs sm:text-sm">
                    <th className="py-3 px-4 text-center font-black w-14">#</th>
                    <th className="py-3 px-4 text-start font-black">{s.pointsBoard.tableStudentCol}</th>
                    {CATEGORIES.map((cat) => (
                      <th key={cat} className="py-3 px-3 text-center font-black whitespace-nowrap">
                        {getCategoryLabel(cat, lang)}
                      </th>
                    ))}
                    <th className="py-3 px-4 text-center font-black">{s.pointsBoard.tablePointsCol}</th>
                    <th className="py-3 px-4 text-center font-black">{s.pointsBoard.tableActionsCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {sortedStudents.map((student, index) => {
                    const rank = index + 1;
                    const prevRank = student.previousRank ?? rank;
                    const diff = prevRank - rank;
                    const pct = Math.round((student.points / maxPoints) * 100);
                    return (
                      <tr
                        key={student.id}
                        className={
                          rank === 1
                            ? 'bg-[var(--epl-emerald)]/10'
                            : 'hover:bg-[var(--bg-elevated)]'
                        }
                      >
                        <td className="py-3 px-4 text-center font-mono-nums font-black text-lg text-[var(--epl-emerald)]">
                          <div>{rank}</div>
                          {diff !== 0 && (
                            <span
                              className={`text-[10px] inline-flex items-center ${
                                diff > 0 ? 'text-[var(--epl-emerald)]' : 'text-[var(--epl-crimson)]'
                              }`}
                            >
                              {diff > 0 ? '▲' : '▼'}
                              {Math.abs(diff)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 min-w-[180px]">
                          <div className="flex items-center gap-2.5">
                            <ClubCrest student={student} size="sm" />
                            <div className="min-w-0 flex-1">
                              <div className="font-display font-black text-sm sm:text-base text-[var(--text-primary)] truncate">
                                {student.name}
                              </div>
                              <div className="w-28 h-1 bg-[var(--bg-subtle)] mt-1">
                                <div
                                  className="h-full bg-[var(--epl-emerald)]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </td>
                        {CATEGORIES.map((cat) => (
                          <td key={cat} className="py-3 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => onUpdatePoints(student.id, cat, 1)}
                              className="h-8 px-2.5 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] hover:border-[var(--epl-emerald)] font-mono-nums text-sm font-black inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>{student[cat]}</span>
                              <Plus className="w-3 h-3 text-[var(--epl-emerald)]" />
                            </button>
                          </td>
                        ))}
                        <td className="py-3 px-4 text-center font-mono-nums text-2xl font-black text-[var(--epl-emerald)]">
                          {student.points}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onUpdatePoints(student.id, 'concentration', 1)}
                              aria-label={`+1 ${student.name}`}
                              className="w-8 h-8 rounded-sm bg-[var(--accent-solid)] text-[var(--accent-ink)] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-4 h-4 stroke-[3]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdatePoints(student.id, 'concentration', -1)}
                              aria-label={`-1 ${student.name}`}
                              className="w-8 h-8 rounded-sm bg-[var(--bg-subtle)] text-[var(--text-secondary)] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onSendToMatch(student.id, 'home')}
                              title={s.standings.sendToMatch}
                              className="h-8 px-2.5 rounded-sm bg-[var(--epl-plum)] text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Swords className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : uiStyle === 'ps5' ? (
        /* ============================================================
           INTERFACE 2: PS5 HORIZON — Champion Hero Glass Banner + Spatial Bento Cards
        ============================================================ */
        <>
          {champion && (
            <section
              style={{ boxShadow: 'var(--card-glow)' }}
              className="rounded-3xl border-2 border-[var(--leader-border)] bg-[var(--leader-bg)] text-[var(--leader-ink)] p-5 sm:p-7 flex flex-col lg:flex-row items-center justify-between gap-6 shadow-2xl"
            >
              <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-start min-w-0">
                <div className="w-14 h-14 rounded-full bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] flex flex-col items-center justify-center shrink-0 font-mono-nums font-black shadow-lg">
                  <Crown className="w-5 h-5" />
                  <span className="text-xs leading-none">#1</span>
                </div>
                <ClubCrest student={champion} size="xl" />
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-black text-[var(--broadcast-accent)]">
                    {s.spotlight.categories.mvp.kicker}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-black truncate">
                    {champion.name}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 w-full lg:w-auto">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onUpdatePoints(champion.id, cat, 1)}
                    className="rounded-2xl bg-black/25 border border-white/15 px-3 py-2 text-center hover:bg-black/40 cursor-pointer"
                  >
                    <div className="text-[10px] font-bold text-[var(--leader-muted)] truncate">
                      {getCategoryLabel(cat, lang)}
                    </div>
                    <div className="font-mono-nums text-xl font-black text-[var(--broadcast-accent)]">
                      {champion[cat]}
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="font-mono-nums text-5xl sm:text-6xl font-black text-[var(--broadcast-accent)] leading-none">
                  {champion.points}
                </div>
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdatePoints(champion.id, 'concentration', 1)}
                    className="h-9 px-4 rounded-full bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span>+1</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToMatch(champion.id, 'home')}
                    className="h-9 px-4 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>{s.standings.sendToMatch}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {restForPs5.length > 0 && (
            <LayoutGroup>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {restForPs5.map((student, idx) => {
                  const rank = idx + 2;
                  const pct = Math.round((student.points / maxPoints) * 100);
                  const isExpanded = expandedId === student.id;
                  return (
                    <motion.div
                      key={student.id}
                      layout="position"
                      style={{ boxShadow: 'var(--card-glow)' }}
                      className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 backdrop-blur-xl p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : student.id)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
                        >
                          <span className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-nums text-base font-black text-[var(--epl-emerald)] flex items-center justify-center shrink-0">
                            {rank}
                          </span>
                          <ClubCrest student={student} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="font-display font-black text-base text-[var(--text-primary)] truncate">
                              {student.name}
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden mt-1">
                              <div
                                className="h-full rounded-full bg-[var(--broadcast-accent)]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono-nums text-2xl font-black text-[var(--epl-emerald)] px-1">
                            {student.points}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdatePoints(student.id, 'concentration', 1)}
                            className="w-8 h-8 rounded-full bg-[var(--accent-solid)] text-[var(--accent-ink)] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-4 h-4 stroke-[3]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdatePoints(student.id, 'concentration', -1)}
                            className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            {CATEGORIES.map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => onUpdatePoints(student.id, cat, 1)}
                                className="h-7 px-2.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>{getCategoryLabel(cat, lang)}</span>
                                <span className="font-mono-nums font-black text-[var(--epl-emerald)]">
                                  {student[cat]}
                                </span>
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => onSendToMatch(student.id, 'home')}
                            className="h-7 px-3 rounded-full bg-[var(--accent-solid)] text-[var(--accent-ink)] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Swords className="w-3 h-3" />
                            <span>{s.standings.sendToMatch}</span>
                          </button>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </LayoutGroup>
          )}
        </>
      ) : uiStyle === 'command' ? (
        /* ============================================================
           INTERFACE 3: COMMAND SPLIT — Compact Matrix Standings Table
        ============================================================ */
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-[var(--broadcast-wing)] text-white text-xs">
                  <th className="py-2.5 px-3 text-center font-black w-12">#</th>
                  <th className="py-2.5 px-3 text-start font-black">{s.pointsBoard.tableStudentCol}</th>
                  {CATEGORIES.map((cat) => (
                    <th key={cat} className="py-2.5 px-2.5 text-center font-black whitespace-nowrap">
                      {getCategoryLabel(cat, lang)}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 text-center font-black">{s.pointsBoard.tablePointsCol}</th>
                  <th className="py-2.5 px-3 text-center font-black">{s.pointsBoard.tableActionsCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {sortedStudents.map((student, index) => {
                  const rank = index + 1;
                  const pct = Math.round((student.points / maxPoints) * 100);
                  return (
                    <tr
                      key={student.id}
                      className={rank === 1 ? 'bg-[var(--epl-emerald)]/10' : 'hover:bg-[var(--bg-elevated)]'}
                    >
                      <td className="py-2 px-3 text-center font-mono-nums text-base font-black text-[var(--epl-emerald)]">
                        {rank}
                      </td>
                      <td className="py-2 px-3 min-w-[155px]">
                        <div className="flex items-center gap-2">
                          <ClubCrest student={student} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="font-display font-black text-sm truncate">
                              {student.name}
                            </div>
                            <div className="w-24 h-1 bg-[var(--bg-subtle)] mt-0.5">
                              <div
                                className="h-full bg-[var(--epl-emerald)]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </td>
                      {CATEGORIES.map((cat) => (
                        <td key={cat} className="py-2 px-2.5 text-center font-mono-nums text-xs font-black">
                          {student[cat]}
                        </td>
                      ))}
                      <td className="py-2 px-3 text-center font-mono-nums text-xl font-black text-[var(--epl-emerald)]">
                        {student.points}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onUpdatePoints(student.id, 'concentration', 1)}
                            className="w-7 h-7 rounded bg-[var(--accent-solid)] text-[var(--accent-ink)] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[3]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdatePoints(student.id, 'concentration', -1)}
                            className="w-7 h-7 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendToMatch(student.id, 'home')}
                            className="w-7 h-7 rounded bg-[var(--epl-plum)] text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <Swords className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ============================================================
           INTERFACE 4: BROADCAST STUDIO — Slanted Podium + Expandable Chyrons
        ============================================================ */
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {topThree.map((student, index) => {
              const rank = index + 1;
              const isFirst = rank === 1;
              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => setExpandedId(expandedId === student.id ? null : student.id)}
                  style={{ boxShadow: 'var(--card-glow)' }}
                  className={`text-start rounded-md overflow-hidden border cursor-pointer transition-colors flex items-stretch justify-between ${
                    isFirst
                      ? 'bg-[var(--leader-bg)] text-[var(--leader-ink)] border-[var(--leader-border)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--epl-emerald)]/70'
                  }`}
                >
                  <div
                    className={`tv-wing-start w-20 ps-3 pe-5 flex items-center justify-center shrink-0 ${
                      isFirst
                        ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                        : rank === 2
                        ? 'bg-[var(--broadcast-wing)] text-slate-200'
                        : 'bg-[var(--broadcast-wing)] text-amber-400'
                    }`}
                  >
                    <span className="font-mono-nums text-5xl font-black leading-none">{rank}</span>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-4 py-4 min-w-0 flex-1">
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest student={student} size="md" />
                      <div className="font-display font-black text-xl sm:text-2xl truncate">
                        {student.name}
                      </div>
                    </div>

                    <div
                      className={`font-mono-nums text-4xl font-black leading-none shrink-0 ${
                        isFirst ? 'text-[var(--broadcast-accent)]' : 'text-[var(--epl-emerald)]'
                      }`}
                    >
                      {student.points}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <LayoutGroup>
            <div className="space-y-2">
              {sortedStudents.map((student, index) => {
                const rank = index + 1;
                const prevRank = student.previousRank ?? rank;
                const diff = prevRank - rank;
                const pct = Math.round((student.points / maxPoints) * 100);
                const isExpanded = expandedId === student.id;
                const isLeader = rank === 1;
                const impactDelta = competitionImpact?.changes[student.id];

                return (
                  <motion.div
                    key={student.id}
                    layout="position"
                    transition={{
                      layout: { type: 'spring', stiffness: 250, damping: 25 },
                    }}
                    style={{
                      position: 'relative',
                      zIndex: diff > 0 || impactDelta ? 15 : 1,
                      boxShadow: 'var(--card-glow)',
                    }}
                    className={`rounded-md border overflow-hidden transition-colors ${
                      impactDelta && impactDelta.pointsDelta > 0
                        ? 'bg-[var(--leader-bg)] text-[var(--leader-ink)] border-[var(--leader-border)] ring-2 ring-[var(--leader-border)]/50'
                        : isLeader
                        ? 'bg-[var(--leader-bg)] text-[var(--leader-ink)] border-[var(--leader-border)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    <div className="flex flex-wrap sm:flex-nowrap items-stretch justify-between">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : student.id)}
                        className="flex items-stretch min-w-0 flex-1 text-start cursor-pointer"
                      >
                        <div
                          className={`tv-wing-start w-20 sm:w-24 ps-3 pe-5 flex items-center justify-center gap-1 shrink-0 ${
                            isLeader || (impactDelta && impactDelta.pointsDelta > 0)
                              ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                              : rank <= 3
                              ? 'bg-[var(--broadcast-wing)] text-[var(--broadcast-accent)]'
                              : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-e border-[var(--border-hairline)]'
                          }`}
                        >
                          <span className="font-mono-nums text-4xl sm:text-5xl font-black leading-none">
                            {rank}
                          </span>
                          {diff > 0 ? (
                            <ArrowUp
                              className={`w-4 h-4 stroke-[3] ${
                                isLeader || (impactDelta && impactDelta.pointsDelta > 0)
                                  ? 'text-[var(--broadcast-accent-ink)]'
                                  : 'text-[var(--broadcast-accent)]'
                              }`}
                            />
                          ) : diff < 0 ? (
                            <ArrowDown className="w-4 h-4 stroke-[3] text-[var(--epl-crimson)]" />
                          ) : null}
                        </div>

                        <div className="flex items-center gap-3.5 px-4 py-3 min-w-0 flex-1">
                          <ClubCrest student={student} size="md" />

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                              <span className="font-display font-black text-lg sm:text-2xl truncate">
                                {student.name}
                              </span>
                              {impactDelta && (
                                <span
                                  className={`text-xs sm:text-sm font-bold font-mono-nums ${
                                    impactDelta.pointsDelta > 0
                                      ? 'text-[var(--broadcast-accent)]'
                                      : isLeader
                                      ? 'text-[var(--leader-muted)]'
                                      : 'text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {s.standings.beforeRank(impactDelta.oldRank)} →{' '}
                                  {s.standings.afterRank(impactDelta.newRank)} ·{' '}
                                  {s.standings.beforePts(impactDelta.oldPoints)} →{' '}
                                  {s.standings.afterPts(impactDelta.newPoints)}
                                  {impactDelta.pointsDelta > 0 ? ` (+${impactDelta.pointsDelta})` : ''}
                                </span>
                              )}
                            </div>
                            <div
                              className={`w-full max-w-md h-1.5 overflow-hidden ${
                                isLeader || (impactDelta && impactDelta.pointsDelta > 0)
                                  ? 'bg-white/15'
                                  : 'bg-[var(--bg-subtle)]'
                              }`}
                            >
                              <div
                                className="h-full bg-[var(--broadcast-accent)] transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-3 px-4 py-3 shrink-0 ms-auto sm:ms-0">
                        <div
                          className={`font-mono-nums text-3xl sm:text-4xl font-black min-w-[52px] text-center ${
                            isLeader || (impactDelta && impactDelta.pointsDelta > 0)
                              ? 'text-[var(--broadcast-accent)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {student.points}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdatePoints(student.id, 'concentration', 1)}
                            aria-label={`+1 ${student.name}`}
                            className="w-10 h-10 rounded bg-[var(--accent-solid)] text-[var(--accent-ink)] font-black inline-flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                          >
                            <Plus className="w-5 h-5 stroke-[3]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdatePoints(student.id, 'concentration', -1)}
                            aria-label={`-1 ${student.name}`}
                            className={`w-9 h-10 rounded font-bold inline-flex items-center justify-center cursor-pointer active:scale-90 transition-transform ${
                              isLeader || (impactDelta && impactDelta.pointsDelta > 0)
                                ? 'bg-white/15 text-white hover:bg-white/25'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--epl-crimson)]'
                            }`}
                          >
                            <span className="text-lg font-black leading-none">-</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden"
                        >
                          <div
                            className={`px-4 sm:px-6 py-3.5 border-t flex flex-wrap items-center justify-between gap-4 ${
                              isLeader || (impactDelta && impactDelta.pointsDelta > 0)
                                ? 'border-white/15 bg-black/30'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              {CATEGORIES.map((cat) => (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={() => onUpdatePoints(student.id, cat, 1)}
                                  className={`h-9 px-3 rounded text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 ${
                                    isLeader || (impactDelta && impactDelta.pointsDelta > 0)
                                      ? 'bg-white/10 hover:bg-white/20 text-white'
                                      : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]'
                                  }`}
                                >
                                  <span>{getCategoryLabel(cat, lang)}</span>
                                  <span
                                    className={`font-mono-nums font-black ${
                                      isLeader || (impactDelta && impactDelta.pointsDelta > 0)
                                        ? 'text-[var(--broadcast-accent)]'
                                        : 'text-[var(--epl-emerald)]'
                                    }`}
                                  >
                                    {student[cat]}
                                  </span>
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {onOpenStudentStatement && (
                                <button
                                  type="button"
                                  onClick={() => onOpenStudentStatement(student.id)}
                                  className={`h-9 px-3 rounded text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                                    isLeader || (impactDelta && impactDelta.pointsDelta > 0)
                                      ? 'bg-white/15 hover:bg-white/25 text-white'
                                      : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--epl-emerald)]'
                                  }`}
                                >
                                  <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
                                  <span>{s.toolbar.statementButton}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSendToMatch(student.id, 'home')}
                                className="h-9 px-3.5 rounded bg-[var(--accent-solid)] text-[var(--accent-ink)] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Swords className="w-3.5 h-3.5" />
                                <span>{s.standings.sendToMatch}</span>
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          </LayoutGroup>
        </>
      )}
    </div>
  );
};
