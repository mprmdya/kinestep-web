import React from 'react';

// Komponen Maskot Kino (Rubah/Karakter Ceria Pendamping Terapi Motorik)
export const KinoMascot = ({ mood = 'happy', className = 'w-28 h-28' }) => (
  <svg viewBox="0 0 120 120" className={className}>
    <polygon points="28,45 18,18 48,30" fill="#F59E0B" stroke="#92400E" strokeWidth="3" strokeLinejoin="round" />
    <polygon points="92,45 102,18 72,30" fill="#F59E0B" stroke="#92400E" strokeWidth="3" strokeLinejoin="round" />
    <polygon points="31,41 24,24 44,32" fill="#FEF3C7" />
    <polygon points="89,41 96,24 76,32" fill="#FEF3C7" />
    <rect x="34" y="68" width="52" height="40" rx="20" fill="#F59E0B" stroke="#92400E" strokeWidth="3" />
    <ellipse cx="60" cy="88" rx="16" ry="14" fill="#FEF3C7" />
    <ellipse cx="60" cy="52" rx="34" ry="28" fill="#FBBF24" stroke="#92400E" strokeWidth="3" />
    <ellipse cx="60" cy="60" rx="14" ry="10" fill="#FEF3C7" />
    <circle cx="46" cy="52" r="3.5" fill="#451A03" />
    <circle cx="74" cy="52" r="3.5" fill="#451A03" />
    <ellipse cx="60" cy="56" rx="4" ry="2.5" fill="#92400E" />
    {mood === 'happy' ? (
      <path d="M54 63 Q60 69 66 63" fill="none" stroke="#92400E" strokeWidth="2.5" strokeLinecap="round" />
    ) : (
      <circle cx="60" cy="64" r="3" fill="#92400E" />
    )}
    <ellipse cx="30" cy="82" rx="8" ry="11" fill="#F59E0B" stroke="#92400E" strokeWidth="3" />
    <ellipse cx="90" cy="82" rx="8" ry="11" fill="#F59E0B" stroke="#92400E" strokeWidth="3" />
    <ellipse cx="46" cy="108" rx="10" ry="6" fill="#D97706" stroke="#92400E" strokeWidth="3" />
    <ellipse cx="74" cy="108" rx="10" ry="6" fill="#D97706" stroke="#92400E" strokeWidth="3" />
  </svg>
);

export default KinoMascot;
