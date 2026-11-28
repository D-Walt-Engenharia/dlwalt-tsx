'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import styles from './Calculator.module.css';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { ArrowRight, TrendingUp, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ENERGY_PRICE, ENERGY_INFLATION, estimateSolarArray, REFERENCE_PANEL_WATTS, REFERENCE_SUN_HOURS, SYSTEM_LOSS_PERCENT, MONTHLY_CONSUMPTION_EXAMPLES } from '@/lib/solar-constants';
import { redirectToWhatsApp } from '@/lib/whatsapp-quote';

export default function SolarCalculatorPage() {
    const cityInput = useRef<HTMLInputElement>(null);
    const simulateButton = useRef<HTMLButtonElement>(null);
    const resultsHeading = useRef<HTMLHeadingElement>(null);
    const [cityUf, setCityUf] = useState("");
    const [kwh, setKwh] = useState<number | ''>('');
    const [isLoadingLocation, setIsLoadingLocation] = useState(true);
    const [result, setResult] = useState<{
        irradiation: string;
        systemSize: string;
        investment: string;
        monthlySavings: string;
        paybackTime: string;
        totalSavings25Years: string;
        chartData: { year: number; saldo: number }[];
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

        if (!kwhValue || kwhValue < 50) {
            alert("O consumo mínimo deve ser 50 kWh.");
            return;
        }

        const { systemSize: systemSizeVal, panels: panelsVal } = estimateSolarArray(kwhValue);

        // Investimento Estimado (Baseado no snippet do usuário: kwh * 19.4?? Isso parece alto ou uma fórmula específica.
        // Geralmente custa ~R$ 3000-4000 por kWp.
        // O snippet diz: const investmentVal = kwh * 19.4;
        // Se kwh for 500: 500 * 19.4 = 9700. Para 500kWh precisa de ~4kWp. 4 * 2500 = 10k. Faz sentido.
        const investmentVal = kwhValue * 19.4;

        // --- CÁLCULOS FINANCEIROS ---

        // Economia Mensal Estimada
        const monthlySavingsVal = kwhValue * ENERGY_PRICE;

        // Tempo de Retorno (anos) -> Investimento / (Economia Mensal * 12)
        const annualSavingsInitial = monthlySavingsVal * 12;
        const paybackYearsVal = investmentVal / annualSavingsInitial;

        // Projeção 25 anos (Gráfico)
        const chartData = [];
        let accumulatedSavings = -investmentVal; // Começa negativo
        let currentEnergyPrice = ENERGY_PRICE;

        // Ano 0
        chartData.push({
            year: 0,
            saldo: -investmentVal,
        });

        for (let year = 1; year <= 25; year++) {
            // Economia neste ano considerando inflação da energia
            const yearlySavings = kwhValue * 12 * currentEnergyPrice;
            accumulatedSavings += yearlySavings;

            chartData.push({
                year: year,
                saldo: Math.round(accumulatedSavings),
            });

            // Inflaciona o preço da energia para o próximo ano
            currentEnergyPrice *= (1 + ENERGY_INFLATION);
        }

        const totalSavingsVal = accumulatedSavings;

        // Formatação
        const formattedInvestment = investmentVal.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
        });
        const formattedMonthlySavings = monthlySavingsVal.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
        });
        const formattedTotalSavings = totalSavingsVal.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
        });

        const monthsToPayback = Math.round(paybackYearsVal * 12);
        const years = Math.floor(monthsToPayback / 12);
        const months = monthsToPayback % 12;
        const formattedPayback = [
            years > 0 && `${years} ${years === 1 ? 'ano' : 'anos'}`,
            months > 0 && `${months} ${months === 1 ? 'mês' : 'meses'}`,
        ].filter(Boolean).join(' e ') || '0 meses';
        const formattedSize = systemSizeVal.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

        const simulationText = `Olá, fiz uma simulação no site.\n\n*Simulação realizada:*\n- Cidade/UF: ${cityUf}\n- Consumo mensal: ${kwhValue} kWh\n- Placas estimadas: ${panelsVal} de ${REFERENCE_PANEL_WATTS} W\n- Perdas consideradas no dimensionamento: ${SYSTEM_LOSS_PERCENT}%\n- Potência das placas: ${formattedSize} kWp\n- Economia Mensal: ${formattedMonthlySavings}\n- Retorno (Payback): ${formattedPayback}\n- Economia Total (25 anos): ${formattedTotalSavings}`;

        setResult({
            irradiation: REFERENCE_SUN_HOURS.toLocaleString('pt-BR'),
            systemSize: formattedSize,
            investment: formattedInvestment,
            monthlySavings: formattedMonthlySavings,
            paybackTime: formattedPayback,
            totalSavings25Years: formattedTotalSavings,
            chartData: chartData,
            fullText: simulationText,
            panels: panelsVal
        });
    };

    const handleWhatsAppSubmit = () => {
        if (!result) return;


        const message = result.fullText;
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/5569993695702?text=${encodedMessage}`;

        redirectToWhatsApp(whatsappUrl, "calculadora_whatsapp");
    };

    // Helper para o gráfico simples (CSS)
    const maxSaldo = result ? result.chartData[result.chartData.length - 1].saldo : 0;
    const minSaldo = result ? Math.abs(result.chartData[0].saldo) : 0; // Valor investido (negativo)
    const totalRange = maxSaldo + minSaldo;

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
                            <h1 id="calculator-title">Simule <em>sua economia</em><br /> com energia solar.</h1>
                            <p className={styles.intro}>Use o consumo da sua conta de luz para estimar quanto você pode economizar por mês.</p>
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
                                                placeholder="Ex.: 1.000" aria-label="Consumo mensal em kWh" required />
                                            <span aria-hidden="true">kWh</span>
                                        </span>
                                    </label>
                                </div>
                                <button ref={simulateButton} type="submit" className={styles.simulate}>
                                    Simular minha economia <ArrowRight size={22} aria-hidden="true" />
                                </button>
                            </form>
                        </div>
                    </div>
                </section>

                {result && (
                    <section className={styles.results} aria-labelledby="resultado-solar">
                        <h2 id="resultado-solar" ref={resultsHeading} tabIndex={-1}>Sua simulação</h2>
                        {/* Destaque Financeiro */}
                        <div className="bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 rounded-3xl p-8 relative overflow-hidden">
                            <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-primary/20 rounded-full blur-3xl opacity-50" />
                            <div className="relative z-10">
                                <p className="text-sm font-bold text-primary uppercase tracking-widest mb-1">Economia mensal estimada</p>
                                <p className="text-4xl md:text-6xl font-extrabold text-white mb-4">
                                    {result.monthlySavings}
                                </p>
                                <div className="flex flex-wrap gap-4">
                                    <div className="bg-black/30 backdrop-blur-sm px-4 py-2 rounded-lg border border-white/10">
                                        <p className="text-xs text-gray-400 uppercase">Retorno estimado</p>
                                        <p className="font-bold text-green-400">{result.paybackTime}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Detalhes Técnicos */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                <p className="text-xs text-gray-400 mb-1">Potência das placas</p>
                                <p className="text-lg font-bold text-white">{result.systemSize} kWp</p>
                            </div>
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                <p className="text-xs text-gray-400 mb-1">Placas (est.)</p>
                                <p className="text-lg font-bold text-white">~{result.panels}</p>
                            </div>
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                <p className="text-xs text-gray-400 mb-1">Saldo estimado em 25 anos</p>
                                <p className="text-lg font-bold text-green-400">{result.totalSavings25Years}</p>
                            </div>
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                <p className="text-xs text-gray-400 mb-1">Sol pleno por dia</p>
                                <p className="text-lg font-bold text-white">{result.irradiation} h</p>
                            </div>
                        </div>

                        {/* Gráfico Simplificado CSS */}
                        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
                            <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                                <TrendingUp className="w-5 h-5 text-primary" />
                                Fluxo de Caixa Acumulado (25 anos)
                            </h3>
                            <div className="flex items-end gap-1 h-40 w-full px-2 pb-4 border-b border-white/10 relative">
                                {/* Linha Zero */}
                                <div className="absolute w-full h-px bg-white/20" style={{ bottom: `${(minSaldo / totalRange) * 100}%` }}></div>

                                {result.chartData.map((point, i) => {
                                    // Normalizar altura.
                                    // range vai de -minSaldo a +maxSaldo
                                    // Se saldo = -10000 -> altura em relação ao bottom é 0.
                                    // Se saldo = 0 -> altura é minSaldo.
                                    // Se saldo = maxSaldo -> altura é full.
                                    const heightPerc = ((point.saldo + minSaldo) / totalRange) * 100;
                                    const isPositive = point.saldo >= 0;

                                    return (
                                        <div key={i} className="flex-1 flex flex-col justify-end group relative h-full">
                                            <div
                                                className={cn(
                                                    "w-full rounded-t-sm transition-all duration-300 hover:opacity-100 opacity-80",
                                                    isPositive ? "bg-green-500" : "bg-red-500"
                                                )}
                                                style={{ height: `${Math.max(heightPerc, 2)}%` }} // min 2% para visibilidade
                                            ></div>

                                            {/* Tooltip simples */}
                                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-black border border-white/20 p-2 rounded text-xs whitespace-nowrap z-10">
                                                Ano {point.year}: R$ {point.saldo.toLocaleString('pt-BR')}
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                            <div className="flex justify-between mt-2 text-xs text-gray-500">
                                <span>Hoje</span>
                                <span>12 anos</span>
                                <span>25 anos</span>
                            </div>
                        </div>

                        {/* CTA WhatsApp */}
                        <div className="bg-green-600/10 border border-green-500/20 rounded-2xl p-6 text-center">
                            <p className="text-gray-300 mb-4">
                                Esta simulação usa valores médios. A equipe da DWalt pode avaliar a sua conta de luz e o seu telhado para preparar uma proposta.
                            </p>
                            <Button
                                onClick={handleWhatsAppSubmit}
                                size="lg"
                                className="w-full bg-green-600 hover:bg-green-500 text-white font-bold h-12 rounded-xl"
                            >
                                <CheckCircle2 className="mr-2 w-5 h-5" />
                                Receber Proposta no WhatsApp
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
