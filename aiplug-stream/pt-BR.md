# O servidor mandou zero tokens ou faltou a medição?

Operamos o Kunavo e usamos o Codex para testar a [sugestão feita no TabNews](https://www.tabnews.com.br/plugandship/6ea5d8ff-6171-40bd-8c44-dbf2c9b034bf). O teste usa dados sintéticos. Os números servem para conferir a leitura do cliente e não dizem quanto um provedor cobrou.

Use o Node.js 20.19 ou mais recente na pasta `aiplug-stream`. A instalação baixa as dependências fixadas. Depois disso, o [teste](coverage.mjs) roda sem rede e sem chave.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
~~~

As três respostas terminam normalmente e trazem o mesmo texto. O teste verifica que todas as requisições usam `stream_options.include_usage`. Quando há medição, ela vem antes do fim da escolha para isolar o [problema de ordem dos eventos](README.md).

| O que o servidor envia | Total lido no fluxo | Total do adaptador |
| --- | --- | --- |
| Nenhum evento de uso | `null` | 0 |
| Zero explícito | 0 | 0 |
| 7 tokens de entrada e 3 de saída | 10 | 10 |

O contador no teste começa em `null`. Um evento de uso pode mudar esse valor para zero. Nas versões 0.2.5 e 0.3.2 do AIPlug, se você guardar apenas o total de `converseStream()`, perde a distinção entre as duas primeiras linhas.

A média foi de **5 tokens por requisição medida**, com medição em **2 de 3 requisições**. A média das três continua desconhecida. Usar `filter(Boolean)` descartaria o zero real e daria 10. Substituir a medição ausente por zero daria 3,33. Se nenhuma medição chegar, mantenha a média em `null`. Guarde estimativas locais em outro campo.

## E se o uso vier no fim?

Na versão [0.3.2](https://github.com/docmd-io/aiplug/releases/tag/v0.3.2), o cliente lê os 10 tokens nas três posições testadas, inclusive quando o evento com `choices: []` chega depois do último trecho do texto. A versão 0.2.5 perdeu duas das três medições. Se o servidor nunca enviar o uso, o valor continua desconhecido. Para testar só a posição dos eventos, compare `node replay.mjs --expect-025` e `node replay.mjs --check`.

Para usar o Kunavo com o AIPlug 0.3.2, selecione `openai-compatible` e informe `https://api.kunavo.com/v1` como `baseURL`. O cliente acrescenta `/chat/completions`. O teste local não envia prompts. As chamadas reais podem gerar custos.
