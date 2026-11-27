import React from 'react';
import { LayoutType } from '../types/fidget';
import { getClipartById } from '../data/cliparts';

export const LayoutDiagramIcon: React.FC<{ layout: LayoutType; className?: string }> = ({
  layout,
  className = 'w-8 h-8',
}) => {
  switch (layout) {
    case 'straight':
      return (
        <svg viewBox="0 0 36 24" className={className} fill="none">
          <rect x="2" y="8" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="10.5" y="8" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="19" y="8" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="27.5" y="8" width="6.5" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'vertical':
      return (
        <svg viewBox="0 0 24 36" className={className} fill="none">
          <rect x="8.5" y="2" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="8.5" y="10.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="8.5" y="19" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="8.5" y="27.5" width="7" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'right-angle':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none">
          <rect x="3" y="3" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="11" y="3" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="19" y="3" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="3" y="11" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="3" y="19" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'grid':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none">
          <rect x="5" y="5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="15" y="5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="5" y="15" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="15" y="15" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 't-shape':
      return (
        <svg viewBox="0 0 32 24" className={className} fill="none">
          <rect x="12.5" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="3.5" y="12.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="12.5" y="12.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="21.5" y="12.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'staggered':
      return (
        <svg viewBox="0 0 32 24" className={className} fill="none">
          <rect x="4" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="13" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="8.5" y="12.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="17.5" y="12.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
  }
};

export const ClipartSvgPreview: React.FC<{ clipartId: string; className?: string }> = ({
  clipartId,
  className = 'w-5 h-5',
}) => {
  const item = getClipartById(clipartId);
  return (
    <svg viewBox="0 0 100 100" className={className} fill="currentColor" fillRule="evenodd">
      {item.paths.map((d, idx) => (
        <path key={idx} d={d} />
      ))}
    </svg>
  );
};
