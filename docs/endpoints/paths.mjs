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
    build: 'llama.vscode  ·  v0.0.83  ·  29c3a0c',
    field: t('Tools model endpoint','工具模型端点','ツールモデルの接続先'),
    tip: t('In the agent chat, open … → Add Model From Provider… → Kunavo... or use Tools models... → Add tools model from OpenAI compatible provider... and keep the API version at v1.',
      '在智能体对话中选择 … → Add Model From Provider… → Kunavo...。也可通过 Tools models... → Add tools model from OpenAI compatible provider... 进入。保留 v1。',
      'エージェントのチャットで … → Add Model From Provider… → Kunavo... を選びます。Tools models... → Add tools model from OpenAI compatible provider... も利用できます。API バージョンは v1 のままにします。'),
    options: [
      [v1,v1,'/v1'+suffix,t('A custom base ending in /v1 repeats the version. Use the preset or the host alone.',
        '手填以 /v1 结尾的地址会重复版本号。请使用预设或仅填写主机地址。',
        '接続先の末尾に /v1 を含めると重複します。プリセットかホストだけを指定してください。')],
      [host,host,'/v1'+suffix,t('The preset uses the host alone. With no Chat model or Chat endpoint set, Generate Commit Message used the Tools model in our local test.',
        '预设只带主机地址。未选择 Chat 模型且 Chat 端点为空时，生成提交信息在本地测试中使用了工具模型。',
        'プリセットはホストのみです。Chat モデルも接続先も未設定の場合、ローカルテストでコミットメッセージ生成は Tools モデルを使いました。')]
    ],
    note: t('The Tools picker lists chat-capable entries from /v1/models. The Kunavo preset is absent from Chat, Embeddings and Completion. Commit generation can share staged or unstaged edits with the provider. Test with a synthetic diff.',
      '工具模型菜单从 /v1/models 中筛选聊天模型。Chat、Embeddings 和 Completion 菜单中没有 Kunavo 预设。生成提交信息可能把已暂存或未暂存的改动发给服务商，建议用虚构改动测试。',
      'Tools の一覧には /v1/models のチャット用モデルが表示されます。Chat、Embeddings、Completion に Kunavo はありません。コミット生成でステージ済みまたは未ステージの差分が送信されるため、架空の差分で試してください。'),
    link:'https://github.com/ggml-org/llama.vscode/releases/tag/v0.0.83'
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
if(client==='deepchat'){
 el('newPreset').hidden=false
 el('presetLabel').textContent=t('Using DeepChat 1.2.1?', '使用的是 DeepChat 1.2.1？', 'DeepChat 1.2.1 をお使いですか？')
 el('presetTip').textContent=t('Keep the built-in Kunavo preset for direct access. For a separate GoModel gateway, use a custom OpenAI Completions entry. A preset may hide entries without the original model metadata.', '直连时使用内置 Kunavo 预设。经 GoModel 网关时另建 OpenAI Completions 连接。网关缺少原始型号标记时，预设可能会隐藏这些型号。', '直接接続では Kunavo のプリセットを使います。GoModel 経由では OpenAI Completions を別に追加します。モデルの属性がない場合、プリセットの一覧が空になることがあります。')
 el('directPreset').textContent=t('Check direct setup and costs →','核对直连与费用 →','直接接続と費用 →')
 el('directPreset').href='../first-chat/?app=deepchat&lang='+lang
 el('viaGateway').textContent=t('GoModel setup (EN) →','GoModel 网关配置（英文）→','GoModel 設定（英語）→')
}
const item=cases[client]
for (const k of ['build','field','tip','note']) el(k).textContent=item[k]
const route=(id,l,mode)=>'?lang='+l+'&client='+id+'&mode='+mode
for(const a of document.querySelectorAll('#choices a')) {
  a.href=route(a.dataset.id,lang,0)
  if(a.dataset.id===client) a.setAttribute('aria-current','page')
}
el('ids').href='../routes/?lang='+lang+(client==='llama'?'':'&client='+client)
el('docs').href='https://kunavo.com'+(lang==='en'?'':'/'+lang)+'/docs/chat?utm_source=github_pages&utm_medium=referral&utm_campaign='+(client==='llama'?'llama_tools_2044':'client_paths_1217')+'&utm_content='+client
el('trace').href=item.link
el('trace').textContent=client==='llama'?t('View v0.0.83 ↗','查看 v0.0.83 ↗','v0.0.83 を確認 ↗'):t('Run the local example ↗','运行本地示例 ↗','ローカルで試す ↗')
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
