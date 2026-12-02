'use client';

import { useEffect, useRef, useState, type FormEvent, type HTMLAttributes } from 'react';
import Link from 'next/link';
import { isAxiosError } from 'axios';
import api from '@/lib/api';
import { formatMoneyBRL, getFinancingReceipt, moneyDraftToApiValue, sanitizeMoneyDraft } from '@/lib/financing';
import { GA4_MEASUREMENT_ID, trackConfirmedAnalyticsLead } from '@/lib/analytics';
import { createFinancingFunnelTracker } from '@/lib/financing-funnel';
import { initializeFinancingPixel, trackFinancingLead } from '@/lib/financing-meta-pixel';
import { trackFinancingRegistration } from '@/lib/financing-tracking';
import { initialConversation, normalizePhone, normalizeCpf, validateConversationStep, type ConversationalForm } from '@/lib/conversational-financing';
import FinancingFrame from './FinancingFrame';
import FinancingAddress from './FinancingAddress';
import { FinancingSending, FinancingSuccess } from './FinancingStatus';

const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);
function maskPhone(value: string) {
  const n = digits(value, 11);
  if (n.length <= 2) return n ? '(' + n : '';
  const stop = n.length > 10 ? 7 : 6;
  return '(' + n.slice(0, 2) + ') ' + n.slice(2, stop) + (n.length > stop ? '-' + n.slice(stop) : '');
}
const maskCep = (v: string) => v.slice(0, 5) + (v.length > 5 ? '-' + v.slice(5) : '');
const maskCpf = (s: string) => s.slice(0, 3) + (s.length > 3 ? '.' + s.slice(3, 6) : '') + (s.length > 6 ? '.' + s.slice(6, 9) : '') + (s.length > 9 ? '-' + s.slice(9, 11) : '');

function newSubmissionKey() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
}

export default function ConversationalFinancing() {
  const [form, setForm] = useState<ConversationalForm>({ ...initialConversation });
  const [step, setStep] = useState(0);
  const [backwards, setBackwards] = useState(false);
  const [error, setError] = useState('');
  const [editingAddress, setEditingAddress] = useState(false);
  const [cepState, setCepState] = useState<'idle'|'searching'|'found'|'manual'>('idle');
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [retry, setRetry] = useState(false);
  const key = useRef('');
  const inFlight = useRef(false);
  const conversionEventId = useRef('');
  const [funnel] = useState(() => createFinancingFunnelTracker((name, params) => {
    const browser = window as Window & { gtag?: (...args: unknown[]) => void };
    browser.gtag?.('event', name, { ...params, send_to: GA4_MEASUREMENT_ID });
  }));
  const heading = useRef<HTMLHeadingElement>(null);
  const touched = useRef(false);
  const firstName = form.fullName.trim().split(/\s+/)[0] || '';

  function change<K extends keyof ConversationalForm>(field: K, value: ConversationalForm[K]) {
    setForm(current => ({ ...current, [field]: value }));
    setError('');
  }
  function changeCep(value: string) {
    const zipcode = digits(value, 8);
    if (zipcode === form.zipcode) return;
    setForm(current => ({ ...current, zipcode, street: '', district: '', houseNumber: '', city: '', state: '' }));
    setCepState(zipcode.length === 8 ? 'searching' : 'idle');
    setEditingAddress(false);
    setError('');
  }
  useEffect(() => { initializeFinancingPixel(); }, []);
  useEffect(() => {
    funnel.view(step);
    if (!touched.current) return;
    const target = receipt ? document.getElementById('financing-success-heading') : sending ? document.getElementById('financing-loading-heading') : heading.current;
    target?.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 840px)').matches) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [funnel, step, receipt, sending]);
  useEffect(() => {
    const cep = form.zipcode;
    if (cep.length !== 8) return;
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(() => controller.abort(), 4500);
    void (async () => {
      try {
        const res = await fetch('https://viacep.com.br/ws/' + cep + '/json/', { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!data || data.erro || digits(String(data.cep || ''), 8) !== cep) throw new Error();
        if (!active) return;
        const str = (v: unknown) => typeof v === 'string' ? v.trim() : '';
        const result = { street: str(data.logradouro), district: str(data.bairro), city: str(data.localidade), state: str(data.uf).toUpperCase() };
        setForm(current => current.zipcode === cep ? { ...current, ...result } : current);
        const complete = !!(result.street && result.city && result.state);
        setEditingAddress(!complete); setCepState(complete ? 'found' : 'manual');
        if (!complete) funnel.error(3, 'cep_address_incomplete');
      } catch {
        if (active) {
          setEditingAddress(true); setCepState('manual');
          funnel.error(3, 'cep_lookup_failed');
        }
      } finally { window.clearTimeout(timer); }
    })();
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [form.zipcode, funnel]);

  async function submit() {
    if (inFlight.current || receipt) return;
    inFlight.current = true; setSending(true); setRetry(false); setError('');
    const since = performance.now();
    let receiptMissing = false;
    try {
      const submissionKey = key.current || (key.current = newSubmissionKey());
      funnel.attempt();
      const response = await api.post('/financial/conversational-lead', {
        ...form, fullName: form.fullName.trim(), phone: normalizePhone(form.phone), cpf: normalizeCpf(form.cpf),
        energyBillValue: moneyDraftToApiValue(form.energyBillValue), submissionKey, flowVersion: 2,
      }, { timeout: 30000 });
      const saved = getFinancingReceipt(response.data);
      if (!saved) {
        receiptMissing = true;
        throw new Error('Registro sem confirmação');
      }
      // Show a complete sweep even on a fast response. Reduced-motion visitors can proceed immediately.
      const wait = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1700 - (performance.now() - since);
      if (wait > 0) await new Promise(resolve => window.setTimeout(resolve, wait));
      setReceipt(saved.registrationId);
      funnel.confirmed();
      // Deduplicate this request with an independent random measurement ID,
      // not the customer's CRM record/protocol or any form answer.
      try {
        const eventId = conversionEventId.current || (conversionEventId.current = newSubmissionKey());
        for (const track of [trackConfirmedAnalyticsLead, trackFinancingLead, trackFinancingRegistration]) {
          try { track(eventId); } catch { /* Optional measurement; retrying must not be required. */ }
        }
      } catch { /* A confirmed submission succeeds independently of measurement. */ }
    } catch (cause) {
      const status = isAxiosError(cause) ? cause.response?.status : undefined;
      const message = isAxiosError(cause) ? cause.response?.data?.message : undefined;
      const timedOut = isAxiosError(cause) && (cause.code === 'ECONNABORTED' || cause.code === 'ETIMEDOUT');
      funnel.error(5, receiptMissing ? 'request_unconfirmed' : timedOut ? 'request_timeout' :
        status === 400 || status === 409 ? 'request_rejected' : 'request_failed');
      setError((status === 400 || status === 409) && typeof message === 'string' ? message : 'Não conseguimos confirmar o envio. Tente novamente ou fale com a DWalt. Suas respostas continuam aqui.');
      setRetry(true);
    } finally { inFlight.current = false; setSending(false); }
  }
  function next(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current || receipt || (step === 3 && cepState === 'searching')) return;
    touched.current = true;
    funnel.start();
    const problem = validateConversationStep(step, form);
    if (problem) { setError(problem); funnel.invalid(step); return; }
    funnel.advance(step);
    if (step === 5) { void submit(); return; }
    setBackwards(false); setError(''); setStep(step + 1);
  }
  function previous() { if (!inFlight.current && step) { touched.current = true; setBackwards(true); setError(''); setStep(step - 1); } }
  const editing = editingAddress || cepState === 'manual';
  const titles = ['Quanto você paga de energia por mês?', 'Qual é o seu nome completo?', 'Em qual WhatsApp você quer receber o resultado?', 'Qual é o CEP do imóvel?', editing ? 'Vamos conferir o endereço?' : 'Qual é o número do imóvel?', 'Qual é o seu CPF?'];
  const descriptions = ['Pode ser uma média das suas últimas contas de luz.', 'Já anotei a conta de ' + formatMoneyBRL(form.energyBillValue) + '. Agora vamos preparar a simulação em seu nome.', 'Inclua o DDD para a equipe da DWalt falar com você.', 'Vou buscar o endereço onde você quer instalar os painéis solares.', editing ? 'Confira os dados do imóvel e complete o que faltar.' : 'Encontrei este endereço pelo CEP ' + maskCep(form.zipcode) + '.', 'Com ele, a DWalt identifica o titular do pedido de análise do financiamento.'];
  const greet = step === 2 ? 'Prazer, ' + firstName + '!' : step === 5 ? 'Falta pouco, ' + firstName + '!' : '';
  function field(id: string, label: string, value: string, placeholder: string, mode: HTMLAttributes<HTMLInputElement>['inputMode'], complete: string, onValue: (v: string) => void, maxLength: number) {
    return <div className={'field-wrap' + (step === 0 ? ' currency' : '')}>{step === 0 && <span aria-hidden="true">R$</span>}
      <input id={id} aria-label={label} aria-describedby="financing-help financing-error" aria-invalid={!!error || undefined} type={mode === 'tel' ? 'tel' : 'text'} inputMode={mode}
        autoComplete={complete} maxLength={maxLength} value={value} placeholder={placeholder} onChange={e => onValue(e.target.value)} /></div>;
  }
  return <FinancingFrame step={step} sending={sending} submitted={!!receipt}>
    {receipt ? <FinancingSuccess name={firstName} phone={maskPhone(form.phone)} protocol={receipt} /> : sending ? <FinancingSending /> :
      <form onSubmit={next} noValidate onChangeCapture={funnel.start}>
        <div key={step} className={'step-body ' + (backwards ? 'move-back' : 'move-forward')}>
          {greet && <p className="greeting">{greet}</p>}
          <h2 id="financing-question" ref={heading} tabIndex={-1}>{titles[step]}</h2>
          <p id="financing-help" className="help">{descriptions[step]}</p>
          <div className="fields">
            {step === 0 && field('energyBillValue', 'Valor mensal da conta de energia, em reais', form.energyBillValue, '0,00', 'decimal', 'off', v => change('energyBillValue', sanitizeMoneyDraft(v)), 18)}
            {step === 1 && field('fullName', 'Nome completo', form.fullName, 'Seu nome completo', 'text', 'name', v => change('fullName', v), 150)}
            {step === 2 && field('phone', 'WhatsApp com DDD', maskPhone(form.phone), '(69) 99999-9999', 'tel', 'tel-national', v => change('phone', digits(v, 11)), 17)}
            {step === 3 && field('zipcode', 'CEP do imóvel', maskCep(form.zipcode), '00000-000', 'numeric', 'postal-code', changeCep, 10)}
            {step === 3 && cepState === 'searching' && <p className="lookup-note" role="status">Consultando o CEP…</p>}
            {step === 4 && <FinancingAddress form={form} editing={editing} onChange={change} onEdit={() => { setEditingAddress(true); requestAnimationFrame(() => document.getElementById('street')?.focus()); }} />}
            {step === 5 && <>{field('cpf', 'CPF do titular', maskCpf(form.cpf), '000.000.000-00', 'numeric', 'off', v => change('cpf', digits(v, 11)), 15)}
              <label className="privacy"><input type="checkbox" checked={form.privacyAccepted} onChange={e => change('privacyAccepted', e.target.checked)} />
                <span>Li a <Link href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</Link> e solicito a análise do financiamento.</span></label></>}
          </div>
          <p className="error" id="financing-error" role="alert" hidden={!error}>{error}</p>
          <div className="actions"><button className="primary" type="submit" disabled={step === 3 && cepState === 'searching'}>{step === 5 ? retry ? 'Tentar novamente' : 'Solicitar minha simulação' : step === 3 ? 'Buscar endereço' : 'Continuar'}</button>
            {step > 0 && <button className="back" type="button" onClick={previous}>Voltar</button>}</div>
        </div>
      </form>}
  </FinancingFrame>;
}
