import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Dices, Plus, RotateCcw, Swords, Users, X } from 'lucide-react';
import { ClassRoom, EditableCategory, Language, Student, UiStyleId } from '../types/league';
import { CLUB_PALETTES, sortStandings } from '../utils/leagueHelpers';
import { getCategoryLabel, getStrings } from '../utils/i18n';
import { soundEngine } from '../utils/sound';
import { launchCelebrationConfetti } from '../utils/confetti';
import { ClubCrest } from './ClubCrest';

interface RandomDrawStageProps {
  uiStyle: UiStyleId;
  currentClass: ClassRoom | null;
  onAwardStudent: (studentId: string, category: EditableCategory, amount: number) => void;
  onSendToMatch: (studentId: string, side: 'home' | 'away') => void;
  lang: Language;
}

export const RandomDrawStage: React.FC<RandomDrawStageProps> = ({
  uiStyle,
  currentClass,
  onAwardStudent,
  onSendToMatch,
  lang,
}) => {
  const s = getStrings(lang);
  const [excludePicked, setExcludePicked] = useState(true);
  const [pickedHistoryIds, setPickedHistoryIds] = useState<string[]>([]);
  // Freeze the slices rendered on the wheel until the next spin or reset so the wheel never jumps after stopping!
  const [wheelPoolIds, setWheelPoolIds] = useState<string[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [revealModalTs, setRevealModalTs] = useState<number | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);

  const tickIntervalRef = useRef<number | null>(null);
  const spinTimeoutRef = useRef<number | null>(null);
  const students = currentClass?.students || [];

  useEffect(() => {
    setPickedHistoryIds([]);
    setSelectedStudentId(null);
    setRevealModalTs(null);
    setWheelRotation(0);
    setWheelPoolIds((currentClass?.students || []).map((st) => st.id));
  }, [currentClass?.id]);

  // Keep wheelPoolIds synced if students are added/deleted while idle (and nothing is locked)
  useEffect(() => {
    if (isSpinning) return;
    setWheelPoolIds((prev) => {
      if (prev.length === 0) return students.map((st) => st.id);
      const validIds = new Set(students.map((st) => st.id));
      const kept = prev.filter((id) => validIds.has(id));
      const prevSet = new Set(kept);
      const newlyAdded = students
        .filter((st) => !prevSet.has(st.id) && (!excludePicked || !pickedHistoryIds.includes(st.id)))
        .map((st) => st.id);
      return [...kept, ...newlyAdded];
    });
  }, [students, isSpinning, excludePicked, pickedHistoryIds]);

  useEffect(() => {
    return () => {
      if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
      if (spinTimeoutRef.current) window.clearTimeout(spinTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!revealModalTs) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRevealModalTs(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealModalTs]);

  const wheelStudents = useMemo(() => {
    const byId = new Map(students.map((st) => [st.id, st]));
    const resolved = wheelPoolIds
      .map((id) => byId.get(id))
      .filter((st): st is Student => Boolean(st));
    return resolved.length > 0 ? resolved : students;
  }, [wheelPoolIds, students]);

  const sortedRanks = useMemo(() => sortStandings(students), [students]);

  const selectedStudent: Student | null = useMemo(
    () => students.find((st) => st.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const handleToggleExcludePicked = () => {
    if (isSpinning) return;
    const nextExclude = !excludePicked;
    setExcludePicked(nextExclude);
    if (!nextExclude) {
      setWheelPoolIds(students.map((st) => st.id));
    } else {
      const remaining = students.filter((st) => !pickedHistoryIds.includes(st.id));
      setWheelPoolIds(
        remaining.length > 0 ? remaining.map((st) => st.id) : students.map((st) => st.id)
      );
    }
  };

  const handleResetPicked = () => {
    if (isSpinning) return;
    setPickedHistoryIds([]);
    setWheelPoolIds(students.map((st) => st.id));
  };

  const handleSpinDraw = () => {
    if (isSpinning || students.length === 0) return;

    let eligible = students;
    let shouldResetHistory = false;
    if (excludePicked) {
      const remaining = students.filter((st) => !pickedHistoryIds.includes(st.id));
      if (remaining.length > 0) {
        eligible = remaining;
      } else {
        eligible = students;
        shouldResetHistory = true;
      }
    }

    if (shouldResetHistory) {
      setPickedHistoryIds([]);
    }

    const nextIds = eligible.map((st) => st.id);
    const poolChanged =
      nextIds.length !== wheelStudents.length ||
      nextIds.some((id, idx) => wheelStudents[idx]?.id !== id);

    setWheelPoolIds(nextIds);

    const winnerIdx = Math.floor(Math.random() * eligible.length);
    const winner = eligible[winnerIdx];
    setIsSpinning(true);

    const sliceDeg = 360 / eligible.length;
    const sliceCenterDeg = winnerIdx * sliceDeg + sliceDeg / 2;
    const extraSpins = 360 * 6;
    const currentMod = ((wheelRotation % 360) + 360) % 360;
    const desiredMod = (360 - (sliceCenterDeg % 360)) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const targetAngle = wheelRotation + extraSpins + deltaMod;

    if (poolChanged) {
      window.requestAnimationFrame(() => {
        setWheelRotation(targetAngle);
      });
    } else {
      setWheelRotation(targetAngle);
    }

    let ticks = 0;
    if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
    tickIntervalRef.current = window.setInterval(() => {
      ticks++;
      if (ticks < 24) soundEngine.playWheelTick();
    }, 155);

    if (spinTimeoutRef.current) window.clearTimeout(spinTimeoutRef.current);
    spinTimeoutRef.current = window.setTimeout(() => {
      if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
      setIsSpinning(false);
      setSelectedStudentId(winner.id);
      setRevealModalTs(Date.now());
      setPickedHistoryIds((prev) => (prev.includes(winner.id) ? prev : [...prev, winner.id]));
      soundEngine.playDrawReveal();
      launchCelebrationConfetti();
    }, 3950);
  };

  const wheelSlices = useMemo(() => {
    if (wheelStudents.length === 0) return [];
    const count = wheelStudents.length;
    const radius = 284;
    const cx = 300;
    const cy = 300;
    const sliceAngle = (2 * Math.PI) / count;

    return wheelStudents.map((student, i) => {
      const startAngle = i * sliceAngle - Math.PI / 2;
      const endAngle = startAngle + sliceAngle;
      const x1 = cx + radius * Math.cos(startAngle);
      const y1 = cy + radius * Math.sin(startAngle);
      const x2 = cx + radius * Math.cos(endAngle);
      const y2 = cy + radius * Math.sin(endAngle);
      const largeArc = sliceAngle > Math.PI ? 1 : 0;

      const pegX = cx + (radius - 6) * Math.cos(startAngle);
      const pegY = cy + (radius - 6) * Math.sin(startAngle);

      const midAngle = startAngle + sliceAngle / 2;
      const textR = radius * 0.72;
      const tx = cx + textR * Math.cos(midAngle);
      const ty = cy + textR * Math.sin(midAngle);
      const deg = (midAngle * 180) / Math.PI;

      const palette = CLUB_PALETTES[i % CLUB_PALETTES.length];
      const d =
        count === 1
          ? `M ${cx},${cy - radius} A ${radius},${radius} 0 1,1 ${cx - 0.01},${cy - radius} Z`
          : `M ${cx},${cy} L ${x1},${y1} A ${radius},${radius} 0 ${largeArc},1 ${x2},${y2} Z`;

      return {
        student,
        d,
        fill: palette.bg,
        textColor: palette.text,
        tx,
        ty,
        pegX,
        pegY,
        deg,
      };
    });
  }, [wheelStudents]);

  const cardShape =
    uiStyle === 'ps5'
      ? 'rounded-3xl'
      : uiStyle === 'classic'
      ? 'rounded-sm border-2'
      : 'rounded-lg';
  const btnShape =
    uiStyle === 'ps5' ? 'rounded-full' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-lg';

  if (!currentClass || students.length === 0) {
    return (
      <div className={`bg-[var(--bg-surface)] border border-[var(--border-hairline)] ${cardShape} p-12 text-center`}>
        <Users className="w-10 h-10 mx-auto mb-3 text-[var(--text-muted)]" />
        <p className="text-base font-bold text-[var(--text-secondary)]">
          {s.randomDraw.noStudents}
        </p>
      </div>
    );
  }

  const winnerRank = selectedStudent
    ? sortedRanks.findIndex((st) => st.id === selectedStudent.id) + 1
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--text-primary)]">
          {s.randomDraw.title}
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSpinning}
            onClick={handleToggleExcludePicked}
            className={`h-10 px-3.5 ${btnShape} border text-xs font-bold cursor-pointer disabled:opacity-50 ${
              excludePicked
                ? 'bg-[var(--accent-solid)]/15 border-[var(--accent-solid)] text-[var(--text-primary)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
            }`}
          >
            {excludePicked ? s.randomDraw.noRepeat : s.randomDraw.allowRepeat}
          </button>
          {pickedHistoryIds.length > 0 && (
            <button
              type="button"
              disabled={isSpinning}
              onClick={handleResetPicked}
              className={`h-10 px-3 ${btnShape} border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{s.randomDraw.reset}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Giant Close-Up Draw Wheel Stage */}
        <div
          className={`lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-hairline)] ${cardShape} p-4 sm:p-5 flex flex-col items-center justify-between gap-4`}
          style={{ boxShadow: 'var(--card-glow)' }}
        >
          <div className={`relative w-full h-[320px] sm:h-[380px] overflow-hidden ${uiStyle === 'ps5' ? 'rounded-2xl' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-lg'} bg-[var(--broadcast-panel)] border border-white/15 shadow-inner`}>
            {/* Subtle Stadium Overhead Spotlight Glow behind the Pointer */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-20"
              style={{
                background:
                  'radial-gradient(ellipse 60% 100% at 50% 0%, var(--broadcast-accent) 0%, transparent 75%)',
              }}
            />

            {/* Bold TV Broadcast Pointer Needle */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
            >
              <svg width="46" height="44" viewBox="0 0 46 44">
                <polygon
                  points="23,42 4,4 42,4"
                  fill="var(--broadcast-accent)"
                  stroke="#ffffff"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <circle cx="23" cy="11" r="4" fill="var(--broadcast-accent-ink)" />
              </svg>
            </div>

            {/* Oversized Wheel anchored so only top pointer segment fills viewport */}
            <div className="absolute top-8 left-1/2 -translate-x-1/2 w-[680px] sm:w-[820px] xl:w-[900px] aspect-square pointer-events-none">
              <svg
                viewBox="0 0 600 600"
                className="w-full h-full drop-shadow-[0_18px_50px_rgba(0,0,0,0.8)]"
                style={{
                  transformOrigin: '50% 50%',
                  transform: `rotate(${wheelRotation}deg)`,
                  transition: isSpinning
                    ? 'transform 3.9s cubic-bezier(0.12, 0.85, 0.18, 1)'
                    : 'none',
                }}
              >
                <circle
                  cx="300"
                  cy="300"
                  r="293"
                  fill="var(--broadcast-panel)"
                  stroke="var(--broadcast-accent)"
                  strokeWidth="6"
                />
                {wheelSlices.map((slice) => (
                  <g key={slice.student.id}>
                    <path
                      d={slice.d}
                      fill={slice.fill}
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="2"
                    />
                    <text
                      x={slice.tx}
                      y={slice.ty}
                      fill={slice.textColor}
                      fontSize={
                        wheelStudents.length > 16 ? '16' : wheelStudents.length > 10 ? '19' : '22'
                      }
                      fontWeight="900"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${slice.deg}, ${slice.tx}, ${slice.ty})`}
                    >
                      {slice.student.name}
                    </text>
                    <circle cx={slice.pegX} cy={slice.pegY} r="4.5" fill="#ffffff" stroke="#14061f" strokeWidth="1.5" />
                  </g>
                ))}
                <circle
                  cx="300"
                  cy="300"
                  r="34"
                  fill="var(--broadcast-wing)"
                  stroke="var(--broadcast-accent)"
                  strokeWidth="5"
                />
              </svg>
            </div>

            {/* Soft Bottom Cropping Vignette */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[var(--broadcast-panel)] via-[var(--broadcast-panel)]/65 to-transparent z-10" />
          </div>

          <button
            type="button"
            disabled={isSpinning}
            onClick={handleSpinDraw}
            className={`w-full max-w-sm h-14 ${btnShape} bg-[var(--accent-solid)] text-[var(--accent-ink)] font-display font-black text-lg inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform disabled:opacity-50`}
          >
            <Dices className="w-5 h-5" />
            <span>{isSpinning ? s.randomDraw.spinning : s.randomDraw.spinButton}</span>
          </button>
        </div>

        {/* Cup Draw Reveal Panel */}
        <div
          className={`lg:col-span-6 bg-[var(--broadcast-panel)] text-white border border-white/15 ${cardShape} overflow-hidden flex flex-col justify-between min-h-[360px]`}
          style={{ boxShadow: 'var(--card-glow)' }}
        >
          <div className="bg-[var(--broadcast-header)] border-b border-white/15 flex items-center">
            <div className="tv-wing-start bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] ps-5 pe-7 py-2 font-display font-black text-xs sm:text-sm">
              {s.randomDraw.title}
            </div>
          </div>

          <div className="flex-1 p-8 flex flex-col items-center justify-center text-center">
            <AnimatePresence mode="wait">
              {selectedStudent && winnerRank !== null ? (
                <motion.div
                  key={selectedStudent.id}
                  initial={{
                    opacity: 0,
                    clipPath: lang === 'ar' ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)',
                  }}
                  animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0%)' }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full flex flex-col items-center gap-6 tv-sheen-once"
                >
                  <motion.div
                    initial={{ scale: 0.65 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                  >
                    <ClubCrest student={selectedStudent} size="xl" />
                  </motion.div>

                  <div>
                    <div className="font-mono-nums text-base font-black text-[var(--broadcast-accent)] mb-1">
                      {s.randomDraw.rankAndPoints(winnerRank, selectedStudent.points)}
                    </div>
                    <h2 className="font-display text-4xl sm:text-5xl font-black text-white">
                      {selectedStudent.name}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
                    {[1, 3, 5].map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => onAwardStudent(selectedStudent.id, 'oralExam', pts)}
                        className="h-12 px-6 rounded bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] font-display font-black text-lg inline-flex items-center gap-1 cursor-pointer active:scale-95"
                      >
                        <Plus className="w-4 h-4 stroke-[3]" />
                        <span>{pts}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => onSendToMatch(selectedStudent.id, 'home')}
                      className="h-10 px-4 rounded bg-[var(--broadcast-wing)] border border-white/15 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110"
                    >
                      <Swords className="w-3.5 h-3.5 text-[var(--broadcast-accent)]" />
                      <span>{s.randomDraw.sendSide1}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendToMatch(selectedStudent.id, 'away')}
                      className="h-10 px-4 rounded bg-white/10 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/20"
                    >
                      <Swords className="w-3.5 h-3.5 text-[var(--epl-crimson)]" />
                      <span>{s.randomDraw.sendSide2}</span>
                    </button>
                  </div>
                </motion.div>
              ) : (
                <div className="space-y-3">
                  <Dices className="w-12 h-12 mx-auto text-white/40" />
                  <div className="font-display text-xl font-bold text-white/80">
                    {s.randomDraw.promptTitle}
                  </div>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* TV Broadcast Wheel Winner Reveal Card (Spotlight Style) */}
      <AnimatePresence>
        {revealModalTs && selectedStudent && winnerRank !== null && (
          <motion.div
            key={`wheel-reveal-${revealModalTs}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setRevealModalTs(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 overflow-y-auto"
          >
            <motion.aside
              onClick={(e) => e.stopPropagation()}
              aria-live="polite"
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="relative my-auto w-full max-w-5xl overflow-hidden rounded-lg bg-[var(--broadcast-panel)] text-white border-2 border-white/25 shadow-[0_32px_100px_rgba(0,0,0,0.9)]"
            >
              {/* === UNDERNEATH: Full Selected Student Broadcast Card === */}
              <div>
                <div className="flex items-stretch justify-between bg-[var(--broadcast-header)] border-b border-white/15">
                  <div className="flex items-center min-w-0">
                    <div className="tv-wing-start bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] px-5 sm:px-9 py-3 flex items-center gap-2.5 font-display font-black text-base sm:text-xl whitespace-nowrap">
                      <Dices className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                      <span>{s.randomDraw.selectedKicker}</span>
                    </div>
                    <span className="hidden sm:inline px-4 text-xs sm:text-base font-extrabold text-white/80 truncate">
                      {s.randomDraw.selectedBadge}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRevealModalTs(null)}
                    aria-label={s.randomDraw.closeCard}
                    className="px-4 inline-flex items-center justify-center text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
                  <div className="md:col-span-8 flex flex-col sm:flex-row items-center gap-6 px-6 sm:px-10 py-8 sm:py-11 min-w-0">
                    <motion.div
                      initial={{ scale: 0.72, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.68, type: 'spring', stiffness: 280, damping: 20 }}
                      className="shrink-0 scale-110 sm:scale-125"
                    >
                      <ClubCrest student={selectedStudent} size="xl" />
                    </motion.div>

                    <div className="min-w-0 flex-1 text-center sm:text-start space-y-2.5">
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.72, duration: 0.3 }}
                        className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-base sm:text-xl font-black"
                      >
                        <span className="font-mono-nums text-[var(--broadcast-accent)]">#{winnerRank}</span>
                        <span className="text-white/35" aria-hidden="true">
                          /
                        </span>
                        <span className="text-white/85">{s.randomDraw.selectedSubtitle}</span>
                      </motion.div>

                      <motion.h3
                        initial={{ y: 16, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.76, duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                        className="font-display text-5xl sm:text-7xl lg:text-8xl font-black text-white leading-[1.08] tracking-tight break-words"
                      >
                        {selectedStudent.name}
                      </motion.h3>
                    </div>
                  </div>

                  <div className="md:col-span-4 tv-wing-end-md bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] px-8 py-8 flex flex-col items-center justify-center text-center">
                    <motion.div
                      initial={{ scale: 0.65, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.8, type: 'spring', stiffness: 300, damping: 20 }}
                      className="font-mono-nums text-7xl sm:text-8xl lg:text-9xl font-black leading-none"
                    >
                      {selectedStudent.points}
                    </motion.div>
                    <div className="text-lg sm:text-2xl font-black mt-2 whitespace-nowrap">
                      {s.randomDraw.totalPointsLabel}
                    </div>
                  </div>
                </div>

                {/* 4-Category Stats Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-white/15 bg-black/45 divide-x divide-white/10 rtl:divide-x-reverse">
                  {(['concentration', 'commitment', 'oralExam', 'behavior'] as const).map((cat) => (
                    <div key={cat} className="px-4 py-3 text-center">
                      <div className="text-xs sm:text-sm font-bold text-white/70">
                        {getCategoryLabel(cat, lang)}
                      </div>
                      <div className="font-mono-nums text-2xl sm:text-3xl font-black text-white mt-0.5">
                        {selectedStudent[cat]}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Quick Oral Bonus + Send to Match + Close Bar */}
                <div className="bg-black/60 border-t border-white/15 px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {[1, 3, 5].map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => onAwardStudent(selectedStudent.id, 'oralExam', pts)}
                        className="h-11 px-5 rounded bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] font-display font-black text-base inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
                      >
                        <Plus className="w-4 h-4 stroke-[3]" />
                        <span>{pts}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRevealModalTs(null);
                        onSendToMatch(selectedStudent.id, 'home');
                      }}
                      className="h-11 px-4 rounded bg-[var(--broadcast-wing)] border border-white/15 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110"
                    >
                      <Swords className="w-4 h-4 text-[var(--broadcast-accent)]" />
                      <span>{s.randomDraw.sendSide1}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRevealModalTs(null);
                        onSendToMatch(selectedStudent.id, 'away');
                      }}
                      className="h-11 px-4 rounded bg-white/10 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/20"
                    >
                      <Swords className="w-4 h-4 text-[var(--epl-crimson)]" />
                      <span>{s.randomDraw.sendSide2}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevealModalTs(null)}
                      className="h-11 px-5 rounded bg-white text-[var(--broadcast-accent-ink)] font-display font-black text-sm cursor-pointer active:scale-95 transition-transform"
                    >
                      {s.randomDraw.closeCard}
                    </button>
                  </div>
                </div>
              </div>

              {/* === OVERLAY CURTAIN: Seamless TV Broadcast Intro Wipe === */}
              <motion.div
                key={`wheel-curtain-${revealModalTs}`}
                initial={{ x: '0%' }}
                animate={{ x: lang === 'ar' ? '-105%' : '105%' }}
                transition={{
                  delay: 0.68,
                  duration: 0.46,
                  ease: [0.77, 0, 0.175, 1],
                }}
                className="pointer-events-none absolute inset-0 z-30 bg-gradient-to-r from-[var(--broadcast-header)] via-[var(--broadcast-wing)] to-[var(--broadcast-panel)] flex flex-col items-center justify-center px-6 text-center overflow-hidden"
              >
                <motion.div
                  initial={{ x: lang === 'ar' ? '120%' : '-120%' }}
                  animate={{ x: lang === 'ar' ? '-120%' : '120%' }}
                  transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-y-0 w-40 bg-[var(--broadcast-accent)] opacity-25 -skew-x-12"
                />

                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-10 flex flex-col items-center gap-4"
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] flex items-center justify-center shadow-2xl">
                    <Dices className="w-11 h-11 sm:w-14 sm:h-14" />
                  </div>
                  <div className="text-sm sm:text-lg font-black tracking-widest text-white/80">
                    {s.randomDraw.selectedBadge}
                  </div>
                  <h2 className="font-display text-5xl sm:text-7xl lg:text-8xl font-black leading-none text-[var(--broadcast-accent)]">
                    {s.randomDraw.selectedKicker}
                  </h2>
                </motion.div>
              </motion.div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
