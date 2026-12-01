'use client';

import Image from 'next/image';
import Link from 'next/link';
import { SiteFlags } from '@/components/SiteFlags';
import ConversationalFinancing from '@/components/ConversationalFinancing';

export default function SimularFinanciamentoPage() {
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
          <div className="financing-panel rounded-[26px] border p-5 sm:p-7 md:p-10 scroll-mt-6">
            <ConversationalFinancing />
          </div>
        </div>
      </main>

      <section className="financing-benefits" aria-label="Sobre a simulação">
        <h2>Conheça as condições para o seu projeto<br className="hidden sm:block" /> e receba o resultado pelo WhatsApp.</h2>
        <ul>
          <li>10 anos de história</li>
          <li>Atendimento em Rondônia</li>
          <li>Sem compromisso</li>
        </ul>
      </section>
      <footer className="financing-footer">Energia que vem do alto.</footer>
    </div>
  );
}
