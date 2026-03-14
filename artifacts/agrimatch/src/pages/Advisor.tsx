import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Bot, Send, RefreshCw, Loader2, User, Sparkles, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';


interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const SUGGESTED = [
  "Which Ontario city gives me the best net profit right now?",
  "Should I sell now or wait for prices to rise?",
  "What's the break-even price for my current crop?",
  "How does weather affect my harvest timing?",
  "Compare storing vs selling immediately for wheat",
  "What are the storage risks I should watch for?",
];

function loadStoredContext() {
  try {
    const raw = localStorage.getItem('agrimatch_last_calc');
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}

export default function Advisor() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const storedCalc = loadStoredContext();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = useCallback(async (text: string) => {
    if (!text.trim() || isStreaming) return;
    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: text.trim(), timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsStreaming(true);

    const assistantId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, { id: assistantId, role: 'assistant', content: '', timestamp: new Date() }]);

    try {
      const farmContext = storedCalc ? {
        crop: storedCalc.crop,
        quantity: storedCalc.quantity,
        marketPrice: storedCalc.marketPrice,
        fuelCostPerMile: storedCalc.fuelCostPerMile,
        laborCostPerBushel: storedCalc.laborCostPerBushel,
        topCities: storedCalc.results?.slice(0, 5).map((r: any) => ({
          city: r.city.name,
          score: r.profitabilityScore,
          netRevenue: r.netRevenue,
        })),
      } : null;

      const history = [...messages, userMsg].map(m => ({ role: m.role, content: m.content }));
      const resp = await fetch('/api/agrimatch/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, farmContext }),
      });

      if (!resp.ok || !resp.body) throw new Error('Stream failed');
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.done) break;
            if (parsed.content) {
              setMessages(prev => prev.map(m =>
                m.id === assistantId ? { ...m, content: m.content + parsed.content } : m
              ));
            }
          } catch { /* ignore */ }
        }
      }
    } catch (err) {
      setMessages(prev => prev.map(m =>
        m.id === assistantId ? { ...m, content: 'Sorry, I encountered an error. Please try again.' } : m
      ));
    } finally {
      setIsStreaming(false);
    }
  }, [isStreaming, messages, storedCalc]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border bg-card flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-violet-500 flex items-center justify-center">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-foreground">AgriMatch AI Advisor</h1>
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              GPT-5.2 · Ontario grain specialist
              {storedCalc && <span> · {storedCalc.crop} {storedCalc.quantity?.toLocaleString()} bu context loaded</span>}
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            onClick={() => setMessages([])}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-lg hover:bg-secondary border border-transparent hover:border-border"
          >
            <RefreshCw className="w-3 h-3" /> New chat
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-6 pb-8">
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-violet-500/20 border border-primary/20 flex items-center justify-center mx-auto mb-4">
                <Sparkles className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-lg font-bold text-foreground">Ask your AI Advisor</h2>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                Get expert Ontario grain market advice based on your farm data, live prices, and weather conditions.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 w-full max-w-lg">
              {SUGGESTED.map((q, i) => (
                <button
                  key={i}
                  onClick={() => send(q)}
                  className="flex items-center gap-2 text-left text-xs p-3 rounded-xl border border-border bg-secondary/20 hover:bg-secondary/60 hover:border-primary/30 transition-all group"
                >
                  <ChevronRight className="w-3.5 h-3.5 text-primary shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  {q}
                </button>
              ))}
            </div>

            {!storedCalc && (
              <p className="text-[10px] text-muted-foreground text-center">
                💡 Run a calculation on the Dashboard first for personalized advice with your farm data.
              </p>
            )}
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map(msg => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn("flex gap-3", msg.role === 'user' ? 'justify-end' : 'justify-start')}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-violet-500 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4 text-white" />
                </div>
              )}

              <div className={cn(
                "max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                msg.role === 'user'
                  ? "bg-primary text-white rounded-tr-sm"
                  : "bg-card border border-border text-foreground rounded-tl-sm"
              )}>
                {msg.content || (
                  <span className="flex items-center gap-1.5 text-muted-foreground text-xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Thinking...
                  </span>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-secondary border border-border flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4 text-muted-foreground" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      {/* Suggested chips (when chatting) */}
      {messages.length > 0 && !isStreaming && (
        <div className="px-6 pb-2 flex gap-2 overflow-x-auto shrink-0">
          {SUGGESTED.slice(0, 3).map((q, i) => (
            <button
              key={i}
              onClick={() => send(q)}
              className="shrink-0 text-[11px] px-3 py-1.5 rounded-full border border-border bg-secondary/50 hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="px-4 py-4 border-t border-border bg-card shrink-0">
        <div className="flex items-end gap-3 max-w-4xl mx-auto">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your harvest, market prices, or selling strategy..."
            rows={1}
            className="flex-1 px-4 py-3 rounded-xl bg-secondary/30 border border-border focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm resize-none transition-all max-h-36 overflow-y-auto"
            style={{ minHeight: '44px', height: 'auto' }}
            onInput={e => {
              const t = e.target as HTMLTextAreaElement;
              t.style.height = 'auto';
              t.style.height = Math.min(t.scrollHeight, 144) + 'px';
            }}
            disabled={isStreaming}
          />
          <button
            onClick={() => send(input)}
            disabled={!input.trim() || isStreaming}
            className="w-11 h-11 rounded-xl bg-primary flex items-center justify-center text-white hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            {isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
        <p className="text-center text-[10px] text-muted-foreground mt-2">Enter to send · Shift+Enter for new line</p>
      </div>
    </div>
  );
}
