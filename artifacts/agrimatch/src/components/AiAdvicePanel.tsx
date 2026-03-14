import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrainCircuit, CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AiAdvicePanelProps {
  text: string;
  isStreaming: boolean;
  recommendedAction: string | null;
}

export function AiAdvicePanel({ text, isStreaming, recommendedAction }: AiAdvicePanelProps) {
  // Format the text to bold things and handle paragraphs, removing the system [ACTION:...] tag
  const displayText = text.replace(/\[ACTION:.*?\]/gi, '').trim();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card rounded-2xl p-6 md:p-8 mt-8 border-l-4 border-l-primary relative overflow-hidden"
    >
      {/* Decorative background element */}
      <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
        <BrainCircuit className="w-32 h-32" />
      </div>

      <div className="flex items-start gap-4">
        <div className="flex-shrink-0 mt-1">
          <div className={cn(
            "w-10 h-10 rounded-full flex items-center justify-center bg-primary/10 text-primary",
            isStreaming && "ai-pulse"
          )}>
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-3">
            <h3 className="text-xl font-display font-semibold text-foreground">
              Cognitive Reasoning
            </h3>
            {isStreaming && (
              <span className="text-xs font-medium px-2 py-1 rounded-full bg-primary/10 text-primary animate-pulse">
                Analyzing Markets...
              </span>
            )}
          </div>

          <div className="prose prose-sm md:prose-base dark:prose-invert prose-p:leading-relaxed prose-strong:text-primary max-w-none text-muted-foreground">
            {displayText ? (
              <p className="whitespace-pre-wrap">{displayText}</p>
            ) : (
              <p className="italic opacity-50">Awaiting data...</p>
            )}
            {isStreaming && (
              <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse" />
            )}
          </div>

          <AnimatePresence>
            {recommendedAction && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mt-6 inline-flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-primary text-white px-5 py-2.5 rounded-xl shadow-lg shadow-primary/20 font-medium"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>Recommendation: {recommendedAction}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
