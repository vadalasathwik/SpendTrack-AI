import { getStoredUserProfile } from './authService.js';
import { createLocalFinancialRepository } from './localFinancialRepository.js';

export interface LocalCfoDraft { id: string; ownerKey: string; type: 'expense' | 'income'; payload: Record<string, unknown>; mutationId: string; createdAt: string; }
const drafts = new Map<string, LocalCfoDraft>();
export function clearLocalCfoDrafts(): void { drafts.clear(); }
function owner(): string { const key=String(getStoredUserProfile()?.id||''); if(!key) throw new Error('A verified local account is required.'); return key; }
export function createLocalCfoDraft(type: LocalCfoDraft['type'], payload: Record<string, unknown>): LocalCfoDraft { const item={id:crypto.randomUUID(),ownerKey:owner(),type,payload,mutationId:`cfo_${crypto.randomUUID()}`,createdAt:new Date().toISOString()}; drafts.set(item.id,item); return item; }
export function cancelLocalCfoDraft(id:string): void { const item=drafts.get(id); if(item && item.ownerKey===owner()) drafts.delete(id); }
export async function confirmLocalCfoDraft(id:string): Promise<void> { const item=drafts.get(id); if(!item||item.ownerKey!==owner()) throw new Error('This local draft is no longer available for the active account.'); const repo=createLocalFinancialRepository(item.ownerKey); await repo.atomic([{entity:item.type==='expense'?'expenses':'incomes',action:'create',id:`${item.type}_${item.mutationId}`,value:item.payload as any,mutationId:item.mutationId}]); drafts.delete(id); }
