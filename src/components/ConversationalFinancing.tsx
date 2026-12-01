'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, LoaderCircle, MessageCircle, ShieldCheck, AlertCircle } from 'lucide-react';
import api from '@/lib/api';
import { getFinancingReceipt, moneyDraftToApiValue, sanitizeMoneyDraft } from '@/lib/financing';
import { trackConfirmedAnalyticsLead } from '@/lib/analytics';
import { initializeFinancingPixel, trackFinancingLead } from '@/lib/financing-meta-pixel';
import { trackFinancingRegistration } from '@/lib/financing-tracking';
import { COMPANY_INFO } from '@/lib/data/company';
import {
  initialConversation, normalizeCpf, normalizePhone, validateConversationStep,
  type ConversationalForm,
} from '@/lib/conversational-financing';

const TOTAL_STEPS = 7;
const INPUT_CLASS = 'h-14 w-full rounded-xl border border-[#456276] bg-[#071827] px-4 text-base text-white placeholder:text-[#8497A6] outline-none transition-colors focus:border-[#64EFA5] focus:ring-2 focus:ring-[#64EFA5]/20';
const LABEL_CLASS = 'mb-2 block text-sm font-medium text-[#D9E6EE]';

const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);
function maskPhone(value: string): string {
  const n = digits(value, 11);
  if (n.length <= 2) return n ? '(' + n : '';
  if (n.length <= 7) return '(' + n.slice(0, 2) + ') ' + n.slice(2);
  return '(' + n.slice(0, 2) + ') ' + n.slice(2, n.length === 11 ? 7 : 6) + '-' + n.slice(n.length === 11 ? 7 : 6);
}
function maskCep(value: string): string {
  const n = digits(value, 8);
  return n.length > 5 ? n.slice(0, 5) + '-' + n.slice(5) : n;
}
function maskCpf(value: string): string {
  const n = digits(value, 11);
  return n.slice(0, 3) + (n.length > 3 ? '.' + n.slice(3, 6) : '') +
    (n.length > 6 ? '.' + n.slice(6, 9) : '') + (n.length > 9 ? '-' + n.slice(9) : '');
}

export default function ConversationalFinancing() {
  const [form, setForm] = useState<ConversationalForm>(() => ({ ...initialConversation }));
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [cepMessage, setCepMessage] = useState('');
  const [cepLoading, setCepLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [registrationId, setRegistrationId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const submittingRef = useRef(false);
  const submissionKeyRef = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const firstName = form.fullName.trim().split(/\s+/)[0] || '';
  function change<K extends keyof ConversationalForm>(field: K, value: ConversationalForm[K]) {
    setForm(previous => ({ ...previous, [field]: value }));
    setError(null);
  }

  useEffect(() => {
    initializeFinancingPixel();
  }, []);

  // Anonymous step events, without CPF, WhatsApp or other form content.
  useEffect(() => {
    if (step === 0) return;
    try {
      const browser = window as Window & { gtag?: (...args: unknown[]) => void };
      browser.gtag?.('event', 'financing_conversation_step', { step_number: step + 1 });
    } catch { /* Tracking never interrupts an application. */ }
  }, [step]);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [step, isLoading, submitted]);

  useEffect(() => {
    const cep = digits(form.zipcode, 8);
    if (cep.length !== 8) return;
    const controller = new AbortController();
    setCepMessage('Consultando seu CEP…');
    setCepLoading(true);
    void (async () => {
      try {
        const response = await fetch('https://viacep.com.br/ws/' + cep + '/json/', { signal: controller.signal });
        if (!response.ok) throw new Error('CEP indisponível');
        const result: unknown = await response.json();
        if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error('CEP inválido');
        const address = result as Record<string, unknown>;
        if (address.erro) throw new Error('CEP não encontrado');
        if (controller.signal.aborted) return;
        setForm(previous => {
          if (digits(previous.zipcode, 8) !== cep) return previous;
          return {
            ...previous,
            street: previous.street || (typeof address.logradouro === 'string' ? address.logradouro : ''),
            city: previous.city || (typeof address.localidade === 'string' ? address.localidade : ''),
            state: previous.state || (typeof address.uf === 'string' ? address.uf : ''),
          };
        });
        setCepMessage('Endereço localizado! Confira os dados na próxima etapa.');
      } catch {
        if (!controller.signal.aborted) setCepMessage('Você poderá informar seu endereço manualmente na próxima etapa.');
      } finally {
        if (!controller.signal.aborted) setCepLoading(false);
      }
    })();
    return () => controller.abort();
  }, [form.zipcode]);

  function next() {
    const message = validateConversationStep(step, form);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    if (step === TOTAL_STEPS - 1) {
      void submit();
    } else {
      setStep(previous => previous + 1);
    }
  }

  function previous() {
    if (step === 0 || isLoading) return;
    setError(null);
    setStep(current => current - 1);
  }

  async function submit() {
    if (submittingRef.current || submitted) return;
    // Stable per attempt/retry; the server enforces uniqueness for this key.
    if (!submissionKeyRef.current && typeof window.crypto?.randomUUID === 'function') {
      submissionKeyRef.current = window.crypto.randomUUID();
    }
    submittingRef.current = true;
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.post('/financial/conversational-lead', {
        fullName: form.fullName.trim(),
        phone: normalizePhone(form.phone),
        cpf: normalizeCpf(form.cpf),
        energyBillValue: moneyDraftToApiValue(form.energyBillValue),
        zipcode: digits(form.zipcode, 8),
        street: form.street.trim(),
        houseNumber: form.houseNumber.trim(),
        city: form.city.trim(),
        state: form.state.trim().toUpperCase(),
        privacyAccepted: form.privacyAccepted,
        submissionKey: submissionKeyRef.current,
      }, { timeout: 30000 });
      const receipt = getFinancingReceipt(response.data);
      if (!receipt) throw new Error('Registro sem confirmação');
      setRegistrationId(receipt.registrationId);
      setSubmitted(true);
      try { trackConfirmedAnalyticsLead(receipt.registrationId); } catch { /* Optional. */ }
      try { trackFinancingLead(receipt.registrationId); } catch { /* Optional. */ }
      try { trackFinancingRegistration(receipt.registrationId); } catch { /* Optional. */ }
    } catch {
      setError('Não foi possível confirmar o cadastro. Seus dados continuam preenchidos. Confira com nossa equipe antes de reenviar.');
    } finally {
      submittingRef.current = false;
      setIsLoading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isLoading && !submitted) next();
  }

  if (submitted) {
    return (
      <section className="financing-status-enter space-y-5 py-6 text-center" aria-labelledby="financing-success-heading">
        <div className="financing-success-mark mx-auto flex h-20 w-20 items-center justify-center rounded-full">
          <CheckCircle2 aria-hidden="true" className="h-10 w-10 text-[#66eb99]" />
        </div>
        <h2 ref={headingRef} tabIndex={-1} id="financing-success-heading" className="text-2xl font-extrabold outline-none">Recebemos sua solicitação, {firstName}!</h2>
        <p className="text-[#CDDBE6]">Nossa equipe vai preparar sua simulação de financiamento e entrar em contato pelo WhatsApp informado.</p>
        {registrationId && <p className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm">Protocolo: <strong>{registrationId}</strong></p>}
        <p className="text-xs text-[#B6C4D2]">As condições e a aprovação dependem de análise da instituição financeira.</p>
        <Link href="/" className="financing-primary inline-flex h-12 items-center justify-center rounded-xl px-6 font-semibold text-black">Concluir <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" /></Link>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="financing-status-enter flex min-h-72 flex-col items-center justify-center gap-5 text-center" role="status" aria-live="polite">
        <LoaderCircle aria-hidden="true" className="h-12 w-12 animate-spin text-[#60e99a]" />
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">Enviando sua solicitação à DWalt…</h2>
        <p className="text-sm text-[#C6D4DE]">Mantenha esta página aberta enquanto confirmamos o cadastro.</p>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-7 flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-[.16em] text-[#67EBA6]">Assistente DWalt Energia</span>
        <span className="text-xs font-medium tabular-nums text-[#B6C8D6]">{step + 1} de {TOTAL_STEPS}</span>
      </div>
      <div role="progressbar" aria-label="Progresso da solicitação" aria-valuemin={0} aria-valuemax={TOTAL_STEPS} aria-valuenow={step + 1} className="mb-8 h-1.5 overflow-hidden rounded-full bg-[#294257]">
        <div className="h-full rounded-full bg-[#5CE6A0] transition-all duration-300" style={{ width: ((step + 1) / TOTAL_STEPS * 100) + '%' }} />
      </div>

      <form onSubmit={onSubmit} noValidate>
        <div key={step} className="financing-status-enter min-h-64 space-y-5">
          <p className="text-sm font-medium text-[#80E9B5]">
            {step === 0 ? 'Olá! Vamos dar o primeiro passo? ☀️' :
              step === 1 ? 'Perfeito! Vamos personalizar sua simulação.' :
              step === 2 ? 'Prazer, ' + firstName + '! 💚' :
              step === 3 ? 'Estamos avançando, ' + firstName + '!' :
              step === 4 ? 'Localizamos a região do seu projeto.' :
              step === 5 ? 'Falta pouco, ' + firstName + '! ✨' : 'Tudo pronto, ' + firstName + '!'}
          </p>

          <h2 ref={headingRef} tabIndex={-1} className="text-[1.65rem] leading-tight font-bold tracking-tight text-white outline-none">
            {step === 0 ? 'Quanto você paga de energia por mês?' :
              step === 1 ? 'Como podemos chamar você?' :
              step === 2 ? 'Qual é o seu melhor WhatsApp?' :
              step === 3 ? 'Qual é o CEP do imóvel?' :
              step === 4 ? 'Esse é o endereço da sua instalação?' :
              step === 5 ? 'Qual é o seu CPF?' : 'Podemos enviar sua solicitação?'}
          </h2>

          <p id="financing-question-help" className="text-sm leading-relaxed text-[#B6C8D6]">
            {step === 0 ? 'Informe o valor aproximado da sua conta. Nossa equipe usará essa informação para preparar o seu projeto.' :
              step === 1 ? 'Assim nossa equipe poderá atender você pelo nome.' :
              step === 2 ? 'É por aqui que enviaremos o retorno da sua simulação, sem compromisso.' :
              step === 3 ? 'Usaremos o CEP para preencher seu endereço automaticamente.' :
              step === 4 ? 'Confira os dados encontrados. Se necessário, complete ou corrija o endereço.' :
              step === 5 ? 'Precisamos dessa informação para adiantar o cadastro da sua solicitação. Seus dados serão tratados conforme nossa Política de Privacidade.' :
              'A equipe DWalt receberá suas informações e preparará o retorno pelo WhatsApp.'}
          </p>

          {step === 0 && (
            <div>
              <label htmlFor="energyBillValue" className={LABEL_CLASS}>Valor da conta de energia</label>
              <div className="relative">
                <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-[#D8E6EF]">R$</span>
                <input id="energyBillValue" className={INPUT_CLASS + ' pl-12'} value={form.energyBillValue} onChange={e => change('energyBillValue', sanitizeMoneyDraft(e.target.value))} inputMode="decimal" autoComplete="off" placeholder="Ex.: 650" aria-describedby="financing-question-help" />
              </div>
            </div>
          )}
          {step === 1 && (
            <div>
              <label htmlFor="fullName" className={LABEL_CLASS}>Seu nome completo</label>
              <input id="fullName" className={INPUT_CLASS} value={form.fullName} maxLength={150} onChange={e => change('fullName', e.target.value)} autoComplete="name" placeholder="Digite seu nome" aria-describedby="financing-question-help" />
            </div>
          )}
          {step === 2 && (
            <div>
              <label htmlFor="phone" className={LABEL_CLASS}>WhatsApp com DDD</label>
              <input id="phone" className={INPUT_CLASS} value={maskPhone(form.phone)} onChange={e => change('phone', digits(e.target.value, 11))} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(69) 99999-9999" aria-describedby="financing-question-help" />
            </div>
          )}
          {step === 3 && (
            <div className="space-y-2">
              <label htmlFor="zipcode" className={LABEL_CLASS}>CEP do imóvel</label>
              <input id="zipcode" className={INPUT_CLASS} value={maskCep(form.zipcode)} onChange={e => {
                const newCep = digits(e.target.value, 8);
                setForm(current => ({ ...current, zipcode: newCep, street: '', houseNumber: '', city: '', state: '' }));
                setError(null);
                setCepMessage('');
              }} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" aria-describedby="financing-question-help" />
              {cepMessage && <p className="text-xs text-[#B6C8D6]" role="status">{cepMessage}</p>}
            </div>
          )}
          {step === 4 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="street" className={LABEL_CLASS}>Rua / linha (se houver)</label>
                <input id="street" className={INPUT_CLASS} value={form.street} maxLength={200} onChange={e => change('street', e.target.value)} autoComplete="address-line1" placeholder="Rua, avenida ou linha rural" />
              </div>
              <div>
                <label htmlFor="houseNumber" className={LABEL_CLASS}>Número (opcional)</label>
                <input id="houseNumber" className={INPUT_CLASS} value={form.houseNumber} maxLength={30} onChange={e => change('houseNumber', e.target.value)} autoComplete="address-line2" placeholder="Nº ou s/n" />
              </div>
              <div>
                <label htmlFor="state" className={LABEL_CLASS}>Estado (UF)</label>
                <input id="state" className={INPUT_CLASS} value={form.state} maxLength={2} onChange={e => change('state', e.target.value.toUpperCase())} autoComplete="address-level1" placeholder="RO" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="city" className={LABEL_CLASS}>Cidade</label>
                <input id="city" className={INPUT_CLASS} value={form.city} maxLength={120} onChange={e => change('city', e.target.value)} autoComplete="address-level2" placeholder="Sua cidade" />
              </div>
              {cepLoading && <p className="sm:col-span-2 text-xs text-[#B6C8D6]">Consultando CEP…</p>}
            </div>
          )}
          {step === 5 && (
            <div>
              <label htmlFor="cpf" className={LABEL_CLASS}>CPF</label>
              <input id="cpf" className={INPUT_CLASS} value={maskCpf(form.cpf)} onChange={e => change('cpf', digits(e.target.value, 11))} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" aria-describedby="financing-question-help" />
              <div className="mt-3 flex items-start gap-2 text-xs text-[#B6C8D6]"><ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#80E9B5]" /> Dados utilizados somente para o atendimento e análise da solicitação.</div>
            </div>
          )}
          {step === 6 && (
            <div className="space-y-4">
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.035] p-4 text-sm">
                <p><span className="text-[#A9BFCE]">Cliente:</span> {form.fullName.trim()}</p>
                <p><span className="text-[#A9BFCE]">Conta de energia:</span> R$ {form.energyBillValue}</p>
                <p><span className="text-[#A9BFCE]">WhatsApp:</span> {maskPhone(form.phone)}</p>
                <p><span className="text-[#A9BFCE]">Local:</span> {form.city}/{form.state}</p>
              </div>
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-[#C8D7E2]">
                <input type="checkbox" checked={form.privacyAccepted} onChange={e => change('privacyAccepted', e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#61EBA2]" />
                <span>Li a <Link className="text-[#82F0B3] underline underline-offset-2" href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</Link> e estou ciente de que a DWalt utilizará meus dados para atender a esta solicitação.</span>
              </label>
              <p className="text-xs text-[#AFBECA]">Sem compromisso. O cadastro não garante aprovação de financiamento.</p>
            </div>
          )}

          {error && <div className="flex items-start gap-2 rounded-lg border border-[#EFA5A5]/40 bg-[#8F3030]/20 p-3 text-sm text-[#FFD5D5]" role="alert"><AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
        </div>

        <div className="mt-8 flex items-center gap-3">
          {step > 0 && <button type="button" onClick={previous} className="financing-secondary flex h-14 items-center justify-center gap-2 rounded-xl px-4 font-semibold text-[#E0EAF1]"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Voltar</button>}
          <button type="submit" className="financing-primary flex h-14 flex-1 items-center justify-center gap-2 rounded-xl font-bold text-black">
            {step === TOTAL_STEPS - 1 ? 'Enviar solicitação' : step === 0 ? 'Começar minha simulação' : 'Continuar'}
            <ArrowRight aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-4 text-center text-xs text-[#B6C8D6]">Análise gratuita • Resposta da nossa equipe pelo WhatsApp</p>
      </form>

      <p className="mt-7 border-t border-white/10 pt-5 text-center text-xs text-[#B6C8D6]">
        Precisa de ajuda?{' '}
        <a href={'https://wa.me/' + COMPANY_INFO.contact.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#80E9B5] underline underline-offset-4">
          <MessageCircle aria-hidden="true" className="h-4 w-4" /> Fale com a DWalt
        </a>
      </p>
    </div>
  );
}
