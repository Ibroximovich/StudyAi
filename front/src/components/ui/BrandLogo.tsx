import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; text: string }> = {
  sm: { box: 'w-10 h-10 rounded-xl', text: 'text-xl' },
  md: { box: 'w-12 h-12 rounded-2xl', text: 'text-2xl' },
  lg: { box: 'w-16 h-16 rounded-2xl', text: 'text-3xl' },
};

export function BrandLogo({ size = 'sm', className = '' }: BrandLogoProps) {
  const styles = SIZE_CLASSES[size];

  return (
    <div className={`inline-flex shrink-0 items-center gap-2.5 ${className}`}>
      <div
        className={`${styles.box} shrink-0 overflow-hidden border border-slate-100 bg-white shadow-sm dark:border-slate-800`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt="StudyAI"
          className="h-full w-full scale-125 object-cover object-top select-none"
        />
      </div>
      <span
        className={`font-jakarta font-bold ${styles.text} tracking-tight text-slate-900 dark:text-white`}
      >
        StudyAI
      </span>
    </div>
  );
}
