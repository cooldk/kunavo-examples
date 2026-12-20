// Built-in Kunavo selectors only. See opencode-protocols/attachments*.csv.
// Both test files behaved identically. Keep this independent of model families.
const attachedBoth = new Set([
 'claude-fable-5','claude-fable-5-1','claude-fable-5-2','claude-haiku-4-5',
 'claude-haiku-5-5','claude-opus-4-6','claude-opus-4-7','claude-opus-4-8',
 'claude-opus-5','claude-opus-5-5','claude-sonnet-4-6','claude-sonnet-5','claude-sonnet-5-5'
]);
const changed = new Set([
 'gpt-5-5','gpt-5-6-sol','gpt-5-6-terra','gpt-6-astra','gpt-6-luna','gpt-6-sol'
]);
const omittedBoth = new Set(['gpt-6-1-sol','gpt-6-1-terra','gpt-6-2-astra','gpt-6-2-sol']);
export function fileTrace(id) {
 if(attachedBoth.has(id))return ['sent','sent','sent'];
 if(changed.has(id))return ['sent','omitted','omitted'];
 if(omittedBoth.has(id))return ['omitted','omitted','omitted'];
 return ['unknown','unknown','unknown'];
}
export const fileText={
 en:{
  question:'Did the PNG or PDF leave my machine?',sent:'File sent',omitted:'Warning text only',unknown:'Untested',
  builtin:'Bundled catalog',updated:'Dec 21 catalog',scope:'Local tests on macOS arm64 using the built-in selector. A normal reply can arrive even if the CLI sends a warning in place of your file. File delivery to our test server says nothing about how a model processes it.',
  replayFiles:'Reproduce the 184 local requests'
 },
 zh:{
  question:'图片和 PDF 真的发出去了吗？',sent:'已发送文件',omitted:'仅发送文字提示',unknown:'未测试',
  builtin:'内置目录',updated:'12 月 21 日公开目录',scope:'在 macOS arm64 上使用内置模型 ID 做本机测试。客户端用文字提示替代文件时，仍可能收到正常回复。文件送到测试服务器也无法证明模型能解析文件。',
  replayFiles:'复测这 184 个本地请求'
 },
 ja:{
  question:'PNG や PDF は実際に送信された？',sent:'ファイルを送信',omitted:'警告文のみ',unknown:'未検証',
  builtin:'内蔵カタログ',updated:'12 月 21 日の公開カタログ',scope:'macOS arm64 で標準モデル ID を使ったローカルテストです。ファイルが警告文に置き換わっても返信が届くことがあります。テストサーバーがファイルを受信しても、モデルが内容を処理できるかは分かりません。',
  replayFiles:'184 件のリクエストをローカルで再現'
 },
 'pt-BR':{
  question:'O PNG ou PDF saiu do meu computador?',sent:'Arquivo enviado',omitted:'Só o aviso em texto',unknown:'Sem teste',
  builtin:'Catálogo integrado',updated:'Catálogo de 21 de dezembro',scope:'Testes locais no macOS arm64 com o seletor padrão. Você pode receber uma resposta mesmo quando o cliente envia um aviso no lugar do arquivo. O recebimento pelo servidor de teste não comprova que o modelo consegue ler o arquivo.',
  replayFiles:'Reproduzir as 184 requisições locais'
 }
};
