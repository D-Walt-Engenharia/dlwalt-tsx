import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Sun } from 'lucide-react';
import { COMPANY_INFO } from '@/lib/data/company';
import { HomeMotion } from './HomeMotion';
import styles from './HomeSolarHero.module.css';

export function HomeHero() {
  return (
    <div id="home" role="region" aria-labelledby="home-headline" className={styles.hero}>
      <picture className={styles.photo}>
        <source media="(max-width: 720px)" srcSet="/usina-bess-850.webp" />
        <img src="/usina-bess-1536.webp" alt="Vista ilustrativa de uma usina solar com armazenamento de energia em baterias (BESS) ao pôr do sol." width={1536} height={1024} fetchPriority="high" />
      </picture>
      <div className={styles.scrim} aria-hidden="true" />
      <HomeMotion />
      <div className={styles.wrap}>
        <p className={styles.tag}><Sun size={15} aria-hidden="true" /> Energia solar em Rondônia</p>
        <h1 id="home-headline" className={styles.title}>Pague menos<span>na conta de luz.</span></h1>
        <div className={styles.conversion}>
          <p className={styles.support}>Use o valor da sua conta e descubra quanto você pode economizar por mês com energia solar.</p>
          <div className={styles.actions}>
            <Link className={styles.primary} href="/calculadora-solar">Simular minha economia <ArrowRight size={20} aria-hidden="true" /></Link>
            <a className={styles.secondary} href={'https://wa.me/' + COMPANY_INFO.contact.whatsapp}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.8 11.7a8.7 8.7 0 0 1-12.9 7.7L3 20.8l1.4-4.7a8.7 8.7 0 1 1 16.4-4.4Z"/><path d="M8 8.3c.3-.5.6-.7 1-.7h.3l1 2.3-.7.9c.9 1.6 2 2.7 3.9 3.4l.8-1.1 2.2 1.1c-.1 1-.7 1.8-1.7 1.9-2.3.1-5.8-2.3-7-4.6-.6-1.2-.7-2.4.2-3.2Z" strokeWidth="1.25"/></svg>
              Falar no WhatsApp
            </a>
          </div>
        </div>
      </div>
      <div className={styles.foot}><div className={styles.strip}>
        <p>Desde 2016 em Rondônia</p>
        <Link href="/projetos">Ver projetos reais <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div></div>
    </div>
  );
}
