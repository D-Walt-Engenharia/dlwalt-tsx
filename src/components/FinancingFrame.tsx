import { type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MessagesSquare } from 'lucide-react';
import { SiteFlags } from '@/components/SiteFlags';
import { COMPANY_INFO } from '@/lib/data/company';
import { TESTIMONIALS } from '@/lib/constants/testimonials';
import { trackContact } from '@/lib/tracking';

export default function FinancingFrame({ step, submitted, sending, children }: { step: number; submitted: boolean; sending: boolean; children: ReactNode }) {
  const count = submitted || sending ? 6 : step + 1;
  return <div className="guided-financing" data-stage={submitted || sending ? 6 : step}>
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
          <h1 id="financing-page-title">Simule o financiamento da sua energia solar.</h1>
          <p className="cover-sub">Conheça as condições para o seu projeto e receba o resultado pelo WhatsApp.</p>
        </div>
      </section>
      <section className="desk" aria-label="Atendimento de simulação">
        <div className="conversation">
          <div className="service-line"><div className="service"><span className="agent-icon" aria-hidden="true"><MessagesSquare /></span>Atendimento DWalt</div>
            <span className="step-count">{submitted ? 'Concluído' : sending ? 'Enviando' : count + ' de 6'}</span></div>
          <div className="progress" role="progressbar" aria-label="Progresso do atendimento" aria-valuemin={0} aria-valuemax={6} aria-valuenow={count} aria-valuetext={submitted ? 'Pedido registrado' : 'Pergunta ' + count + ' de 6'}>
            {Array.from({ length: 6 }, (_, i) => <i key={i} className={i < count ? 'on' : undefined} />)}
          </div>
          {children}
          <div className="form-links"><Link href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</Link>
            <a href={'https://wa.me/' + COMPANY_INFO.contact.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => trackContact('financing_whatsapp')}>Falar com a DWalt</a></div>
        </div>
        <p className="fine-print">Análise gratuita <span aria-hidden="true">·</span> Sujeito à análise de crédito.</p>
      </section>
    </main>
    <section aria-labelledby="sobre-dwalt" style={{ maxWidth: '62ch', margin: '0 auto', padding: '2rem 1.5rem', lineHeight: 1.6 }}>
      <h2 id="sobre-dwalt">Sobre a DWalt Energia</h2>
      <p style={{ marginTop: '0.75rem' }}>A DWalt Energia tem mais de dez anos de história. Mais de três mil clientes já confiaram em nossos serviços. Atendemos famílias, empresas e propriedades rurais em todo o estado de Rondônia.</p>
      <p style={{ marginTop: '0.75rem' }}>Nossa equipe de engenharia planeja o sistema de acordo com o seu consumo. Cuidamos da instalação e, depois que o sistema começa a gerar energia, você pode contar com o nosso suporte.</p>
    </section>
    <section aria-labelledby="depoimentos" style={{ maxWidth: '62ch', margin: '0 auto', padding: '0 1.5rem 2rem', lineHeight: 1.6 }}>
      <h2 id="depoimentos">Clientes que confiaram no nosso trabalho</h2>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {TESTIMONIALS.map(({ id, name, location, url }) => url && (
          <li key={id} style={{ padding: '1rem 0', borderBottom: '1px solid currentColor' }}>
            <strong>{name}</strong> · {location}
            <div><a href={url.replace('/embed/', '/watch?v=')} target="_blank" rel="noopener noreferrer" aria-label={'Assistir ao relato de ' + name} style={{ textDecoration: 'underline', display: 'inline-block', padding: '0.5rem 0' }}>Assistir ao relato</a></div>
          </li>
        ))}
      </ul>
    </section>
    <footer className="foot"><span>DWalt Energia</span><span>Energia que vem do alto.</span></footer>
  </div>;
}
