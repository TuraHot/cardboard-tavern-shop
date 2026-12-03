import React from 'react';

interface PageLoaderProps {
  message?: string;
  bgClass?: string;
}

export const PageLoader: React.FC<PageLoaderProps> = ({
  message,
  bgClass = 'bg-[#06080d]',
}) => (
  <div className={`min-h-screen ${bgClass} flex items-center justify-center text-amber-400`}>
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
      {message && (
        <span className="text-xs font-semibold text-gray-400">{message}</span>
      )}
    </div>
  </div>
);
