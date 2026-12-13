import React from 'react';
import {
  Briefcase,
  Calendar,
  Code2,
  ExternalLink,
  Linkedin,
  MessageSquare,
} from 'lucide-react';
import type {LinkShortcutKind} from '../types/card';

interface NfcWaveIconProps {
  color?: string;
  size?: number;
  className?: string;
}

/**
 * Minimalist contactless NFC wave SVG emblem for card backs and digital tap controls.
 */
export const NfcWaveIcon: React.FC<NfcWaveIconProps> = ({
  color = 'currentColor',
  size = 16,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <rect
      x="3.5"
      y="4.5"
      width="7"
      height="15"
      rx="1.8"
      stroke={color}
      strokeWidth="1.7"
    />
    <path
      d="M13.5 9.25C14.7 10.6 14.7 13.4 13.5 14.75"
      stroke={color}
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <path
      d="M16.5 7C18.7 9.7 18.7 14.3 16.5 17"
      stroke={color}
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <path
      d="M19.5 4.8C22.6 8.8 22.6 15.2 19.5 19.2"
      stroke={color}
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
);

interface ShortcutKindIconProps {
  kind: LinkShortcutKind;
  className?: string;
}

/**
 * Resolves the interactive Lucide SVG icon corresponding to a digital link shortcut kind.
 */
export const ShortcutKindIcon: React.FC<ShortcutKindIconProps> = ({
  kind,
  className = 'w-3.5 h-3.5',
}) => {
  switch (kind) {
    case 'linkedin':
      return <Linkedin className={className} aria-hidden="true" />;
    case 'github':
      return <Code2 className={className} aria-hidden="true" />;
    case 'portfolio':
      return <Briefcase className={className} aria-hidden="true" />;
    case 'booking':
      return <Calendar className={className} aria-hidden="true" />;
    case 'whatsapp':
      return <MessageSquare className={className} aria-hidden="true" />;
    case 'custom':
    default:
      return <ExternalLink className={className} aria-hidden="true" />;
  }
};
