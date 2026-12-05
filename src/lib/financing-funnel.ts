/** Private-by-design diagnostic telemetry for the five-step financing funnel. */
const STEP_NAMES = ['conta_energia', 'nome', 'whatsapp', 'cidade', 'cpf'] as const;
const ERRORS = ['invalid_input',
  'request_rejected', 'request_timeout', 'request_unconfirmed', 'request_failed'] as const;

export type FinancingFunnelError = (typeof ERRORS)[number];
type FunnelEventName = 'financing_form_start' | 'financing_conversation_step' |
  `financing_advance_${(typeof STEP_NAMES)[number]}` | 'financing_invalid_step' | 'financing_step_error' |
  'financing_submit_attempt' | 'financing_submit_success';

type FunnelEventParams = {
  step_number: number;
  step_name: (typeof STEP_NAMES)[number];
  funnel_version: 3;
  event_category: 'financing_funnel_v3';
  event_label: (typeof STEP_NAMES)[number];
  error_code?: FinancingFunnelError;
};
type SendFunnelEvent = (name: FunnelEventName, parameters: FunnelEventParams) => void;

/** One instance per mounted form; backtracking does not inflate reach/advance totals. */
export function createFinancingFunnelTracker(send: SendFunnelEvent) {
  const viewed = new Set<number>();
  const advanced = new Set<number>();
  let started = false;
  let saved = false;
  function emit(name: FunnelEventName, step: number, code?: FinancingFunnelError) {
    if (!Number.isInteger(step) || step < 0 || step >= STEP_NAMES.length) return;
    if (code !== undefined && !ERRORS.includes(code)) return;
    try {
      send(name, {
        step_number: step + 1,
        step_name: STEP_NAMES[step],
        funnel_version: 3,
        event_category: 'financing_funnel_v3',
        event_label: STEP_NAMES[step],
        ...(code === undefined ? {} : { error_code: code }),
      });
    } catch { /* Optional measurement must never affect the financing form. */ }
  }
  return {
    view(step: number) {
      if (viewed.has(step)) return;
      viewed.add(step);
      emit('financing_conversation_step', step);
    },
    start() {
      if (started) return;
      started = true;
      emit('financing_form_start', 0);
    },
    advance(step: number) {
      if (!Number.isInteger(step) || step < 0 || step >= STEP_NAMES.length || advanced.has(step)) return;
      advanced.add(step);
      emit(`financing_advance_${STEP_NAMES[step]}`, step);
    },
    invalid(step: number) {
      // Keep the existing event name for historical comparability.
      emit('financing_invalid_step', step, 'invalid_input');
    },
    error(step: number, code: FinancingFunnelError) {
      emit('financing_step_error', step, code);
    },
    attempt() {
      emit('financing_submit_attempt', 4);
    },
    confirmed() {
      if (saved) return;
      saved = true;
      emit('financing_submit_success', 4);
    },
  };
}
