// Three fixed examples from the public Kunavo price feed on 2026-12-15.
// There are no network calls and no credentials are read.
const $ = id => document.getElementById(id)
const choice = new URLSearchParams(location.search).get('lang')
const language = ['zh', 'ja'].includes(choice) ? choice : 'en'
const t = (en, zh, ja) => ({ en, zh, ja })[language]
const clients = ['mpt', 'mem', 'oc']
const base = 'https://api.kunavo.com/v1'
const model = 'claude-haiku-4-5'
const repo = 'https://github.com/cooldk/kunavo-examples/tree/main/'
const setup = {
  mpt: {
    scope: t('Release · v1.3.12', '正式版 · v1.3.12', 'リリース版 · v1.3.12'),
    version: t('Use the OpenAI settings', '使用 OpenAI 设置', 'OpenAI の設定を使う'),
    context: t(
      'Create a new private MPT_HOME. In LLM Settings, choose OpenAI. Enter the base URL and model first. Add a separate Kunavo key only after checking both fields.',
      '新建一个私有的 MPT_HOME 目录。在大模型设置中选择 OpenAI。先填地址和模型，核对后再填专用 Kunavo 密钥。',
      '専用の MPT_HOME を作成し、LLM Settings で OpenAI を選択します。接続先とモデルを入力し、両方を確認してから専用の Kunavo キーを設定します。'
    ),
    pairs: [['openai_base_url', base], ['openai_model_name', model]],
    warning: t(
      'A blank URL falls back to OpenAI. The app saves keys in plain text in config.toml. Connection tests, scripts and search terms may incur charges. This example covers text only.',
      '地址留空会回退到 OpenAI。应用将密钥明文写入 config.toml。测试连接、生成文案和搜索词都可能计费。本例只涉及文本。',
      'URL が空欄だと OpenAI に接続します。キーは config.toml に平文で保存されます。接続テスト、台本、検索語の生成に料金がかかることがあります。対象はテキストのみです。'
    ),
    label: t('Open the offline test', '查看离线测试', 'オフライン検証を開く'),
    href: repo + 'moneyprinterturbo/',
    retry: t('Check both the model and the saved URL before running another connection test.', '再次测试连接前，核对保存的模型和地址。', '再テストの前に保存済みのモデルと URL を確認します。')
  },
  mem: {
    scope: '17.4.1 · 17.6.0 · 17.7.0',
    version: t('Select the custom preset', '选择 custom 预设', 'custom プリセットを選ぶ'),
    context: t(
      'Stop the local worker. Use a fresh test account and keep observation off. Choose openai-compatible and custom. The two fields below are only part of the staged settings.',
      '停止本地 worker。使用独立的测试账号，保持观察关闭。选择 openai-compatible 和 custom。下面仅列出准备阶段配置中的两个字段。',
      'ローカルの worker を停止し、専用アカウントで記録をオフにします。openai-compatible と custom を選びます。以下は初期設定の一部です。'
    ),
    pairs: [['CLAUDE_MEM_OPENAI_COMPAT_BASE_URL', base], ['CLAUDE_MEM_OPENAI_COMPAT_MODEL', model]],
    warning: t(
      'Observation can send code and session history repeatedly. Kunavo may retain prompts and outputs for up to 180 days. The full sample also switches off transcript segments and extra analysis in 17.6.0 and 17.7.0.',
      '观察功能可能反复发送代码和会话历史。Kunavo 可能保留提示与输出最长 180 天。完整示例还会关闭 17.6.0 和 17.7.0 的原文片段保存和额外分析。',
      '観察を有効にするとコードや会話履歴が繰り返し送られます。Kunavo は入出力を最大 180 日間保管する場合があります。設定例では 17.6.0 と 17.7.0 の発言保存と追加分析もオフにしています。'
    ),
    label: t('Review all settings', '核对完整配置', '設定例を確認する'),
    href: repo + 'claude-mem-custom/' + (language === 'zh' ? 'README.zh.md' : ''),
    retry: t('Stop capture, fix the ID and restart the worker. Some model refusals persist for the life of the process.', '先停用观察，修正 ID，再重启 worker。进程可能记住部分模型错误。', '記録を止めて ID を修正し、worker を再起動します。モデルのエラーをプロセス内で覚えていることがあります。')
  },
  oc: {
    scope: t('Proposed code · PR #1113', '提议中的代码 · PR #1113', '提案中のコード · PR #1113'),
    version: t('Inspect the proposed actions', '核对拟新增的操作', '提案された操作を確認'),
    context: t(
      'This example describes commit 4d2ef0b. Check the PR and your installed version for availability. The connector would read GET /v1/balance to verify the key, then list chat model IDs.',
      '这里对应提交 4d2ef0b。请核对 PR 和已安装版本是否支持。该实现通过 GET /v1/balance 验证密钥，再用独立操作列出聊天模型。',
      '対象はコミット 4d2ef0b です。利用可否は PR と導入済みのバージョンで確認してください。この実装は GET /v1/balance でキーを検証し、別の操作でチャット用 ID を取得します。'
    ),
    pairs: [['GET /v1/models', 'kunavo.list_chat_models'], ['POST /v1/chat/completions', 'kunavo.create_chat_completion']],
    warning: t(
      'The balance check does not run a model. A non-streaming chat call is billable. If it times out, check usage before repeating it.',
      '余额校验不调用模型。非流式聊天请求会计费。若请求超时，先核对用量再决定是否重发。',
      '残高確認では推論しません。非ストリーミングのチャットは有料です。タイムアウトしたら再送前に利用状況を確認してください。'
    ),
    label: t('Inspect PR #1113', '查看 PR #1113', 'PR #1113 を確認'),
    href: 'https://github.com/oomol-lab/open-connector/pull/1113',
    retry: t('Run list_chat_models and choose an ID from the result. The connector does not change models automatically.', '执行 list_chat_models，使用结果中的 ID。连接器不会自动换模型。', 'list_chat_models の結果から ID を選びます。モデルの自動切り替えは行いません。')
  }
}
const labels = {
  kicker: t('Compatibility guide', '客户端接入指南', 'クライアント設定ガイド'),
  headline: t('Check your chat setup', '检查聊天模型配置', 'チャットの設定を確認'),
  intro: t('Choose a client, then try three model IDs before sending a paid request. These examples run locally without a key.', '选择客户端，再试试三个模型 ID。示例只在本地运行，无需密钥，不会产生推理费用。','クライアントを選んで 3 種類のモデル ID を試せます。ブラウザ内で動くサンプルなので、キーも推論料金も不要です。'),
  before: t('Before you connect', '连接前须知', '接続前の注意'),
  local: t('Local example', '本地示例', 'ローカル検証'),
  titleLab: t('Will this ID work for chat?', '这个 ID 能用于聊天吗？', 'チャットに使える ID は？'),
  label: t('Model ID', '模型 ID', 'モデル ID'),
  modelList: t('Check the current model catalog ↗', '核对当前模型目录 ↗', '最新のモデル一覧を確認 ↗'),
  caveat: t('Examples use the 15 Dec 2026 price list. A matching ID cannot confirm availability, access or account credit.', '示例取自 2026 年 12 月 15 日价目表。ID 匹配不代表当前可用、有访问权限或余额充足。','2026 年 12 月 15 日の料金表を参照しています。ID が一致しても、提供状況、アクセス権、残高までは確認できません。'),
  note: t('The model selector changes only the example. It leaves your client settings untouched.', '切换模型只影响示例，不会更改客户端设置。','モデルを切り替えてもサンプルだけが変わります。クライアントの設定は変更されません。'),
  credit: t('We operate Kunavo and used AI to build and test this guide.', '本指南由 Kunavo 运营团队借助 AI 制作和验证。','Kunavo の運営チームが AI を使って作成・検証しました。')
}
for (const [id, text] of Object.entries(labels)) $(id).textContent = text
document.documentElement.lang = language
document.title = labels.headline + ' · MoneyPrinterTurbo, Claude-Mem & OpenConnector'
function render() {
  const hash = location.hash.slice(1)
  const current = clients.includes(hash) ? hash : 'mpt'
  const data = setup[current]
  for (const a of document.querySelectorAll('header nav a')) {
    const url = new URL(a.href)
    url.hash = current
    a.href = url.href
    if (a.lang === language) a.setAttribute('aria-current', 'page')
  }
  for (const a of document.querySelectorAll('[data-client]')) {
    if (a.dataset.client === current) a.setAttribute('aria-current', 'true')
    else a.removeAttribute('aria-current')
  }
  for (const id of ['scope','version','context','warning']) $(id).textContent = data[id]
  $('guide').textContent = data.label + ' ↗'
  $('guide').href = data.href
  $('settings').replaceChildren(...data.pairs.map(([key, value]) => {
    const div = document.createElement('div')
    const name = document.createElement('dt')
    const field = document.createElement('dd')
    name.textContent = key
    field.textContent = value
    div.append(name,field)
    return div
  }))
  const prefix = language === 'en' ? '' : language + '/'
  $('modelList').href = 'https://kunavo.com/' + prefix + 'models?utm_source=github_pages&utm_medium=referral&utm_campaign=connect_1215&utm_content=' + current
  const selected = $('model').value
  const ok = selected === model
  const media = selected === 'veo-3'
  $('selection').textContent = selected
  $('endpoint').textContent = ok ? 'kunavo.endpoint = chat' : media ? 'kunavo.endpoint = video' : t('No exact ID', '未找到完整 ID', '一致する ID なし')
  $('state').textContent = ok ? 'POST /v1/chat/completions' : media ? t('Video only', '仅用于视频', '動画用') : t('Possible 404', '可能返回 404', '404 の可能性')
  $('result').textContent = ok ? t('The ID matches the chat endpoint', 'ID 与聊天接口匹配', 'チャット用の ID です') : media ? t('Choose a chat model', '请选择聊天模型', 'チャットモデルを選択') : t('Replace the shorthand', '请替换模型简称', '略称を置き換える')
  $('explain').textContent = ok ? t('The sample uses this exact spelling. Check access and pricing before making a request.', '请保留完整拼写。实际请求前先检查访问权限和价格。','この表記をそのまま使います。リクエスト前に権限と料金を確認してください。') : media ? t('A video ID can appear in the same catalog as chat IDs. Filter on the endpoint before copying a model name.', '视频模型也会出现在同一份目录中。请先按接口类型筛选，再复制模型名。','同じ一覧に動画用の ID も含まれます。エンドポイントの種類を確認してからモデル名をコピーします。') : data.retry
  $('app').dataset.ready = ok ? 'yes' : 'no'
  $('app').hidden = false
}
window.addEventListener('hashchange',render)
$('model').addEventListener('change',render)
render()
