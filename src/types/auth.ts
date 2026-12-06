export interface TrialLimits {
  isTrial: boolean;
  maxClasses: number;
  maxStudents: number;
  disableBackupExport: boolean;
}

export interface PublicTrialConfig {
  enabled: boolean;
  durationHours: number;
  maxClasses: number;
  maxStudents: number;
  disableBackupExport: boolean;
}

export interface TeacherProfile {
  id: string;
  fullName: string;
  username: string;
  expiresAt: number;
  trial?: TrialLimits;
}

export interface TeacherSession {
  token: string;
  teacher: TeacherProfile;
}

export interface OfflineLicensePayload {
  bundleId: string;
  username: string;
  fullName: string;
  issuedAt: number;
  expiresAt: number;
  durationDays: number;
  licenseMode?: 'device' | 'trial-open';
  trial?: TrialLimits;
  appLogoSrc?: string;
  pptLogoSrc?: string;
}

export interface OfflinePassBridge {
  license: OfflineLicensePayload;
  actKey: string;
}

declare global {
  const __PPT_BUILD_TRIAL__: boolean | undefined;

  interface Window {
    __PPT_OFFLINE_PASS__?: OfflinePassBridge;
    __PPT_EXE_MODE__?: boolean;
    __PPT_EXE_HWID__?: string;
  }
}
