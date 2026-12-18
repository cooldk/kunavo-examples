const query = new URLSearchParams(location.search)
const lang = ['en','zh','ja'].includes(query.get('lang')) ? query.get('lang') : 'en'
const t = (en,zh,ja) => ({ en,zh,ja })[lang]
const el = id => document.getElementById(id)
const host = 'https://api.kunavo.com'
const v1 = host + '/v1'
const suffix = '/chat/completions'
const source = 'https://github.com/cooldk/kunavo-examples/tree/main/'
const cases = {
  deepchat: {
    build: 'DeepChat v1.2.0  ·  Add Custom Provider',
    field: 'API Type',
    tip: t('v1.2.0 has no built-in Kunavo preset. Add a custom provider and keep the API Base URL at '+v1+'. Both options can load the model list.',
      'v1.2.0 未内置 Kunavo。添加自定义服务商后，API Base URL 填 '+v1+'。两个选项都能加载模型列表。',
      'v1.2.0 に Kunavo のプリセットはありません。カスタムプロバイダーを追加し、API Base URL に '+v1+' を指定します。どちらもモデル一覧を取得できます。'),
    options: [
      ['OpenAI',v1,'/responses',t('This setting selects the Responses API. A working model list does not tell you which chat path is in use.',
        '此设置选择 Responses 接口。模型列表能加载，仍需核对聊天请求的路径。',
        'この設定では Responses API を使います。モデル一覧を取得できても、会話の送信先は別に確認する必要があります。')],
      ['OpenAI Completions',v1,suffix,t('The chat request now goes to Chat Completions. The model list still comes from /v1/models.',
        '聊天请求现在会发往 Chat Completions。模型列表仍从 /v1/models 获取。',
        'チャットの送信先は Chat Completions に変わります。モデル一覧は引き続き /v1/models から取得します。')]
    ],
    note: t('The test server accepts Chat Completions and deliberately rejects Responses. This demonstrates client routing only. Check which API your model supports before sending a live request.',
      '本地测试服务接受 Chat Completions，并刻意拒绝 Responses。这里展示客户端如何选择路径。实际调用前请核对模型支持的接口。',
      'テスト用サーバーは意図的に Responses を拒否します。ここで確認できるのはクライアントの経路だけです。実際に利用する前にモデルの対応 API を確認してください。'),
    link: source+'deepchat-routing/'
  },
  llama: {
    build: 'llama.vscode  ·  PR #292  ·  445de5a',
    field: t('Chat endpoint','Chat 端点','Chat の接続先'),
    tip: t('Keep llama-vscode.ai_api_version at v1. Compare a manual endpoint with the proposed Kunavo preset.',
      '保留 llama-vscode.ai_api_version 的 v1 设置。对比手填地址和提议中的 Kunavo 预设。',
      'llama-vscode.ai_api_version は v1 のままです。手動入力と提案中の Kunavo プリセットを比較します。'),
    options: [
      [v1,v1,'/v1'+suffix,t('The version appears twice. This manual setting also sent model discovery to /v1/v1/models.',
        '版本号重复了。这种手填方式也会把模型发现请求发往 /v1/v1/models。',
        'バージョンが重複します。この設定ではモデル一覧の取得先も /v1/v1/models になりました。')],
      [host,host,'/v1'+suffix,t('The extension adds the version. This is the path we observed for Generate Commit Message in the proposed build.',
        '扩展会添加版本号。这是候选版本在生成提交信息时使用的路径。',
        '拡張機能がバージョンを加えます。提案中のビルドでコミットメッセージを生成した際の送信先です。')]
    ],
    note: t('Generate Commit Message can send staged or unstaged changes to the provider. Use synthetic edits in a disposable repository. Chat with AI opens a web view. Inline completion has separate settings.',
      '生成提交信息可能把暂存或未暂存的改动发给服务商。请用临时仓库和虚构内容测试。Chat with AI 打开网页视图，行内补全另有设置。',
      'コミットメッセージ生成はステージ済みまたは未ステージの差分を送信する場合があります。使い捨てのリポジトリで架空の差分を使ってください。Chat with AI は Web ビューを開きます。インライン補完には別の設定があります。'),
    link:'https://github.com/ggml-org/llama.vscode/pull/292'
  },
  aiplug: {
    build: 'AIPlug 0.2.5  ·  openai-compatible',
    field: 'baseURL',
    tip: t('The published JavaScript client appends /chat/completions to the baseURL supplied here.',
      '这个版本的 JavaScript 客户端会在所填的 baseURL 后追加 /chat/completions。',
      'このバージョンの JavaScript クライアントは baseURL の末尾に /chat/completions を追加します。'),
    options: [
      [host,host,suffix,t('The request skips /v1. Add the version to baseURL for an endpoint that expects this prefix.',
        '请求路径缺少 /v1。若目标接口需要这个前缀，请在 baseURL 中补上版本号。',
        'パスに /v1 がありません。接続先で必要な場合は baseURL にバージョンを含めてください。')],
      [v1,v1,suffix,t('The version comes from baseURL. AIPlug appends the path for the operation.',
        '版本号来自 baseURL。AIPlug 会追加具体操作的路径。',
        'バージョンは baseURL に含めます。AIPlug が操作に対応するパスを追加します。')]
    ],
    note: t('We checked the streaming call with a placeholder host and an in-memory response. The public 0.2.5 package uses the generic transport here. It does not include the separate Kunavo preset proposed in PR #3.',
      '本地回放使用占位域名和内存响应。此处使用公开版 0.2.5 的通用接口。该包尚未包含 PR #3 提出的 Kunavo 预设。',
      'テスト用のホストとメモリ内の応答でストリーミングを確認しました。公開版 0.2.5 の汎用接続を使用します。PR #3 の Kunavo プリセットはこのバージョンには含まれません。'),
    link:source+'aiplug-stream/'
  }
}
const copy = {
  kicker:t('Request paths','请求路径','リクエストパス'),
  title:t('Who adds /v1?','谁来添加 /v1？','/v1 を追加するのはどちら？'),
  intro:t('The target is /v1/chat/completions. Try two settings per client to compare recorded paths. No keys or API calls.',
    '目标路径是 /v1/chat/completions。每个客户端有两组实测设置，切换后比较最终地址。无需密钥，也不会调用接口。',
    '目的のパスは /v1/chat/completions です。クライアントごとに 2 通りの設定で記録したパスを比較できます。API キーや通信は不要です。'),
  baseKey:t('Configured base','设置的地址','設定した接続先'),
  tailKey:t('Added by client','客户端追加','クライアントが追加'),
  check:t('Before you try it','使用前须知','試す前に'),
  docs:t('Chat API reference ↗','聊天接口文档 ↗','チャット API 仕様 ↗'),
  ids:t('Compare model IDs ↗','对比模型 ID ↗','モデル ID を比較 ↗'),
  credit:t('Written and tested with AI by the Kunavo team.','由 Kunavo 运营方使用 AI 辅助编写和测试。','Kunavo の運営者が AI を使って作成・テストしました。'),
  evidence:t('Test method ↗','验证方法 ↗','検証方法 ↗')
}
for (const [k,v] of Object.entries(copy)) el(k).textContent=v
document.documentElement.lang=lang
document.title=copy.title+' · Kunavo Examples'
const client=Object.hasOwn(cases,query.get('client'))?query.get('client'):'deepchat'
const item=cases[client]
for (const k of ['build','field','tip','note']) el(k).textContent=item[k]
const route=(id,l,mode)=>'?lang='+l+'&client='+id+'&mode='+mode
for(const a of document.querySelectorAll('#choices a')) {
  a.href=route(a.dataset.id,lang,0)
  if(a.dataset.id===client) a.setAttribute('aria-current','page')
}
el('ids').href='../routes/?lang='+lang+(client==='llama'?'':'&client='+client)
el('docs').href='https://kunavo.com'+(lang==='en'?'':'/'+lang)+'/docs/chat?utm_source=github_pages&utm_medium=referral&utm_campaign=client_paths_1217&utm_content='+client
el('trace').href=item.link
el('trace').textContent=client==='llama'?t('Inspect PR #292 ↗','查看 PR #292 ↗','PR #292 を確認 ↗'):t('Run the local example ↗','运行本地示例 ↗','ローカルで試す ↗')
const buttons=[el('opt1'),el('opt2')]
function show(mode){
  const [,base,tail,explanation]=item.options[mode]
  const match=base+tail===v1+suffix
  el('status').textContent=match?t('Matches target','路径相符','目的のパス'):t('Different path','路径不同','別のパス')
  el('receipt').classList.toggle('match',match)
  el('base').textContent=base
  el('tail').textContent=tail
  el('explain').textContent=explanation
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===i)))
  for(const a of document.querySelectorAll('nav a[lang]')){
    a.href=route(client,a.lang,mode)
    if(a.lang===lang)a.setAttribute('aria-current','page')
  }
}
buttons.forEach((b,i)=>{
  b.textContent=item.options[i][0]
  b.addEventListener('click',()=>{
    show(i)
    history.replaceState(null,'',route(client,lang,i))
  })
})
show(query.get('mode')==='1'?1:0)
el('demo').hidden=false
