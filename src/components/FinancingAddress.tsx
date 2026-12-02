import type { ConversationalForm } from '@/lib/conversational-financing';
import { MapPin } from 'lucide-react';

type AddressField = 'street' | 'district' | 'city' | 'state' | 'houseNumber';
type Props = { form: ConversationalForm; editing: boolean; onEdit: () => void; onChange: (key: AddressField, value: string) => void };

export default function FinancingAddress({ form, editing, onEdit, onChange }: Props) {
  const field = (key: AddressField, label: string, autoComplete: string, maxLength: number, placeholder = '') => <div>
    <label className="field-label" htmlFor={key}>{label}</label>
    <div className="field-wrap"><input id={key} autoComplete={autoComplete} maxLength={maxLength} value={form[key]}
      onChange={e => onChange(key, key === 'state' ? e.target.value.toUpperCase() : e.target.value)} placeholder={placeholder}
      aria-describedby="financing-help financing-error" /></div>
  </div>;
  return <>
    {editing ? <div className="editor">
      {field('street', 'Rua, avenida, linha rural ou referência', 'address-line1', 200)}
      {field('district', 'Bairro (opcional)', 'address-level3', 150)}
      <div className="city-row">{field('city', 'Cidade', 'address-level2', 120)}{field('state', 'UF', 'address-level1', 2, 'RO')}</div>
    </div> : <div className="address"><span className="pin"><MapPin aria-hidden="true" /></span>
      <div className="address-copy"><strong>{form.street}</strong><small>{[form.district, form.city + ' – ' + form.state].filter(Boolean).join(' · ')}</small></div>
      <button type="button" className="text-button" aria-label="Editar endereço" onClick={onEdit}>Editar</button>
    </div>}
    {field('houseNumber', 'Número do imóvel', 'off', 30, 'Número ou S/N')}
    <button type="button" className="text-button no-number" onClick={() => onChange('houseNumber', 'S/N')}>Imóvel sem número</button>
  </>;
}
