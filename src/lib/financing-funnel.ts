/** Diagnostic telemetry for the public financing funnel. */
export const FINANCING_STEPS = ['conta_energia', 'nome', 'whatsapp', 'cidade', 'cpf'] as const;
export const FINANCING_FLOW_VERSION = 3;
export const FINANCING_LAST_STEP = FINANCING_STEPS.length - 1;

const ERRORS = ['invalid_input',
  'request_rejected', 'request_timeout', 'request_unconfirmed', 'request_failed'] as const;

export type FinancingFunnelError = (typeof ERRORS)[number];
type FunnelEventName = 'financing_form_start' | 'financing_conversation_step' |
  `financing_advance_${(typeof FINANCING_STEPS)[number]}` | 'financing_invalid_step' | 'financing_step_error' |
  'financing_submit_attempt' | 'financing_submit_success';

type FunnelEventParams = {
  step_number: number;
  step_name: (typeof FINANCING_STEPS)[number];
  funnel_version: typeof FINANCING_FLOW_VERSION;
  event_category: 'financing_funnel_v3';
  event_label: (typeof FINANCING_STEPS)[number];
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
    if (!Number.isInteger(step) || step < 0 || step >= FINANCING_STEPS.length) return;
    if (code !== undefined && !ERRORS.includes(code)) return;
    try {
      send(name, {
        step_number: step + 1,
        step_name: FINANCING_STEPS[step],
        funnel_version: FINANCING_FLOW_VERSION,
        event_category: 'financing_funnel_v3',
        event_label: FINANCING_STEPS[step],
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
      if (!Number.isInteger(step) || step < 0 || step >= FINANCING_STEPS.length || advanced.has(step)) return;
      advanced.add(step);
      emit(`financing_advance_${FINANCING_STEPS[step]}`, step);
    },
    invalid(step: number) {
      // Keep the existing event name for historical comparability.
      emit('financing_invalid_step', step, 'invalid_input');
    },
    error(step: number, code: FinancingFunnelError) {
      emit('financing_step_error', step, code);
    },
    attempt() {
      emit('financing_submit_attempt', FINANCING_LAST_STEP);
    },
    confirmed() {
      if (saved) return;
      saved = true;
      emit('financing_submit_success', FINANCING_LAST_STEP);
    },
  };
}
