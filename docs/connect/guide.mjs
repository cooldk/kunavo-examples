// Three fixed examples from the public Kunavo price feed on 2026-12-15.
// There are no network calls and no credentials are read.
const $ = id => document.getElementById(id)
const choice = new URLSearchParams(location.search).get('lang')
const language = ['zh', 'ja'].includes(choice) ? choice : 'en'
const t = (en, zh, ja) => ({ en, zh, ja })[language]
const clients = ['mpt', 'mem', 'oc', 'chunkhound', 'gortex']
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
// Distinguish an installed preset from an ID that would work on a different build.
const searchGuide = repo + 'code-search/'
const keyWarning = t(
  'Live calls may send source excerpts to a paid service. Use a permitted repository and a dedicated key. Never paste local provider output into a ticket.',
  '真实请求可能把源码片段发往收费服务。仅使用获准外发的仓库和专用密钥。不要把本机的提供商配置贴到工单里。',
  '実行時にソースの一部が有料サービスに送信される場合があります。送信が許可されたリポジトリと専用キーを使い、設定の出力は共有しないでください。'
)
const missing = t('Check the installed build first', '先检查安装版本', 'インストール済みの版を確認')
const checkLabel = t('Run the offline check', '运行离线检查', 'オフラインで確認する')
const checkNotes = t('A model ID cannot add a missing preset. Check your installation before changing keys.', '更换模型 ID 无法添加缺失的预设。请先检查安装版本，暂时无需更换密钥。', 'モデル ID を変えてもプリセットは追加されません。キーの変更前にインストール内容を確認してください。')
const absent = { version: missing, warning: checkNotes, blocked: true, retry: checkNotes, label: checkLabel }
const search = {
  chunkhound: {
    package: {
      ...absent,
      scope: 'ChunkHound · 6.2.0 / 6.3.0a37',
      context: t(
        'The tested builds lack the preset. Version 6.2.0 supports Python 3.10–3.14. The 6.3.0a37 package requires Python 3.14. Run this from the code-search folder using the same Python environment as ChunkHound. An unknown result can also mean you used a different interpreter.',
        '这两个版本都没有预设。6.2.0 支持 Python 3.10 至 3.14，6.3.0a37 要求 Python 3.14。在 code-search 目录用安装 ChunkHound 的 Python 环境运行下方命令。若返回 unknown，先检查解释器是否正确。',
        '両方ともプリセットは未搭載です。6.2.0 は Python 3.10〜3.14 に対応し、6.3.0a37 には Python 3.14 が必要です。code-search 内で ChunkHound と同じ Python 環境を使ってください。unknown の場合はインタープリターを確認します。'
      ),
      pairs: [['code-search/', 'python3 -I check.py chunkhound']],
      href: searchGuide + '#chunkhound'
    },
    builtin: {
      scope: 'ChunkHound · 6.3.0a38–a42',
      version: t('Select the LLM and model', '选择语言模型提供商和模型', 'LLM とモデルを選ぶ'),
      context: t(
        'Use Python 3.14. Match chunkhound-native to your pre-release. We tested 6.3.0a42 with its own scanner. The older a37 scanner can fail on max_depth. Set CHUNKHOUND_LLM_API_KEY and a model. Check role and URL overrides. Research needs embeddings and reranking.',
        '使用 Python 3.14，确保预览版与 chunkhound-native 版本一致。6.3.0a42 配套安装已通过测试，混用 a37 扩展会报 max_depth 错误。设置 CHUNKHOUND_LLM_API_KEY 和模型，核对角色及接口地址的覆盖配置。Research 还需要嵌入模型与重排序。',
        'Python 3.14 でプレリリース版と同じ版の chunkhound-native を使います。6.3.0a42 同士で動作を確認しました。a37 の拡張では max_depth エラーが出ます。CHUNKHOUND_LLM_API_KEY とモデルを設定し、役割別の指定と接続先を確認します。Research には埋め込みと再ランキングも必要です。'
      ),
      pairs: [['CHUNKHOUND_LLM_PROVIDER', 'kunavo'], ['CHUNKHOUND_LLM_MODEL', model]],
      warning: keyWarning, label: checkLabel, href: searchGuide + '#chunkhound',
      retry: t('Check model overrides for each role.', '核对各角色单独指定的模型。', '用途ごとのモデル指定を確認してください。')
    }
  },
  gortex: {
    package: {
      ...absent,
      scope: 'Gortex · v0.64.14',
      context: t(
        'The v0.64.14 release lacks the preset. Main commit 47c1ced includes it. Check the installed binary even when the version strings match. Run the command locally and read the source field. A custom provider named kunavo may exist even on this release.',
        'v0.64.14 发行包没有内置预设，主干 47c1ced 已包含。即使版本号相同，也要检查实际安装的程序。请在本机执行命令并查看 source 字段。即使是这个版本，也可能存在名为 kunavo 的自定义配置。',
        'v0.64.14 の配布版にはプリセットがなく、main の 47c1ced にはあります。バージョン番号が同じでも実際の動作を確認してください。手元で実行し、source 欄を確認します。この版にも同名のカスタム設定がある場合があります。'
      ),
      pairs: [['Gortex CLI', 'gortex provider show kunavo']],
      warning: t('Keep the output local. Custom headers may contain private values.', '输出仅在本机查看，自定义请求头里可能有敏感信息。', '独自ヘッダーには秘密の値が含まれることがあります。出力は共有しないでください。'),
      href: searchGuide + '#gortex'
    },
    builtin: {
      scope: 'Gortex · main 47c1ced',
      version: t('Verify the built-in defaults', '核对内置默认配置', '組み込み設定を確認'),
      context: t(
        'Use these values only if the source is “gateway preset”. Check project overrides before providing KUNAVO_API_KEY. The tested build puts the schema in the prompt.',
        '仅当 source 显示 gateway preset 时参考以下值。设置 KUNAVO_API_KEY 前检查项目内的覆盖配置。实测版本把结构说明放入提示词。',
        'source が gateway preset の場合に限り以下の値を参照してください。KUNAVO_API_KEY の設定前にプロジェクトの上書きを確認します。検証版はスキーマをプロンプトに含めます。'
      ),
      pairs: [['base_url', base], ['model', model]],
      warning: keyWarning, label: t('Replay three turns over local TLS', '在本机用 TLS 回放三轮交互', 'ローカル TLS で 3 ターンを再現'),
      href: searchGuide + 'gortex-tls/',
      retry: t('Check whether a custom provider has the same name.', '检查是否存在同名的自定义提供商。', '同名のカスタム設定を確認してください。')
    },
    custom: {
      ...absent,
      scope: 'Gortex · custom',
      version: t('Your custom entry takes priority', '当前优先使用自定义配置', 'カスタム設定が優先されます'),
      context: t(
        'A local entry can override the preset. Inspect the destination and the key variable privately before running a search. You can compare them without deleting either configuration.',
        '本地配置可以覆盖预设。搜索前先在本机核对目标地址和密钥变量，无需删除任何配置。',
        'ローカル設定が優先されます。検索前に接続先とキーの環境変数を手元で確認します。設定の削除は不要です。'
      ),
      pairs: [['Gortex CLI', 'gortex provider show kunavo']],
      warning: keyWarning, href: searchGuide + '#gortex',
      retry: t('Verify the custom destination and its model list before choosing an ID.', '请先核对自定义地址及其模型列表，再选 ID。', 'カスタム接続先とモデル一覧を確認してから ID を選びます。')
    }
  }
}

const labels = {
  sdkLink: t('Compare model IDs across clients ↗', '对照各客户端的模型 ID 写法 ↗', 'クライアントごとのモデル ID を比較 ↗'),
  chLabel: t('Which build are you using?', '你使用哪个版本？', 'どの版を使っていますか？'),
  chPackage: t('6.2.0 / 6.3.0a37 or unsure', '6.2.0 / 6.3.0a37 或不确定', '6.2.0 / 6.3.0a37 または不明'),
  chBuiltIn: t('6.3.0a38–a42 / preset found', '6.3.0a38–a42 / 已确认有预设', '6.3.0a38–a42 / プリセットあり'),
  gxLabel: t('What does the source field say?', 'source 字段显示什么？', 'source 欄の表示は？'),
  gxPackage: t('Unknown provider or unsure', '未知提供商或不确定', 'プロバイダー不明・未確認'),
  gxBuiltIn: 'gateway preset',
  gxCustom: 'custom',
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
document.title = labels.headline + ' · Gortex, ChunkHound, MoneyPrinterTurbo, Claude-Mem & OpenConnector'
function render() {
  const hash = location.hash.slice(1)
  const current = clients.includes(hash) ? hash : 'mpt'
  $('mode').hidden = current !== 'mpt'
  const builtIn = current === 'mpt' && $('preset').value === 'native'
  $('chBuild').hidden = current !== 'chunkhound'
  $('gxBuild').hidden = current !== 'gortex'
  const build = current === 'chunkhound' ? $('ch').value : current === 'gortex' ? $('gx').value : null
  const data = build ? search[current][build] : builtIn ? native : setup[current]
  for (const a of document.querySelectorAll('header nav a')) {
    const url = new URL(a.href)
    url.hash = current
    if (build) url.searchParams.set('build', build)
    else url.searchParams.delete('build')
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
  const campaign = build ? 'code_search_1216' : 'connect_1215'
  const content = build ? current + '_' + build : builtIn ? 'mpt_native' : current
  $('modelList').href = 'https://kunavo.com/' + prefix + 'models?utm_source=github_pages&utm_medium=referral&utm_campaign=' + campaign + '&utm_content=' + content
  const selected = $('model').value
  const ok = selected === model
  const media = selected === 'veo-3'
  $('selection').textContent = selected
  $('endpoint').textContent = ok ? 'kunavo.endpoint = chat' : media ? 'kunavo.endpoint = video' : t('No exact ID', '未找到完整 ID', '一致する ID なし')
  $('state').textContent = ok ? 'POST /v1/chat/completions' : media ? t('Video only', '仅用于视频', '動画用') : t('Possible 404', '可能返回 404', '404 の可能性')
  $('result').textContent = ok ? t('The ID matches the chat endpoint', 'ID 与聊天接口匹配', 'チャット用の ID です') : media ? t('Choose a chat model', '请选择聊天模型', 'チャットモデルを選択') : t('Replace the shorthand', '请替换模型简称', '略称を置き換える')
  $('explain').textContent = ok ? t('The sample uses this exact spelling. Check access and pricing before making a request.', '请保留完整拼写。实际请求前先检查访问权限和价格。','この表記をそのまま使います。リクエスト前に権限と料金を確認してください。') : media ? t('A video ID can appear in the same catalog as chat IDs. Filter on the endpoint before copying a model name.', '视频模型也会出现在同一份目录中。请先按接口类型筛选，再复制模型名。','同じ一覧に動画用の ID も含まれます。エンドポイントの種類を確認してからモデル名をコピーします。') : data.retry
  if (data.blocked && ok) {
    $('state').textContent = t('Check provider first', '先核对提供商', '接続先を先に確認')
    $('result').textContent = data.version
    $('explain').textContent = data.retry
  }
  $('app').dataset.ready = ok && !data.blocked ? 'yes' : 'no'
  $('app').hidden = false
}
$('sdkLink').href = '../routes/?lang=' + language
const initialBuild = new URLSearchParams(location.search).get('build')
for (const [name, id] of [['gortex','gx'], ['chunkhound','ch']]) {
  const selected = location.hash === '#' + name && Object.hasOwn(search[name], initialBuild)
  $(id).value = selected ? initialBuild : 'package'
  $(id).addEventListener('change', render)
}
window.addEventListener('hashchange',render)
$('preset').value = new URLSearchParams(location.search).get('preset') === 'native' ? 'native' : 'legacy'
$('preset').addEventListener('change', render)
$('model').addEventListener('change',render)
render()
