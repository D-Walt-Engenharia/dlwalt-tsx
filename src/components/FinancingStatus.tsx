import Link from 'next/link';
import { Check } from 'lucide-react';

export function FinancingSending() {
  return (
    <section className="send-state financing-status-enter" role="status" aria-live="polite" aria-atomic="true" aria-labelledby="financing-loading-heading">
      <div className="financing-solar-loader" aria-hidden="true">
        <div className="financing-solar-frame">
          {Array.from({ length: 12 }, (_, cell) => <span key={cell} className="financing-solar-cell" style={{ animationDelay: String(cell * 115) + 'ms' }} />)}
        </div>
        <div className="financing-solar-support" />
      </div>
      <h2 id="financing-loading-heading" tabIndex={-1}>Enviando seus dados para análise…</h2>
      <p className="help">Aguarde a confirmação do envio. Mantenha esta página aberta.</p>
      <div className="financing-send-track" aria-hidden="true"><span /></div>
      <small>Seu cadastro está sendo enviado.</small>
    </section>
  );
}

export function FinancingSuccess({ name, phone, protocol }: { name: string; phone: string; protocol: string }) {
  return <section className="success move-forward" aria-labelledby="financing-success-heading">
    <div className="success-icon" aria-hidden="true"><Check /></div>
    <h2 id="financing-success-heading" tabIndex={-1}>Pedido recebido, {name}!</h2>
    <p className="help">A equipe da DWalt vai dar continuidade à sua análise pelo WhatsApp informado.</p>
    <div className="receipt"><span>WhatsApp para retorno</span><strong>{phone}</strong><span>Protocolo {protocol}</span></div>
    <p className="success-note">Se a financeira precisar de algum documento, nossa equipe orientará você por lá.</p>
    <Link className="primary" href="/">Concluir</Link>
  </section>;
}
