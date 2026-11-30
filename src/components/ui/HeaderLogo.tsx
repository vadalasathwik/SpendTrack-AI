import React from 'react';
import { SpendTrackLogo } from '../TrackPayLogo.js';

interface HeaderLogoProps {
  onClick?: () => void;
}

export const HeaderLogo: React.FC<HeaderLogoProps> = ({ onClick }) => {
  return (
    <div
      onClick={onClick}
      className="flex items-center gap-2 sm:gap-3 cursor-pointer group select-none min-w-0"
    >
      <SpendTrackLogo size="md" />
      <div className="flex flex-col min-w-0 max-w-[130px] sm:max-w-none">
        <span className="text-[13px] sm:text-base font-black text-[var(--text-primary)] tracking-tight leading-none group-hover:text-emerald-400 transition-colors truncate">
          SpendTrack <span className="text-emerald-400">AI</span>
        </span>
      </div>
    </div>
  );
};
