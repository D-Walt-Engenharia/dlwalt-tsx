'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import styles from './Calculator.module.css';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { estimateSolarArray, REFERENCE_PANEL_WATTS, REFERENCE_SUN_HOURS, SYSTEM_LOSS_PERCENT, MONTHLY_CONSUMPTION_EXAMPLES } from '@/lib/solar-constants';
import { redirectToWhatsApp } from '@/lib/whatsapp-quote';

const formatNumber = new Intl.NumberFormat('pt-BR');
const formatPower = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
function whatsappMessage(city: string, monthlyKwh: number, panels: number, watts: number, power: number) {
    return [
        'Olá! Fiz uma estimativa no site da DWalt e quero uma proposta com base na minha conta de luz.',
        'Cidade: ' + city.trim() + '.',
        'Consumo: ' + formatNumber.format(monthlyKwh) + ' kWh/mês.',
        'Kit estimado: ' + panels + ' placas de ' + watts + ' W (' + formatPower.format(power) + ' kWp).',
    ].join('\n');
}

export default function SolarCalculatorPage() {
    const cityInput = useRef<HTMLInputElement>(null);
    const simulateButton = useRef<HTMLButtonElement>(null);
    const resultsHeading = useRef<HTMLHeadingElement>(null);
    const [cityUf, setCityUf] = useState("");
    const [kwh, setKwh] = useState<number | ''>('');
    const [isLoadingLocation, setIsLoadingLocation] = useState(true);
    const [result, setResult] = useState<{
        systemSize: string;
        fullText: string;
        panels: number;
    } | null>(null);

    useEffect(() => {
        // Obter localização do usuário (cidade + UF)
        fetch("https://ipapi.co/json/")
            .then((res) => res.json())
            .then((data) => {
                if (data.city && data.region_code) {
                    const location = `${data.city}/${data.region_code}`;
                    setCityUf(current => current || location);
                }
            })
            .catch((err) => console.error("Erro ao obter localização", err))
            .finally(() => setIsLoadingLocation(false));
    }, []);

    useEffect(() => {
        if (!result || !resultsHeading.current) return;
        resultsHeading.current.focus({ preventScroll: true });
        resultsHeading.current.scrollIntoView({ block: 'start' });
    }, [result]);

    const chooseKit = (consumption: number) => {
        setKwh(consumption);
        setResult(null);
        const nextControl = cityUf.trim() ? simulateButton.current : cityInput.current;
        nextControl?.focus();
        nextControl?.scrollIntoView({ block: 'center' });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const kwhValue = Number(kwh);
        const city = cityUf.trim();
        if (!city) {
            setResult(null);
            cityInput.current?.focus();
            return;
        }
        if (!Number.isFinite(kwhValue) || kwhValue < 50) {
            setResult(null);
            alert("O consumo mínimo deve ser 50 kWh.");
            return;
        }
        const { systemSize, panels } = estimateSolarArray(kwhValue);
        setResult({
            systemSize: formatPower.format(systemSize),
            fullText: whatsappMessage(city, kwhValue, panels, REFERENCE_PANEL_WATTS, systemSize),
            panels,
        });
    };

    const handleWhatsAppSubmit = () => {
        if (!result) return;


        const message = result.fullText;
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/5569993695702?text=${encodedMessage}`;

        redirectToWhatsApp(whatsappUrl, "calculadora_whatsapp");
    };

    return (
        <div className={styles.page}>
            <Header />
            <main>
                <section className={styles.hero} aria-labelledby="calculator-title">
                    <div className={styles.photo}>
                        <picture>
                            <source media="(max-width: 767px)" srcSet="/calculadora-casa-768.webp" />
                            <Image unoptimized src="/calculadora-casa-1440.webp" width={1440} height={960}
                                alt="Imagem ilustrativa de uma casa com painéis solares no telhado ao pôr do sol"
                                fetchPriority="high" loading="eager" />
                        </picture>
                    </div>
                    <div className={styles.heroInner}>
                        <div className={styles.copy}>
                            <p className={styles.eyebrow}>Calculadora solar</p>
                            <h1 id="calculator-title">Descubra <em>quantas placas solares</em> você precisa.</h1>
                            <p className={styles.intro}>Use o consumo da sua conta de luz para estimar o tamanho do seu kit solar.</p>
                            <form className={styles.form} onSubmit={handleSubmit}>
                                <div className={styles.fields}>
                                    <label className={styles.field} htmlFor="cidade-imovel">
                                        <span>Cidade do imóvel</span>
                                        <input id="cidade-imovel" type="text" ref={cityInput} value={cityUf}
                                            onChange={e => { setCityUf(e.target.value); setResult(null); }}
                                            placeholder={isLoadingLocation ? "Localizando…" : "Ex.: Ariquemes/RO"}
                                            autoComplete="address-level2" required />
                                    </label>
                                    <label className={styles.field} htmlFor="consumo-mensal">
                                        <span>Consumo mensal</span>
                                        <span className={styles.energyInput}>
                                            <input id="consumo-mensal" type="number" inputMode="numeric" min={50}
                                                value={kwh} onChange={e => { setKwh(e.target.value ? Number(e.target.value) : ''); setResult(null); }}
                                                placeholder="Ex.: 1000" aria-label="Consumo mensal em kWh" required />
                                            <span aria-hidden="true">kWh</span>
                                        </span>
                                    </label>
                                </div>
                                <button ref={simulateButton} type="submit" className={styles.simulate}>
                                    Calcular quantidade de placas <ArrowRight size={22} aria-hidden="true" />
                                </button>
                            </form>
                        </div>
                    </div>
                </section>

                {result && (
                    <section className={styles.results} aria-labelledby="resultado-solar">
                        <h2 id="resultado-solar" ref={resultsHeading} tabIndex={-1}>Seu kit solar estimado</h2>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                <p className="text-sm text-gray-300 mb-1">Placas estimadas</p>
                                <p className="text-xl font-bold text-white">{result.panels} placas de {REFERENCE_PANEL_WATTS} W</p>
                            </div>
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                <p className="text-sm text-gray-300 mb-1">Potência das placas</p>
                                <p className="text-xl font-bold text-white">{result.systemSize} kWp</p>
                            </div>
                        </div>

                        {/* CTA WhatsApp */}
                        <div className="bg-green-600/10 border border-green-500/20 rounded-2xl p-6 text-center">
                            <p className="text-gray-300 mb-4">
                                É uma estimativa de tamanho. A DWalt confere sua conta de luz e seu telhado para calcular a economia e montar sua proposta.
                            </p>
                            <Button
                                onClick={handleWhatsAppSubmit}
                                size="lg"
                                className="w-full bg-green-600 hover:bg-green-500 text-white font-bold h-12 rounded-xl"
                            >
                                <CheckCircle2 className="mr-2 w-5 h-5" />
                                Receber proposta no WhatsApp
                            </Button>
                        </div>
                    </section>
                )}

                <section className={styles.kits} aria-labelledby="kits-titulo">
                    <fieldset id="consumo-em-kwh">
                        <legend id="kits-titulo">Qual kit de energia solar atende ao meu consumo mensal?</legend>
                        <p>Escolha o kit mais próximo da média da sua fatura ou informe outro valor na calculadora. A estimativa considera módulos de {REFERENCE_PANEL_WATTS} W, {REFERENCE_SUN_HOURS.toLocaleString('pt-BR')} horas de sol pleno por dia e {SYSTEM_LOSS_PERCENT}% de perdas no sistema ao longo de um mês de 30 dias. A geração real varia com as condições do telhado e do sol.</p>
                        <div className={styles.kitGrid}>
                            {MONTHLY_CONSUMPTION_EXAMPLES.map(consumption => (
                                <button key={consumption} id={`kit-${consumption}-kwh`} type="button"
                                    aria-pressed={kwh === consumption} onClick={() => chooseKit(consumption)}>
                                    <strong>Kit de {consumption.toLocaleString('pt-BR')} kWh/mês</strong>
                                    <span>Cerca de {estimateSolarArray(consumption).panels} placas</span>
                                </button>
                            ))}
                        </div>
                    </fieldset>
                </section>
            </main>
            <Footer />
        </div>
    );
}
