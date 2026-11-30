export const AI_CFO_POSITION_KEY = 'spendtrack_ai_cfo_position';

export type AiCfoPosition = { left: number; top: number };

export const getDefaultAiCfoPosition = (): AiCfoPosition => ({
  left: Math.max(12, window.innerWidth - 130),
  top: Math.max(88, window.innerHeight - 190),
});

export const clampAiCfoPosition = (position: AiCfoPosition): AiCfoPosition => ({
  left: Math.min(Math.max(12, position.left), Math.max(12, window.innerWidth - 116)),
  top: Math.min(Math.max(76, position.top), Math.max(76, window.innerHeight - 76)),
});

export const resetAiCfoPosition = () => {
  try { localStorage.removeItem(AI_CFO_POSITION_KEY); } catch { /* best effort */ }
  window.dispatchEvent(new CustomEvent('spendtrack-ai-cfo-reset'));
};
