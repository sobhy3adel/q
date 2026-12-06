import {
  ClassRoom,
  EditableCategory,
  Language,
  NewsItem,
  PointCategory,
  PointHistoryEntry,
  Student,
} from '../types/league';
import { formatPointsCount, formatRelativeTime, getCategoryLabel } from './i18n';

export const CATEGORY_LABELS: Record<EditableCategory | 'competitionPoints', string> = {
  concentration: 'التركيز',
  commitment: 'الالتزام',
  oralExam: 'الشفوي',
  behavior: 'السلوك',
  competitionPoints: 'المسابقات',
};

export interface ClubPalette {
  bg: string;
  accent: string;
  text: string;
  label: string;
}

export const CLUB_PALETTES: ClubPalette[] = [
  { bg: '#37003c', accent: '#00ff87', text: '#ffffff', label: 'بنفسجي ملكي' },
  { bg: '#c8102e', accent: '#f6eb61', text: '#ffffff', label: 'أحمر الشياطين' },
  { bg: '#034694', accent: '#ffffff', text: '#ffffff', label: 'أزرق ملكي' },
  { bg: '#6cabdd', accent: '#1c2c5b', text: '#1c2c5b', label: 'سماوي' },
  { bg: '#1b4332', accent: '#00ff87', text: '#ffffff', label: 'زمردي' },
  { bg: '#7a263a', accent: '#1bb1e7', text: '#ffffff', label: 'عنابي' },
  { bg: '#111827', accent: '#fbbf24', text: '#ffffff', label: 'ذهبي داكن' },
  { bg: '#ef0107', accent: '#ffffff', text: '#ffffff', label: 'مدفعجي' },
];

export function getClubPalette(student: Student, fallbackIndex = 0): ClubPalette {
  const idx =
    typeof student.clubColorIndex === 'number'
      ? student.clubColorIndex % CLUB_PALETTES.length
      : Math.abs(
          student.name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), fallbackIndex)
        ) % CLUB_PALETTES.length;
  return CLUB_PALETTES[idx];
}

export function calculateTotalPoints(s: Partial<Student>): number {
  return (
    (s.concentration || 0) +
    (s.commitment || 0) +
    (s.oralExam || 0) +
    (s.behavior || 0) +
    (s.competitionPoints || 0)
  );
}

const VALID_POINT_CATEGORIES = new Set<PointCategory>([
  'concentration',
  'commitment',
  'oralExam',
  'behavior',
  'competitionPoints',
]);

export function hydratePointHistory(rawHistory: unknown): PointHistoryEntry[] {
  if (!Array.isArray(rawHistory)) return [];
  const entries: PointHistoryEntry[] = [];
  for (let i = 0; i < rawHistory.length; i++) {
    const item = rawHistory[i] as Partial<PointHistoryEntry> | null;
    if (!item || typeof item !== 'object') continue;
    const category: PointCategory =
      item.category && VALID_POINT_CATEGORIES.has(item.category)
        ? item.category
        : 'concentration';
    const delta = Number(item.delta) || 0;
    const beforePoints = Math.max(0, Number(item.beforePoints) || 0);
    const afterPoints = Math.max(0, Number(item.afterPoints) || 0);
    const source =
      item.source === 'competition' ||
      item.source === 'draw' ||
      item.source === 'initial' ||
      item.source === 'manual'
        ? item.source
        : 'manual';
    entries.push({
      id: typeof item.id === 'string' && item.id ? item.id : `hist-${i}-${beforePoints}-${afterPoints}`,
      timestamp:
        typeof item.timestamp === 'string' && item.timestamp
          ? item.timestamp
          : new Date().toISOString(),
      category,
      delta,
      beforePoints,
      afterPoints,
      source,
      note: typeof item.note === 'string' ? item.note : undefined,
      enNote: typeof item.enNote === 'string' ? item.enNote : undefined,
    });
  }
  return entries.slice(-250);
}

export function hydrateStudent(raw: Partial<Student>, index: number): Student {
  const hydrated: Student = {
    id: raw.id || `${Date.now()}-${index}`,
    name: (raw.name || `Student ${index + 1}`).trim(),
    concentration: Number(raw.concentration) || 0,
    commitment: Number(raw.commitment) || 0,
    oralExam: Number(raw.oralExam) || 0,
    behavior: Number(raw.behavior) || 0,
    competitionPoints: Number(raw.competitionPoints) || 0,
    points: 0,
    previousRank: raw.previousRank ?? null,
    lastActivity: raw.lastActivity || new Date().toISOString(),
    matchesPlayed: Number(raw.matchesPlayed) || 0,
    wins: Number(raw.wins) || 0,
    draws: Number(raw.draws) || 0,
    losses: Number(raw.losses) || 0,
    goalsFor: Number(raw.goalsFor) || 0,
    goalsAgainst: Number(raw.goalsAgainst) || 0,
    form: Array.isArray(raw.form) ? raw.form.slice(-5) : [],
    streak: Number(raw.streak) || 0,
    clubColorIndex:
      typeof raw.clubColorIndex === 'number' ? raw.clubColorIndex : index % CLUB_PALETTES.length,
    history: hydratePointHistory(raw.history),
  };
  hydrated.points = calculateTotalPoints(hydrated);
  return hydrated;
}

export function hydrateClass(raw: Partial<ClassRoom>, index = 0): ClassRoom {
  const students = Array.isArray(raw.students)
    ? raw.students.map((s, idx) => hydrateStudent(s, idx))
    : [];

  const normalizeDemoName = (n?: string) =>
    n === 'Premier Class — الدوري الممتاز' ? 'فصل الأبطال — Group A' : n;

  const hydratedNews = Array.isArray(raw.news)
    ? raw.news.map((item) => {
        const nextItem = {
          ...item,
          className: normalizeDemoName(item.className) || item.className,
        };
        if (nextItem.id === 'news-1') {
          return {
            ...nextItem,
            source: 'نتيجة المسابقة',
            message: 'تغلّبت Mariam على Omar بنتيجة 3 - 2 في مسابقة حماسية!',
            enSource: 'Challenge Result',
            enMessage: 'Mariam topped Omar 3 - 2 in an exciting challenge!',
          };
        }
        if (nextItem.source === 'نتيجة الماتش' || nextItem.enSource === 'Match Result') {
          return {
            ...nextItem,
            source: 'نتيجة المسابقة',
            enSource: 'Challenge Result',
          };
        }
        if (nextItem.id === 'news-2' && !nextItem.enMessage) {
          return {
            ...nextItem,
            source: 'صراع القمة',
            message: 'Youssef متصدر بـ 67 نقطة بفرق 3 نقاط عن Mariam (64 نقطة).',
            enSource: 'Title Race',
            enMessage: 'Youssef leads with 67 pts, 3 ahead of Mariam (64 pts).',
          };
        }
        return nextItem;
      })
    : [];

  return {
    id: raw.id || `${Date.now()}-${index}`,
    name: normalizeDemoName(raw.name) || `فصل ${index + 1}`,
    password: raw.password || null,
    students,
    createdAt: raw.createdAt || new Date().toISOString(),
    news: hydratedNews,
    matches: Array.isArray(raw.matches) ? raw.matches : [],
  };
}

export function sortStandings(students: Student[]): Student[] {
  return [...students].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = (a.goalsFor || 0) - (a.goalsAgainst || 0);
    const gdB = (b.goalsFor || 0) - (b.goalsAgainst || 0);
    if (gdB !== gdA) return gdB - gdA;
    return (b.wins || 0) - (a.wins || 0);
  });
}

export function formatPointsCountAr(n: number, accusative = false): string {
  return formatPointsCount(n, 'ar', accusative);
}

export type SpotlightKind = 'mvp' | 'concentration' | 'oralExam' | 'commitment' | 'behavior';

export interface SpotlightData {
  kind: SpotlightKind;
  student: Student;
  statValue: number;
  overallRank: number;
  timestamp: number;
}

export function buildSpotlightCandidates(classroom: ClassRoom | null): Omit<SpotlightData, 'timestamp'>[] {
  if (!classroom || classroom.students.length === 0) return [];

  const sorted = sortStandings(classroom.students);
  const rankMap = new Map<string, number>();
  sorted.forEach((s, idx) => rankMap.set(s.id, idx + 1));

  const candidates: Omit<SpotlightData, 'timestamp'>[] = [];

  // 1. Overall Leader / League MVP
  const mvp = sorted[0];
  if (mvp && mvp.points > 0) {
    candidates.push({
      kind: 'mvp',
      student: mvp,
      statValue: mvp.points,
      overallRank: 1,
    });
  }

  // 2. Top Concentration
  const topFocus = [...sorted].sort((a, b) => b.concentration - a.concentration)[0];
  if (topFocus && topFocus.concentration > 0) {
    candidates.push({
      kind: 'concentration',
      student: topFocus,
      statValue: topFocus.concentration,
      overallRank: rankMap.get(topFocus.id) || 1,
    });
  }

  // 3. Top Oral Exam
  const topOral = [...sorted].sort((a, b) => b.oralExam - a.oralExam)[0];
  if (topOral && topOral.oralExam > 0) {
    candidates.push({
      kind: 'oralExam',
      student: topOral,
      statValue: topOral.oralExam,
      overallRank: rankMap.get(topOral.id) || 1,
    });
  }

  // 4. Top Commitment
  const topCommit = [...sorted].sort((a, b) => b.commitment - a.commitment)[0];
  if (topCommit && topCommit.commitment > 0) {
    candidates.push({
      kind: 'commitment',
      student: topCommit,
      statValue: topCommit.commitment,
      overallRank: rankMap.get(topCommit.id) || 1,
    });
  }

  // 5. Top Behavior
  const topBehavior = [...sorted].sort((a, b) => b.behavior - a.behavior)[0];
  if (topBehavior && topBehavior.behavior > 0) {
    candidates.push({
      kind: 'behavior',
      student: topBehavior,
      statValue: topBehavior.behavior,
      overallRank: rankMap.get(topBehavior.id) || 1,
    });
  }

  return candidates;
}

export function generateSmartInsights(classroom: ClassRoom | null, lang: Language = 'ar'): string[] {
  if (!classroom || classroom.students.length === 0) {
    return [
      lang === 'en'
        ? 'The classroom is ready! Add your students now to kick off the challenge.'
        : 'الفصل جاهز! أضف طلابك الآن لتبدأ المنافسة.',
    ];
  }

  const sorted = sortStandings(classroom.students);
  const insights: string[] = [];

  if (sorted.length >= 2) {
    const leader = sorted[0];
    const runnerUp = sorted[1];
    const diff = leader.points - runnerUp.points;
    if (diff === 0) {
      insights.push(
        lang === 'en'
          ? `Deadlock at the top! ${leader.name} & ${runnerUp.name} are tied at #1 with ${formatPointsCount(leader.points, 'en')}.`
          : `اشتدّت المنافسة على الصدارة! تساوى ${leader.name} و${runnerUp.name} في المركز الأول برصيد ${formatPointsCount(leader.points, 'ar')}.`
      );
    } else if (diff === 1) {
      insights.push(
        lang === 'en'
          ? `Razor-thin lead! Only 1 point separates ${leader.name} (${leader.points} pts) from ${runnerUp.name} (${runnerUp.points} pts)!`
          : `القمة على صفيح ساخن! فارق نقطة واحدة فقط بين ${leader.name} (${leader.points} ن) و${runnerUp.name} (${runnerUp.points} ن)!`
      );
    } else if (diff <= 4) {
      insights.push(
        lang === 'en'
          ? `Fierce title chase! ${leader.name} leads (${leader.points} pts), ${formatPointsCount(diff, 'en')} ahead of ${runnerUp.name} (${runnerUp.points} pts).`
          : `مطاردة نارية على القمة! يتصدر ${leader.name} (${leader.points} ن) بفارق ${formatPointsCount(diff, 'ar', true)} عن ${runnerUp.name} (${runnerUp.points} ن).`
      );
    } else {
      insights.push(
        lang === 'en'
          ? `${leader.name} commands ${classroom.name} with ${formatPointsCount(leader.points, 'en')}, leading ${runnerUp.name} by ${formatPointsCount(diff, 'en')}.`
          : `${leader.name} يتربع على صدارة ${classroom.name} برصيد ${formatPointsCount(leader.points, 'ar')} وبفارق ${formatPointsCount(diff, 'ar', true)} عن ${runnerUp.name}.`
      );
    }
  } else if (sorted.length === 1) {
    insights.push(
      lang === 'en'
        ? `${sorted[0].name} tops the table with ${formatPointsCount(sorted[0].points, 'en')}.`
        : `${sorted[0].name} يتصدر الجدول برصيد ${formatPointsCount(sorted[0].points, 'ar')}.`
    );
  }

  for (let i = 1; i < Math.min(sorted.length, 6); i++) {
    const challenger = sorted[i];
    const target = sorted[i - 1];
    const gap = target.points - challenger.points;
    if (gap === 0) {
      insights.push(
        lang === 'en'
          ? `Level on points! ${target.name} and ${challenger.name} both hold ${formatPointsCount(challenger.points, 'en')}!`
          : `تعادل تام! يمتلك ${target.name} و${challenger.name} الرصيد نفسه (${formatPointsCount(challenger.points, 'ar')})!`
      );
      break;
    } else if (gap > 0 && gap <= 3) {
      const needed = gap + 1;
      insights.push(
        lang === 'en'
          ? `Close battle! ${challenger.name} (${challenger.points} pts) needs just ${formatPointsCount(needed, 'en')} to overtake ${target.name} for #${i}!`
          : `المنافسة قريبة جداً! يحتاج ${challenger.name} (${challenger.points} ن) إلى ${formatPointsCount(needed, 'ar', true)} فقط ليتجاوز ${target.name} نحو المركز #${i}!`
      );
      break;
    }
  }

  const topConcentration = [...sorted].sort((a, b) => b.concentration - a.concentration)[0];
  if (topConcentration && topConcentration.concentration > 0) {
    insights.push(
      lang === 'en'
        ? `${getCategoryLabel('concentration', 'en')} Maestro: ${topConcentration.name} leads with ${formatPointsCount(topConcentration.concentration, 'en')}.`
        : `بطل التركيز: ${topConcentration.name} في القمة برصيد ${formatPointsCount(topConcentration.concentration, 'ar')}.`
    );
  }

  const topOral = [...sorted].sort((a, b) => b.oralExam - a.oralExam)[0];
  if (topOral && topOral.oralExam > 0) {
    insights.push(
      lang === 'en'
        ? `${getCategoryLabel('oralExam', 'en')} Ace: ${topOral.name} ranks #1 with ${formatPointsCount(topOral.oralExam, 'en')}.`
        : `نجم الشفوي: ${topOral.name} يتصدر برصيد ${formatPointsCount(topOral.oralExam, 'ar')}.`
    );
  }

  const topCommitment = [...sorted].sort((a, b) => b.commitment - a.commitment)[0];
  if (topCommitment && topCommitment.commitment > 0) {
    insights.push(
      lang === 'en'
        ? `${getCategoryLabel('commitment', 'en')} Star: ${topCommitment.name} sets the pace with ${formatPointsCount(topCommitment.commitment, 'en')}.`
        : `نجم الالتزام: ${topCommitment.name} يتفوق على الجميع برصيد ${formatPointsCount(topCommitment.commitment, 'ar')}.`
    );
  }

  if (classroom.matches && classroom.matches.length > 0) {
    const last = classroom.matches[0];
    if (last.winnerSide === 'draw') {
      insights.push(
        lang === 'en'
          ? `Latest challenge: ${last.homeName} & ${last.awayName} drew ${last.homeScore} - ${last.awayScore}.`
          : `آخر مسابقة: تعادل ${last.homeName} و${last.awayName} بنتيجة ${last.homeScore} - ${last.awayScore}.`
      );
    } else {
      const winnerName = last.winnerSide === 'home' ? last.homeName : last.awayName;
      insights.push(
        lang === 'en'
          ? `Latest challenge: ${winnerName} won ${last.homeScore} - ${last.awayScore} (+${formatPointsCount(last.pointsAwarded, 'en')}).`
          : `آخر مسابقة: فاز ${winnerName} بنتيجة ${last.homeScore} - ${last.awayScore} (+${formatPointsCount(last.pointsAwarded, 'ar')}).`
      );
    }
  }

  return insights;
}

export function createDemoClass(): ClassRoom {
  const now = new Date().toISOString();
  const rawStudents: Partial<Student>[] = [
    {
      id: 'demo-1',
      name: 'Youssef',
      concentration: 14,
      commitment: 12,
      oralExam: 15,
      behavior: 11,
      competitionPoints: 15,
      previousRank: 1,
      matchesPlayed: 4,
      wins: 3,
      draws: 1,
      losses: 0,
      goalsFor: 11,
      goalsAgainst: 5,
      form: ['W', 'W', 'D', 'W'],
      clubColorIndex: 0,
    },
    {
      id: 'demo-2',
      name: 'Mariam',
      concentration: 13,
      commitment: 15,
      oralExam: 12,
      behavior: 14,
      competitionPoints: 10,
      previousRank: 3,
      matchesPlayed: 4,
      wins: 2,
      draws: 1,
      losses: 1,
      goalsFor: 9,
      goalsAgainst: 6,
      form: ['L', 'W', 'D', 'W'],
      clubColorIndex: 1,
    },
    {
      id: 'demo-3',
      name: 'Omar',
      concentration: 12,
      commitment: 11,
      oralExam: 14,
      behavior: 12,
      competitionPoints: 10,
      previousRank: 2,
      matchesPlayed: 4,
      wins: 2,
      draws: 0,
      losses: 2,
      goalsFor: 8,
      goalsAgainst: 7,
      form: ['W', 'L', 'W', 'L'],
      clubColorIndex: 2,
    },
    {
      id: 'demo-4',
      name: 'Nour',
      concentration: 11,
      commitment: 13,
      oralExam: 11,
      behavior: 13,
      competitionPoints: 5,
      previousRank: 4,
      matchesPlayed: 3,
      wins: 1,
      draws: 1,
      losses: 1,
      goalsFor: 6,
      goalsAgainst: 6,
      form: ['D', 'W', 'L'],
      clubColorIndex: 3,
    },
    {
      id: 'demo-5',
      name: 'Ziad',
      concentration: 10,
      commitment: 10,
      oralExam: 9,
      behavior: 12,
      competitionPoints: 10,
      previousRank: 6,
      matchesPlayed: 4,
      wins: 2,
      draws: 0,
      losses: 2,
      goalsFor: 7,
      goalsAgainst: 8,
      form: ['L', 'L', 'W', 'W'],
      clubColorIndex: 4,
    },
    {
      id: 'demo-6',
      name: 'Habiba',
      concentration: 11,
      commitment: 10,
      oralExam: 10,
      behavior: 11,
      competitionPoints: 5,
      previousRank: 5,
      matchesPlayed: 3,
      wins: 1,
      draws: 0,
      losses: 2,
      goalsFor: 4,
      goalsAgainst: 6,
      form: ['W', 'L', 'L'],
      clubColorIndex: 5,
    },
    {
      id: 'demo-7',
      name: 'Karim',
      concentration: 9,
      commitment: 9,
      oralExam: 8,
      behavior: 10,
      competitionPoints: 5,
      previousRank: 7,
      matchesPlayed: 3,
      wins: 1,
      draws: 0,
      losses: 2,
      goalsFor: 5,
      goalsAgainst: 7,
      form: ['L', 'W', 'L'],
      clubColorIndex: 6,
    },
    {
      id: 'demo-8',
      name: 'Salma',
      concentration: 8,
      commitment: 9,
      oralExam: 9,
      behavior: 10,
      competitionPoints: 0,
      previousRank: 8,
      matchesPlayed: 3,
      wins: 0,
      draws: 1,
      losses: 2,
      goalsFor: 3,
      goalsAgainst: 8,
      form: ['L', 'D', 'L'],
      clubColorIndex: 7,
    },
  ];

  const students = rawStudents.map((s, idx) => {
    const st = hydrateStudent(s, idx);
    const total = st.points;
    if (total > 0) {
      const baseTime = Date.now() - (8 - idx) * 600000;
      const events: PointHistoryEntry[] = [];
      let running = 0;
      const steps: {
        cat: PointCategory;
        val: number;
        source: PointHistoryEntry['source'];
        note?: string;
        enNote?: string;
      }[] = [
        { cat: 'concentration', val: st.concentration, source: 'manual' },
        { cat: 'commitment', val: st.commitment, source: 'manual' },
        { cat: 'oralExam', val: st.oralExam, source: 'manual' },
        { cat: 'behavior', val: st.behavior, source: 'manual' },
      ];
      if (st.competitionPoints > 0) {
        steps.push({
          cat: 'competitionPoints',
          val: st.competitionPoints,
          source: 'competition',
          note: 'فوز في مسابقة الفصل',
          enNote: 'Classroom challenge win',
        });
      }
      steps.forEach((step, sIdx) => {
        if (step.val <= 0) return;
        const before = running;
        running += step.val;
        events.push({
          id: `demo-hist-${st.id}-${sIdx}`,
          timestamp: new Date(baseTime + sIdx * 90000).toISOString(),
          category: step.cat,
          delta: step.val,
          beforePoints: before,
          afterPoints: running,
          source: step.source,
          note: step.note,
          enNote: step.enNote,
        });
      });
      st.history = events;
    }
    return st;
  });

  const demoNews: NewsItem[] = [
    {
      id: 'news-1',
      source: 'نتيجة المسابقة',
      message: 'تغلّبت Mariam على Omar بنتيجة 3 - 2 في مسابقة حماسية!',
      enSource: 'Challenge Result',
      enMessage: 'Mariam topped Omar 3 - 2 in an exciting challenge!',
      timestamp: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
      classId: 'demo-class-1',
      className: 'فصل الأبطال — Group A',
      type: 'warning',
    },
    {
      id: 'news-2',
      source: 'صراع القمة',
      message: 'Youssef متصدر بـ 67 نقطة بفرق 3 نقاط عن Mariam (64 نقطة).',
      enSource: 'Title Race',
      enMessage: 'Youssef leads with 67 pts, 3 ahead of Mariam (64 pts).',
      timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
      classId: 'demo-class-1',
      className: 'فصل الأبطال — Group A',
      type: 'info',
    },
  ];

  return {
    id: 'demo-class-1',
    name: 'فصل الأبطال — Group A',
    password: null,
    students,
    createdAt: now,
    news: demoNews,
    matches: [
      {
        id: 'm-1',
        timestamp: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
        mode: '1v1',
        title: 'الجولة 4',
        homeName: 'Mariam',
        awayName: 'Omar',
        homeScore: 3,
        awayScore: 2,
        pointsAwarded: 5,
        winnerSide: 'home',
      },
      {
        id: 'm-2',
        timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
        mode: '1v1',
        title: 'تحدي القمة',
        homeName: 'Youssef',
        awayName: 'Nour',
        homeScore: 4,
        awayScore: 1,
        pointsAwarded: 5,
        winnerSide: 'home',
      },
    ],
  };
}

export function formatRelativeTimeAr(isoString: string): string {
  return formatRelativeTime(isoString, 'ar');
}
