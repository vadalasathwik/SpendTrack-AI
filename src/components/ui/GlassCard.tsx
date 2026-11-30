import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  gradientHover?: boolean;
  onClick?: () => void;
  padding?: string;
  radius?: string;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  gradientHover = false,
  onClick,
  padding = 'p-6',
  radius = 'rounded-[28px]',
}) => {
  return (
    <div
      onClick={onClick}
      className={`glass-panel theme-card ${radius} ${padding} text-[var(--text-primary)] border backdrop-blur-xl transition-all duration-300 ${
        gradientHover ? 'glass-panel-hover' : ''
      } ${onClick ? 'cursor-pointer hover:border-emerald-500/30 hover:shadow-lg' : ''} ${className}`}
    >
      {children}
    </div>
  );
};
