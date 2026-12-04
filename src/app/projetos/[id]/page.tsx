import { COMPANY_INFO } from "@/lib/data/company";

import React from 'react';
import { getPublicProject } from '@/lib/public-content';
import { projectCity } from '@/lib/local-evidence';
import { regionalSlug } from '@/lib/regional-pages';
import { ORGANIZATION_ID, pageMetadata, SITE_URL } from '@/lib/seo';
import type { Metadata } from 'next';
import ProjectGallery from '@/components/ProjectGallery';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MapPin, Zap, ArrowLeft, BatteryCharging, PanelTop, Leaf, Wallet, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { JsonLd } from '@/components/JsonLd';
import { notFound } from 'next/navigation';

interface Props {
    params: Promise<{
        id: string;
    }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { id } = await params;
    const project = await getPublicProject(id);
    if (!project) return { title: 'Projeto não encontrado', robots: { index: false } };
    return pageMetadata(`${project.name} em ${project.location} | DWalt Energia`, project.description, `/projetos/${project.id}`);
}

export default async function ProjectDetailPage({ params }: Props) {
    const { id } = await params;
    const project = await getPublicProject(id);
    if (!project) notFound();
    const city = projectCity(project);

    // Calculations based on kWp
    const kwp = parseFloat(String(project.kwp));
    const monthlyGeneration = Math.round(kwp * 125); // Approx kWh/month
    const annualSavings = Math.round(monthlyGeneration * 0.92 * 12); // Approx R$ 0.92/kWh
    const co2Saved = (monthlyGeneration * 12 * 0.1) / 1000; // Approx tons/year
    const treesSaved = Math.round(co2Saved * 7); // Approx trees

    const jsonLd = {
        '@context': 'https://schema.org', '@type': 'CreativeWork',
        '@id': `${SITE_URL}/projetos/${project.id}#project`,
        name: project.name, image: project.photos?.[0], description: project.description,
        url: `${SITE_URL}/projetos/${project.id}`,
        creator: { '@id': ORGANIZATION_ID },
        contentLocation: { '@type': 'Place', name: project.location },
    };

    return (
        <div className="flex flex-col min-h-screen bg-black text-white">
            <JsonLd data={jsonLd} />
            <Header />
            <main className="flex-grow pt-32 pb-20">
                <div className="container mx-auto px-4 max-w-6xl">
                    <Link href="/projetos" className="inline-flex items-center text-gray-400 hover:text-primary mb-8 transition-colors group">
                        <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
                        Voltar para projetos
                    </Link>

                    {city && <nav aria-label="Navegação por cidade" className="mb-8 text-sm text-gray-300">
                        <Link href="/areas-de-atendimento" className="hover:text-primary underline underline-offset-4">Cidades atendidas</Link>
                        <span aria-hidden="true" className="mx-3">/</span>
                        <Link href={`/${regionalSlug('energia-solar', city)}`} className="hover:text-primary underline underline-offset-4">Energia solar em {city}</Link>
                    </nav>}

                    {/* Hero Section */}
                    <div className="grid lg:grid-cols-2 gap-12 mb-20">
                        <div
                            className="space-y-6"
                        >
                            <div className="inline-block px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-bold tracking-wider uppercase">
                                {project.category}
                            </div>
                            <h1 className="text-4xl md:text-5xl font-bold leading-tight">
                                {project.name}
                            </h1>
                            <div className="flex items-center gap-2 text-lg text-gray-400">
                                <MapPin className="w-5 h-5 text-primary" />
                                {project.location}
                            </div>
                            <p className="text-xl text-gray-300 leading-relaxed border-l-4 border-primary pl-6 whitespace-pre-line">
                                {project.description}
                            </p>

                            <div className="grid grid-cols-2 gap-4 py-6">
                                <div className="bg-zinc-900/50 p-4 rounded-xl border border-white/5">
                                    <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Potência Instalada</p>
                                    <p className="text-2xl font-bold text-white">{project.kwp} <span className="text-sm text-primary font-normal">kWp</span></p>
                                </div>
                                <div className="bg-zinc-900/50 p-4 rounded-xl border border-white/5">
                                    <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Painéis Solares</p>
                                    <p className="text-2xl font-bold text-white">{project.panelCount} <span className="text-sm text-primary font-normal">unidades</span></p>
                                </div>
                            </div>
                        </div>

                        <ProjectGallery photos={project.photos || []} name={project.name} />
                    </div>

                    {/* Impact & Simulations Section */}
                    <div className="mb-20">
                        <h2 className="text-3xl font-bold mb-12 text-center">
                            Impacto e <span className="text-primary">Economia Gerada</span>
                        </h2>

                        <div className="grid md:grid-cols-3 gap-8 mb-12">
                            {/* Monthly Generation Card */}
                            <div
                                className="bg-zinc-900/40 backdrop-blur border border-white/10 rounded-2xl p-8 text-center relative overflow-hidden group"
                            >
                                <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
                                    <Zap className="w-8 h-8 text-yellow-400 fill-yellow-400" />
                                </div>
                                <h3 className="text-gray-400 text-sm uppercase tracking-wider mb-2">Geração Mensal Estimada</h3>
                                <p className="text-4xl font-bold text-white mb-2">{monthlyGeneration} <span className="text-lg text-gray-500">kWh</span></p>
                                <p className="text-xs text-gray-500">Média anual aproximada</p>
                            </div>

                            {/* Annual Savings Card */}
                            <div
                                className="bg-zinc-900/40 backdrop-blur border border-white/10 rounded-2xl p-8 text-center relative overflow-hidden group"
                            >
                                <div className="absolute inset-0 bg-gradient-to-br from-green-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
                                    <Wallet className="w-8 h-8 text-green-400" />
                                </div>
                                <h3 className="text-gray-400 text-sm uppercase tracking-wider mb-2">Economia Anual Estimada</h3>
                                <p className="text-4xl font-bold text-white mb-2">R$ {annualSavings.toLocaleString('pt-BR')}</p>
                                <p className="text-xs text-gray-500">Simulação com tarifa de R$ 0,92/kWh</p>
                            </div>

                            {/* Environmental Impact Card */}
                            <div
                                className="bg-zinc-900/40 backdrop-blur border border-white/10 rounded-2xl p-8 text-center relative overflow-hidden group"
                            >
                                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
                                    <Leaf className="w-8 h-8 text-blue-400" />
                                </div>
                                <h3 className="text-gray-400 text-sm uppercase tracking-wider mb-2">Impacto Ambiental</h3>
                                <div className="flex flex-col gap-1">
                                    <p className="text-xl font-bold text-white">{treesSaved} <span className="text-sm font-normal text-gray-400">árvores salvas/ano</span></p>
                                    <p className="text-xl font-bold text-white">{co2Saved.toFixed(1)} <span className="text-sm font-normal text-gray-400">ton CO₂ evitados/ano</span></p>
                                </div>
                            </div>
                        </div>

                        {/* Cumulative Savings Chart */}
                        <section aria-labelledby="projecao-economia" className="bg-zinc-900/30 border border-white/5 rounded-3xl p-5 sm:p-8 md:p-12 mb-12">
                            <h3 id="projecao-economia" className="text-2xl font-bold mb-8 text-center">Projeção de Economia Acumulada</h3>
                            {Number.isFinite(annualSavings) && kwp > 0 ? (
                                <ul className="mx-auto max-w-3xl space-y-5">
                                    {[1, 5, 10, 25].map((years) => (
                                        <li key={years}>
                                            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                                <span className="text-gray-300">{years} {years === 1 ? 'ano' : 'anos'}</span>
                                                <strong className="text-white tabular-nums">
                                                    R$ {(annualSavings * years).toLocaleString('pt-BR')}
                                                </strong>
                                            </div>
                                            <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                                                <div className="h-full rounded-full bg-sky-400" style={{ width: `${annualSavings > 0 ? years / 25 * 100 : 0}%` }} />
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-center text-gray-300">Projeção indisponível para este projeto.</p>
                            )}
                            <p className="mx-auto mt-8 max-w-3xl text-center text-gray-400 text-sm leading-relaxed">
                                *Simulação ilustrativa com 125 kWh/kWp ao mês e R$ 0,92/kWh, sem inflação tarifária. Não representa geração medida nem garantia de economia; consumo, perdas e tarifas variam.
                            </p>
                        </section>
                    </div>

                    {/* CTA Section */}
                    <div
                        className="bg-gradient-to-r from-zinc-900 to-zinc-900/50 border border-white/10 rounded-3xl p-12 text-center relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 blur-[100px] rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                        <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-500/10 blur-[100px] rounded-full translate-y-1/2 -translate-x-1/2 pointer-events-none" />

                        <div className="relative z-10 max-w-2xl mx-auto space-y-8">
                            <h2 className="text-3xl md:text-5xl font-bold">
                                Gostou desse resultado?
                            </h2>
                            <p className="text-xl text-gray-300">
                                Sua residência ou empresa também pode gerar a própria energia e economizar até 95% na conta de luz.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
                                <Button size="lg" className="bg-primary text-black hover:bg-primary/90 font-bold px-8 h-14 rounded-full text-lg shadow-lg shadow-primary/25 group" asChild>
                                    <Link href="/calculadora-solar" className="flex items-center gap-2">
                                        Simular meu Projeto Agora
                                        <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                                    </Link>
                                </Button>
                                <Button size="lg" variant="outline" className="border-white/10 hover:bg-white/5 text-white h-14 px-8 rounded-full text-lg" asChild>
                                    <Link href={`https://wa.me/${COMPANY_INFO.contact.whatsapp}`}>
                                        Falar com Especialista
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </div>

                </div>
            </main>
            <Footer />
        </div>
    );
}
