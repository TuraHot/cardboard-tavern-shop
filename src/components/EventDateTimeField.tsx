import React from 'react';
import { Calendar } from 'lucide-react';
import { getTodayDateString } from '../utils/tournaments';

interface EventDateTimeFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  accentColor?: 'amber' | 'cyan';
}

export const EventDateTimeField: React.FC<EventDateTimeFieldProps> = ({
  value,
  onChange,
  label = 'วันและเวลาเริ่มแข่ง',
  accentColor = 'amber',
}) => {
  const isCyan = accentColor === 'cyan';
  const focusClass = isCyan
    ? 'focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30'
    : 'focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30';
  const groupFocusClass = isCyan
    ? 'focus-within:border-cyan-500 focus-within:ring-1 focus-within:ring-cyan-500/30'
    : 'focus-within:border-amber-500 focus-within:ring-1 focus-within:ring-amber-500/30';
  const accentText = isCyan ? 'text-cyan-400' : 'text-amber-400';

  const datePart = value ? value.split('T')[0] : getTodayDateString();
  const timeSection = value?.split('T')[1] || '';
  const hourPart = timeSection.split(':')[0] || '14';
  const minutePart = timeSection.split(':')[1]?.slice(0, 2) || '30';

  const minuteOptions = Array.from({ length: 12 }, (_, i) =>
    String(i * 5).padStart(2, '0')
  );
  if (/^\d{2}$/.test(minutePart) && !minuteOptions.includes(minutePart)) {
    minuteOptions.push(minutePart);
    minuteOptions.sort((a, b) => Number(a) - Number(b));
  }

  return (
    <div>
      <label className="block text-xs font-semibold text-gray-200 mb-1.5 flex items-center gap-1.5">
        <Calendar className={`w-3.5 h-3.5 ${accentText}`} />
        <span>
          {label} <span className={accentText}>*</span>
        </span>
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="date"
          required
          value={datePart}
          onChange={(e) => {
            const newDate = e.target.value;
            const currentTime = timeSection.slice(0, 5) || '14:30';
            onChange(newDate ? `${newDate}T${currentTime}` : '');
          }}
          style={{ colorScheme: 'dark' }}
          className={`w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none ${focusClass}`}
        />

        <div
          className={`flex items-center gap-1.5 bg-[#070a12] border border-white/10 rounded-xl px-3 py-2 ${groupFocusClass}`}
        >
          <select
            value={hourPart}
            onChange={(e) => {
              onChange(`${datePart || getTodayDateString()}T${e.target.value}:${minutePart}`);
            }}
            className="w-full bg-transparent text-white text-sm font-mono text-center focus:outline-none cursor-pointer"
          >
            {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(
              (hour) => (
                <option key={hour} value={hour} className="bg-gray-900 text-white">
                  {hour}
                </option>
              )
            )}
          </select>

          <span className={`${accentText} font-bold`}>:</span>

          <select
            value={minutePart}
            onChange={(e) => {
              onChange(`${datePart || getTodayDateString()}T${hourPart}:${e.target.value}`);
            }}
            className="w-full bg-transparent text-white text-sm font-mono text-center focus:outline-none cursor-pointer"
          >
            {minuteOptions.map((minute) => (
              <option key={minute} value={minute} className="bg-gray-900 text-white">
                {minute}
              </option>
            ))}
          </select>

          <span className="text-xs text-gray-400 ml-1 shrink-0">น.</span>
        </div>
      </div>
    </div>
  );
};
