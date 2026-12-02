/** State and validation of the public conversational preregistration. */
export interface ConversationalForm {
  energyBillValue: string;
  fullName: string;
  phone: string;
  zipcode: string;
  street: string;
  district: string;
  houseNumber: string;
  city: string;
  state: string;
  cpf: string;
  privacyAccepted: boolean;
}

export const initialConversation: ConversationalForm = {
  energyBillValue: '', fullName: '', phone: '', zipcode: '', street: '', district: '',
  houseNumber: '', city: '', state: '', cpf: '', privacyAccepted: false,
};

const STATES = new Set(['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']);
export const normalizePhone = (phone: string): string => phone.replace(/\D/g, '');
export const normalizeCpf = (cpf: string): string => cpf.replace(/\D/g, '');
export function cpfIsValid(raw: string): boolean {
  const cpf = normalizeCpf(raw);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;
  for (const length of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(cpf[i]) * (length + 1 - i);
    const result = (sum * 10) % 11;
    if ((result === 10 ? 0 : result) !== Number(cpf[length])) return false;
  }
  return true;
}

export function validateConversationStep(step: number, form: ConversationalForm): string | null {
  switch (step) {
    case 0:
      if (!/^\d{1,8}(?:,\d{0,2})?$/.test(form.energyBillValue) || Number(form.energyBillValue.replace(',', '.')) <= 0) {
        return 'Informe um valor válido para sua conta de energia.';
      }
      break;
    case 1:
      if (form.fullName.trim().length < 3 || form.fullName.trim().length > 150) return 'Informe seu nome completo.';
      break;
    case 2:
      if (!/^[1-9]{2}\d{8,9}$/.test(normalizePhone(form.phone))) return 'Informe um WhatsApp com DDD válido.';
      break;
    case 3:
      if (form.zipcode.replace(/\D/g, '').length !== 8) return 'Confira os 8 números do CEP.';
      break;
    case 4:
      if (!form.street.trim()) return 'Informe a rua, linha rural ou referência do imóvel.';
      if (!form.houseNumber.trim()) return 'Informe o número ou escolha Imóvel sem número.';
      if (form.city.trim().length < 2 || !STATES.has(form.state.trim().toUpperCase())) return 'Confirme sua cidade e seu estado.';
      break;
    case 5:
      if (!cpfIsValid(form.cpf)) return 'Confira os 11 dígitos do CPF.';
      if (!form.privacyAccepted) return 'Confirme que leu as informações sobre o uso dos seus dados.';
      break;
  }
  return null;
}
