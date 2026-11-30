import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, X, Send, Bot, DollarSign, Activity, FileText, ChevronUp, ChevronDown } from 'lucide-react';
import { parseAndExecuteLocalAiIntent } from '../services/localAiParser.js';
import { SpendTrackApi, isLocalFirstMode } from '../services/api.js';
import { confirmLocalCfoDraft, cancelLocalCfoDraft } from '../services/localCfoDrafts.js';
import { Expense, RecurringExpense, CategoryItem } from '../types.js';
import { AI_CFO_POSITION_KEY, AiCfoPosition, clampAiCfoPosition, getDefaultAiCfoPosition, resetAiCfoPosition } from '../utils/aiCfoPosition.js';

const readPosition = (): AiCfoPosition => {
  try {
    const stored = JSON.parse(localStorage.getItem(AI_CFO_POSITION_KEY) || 'null');
    if (stored && Number.isFinite(stored.left) && Number.isFinite(stored.top)) return clampAiCfoPosition(stored);
  } catch { /* Ignore malformed preference and use a safe default. */ }
  return getDefaultAiCfoPosition();
};

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
}

interface FloatingAiCopilotProps {
  activeTab?: string;
  onRefreshData?: () => void;
  expenses?: Expense[];
  recurringExpenses?: RecurringExpense[];
  categories?: CategoryItem[];
  incomes?: any[];
  investments?: any[];
  savings?: any[];
  emis?: any[];
}

const renderCopilotText = (text: string) => text.split('\n').map((line, index, lines) => (
  <React.Fragment key={`${index}-${line}`}>
    {line.replace(/\*\*/g, '').replace(/`/g, '')}
    {index < lines.length - 1 && <br />}
  </React.Fragment>
));

export const FloatingAiCopilot: React.FC<FloatingAiCopilotProps> = ({ activeTab, onRefreshData, expenses = [], recurringExpenses = [], categories = [], incomes = [], investments = [], savings = [], emis = [] }) => {
  const [position, setPosition] = useState<AiCfoPosition>(readPosition);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<{ id: string; type: string; payload: Record<string, unknown> } | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init-1',
      sender: 'ai',
      text: 'Good day! I am your SpendTrack AI CFO. Ask me to record spending, add salary, check EMI dates, or analyze savings.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; startPosition: AiCfoPosition; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleReset = () => setPosition(getDefaultAiCfoPosition());
    const handleResize = () => setPosition((current) => clampAiCfoPosition(current));
    window.addEventListener('spendtrack-ai-cfo-reset', handleReset);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('spendtrack-ai-cfo-reset', handleReset);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(AI_CFO_POSITION_KEY, JSON.stringify(position)); } catch { /* best effort */ }
  }, [position]);

  if (activeTab === 'ai') return null;

  const updatePosition = (next: AiCfoPosition) => {
    const safe = clampAiCfoPosition(next);
    setPosition(safe);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 && event.pointerType !== 'touch') return;
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, startPosition: position, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    if (drag.moved) updatePosition({ left: drag.startPosition.left + dx, top: drag.startPosition.top + dy });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (drag?.pointerId === event.pointerId) {
      suppressClickRef.current = drag.moved;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      dragRef.current = null;
    }
  };

  const handleLauncherClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressClickRef.current) { suppressClickRef.current = false; event.preventDefault(); return; }
    setIsOpen(true);
  };

  const handleLauncherKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 32 : 12;
    const moves: Record<string, AiCfoPosition> = {
      ArrowLeft: { left: position.left - step, top: position.top },
      ArrowRight: { left: position.left + step, top: position.top },
      ArrowUp: { left: position.left, top: position.top - step },
      ArrowDown: { left: position.left, top: position.top + step },
    };
    if (moves[event.key]) { event.preventDefault(); updatePosition(moves[event.key]); }
  };

  const handleSendPrompt = async (promptText?: string) => {
    const textToSend = promptText || query;
    if (!textToSend.trim()) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!promptText) setQuery('');
    setLoading(true);

    try {
      let result: { message: string; draft?: { id: string; type: string; payload: Record<string, unknown> } };
      try {
        // Local-first mode never sends financial context to the server AI CFO.
        // The deterministic parser reads the already-loaded local repository
        // context and writes through the owner-scoped local API adapter.
        if (isLocalFirstMode()) throw new Error('local-first');
        result = await SpendTrackApi.askCfo(textToSend);
      } catch {
        result = await parseAndExecuteLocalAiIntent(textToSend, { expenses, recurringExpenses, categories, incomes, investments, savings, emis, onRefreshData });
      }
      if (result.draft) setPendingDraft(result.draft);

      const aiMsg: Message = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: result.message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          sender: 'ai',
          text: 'Unable to complete AI action right now. Please try again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const confirmDraft = async () => { if (!pendingDraft) return; if (isLocalFirstMode()) await confirmLocalCfoDraft(pendingDraft.id); else await SpendTrackApi.confirmCfoDraft(pendingDraft.id); setPendingDraft(null); onRefreshData?.(); };
  const cancelDraft = async () => { if (!pendingDraft) return; if (isLocalFirstMode()) cancelLocalCfoDraft(pendingDraft.id); else await SpendTrackApi.cancelCfoDraft(pendingDraft.id); setPendingDraft(null); };

  return (
    <div className="fixed z-50" style={{ left: position.left, top: position.top, touchAction: 'none' }}>
      {/* Floating Copilot Button */}
      {!isOpen && (
        <button
          type="button"
          ref={launcherRef}
          onClick={handleLauncherClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleLauncherKeyDown}
          aria-label="Open AI CFO Copilot"
          aria-roledescription="Draggable AI CFO launcher. Use arrow keys to reposition."
          className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-full bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 text-white font-extrabold text-xs flex items-center gap-1.5 sm:gap-2 shadow-xl hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-violet-400/50 transition-all cursor-pointer border border-violet-400/40 shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-pulse shrink-0" />
          <span className="text-[11px] sm:text-xs tracking-tight">AI CFO</span>
        </button>
      )}

      {/* Expanded Copilot Drawer */}
      {isOpen && (
        <div className="bg-slate-900 border border-violet-500/30 w-[calc(100vw-24px)] sm:w-[380px] h-[480px] sm:h-[520px] max-h-[calc(100vh-100px)] rounded-[24px] sm:rounded-[28px] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="p-4 bg-gradient-to-r from-violet-950 via-slate-900 to-indigo-950 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-violet-500/20 text-violet-400 flex items-center justify-center border border-violet-500/30">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white">SpendTrack AI CFO</h3>
                <p className="text-[10px] text-violet-300">Device-local financial copilot</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Prompts Bar */}
          <div className="p-2.5 bg-slate-950/60 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto text-[11px] font-semibold text-slate-300 no-scrollbar">
            <button
              onClick={() => handleSendPrompt('I spent ₹240 at Swiggy')}
              className="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-violet-900/40 text-violet-300 border border-violet-500/20 whitespace-nowrap cursor-pointer"
            >
              Swiggy Spend
            </button>
            <button
              onClick={() => handleSendPrompt('Add ₹5000 salary')}
              className="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-violet-900/40 text-violet-300 border border-violet-500/20 whitespace-nowrap cursor-pointer"
            >
              Add Salary
            </button>
            <button
              onClick={() => handleSendPrompt('Show this month\'s spending')}
              className="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-violet-900/40 text-violet-300 border border-violet-500/20 whitespace-nowrap cursor-pointer"
            >
              Month Spend
            </button>
            <button
              onClick={() => handleSendPrompt('How much can I save?')}
              className="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-violet-900/40 text-violet-300 border border-violet-500/20 whitespace-nowrap cursor-pointer"
            >
              Savings
            </button>
            <button
              onClick={() => handleSendPrompt('When is my next EMI?')}
              className="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-violet-900/40 text-violet-300 border border-violet-500/20 whitespace-nowrap cursor-pointer"
            >
              Next EMI
            </button>
          </div>

          {/* Chat Messages Log */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`p-3 rounded-[16px] max-w-[85%] text-xs font-medium leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-tr-none shadow-md'
                      : 'bg-slate-800 text-slate-200 border border-slate-700/60 rounded-tl-none'
                  }`}
                >
                  {renderCopilotText(m.text)}
                </div>
                <span className="text-[9px] text-slate-500 mt-1 px-1">{m.timestamp}</span>
              </div>
            ))}
            {pendingDraft && <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-3 text-xs space-y-2"><strong>Review before saving</strong><pre className="whitespace-pre-wrap text-[10px]">{JSON.stringify(pendingDraft.payload, null, 2)}</pre><div className="flex gap-2"><button type="button" onClick={confirmDraft} className="rounded-lg bg-emerald-600 px-2 py-1 font-bold">Confirm</button><button type="button" onClick={cancelDraft} className="rounded-lg bg-slate-700 px-2 py-1 font-bold">Cancel</button></div></div>}

            {loading && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-800 text-slate-400 text-xs w-fit">
                <div className="w-3 h-3 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
                <span>AI CFO is analyzing stats...</span>
              </div>
            )}
          </div>

          {/* Input Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendPrompt();
            }}
            className="p-3 bg-slate-950 border-t border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="Ask AI CFO..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
            />
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="p-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
