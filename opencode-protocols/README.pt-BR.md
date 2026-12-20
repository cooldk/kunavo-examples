# O Sonnet aparece no OpenCode, mas a chamada retorna 404

Somos a equipe da Kunavo. Com a ajuda do Codex, testamos o que o OpenCode envia a um servidor local. Um modelo pode aparecer na lista mesmo quando o caminho da requisição está errado.

[Abrir o comparador em português](https://cooldk.github.io/kunavo-examples/opencode/?model=claude-sonnet-4-6&lang=pt-BR) · [English](README.md) · [中文](README.zh-CN.md)

[Confira em inglês se o OpenCode enviou o anexo PNG ou PDF](attachments.md).

## Confira o caminho e o nome do modelo

Execute `opencode --version` e, no OpenCode 2.6.4, use `opencode models --standalone`. Confira qual nome você selecionou. No nosso teste, os dois nomes abaixo enviaram o mesmo ID no corpo da requisição.

| Nome no OpenCode | Caminho | Campo `model` |
| --- | --- | --- |
| `kunavo/claude-sonnet-4-6` | `/v1/chat/completions` | `claude-sonnet-4-6` |
| `kunavo/sonnet-messages` | `/v1/messages` | `claude-sonnet-4-6` |

- Se o caminho contém `/v1/v1/`, confira a URL base. O provedor integrado já inclui `/v1`. Ao usar o adaptador deste exemplo com uma URL personalizada, deixe um único `/v1` no final da base.
- Se o caminho está correto, confira se sua conta tem acesso ao ID enviado. O prefixo `kunavo/` identifica o provedor no OpenCode. O modelo enviado ao servidor não leva esse prefixo.
- Se precisar de Messages, mescle o [trecho de configuração](opencode.json) com o arquivo atual e selecione `kunavo/sonnet-messages`. Mantenha os outros provedores. Alterar o nome de exibição, por si só, não muda a rota.

O arquivo de exemplo usa o alias curto `sonnet-messages`. Se você copiar o JSON do comparador, escolha `kunavo/claude-sonnet-4-6-native` no OpenCode. Os dois aliases apontam para o mesmo modelo e usam Messages. Basta configurar um deles.

## Teste local sem uma chave real

[Siga as instruções para macOS com Apple silicon](README.md#replay-on-macos). O comando abaixo usa o executável da CLI e um servidor local. Execute-o a partir da pasta `opencode-protocols` do repositório completo.

```sh
python3 replay.py --all /caminho/para/opencode
```

Nas versões 2.6.0, 2.6.1, 2.6.3, 2.6.4 e 2.6.6, verificamos 23 modelos integrados e 17 aliases por versão. Os valores de uso `7+3` são simulados. Uma chamada real pode gerar cobrança. Consulte o [formato de Messages](https://kunavo.com/pt-BR/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=opencode_br_1416&utm_content=readme) antes de trocar a URL local.
