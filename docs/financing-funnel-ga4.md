# Funil da simulação guiada: GA4

A rota `/simular-financiamento` usa a propriedade DWalt existente. Não há pixel adicional, alteração no consentimento do site ou mudança nas ações de conversão. Somente depois de o CRM confirmar a gravação são enfileiradas as conversões já configuradas. As conversões usam um UUID aleatório da medição, não o protocolo do CRM ou uma resposta; o protocolo continua sendo exibido apenas na tela de confirmação.

| Evento | Quando conta |
| --- | --- |
| `financing_form_start` | Primeira interação ou tentativa de avançar no formulário. |
| `financing_conversation_step` | Primeira exibição daquela etapa no carregamento atual. |
| `financing_advance_<etapa>` | Primeira validação bem-sucedida para avançar; na etapa 6 ainda não é cadastro. |
| `financing_invalid_step` | Uma tentativa recusada pela validação local, com código fixo. |
| `financing_step_error` | Consulta de CEP que precisa de preenchimento manual, timeout, rejeição ou falha do envio, com código fixo. |
| `financing_submit_attempt` | Tentativa efetiva de enviar ao CRM. |
| `financing_submit_success` | Confirmação com protocolo válido do CRM; diagnóstico, não marcar como conversão adicional. |

Parâmetros são restritos a `step_number` (1–6), `step_name` (rótulos fixos), `funnel_version` (2), `event_category` (fixo `financing_funnel_v2`), `event_label` (mesmo rótulo fixo de etapa) e, quando houver, `error_code` (lista fixa). Não enviar CPF, telefone, nomes, CEP, endereço, valores, protocolo, mensagem bruta nem identificador do CRM. Nenhuma nova ação de Meta Ads ou Google Ads é disparada por etapas.

## Como analisar no GA4

**Sem alterar a propriedade:** filtre na rota e monte um funil fechado com `page_view` ou `financing_form_start` (denominadores diferentes), depois `financing_advance_conta_energia`, `financing_advance_nome`, `financing_advance_whatsapp`, `financing_advance_cep`, `financing_advance_endereco`, `financing_advance_cpf` e `financing_submit_success`. Use etapas indiretamente seguidas e segmente por dispositivo e campanha/origem/mídia da sessão. Cada avanço mede o sucesso da validação daquela pergunta. As duas últimas fases distinguem validação do CPF/aceite e gravação no CRM.

**Visualizações e erros por pergunta:** use a dimensão de evento `event_label` se ela já estiver registrada na propriedade. Filtre `event_category = financing_funnel_v2` para separar os novos registros. Como alternativa, um Editor pode registrar `step_name`, `funnel_version` e `error_code` em **Administrador → Definições personalizadas → Criar dimensão personalizada → Escopo Evento**. Em **Explorar → Exploração de funil**, use seis passos condicionados a `financing_conversation_step` com cada rótulo fixo (na ordem acima) e o último `financing_submit_success`. Para cada pergunta, compare quem viu, validou e chegou à seguinte; investigue `financing_invalid_step` e `financing_step_error` por etapa e código. Usuários não medidos e eventos anteriores sem dimensões não aparecem retroativamente; a comparação estima abandono, não identifica indivíduos. As dimensões podem levar 24–48 horas para aparecer em relatórios.

Em homologação, valide os eventos com Tag Assistant/DebugView e o CRM de teste. Não envie um cadastro falso em produção.
