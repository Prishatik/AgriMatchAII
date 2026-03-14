import React from 'react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface ScoreGaugeProps {
  score: number; // 0 to 100
  className?: string;
}

export function ScoreGauge({ score, className }: ScoreGaugeProps) {
  const getScoreColor = (s: number) => {
    if (s < 50) return 'stroke-red-500 text-red-500';
    if (s < 75) return 'stroke-amber-500 text-amber-500';
    return 'stroke-emerald-500 text-emerald-500';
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
            className="stroke-secondary"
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
            className={colorClass.split(' ')[0]}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
          />
        </svg>
        <div className="absolute bottom-0 text-center flex flex-col items-center">
          <span className={cn("text-2xl font-bold font-display leading-none", colorClass.split(' ')[1])}>
            {Math.round(score)}
          </span>
        </div>
      </div>
      <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-2">
        Profit Score
      </span>
    </div>
  );
}
