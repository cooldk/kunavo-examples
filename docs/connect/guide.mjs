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
const native = {
  scope: t('Source build · 7d1759d', '源码构建 · 7d1759d', 'ソース版 · 7d1759d'),
  version: t('Keep the two keys separate', '分别保存两套密钥', 'キーを使い分ける'),
  context: t(
    'In LLM Settings choose Kunavo. These defaults apply when its URL and model are blank. Add a dedicated key and click “Use this provider”. Check that llm_provider is kunavo before generating text.',
    '在大模型设置中选择 Kunavo。地址和模型留空时使用下列默认值。填入专用密钥，点击“设为当前服务商”，生成前确认 llm_provider 为 kunavo。',
    'LLM Settings で Kunavo を選びます。URL とモデルが空欄の場合は以下の値が使われます。専用キーを入力し、「Use this provider」を押して、llm_provider が kunavo になったことを確認します。'
  ),
  pairs: [['kunavo_base_url', base], ['kunavo_model_name', model]],
  warning: t(
    'The test button can send a billable request even before activation. It leaves your active provider unchanged. Both keys are stored in plain text in config.toml. This preset covers text only.',
    '启用之前测试也可能计费。测试不会切换当前服务商。两套密钥均明文保存在 config.toml 中。此预设仅处理文本。',
    '有効化前のテストも課金対象になり得ます。テストだけでは利用先は切り替わりません。両方のキーが config.toml に平文で保存されます。対象はテキストのみです。'
  ),
  label: t('Test switching back offline', '离线验证切回原配置', '元の設定に戻すテストを見る'),
  href: repo + 'moneyprinterturbo/#native',
  retry: t('Check the saved Kunavo model override. A value here takes priority over the default.', '检查已保存的 Kunavo 模型名。手动填写的值优先于默认值。', 'Kunavo のモデル欄を確認します。入力した値が既定値より優先されます。')
}
const setup = {
  mpt: {
    scope: t('Release · v1.3.13', '正式版 · v1.3.13', 'リリース版 · v1.3.13'),
    version: t('Use the OpenAI settings', '使用 OpenAI 设置', 'OpenAI の設定を使う'),
    context: t(
      'Create a new private MPT_HOME. In LLM Settings, open OpenAI API. Check the URL and model before adding a separate Kunavo key. Click “Use this provider” if shown. A successful connection test alone leaves your previous provider active.',
      '新建一个私有的 MPT_HOME 目录。在大模型设置中打开 OpenAI API，核对地址和模型后再填专用 Kunavo 密钥。如显示“设为当前服务商”，请点击。仅测试连接成功不会切换服务商。',
      '専用の MPT_HOME を作成し、LLM Settings で OpenAI API を開きます。接続先とモデルを確認してから専用の Kunavo キーを入力し、「Use this provider」が表示されたら押します。接続テストだけでは利用先は切り替わりません。'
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
    scope: '17.4.1 · 17.6.0 · 17.7.0 · 17.8.0 · 17.9.0',
    version: t('Select the custom preset', '选择 custom 预设', 'custom プリセットを選ぶ'),
    context: t(
      'Stop the local worker. Use a fresh test account and keep observation off. Choose openai-compatible and custom. The two fields below are only part of the staged settings.',
      '停止本地 worker。使用独立的测试账号，保持观察关闭。选择 openai-compatible 和 custom。下面仅列出准备阶段配置中的两个字段。',
      'ローカルの worker を停止し、専用アカウントで記録をオフにします。openai-compatible と custom を選びます。以下は初期設定の一部です。'
    ),
    pairs: [['CLAUDE_MEM_OPENAI_COMPAT_BASE_URL', base], ['CLAUDE_MEM_OPENAI_COMPAT_MODEL', model]],
    warning: t(
      'Observation can send code and session history repeatedly. Kunavo may retain prompts and outputs for up to 180 days. The full sample also switches off transcript segments and extra analysis in the four tested releases from 17.6.0 through 17.9.0.',
      '观察功能可能反复发送代码和会话历史。Kunavo 对输入和输出的保留期最长为 180 天。在已验证的 17.6.0 至 17.9.0 四个版本中，完整示例还会关闭对话原文片段保存和额外分析。',
      '観察を有効にするとコードや会話履歴が繰り返し送られます。Kunavo は入出力を最大 180 日間保管する場合があります。検証した 17.6.0 から 17.9.0 までの 4 バージョンでは、設定例に従うと発言の保存と追加分析もオフになります。'
    ),
    label: t('Review all settings', '核对完整配置', '設定例を確認する'),
    href: repo + 'claude-mem-custom/' + (language === 'zh' ? 'README.zh.md' : ''),
    retry: t('Stop capture, fix the ID and restart the worker. Some model refusals persist for the life of the process.', '先停用观察，修正 ID，再重启 worker。进程可能记住部分模型错误。', '記録を止めて ID を修正し、worker を再起動します。モデルのエラーをプロセス内で覚えていることがあります。')
  },
  oc: {
    scope: t('Built-in provider · v1.12.0', '内置连接器 · v1.12.0', '内蔵プロバイダー · v1.12.0'),
    version: t('Connect Kunavo', '连接 Kunavo', 'Kunavo に接続する'),
    context: t(
      'In the self-hosted console, connect Kunavo with a dedicated key. Grant only kunavo.list_chat_models to start. The older kunavo_local extension uses different actions.',
      '在自托管控制台用专用密钥连接 Kunavo。先只授权 kunavo.list_chat_models。旧版 kunavo_local 扩展使用另一组操作名。',
      'セルフホスト版の管理画面で専用キーを使って Kunavo に接続し、まず kunavo.list_chat_models だけを許可します。従来の kunavo_local 拡張とは操作名が異なります。'
    ),
    pairs: [['GET /v1/models', 'kunavo.list_chat_models'], ['POST /v1/chat/completions', 'kunavo.create_chat_completion']],
    warning: t(
      'Both actions are marked read. Chat is billable and supports non-streaming requests only. Short prompts and replies can appear in local run history.',
      '两个操作都标记为 read。聊天会计费，仅支持非流式请求。本地运行历史可能保留短消息和回复。',
      'どちらも read に分類されます。チャットは有料で、非ストリーミングのみ対応します。短い入力や応答がローカルの実行履歴に残ることがあります。'
    ),
    label: t('Run the offline test', '运行离线测试', 'オフラインで試す'),
    href: repo + 'open-connector/' + (language === 'en' ? '' : 'README.' + language + '.md'),
    retry: t('Select an exact ID from list_chat_models. Check usage before retrying chat.', '从 list_chat_models 选择完整 ID。重发聊天请求前先核对用量。', 'list_chat_models の一覧から正確な ID を選び、再送前に利用量を確認してください。')
  }
}
const labels = {
  modeLabel: t('Does your LLM provider list include Kunavo?', '大模型提供商列表里有 Kunavo 吗？', 'LLM の一覧に Kunavo がありますか？'),
  legacy: t('No · OpenAI API', '没有 · 使用 OpenAI API', 'なし · OpenAI API'),
  native: t('Yes · Kunavo', '有 · 直接选择 Kunavo', 'あり · Kunavo'),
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
  $('mode').hidden = current !== 'mpt'
  const builtIn = current === 'mpt' && $('preset').value === 'native'
  const data = builtIn ? native : setup[current]
  for (const a of document.querySelectorAll('header nav a')) {
    const url = new URL(a.href)
    url.hash = current
    if (builtIn) url.searchParams.set('preset', 'native')
    else url.searchParams.delete('preset')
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
  $('modelList').href = 'https://kunavo.com/' + prefix + 'models?utm_source=github_pages&utm_medium=referral&utm_campaign=connect_1215&utm_content=' + (builtIn ? 'mpt_native' : current)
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
$('preset').value = new URLSearchParams(location.search).get('preset') === 'native' ? 'native' : 'legacy'
$('preset').addEventListener('change', render)
$('model').addEventListener('change',render)
render()
