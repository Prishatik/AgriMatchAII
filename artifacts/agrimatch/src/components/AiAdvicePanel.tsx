import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrainCircuit, Sparkles, ShoppingCart, Warehouse, CloudSun, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AiAdvicePanelProps {
  text: string;
  isStreaming: boolean;
  recommendedAction: string | null;
}

const SECTION_CONFIG: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  "DECISION": { icon: <TrendingUp className="w-4 h-4" />, color: "text-primary", bg: "bg-primary/10 border-primary/30" },
  "WHY":       { icon: <BrainCircuit className="w-4 h-4" />, color: "text-violet-400", bg: "bg-violet-500/10 border-violet-500/30" },
  "SELL NOW":  { icon: <ShoppingCart className="w-4 h-4" />, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/30" },
  "STORE FOR LATER": { icon: <Warehouse className="w-4 h-4" />, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/30" },
  "WEATHER NOTE": { icon: <CloudSun className="w-4 h-4" />, color: "text-sky-400", bg: "bg-sky-500/10 border-sky-500/30" },
};

function parseSection(text: string): { label: string; content: string }[] {
  const lines = text.split('\n');
  const sections: { label: string; content: string }[] = [];
  let currentLabel = '';
  let currentLines: string[] = [];

  const flush = () => {
    if (currentLabel || currentLines.length > 0) {
      sections.push({ label: currentLabel, content: currentLines.join('\n').trim() });
    }
  };

  for (const line of lines) {
    const headingMatch = line.match(/^\*\*([^:]+):\*\*/);
    if (headingMatch) {
      flush();
      currentLabel = headingMatch[1].trim();
      const rest = line.replace(/^\*\*[^:]+:\*\*\s*/, '').trim();
      currentLines = rest ? [rest] : [];
    } else {
      currentLines.push(line);
    }
  }
  flush();
  return sections.filter(s => s.label || s.content);
}

function renderContent(content: string): React.ReactNode {
  return content.split('\n').map((line, i) => {
    if (!line.trim()) return null;
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className="text-sm leading-relaxed">
        {parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={j} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
          }
          return <span key={j}>{part}</span>;
        })}
      </p>
    );
  });
}

export function AiAdvicePanel({ text, isStreaming, recommendedAction }: AiAdvicePanelProps) {
  const displayText = text.replace(/\[ACTION:.*?\]/gi, '').trim();
  const sections = useMemo(() => parseSection(displayText), [displayText]);

  const hasStructure = sections.some(s => Object.keys(SECTION_CONFIG).includes(s.label));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card rounded-2xl border border-border shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/60 bg-card/80">
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center bg-primary/10 text-primary",
            isStreaming && "ai-pulse"
          )}>
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">AgriMatch AI Advisor</h3>
            <p className="text-[10px] text-muted-foreground">Farm Intelligence Engine</p>
          </div>
        </div>
        {isStreaming && (
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-primary/10 text-primary animate-pulse flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
            Analyzing Markets...
          </span>
        )}
      </div>

      {/* Body */}
      <div className="p-4 max-h-[50vh] overflow-y-auto">
        {hasStructure ? (
          <div className="space-y-3">
            {sections.map((section, i) => {
              const config = SECTION_CONFIG[section.label];
              if (!section.label && !section.content) return null;

              if (!config) {
                return (
                  <div key={i} className="text-sm text-muted-foreground leading-relaxed">
                    {renderContent(section.content)}
                  </div>
                );
              }

              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={cn("rounded-xl border p-3 space-y-1", config.bg)}
                >
                  <div className={cn("flex items-center gap-2 font-bold text-xs uppercase tracking-wider", config.color)}>
                    {config.icon}
                    {section.label}
                  </div>
                  <div className="text-sm text-muted-foreground leading-relaxed">
                    {renderContent(section.content)}
                  </div>
                </motion.div>
              );
            })}
            {isStreaming && <span className="inline-block w-2 h-4 bg-primary animate-pulse ml-1" />}
          </div>
        ) : (
          <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
            {displayText || <span className="italic opacity-50">Awaiting analysis...</span>}
            {isStreaming && <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse" />}
          </div>
        )}
      </div>

      {/* Bottom action badge */}
      <AnimatePresence>
        {recommendedAction && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-5 py-3 border-t border-border/60 bg-gradient-to-r from-primary/10 to-emerald-500/10"
          >
            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-primary text-white px-4 py-2 rounded-xl shadow-lg shadow-primary/20 font-medium text-sm">
              <ShoppingCart className="w-4 h-4" />
              <span>Recommended: {recommendedAction}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
