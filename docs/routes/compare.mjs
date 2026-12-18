// Fixed examples from local SDK and CLI tests. No user-supplied key or endpoint.
const $ = id => document.getElementById(id)
const query = new URLSearchParams(location.search)
const lang = ['zh','ja'].includes(query.get('lang')) ? query.get('lang') : 'en'
const t = (en, zh, ja) => ({en, zh, ja})[lang]
const repo = 'https://github.com/cooldk/kunavo-examples/tree/main/'
const routes = {
  rust: {
    field: 'exec_chat', prefix: 'genai_1::', example: repo+'rust-genai-routing/',
    how: t('Custom(1) selects the first custom endpoint. Passing the bare Claude ID to this resolver selects Anthropic.',
      'Custom(1) 使用第一个自定义地址。在这个版本里，只传 Claude 模型 ID 会选中 Anthropic。',
      'Custom(1) は最初のカスタム接続先を選びます。Claude の ID だけを渡すと Anthropic が選ばれます。'),
    scope: t('For genai 0.7.7 set GENAI_1_ENDPOINT to https://api.kunavo.com/v1/ with the trailing slash. Use GENAI_1_API_KEY. Check the catalog for chat support before selecting a model.',
      '在 genai 0.7.7 中把 GENAI_1_ENDPOINT 设为 https://api.kunavo.com/v1/，保留末尾斜杠。使用 GENAI_1_API_KEY。选模型前先确认目录中该条目支持聊天。',
      'genai 0.7.7 では GENAI_1_ENDPOINT を https://api.kunavo.com/v1/ に設定します。末尾のスラッシュが必要です。GENAI_1_API_KEY を使い、一覧でチャット対応を確認します。')
  },
  native: {
    field: 'exec_chat', prefix: 'kunavo::', example: repo+'rust-genai-routing/',
    how: t('Keep the adapter name alongside the ID returned by all_model_names. Add the namespace when selecting the model.',
      '把适配器名称和 all_model_names 返回的 ID 一起保留，选中模型时再加上前缀。',
      'all_model_names の戻り値とアダプター名を一緒に保存し、選択時に接頭辞を付けます。'),
    scope: t('This example pins the merged adapter at commit 5e50070. It uses KUNAVO_API_KEY. The genai 0.7.7 package requires the custom adapter above.',
      '示例固定在已合入的 5e50070，使用 KUNAVO_API_KEY。安装 genai 0.7.7 时请选择上面的 Custom(1)。',
      'マージ済みの 5e50070 で確認し、KUNAVO_API_KEY を使います。genai 0.7.7 では上の Custom(1) を選んでください。')
  },
  aiplug: {
    field: 'AIPlug.fromModel', prefix: 'kunavo/', example:'https://github.com/mgks/aiplug/pull/3',
    how: t('The slash separates the transport from the model. Use the bare ID in the chat request itself.',
      '斜杠分开服务商和模型。调用 chat 时，传入不带前缀的模型 ID。',
      'スラッシュで接続先とモデルを区切ります。chat にはモデル ID だけを渡します。'),
    scope: t('Tested with the proposed transport at d636632 in PR #3. The published aiplug 0.2.5 package lacks this preset. Inspect your installed version first.',
      '验证版本是 PR #3 的 d636632。已发布的 aiplug 0.2.5 没有这个预设，使用前请检查安装版本。',
      'PR #3 の d636632 で確認しました。公開版 aiplug 0.2.5 にこの設定はありません。利用前にバージョンを確認してください。')
  },
  gortex: {
    field: 'GORTEX_LLM_MODEL', prefix: '', example:repo+'code-search/gortex-tls/',
    how: t('Select kunavo with GORTEX_LLM_PROVIDER. The model has its own field, so it takes the bare ID.',
      '用 GORTEX_LLM_PROVIDER 选择 kunavo。模型字段只填原始 ID。',
      'GORTEX_LLM_PROVIDER に kunavo を指定し、モデル欄に ID だけを入力します。'),
    scope: t('The v0.64.14 release and main commit 47c1ced can report the same version. Run gortex provider show kunavo locally. Confirm the source is gateway preset before adding a key.',
      'v0.64.14 发行包和主干 47c1ced 可能报告相同版本号。在本机运行 gortex provider show kunavo，确认来源是 gateway preset 再设置密钥。',
      'v0.64.14 と main の 47c1ced は同じバージョンを表示する場合があります。手元で gortex provider show kunavo を実行し、gateway preset と表示されてからキーを設定します。')
  },
  chunkhound: {
    field: 'CHUNKHOUND_LLM_MODEL', prefix: '', example:repo+'code-search/#chunkhound',
    how: t('Set CHUNKHOUND_LLM_PROVIDER to kunavo on a build that includes the preset. Check for model overrides on both LLM roles.',
      '含预设的版本可设置 CHUNKHOUND_LLM_PROVIDER 为 kunavo。请检查两个角色是否各自指定了模型。',
      '対応版では CHUNKHOUND_LLM_PROVIDER に kunavo を指定します。両方の役割でモデルの上書きを確認します。'),
    scope: t('Tested on 6.3.0a42 with Python 3.14 and matching chunkhound-native. Versions 6.2.0 and 6.3.0a37 lack this preset. Set CHUNKHOUND_LLM_API_KEY. Research also needs embeddings and reranking.',
      '已用 Python 3.14 和配套的 chunkhound-native 验证 6.3.0a42。6.2.0 和 6.3.0a37 没有此预设。使用 CHUNKHOUND_LLM_API_KEY。Research 还需要嵌入模型与重排序。',
      '6.3.0a42 で同じ版の chunkhound-native と Python 3.14 を使って確認しました。6.2.0 と 6.3.0a37 には未搭載です。CHUNKHOUND_LLM_API_KEY を使います。Research には埋め込みと再ランキングも必要です。')
  },
  harness9: {
    field: 'NewProviderFromEnv', prefix: '', example:repo+'harness9-model/',
    how: t('Set LLM_PROVIDER=kunavo and pass this model ID as a string to the Go constructor. The request carries the same ID.',
      '设置 LLM_PROVIDER=kunavo，把模型 ID 作为字符串传给 Go 构造函数。请求体会保留这个 ID。',
      'LLM_PROVIDER=kunavo を設定し、モデル ID を文字列として Go のコンストラクターに渡します。リクエストでも同じ ID が使われます。'),
    scope: t('Harness9 v2.1.1 defaults to Haiku when the argument is empty, even with LLM_MODEL set. To use the environment value in the SDK, pass os.Getenv("LLM_MODEL") explicitly.',
      '在 Harness9 v2.1.1 中，即使设置了 LLM_MODEL，传入空字符串也会使用默认的 Haiku。要在 SDK 中采用环境变量值，请显式传入 os.Getenv("LLM_MODEL")。',
      'Harness9 v2.1.1 では LLM_MODEL を設定していても空文字列を渡すと Haiku が選ばれます。SDK で環境変数を使うには os.Getenv("LLM_MODEL") を明示的に渡します。')
  },
  gisto: {
    field: 'AI Assistant → Model', prefix: '', example:repo+'gisto/',
    how: t('Select Kunavo under Settings → AI Assistant, then select Claude Haiku 4.5. Gisto sends the model ID without a provider prefix.',
      '在设置的 AI Assistant 中先选 Kunavo，再选 Claude Haiku 4.5。Gisto 发送的模型 ID 不带服务商前缀。',
      '設定の AI Assistant で Kunavo を選び、次に Claude Haiku 4.5 を選びます。Gisto は接頭辞なしでモデル ID を送ります。'),
    scope: t('Verified on Gisto v2.20.8. Switching providers clears the selected model. The live model list needs a Kunavo key. A snippet sent to the assistant can leave your device even in Local mode.',
      '已在 Gisto v2.20.8 验证。切换服务商会清空模型选择。加载实时列表需要 Kunavo 密钥。在 Local 模式下，交给助手的代码片段也可能发到设备之外。',
      'Gisto v2.20.8 で確認しました。接続先を変更するとモデルの選択が解除されます。一覧の更新には Kunavo のキーが必要です。Local モードでも、アシスタントに渡したコードは端末外に送られることがあります。')
  },
  deepchat: {
    field: 'Model ID', prefix: '', example:repo+'deepchat-routing/',
    how: t('In Add Custom Provider, choose OpenAI Completions and use https://api.kunavo.com/v1. Load models and select the chat model by its ID.',
      '在添加自定义服务商时选择 OpenAI Completions，填入 https://api.kunavo.com/v1。加载模型，然后按 ID 选择聊天模型。',
      'カスタムプロバイダーの追加で OpenAI Completions を選び、https://api.kunavo.com/v1 を入力します。一覧を読み込み、ID でチャットモデルを選びます。'),
    scope: t('DeepChat v1.2.0 has no Kunavo preset. We checked the custom route with a local server. Both API types load /models. OpenAI sends chats to /responses and OpenAI Completions sends them to /chat/completions.',
      'DeepChat v1.2.0 未内置 Kunavo。已用本地服务验证自定义配置。两种类型都能读取 /models。OpenAI 把聊天请求发往 /responses，OpenAI Completions 发往 /chat/completions。',
      'DeepChat v1.2.0 に Kunavo のプリセットはありません。手動設定をローカルで検証しました。どちらも /models を読み込みます。チャットの送信先は OpenAI が /responses、OpenAI Completions が /chat/completions です。')
  }
}
const copy = {
  tag:t('Local example','本地示例','ローカルの例'),
  hero:t('Where does the prefix go?', '模型前缀应该写在哪里？','モデルの接頭辞はどこに付ける？'),
  intro:t('Switch clients to compare the same Claude model ID. The examples use local test results. No credentials or live requests are needed.',
    '切换客户端，查看同一个 Claude 模型从配置到请求的写法。示例来自本地测试，切换时无需密钥，也不会发请求。',
    '同じ Claude モデルの指定方法をクライアントごとに比較できます。ローカルテストの結果を使うため、キーも API 呼び出しも不要です。'),
  label:t('Client and build','客户端和版本','クライアントとバージョン'),
  first:t('Client input','客户端配置','クライアント側の指定'),
  second:t('Request body','请求体字段','リクエストの内容'),
  why:t('Only the model ID goes in this field. Sending a client prefix here can lead to a model lookup error.',
    '这里仅填模型 ID。把客户端的前缀一起发给网关，可能导致找不到模型。',
    'この欄に入るのはモデル ID だけです。接頭辞を一緒に送るとモデルが見つからないことがあります。'),
  check:t('Check your build first','先检查安装版本','最初にバージョンを確認'),
  read:t('Chat API guide ↗','聊天接口文档 ↗','チャット API ガイド ↗'),
  more:t('Client setup ↗','客户端配置 ↗','接続設定 ↗'),
  credit:t('We operate Kunavo and used AI to write and test these examples.','由 Kunavo 运营方编写，使用 AI 辅助开发和测试。','Kunavo の運営者が AI を使って作成・テストしました。')
}
for (const [id,value] of Object.entries(copy)) $(id).textContent=value
document.documentElement.lang=lang
document.title=copy.hero+' · Kunavo'
$('more').href='../connect/?lang='+lang
const picker=$('client')
picker.value=Object.hasOwn(routes,query.get('client'))?query.get('client'):'rust'
function render(){
  const k=picker.value
  const info=routes[k]
  for (const id of ['field','prefix','how','scope']) $(id).textContent=info[id]
  $('read').href='https://kunavo.com'+(lang==='en'?'':'/'+lang)+'/docs/chat?utm_source=github_pages&utm_medium=referral&utm_campaign=model_routes_1216&utm_content='+k
  $('replay').textContent=k==='aiplug'?t('Inspect the PR ↗','查看接入 PR ↗','PR を確認 ↗'):t('Run the local test ↗','运行本地测试 ↗','ローカルで検証 ↗')
  $('replay').href=info.example
  for(const a of document.querySelectorAll('nav a[lang]')){
    a.href='./?lang='+a.lang+'&client='+k
    if (a.lang===lang) a.setAttribute('aria-current','page')
  }
  $('interactive').hidden=false
}
picker.addEventListener('change',()=>{render(); history.replaceState(null,'','?lang='+lang+'&client='+picker.value)})
render()
