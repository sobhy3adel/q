export type PointCategory =
  | 'concentration'
  | 'commitment'
  | 'oralExam'
  | 'behavior'
  | 'competitionPoints';

export type EditableCategory =
  | 'concentration'
  | 'commitment'
  | 'oralExam'
  | 'behavior';

export type MatchOutcome = 'W' | 'D' | 'L';

export type PointHistorySource = 'manual' | 'competition' | 'draw' | 'initial';

export interface PointHistoryEntry {
  id: string;
  timestamp: string;
  category: PointCategory;
  delta: number;
  beforePoints: number;
  afterPoints: number;
  source: PointHistorySource;
  note?: string;
  enNote?: string;
}

export interface Student {
  id: string;
  name: string;
  points: number;
  competitionPoints: number;
  concentration: number;
  commitment: number;
  oralExam: number;
  behavior: number;
  previousRank: number | null;
  lastActivity: string;
  matchesPlayed?: number;
  wins?: number;
  draws?: number;
  losses?: number;
  goalsFor?: number;
  goalsAgainst?: number;
  form?: MatchOutcome[];
  streak?: number;
  clubColorIndex?: number;
  history?: PointHistoryEntry[];
}

export interface MatchRecord {
  id: string;
  timestamp: string;
  mode: '1v1' | 'teams';
  title: string;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  pointsAwarded: number;
  winnerSide: 'home' | 'away' | 'draw';
}

export type Language = 'ar' | 'en';

export type UiStyleId = 'broadcast' | 'classic' | 'ps5' | 'command';
export type ColorMode = 'dark' | 'light';
export type ThemeId = 'studio' | 'light' | 'classic' | 'ps5';

export interface NewsItem {
  id: string;
  source: string;
  message: string;
  enSource?: string;
  enMessage?: string;
  timestamp: string;
  classId: string;
  className: string;
  type: 'info' | 'success' | 'warning' | 'danger';
}

export interface ClassRoom {
  id: string;
  name: string;
  password: string | null;
  students: Student[];
  createdAt: string;
  news: NewsItem[];
  matches?: MatchRecord[];
}

export interface DeletedClassRecord {
  id: string;
  deletedAt: string;
  classRoom: ClassRoom;
}

export type TabId = 'points' | 'standings' | 'match' | 'draw' | 'studio';

export interface UndoAction {
  description: string;
  classId: string;
  previousStudents: Student[];
}

export interface StudentProgressDelta {
  studentId: string;
  name: string;
  side: 'home' | 'away';
  oldRank: number;
  newRank: number;
  oldPoints: number;
  newPoints: number;
  pointsDelta: number;
}

export interface CompetitionImpact {
  id: string;
  timestamp: number;
  mode: '1v1' | 'teams';
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  winnerSide: 'home' | 'away' | 'draw';
  winnerName: string;
  pointsAwarded: number;
  changes: Record<string, StudentProgressDelta>;
}

