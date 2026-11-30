import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { DateRange } from '../../types.js';

interface MonthSelectorProps {
  dateRange: DateRange;
  onChangeDateRange?: (newRange: DateRange) => void;
}

export const MonthSelector: React.FC<MonthSelectorProps> = ({
  dateRange,
  onChangeDateRange,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const currentYear = new Date().getFullYear();
  const currentMonthIdx = new Date().getMonth();

  const handleSelectPresetMonth = (monthIdx: number) => {
    const startDate = new Date(currentYear, monthIdx, 1).toISOString().split('T')[0];
    const endDate = new Date(currentYear, monthIdx + 1, 0).toISOString().split('T')[0];
    const label = `${months[monthIdx]} ${currentYear}`;

    if (onChangeDateRange) {
      onChangeDateRange({
        preset: 'custom',
        startDate,
        endDate,
        label,
      });
    }
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block text-left">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="theme-nav inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-full border hover:border-emerald-500/30 text-xs font-bold transition-all duration-200 cursor-pointer backdrop-blur-md max-w-[96px] sm:max-w-none"
      >
        <Calendar className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />
        <span className="truncate">{dateRange.label || 'Current Month'}</span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="theme-panel absolute left-0 mt-2 w-56 rounded-2xl border shadow-2xl p-2 z-50 animate-in zoom-in-95 duration-150">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)] px-3 py-1.5 border-b border-[var(--border)] flex items-center justify-between">
            <span>Select Month ({currentYear})</span>
          </div>
          <div className="grid grid-cols-2 gap-1 pt-1.5">
            {months.map((m, idx) => {
              const isCurrent = idx === currentMonthIdx;
              return (
                <button
                  key={m}
                  onClick={() => handleSelectPresetMonth(idx)}
                  className={`text-xs font-semibold px-2.5 py-1.5 rounded-xl text-left transition-colors ${
                    isCurrent
                      ? 'bg-emerald-500/20 text-emerald-400 font-extrabold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.substring(0, 3)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
