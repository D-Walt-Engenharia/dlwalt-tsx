const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { createFinancingFunnelTracker } = require('../src/lib/financing-funnel.ts');

const capture = () => {
  const events = [];
  const tracker = createFinancingFunnelTracker((name, params) => events.push({ name, ...params }));
  return { tracker, events };
};
const names = ['conta_energia', 'nome', 'whatsapp', 'cep', 'endereco', 'cpf'];

test('backtracking and rerenders do not inflate reach and advance counts', () => {
  const { tracker, events } = capture();
  for (const index of [0, 1, 0, 1, 2, 2, 3, 4, 5, 4, 5]) {
    tracker.view(index);
    tracker.advance(index);
  }
  for (const stageEvents of [events.filter(e => e.name === 'financing_conversation_step'), events.filter(e => e.name.startsWith('financing_advance_'))]) {
    assert.deepEqual(stageEvents.map(e => e.step_number), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(stageEvents.map(e => e.step_name), names);
    assert.ok(stageEvents.every(e => e.funnel_version === 2 && e.event_category === 'financing_funnel_v2'));
    assert.deepEqual(stageEvents.map(e => e.event_label), names);
  }
  assert.deepEqual(events.filter(e => e.name.startsWith('financing_advance_')).map(e => e.name),
    names.map(name => 'financing_advance_' + name));
});

test('attempts and errors stay diagnostic, not conversions', () => {
  const { tracker, events } = capture();
  tracker.start();
  tracker.start();
  tracker.invalid(0);
  tracker.error(3, 'cep_lookup_failed');
  tracker.attempt();
  tracker.error(5, 'request_timeout');
  tracker.attempt();
  assert.deepEqual(events.map(e => e.name), [
    'financing_form_start', 'financing_invalid_step', 'financing_step_error',
    'financing_submit_attempt', 'financing_step_error', 'financing_submit_attempt',
  ]);
  assert.deepEqual(events.filter(e => e.error_code).map(e => e.error_code),
    ['invalid_input', 'cep_lookup_failed', 'request_timeout']);
  tracker.confirmed();
  tracker.confirmed();
  assert.equal(events.filter(e => e.name === 'financing_submit_success').length, 1);
  assert.ok(events.every(e => !['Lead', 'generate_lead', 'conversion'].includes(e.name)));
});

test('only whitelisted step labels and error codes can go to Analytics', () => {
  const { tracker, events } = capture();
  tracker.view('usuario@example.com');
  tracker.error(3, '76870-007');
  tracker.error(3, 'cep_address_incomplete', '55544433322');
  tracker.invalid(5, '55544433322');
  assert.deepEqual(events, [
    { name: 'financing_step_error', step_number: 4, step_name: 'cep', funnel_version: 2, event_category: 'financing_funnel_v2', event_label: 'cep', error_code: 'cep_address_incomplete' },
    { name: 'financing_invalid_step', step_number: 6, step_name: 'cpf', funnel_version: 2, event_category: 'financing_funnel_v2', event_label: 'cpf', error_code: 'invalid_input' },
  ]);
});

test('a blocked measurement provider never interrupts the form', () => {
  const tracker = createFinancingFunnelTracker(() => { throw new Error('blocked'); });
  assert.doesNotThrow(() => {
    tracker.view(0);
    tracker.start();
    tracker.advance(0);
    tracker.attempt();
    tracker.confirmed();
  });
});

test('guided integration preserves CRM gating and keeps its protocol out of tracking', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/components/ConversationalFinancing.tsx'), 'utf8');
  const attempt = source.indexOf('funnel.attempt()');
  const submit = source.indexOf("api.post('/financial/conversational-lead'");
  const guard = source.indexOf('if (!saved)');
  const success = source.indexOf('funnel.confirmed()');
  const conversion = source.indexOf('try { track(eventId); }');
  assert.ok(attempt > 0 && submit > attempt && guard > submit && success > guard && conversion > success);
  assert.match(source, /send_to: GA4_MEASUREMENT_ID/);
  assert.match(source, /conversionEventId\.current \|\| \(conversionEventId\.current = newSubmissionKey\(\)\)/);
  assert.doesNotMatch(source, /track\(saved\.registrationId\)/);
});
