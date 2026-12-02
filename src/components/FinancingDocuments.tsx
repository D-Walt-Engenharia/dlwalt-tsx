'use client';

import { useState, type FormEvent } from 'react';
import api from '@/lib/api';

export type FinancingDocument = { id: string; name: string; received: boolean };
type Change = { action: 'request'; name: string } | { action: 'setReceived'; id: string; received: boolean } | { action: 'remove'; id: string };
type Props = { id: number; documents: FinancingDocument[]; onSaved: (id: number, result: FinancingDocument[]) => void };

export default function FinancingDocuments({ id, documents, onSaved }: Props) {
  const [name, setName] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function update(change: Change) {
    if (pending) return;
    setPending(true); setError('');
    try {
      const response = await api.patch('/financial/credit-analysis/' + id + '/documents', change);
      const list = response.data?.data?.documents;
      if (!Array.isArray(list)) throw new Error();
      onSaved(id, list);
      if (change.action === 'request') setName('');
    } catch { setError('Não foi possível salvar a alteração. Confira seu acesso e tente novamente.'); }
    finally { setPending(false); }
  }
  function add(e: FormEvent) { e.preventDefault(); if (name.trim()) void update({ action: 'request', name: name.trim() }); }
  return <section className="mb-6 rounded-xl border border-white/10 p-4" aria-labelledby="requested-documents">
    <h4 id="requested-documents" className="font-semibold text-green-400">Documentos solicitados pela financeira</h4>
    <p className="mt-1 text-sm text-gray-300">{documents.length ? 'Marque cada documento recebido pela equipe.' : 'Nenhum documento solicitado para este pedido.'}</p>
    <ul className="my-3 space-y-2">{documents.map(doc => <li key={doc.id} className="flex items-center justify-between gap-2">
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={pending} checked={doc.received} onChange={e => void update({ action: 'setReceived', id: doc.id, received: e.target.checked })} />{doc.name} · {doc.received ? 'Recebido' : 'Pendente'}</label>
      <button type="button" className="text-xs text-gray-300 underline" disabled={pending} aria-label={'Retirar ' + doc.name} onClick={() => void update({ action: 'remove', id: doc.id })}>Retirar</button>
    </li>)}</ul>
    <form onSubmit={add} className="flex flex-wrap items-end gap-2">
      <label className="min-w-40 flex-1 text-sm text-gray-300">Documento exigido neste caso
        <input className="mt-1 block w-full rounded-lg border border-white/20 bg-zinc-900 p-2 text-white" value={name} onChange={e => setName(e.target.value)} maxLength={120} />
      </label><button type="submit" disabled={pending || !name.trim()} className="rounded-lg border border-green-500/40 px-3 py-2 text-sm text-green-300 disabled:opacity-50">Adicionar</button>
    </form>
    {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
  </section>;
}
