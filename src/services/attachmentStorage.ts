import { getUnlockedStorageKey } from './secureStorageKeyManager.js';
export type AttachmentKind = 'receipts' | 'documents' | 'qr' | 'other';
export interface AttachmentMetadata { id: string; ownerKey: string; kind: AttachmentKind; mimeType: string; size: number; createdAt: string; updatedAt: string; storage: 'opfs' | 'idb'; recordId?: string; }
const DB_NAME = 'SpendTrackAttachmentDB'; const DB_VERSION = 1; const META = 'metadata'; const BLOBS = 'blobs';
const root = 'spendtrack-attachments';
function assertOwner(owner: string): string { const v = owner.trim(); if (!v || v.includes(':') || v.length > 256) throw new Error('A verified owner key is required.'); return v; }
function idb(): Promise<IDBDatabase> { if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Attachment storage is unavailable.')); return new Promise((resolve, reject) => { const r = indexedDB.open(DB_NAME, DB_VERSION); r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'id' }); if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS, { keyPath: 'id' }); }; r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(new Error('Unable to open attachment storage.')); }); }
async function encryptBlob(blob: Blob): Promise<Blob> { const key = await getUnlockedStorageKey(); const raw = new Uint8Array(await blob.arrayBuffer()); const iv = crypto.getRandomValues(new Uint8Array(12)); const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, raw); return new Blob([JSON.stringify({ v: 1, alg: 'AES-256-GCM', iv: bytes(iv), data: bytes(new Uint8Array(cipher)) })], { type: 'application/vnd.spendtrack.encrypted' }); }
async function decryptBlob(blob: Blob, mimeType: string): Promise<Blob> { const envelope=JSON.parse(await blob.text()); if(envelope.v!==1||envelope.alg!=='AES-256-GCM') throw new Error('Unsupported attachment envelope.'); const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(atob(envelope.iv),c=>c.charCodeAt(0))},await getUnlockedStorageKey(),Uint8Array.from(atob(envelope.data),c=>c.charCodeAt(0))); return new Blob([plain],{type:mimeType}); }
function bytes(value: Uint8Array): string { let s=''; for(const b of value)s+=String.fromCharCode(b); return btoa(s); }
async function persistFallback(meta: AttachmentMetadata, blob: Blob): Promise<void> { const db=await idb(); await new Promise<void>((resolve,reject)=>{const tx=db.transaction([META,BLOBS],'readwrite'); tx.objectStore(META).put(meta); tx.objectStore(BLOBS).put({id:meta.id, blob}); tx.oncomplete=()=>resolve(); tx.onerror=()=>reject(new Error('Attachment persistence failed.'));}); }
export const AttachmentStorage = {
  async exportPortable(ownerKey: string): Promise<Array<{ metadata: AttachmentMetadata; base64: string }>> {
    const records: Array<{ metadata: AttachmentMetadata; base64: string }> = [];
    let total = 0;
    for (const metadata of await this.list(ownerKey)) {
      const blob = await this.read(ownerKey, metadata.id);
      total += blob.size;
      if (total > 50 * 1024 * 1024) throw new Error('Attachments exceed the 50 MB backup limit.');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
      records.push({ metadata, base64: btoa(binary) });
    }
    return records;
  },
  async importPortable(ownerKey: string, records: Array<{ metadata: AttachmentMetadata; base64: string }>): Promise<{ imported: number; skipped: number }> {
    let imported = 0; let skipped = 0;
    for (const record of records || []) {
      if (!record?.metadata?.id || !record.base64 || (await this.list(ownerKey)).some((item) => item.id === record.metadata.id)) { skipped++; continue; }
      const bytes = Uint8Array.from(atob(record.base64), (character) => character.charCodeAt(0));
      const blob = new Blob([bytes], { type: record.metadata.mimeType });
      await this.save(ownerKey, record.metadata.kind, blob, record.metadata.recordId);
      imported++;
    }
    return { imported, skipped };
  },
  async save(ownerKey: string, kind: AttachmentKind, input: Blob, recordId?: string): Promise<AttachmentMetadata> {
    const owner=assertOwner(ownerKey); if (!(input instanceof Blob) || input.size > 15*1024*1024) throw new Error('Attachment is invalid or exceeds the 15 MB limit.');
    const id=crypto.randomUUID(); const now=new Date().toISOString(); const encrypted=await encryptBlob(input); let storage:'opfs'|'idb'='idb';
    try { const nav:any=navigator; if (nav.storage?.getDirectory) { const dir=await nav.storage.getDirectory(); const app=await dir.getDirectoryHandle(root,{create:true}); const ownerDir=await app.getDirectoryHandle(owner,{create:true}); const file=await ownerDir.getFileHandle(`${id}.bin`,{create:true}); const writable=await file.createWritable(); await writable.write(await encrypted.arrayBuffer()); await writable.close(); storage='opfs'; } } catch { storage='idb'; }
    const meta={id,ownerKey:owner,kind,mimeType:input.type||'application/octet-stream',size:input.size,createdAt:now,updatedAt:now,storage,recordId};
    if (storage==='idb') await persistFallback(meta, encrypted); else { const db=await idb(); await new Promise<void>((resolve,reject)=>{const tx=db.transaction(META,'readwrite');tx.objectStore(META).put(meta);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(new Error('Attachment metadata persistence failed.'));}); }
    return meta;
  },
  async list(ownerKey:string):Promise<AttachmentMetadata[]> { const owner=assertOwner(ownerKey); const db=await idb(); return new Promise((resolve,reject)=>{const r=db.transaction(META,'readonly').objectStore(META).getAll();r.onsuccess=()=>resolve((r.result as AttachmentMetadata[]).filter(x=>x.ownerKey===owner));r.onerror=()=>reject(new Error('Unable to list attachments.'));}); },
  async read(ownerKey:string,id:string):Promise<Blob>{const owner=assertOwner(ownerKey);const meta=(await this.list(owner)).find(x=>x.id===id);if(!meta)throw new Error('Attachment not found.');let encrypted:Blob;try{const nav:any=navigator;if(meta.storage==='opfs'&&nav.storage?.getDirectory){const dir=await nav.storage.getDirectory();const app=await dir.getDirectoryHandle(root);const od=await app.getDirectoryHandle(owner);const file=await od.getFileHandle(`${id}.bin`);encrypted=await file.getFile();}else{const db=await idb();encrypted=await new Promise<Blob>((resolve,reject)=>{const r=db.transaction(BLOBS,'readonly').objectStore(BLOBS).get(id);r.onsuccess=()=>r.result?.blob?resolve(r.result.blob):reject(new Error('Attachment content is missing.'));r.onerror=()=>reject(new Error('Unable to read attachment.'));});}}catch{throw new Error('Attachment content is unavailable; metadata was preserved for recovery.');}return decryptBlob(encrypted,meta.mimeType);},
  async replace(ownerKey:string,id:string,input:Blob):Promise<AttachmentMetadata>{const owner=assertOwner(ownerKey);await this.remove(owner,id);return this.save(owner,'other',input);},
  async remove(ownerKey:string,id:string):Promise<void>{const owner=assertOwner(ownerKey);const meta=(await this.list(owner)).find(x=>x.id===id);if(!meta)return;try{const nav:any=navigator;if(meta.storage==='opfs'&&nav.storage?.getDirectory){const dir=await nav.storage.getDirectory();const app=await dir.getDirectoryHandle(root);const od=await app.getDirectoryHandle(owner);await od.removeEntry(`${id}.bin`);} }catch{} const db=await idb(); await new Promise<void>((resolve,reject)=>{const tx=db.transaction([META,BLOBS],'readwrite');tx.objectStore(META).delete(id);tx.objectStore(BLOBS).delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(new Error('Attachment deletion failed.'));});},
};
