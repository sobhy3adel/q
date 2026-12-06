import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  FileSpreadsheet,
  History,
  LineChart,
  Search,
  Sparkles,
  Swords,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ClassRoom,
  EditableCategory,
  Language,
  PointCategory,
  PointHistoryEntry,
  Student,
  UiStyleId,
} from '../types/league';
import { sortStandings } from '../utils/leagueHelpers';
import { getCategoryLabel, getStrings } from '../utils/i18n';
import { ClubCrest } from './ClubCrest';

interface StudentStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  classroom: ClassRoom | null;
  initialStudentId?: string | null;
  uiStyle: UiStyleId;
  lang: Language;
}

const ALL_CATEGORIES: PointCategory[] = [
  'concentration',
  'commitment',
  'oralExam',
  'behavior',
  'competitionPoints',
];

function formatDateTime(iso: string, lang: Language): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const StudentStatementModal: React.FC<StudentStatementModalProps> = ({
  isOpen,
  onClose,
  classroom,
  initialStudentId,
  uiStyle,
  lang,
}) => {
  const s = getStrings(lang);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialStudentId || null);
  const [hoveredNodeIdx, setHoveredNodeIdx] = useState<number | null>(null);

  const sortedStudents = useMemo(() => {
    if (!classroom) return [];
    return sortStandings(classroom.students);
  }, [classroom]);

  const rankMap = useMemo(() => {
    const map = new Map<string, number>();
    sortedStudents.forEach((st, idx) => map.set(st.id, idx + 1));
    return map;
  }, [sortedStudents]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedStudents;
    return sortedStudents.filter((st) => st.name.toLowerCase().includes(q));
  }, [sortedStudents, searchQuery]);

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery('');
    setHoveredNodeIdx(null);
    if (initialStudentId && sortedStudents.some((st) => st.id === initialStudentId)) {
      setSelectedId(initialStudentId);
    } else if (sortedStudents.length > 0) {
      setSelectedId((prev) =>
        prev && sortedStudents.some((st) => st.id === prev) ? prev : sortedStudents[0].id
      );
    } else {
      setSelectedId(null);
    }
  }, [isOpen, initialStudentId, sortedStudents]);

  const selectedStudent: Student | undefined = useMemo(
    () => sortedStudents.find((st) => st.id === selectedId) || sortedStudents[0],
    [sortedStudents, selectedId]
  );

  // Build guaranteed reconciled history timeline
  const timelineEntries: PointHistoryEntry[] = useMemo(() => {
    if (!selectedStudent) return [];
    const existing = Array.isArray(selectedStudent.history) ? selectedStudent.history : [];
    if (existing.length > 0) {
      return existing;
    }
    if (selectedStudent.points > 0) {
      return [
        {
          id: `baseline-${selectedStudent.id}`,
          timestamp: selectedStudent.lastActivity || new Date().toISOString(),
          category: 'concentration',
          delta: selectedStudent.points,
          beforePoints: 0,
          afterPoints: selectedStudent.points,
          source: 'initial',
        },
      ];
    }
    return [];
  }, [selectedStudent]);

  useEffect(() => {
    if (timelineEntries.length > 0) {
      setHoveredNodeIdx(timelineEntries.length); // default inspect latest point
    } else {
      setHoveredNodeIdx(null);
    }
  }, [selectedStudent?.id, timelineEntries.length]);

  const describeEntryReason = (entry: PointHistoryEntry): string => {
    if (lang === 'en' && entry.enNote) return entry.enNote;
    if (lang === 'ar' && entry.note) return entry.note;
    if (entry.note) return entry.note;
    const catName = getCategoryLabel(entry.category as EditableCategory | 'competitionPoints', lang);
    if (entry.source === 'initial') return s.statement.baselineNote;
    if (entry.source === 'draw') return s.statement.drawBonusNote(catName);
    if (entry.delta >= 0) return s.statement.manualPlusNote(catName);
    return s.statement.manualMinusNote(catName);
  };

  // Totals summary
  const summaryStats = useMemo(() => {
    let added = 0;
    let deducted = 0;
    timelineEntries.forEach((e) => {
      if (e.delta > 0) added += e.delta;
      else if (e.delta < 0) deducted += Math.abs(e.delta);
    });
    return { added, deducted };
  }, [timelineEntries]);

  // Chart geometry calculations
  const chartData = useMemo(() => {
    const startVal = timelineEntries.length > 0 ? timelineEntries[0].beforePoints : 0;
    const pointsSeries = [
      {
        idx: 0,
        value: startVal,
        entry: null as PointHistoryEntry | null,
      },
      ...timelineEntries.map((entry, idx) => ({
        idx: idx + 1,
        value: entry.afterPoints,
        entry,
      })),
    ];

    const values = pointsSeries.map((p) => p.value);
    const minVal = Math.min(0, ...values);
    const rawMax = Math.max(5, ...values);
    const maxVal = Math.ceil(rawMax * 1.15);
    const span = Math.max(1, maxVal - minVal);

    const svgW = 760;
    const svgH = 250;
    const padL = 46;
    const padR = 24;
    const padT = 22;
    const padB = 34;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;

    const coords = pointsSeries.map((pt, i) => {
      const x =
        pointsSeries.length <= 1
          ? padL + plotW / 2
          : padL + (i / (pointsSeries.length - 1)) * plotW;
      const y = padT + plotH - ((pt.value - minVal) / span) * plotH;
      return { ...pt, x, y };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(
            1
          )} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const val = Math.round(minVal + span * ratio);
      const y = padT + plotH - ratio * plotH;
      return { val, y };
    });

    return {
      svgW,
      svgH,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      coords,
      linePath,
      areaPath,
      yTicks,
    };
  }, [timelineEntries]);

  const activeNode =
    hoveredNodeIdx !== null
      ? chartData.coords.find((c) => c.idx === hoveredNodeIdx) || null
      : null;

  const modalRadius = uiStyle === 'ps5' ? 'rounded-3xl' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-xl';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="student-statement-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <motion.section
            onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.95, y: 14, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 10, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className={`my-auto w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden bg-[var(--bg-surface)] text-[var(--text-primary)] border-2 border-[var(--epl-emerald)]/45 shadow-[0_32px_90px_rgba(0,0,0,0.75)] ${modalRadius}`}
          >
            {/* Header */}
            <div className="bg-[var(--broadcast-header)] text-white px-5 py-3.5 border-b border-white/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg sm:text-xl font-black truncate">
                    {s.statement.title}
                    {classroom ? ` — ${classroom.name}` : ''}
                  </h2>
                  <p className="text-xs font-semibold text-white/70 truncate">
                    {s.statement.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={s.modals.closeAria}
                className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body Split */}
            {!classroom || sortedStudents.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <History className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
                <p className="font-bold text-base text-[var(--text-secondary)]">
                  {s.statement.noStudents}
                </p>
              </div>
            ) : (
              <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
                {/* Student Selector Sidebar */}
                <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-e border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex flex-col max-h-[240px] lg:max-h-none overflow-hidden">
                  <div className="p-3 border-b border-[var(--border-hairline)] space-y-2 shrink-0">
                    <div className="flex items-center justify-between text-xs font-black text-[var(--text-secondary)]">
                      <span>{s.statement.studentsHeading(sortedStudents.length)}</span>
                    </div>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={s.statement.searchPlaceholder}
                        className="w-full h-9 ps-9 pe-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--epl-emerald)]"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
                    {filteredStudents.map((st) => {
                      const rank = rankMap.get(st.id) || 1;
                      const isSelected = selectedStudent?.id === st.id;
                      const eventsCount = st.history?.length || (st.points > 0 ? 1 : 0);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setSelectedId(st.id)}
                          className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-start cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[var(--epl-emerald)]/15 border-s-4 border-[var(--epl-emerald)]'
                              : 'hover:bg-[var(--bg-surface)]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono-nums text-xs font-black w-5 text-center text-[var(--text-muted)] shrink-0">
                              #{rank}
                            </span>
                            <ClubCrest student={st} size="sm" />
                            <div className="min-w-0">
                              <div className="font-display font-black text-sm text-[var(--text-primary)] truncate">
                                {st.name}
                              </div>
                              <div className="text-[10px] font-bold text-[var(--text-muted)]">
                                {s.statement.eventsCountLabel(eventsCount)}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-nums text-base font-black text-[var(--epl-emerald)] shrink-0">
                            {st.points}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </aside>

                {/* Detailed Account Statement + Chart Pane */}
                <div className="lg:col-span-8 xl:col-span-9 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[var(--bg-canvas)]/45">
                  {!selectedStudent ? (
                    <div className="py-16 text-center text-sm font-bold text-[var(--text-muted)]">
                      {s.statement.pickStudentPrompt}
                    </div>
                  ) : (
                    <>
                      {/* Student Summary Header Card */}
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <ClubCrest student={selectedStudent} size="lg" />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-2xl font-black text-[var(--text-primary)] truncate">
                                {selectedStudent.name}
                              </h3>
                              <span className="px-2.5 py-0.5 rounded bg-[var(--epl-emerald)]/15 text-[var(--epl-emerald)] font-mono-nums text-xs font-black">
                                {s.statement.rankLabel(rankMap.get(selectedStudent.id) || 1)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[var(--text-secondary)]">
                              <span>
                                {s.statement.matchesRecord(
                                  selectedStudent.wins || 0,
                                  selectedStudent.draws || 0,
                                  selectedStudent.losses || 0
                                )}
                              </span>
                              <span>·</span>
                              <span>{s.statement.eventsCountLabel(timelineEntries.length)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                          <div className="px-3 py-2 rounded-lg bg-[var(--epl-emerald)]/10 border border-[var(--epl-emerald)]/30 text-center min-w-[80px]">
                            <div className="text-[10px] font-bold text-[var(--text-muted)]">
                              {s.statement.summaryGain}
                            </div>
                            <div className="font-mono-nums text-lg font-black text-[var(--epl-emerald)]">
                              +{summaryStats.added}
                            </div>
                          </div>

                          <div className="px-3 py-2 rounded-lg bg-[var(--epl-crimson)]/10 border border-[var(--epl-crimson)]/30 text-center min-w-[80px]">
                            <div className="text-[10px] font-bold text-[var(--text-muted)]">
                              {s.statement.summaryLoss}
                            </div>
                            <div className="font-mono-nums text-lg font-black text-[var(--epl-crimson)]">
                              -{summaryStats.deducted}
                            </div>
                          </div>

                          <div className="px-4 py-2 rounded-lg bg-[var(--leader-bg)] border border-[var(--leader-border)] text-center min-w-[92px]">
                            <div className="text-[10px] font-bold text-white/75">
                              {s.statement.totalPointsLabel}
                            </div>
                            <div className="font-mono-nums text-2xl font-black text-[var(--broadcast-accent)] leading-tight">
                              {selectedStudent.points}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Category Distribution Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        {ALL_CATEGORIES.map((cat) => (
                          <div
                            key={cat}
                            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2.5 flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-bold text-[var(--text-secondary)] truncate">
                              {getCategoryLabel(cat, lang)}
                            </span>
                            <span className="font-mono-nums text-base font-black text-[var(--epl-emerald)]">
                              {selectedStudent[cat] || 0}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Interactive Points Progression SVG Chart */}
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
                        <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <LineChart className="w-4 h-4 text-[var(--epl-emerald)] shrink-0" />
                            <div>
                              <h4 className="font-display font-black text-sm text-[var(--text-primary)]">
                                {s.statement.chartTitle}
                              </h4>
                              <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                                {s.statement.chartSubtitle}
                              </p>
                            </div>
                          </div>

                          {activeNode && (
                            <div className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--epl-emerald)]/40 text-xs flex flex-wrap items-center gap-2 shadow-sm">
                              {activeNode.entry ? (
                                <>
                                  <span
                                    className={`font-mono-nums font-black ${
                                      activeNode.entry.delta >= 0
                                        ? 'text-[var(--epl-emerald)]'
                                        : 'text-[var(--epl-crimson)]'
                                    }`}
                                  >
                                    {activeNode.entry.delta >= 0
                                      ? `+${activeNode.entry.delta}`
                                      : activeNode.entry.delta}
                                  </span>
                                  <span className="font-bold text-[var(--text-primary)]">
                                    {describeEntryReason(activeNode.entry)}
                                  </span>
                                  <span className="font-mono-nums text-[var(--text-muted)]">
                                    ({s.statement.tooltipBalance(
                                      activeNode.entry.beforePoints,
                                      activeNode.entry.afterPoints
                                    )})
                                  </span>
                                </>
                              ) : (
                                <span className="font-mono-nums font-bold text-[var(--text-secondary)]">
                                  0
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="p-3 sm:p-4">
                          {timelineEntries.length === 0 ? (
                            <div className="py-10 text-center text-xs font-bold text-[var(--text-muted)]">
                              {s.statement.noHistoryYet}
                            </div>
                          ) : (
                            <div className="w-full overflow-x-auto" dir="ltr">
                              <svg
                                viewBox={`0 0 ${chartData.svgW} ${chartData.svgH}`}
                                className="w-full min-w-[460px] h-[220px] sm:h-[245px] select-none"
                              >
                                <defs>
                                  <linearGradient
                                    id={`stmt-area-${selectedStudent.id}`}
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                  >
                                    <stop offset="0%" stopColor="var(--epl-emerald)" stopOpacity="0.35" />
                                    <stop offset="100%" stopColor="var(--epl-emerald)" stopOpacity="0.02" />
                                  </linearGradient>
                                </defs>

                                {/* Horizontal Grid Lines & Y Labels */}
                                {chartData.yTicks.map((tick, idx) => (
                                  <g key={`ytick-${idx}`}>
                                    <line
                                      x1={chartData.padL}
                                      y1={tick.y}
                                      x2={chartData.svgW - chartData.padR}
                                      y2={tick.y}
                                      stroke="var(--border-hairline)"
                                      strokeDasharray={idx === 0 ? undefined : '4 4'}
                                      strokeWidth="1"
                                    />
                                    <text
                                      x={chartData.padL - 8}
                                      y={tick.y + 4}
                                      textAnchor="end"
                                      fill="var(--text-muted)"
                                      fontSize="11"
                                      fontWeight="700"
                                    >
                                      {tick.val}
                                    </text>
                                  </g>
                                ))}

                                {/* Area Fill */}
                                {chartData.areaPath && (
                                  <motion.path
                                    key={`area-${selectedStudent.id}-${timelineEntries.length}`}
                                    d={chartData.areaPath}
                                    fill={`url(#stmt-area-${selectedStudent.id})`}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 0.45 }}
                                  />
                                )}

                                {/* Main Cumulative Points Line */}
                                {chartData.linePath && (
                                  <motion.path
                                    key={`line-${selectedStudent.id}-${timelineEntries.length}`}
                                    d={chartData.linePath}
                                    fill="none"
                                    stroke="var(--epl-emerald)"
                                    strokeWidth="3.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    initial={{ pathLength: 0 }}
                                    animate={{ pathLength: 1 }}
                                    transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                                  />
                                )}

                                {/* Vertical Active Hairline */}
                                {activeNode && (
                                  <line
                                    x1={activeNode.x}
                                    y1={chartData.padT}
                                    x2={activeNode.x}
                                    y2={chartData.svgH - chartData.padB}
                                    stroke="var(--epl-emerald)"
                                    strokeOpacity="0.4"
                                    strokeDasharray="3 3"
                                    strokeWidth="1.5"
                                  />
                                )}

                                {/* Data Nodes */}
                                {chartData.coords.map((pt) => {
                                  const isHovered = hoveredNodeIdx === pt.idx;
                                  const delta = pt.entry?.delta ?? 0;
                                  const nodeColor = !pt.entry
                                    ? 'var(--text-muted)'
                                    : pt.entry.source === 'competition'
                                    ? '#fbbf24'
                                    : delta < 0
                                    ? 'var(--epl-crimson)'
                                    : 'var(--epl-emerald)';

                                  return (
                                    <g
                                      key={`node-${pt.idx}`}
                                      className="cursor-pointer"
                                      onMouseEnter={() => setHoveredNodeIdx(pt.idx)}
                                      onClick={() => setHoveredNodeIdx(pt.idx)}
                                    >
                                      {/* Larger Hit Target */}
                                      <circle cx={pt.x} cy={pt.y} r="15" fill="transparent" />
                                      <circle
                                        cx={pt.x}
                                        cy={pt.y}
                                        r={isHovered ? 7 : 4.5}
                                        fill={nodeColor}
                                        stroke="var(--bg-surface)"
                                        strokeWidth="2.5"
                                      />
                                      {(isHovered ||
                                        pt.idx === chartData.coords.length - 1 ||
                                        chartData.coords.length <= 12) && (
                                        <text
                                          x={pt.x}
                                          y={pt.y - 12}
                                          textAnchor="middle"
                                          fill="var(--text-primary)"
                                          fontSize={isHovered ? '12' : '10'}
                                          fontWeight="800"
                                        >
                                          {pt.value}
                                        </text>
                                      )}
                                      {pt.idx > 0 &&
                                        (chartData.coords.length <= 16 ||
                                          pt.idx === 1 ||
                                          pt.idx === chartData.coords.length - 1 ||
                                          isHovered) && (
                                          <text
                                            x={pt.x}
                                            y={chartData.svgH - 10}
                                            textAnchor="middle"
                                            fill="var(--text-muted)"
                                            fontSize="10"
                                            fontWeight="700"
                                          >
                                            #{pt.idx}
                                          </text>
                                        )}
                                    </g>
                                  );
                                })}
                              </svg>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Complete Chronological Transactions Ledger Table */}
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
                        <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <History className="w-4 h-4 text-[var(--epl-emerald)] shrink-0" />
                            <h4 className="font-display font-black text-sm text-[var(--text-primary)]">
                              {s.statement.historyTableTitle}
                            </h4>
                          </div>
                          <span className="font-mono-nums text-xs font-black text-[var(--text-muted)]">
                            {timelineEntries.length}
                          </span>
                        </div>

                        {timelineEntries.length === 0 ? (
                          <div className="p-8 text-center text-xs font-bold text-[var(--text-muted)]">
                            {s.statement.noHistoryYet}
                          </div>
                        ) : (
                          <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                            <table className="w-full text-start border-collapse">
                              <thead className="sticky top-0 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] text-[11px] font-black text-[var(--text-secondary)]">
                                <tr>
                                  <th className="py-2.5 px-3.5 text-start whitespace-nowrap">#</th>
                                  <th className="py-2.5 px-3.5 text-start whitespace-nowrap">
                                    {s.statement.colDate}
                                  </th>
                                  <th className="py-2.5 px-3.5 text-start">
                                    {s.statement.colReason}
                                  </th>
                                  <th className="py-2.5 px-3.5 text-center whitespace-nowrap">
                                    {s.statement.colCategory}
                                  </th>
                                  <th className="py-2.5 px-3.5 text-center whitespace-nowrap">
                                    {s.statement.colBeforeAfter}
                                  </th>
                                  <th className="py-2.5 px-3.5 text-end whitespace-nowrap">
                                    {s.statement.colDelta}
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border-hairline)] text-xs">
                                {[...timelineEntries].reverse().map((entry, revIdx) => {
                                  const chronologicalNum = timelineEntries.length - revIdx;
                                  const isSelected = hoveredNodeIdx === chronologicalNum;
                                  const isGain = entry.delta >= 0;
                                  const SourceIcon =
                                    entry.source === 'competition'
                                      ? Swords
                                      : entry.source === 'draw'
                                      ? Sparkles
                                      : entry.source === 'initial'
                                      ? Award
                                      : TrendingUp;
                                  return (
                                    <tr
                                      key={entry.id}
                                      onClick={() => setHoveredNodeIdx(chronologicalNum)}
                                      className={`cursor-pointer transition-colors ${
                                        isSelected
                                          ? 'bg-[var(--epl-emerald)]/10'
                                          : 'hover:bg-[var(--bg-elevated)]'
                                      }`}
                                    >
                                      <td className="py-2.5 px-3.5 font-mono-nums font-black text-[var(--text-muted)]">
                                        {chronologicalNum}
                                      </td>
                                      <td className="py-2.5 px-3.5 font-mono-nums text-[11px] font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                                        {formatDateTime(entry.timestamp, lang)}
                                      </td>
                                      <td className="py-2.5 px-3.5 font-bold text-[var(--text-primary)]">
                                        <span className="inline-flex items-center gap-1.5">
                                          <SourceIcon
                                            className={`w-3.5 h-3.5 shrink-0 ${
                                              entry.source === 'competition'
                                                ? 'text-amber-400'
                                                : isGain
                                                ? 'text-[var(--epl-emerald)]'
                                                : 'text-[var(--epl-crimson)]'
                                            }`}
                                          />
                                          <span>{describeEntryReason(entry)}</span>
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                                        <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[11px] font-bold text-[var(--text-secondary)]">
                                          {getCategoryLabel(
                                            entry.category as EditableCategory | 'competitionPoints',
                                            lang
                                          )}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3.5 text-center font-mono-nums whitespace-nowrap">
                                        <span className="text-[var(--text-muted)] font-bold">
                                          {entry.beforePoints}
                                        </span>
                                        <span className="mx-1 text-[var(--text-muted)]">→</span>
                                        <span className="font-black text-[var(--text-primary)]">
                                          {entry.afterPoints}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3.5 text-end font-mono-nums whitespace-nowrap">
                                        <span
                                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded font-black ${
                                            isGain
                                              ? 'bg-[var(--epl-emerald)]/15 text-[var(--epl-emerald)]'
                                              : 'bg-[var(--epl-crimson)]/15 text-[var(--epl-crimson)]'
                                          }`}
                                        >
                                          {isGain ? (
                                            <ArrowUpRight className="w-3 h-3" />
                                          ) : (
                                            <ArrowDownRight className="w-3 h-3" />
                                          )}
                                          {isGain ? `+${entry.delta}` : entry.delta}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
