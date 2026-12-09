# Funil da simulação guiada: GA4

A versão 3 tem cinco etapas: conta_energia → nome → whatsapp → cidade → cpf. A análise de financiamento recebe somente a cidade na localização, sem CEP, logradouro, número ou UF. A versão 2 anterior tinha CEP e endereço entre WhatsApp e CPF. Não combine os contadores de navegação de versões diferentes em uma mesma sequência.

O destino do Analytics não mudou. O formulário não envia nome, telefone, CPF, cidade, respostas ou protocolo ao Analytics. O evento de avanço usa apenas os nomes fixos das etapas, incluindo `financing_advance_cidade`. Use `funnel_version = 3` ou `event_category = financing_funnel_v3` quando a dimensão estiver disponível; caso contrário, separe as janelas antes e depois da publicação. Métricas contam eventos e não necessariamente pessoas.

`financing_submit_attempt` registra o início do envio. `financing_submit_success`, assim como as conversões já configuradas, exige confirmação com protocolo válido do CRM. O protocolo não é enviado às ferramentas de anúncio ou Analytics. Nenhum erro ou avanço conta como conversão.

Validar com um CRM de teste, sem contas, telefones ou CPFs reais e sem conversões de produção. Publicar o serviço do CRM compatível com as versões 2 e 3 primeiro e somente depois o site.
