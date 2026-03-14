import React from 'react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface ScoreGaugeProps {
  score: number; // 0 to 100
  label: string;
  className?: string;
}

export function ScoreGauge({ score, label, className }: ScoreGaugeProps) {
  const getScoreColor = (s: number) => {
    if (s <= 40) return 'text-red-500 stroke-red-500';
    if (s <= 60) return 'text-yellow-500 stroke-yellow-500';
    if (s <= 80) return 'text-green-500 stroke-green-500';
    return 'text-emerald-400 stroke-emerald-400';
  };

  const colorClass = getScoreColor(score);
  
  // SVG Arc calculation
  const radius = 40;
  const circumference = Math.PI * radius; // Half circle
  const dashoffset = circumference - (score / 100) * circumference;

  return (
    <div className={cn("flex flex-col items-center justify-center", className)}>
      <div className="relative w-24 h-14 overflow-hidden flex items-end justify-center">
        <svg className="absolute top-0 w-24 h-24 overflow-visible" viewBox="0 0 100 100">
          {/* Background Arc */}
          <path
            d="M 10 90 A 40 40 0 0 1 90 90"
            fill="none"
            className="stroke-muted"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {/* Foreground Arc */}
          <motion.path
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashoffset }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            d="M 10 90 A 40 40 0 0 1 90 90"
            fill="none"
            className={colorClass}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
          />
        </svg>
        <div className="absolute bottom-0 text-center">
          <span className={cn("text-2xl font-bold font-display leading-none", colorClass.split(' ')[0])}>
            {score}
          </span>
        </div>
      </div>
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mt-2">
        {label}
      </span>
    </div>
  );
}
