const test = require('node:test');
const assert = require('node:assert/strict');
const { validateConversationStep, cpfIsValid, normalizePhone, initialConversation } = require('../src/lib/conversational-financing.ts');

test('each step rejects missing essential information', () => {
 const data={...initialConversation};
 for(const step of [0,1,2,3,4,5]) assert.ok(validateConversationStep(step,data),`step ${step} must reject`);
});
test('a complete request passes every step', () => {
 const data={...initialConversation,energyBillValue:'650',fullName:'Cliente de Teste',phone:'(69) 99999-9999',zipcode:'76870-000',street:'Linha de teste',houseNumber:'S/N',city:'Ariquemes',state:'RO',cpf:'529.982.247-25',privacyAccepted:true};
 for(let step=0;step<6;step++) assert.equal(validateConversationStep(step,data),null,`step ${step}`);
});
test('CPF verification checks the digits and rejects repeated patterns',()=>{
 assert.equal(cpfIsValid('529.982.247-25'),true);assert.equal(cpfIsValid('529.982.247-26'),false);assert.equal(cpfIsValid('111.111.111-11'),false);
});
test('phone format retains local DDD and rejects bogus values',()=>{
 assert.equal(normalizePhone('(69) 99999-9999'),'69999999999');
 assert.ok(validateConversationStep(2,{...initialConversation,phone:'00000000000'}));
});

test('CPF and privacy are validated together on the last screen', () => {
 assert.ok(validateConversationStep(5, {...initialConversation,cpf:'52998224725',privacyAccepted:false}));
 assert.equal(validateConversationStep(5, {...initialConversation,cpf:'52998224725',privacyAccepted:true}), null);
});
