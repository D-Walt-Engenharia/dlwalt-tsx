import { FINANCING_STEPS } from '@/lib/financing-funnel';
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MessagesSquare } from 'lucide-react';
import { SiteFlags } from '@/components/SiteFlags';
import { COMPANY_INFO } from '@/lib/data/company';
import { trackContact } from '@/lib/tracking';

const TestimonialsContent = lazy(async () => {
  const [{ Testimonials }, { TESTIMONIALS }] = await Promise.all([
    import('@/components/Testimonials'),
    import('@/lib/constants/testimonials'),
  ]);
  return { default: () => <Testimonials heading="Clientes que confiaram no nosso trabalho" initialTestimonials={TESTIMONIALS} /> };
});

function FinancingTestimonials() {
  const section = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(false);

  useEffect(() => {
    if (!section.current) return;
    if (!('IntersectionObserver' in window)) {
      setNearby(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.isIntersecting)) {
        setNearby(true);
        observer.disconnect();
      }
    }, { rootMargin: '160px 0px' });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  const placeholder = <div aria-busy="true" style={{ minHeight: 440, textAlign: 'center', padding: '2rem 1rem' }}>
    <h2>Clientes que confiaram no nosso trabalho</h2>
  </div>;
  return <div id="depoimentos" ref={section}>
    {nearby ? <Suspense fallback={placeholder}><TestimonialsContent /></Suspense> : placeholder}
  </div>;
}

export default function FinancingFrame({ step, submitted, sending, children }: { step: number; submitted: boolean; sending: boolean; children: ReactNode }) {
  const stepCount = FINANCING_STEPS.length;
  const count = submitted || sending ? stepCount : step + 1;
  return <div className="guided-financing" data-stage={submitted || sending ? stepCount : step}>
    <header className="masthead"><div className="mast-inner">
      <Link href="/" aria-label="Página inicial da DWalt Energia"><Image className="brand" src="/logo-branca.svg" alt="DWalt Energia" width={133} height={34} unoptimized /></Link><SiteFlags />
    </div></header>
    <main className="layout">
      <section className="cover" aria-labelledby="financing-page-title">
        <picture>
          <source media="(max-width: 600px)" srcSet="/capa-financiamento-mobile-640-v1.webp" />
          <Image className="cover-photo" src="/capa-solar-entardecer.webp" alt="Casa com painéis solares no telhado ao pôr do sol" width={1200} height={800} loading="eager" fetchPriority="high" unoptimized />
        </picture>
        <div className="cover-copy">
          <p className="eyebrow"><span aria-hidden="true" />Seu projeto solar começa aqui</p>
          <h1 id="financing-page-title">Simule o financiamento do seu kit solar.</h1>
          <p className="cover-sub">A análise é gratuita. Informe sua conta de luz e receba o resultado pelo WhatsApp.</p>
        </div>
      </section>
      <section className="desk" aria-label="Atendimento de simulação">
        <div className="conversation">
          <div className="service-line"><div className="service"><span className="agent-icon" aria-hidden="true"><MessagesSquare /></span>Atendimento DWalt</div>
            <span className="step-count">{submitted ? 'Concluído' : sending ? 'Enviando' : count + ' de ' + stepCount}</span></div>
          <div className="progress" role="progressbar" aria-label="Progresso do atendimento" aria-valuemin={0} aria-valuemax={stepCount} aria-valuenow={count} aria-valuetext={submitted ? 'Pedido registrado' : 'Pergunta ' + count + ' de ' + stepCount}>
            {FINANCING_STEPS.map((name, i) => <i key={name} className={i < count ? 'on' : undefined} />)}
          </div>
          {children}
          <div className="form-links"><Link href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</Link>
            <a href={'https://wa.me/' + COMPANY_INFO.contact.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => trackContact('financing_whatsapp')}>Falar com a DWalt</a></div>
        </div>
        <p className="fine-print">Análise gratuita <span aria-hidden="true">·</span> Sujeito à análise de crédito.</p>
      </section>
    </main>
    <section className="company-intro" aria-labelledby="sobre-dwalt">
      <h2 id="sobre-dwalt">Sobre a DWalt Energia</h2>
      <p>Há 10 anos, a DWalt Energia ajuda famílias e empresas em todo o estado de Rondônia a gerar a própria energia. Mais de 3 mil clientes já confiaram na nossa equipe, que cuida do projeto, da instalação e do suporte.</p>
      <p>Com o financiamento solar, a economia na conta de luz pode ajudar a pagar a parcela de um sistema que é seu. <strong>Quer saber se vale a pena no seu caso?</strong></p>
      <p>Comece pelo valor médio da sua conta de luz. Ao enviar o pedido, a DWalt analisa seu projeto e dá o retorno pelo WhatsApp.</p>
    </section>
    <FinancingTestimonials />
    <footer className="foot"><span>DWalt Energia</span><span>Energia que vem do alto.</span></footer>
  </div>;
}
