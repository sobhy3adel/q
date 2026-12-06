import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Dices,
  Flag,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Trophy,
  Tv,
  Users,
  X,
} from 'lucide-react';
import { ClassRoom, Language, Student, StudentProgressDelta, UiStyleId } from '../types/league';
import { CLUB_PALETTES, calculateTotalPoints, sortStandings } from '../utils/leagueHelpers';
import { getStrings } from '../utils/i18n';
import { soundEngine } from '../utils/sound';
import { launchCelebrationConfetti } from '../utils/confetti';
import { ClubCrest } from './ClubCrest';
import { AnimatedPointsChangeCard } from './AnimatedPointsChangeCard';

interface CompleteChallengePayload {
  mode: '1v1' | 'teams';
  title: string;
  homeIds: string[];
  awayIds: string[];
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  pointsAwarded: number;
}

interface LiveMatchArenaProps {
  uiStyle: UiStyleId;
  currentClass: ClassRoom | null;
  preselectedHomeId: string | null;
  preselectedAwayId: string | null;
  preselectNonce?: number;
  onChangeMatchPlayers?: (homeId: string, awayId: string) => void;
  onCompleteMatch: (payload: CompleteChallengePayload) => void;
  lang: Language;
}

const LINEUPS_INTRO_MS = 6500;
const WINNER_REVEAL_AUTO_MS = 10500;

function resolveDistinctPair(
  students: Student[],
  desiredHome: string | null | undefined,
  desiredAway: string | null | undefined
): [string, string] {
  if (students.length < 2) return ['', ''];
  const home =
    desiredHome && students.some((st) => st.id === desiredHome) ? desiredHome : students[0].id;
  const away =
    desiredAway && desiredAway !== home && students.some((st) => st.id === desiredAway)
      ? desiredAway
      : students.find((st) => st.id !== home)?.id || '';
  return [home, away];
}

export const LiveMatchArena: React.FC<LiveMatchArenaProps> = ({
  uiStyle,
  currentClass,
  preselectedHomeId,
  preselectedAwayId,
  preselectNonce = 0,
  onChangeMatchPlayers,
  onCompleteMatch,
  lang,
}) => {
  const s = getStrings(lang);
  const students = currentClass?.students || [];
  const [initialHome, initialAway] = resolveDistinctPair(
    students,
    preselectedHomeId,
    preselectedAwayId
  );

  const [mode, setMode] = useState<'1v1' | 'teams'>('1v1');
  const [homeId, setHomeId] = useState<string>(initialHome);
  const [awayId, setAwayId] = useState<string>(initialAway);
  const [homeTeamIds, setHomeTeamIds] = useState<string[]>(() => {
    const mid = Math.ceil(students.length / 2);
    return students.slice(0, mid).map((st) => st.id);
  });
  const [awayTeamIds, setAwayTeamIds] = useState<string[]>(() => {
    const mid = Math.ceil(students.length / 2);
    return students.slice(mid).map((st) => st.id);
  });
  const [homeTeamName, setHomeTeamName] = useState('Team A');
  const [awayTeamName, setAwayTeamName] = useState('Team B');

  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [pointsAwarded, setPointsAwarded] = useState(5);
  const [goalOverlay, setGoalOverlay] = useState<{
    name: string;
    side: 'home' | 'away';
    homeScoreAfter: number;
    awayScoreAfter: number;
    ts: number;
  } | null>(null);
  const goalTimerRef = useRef<number | null>(null);

  const [lineupsIntroTs, setLineupsIntroTs] = useState<number | null>(null);
  const lineupsTimerRef = useRef<number | null>(null);

  // Interactive Winner Announcement Overlay before transitioning to Standings
  const [winnerReveal, setWinnerReveal] = useState<{
    payload: CompleteChallengePayload;
    winnerSide: 'home' | 'away' | 'draw';
    winnerName: string;
    progressChanges: StudentProgressDelta[];
    maxPointsRef: number;
    ts: number;
  } | null>(null);
  const winnerAutoTimerRef = useRef<number | null>(null);

  // Per-team active speaker & turn tracking (Teams mode)
  const [homeActiveSpeakerId, setHomeActiveSpeakerId] = useState<string | null>(null);
  const [awayActiveSpeakerId, setAwayActiveSpeakerId] = useState<string | null>(null);
  const [spunHomePoolIds, setSpunHomePoolIds] = useState<string[]>([]);
  const [spunAwayPoolIds, setSpunAwayPoolIds] = useState<string[]>([]);

  // Inline Spin Wheel Player Picker state
  const [wheelPickerSide, setWheelPickerSide] = useState<'home' | 'away' | null>(null);
  // Freeze rendered slices until the next spin starts so the wheel stays locked on the winning student
  const [frozenWheelIds, setFrozenWheelIds] = useState<string[]>([]);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [wheelIsSpinning, setWheelIsSpinning] = useState(false);
  const [wheelWinnerId, setWheelWinnerId] = useState<string | null>(null);
  const wheelSpinTimerRef = useRef<number | null>(null);
  const wheelTickTimerRef = useRef<number | null>(null);
  const wheelKickTimerRef = useRef<number | null>(null);

  const [timerPreset, setTimerPreset] = useState(60);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Sync when preselected players arrive from Wheel / Standings
  useEffect(() => {
    if (students.length < 2) {
      setHomeId('');
      setAwayId('');
      return;
    }
    const [nextHome, nextAway] = resolveDistinctPair(
      students,
      preselectedHomeId || homeId,
      preselectedAwayId || awayId
    );
    setHomeId(nextHome);
    setAwayId(nextAway);
  }, [preselectedHomeId, preselectedAwayId, preselectNonce, students]);

  useEffect(() => {
    if (preselectNonce > 0) {
      setMode('1v1');
    }
  }, [preselectNonce]);

  // Reset scores/teams when switching classes
  useEffect(() => {
    if (!currentClass) return;
    if (students.length >= 2) {
      const mid = Math.ceil(students.length / 2);
      setHomeTeamIds(students.slice(0, mid).map((st) => st.id));
      setAwayTeamIds(students.slice(mid).map((st) => st.id));
    } else {
      setHomeTeamIds([]);
      setAwayTeamIds([]);
    }
    setHomeScore(0);
    setAwayScore(0);
    setLineupsIntroTs(null);
    setGoalOverlay(null);
    setWheelPickerSide(null);
    setFrozenWheelIds([]);
    setWinnerReveal(null);
    setHomeActiveSpeakerId(null);
    setAwayActiveSpeakerId(null);
    setSpunHomePoolIds([]);
    setSpunAwayPoolIds([]);
  }, [currentClass?.id]);

  useEffect(() => {
    return () => {
      if (lineupsTimerRef.current) window.clearTimeout(lineupsTimerRef.current);
      if (goalTimerRef.current) window.clearTimeout(goalTimerRef.current);
      if (wheelSpinTimerRef.current) window.clearTimeout(wheelSpinTimerRef.current);
      if (wheelTickTimerRef.current) window.clearInterval(wheelTickTimerRef.current);
      if (wheelKickTimerRef.current) window.clearTimeout(wheelKickTimerRef.current);
      if (winnerAutoTimerRef.current) window.clearTimeout(winnerAutoTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          soundEngine.playWhistle();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const homeStudent: Student | undefined = useMemo(
    () => students.find((st) => st.id === homeId),
    [students, homeId]
  );
  const awayStudent: Student | undefined = useMemo(
    () => students.find((st) => st.id === awayId),
    [students, awayId]
  );

  const homeTeamRoster = useMemo(
    () => students.filter((st) => homeTeamIds.includes(st.id)),
    [students, homeTeamIds]
  );
  const awayTeamRoster = useMemo(
    () => students.filter((st) => awayTeamIds.includes(st.id)),
    [students, awayTeamIds]
  );

  const homeActiveSpeaker = useMemo(
    () => homeTeamRoster.find((st) => st.id === homeActiveSpeakerId) || null,
    [homeTeamRoster, homeActiveSpeakerId]
  );
  const awayActiveSpeaker = useMemo(
    () => awayTeamRoster.find((st) => st.id === awayActiveSpeakerId) || null,
    [awayTeamRoster, awayActiveSpeakerId]
  );

  const displayHomeName =
    mode === '1v1' ? homeStudent?.name || s.matchArena.defaultPlayer1 : homeTeamName;
  const displayAwayName =
    mode === '1v1' ? awayStudent?.name || s.matchArena.defaultPlayer2 : awayTeamName;

  const isReady =
    mode === '1v1'
      ? Boolean(homeStudent && awayStudent && homeStudent.id !== awayStudent.id)
      : homeTeamIds.length > 0 && awayTeamIds.length > 0;

  const finishLineupsKickoff = () => {
    if (lineupsTimerRef.current) window.clearTimeout(lineupsTimerRef.current);
    setLineupsIntroTs(null);
    soundEngine.playWhistle();
    if (secondsLeft === 0) setSecondsLeft(timerPreset);
    setTimerRunning(true);
  };

  const handleStartTeamsChallenge = () => {
    if (!isReady) return;
    setTimerRunning(false);
    soundEngine.playBroadcastSting();
    const ts = Date.now();
    setLineupsIntroTs(ts);
    if (lineupsTimerRef.current) window.clearTimeout(lineupsTimerRef.current);
    lineupsTimerRef.current = window.setTimeout(() => {
      setLineupsIntroTs((prev) => {
        if (prev === ts) {
          soundEngine.playWhistle();
          setSecondsLeft((sec) => (sec === 0 ? timerPreset : sec));
          setTimerRunning(true);
          return null;
        }
        return prev;
      });
    }, LINEUPS_INTRO_MS);
  };

  const handleGoal = (side: 'home' | 'away', delta: number) => {
    if (!isReady) return;
    const nextHome = side === 'home' ? Math.max(0, homeScore + delta) : homeScore;
    const nextAway = side === 'away' ? Math.max(0, awayScore + delta) : awayScore;

    setHomeScore(nextHome);
    setAwayScore(nextAway);

    if (delta > 0) {
      soundEngine.playGoalFanfare();
      launchCelebrationConfetti();
      const ts = Date.now();
      setGoalOverlay({
        name: side === 'home' ? displayHomeName : displayAwayName,
        side,
        homeScoreAfter: nextHome,
        awayScoreAfter: nextAway,
        ts,
      });
      if (goalTimerRef.current) window.clearTimeout(goalTimerRef.current);
      goalTimerRef.current = window.setTimeout(() => {
        setGoalOverlay((prev) => (prev?.ts === ts ? null : prev));
      }, 2200);
    } else {
      soundEngine.playPointDown();
    }
  };

  const dismissGoalOverlay = () => {
    if (goalTimerRef.current) window.clearTimeout(goalTimerRef.current);
    setGoalOverlay(null);
  };

  const handleRandomPair = () => {
    if (students.length < 2) return;
    const pool = [...students].sort(() => Math.random() - 0.5);
    if (mode === '1v1') {
      setHomeId(pool[0].id);
      setAwayId(pool[1].id);
      onChangeMatchPlayers?.(pool[0].id, pool[1].id);
    } else {
      const mid = Math.ceil(pool.length / 2);
      setHomeTeamIds(pool.slice(0, mid).map((st) => st.id));
      setAwayTeamIds(pool.slice(mid).map((st) => st.id));
    }
    setHomeScore(0);
    setAwayScore(0);
    setHomeActiveSpeakerId(null);
    setAwayActiveSpeakerId(null);
    setSpunHomePoolIds([]);
    setSpunAwayPoolIds([]);
    soundEngine.playWhistle();
  };

  // Inline Spin Wheel Picker Helpers (Slices frozen per spin so pointer always stays on winner)
  const wheelCandidates = useMemo(() => {
    if (!wheelPickerSide) return [];
    const byId = new Map(students.map((st) => [st.id, st]));
    const resolved = frozenWheelIds
      .map((id) => byId.get(id))
      .filter((st): st is Student => Boolean(st));
    if (resolved.length > 0) return resolved;

    if (mode === 'teams') {
      return wheelPickerSide === 'home' ? homeTeamRoster : awayTeamRoster;
    }
    const excludeId = wheelPickerSide === 'home' ? awayId : homeId;
    const filtered = students.filter((st) => st.id !== excludeId);
    return filtered.length > 0 ? filtered : students;
  }, [
    wheelPickerSide,
    frozenWheelIds,
    mode,
    students,
    homeId,
    awayId,
    homeTeamRoster,
    awayTeamRoster,
  ]);

  const inlineWheelSlices = useMemo(() => {
    if (wheelCandidates.length === 0) return [];
    const count = wheelCandidates.length;
    const radius = 284;
    const cx = 300;
    const cy = 300;
    const sliceAngle = (2 * Math.PI) / count;

    return wheelCandidates.map((student, i) => {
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
  }, [wheelCandidates]);

  const spinInlineWheel = (
    side: 'home' | 'away',
    currentRot: number,
    overrideUsedIds?: string[]
  ) => {
    let candidates: Student[];
    let usedResetNeeded = false;

    if (mode === 'teams') {
      const roster = side === 'home' ? homeTeamRoster : awayTeamRoster;
      const usedSet = new Set(
        overrideUsedIds ?? (side === 'home' ? spunHomePoolIds : spunAwayPoolIds)
      );
      const remaining = roster.filter((st) => !usedSet.has(st.id));
      if (remaining.length > 0) {
        candidates = remaining;
      } else {
        candidates = roster;
        usedResetNeeded = true;
      }
    } else {
      const excludeId = side === 'home' ? awayId : homeId;
      const pool = students.filter((st) => st.id !== excludeId);
      candidates = pool.length > 0 ? pool : students;
    }

    if (candidates.length === 0) return;

    if (wheelSpinTimerRef.current) window.clearTimeout(wheelSpinTimerRef.current);
    if (wheelTickTimerRef.current) window.clearInterval(wheelTickTimerRef.current);
    if (wheelKickTimerRef.current) window.clearTimeout(wheelKickTimerRef.current);

    if (usedResetNeeded) {
      if (side === 'home') setSpunHomePoolIds([]);
      else setSpunAwayPoolIds([]);
    }

    // Lock rendered wheel slices to this spin's exact candidates until the next spin starts
    setFrozenWheelIds(candidates.map((st) => st.id));

    const winnerIdx = Math.floor(Math.random() * candidates.length);
    const winner = candidates[winnerIdx];
    const sliceDeg = 360 / candidates.length;
    const sliceCenterDeg = winnerIdx * sliceDeg + sliceDeg / 2;
    const extraSpins = 360 * 6;
    const currentMod = ((currentRot % 360) + 360) % 360;
    const desiredMod = (360 - (sliceCenterDeg % 360)) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const targetAngle = currentRot + extraSpins + deltaMod;

    setWheelWinnerId(null);
    setWheelIsSpinning(true);

    wheelKickTimerRef.current = window.setTimeout(() => {
      setWheelRotation(targetAngle);
    }, 45);

    let ticks = 0;
    wheelTickTimerRef.current = window.setInterval(() => {
      ticks++;
      if (ticks < 24) soundEngine.playWheelTick();
    }, 155);

    wheelSpinTimerRef.current = window.setTimeout(() => {
      if (wheelTickTimerRef.current) window.clearInterval(wheelTickTimerRef.current);
      setWheelIsSpinning(false);
      setWheelWinnerId(winner.id);
      if (mode === 'teams') {
        if (side === 'home') {
          setHomeActiveSpeakerId(winner.id);
          setSpunHomePoolIds((prev) =>
            prev.includes(winner.id) ? prev : [...prev, winner.id]
          );
        } else {
          setAwayActiveSpeakerId(winner.id);
          setSpunAwayPoolIds((prev) =>
            prev.includes(winner.id) ? prev : [...prev, winner.id]
          );
        }
      } else {
        if (side === 'home') {
          setHomeId(winner.id);
          onChangeMatchPlayers?.(winner.id, awayId);
        } else {
          setAwayId(winner.id);
          onChangeMatchPlayers?.(homeId, winner.id);
        }
      }
      soundEngine.playDrawReveal();
      launchCelebrationConfetti();
    }, 4080);
  };

  const openWheelPicker = (side: 'home' | 'away') => {
    if (mode === 'teams') {
      const roster = side === 'home' ? homeTeamRoster : awayTeamRoster;
      if (roster.length === 0) return;
    } else if (students.length < 2) {
      return;
    }
    setWheelPickerSide(side);
    setWheelRotation(0);
    setWheelWinnerId(null);
    spinInlineWheel(side, 0);
  };

  const resetTeamWheelTurns = (side: 'home' | 'away') => {
    if (side === 'home') {
      setSpunHomePoolIds([]);
      setHomeActiveSpeakerId(null);
    } else {
      setSpunAwayPoolIds([]);
      setAwayActiveSpeakerId(null);
    }
    if (wheelPickerSide === side && !wheelIsSpinning) {
      spinInlineWheel(side, wheelRotation, []);
    }
  };

  const closeWheelPicker = () => {
    if (wheelSpinTimerRef.current) window.clearTimeout(wheelSpinTimerRef.current);
    if (wheelTickTimerRef.current) window.clearInterval(wheelTickTimerRef.current);
    if (wheelKickTimerRef.current) window.clearTimeout(wheelKickTimerRef.current);
    setWheelIsSpinning(false);
    setWheelPickerSide(null);
    setFrozenWheelIds([]);
  };

  const handleResetTimer = (preset = timerPreset) => {
    setTimerRunning(false);
    setTimerPreset(preset);
    setSecondsLeft(preset);
  };

  const handleToggleTimer = () => {
    if (!timerRunning && secondsLeft === 0) setSecondsLeft(timerPreset);
    if (!timerRunning) soundEngine.playWhistle();
    setTimerRunning((r) => !r);
  };

  const finalizeChallenge = (payload: CompleteChallengePayload) => {
    if (winnerAutoTimerRef.current) {
      window.clearTimeout(winnerAutoTimerRef.current);
      winnerAutoTimerRef.current = null;
    }
    setWinnerReveal(null);
    setHomeScore(0);
    setAwayScore(0);
    setTimerRunning(false);
    setSecondsLeft(timerPreset);
    onCompleteMatch(payload);
  };

  const handleFinishChallenge = () => {
    if (!isReady) return;
    setTimerRunning(false);
    if (goalTimerRef.current) {
      window.clearTimeout(goalTimerRef.current);
      setGoalOverlay(null);
    }

    const winnerSide: 'home' | 'away' | 'draw' =
      homeScore > awayScore ? 'home' : awayScore > homeScore ? 'away' : 'draw';
    const winnerName =
      winnerSide === 'home' ? displayHomeName : winnerSide === 'away' ? displayAwayName : '';

    const awarded = Math.max(1, pointsAwarded);
    const homeIds = mode === '1v1' ? [homeId] : homeTeamIds;
    const awayIds = mode === '1v1' ? [awayId] : awayTeamIds;

    // Preview exact before -> after points & ranks for animated winner reveal
    const oldSorted = sortStandings(students);
    const oldRankMap = new Map<string, number>();
    const oldPointsMap = new Map<string, number>();
    oldSorted.forEach((st, idx) => {
      oldRankMap.set(st.id, idx + 1);
      oldPointsMap.set(st.id, st.points);
    });

    const simulatedStudents = students.map((st) => {
      const isHome = homeIds.includes(st.id);
      const isAway = awayIds.includes(st.id);
      if (!isHome && !isAway) return st;
      let bonus = 0;
      if (winnerSide === 'home' && isHome) bonus = awarded;
      else if (winnerSide === 'away' && isAway) bonus = awarded;
      const next: Student = {
        ...st,
        competitionPoints: (st.competitionPoints || 0) + bonus,
      };
      next.points = calculateTotalPoints(next);
      return next;
    });

    const newSorted = sortStandings(simulatedStudents);
    const newRankMap = new Map<string, number>();
    newSorted.forEach((st, idx) => newRankMap.set(st.id, idx + 1));
    const maxPointsRef = newSorted.length > 0 ? Math.max(newSorted[0].points, 1) : 1;

    const progressChanges: StudentProgressDelta[] = simulatedStudents
      .filter((st) => homeIds.includes(st.id) || awayIds.includes(st.id))
      .map((st) => {
        const isHome = homeIds.includes(st.id);
        const oldPoints = oldPointsMap.get(st.id) ?? st.points;
        return {
          studentId: st.id,
          name: st.name,
          side: isHome ? ('home' as const) : ('away' as const),
          oldRank: oldRankMap.get(st.id) ?? 1,
          newRank: newRankMap.get(st.id) ?? 1,
          oldPoints,
          newPoints: st.points,
          pointsDelta: st.points - oldPoints,
        };
      })
      .sort((a, b) => b.pointsDelta - a.pointsDelta || a.newRank - b.newRank);

    const payload: CompleteChallengePayload = {
      mode,
      title: mode === '1v1' ? s.matchArena.mode1v1 : s.matchArena.modeTeams,
      homeIds,
      awayIds,
      homeName: displayHomeName,
      awayName: displayAwayName,
      homeScore,
      awayScore,
      pointsAwarded: awarded,
    };

    if (winnerSide !== 'draw') {
      soundEngine.playDrawReveal();
      launchCelebrationConfetti();
    } else {
      soundEngine.playWhistle();
    }

    const ts = Date.now();
    setWinnerReveal({
      payload,
      winnerSide,
      winnerName,
      progressChanges,
      maxPointsRef,
      ts,
    });

    if (winnerAutoTimerRef.current) window.clearTimeout(winnerAutoTimerRef.current);
    winnerAutoTimerRef.current = window.setTimeout(() => {
      finalizeChallenge(payload);
    }, WINNER_REVEAL_AUTO_MS);
  };

  const toggleStudentTeam = (studentId: string, targetSide: 'home' | 'away') => {
    if (targetSide === 'home') {
      setAwayTeamIds((prev) => prev.filter((id) => id !== studentId));
      setHomeTeamIds((prev) => (prev.includes(studentId) ? prev : [...prev, studentId]));
      if (awayActiveSpeakerId === studentId) setAwayActiveSpeakerId(null);
    } else {
      setHomeTeamIds((prev) => prev.filter((id) => id !== studentId));
      setAwayTeamIds((prev) => (prev.includes(studentId) ? prev : [...prev, studentId]));
      if (homeActiveSpeakerId === studentId) setHomeActiveSpeakerId(null);
    }
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const secStr = (sec % 60).toString().padStart(2, '0');
    return `${m}:${secStr}`;
  };

  const shellShape =
    uiStyle === 'ps5'
      ? 'rounded-3xl'
      : uiStyle === 'classic'
      ? 'rounded-sm border-2'
      : uiStyle === 'command'
      ? 'rounded-lg'
      : 'rounded-lg';
  const btnShape =
    uiStyle === 'ps5' ? 'rounded-full' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-lg';
  const podShape =
    uiStyle === 'ps5' ? 'rounded-3xl' : uiStyle === 'classic' ? 'rounded-sm' : 'rounded-md';

  if (!currentClass || students.length < 2) {
    return (
      <div className={`bg-[var(--bg-surface)] border border-[var(--border-hairline)] ${shellShape} p-12 text-center`}>
        <Trophy className="w-10 h-10 mx-auto mb-3 text-[var(--text-muted)]" />
        <p className="text-base font-bold text-[var(--text-secondary)]">
          {s.matchArena.needTwoStudents}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Mode Switch + Teams Intro + Quick Draw Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className={`flex items-center p-1 ${btnShape} bg-[var(--bg-surface)] border border-[var(--border-hairline)]`}
        >
          <button
            type="button"
            onClick={() => setMode('1v1')}
            className={`h-9 px-4 ${btnShape} text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              mode === '1v1'
                ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{s.matchArena.mode1v1}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('teams')}
            className={`h-9 px-4 ${btnShape} text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'teams'
                ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{s.matchArena.modeTeams}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'teams' && (
            <button
              type="button"
              disabled={!isReady}
              onClick={handleStartTeamsChallenge}
              className={`h-10 px-4 ${btnShape} bg-[var(--accent-solid)] text-[var(--accent-ink)] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform disabled:opacity-40`}
            >
              <Tv className="w-4 h-4" />
              <span>{s.matchArena.startWithLineups}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRandomPair}
            className={`h-10 px-4 ${btnShape} border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer`}
          >
            <Shuffle className="w-4 h-4 text-[var(--epl-emerald)]" />
            <span>{s.matchArena.quickDraw}</span>
          </button>
        </div>
      </div>

      {/* Full-Screen TV Broadcast GOAL! Stinger Transition */}
      <AnimatePresence>
        {goalOverlay && (
          <motion.div
            key={`goal-stinger-${goalOverlay.ts}`}
            onClick={dismissGoalOverlay}
            initial={{
              clipPath: lang === 'ar' ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)',
            }}
            animate={{ clipPath: 'inset(0 0% 0 0%)' }}
            exit={{
              clipPath: lang === 'ar' ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)',
            }}
            transition={{ duration: 0.36, ease: [0.77, 0, 0.175, 1] }}
            className="fixed inset-0 z-50 bg-[var(--broadcast-panel)] tv-goal-diagonal-stripes flex flex-col items-center justify-center overflow-hidden cursor-pointer select-none"
          >
            <div className="pointer-events-none absolute inset-0 tv-scanlines" />
            <div
              className="pointer-events-none absolute inset-0 opacity-30"
              style={{
                background:
                  goalOverlay.side === 'home'
                    ? 'radial-gradient(circle at 50% 45%, var(--broadcast-accent) 0%, transparent 62%)'
                    : 'radial-gradient(circle at 50% 45%, var(--epl-crimson) 0%, transparent 62%)',
              }}
            />

            <motion.div
              initial={{ x: lang === 'ar' ? '120vw' : '-120vw' }}
              animate={{ x: lang === 'ar' ? '-120vw' : '120vw' }}
              transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
              className={`pointer-events-none absolute inset-y-0 w-44 -skew-x-12 ${
                goalOverlay.side === 'home'
                  ? 'bg-[var(--broadcast-accent)]'
                  : 'bg-[var(--epl-crimson)]'
              }`}
            />
            <motion.div
              initial={{ x: lang === 'ar' ? '120vw' : '-120vw' }}
              animate={{ x: lang === 'ar' ? '-120vw' : '120vw' }}
              transition={{ duration: 0.68, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-y-0 w-16 -skew-x-12 bg-white/80"
            />

            <div className="relative z-10 w-full max-w-5xl px-6 flex flex-col items-center text-center gap-6 tv-sheen-once">
              <div className="w-full flex items-center justify-center gap-4 sm:gap-8">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.14, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className={`hidden sm:block h-2 flex-1 origin-right ${
                    goalOverlay.side === 'home'
                      ? 'bg-[var(--broadcast-accent)]'
                      : 'bg-[var(--epl-crimson)]'
                  }`}
                />
                <motion.div
                  dir="ltr"
                  initial={{ scale: 0.45, opacity: 0, skewX: -12 }}
                  animate={{ scale: 1, opacity: 1, skewX: -8 }}
                  transition={{
                    type: 'spring',
                    stiffness: 340,
                    damping: 18,
                    delay: 0.1,
                  }}
                  className={`font-mono-nums italic font-black tracking-tight uppercase leading-none text-7xl sm:text-9xl md:text-[10.5rem] drop-shadow-[0_14px_38px_rgba(0,0,0,0.85)] ${
                    goalOverlay.side === 'home'
                      ? 'text-[var(--broadcast-accent)]'
                      : 'text-[var(--epl-crimson)]'
                  }`}
                >
                  {s.matchArena.goalBanner}
                </motion.div>
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.14, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className={`hidden sm:block h-2 flex-1 origin-left ${
                    goalOverlay.side === 'home'
                      ? 'bg-[var(--broadcast-accent)]'
                      : 'bg-[var(--epl-crimson)]'
                  }`}
                />
              </div>

              <motion.div
                initial={{ y: 28, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.22, duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-stretch overflow-hidden rounded bg-[var(--broadcast-card)] border border-white/25 shadow-[0_24px_64px_rgba(0,0,0,0.75)]"
              >
                <div
                  className={`w-2.5 shrink-0 ${
                    goalOverlay.side === 'home'
                      ? 'bg-[var(--broadcast-accent)]'
                      : 'bg-[var(--epl-crimson)]'
                  }`}
                />
                <div className="flex items-center gap-4 px-6 sm:px-9 py-4">
                  <ClubCrest
                    student={
                      mode === '1v1'
                        ? goalOverlay.side === 'home'
                          ? homeStudent
                          : awayStudent
                        : undefined
                    }
                    label={goalOverlay.name}
                    palette={
                      mode === 'teams'
                        ? CLUB_PALETTES[goalOverlay.side === 'home' ? 0 : 1]
                        : undefined
                    }
                    size="lg"
                  />
                  <span className="font-display text-3xl sm:text-5xl font-black text-white">
                    {goalOverlay.name}
                  </span>
                </div>
              </motion.div>

              <motion.div
                initial={{ y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.32, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-stretch overflow-hidden rounded bg-black/80 border border-white/20 text-white shadow-xl"
              >
                <div className="w-1.5 bg-[var(--broadcast-accent)]" />
                <div className="px-4 py-2 font-display font-black text-sm sm:text-lg flex items-center max-w-[160px] truncate">
                  {displayHomeName}
                </div>
                <div
                  className={`px-4 py-2 font-mono-nums font-black text-xl sm:text-2xl flex items-center ${
                    goalOverlay.side === 'home'
                      ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                      : 'bg-[var(--broadcast-wing)] text-white'
                  }`}
                >
                  {goalOverlay.homeScoreAfter}
                </div>
                <div className="px-2 py-2 font-mono-nums font-black text-lg bg-[var(--broadcast-header)] text-white/60 flex items-center">
                  -
                </div>
                <div
                  className={`px-4 py-2 font-mono-nums font-black text-xl sm:text-2xl flex items-center ${
                    goalOverlay.side === 'away'
                      ? 'bg-[var(--epl-crimson)] text-white'
                      : 'bg-[var(--broadcast-wing)] text-white'
                  }`}
                >
                  {goalOverlay.awayScoreAfter}
                </div>
                <div className="px-4 py-2 font-display font-black text-sm sm:text-lg flex items-center max-w-[160px] truncate">
                  {displayAwayName}
                </div>
                <div className="w-1.5 bg-[var(--epl-crimson)]" />
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Winner Announcement Overlay -> Auto-navigates to Standings & Progress */}
      <AnimatePresence>
        {winnerReveal && (
          <motion.div
            key={`winner-reveal-${winnerReveal.ts}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[55] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 overflow-y-auto"
          >
            <motion.section
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="relative my-auto w-full max-w-4xl overflow-hidden rounded-xl bg-[var(--broadcast-panel)] text-white border-2 border-[var(--broadcast-accent)] shadow-[0_32px_100px_rgba(0,0,0,0.9)]"
            >
              <div className="bg-[var(--broadcast-header)] border-b border-white/15 px-6 py-3 flex items-center justify-between">
                <span className="font-display text-sm sm:text-base font-black text-[var(--broadcast-accent)]">
                  {s.matchArena.winnerBannerKicker}
                </span>
                <button
                  type="button"
                  onClick={() => finalizeChallenge(winnerReveal.payload)}
                  aria-label={s.modals.closeAria}
                  className="text-white/75 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-5 sm:px-8 py-6 sm:py-8 text-center space-y-5 max-h-[82vh] overflow-y-auto">
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <motion.div
                    initial={{ scale: 0.55 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 18 }}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] flex items-center justify-center shadow-2xl shrink-0"
                  >
                    <Trophy className="w-9 h-9 sm:w-11 sm:h-11" />
                  </motion.div>

                  <div className="space-y-1 text-center sm:text-start">
                    <h2 className="font-display text-3xl sm:text-5xl font-black text-white leading-tight">
                      {winnerReveal.winnerSide === 'draw'
                        ? s.matchArena.drawBannerTitle
                        : s.matchArena.winnerBannerTitle(winnerReveal.winnerName)}
                    </h2>
                    {winnerReveal.winnerSide !== 'draw' && (
                      <div className="font-display text-base sm:text-xl font-black text-[var(--broadcast-accent)]">
                        {s.matchArena.awardedNotice(winnerReveal.payload.pointsAwarded)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Final Score Summary */}
                <div className="inline-flex items-stretch overflow-hidden rounded-lg bg-black/75 border border-white/20">
                  <div className="px-4 py-2.5 font-display font-black text-base sm:text-lg flex items-center">
                    {winnerReveal.payload.homeName}
                  </div>
                  <div
                    className={`px-4 py-2.5 font-mono-nums font-black text-2xl sm:text-3xl flex items-center ${
                      winnerReveal.winnerSide === 'home'
                        ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                        : 'bg-[var(--broadcast-wing)] text-white'
                    }`}
                  >
                    {winnerReveal.payload.homeScore}
                  </div>
                  <div className="px-2 py-2.5 font-mono-nums font-black text-xl bg-[var(--broadcast-header)] text-white/60 flex items-center">
                    -
                  </div>
                  <div
                    className={`px-4 py-2.5 font-mono-nums font-black text-2xl sm:text-3xl flex items-center ${
                      winnerReveal.winnerSide === 'away'
                        ? 'bg-[var(--epl-crimson)] text-white'
                        : 'bg-[var(--broadcast-wing)] text-white'
                    }`}
                  >
                    {winnerReveal.payload.awayScore}
                  </div>
                  <div className="px-4 py-2.5 font-display font-black text-base sm:text-lg flex items-center">
                    {winnerReveal.payload.awayName}
                  </div>
                </div>

                {/* Animated Before -> After Breakdown per Student */}
                {winnerReveal.progressChanges.length > 0 && (
                  <div className="text-start space-y-2.5 pt-1">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="font-display text-xs sm:text-sm font-black text-[var(--broadcast-accent)]">
                        {winnerReveal.winnerSide === 'draw'
                          ? s.matchArena.noPointsChangeDraw
                          : s.matchArena.matchProgressBreakdownTitle}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {winnerReveal.progressChanges
                        .filter((entry) =>
                          winnerReveal.winnerSide === 'draw' ? true : entry.pointsDelta > 0
                        )
                        .map((entry, idx) => (
                          <AnimatedPointsChangeCard
                            key={entry.studentId}
                            entry={entry}
                            student={students.find((st) => st.id === entry.studentId)}
                            maxPointsRef={winnerReveal.maxPointsRef}
                            delayMs={180 + idx * 140}
                            uiStyle={uiStyle}
                            lang={lang}
                          />
                        ))}
                    </div>
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => finalizeChallenge(winnerReveal.payload)}
                    className="h-12 sm:h-13 px-7 rounded-lg bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] font-display font-black text-base sm:text-lg inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform shadow-xl"
                  >
                    <span>{s.matchArena.goToStandingsProgress}</span>
                  </button>
                </div>
              </div>

              <div className="h-2 w-full bg-white/10 overflow-hidden">
                <motion.div
                  key={`winner-bar-${winnerReveal.ts}`}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: WINNER_REVEAL_AUTO_MS / 1000, ease: 'linear' }}
                  className={`h-full w-full bg-[var(--broadcast-accent)] ${
                    lang === 'ar' ? 'origin-right' : 'origin-left'
                  }`}
                />
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TV Teams Lineups Intro Overlay */}
      <AnimatePresence>
        {lineupsIntroTs && (
          <motion.div
            key={`lineups-${lineupsIntroTs}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 overflow-y-auto"
          >
            <motion.section
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
              className="relative my-auto w-full max-w-6xl max-h-[92vh] overflow-y-auto rounded-lg bg-[var(--broadcast-panel)] text-white border-2 border-white/25 shadow-[0_32px_100px_rgba(0,0,0,0.9)]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 1200 600"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
              >
                <line x1="600" y1="0" x2="600" y2="600" stroke="var(--broadcast-accent)" strokeWidth="2" />
                <circle cx="600" cy="300" r="120" fill="none" stroke="var(--broadcast-accent)" strokeWidth="2" />
              </svg>

              <div className="relative z-10 flex items-stretch justify-between bg-[var(--broadcast-header)] border-b border-white/15">
                <div className="flex items-center min-w-0">
                  <div className="tv-wing-start bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] ps-5 pe-8 py-3 font-display font-black text-sm sm:text-lg whitespace-nowrap">
                    {s.matchArena.lineupsTitle}
                  </div>
                  <span className="hidden sm:inline px-4 text-xs sm:text-sm font-extrabold text-white/75">
                    {s.matchArena.lineupsBadge}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setLineupsIntroTs(null)}
                  aria-label={s.matchArena.skipIntro}
                  className="px-4 inline-flex items-center gap-1.5 text-xs font-bold text-white/80 hover:text-white cursor-pointer"
                >
                  <span>{s.matchArena.skipIntro}</span>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative z-10 px-6 sm:px-10 py-6 border-b border-white/10 bg-black/35 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8 text-center">
                <motion.div
                  initial={{ x: lang === 'ar' ? 40 : -40, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.15, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-center gap-3"
                >
                  <ClubCrest label={homeTeamName} palette={CLUB_PALETTES[0]} size="lg" />
                  <div className="text-start">
                    <h2 className="font-display text-3xl sm:text-5xl font-black text-[var(--broadcast-accent)] leading-none">
                      {homeTeamName}
                    </h2>
                    <div className="text-xs sm:text-sm font-bold text-white/70 mt-1">
                      {s.matchArena.playersCount(homeTeamRoster.length)}
                    </div>
                  </div>
                </motion.div>

                <span className="font-mono-nums text-2xl sm:text-4xl font-black px-4 py-1.5 rounded bg-[var(--broadcast-wing)] border border-white/20 text-white">
                  VS
                </span>

                <motion.div
                  initial={{ x: lang === 'ar' ? -40 : 40, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.15, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-center gap-3"
                >
                  <div className="text-end">
                    <h2 className="font-display text-3xl sm:text-5xl font-black text-[var(--epl-crimson)] leading-none">
                      {awayTeamName}
                    </h2>
                    <div className="text-xs sm:text-sm font-bold text-white/70 mt-1">
                      {s.matchArena.playersCount(awayTeamRoster.length)}
                    </div>
                  </div>
                  <ClubCrest label={awayTeamName} palette={CLUB_PALETTES[1]} size="lg" />
                </motion.div>
              </div>

              <div className="relative z-10 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="font-display text-lg font-black text-[var(--broadcast-accent)]">
                      {homeTeamName}
                    </span>
                    <span className="font-mono-nums text-xs font-bold text-white/60">
                      {s.matchArena.playersCount(homeTeamRoster.length)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {homeTeamRoster.map((player, idx) => (
                      <motion.div
                        key={player.id}
                        initial={{ x: lang === 'ar' ? 28 : -28, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        transition={{
                          delay: 0.28 + idx * 0.08,
                          duration: 0.3,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="flex items-stretch overflow-hidden rounded bg-[var(--broadcast-card)]/95 border border-[var(--broadcast-accent)]/40"
                      >
                        <div className="tv-wing-start w-12 bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] flex items-center justify-center font-mono-nums text-lg font-black shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <ClubCrest student={player} size="sm" />
                            <span className="font-display font-black text-base sm:text-lg truncate">
                              {player.name}
                            </span>
                          </div>
                          <span className="font-mono-nums text-sm font-black text-[var(--broadcast-accent)] shrink-0">
                            {player.points}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="font-display text-lg font-black text-[var(--epl-crimson)]">
                      {awayTeamName}
                    </span>
                    <span className="font-mono-nums text-xs font-bold text-white/60">
                      {s.matchArena.playersCount(awayTeamRoster.length)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {awayTeamRoster.map((player, idx) => (
                      <motion.div
                        key={player.id}
                        initial={{ x: lang === 'ar' ? -28 : 28, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        transition={{
                          delay: 0.28 + idx * 0.08,
                          duration: 0.3,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="flex items-stretch overflow-hidden rounded bg-[var(--broadcast-card)]/95 border border-[var(--epl-crimson)]/45"
                      >
                        <div className="tv-wing-start w-12 bg-[var(--epl-crimson)] text-white flex items-center justify-center font-mono-nums text-lg font-black shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <ClubCrest student={player} size="sm" />
                            <span className="font-display font-black text-base sm:text-lg truncate">
                              {player.name}
                            </span>
                          </div>
                          <span className="font-mono-nums text-sm font-black text-[var(--epl-crimson)] shrink-0">
                            {player.points}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="relative z-10 px-6 py-4 bg-black/50 border-t border-white/15 flex items-center justify-center">
                <button
                  type="button"
                  onClick={finishLineupsKickoff}
                  className="h-12 px-8 rounded bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] font-display font-black text-lg inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{s.matchArena.kickoffNow}</span>
                </button>
              </div>

              <div className="h-1.5 w-full bg-white/10 overflow-hidden">
                <motion.div
                  key={`lineups-bar-${lineupsIntroTs}`}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: LINEUPS_INTRO_MS / 1000, ease: 'linear' }}
                  className={`h-full w-full bg-[var(--broadcast-accent)] ${
                    lang === 'ar' ? 'origin-right' : 'origin-left'
                  }`}
                />
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Authentic Scoreboard Arena (Adapts Geometry per UI Style) */}
      <section
        className={`relative overflow-hidden ${shellShape} tv-arena-backdrop text-white border border-white/20 shadow-[0_24px_70px_rgba(0,0,0,0.55)]`}
        style={{ boxShadow: 'var(--card-glow)' }}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[var(--broadcast-accent)] via-[var(--broadcast-wing)] to-[var(--epl-crimson)]" />
        <div className="pointer-events-none absolute inset-0 tv-scanlines" />

        <svg
          aria-hidden="true"
          viewBox="0 0 1200 500"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-25"
        >
          <line x1="600" y1="0" x2="600" y2="500" stroke="var(--broadcast-accent)" strokeOpacity="0.28" strokeWidth="2" />
          <circle
            cx="600"
            cy="250"
            r="125"
            fill="none"
            stroke="var(--broadcast-accent)"
            strokeOpacity="0.28"
            strokeWidth="2"
          />
          <circle cx="600" cy="250" r="5" fill="var(--broadcast-accent)" fillOpacity="0.4" />
        </svg>

        {/* Top Broadcast Scorebug Strip */}
        <div className="relative z-10 bg-[var(--broadcast-header)]/95 border-b border-white/15 flex flex-wrap items-stretch justify-between gap-3 pe-4 sm:pe-6">
          <div className="flex items-stretch">
            <div className="tv-wing-start bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] ps-5 pe-8 py-2.5 font-display font-black text-sm sm:text-base flex items-center gap-2">
              <span className="bg-[var(--epl-crimson)] text-white font-mono-nums text-[10px] font-black px-2 py-0.5 rounded-sm tracking-wider">
                LIVE
              </span>
              <span>{s.matchArena.liveTitle}</span>
            </div>
          </div>

          <div className="hidden md:flex items-stretch my-1.5 rounded overflow-hidden bg-black/80 border border-white/15 shadow-inner">
            <div className="w-1.5 bg-[var(--broadcast-accent)]" />
            <span className="px-3 flex items-center font-display font-black text-xs text-white/90 max-w-[140px] truncate">
              {displayHomeName}
            </span>
            <span className="px-3 flex items-center bg-[var(--broadcast-wing)] font-mono-nums font-black text-base text-[var(--broadcast-accent)]">
              {homeScore}
            </span>
            <span className="px-1.5 flex items-center bg-[var(--broadcast-bar)] font-mono-nums font-black text-xs text-white/50">
              -
            </span>
            <span className="px-3 flex items-center bg-[var(--broadcast-wing)] font-mono-nums font-black text-base text-[var(--epl-crimson)]">
              {awayScore}
            </span>
            <span className="px-3 flex items-center font-display font-black text-xs text-white/90 max-w-[140px] truncate">
              {displayAwayName}
            </span>
            <div className="w-1.5 bg-[var(--epl-crimson)]" />
          </div>

          <div className="flex items-center gap-1.5 py-2">
            {[30, 60, 120].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleResetTimer(preset)}
                className={`h-8 px-2.5 rounded font-mono-nums text-xs font-black cursor-pointer transition-colors ${
                  timerPreset === preset
                    ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                    : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {preset < 60 ? `${preset}s` : `${preset / 60}m`}
              </button>
            ))}
          </div>
        </div>

        {/* Main Broadcast Scoreboard Wings + Center Clock Module */}
        <div className="relative z-10 px-4 sm:px-8 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 items-center gap-5">
          {/* Home Broadcast Wing */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className={`relative overflow-hidden ${podShape} bg-[var(--broadcast-card)]/90 border border-white/20 shadow-[0_18px_45px_rgba(0,0,0,0.5)]`}>
              <div className="h-1.5 w-full bg-[var(--broadcast-accent)]" />
              <div className="flex items-stretch justify-between">
                <div className="flex-1 min-w-0 p-4 sm:p-5 flex items-center gap-3.5">
                  <ClubCrest
                    student={mode === '1v1' ? homeStudent : undefined}
                    label={displayHomeName}
                    palette={mode === 'teams' ? CLUB_PALETTES[0] : undefined}
                    size="xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-2xl sm:text-3xl font-black text-white leading-tight truncate">
                        {displayHomeName}
                      </h2>
                      <button
                        type="button"
                        disabled={mode === 'teams' && homeTeamRoster.length === 0}
                        onClick={() => openWheelPicker('home')}
                        title={
                          mode === 'teams'
                            ? s.matchArena.spinHomeTeamWheel
                            : s.matchArena.pickByWheel
                        }
                        aria-label={
                          mode === 'teams'
                            ? s.matchArena.spinHomeTeamWheel
                            : `${s.matchArena.playerOneLabel} - ${s.matchArena.pickByWheel}`
                        }
                        className="h-8 px-2.5 rounded bg-white/10 hover:bg-[var(--broadcast-accent)] hover:text-[var(--broadcast-accent-ink)] text-[var(--broadcast-accent)] text-xs font-black inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors disabled:opacity-35"
                      >
                        <Dices className="w-3.5 h-3.5" />
                        {mode === 'teams' && (
                          <span className="hidden sm:inline">{s.matchArena.spinTeamWheel}</span>
                        )}
                      </button>
                    </div>
                    {mode === 'teams' && homeTeamRoster.length > 0 && (
                      <div className="mt-1 space-y-1">
                        {homeActiveSpeaker ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[var(--broadcast-accent)]/20 border border-[var(--broadcast-accent)]/60 text-[var(--broadcast-accent)] text-xs font-black">
                            <ClubCrest student={homeActiveSpeaker} size="sm" />
                            <span>
                              {s.matchArena.activeAnswerer}: {homeActiveSpeaker.name}
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs font-bold text-[var(--broadcast-accent)]/85 truncate">
                            {homeTeamRoster.map((p) => p.name).join(' · ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="w-24 sm:w-32 shrink-0 bg-black/80 border-s border-white/15 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-y-0 end-0 w-1.5 bg-[var(--broadcast-accent)]" />
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={`home-digit-${homeScore}`}
                      initial={{ y: -36, opacity: 0, scale: 0.9 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: 36, opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      className="font-mono-nums text-6xl sm:text-7xl font-black text-white leading-none"
                    >
                      {homeScore}
                    </motion.span>
                  </AnimatePresence>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!isReady}
                onClick={() => handleGoal('home', 1)}
                className={`flex-1 h-14 px-6 ${btnShape} bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] font-display font-black text-xl inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform disabled:opacity-40 shadow-lg`}
              >
                <Plus className="w-6 h-6 stroke-[3]" />
                <span>{s.matchArena.goalButton}</span>
              </button>
              <button
                type="button"
                disabled={!isReady || homeScore === 0}
                onClick={() => handleGoal('home', -1)}
                className={`h-14 w-14 ${btnShape} bg-white/10 text-white hover:bg-white/20 border border-white/15 inline-flex items-center justify-center cursor-pointer disabled:opacity-30`}
              >
                <Minus className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Studio Clock & VS Hub */}
          <div className="lg:col-span-2 flex flex-col items-center justify-center gap-3 py-2">
            <div
              className={`w-full max-w-[220px] ${
                uiStyle === 'ps5' ? 'rounded-3xl' : uiStyle === 'classic' ? 'rounded-sm border-2' : 'rounded-md border'
              } bg-[var(--broadcast-header)]/95 border-white/20 px-4 py-4 flex flex-col items-center gap-2.5 shadow-2xl`}
            >
              <span className="font-mono-nums text-xs font-black tracking-widest text-white/60 uppercase">
                VS
              </span>
              <span
                className={`font-mono-nums text-4xl font-black tracking-tight leading-none ${
                  secondsLeft <= 10 && secondsLeft > 0
                    ? 'text-[var(--epl-crimson)]'
                    : 'text-[var(--broadcast-accent)]'
                }`}
              >
                {formatClock(secondsLeft)}
              </span>
              <div className="flex items-center gap-1.5 w-full">
                <button
                  type="button"
                  onClick={handleToggleTimer}
                  className="flex-1 h-9 px-3 rounded bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] font-black text-xs inline-flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform"
                >
                  {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{timerRunning ? s.matchArena.pause : s.matchArena.timer}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleResetTimer(timerPreset)}
                  aria-label={s.matchArena.resetTimerAria}
                  className="h-9 w-9 rounded bg-white/10 text-white hover:bg-white/20 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Away Broadcast Wing */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className={`relative overflow-hidden ${podShape} bg-[var(--broadcast-card)]/90 border border-white/20 shadow-[0_18px_45px_rgba(0,0,0,0.5)]`}>
              <div className="h-1.5 w-full bg-[var(--epl-crimson)]" />
              <div className="flex items-stretch justify-between">
                <div className="w-24 sm:w-32 shrink-0 bg-black/80 border-e border-white/15 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-y-0 start-0 w-1.5 bg-[var(--epl-crimson)]" />
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={`away-digit-${awayScore}`}
                      initial={{ y: -36, opacity: 0, scale: 0.9 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: 36, opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      className="font-mono-nums text-6xl sm:text-7xl font-black text-white leading-none"
                    >
                      {awayScore}
                    </motion.span>
                  </AnimatePresence>
                </div>

                <div className="flex-1 min-w-0 p-4 sm:p-5 flex items-center justify-end gap-3.5 text-end">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={mode === 'teams' && awayTeamRoster.length === 0}
                        onClick={() => openWheelPicker('away')}
                        title={
                          mode === 'teams'
                            ? s.matchArena.spinAwayTeamWheel
                            : s.matchArena.pickByWheel
                        }
                        aria-label={
                          mode === 'teams'
                            ? s.matchArena.spinAwayTeamWheel
                            : `${s.matchArena.playerTwoLabel} - ${s.matchArena.pickByWheel}`
                        }
                        className="h-8 px-2.5 rounded bg-white/10 hover:bg-[var(--epl-crimson)] hover:text-white text-[var(--epl-crimson)] text-xs font-black inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors disabled:opacity-35"
                      >
                        <Dices className="w-3.5 h-3.5" />
                        {mode === 'teams' && (
                          <span className="hidden sm:inline">{s.matchArena.spinTeamWheel}</span>
                        )}
                      </button>
                      <h2 className="font-display text-2xl sm:text-3xl font-black text-white leading-tight truncate">
                        {displayAwayName}
                      </h2>
                    </div>
                    {mode === 'teams' && awayTeamRoster.length > 0 && (
                      <div className="mt-1 flex justify-end">
                        {awayActiveSpeaker ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[var(--epl-crimson)]/25 border border-[var(--epl-crimson)]/60 text-white text-xs font-black">
                            <span>
                              {s.matchArena.activeAnswerer}: {awayActiveSpeaker.name}
                            </span>
                            <ClubCrest student={awayActiveSpeaker} size="sm" />
                          </div>
                        ) : (
                          <p className="text-xs font-bold text-[var(--epl-crimson)]/90 truncate">
                            {awayTeamRoster.map((p) => p.name).join(' · ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <ClubCrest
                    student={mode === '1v1' ? awayStudent : undefined}
                    label={displayAwayName}
                    palette={mode === 'teams' ? CLUB_PALETTES[1] : undefined}
                    size="xl"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!isReady}
                onClick={() => handleGoal('away', 1)}
                className={`flex-1 h-14 px-6 ${btnShape} bg-[var(--epl-crimson)] text-white font-display font-black text-xl inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform disabled:opacity-40 shadow-lg`}
              >
                <Plus className="w-6 h-6 stroke-[3]" />
                <span>{s.matchArena.goalButton}</span>
              </button>
              <button
                type="button"
                disabled={!isReady || awayScore === 0}
                onClick={() => handleGoal('away', -1)}
                className={`h-14 w-14 ${btnShape} bg-white/10 text-white hover:bg-white/20 border border-white/15 inline-flex items-center justify-center cursor-pointer disabled:opacity-30`}
              >
                <Minus className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="relative z-10 bg-black/55 border-t border-white/15 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white/75">{s.matchArena.winnerPointsLabel}</span>
            {[3, 5, 10].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setPointsAwarded(val)}
                className={`h-9 px-3.5 rounded font-mono-nums text-xs font-black cursor-pointer ${
                  pointsAwarded === val
                    ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                    : 'bg-white/10 text-white'
                }`}
              >
                +{val}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!isReady}
            onClick={handleFinishChallenge}
            className={`h-12 px-6 ${btnShape} bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)] font-display font-black text-base inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform disabled:opacity-40`}
          >
            <Flag className="w-4 h-4" />
            <span>{s.matchArena.finishMatch}</span>
          </button>
        </div>
      </section>

      {/* Competitor Selectors + Direct Spin Wheel Picker Buttons */}
      {mode === '1v1' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center gap-2">
            <select
              aria-label={s.matchArena.playerOneLabel}
              value={homeId}
              onChange={(e) => {
                const nextHome = e.target.value;
                setHomeId(nextHome);
                onChangeMatchPlayers?.(nextHome, awayId);
              }}
              className={`flex-1 min-w-0 h-12 px-4 ${btnShape} bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm font-bold text-[var(--text-primary)]`}
            >
              {students.map((st) => (
                <option key={st.id} value={st.id} disabled={st.id === awayId}>
                  {st.name} ({st.points})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => openWheelPicker('home')}
              className={`h-12 px-4 ${btnShape} bg-[var(--accent-solid)] text-[var(--accent-ink)] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform`}
            >
              <Dices className="w-4 h-4" />
              <span>{s.matchArena.pickByWheel}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label={s.matchArena.playerTwoLabel}
              value={awayId}
              onChange={(e) => {
                const nextAway = e.target.value;
                setAwayId(nextAway);
                onChangeMatchPlayers?.(homeId, nextAway);
              }}
              className={`flex-1 min-w-0 h-12 px-4 ${btnShape} bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm font-bold text-[var(--text-primary)]`}
            >
              {students.map((st) => (
                <option key={st.id} value={st.id} disabled={st.id === homeId}>
                  {st.name} ({st.points})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => openWheelPicker('away')}
              className={`h-12 px-4 ${btnShape} bg-[var(--epl-crimson)] text-white text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform`}
            >
              <Dices className="w-4 h-4" />
              <span>{s.matchArena.pickByWheel}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className={`bg-[var(--bg-surface)] border border-[var(--border-hairline)] ${podShape} p-4 space-y-3`}>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={homeTeamName}
                onChange={(e) => setHomeTeamName(e.target.value)}
                className="flex-1 min-w-0 h-10 px-3 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-bold text-sm"
              />
              <button
                type="button"
                disabled={homeTeamRoster.length === 0}
                onClick={() => openWheelPicker('home')}
                className={`h-10 px-3.5 ${btnShape} bg-[var(--accent-solid)] text-[var(--accent-ink)] text-xs font-black inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform disabled:opacity-40`}
              >
                <Dices className="w-4 h-4" />
                <span>{s.matchArena.spinTeamWheel}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {students.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleStudentTeam(st.id, 'home')}
                  className={`h-8 px-3 ${btnShape} text-xs font-bold cursor-pointer ${
                    homeTeamIds.includes(st.id)
                      ? st.id === homeActiveSpeakerId
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-ink)] ring-2 ring-white/80'
                        : 'bg-[var(--accent-solid)] text-[var(--accent-ink)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {st.name}
                </button>
              ))}
            </div>
          </div>

          <div className={`bg-[var(--bg-surface)] border border-[var(--border-hairline)] ${podShape} p-4 space-y-3`}>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={awayTeamName}
                onChange={(e) => setAwayTeamName(e.target.value)}
                className="flex-1 min-w-0 h-10 px-3 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-bold text-sm"
              />
              <button
                type="button"
                disabled={awayTeamRoster.length === 0}
                onClick={() => openWheelPicker('away')}
                className={`h-10 px-3.5 ${btnShape} bg-[var(--epl-crimson)] text-white text-xs font-black inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform disabled:opacity-40`}
              >
                <Dices className="w-4 h-4" />
                <span>{s.matchArena.spinTeamWheel}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {students.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleStudentTeam(st.id, 'away')}
                  className={`h-8 px-3 ${btnShape} text-xs font-bold cursor-pointer ${
                    awayTeamIds.includes(st.id)
                      ? st.id === awayActiveSpeakerId
                        ? 'bg-[var(--epl-crimson)] text-white ring-2 ring-white/80'
                        : 'bg-[var(--epl-crimson)] text-white'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {st.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Inline TV Spin-Wheel Picker Modal */}
      <AnimatePresence>
        {wheelPickerSide && (
          <motion.div
            key="arena-wheel-picker"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={closeWheelPicker}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 overflow-y-auto"
          >
            <motion.section
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="relative my-auto w-full max-w-4xl overflow-hidden rounded-lg bg-[var(--broadcast-panel)] text-white border-2 border-white/25 shadow-[0_32px_100px_rgba(0,0,0,0.9)]"
            >
              <div className="flex items-stretch justify-between bg-[var(--broadcast-header)] border-b border-white/15">
                <div
                  className={`tv-wing-start ps-5 pe-8 py-3 font-display font-black text-base sm:text-lg flex items-center gap-2 ${
                    wheelPickerSide === 'home'
                      ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                      : 'bg-[var(--epl-crimson)] text-white'
                  }`}
                >
                  <Dices className="w-5 h-5 shrink-0" />
                  <span>
                    {mode === 'teams'
                      ? wheelPickerSide === 'home'
                        ? `${s.matchArena.spinTeamWheel} · ${homeTeamName}`
                        : `${s.matchArena.spinTeamWheel} · ${awayTeamName}`
                      : wheelPickerSide === 'home'
                      ? s.matchArena.wheelDraftHome
                      : s.matchArena.wheelDraftAway}
                  </span>
                </div>

                <div className="flex items-center gap-2 pe-2">
                  {mode === 'teams' && (
                    <span className="hidden sm:inline text-xs font-bold text-white/70 px-2">
                      {(() => {
                        const roster = wheelPickerSide === 'home' ? homeTeamRoster : awayTeamRoster;
                        const used = new Set(
                          wheelPickerSide === 'home' ? spunHomePoolIds : spunAwayPoolIds
                        );
                        const rem = roster.filter((st) => !used.has(st.id)).length;
                        return s.matchArena.remainingInTeam(rem, roster.length);
                      })()}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={closeWheelPicker}
                    aria-label={s.modals.closeAria}
                    className="px-3 inline-flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-6 space-y-5">
                <div className="relative w-full h-[300px] sm:h-[360px] overflow-hidden rounded-lg bg-[var(--broadcast-panel)] border border-white/15 shadow-inner">
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-20"
                    style={{
                      background:
                        'radial-gradient(ellipse 60% 100% at 50% 0%, var(--broadcast-accent) 0%, transparent 75%)',
                    }}
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
                  >
                    <svg width="46" height="44" viewBox="0 0 46 44">
                      <polygon
                        points="23,42 4,4 42,4"
                        fill={wheelPickerSide === 'home' ? 'var(--broadcast-accent)' : 'var(--epl-crimson)'}
                        stroke="#ffffff"
                        strokeWidth="3"
                        strokeLinejoin="round"
                      />
                      <circle cx="23" cy="11" r="4" fill="var(--broadcast-accent-ink)" />
                    </svg>
                  </div>

                  <div className="absolute top-8 left-1/2 -translate-x-1/2 w-[660px] sm:w-[800px] aspect-square pointer-events-none">
                    <svg
                      viewBox="0 0 600 600"
                      className="w-full h-full drop-shadow-[0_18px_50px_rgba(0,0,0,0.8)]"
                      style={{
                        transformOrigin: '50% 50%',
                        transform: `rotate(${wheelRotation}deg)`,
                        transition: wheelIsSpinning
                          ? 'transform 3.9s cubic-bezier(0.12, 0.85, 0.18, 1)'
                          : 'none',
                      }}
                    >
                      <circle
                        cx="300"
                        cy="300"
                        r="293"
                        fill="var(--broadcast-panel)"
                        stroke={wheelPickerSide === 'home' ? 'var(--broadcast-accent)' : 'var(--epl-crimson)'}
                        strokeWidth="6"
                      />
                      {inlineWheelSlices.map((slice) => (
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
                              wheelCandidates.length > 16
                                ? '16'
                                : wheelCandidates.length > 10
                                ? '19'
                                : '22'
                            }
                            fontWeight="900"
                            textAnchor="middle"
                            dominantBaseline="middle"
                            transform={`rotate(${slice.deg}, ${slice.tx}, ${slice.ty})`}
                          >
                            {slice.student.name}
                          </text>
                          <circle
                            cx={slice.pegX}
                            cy={slice.pegY}
                            r="4.5"
                            fill="#ffffff"
                            stroke="#14061f"
                            strokeWidth="1.5"
                          />
                        </g>
                      ))}
                      <circle
                        cx="300"
                        cy="300"
                        r="34"
                        fill="var(--broadcast-wing)"
                        stroke={wheelPickerSide === 'home' ? 'var(--broadcast-accent)' : 'var(--epl-crimson)'}
                        strokeWidth="5"
                      />
                    </svg>
                  </div>

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[var(--broadcast-panel)] via-[var(--broadcast-panel)]/65 to-transparent z-10" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 bg-black/45 border border-white/15 rounded-lg px-5 py-4">
                  {wheelWinnerId ? (
                    (() => {
                      const picked = students.find((st) => st.id === wheelWinnerId);
                      return picked ? (
                        <motion.div
                          initial={{ scale: 0.9, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="flex items-center gap-3.5 min-w-0"
                        >
                          <ClubCrest student={picked} size="md" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white/65">
                              {mode === 'teams'
                                ? `${s.matchArena.activeAnswerer} · ${
                                    wheelPickerSide === 'home' ? homeTeamName : awayTeamName
                                  }`
                                : wheelPickerSide === 'home'
                                ? s.matchArena.playerOneLabel
                                : s.matchArena.playerTwoLabel}
                            </div>
                            <div className="font-display text-2xl sm:text-3xl font-black text-white truncate">
                              {picked.name}
                            </div>
                          </div>
                        </motion.div>
                      ) : null;
                    })()
                  ) : (
                    <div className="font-display text-lg font-black text-white/80">
                      {s.randomDraw.spinning}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 ms-auto">
                    {mode === 'teams' && (
                      <button
                        type="button"
                        disabled={wheelIsSpinning}
                        onClick={() => resetTeamWheelTurns(wheelPickerSide)}
                        className="h-11 px-3.5 rounded bg-white/10 hover:bg-white/20 text-white/85 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{s.matchArena.resetTeamTurns}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={wheelIsSpinning}
                      onClick={() => spinInlineWheel(wheelPickerSide, wheelRotation)}
                      className="h-11 px-5 rounded bg-white/10 hover:bg-white/20 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Dices className="w-4 h-4" />
                      <span>{s.matchArena.spinAgain}</span>
                    </button>
                    <button
                      type="button"
                      onClick={closeWheelPicker}
                      className={`h-11 px-6 rounded font-display font-black text-sm cursor-pointer active:scale-95 transition-transform ${
                        wheelPickerSide === 'home'
                          ? 'bg-[var(--broadcast-accent)] text-[var(--broadcast-accent-ink)]'
                          : 'bg-[var(--epl-crimson)] text-white'
                      }`}
                    >
                      {s.matchArena.confirmPick}
                    </button>
                  </div>
                </div>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
