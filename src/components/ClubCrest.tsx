import React from 'react';
import { Student } from '../types/league';
import { ClubPalette, getClubPalette } from '../utils/leagueHelpers';

interface ClubCrestProps {
  student?: Student;
  label?: string;
  palette?: ClubPalette;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  sm: { box: 'w-8 h-8', text: 'text-[11px]' },
  md: { box: 'w-11 h-11', text: 'text-sm' },
  lg: { box: 'w-16 h-16', text: 'text-xl' },
  xl: { box: 'w-24 h-24', text: 'text-3xl' },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

export const ClubCrest: React.FC<ClubCrestProps> = ({
  student,
  label,
  palette,
  size = 'md',
}) => {
  const resolvedPalette =
    palette ||
    (student ? getClubPalette(student) : { bg: '#37003c', accent: '#00ff87', text: '#ffffff', label: '' });
  const displayName = student?.name || label || 'نادي';
  const initials = getInitials(displayName);
  const dims = SIZE_MAP[size];

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dims.box}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 72" className="w-full h-full drop-shadow-sm">
        <path
          d="M6 10 C6 6, 14 4, 32 4 C50 4, 58 6, 58 10 L58 36 C58 53, 44 63, 32 68 C20 63, 6 53, 6 36 Z"
          fill={resolvedPalette.bg}
          stroke={resolvedPalette.accent}
          strokeWidth="3"
        />
        <path
          d="M32 7 L54 11 L54 35 C54 49, 43 58, 32 63 Z"
          fill="rgba(255,255,255,0.08)"
        />
      </svg>
      <span
        className={`absolute font-display font-black tracking-tight ${dims.text}`}
        style={{ color: resolvedPalette.text }}
      >
        {initials}
      </span>
    </div>
  );
};
