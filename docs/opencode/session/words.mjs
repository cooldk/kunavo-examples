export const copy={
  en:{
    routes:'Request paths', title:'What does chat history cost?',
    intro:'Compare a continuous session with fresh requests. Each request includes the same project context. Only the continuous session carries earlier turns.',
    reset:'Reset example',model:'Model',turns:'Turns',shared:'Project tokens',prompt:'New input / turn',reply:'Output / turn',
    same:'One session',fresh:'Separate requests',difference:'Added cost',chart:'Input tokens by turn',initial:'Project + new input',history:'Earlier turns',
    breakdown:'See the calculation for each turn',turn:'Turn',total:'Total input',carried:'Reused text',band:'Rate',charge:'Cost (USD)',
    next:'Using this model in OpenCode?',nextLine:'Check your route and key setup before making a paid request.',setup:'Open setup guide',price:'Model rates',
    limits:'Illustrative USD estimate using Kunavo prices on 22 Dec 2026. One request per turn, full history, no caching, summaries, tools, retries or extra instructions. Real sessions vary. Separate requests lose prior answers.',
    local:'Made by the Kunavo operator with Codex. Inputs stay in this tab. No key, upload or model call.',proof:'See the OpenCode 2.6.6 local replay',feed:'Price data',
    start:n=>'Long rates first apply on turn '+n+'.',basic:'All turns use the standard rate.',threshold:n=>'Long rate above '+n+' input tokens.',flat:'Single rate for this model.',
    details:(a,b,c)=>'Input / output per million tokens at the standard rate is '+a+(b?' and at the long rate is '+b:'')+'. Each fresh request costs '+c+'.',
    low:'Standard',high:'Long',value:'Enter whole tokens and 1 to 24 turns. Input and output per turn must both be positive.',
    output:n=>'Output per turn exceeds the published limit of '+n+' tokens.',
    context:(i,n)=>'Turn '+i+' exceeds the '+n+' token window including output. Reduce the turns or tokens. The calculator does not simulate automatic compaction.'
  },
  zh:{
    routes:'请求路径',title:'带上聊天历史，多花多少钱？',
    intro:'比较连续对话和每轮单独请求。两边每轮都发送同一份项目资料和等量新输入。连续对话还会带上此前的问答。',
    reset:'恢复示例',model:'模型',turns:'对话轮数',shared:'项目资料 token 数',prompt:'每轮新输入 token 数',reply:'每轮输出 token 数',
    same:'连续对话',fresh:'每轮独立请求',difference:'多出的费用',chart:'每轮输入 token 数',initial:'项目资料和新输入',history:'历史问答',
    breakdown:'查看每轮计算',turn:'轮次',total:'总输入',carried:'历史输入量',band:'计价档位',charge:'费用（美元）',
    next:'想在 OpenCode 中使用这个模型？',nextLine:'发起付费请求前，先检查模型路径和密钥配置。',setup:'查看接入指南',price:'模型单价',
    limits:'按 2026 年 12 月 22 日 Kunavo 价目表估算美元费用。假设每轮一条请求，连续对话保留全部历史，忽略缓存、摘要、工具、重试及其他指令。独立请求不保留上轮答案，实际使用可能不同。',
    local:'Kunavo 运营方与 Codex 制作。数字只在当前页面内计算，无需密钥，不上传数据，不调用模型。',proof:'查看 OpenCode 2.6.6 本地回放',feed:'公开价格数据',
    start:n=>'第 '+n+' 轮起按长输入价格计算。',basic:'所有轮次都按基础价计算。',threshold:n=>'单次输入超过 '+n+' 个 token 后切换价格。',flat:'该模型仅有一个计价档位。',
    details:(a,b,c)=>'每百万 token 输入和输出单价，基础档为 '+a+(b?'，长输入档为 '+b:'')+'。独立请求每轮 '+c+'。',
    low:'基础',high:'长输入',value:'请填写整数，轮数为 1 到 24。每轮新输入和输出都需要大于零。',
    output:n=>'每轮输出超出了 '+n+' 个 token 的公开上限。',context:(i,n)=>'第 '+i+' 轮的输入和输出超过了 '+n+' 个 token 的上下文上限。请减少轮数或 token 数。本工具不模拟自动压缩。'
  },
  ja:{
    routes:'リクエスト経路',title:'会話履歴を送ると、いくら増える？',
    intro:'会話を続ける場合と毎回新しく始める場合を比較します。どちらも毎回同じプロジェクト資料と同じ量の新規入力を送ります。会話を続ける場合は過去のやり取りも送ります。',
    reset:'例に戻す',model:'モデル',turns:'往復回数',shared:'資料のトークン数',prompt:'毎回の新規入力',reply:'毎回の出力',
    same:'会話を継続',fresh:'毎回新しい会話',difference:'追加費用',chart:'各回の入力トークン数',initial:'資料と新規入力',history:'過去のやり取り',
    breakdown:'各回の計算を見る',turn:'回',total:'入力合計',carried:'履歴',band:'料金区分',charge:'費用（米ドル）',
    next:'このモデルを OpenCode で使うには',nextLine:'有料のリクエストを送る前に経路とキー設定を確認できます。',setup:'設定ガイドへ',price:'モデル料金',
    limits:'2026 年 12 月 22 日の Kunavo 料金に基づく米ドルの試算です。毎回 1 リクエストとし、継続時は履歴をすべて保持します。キャッシュ、要約、ツール、再試行、追加の指示は含みません。新しい会話は前の回答を引き継ぎません。実際の費用は変わります。',
    local:'Kunavo 運営者が Codex と制作。計算はタブ内で完結します。キー不要で、入力の送信やモデルの呼び出しはありません。',proof:'OpenCode 2.6.6 のローカル検証',feed:'料金データ',
    start:n=>n+' 回目から長文料金が適用されます。',basic:'全ての回で標準料金です。',threshold:n=>'入力が '+n+' トークンを超えると長文料金になります。',flat:'このモデルの料金区分は 1 つです。',
    details:(a,b,c)=>'100 万トークンあたりの入力と出力の単価は標準で '+a+(b?'、長文で '+b:'')+'。新しい会話は毎回 '+c+' です。',
    low:'標準',high:'長文',value:'整数を入力してください。回数は 1〜24、各回の新規入力と出力は 1 以上です。',
    output:n=>'各回の出力が上限の '+n+' トークンを超えています。',context:(i,n)=>i+' 回目で入出力が上限の '+n+' トークンを超えます。回数またはトークン数を減らしてください。自動圧縮は含みません。'
  },
  'pt-BR':{
    routes:'Rotas da API',title:'Quanto custa manter o histórico?',
    intro:'Compare uma conversa contínua com pedidos separados. Cada pedido inclui o mesmo contexto do projeto e a mesma quantidade de texto novo. A conversa contínua também inclui as mensagens anteriores.',
    reset:'Restaurar exemplo',model:'Modelo',turns:'Rodadas',shared:'Tokens do projeto',prompt:'Entrada nova por vez',reply:'Saída por vez',
    same:'Uma conversa',fresh:'Pedidos separados',difference:'Custo adicional',chart:'Tokens de entrada por rodada',initial:'Projeto e entrada nova',history:'Histórico',
    breakdown:'Ver o cálculo de cada rodada',turn:'Rodada',total:'Entrada total',carried:'Histórico',band:'Tarifa',charge:'Custo (USD)',
    next:'Quer usar este modelo no OpenCode?',nextLine:'Confira a rota e a configuração da chave antes de fazer um pedido pago.',setup:'Guia de configuração',price:'Preços do modelo',
    limits:'Estimativa em USD com os preços da Kunavo em 22 de dezembro de 2026. Um pedido por rodada, histórico completo, sem cache, resumos, ferramentas, tentativas extras ou outras instruções. Pedidos separados perdem as respostas anteriores. O custo real pode variar.',
    local:'Criado pela equipe da Kunavo com o Codex. Os dados ficam nesta aba. Não exige chave, não envia dados nem chama modelos.',proof:'Teste local no OpenCode 2.6.6',feed:'Dados de preços',
    start:n=>'A tarifa longa começa na rodada '+n+'.',basic:'Todas as rodadas usam a tarifa padrão.',threshold:n=>'A tarifa muda acima de '+n+' tokens de entrada.',flat:'Este modelo tem uma única tarifa.',
    details:(a,b,c)=>'Entrada e saída por milhão de tokens custam '+a+' na tarifa padrão'+(b?' e '+b+' na tarifa longa':'')+'. Cada pedido separado custa '+c+'.',
    low:'Padrão',high:'Longa',value:'Use números inteiros e de 1 a 24 rodadas. A entrada nova e a saída devem ser positivas.',
    output:n=>'A saída por rodada supera o limite de '+n+' tokens.',context:(i,n)=>'A rodada '+i+' supera a janela de '+n+' tokens incluindo a saída. Reduza as rodadas ou os tokens. O cálculo não simula a compactação automática.'
  }
};
