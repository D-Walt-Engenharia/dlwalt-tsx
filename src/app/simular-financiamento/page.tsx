'use client';
import { SiteFlags } from "@/components/SiteFlags";
import { GA4_MEASUREMENT_ID, trackConfirmedAnalyticsLead } from '@/lib/analytics';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Briefcase, MapPin, ArrowRight, ArrowLeft, CheckCircle2, AlertCircle, Send, MessageCircle } from 'lucide-react';
import { InputMask } from "@react-input/mask";
import api from "@/lib/api";
import { formatMoneyBRL, moneyDraftToApiValue, sanitizeMoneyDraft, getFinancingReceipt, validateFinancingForm, type FinancingFormData } from '@/lib/financing';
import { trackFinancingRegistration } from '@/lib/financing-tracking';
import { initializeFinancingPixel, trackFinancingLead } from '@/lib/financing-meta-pixel';
import { COMPANY_INFO } from '@/lib/data/company';
import { trackContact } from '@/lib/tracking';

type FinancingStep = 1 | 2 | 3;
type ValidationError = ReturnType<typeof validateFinancingForm>;
type FunnelEvent =
    | 'financing_first_field_seen'
    | 'financing_form_start'
    | 'financing_income_step'
    | 'financing_address_step'
    | `financing_invalid_step_${FinancingStep}`
    | 'financing_submit_attempt'
    | 'financing_receipt_missing'
    | 'financing_submit_error';

const INITIAL_FORM_DATA: FinancingFormData = {
    fullName: '',
    cpf: '',
    birthDate: '',
    phone: '',
    propertyType: 'own',
    hasDownPayment: 'false',
    downPaymentValue: '0',
    monthlyIncome: '0',
    energyBillValue: '0',
    zipcode: '',
    street: '',
    houseNumber: '',
    city: '',
    state: ''
};

function FieldError({ field, error }: { field: keyof FinancingFormData; error: ValidationError }) {
    if (!error || error.field !== field) return null;
    return <p id={`${field}-error`} className="text-sm text-red-300">{error.message}</p>;
}

/** The visible prefix stays outside the editable input: typing and deleting are native. */
function MoneyInput({ name, label, value, onValueChange, error }: {
    name: 'energyBillValue' | 'monthlyIncome' | 'downPaymentValue';
    label: string;
    value: string;
    onValueChange: (value: string) => void;
    error: ValidationError;
}) {
    const [editing, setEditing] = useState(false);
    const formatted = value ? formatMoneyBRL(value) : '';
    const numberPart = formatted.replace(/^R\$\s*/, '');
    const helpId = `${name}-preview`;
    return (
        <div className="space-y-2">
            <label htmlFor={name} className="text-sm font-medium text-gray-300">{label}</label>
            <FieldError field={name} error={error} />
            <div className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-gray-300">R$</span>
                <input
                    id={name}
                    name={name}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    enterKeyHint="next"
                    spellCheck={false}
                    value={editing ? value : numberPart}
                    onFocus={() => setEditing(true)}
                    onBlur={() => setEditing(false)}
                    onChange={event => onValueChange(sanitizeMoneyDraft(event.currentTarget.value))}
                    aria-invalid={error?.field === name || undefined}
                    aria-describedby={[error?.field === name ? `${name}-error` : null, editing && value ? helpId : null].filter(Boolean).join(' ') || undefined}
                    placeholder="0,00"
                    required
                    className="w-full bg-[#121417] border border-white/10 rounded-xl pl-14 pr-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                />
            </div>
            {editing && value && (
                <p id={helpId} className="text-xs text-[#98e9b5]" aria-live="polite">
                    Valor informado: {formatted}
                </p>
            )}
        </div>
    );
}

export default function FinancingSimulatorPage() {
    const [step, setStep] = useState<FinancingStep>(1);
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [registrationId, setRegistrationId] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [validationError, setValidationError] = useState<ValidationError>(null);
    const [cepMessage, setCepMessage] = useState('');
    const [isLookingUpCep, setIsLookingUpCep] = useState(false);
    const [temEntrada, setTemEntrada] = useState("false");
    const [monthlyIncome, setMonthlyIncome] = useState('');
    const [downPaymentValue, setDownPaymentValue] = useState('');
    const [energyBillValue, setEnergyBillValue] = useState('');
    const [formDataState, setFormDataState] = useState<FinancingFormData>(INITIAL_FORM_DATA);
    const submittingRef = useRef(false);
    const cepRequestRef = useRef(0);
    const cepAbortRef = useRef<AbortController | null>(null);
    const focusPendingRef = useRef(false);
    const panelRef = useRef<HTMLDivElement>(null);
    const stepHeadingRef = useRef<HTMLHeadingElement>(null);
    const successHeadingRef = useRef<HTMLHeadingElement>(null);
    const loadingHeadingRef = useRef<HTMLHeadingElement>(null);
    const submitErrorRef = useRef<HTMLDivElement>(null);
    const reportedEvents = useRef(new Set<FunnelEvent>());

    // Count milestones once per visit, including when the visitor goes back or retries.
    const reportFunnelEvent = useCallback((event: FunnelEvent) => {
        if (reportedEvents.current.has(event)) return;
        try {
            const browser = window as Window & { gtag?: (...args: unknown[]) => void };
            if (typeof browser.gtag !== 'function') return;
            browser.gtag('event', event, { send_to: GA4_MEASUREMENT_ID });
            reportedEvents.current.add(event);
        } catch { /* Optional measurement must never interrupt the form. */ }
    }, []);

    useEffect(() => {
        const firstField = document.getElementById('energyBillValue');
        if (!firstField || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.intersectionRatio >= 0.5) {
                reportFunnelEvent('financing_first_field_seen');
                observer.disconnect();
            }
        }, { threshold: 0.5 });
        observer.observe(firstField);
        return () => observer.disconnect();
    }, [reportFunnelEvent]);

    // Focus the current step or its first error only after an intentional action.
    useEffect(() => {
        if (!focusPendingRef.current) return;
        focusPendingRef.current = false;
        const target = isSubmitted
            ? successHeadingRef.current
            : isLoading
                ? loadingHeadingRef.current
                : validationError
                    ? document.getElementById(validationError.field)
                    : submitError
                        ? submitErrorRef.current
                        : stepHeadingRef.current;
        target?.focus({ preventScroll: true });
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        panelRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }, [step, validationError, submitError, isSubmitted, isLoading]);

    useEffect(() => { initializeFinancingPixel(); }, []);

    useEffect(() => () => cepAbortRef.current?.abort(), []);

    const clearFieldError = (field: keyof FinancingFormData) => {
        setValidationError(current => current?.field === field ? null : current);
    };

    const fieldAccessibility = (field: keyof FinancingFormData) => ({
        id: field,
        'aria-invalid': validationError?.field === field || undefined,
        'aria-describedby': [
            validationError?.field === field ? `${field}-error` : null,
            field === 'phone' ? 'phone-help' : null,
        ].filter(Boolean).join(' ') || undefined,
    });

    const getPayload = (): FinancingFormData => ({
        ...formDataState,
        monthlyIncome: moneyDraftToApiValue(monthlyIncome),
        downPaymentValue: temEntrada === 'true' ? moneyDraftToApiValue(downPaymentValue) : '0',
        energyBillValue: moneyDraftToApiValue(energyBillValue),
        hasDownPayment: temEntrada,
    });

    const showValidationError = (error: NonNullable<ValidationError>) => {
        reportFunnelEvent(`financing_invalid_step_${error.step}`);
        focusPendingRef.current = true;
        setValidationError(error);
        setStep(error.step);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        clearFieldError(name as keyof FinancingFormData);
        setFormDataState(prev => ({ ...prev, [name]: name === 'state' ? value.toUpperCase() : value }));
    };

    const handleCepChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const cepRaw = e.target.value;
        const cep = cepRaw.replace(/\D/g, "");
        const cepChanged = cep !== formDataState.zipcode.replace(/\D/g, '');
        const requestId = ++cepRequestRef.current;
        // A new CEP invalidates its dependent address, even if the lookup fails.
        // Use the cleared values as the baseline so subsequent manual edits win.
        const previousAddress = {
            street: cepChanged ? '' : formDataState.street,
            city: cepChanged ? '' : formDataState.city,
            state: cepChanged ? '' : formDataState.state,
        };
        cepAbortRef.current?.abort();
        clearFieldError('zipcode');
        setCepMessage(cepChanged ? 'Ao alterar o CEP, preencha ou confira o novo endereço.' : '');
        setIsLookingUpCep(false);
        setFormDataState(prev => ({
            ...prev,
            zipcode: cepRaw,
            ...(cepChanged ? { street: '', city: '', state: '' } : {}),
        }));
        if (cep.length !== 8) return;

        const controller = new AbortController();
        cepAbortRef.current = controller;
        setIsLookingUpCep(true);
        try {
            const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: controller.signal });
            if (!res.ok) throw new Error('CEP lookup failed');
            const body: unknown = await res.json();
            if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid CEP response');
            const data = body as Record<string, unknown>;
            if (requestId !== cepRequestRef.current) return;
            if (data.erro) {
                setCepMessage('CEP não encontrado. Confira os números e preencha o endereço abaixo.');
                return;
            }
            setFormDataState(prev => ({
                ...prev,
                street: prev.street === previousAddress.street && typeof data.logradouro === 'string' ? data.logradouro : prev.street,
                city: prev.city === previousAddress.city && typeof data.localidade === 'string' ? data.localidade : prev.city,
                state: prev.state === previousAddress.state && typeof data.uf === 'string' ? data.uf : prev.state,
            }));
            setCepMessage('Confira o endereço preenchido e informe o número do imóvel.');
        } catch {
            if (controller.signal.aborted || requestId !== cepRequestRef.current) return;
            setCepMessage('Não foi possível consultar o CEP. Você pode preencher o endereço manualmente.');
        } finally {
            if (requestId === cepRequestRef.current) setIsLookingUpCep(false);
        }
    };

    const handleNextStep = () => {
        if (submittingRef.current || step === 3) return;
        const error = validateFinancingForm(getPayload(), step);
        if (error) return showValidationError(error);
        focusPendingRef.current = true;
        setValidationError(null);
        setSubmitError(null);
        reportFunnelEvent(step === 1 ? 'financing_income_step' : 'financing_address_step');
        setStep(step === 1 ? 2 : 3);
    };

    const handlePrevStep = () => {
        if (submittingRef.current) return;
        focusPendingRef.current = true;
        setValidationError(null);
        setSubmitError(null);
        setStep(step === 3 ? 2 : 1);
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (submittingRef.current || isSubmitted) return;
        reportFunnelEvent('financing_form_start');
        if (step !== 3) {
            handleNextStep();
            return;
        }

        const data = getPayload();
        const error = validateFinancingForm(data);
        if (error) return showValidationError(error);

        // A ref closes the gap before React disables the button on the next render.
        submittingRef.current = true;
        reportFunnelEvent('financing_submit_attempt');
        focusPendingRef.current = true;
        cepAbortRef.current?.abort();
        ++cepRequestRef.current;
        setIsLookingUpCep(false);
        setIsLoading(true);
        setSubmitError(null);
        setValidationError(null);

        try {
            const response = await api.post('/financial/credit-analysis', data, { timeout: 30000 });
            const receipt = getFinancingReceipt(response.data);
            if (!receipt) {
                reportFunnelEvent('financing_receipt_missing');
                focusPendingRef.current = true;
                setSubmitError('O sistema não confirmou o registro. Seus dados continuam preenchidos. Entre em contato antes de reenviar.');
                return;
            }

            focusPendingRef.current = true;
            setRegistrationId(receipt.registrationId);
            setIsSubmitted(true);
            try { trackConfirmedAnalyticsLead(receipt.registrationId); } catch { /* Keep the confirmed save successful. */ }
            // Meta Lead fires only for a backend-confirmed registration.
            try { trackFinancingLead(receipt.registrationId); } catch { /* Keep success visible. */ }
            // Tracking failures must never change a confirmed registration into a form error.
            try {
                trackFinancingRegistration(receipt.registrationId);
            } catch {
                // The registration remains confirmed even if analytics is unavailable.
            }
        } catch {
            focusPendingRef.current = true;
            reportFunnelEvent('financing_submit_error');
            setSubmitError('Não foi possível confirmar o envio. Seus dados continuam preenchidos. Entre em contato antes de reenviar para verificar se o cadastro foi recebido.');
        } finally {
            submittingRef.current = false;
            setIsLoading(false);
        }
    };

    return (
        <div className="financing-shell financing-blue flex flex-col min-h-screen text-white">
            <header className="financing-brandbar">
                <Link href="/" aria-label="Página inicial da DWalt Energia">
                    <Image src="/logo-branca.svg" alt="DWalt Energia" width={168} height={44} unoptimized />
                </Link>
                <div className="financing-flags"><SiteFlags /></div>
            </header>

            <section className="financing-hero relative w-full" aria-labelledby="financing-page-title">
                <div className="financing-house relative">
                    <Image
                        src="/financiamento-casa-azul.webp"
                        alt="Casa com painéis de energia solar ao pôr do sol"
                        fill
                        preload
                        unoptimized
                        sizes="(min-width: 1120px) 1120px, 100vw"
                        className="object-cover object-center"
                    />
                    <div className="financing-hero-shade absolute inset-0" />
                </div>
                <div className="financing-hero-copy relative z-10 mx-auto text-center">
                    <p className="financing-eyebrow">SEU PROJETO SOLAR COMEÇA AQUI</p>
                    <h1 id="financing-page-title" className="financing-title text-white">
                        <span className="block">Simule o financiamento</span>
                        <span className="financing-title-accent">da sua energia solar.</span>
                    </h1>
                    <span className="financing-title-rule" aria-hidden="true" />
                </div>
            </section>

            <main className="financing-main relative z-10 flex-grow">
                <div className="container mx-auto px-4 sm:px-6 max-w-4xl">
                    <div ref={panelRef} className="financing-panel rounded-[26px] border p-5 sm:p-7 md:p-10 scroll-mt-6">
                        {isSubmitted ? (
                            <section aria-labelledby="financing-success-heading" className="financing-status-enter mx-auto max-w-lg space-y-6 py-6 sm:py-10 text-center">
                                <div className="financing-success-mark mx-auto flex h-20 w-20 items-center justify-center rounded-full">
                                    <CheckCircle2 aria-hidden="true" className="h-10 w-10 text-[#66eb99]" strokeWidth={1.8} />
                                </div>
                                <h2 id="financing-success-heading" ref={successHeadingRef} tabIndex={-1} className="text-[1.65rem] sm:text-3xl font-extrabold leading-tight tracking-tight text-white outline-none">
                                    Solicitação enviada com sucesso!
                                </h2>
                                <p className="text-sm sm:text-base text-gray-200 leading-relaxed">
                                    Seus dados foram recebidos pela DWalt Energia.
                                </p>
                                <p className="text-base sm:text-lg text-gray-300 leading-relaxed">
                                    Agora é só aguardar! Você receberá o resultado da sua simulação de financiamento no seu WhatsApp.
                                </p>
                                {registrationId && (
                                    <div className="rounded-2xl border border-white/10 bg-white/[0.025] px-4 py-4 space-y-1.5 text-left">
                                        <p className="text-xs font-medium text-gray-400">Protocolo do cadastro</p>
                                        <p className="break-all font-mono text-sm text-white">{registrationId}</p>
                                    </div>
                                )}
                                <p className="text-xs text-gray-400 leading-relaxed">
                                    O envio não garante aprovação. Financiamento, taxas, prazos e parcelas estão sujeitos à análise e às condições da instituição financeira.
                                </p>
                                <Link href="/" className="financing-primary inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl px-6 py-3.5 font-bold text-black">
                                    Concluir <ArrowRight aria-hidden="true" className="h-4 w-4" />
                                </Link>
                            </section>
                        ) : isLoading ? (
                            <section role="status" aria-live="polite" aria-atomic="true" aria-labelledby="financing-loading-heading" className="financing-status-enter mx-auto max-w-md py-10 sm:py-14 text-center">
                                <div className="financing-solar-loader mx-auto mb-8" aria-hidden="true">
                                    <div className="financing-solar-frame">
                                        {Array.from({ length: 12 }, (_, cell) => (
                                            <span key={cell} className="financing-solar-cell" style={{ animationDelay: `${cell * 115}ms` }} />
                                        ))}
                                    </div>
                                    <div className="financing-solar-support" />
                                </div>
                                <h2 id="financing-loading-heading" ref={loadingHeadingRef} tabIndex={-1} className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-white outline-none">
                                    Enviando seus dados para análise…
                                </h2>
                                <p className="mt-4 text-sm sm:text-base text-gray-300 leading-relaxed">
                                    Aguarde a confirmação do envio. Mantenha esta página aberta.
                                </p>
                                <div className="financing-send-track mt-7" aria-hidden="true"><span /></div>
                                <p className="mt-4 text-xs text-gray-500">Seu cadastro está sendo enviado.</p>
                            </section>
                        ) : (
                            <>
                                <ol aria-label="Etapas do cadastro" className="financing-progress grid grid-cols-3 gap-3 mb-4">
                                    {['Conta e dados', 'Renda e imóvel', 'Endereço'].map((label, index) => {
                                        const number = index + 1;
                                        return (
                                            <li key={label} aria-current={step === number ? 'step' : undefined} className={`financing-progress-step ${step >= number ? 'is-active' : ''}`}>
                                                <span className="financing-progress-number">{number}</span>
                                                <span>{label}</span>
                                            </li>
                                        );
                                    })}
                                </ol>
                                <p id="financing-purpose" className="text-xs text-gray-400 leading-relaxed mb-6">
                                    Etapa {step} de 3
                                </p>
                                {submitError && (
                                    <div ref={submitErrorRef} role="alert" tabIndex={-1} className="flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/10 p-4 mb-6 text-sm text-red-200 outline-none">
                                        <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0 mt-0.5" />
                                        <div className="space-y-2">
                                            <p>{submitError}</p>
                                            <Link href="/#contact" target="_blank" rel="noopener noreferrer" className="inline-block font-medium underline underline-offset-2 hover:text-white">
                                                Falar com a DWalt
                                            </Link>
                                        </div>
                                    </div>
                                )}
                        <form onSubmit={handleSubmit} onChangeCapture={() => reportFunnelEvent('financing_form_start')} noValidate aria-busy={isLoading} aria-describedby="financing-purpose" className="space-y-8">
                            <fieldset disabled={isLoading} className="space-y-8 min-w-0">

                            {/* STEP 1: DADOS PESSOAIS */}
                            {step === 1 && (
                                <div className="financing-step-personal space-y-6 animate-in fade-in duration-300">
                                    <h2 ref={stepHeadingRef} tabIndex={-1} className="financing-step-title flex items-center gap-2.5 text-[#65e994] border-b border-white/10 pb-4 outline-none">
                                        Comece sua simulação
                                    </h2>
                                    <div className="grid md:grid-cols-2 gap-5">
                                        <div className="md:col-span-2">
                                            <MoneyInput
                                                name="energyBillValue"
                                                label="Valor da Conta de Energia"
                                                value={energyBillValue}
                                                error={validationError}
                                                onValueChange={value => { clearFieldError('energyBillValue'); setEnergyBillValue(value); }}
                                            />
                                        </div>
                                        <div className="md:col-span-2 space-y-2">
                                            <label htmlFor="fullName" className="text-sm font-medium text-gray-300">Nome completo</label>
                                            <FieldError field="fullName" error={validationError} />
                                            <div className="relative">

                                                <input
                                                    name="fullName"
                                                    {...fieldAccessibility('fullName')}
                                                    autoComplete="name"
                                                    value={formDataState.fullName}
                                                    onChange={handleInputChange}
                                                    className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                                                    required
                                                    placeholder="Seu nome completo"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="cpf" className="text-sm font-medium text-gray-300">CPF</label>
                                            <FieldError field="cpf" error={validationError} />
                                            <div className="relative">

                                                <InputMask
                                                    mask="___.___.___-__"
                                                    replacement={{ _: /\d/ }}
                                                    name="cpf"
                                                    {...fieldAccessibility('cpf')}
                                                    inputMode="numeric"
                                                    autoComplete="off"
                                                    value={formDataState.cpf}
                                                    onChange={handleInputChange}
                                                    className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                                                    required
                                                    placeholder="000.000.000-00"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="birthDate" className="text-sm font-medium text-gray-300">Data de nascimento</label>
                                            <FieldError field="birthDate" error={validationError} />
                                            <div className="relative">

                                                <InputMask
                                                    mask="__/__/____"
                                                    replacement={{ _: /\d/ }}
                                                    name="birthDate"
                                                    {...fieldAccessibility('birthDate')}
                                                    inputMode="numeric"
                                                    autoComplete="bday"
                                                    value={formDataState.birthDate}
                                                    onChange={handleInputChange}
                                                    className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                                                    required
                                                    placeholder="dd/mm/aaaa"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="phone" className="text-sm font-medium text-gray-300">WhatsApp com DDD</label>
                                            <FieldError field="phone" error={validationError} />
                                            <div className="relative">

                                                <InputMask
                                                    mask="(__) _____-____"
                                                    replacement={{ _: /\d/ }}
                                                    name="phone"
                                                    {...fieldAccessibility('phone')}
                                                    type="tel"
                                                    inputMode="tel"
                                                    autoComplete="tel-national"
                                                    value={formDataState.phone}
                                                    onChange={handleInputChange}
                                                    className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                                                    required
                                                    placeholder="(99) 99999-9999"
                                                />
                                            </div>
                                            <p id="phone-help" className="flex items-start gap-1.5 text-xs text-gray-400 leading-relaxed">
                                                <MessageCircle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5ddc90]" />
                                                Use o WhatsApp em que deseja receber o resultado da simulação.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="pt-4">
                                        <button
                                            type="submit"
                                            className="financing-primary w-full h-14 text-black font-bold text-base rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            <span>Continuar minha simulação</span>
                                            <ArrowRight className="w-5 h-5 text-black stroke-[2.5]" />
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* STEP 2: DADOS FINANCEIROS */}
                            {step === 2 && (
                                <div className="space-y-6 animate-in fade-in duration-300">
                                    <h2 ref={stepHeadingRef} tabIndex={-1} className="financing-step-title flex items-center gap-2.5 text-[#65e994] border-b border-white/10 pb-4 outline-none">
                                        <Briefcase className="w-5 h-5 text-[#65e994]" /> Renda e projeto solar
                                    </h2>
                                    <div className="grid md:grid-cols-2 gap-5">
                                        <MoneyInput
                                            name="monthlyIncome"
                                            label="Renda mensal"
                                            value={monthlyIncome}
                                            error={validationError}
                                            onValueChange={value => { clearFieldError('monthlyIncome'); setMonthlyIncome(value); }}
                                        />

                                        <div className="space-y-2">
                                            <label htmlFor="propertyType" className="text-sm font-medium text-gray-300">Imóvel onde será instalado o projeto</label>
                                            <FieldError field="propertyType" error={validationError} />
                                            <select
                                                name="propertyType"
                                                {...fieldAccessibility('propertyType')}
                                                value={formDataState.propertyType}
                                                onChange={handleInputChange}
                                                className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all appearance-none cursor-pointer"
                                            >
                                                <option value="own" className="bg-[#121417] text-white">Próprio</option>
                                                <option value="rented" className="bg-[#121417] text-white">Alugado</option>
                                            </select>
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="hasDownPayment" className="text-sm font-medium text-gray-300">Pretende dar entrada?</label>
                                            <FieldError field="hasDownPayment" error={validationError} />
                                            <select
                                                name="hasDownPayment"
                                                {...fieldAccessibility('hasDownPayment')}
                                                className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all appearance-none cursor-pointer"
                                                onChange={(e) => {
                                                    clearFieldError('hasDownPayment');
                                                    clearFieldError('downPaymentValue');
                                                    setTemEntrada(e.target.value);
                                                }}
                                                value={temEntrada}
                                            >
                                                <option value="false" className="bg-[#121417] text-white">Não</option>
                                                <option value="true" className="bg-[#121417] text-white">Sim</option>
                                            </select>
                                        </div>

                                        {temEntrada === "true" && (
                                            <MoneyInput
                                                name="downPaymentValue"
                                                label="Valor da entrada"
                                                value={downPaymentValue}
                                                error={validationError}
                                                onValueChange={value => { clearFieldError('downPaymentValue'); setDownPaymentValue(value); }}
                                            />
                                        )}
                                    </div>

                                    <div className="flex gap-4 pt-4">
                                        <button
                                            type="button"
                                            onClick={handlePrevStep}
                                            className="financing-secondary w-1/3 h-14 text-white font-medium text-base rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            <ArrowLeft className="w-5 h-5" />
                                            <span>Voltar</span>
                                        </button>
                                        <button
                                            type="submit"
                                            className="financing-primary w-2/3 h-14 text-black font-bold text-base rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            <span>Continuar</span>
                                            <ArrowRight className="w-5 h-5 text-black stroke-[2.5]" />
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* STEP 3: ENDEREÇO & SUBMIT */}
                            {step === 3 && (
                                <div className="space-y-6 animate-in fade-in duration-300">
                                    <h2 ref={stepHeadingRef} tabIndex={-1} className="financing-step-title flex items-center gap-2.5 text-[#65e994] border-b border-white/10 pb-4 outline-none">
                                        <MapPin className="w-5 h-5 text-[#65e994]" /> Endereço
                                    </h2>
                                    <div className="grid md:grid-cols-12 gap-5">
                                        <div className="md:col-span-4 space-y-2">
                                            <label htmlFor="zipcode" className="text-sm font-medium text-gray-300">CEP</label>
                                            <FieldError field="zipcode" error={validationError} />
                                            <InputMask
                                                mask="_____-___"
                                                replacement={{ _: /\d/ }}
                                                name="zipcode"
                                                {...fieldAccessibility('zipcode')}
                                                inputMode="numeric"
                                                autoComplete="postal-code"
                                                value={formDataState.zipcode}
                                                className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                                                required
                                                placeholder="00000-000"
                                                onChange={handleCepChange}
                                            />
                                            <p className="text-xs text-gray-400 leading-relaxed" role="status">
                                                {isLookingUpCep ? 'Consultando CEP…' : cepMessage}
                                            </p>
                                        </div>

                                        <div className="md:col-span-8 space-y-2">
                                            <label htmlFor="street" className="text-sm font-medium text-gray-300">Rua / Logradouro</label>
                                            <FieldError field="street" error={validationError} />
                                            <input
                                                name="street"
                                                {...fieldAccessibility('street')}
                                                autoComplete="address-line1"
                                                value={formDataState.street}
                                                onChange={handleInputChange}
                                                className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                                                required
                                                placeholder="Ex: Rua das Flores"
                                            />
                                        </div>

                                        <div className="md:col-span-4 space-y-2">
                                            <label htmlFor="houseNumber" className="text-sm font-medium text-gray-300">Número</label>
                                            <FieldError field="houseNumber" error={validationError} />
                                            <input
                                                name="houseNumber"
                                                {...fieldAccessibility('houseNumber')}
                                                value={formDataState.houseNumber}
                                                onChange={handleInputChange}
                                                className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                                                required
                                                placeholder="Número ou S/N"
                                            />
                                        </div>

                                        <div className="md:col-span-4 space-y-2">
                                            <label htmlFor="city" className="text-sm font-medium text-gray-300">Cidade</label>
                                            <FieldError field="city" error={validationError} />
                                            <input
                                                name="city"
                                                {...fieldAccessibility('city')}
                                                autoComplete="address-level2"
                                                value={formDataState.city}
                                                onChange={handleInputChange}
                                                className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                                                required
                                                placeholder="Ex: Ariquemes"
                                            />
                                        </div>

                                        <div className="md:col-span-4 space-y-2">
                                            <label htmlFor="state" className="text-sm font-medium text-gray-300">Estado (UF)</label>
                                            <FieldError field="state" error={validationError} />
                                            <input
                                                name="state"
                                                {...fieldAccessibility('state')}
                                                autoComplete="address-level1"
                                                maxLength={2}
                                                value={formDataState.state}
                                                onChange={handleInputChange}
                                                className="w-full bg-[#121417] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:border-[#4ade80] focus:ring-1 focus:ring-[#4ade80] outline-none transition-all"
                                                required
                                                placeholder="Ex: RO"
                                            />
                                        </div>
                                    </div>

                                    <div className="pt-4">
                                        <p className="text-sm text-gray-400 mb-3 leading-relaxed">
                                            Confira seus dados antes de enviar. O financiamento está sujeito à análise e aprovação de crédito;
                                            taxas, prazos e parcelas serão confirmados conforme as condições disponíveis.
                                        </p>
                                        <p className="text-xs text-gray-400 mb-5 leading-relaxed">
                                            Ao enviar, você solicita a análise do financiamento. Consulte nossos{' '}
                                            <Link href="/termos-de-uso" target="_blank" rel="noopener noreferrer" className="text-[#4ade80] underline underline-offset-2 hover:text-green-300">Termos de Uso</Link>{' '}
                                            e a{' '}
                                            <Link href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer" className="text-[#4ade80] underline underline-offset-2 hover:text-green-300">Política de Privacidade</Link>.
                                        </p>
                                        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                                            <button
                                                type="button"
                                                onClick={handlePrevStep}
                                                className="financing-secondary order-2 sm:order-1 h-12 sm:h-14 text-white font-medium text-base rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
                                            >
                                                <ArrowLeft className="w-5 h-5" />
                                                <span>Voltar</span>
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={isLoading}
                                                className="financing-primary order-1 sm:order-2 h-14 text-black font-bold text-base rounded-2xl flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                            >
                                                Enviar para análise
                                                <Send aria-hidden="true" className="h-4.5 w-4.5" strokeWidth={2} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            </fieldset>
                        </form>
                        <p className="financing-credit-note">
                            Análise gratuita · Sujeito à análise de crédito.<br />
                            <Link href="/politica-de-privacidade" className="underline underline-offset-4">Política de Privacidade</Link>
                        </p>
                        <p className="financing-help mt-7 pt-5 border-t border-white/10 text-center text-sm text-gray-400">
                            Precisa de ajuda para preencher?{' '}
                            <a
                                href={`https://wa.me/${COMPANY_INFO.contact.whatsapp}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => trackContact('financing_whatsapp')}
                                className="inline-flex items-center justify-center gap-1.5 text-[#74ef9f] font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#74ef9f]"
                            >
                                <MessageCircle aria-hidden="true" className="w-4 h-4" />
                                Fale com um especialista pelo WhatsApp
                            </a>
                        </p>
                            </>
                        )}
                    </div>
                </div>
            </main>
            {!isSubmitted && !isLoading && (
                <section className="financing-benefits" aria-label="Sobre a simulação">
                    <h2>Conheça as condições para o seu projeto<br className="hidden sm:block" /> e receba o resultado pelo WhatsApp.</h2>
                    <ul>
                        <li>10 anos de história</li>
                        <li>Atendimento em Rondônia</li>
                        <li>Sem compromisso</li>
                    </ul>
                </section>
            )}
            <footer className="financing-footer">Energia que vem do alto.</footer>

        </div>
    );
}
