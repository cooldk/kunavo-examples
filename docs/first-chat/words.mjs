export const words={
 en:{
  title:'What will the next turn cost?',intro:'Choose a client and compare one conversation with separate requests. All calculations stay in this browser.',
  credit:'I operate Kunavo. Built with Codex. No key, prompt, account or live model call is needed here.',
  plan:'Plan a chat',choose:'Example model',user:'New input tokens',answer:'Reply tokens',turns:'Turns',replay:'Resend all prior turns',reset:'Reset example',
  error:'Enter whole numbers from 1 to 8,000 for new input and 1 to 4,000 for each reply.',
  estimate:'Estimated total in USD',input:'All input tokens',again:'Included history',output:'All output tokens',separate:'Separate requests',unit:'Per 1M tokens',i:'Input',o:'Output',details:'See the cost of each turn',turn:'Turn',
  limits:'31 Dec 2026 rates. Each turn adds the same number of new input and reply tokens. History counts as uncached input. System prompts, tools, reasoning, retries, caching and extra client requests can change the bill.',
  topic:'Set up the connection',address:'Upstream base URL',route:'Final request path',modelId:'Model ID',signup:'Create a Kunavo account →',docs:'API details',billing:'Billing terms',charges:'Kunavo uses prepaid credit. Creating an account does not send a prompt. Confirm the current price and limits before using a key in a client.',
  upstream:'Release or catalog',trouble:'Troubleshooting',method:'Method and tests',prices:'Live rates (JSON)',
  deepchat:['In Settings, open Browse all providers and search for Kunavo. A new preset starts disabled with an empty key.','Keep any working custom entry. To use the preset, add a separate limited key in the app and enable the entry.','Choose the model ID below. If the list is empty behind a proxy, check whether the model list keeps kunavo.endpoint set to chat.'],
  'cc-router':['On desktop, open Plugins → Community and install Kunavo Messages from Sparrow Bakery. Review the key destination, api.kunavo.com.','Choose Add subscription and select Kunavo. Enter a limited Kunavo key only inside the app.','Set the relevant virtual model slot to the exact Claude ID below. This plugin uses manual IDs. The address below is the upstream host.'],
  deepWarn:'Use OpenAI Completions for a manual entry. The preset already has /v1 in its base URL. Do not append the request path to it.',
  ccWarn:'Check the saved slots before testing. The connection test can send a billable request and may choose a different model. The calculation assumes only the selected model.'
 },
 zh:{
  title:'再聊一轮，要多花多少钱？',intro:'选好客户端和型号，比较连续对话与分开提问的费用。所有计算都在浏览器本地完成。',
  credit:'我是 Kunavo 运营者，使用 Codex 辅助制作。估算无需注册、填写密钥或输入对话内容，不会调用模型。',
  plan:'模拟一段对话',choose:'示例模型',user:'每轮新增输入 token',answer:'每轮输出 token',turns:'对话轮数',replay:'每轮重发此前全部对话',reset:'重置示例',
  error:'请填写整数。每轮新增输入 1 至 8,000，输出 1 至 4,000。',
  estimate:'预计总费用（美元）',input:'全部输入 token',again:'其中来自历史对话',output:'全部输出 token',separate:'每轮单独提问的总费用',unit:'每百万 token',i:'输入',o:'输出',details:'查看每一轮的费用',turn:'轮次',
  limits:'费率取自 2026 年 12 月 31 日。每轮新增输入和回复的长度固定，重发的历史按未命中缓存计算。系统提示、工具、推理、重试、缓存和客户端额外请求都可能改变实际费用。',
  topic:'配置连接',address:'上游基础地址',route:'最终请求路径',modelId:'模型 ID',signup:'创建 Kunavo 账户 →',docs:'接口说明',billing:'计费规则',charges:'Kunavo 使用预付余额。注册本身不会发起模型请求。请在客户端使用密钥前核对现行费率和限额。',
  upstream:'正式版或插件目录',trouble:'排查连接问题',method:'计算方法与测试',prices:'实时费率（JSON）',
  deepchat:['在设置里打开「浏览全部服务商」，搜索 Kunavo。新预设默认停用，密钥为空。','原有手工连接能用就先保留。需要启用预设时，在应用内填写独立的限额密钥并启用。','按下方模型 ID 选择。若经过代理后列表为空，检查返回的模型是否保留了值为 chat 的 kunavo.endpoint 字段。'],
  'cc-router':['在桌面端打开「插件 → 社区」，从 Sparrow Bakery 安装「Kunavo 消息接口」。请确认接收密钥的域名是 api.kunavo.com。','点击「添加订阅」选择 Kunavo。请仅在应用内填写独立的限额密钥。','为相应的虚拟模型槽位手动指定下方完整 Claude 型号。此插件使用手动选型，下方显示的是上游地址。'],
  deepWarn:'手工配置请选择 OpenAI Completions。预设的基础地址已经包含 /v1，请勿重复拼接请求路径。',
  ccWarn:'测试前请检查已保存的槽位。「测试连接」可能发起计费请求，也可能用到另一个型号。此处估算只计算所选型号。'
 },
 ja:{
  title:'続けて話すといくら？',intro:'クライアントを選び、会話を続けた場合と毎回新しく始めた場合を比較できます。計算はブラウザ内で完結します。',
  credit:'Kunavo の運営者が Codex を使って作成しました。登録、API キー、会話の入力は不要です。モデルは呼び出しません。',
  plan:'会話の条件',choose:'モデルの例',user:'新規入力トークン',answer:'出力トークン',turns:'往復回数',replay:'毎回それまでの会話を再送',reset:'例に戻す',
  error:'新規入力は 1〜8,000、出力は 1〜4,000 の整数で指定してください。',
  estimate:'合計の目安（米ドル）',input:'入力トークンの合計',again:'うち会話履歴',output:'出力トークンの合計',separate:'毎回新しく始めた場合',unit:'100 万トークンあたり',i:'入力',o:'出力',details:'各ターンの料金を見る',turn:'回',
  limits:'2026 年 12 月 31 日の単価。各回の新規入力と出力は一定とし、履歴はキャッシュなしで計算します。システム指示、ツール、推論、再試行、キャッシュ、追加のリクエストで実際の料金は変わります。',
  topic:'接続の設定',address:'接続先のベース URL',route:'最終的なリクエストパス',modelId:'モデル ID',signup:'Kunavo に登録 →',docs:'API ガイド',billing:'料金の仕組み',charges:'Kunavo は前払い制です。登録だけでモデルにリクエストを送ることはありません。キーを使う前に最新の料金と上限を確認してください。',
  upstream:'リリース・カタログ',trouble:'トラブル対処',method:'計算方法とテスト',prices:'最新の料金（JSON）',
  deepchat:['設定からプロバイダー一覧を開いて Kunavo を検索します。初期状態では無効でキーは空欄です。','既存の接続はそのままにできます。プリセットを使う場合は、アプリ内で上限付きの専用キーを入力して有効にします。','下のモデル ID を選択します。プロキシ経由でモデルが表示されない場合は、一覧で kunavo.endpoint が chat になっているか確認します。'],
  'cc-router':['デスクトップ版のプラグインからコミュニティを開き、Sparrow Bakery で Kunavo Messages をインストールします。キーの送信先は api.kunavo.com です。','サブスクリプションを追加して Kunavo を選びます。上限付きの専用キーはアプリ内だけに入力します。','対象の仮想モデルのスロットに下記の Claude のモデル ID を手動で設定します。表示される URL は上流の接続先です。'],
  deepWarn:'手動で設定する場合は OpenAI Completions を選びます。プリセットのベース URL は /v1 までです。リクエストパスを追加しないでください。',
  ccWarn:'接続テストは課金対象になる場合があります。別のモデルが選択されることもあるため、保存済みのスロットを確認してください。試算では選択中のモデルのみを使用します。'
 },
 ko:{
  title:'대화를 한 번 더 이어 가면 비용이 얼마나 들까요?',intro:'클라이언트를 선택하고 연속 대화와 개별 질문의 비용을 비교해 보세요. 계산은 브라우저 안에서 처리합니다.',
  credit:'Kunavo 운영자가 Codex의 도움으로 만들었습니다. 가입이나 키, 대화 내용 없이 계산할 수 있습니다. 실제 모델을 호출하지 않습니다.',
  plan:'대화 설정',choose:'예시 모델',user:'매번 추가할 입력 토큰',answer:'답변당 출력 토큰',turns:'질문 횟수',replay:'이전 대화를 매번 다시 전송',reset:'예시로 초기화',
  error:'정수를 입력하세요. 새 입력은 1~8,000, 출력은 1~4,000입니다.',
  estimate:'예상 총비용(미국 달러)',input:'전체 입력 토큰',again:'포함된 대화 기록',output:'전체 출력 토큰',separate:'각각 새로 질문한 비용',unit:'100만 토큰당',i:'입력',o:'출력',details:'회차별 비용 보기',turn:'회차',
  limits:'2026년 12월 31일 요금입니다. 매번 같은 길이의 질문과 답변을 가정하고 대화 기록은 캐시 없이 계산합니다. 시스템 지침, 도구, 추론, 재시도, 캐시, 추가 요청에 따라 실제 비용이 달라집니다.',
  topic:'연결 설정',address:'업스트림 기본 URL',route:'최종 요청 경로',modelId:'모델 ID',signup:'Kunavo 계정 만들기 →',docs:'API 안내',billing:'요금 안내',charges:'Kunavo는 선불 잔액을 사용합니다. 가입만으로는 모델에 요청을 보내지 않습니다. 키를 사용하기 전에 최신 요금과 한도를 확인하세요.',
  upstream:'출시 정보 및 목록',trouble:'연결 문제 해결',method:'계산 방식 및 테스트',prices:'현재 요금(JSON)',
  deepchat:['설정에서 모든 제공업체를 검색하는 메뉴를 열고 Kunavo를 찾으세요. 새 항목은 꺼져 있고 키가 비어 있습니다.','기존 연결은 유지하세요. 내장 설정을 쓰려면 앱에서 한도가 있는 별도 키를 입력하고 활성화하세요.','아래 모델 ID를 선택하세요. 프록시를 통해 목록이 비어 있다면 kunavo.endpoint 값이 chat으로 유지되는지 확인하세요.'],
  'cc-router':['데스크톱 앱의 플러그인 커뮤니티에서 Sparrow Bakery의 Kunavo Messages를 설치하세요. 키를 받을 호스트는 api.kunavo.com입니다.','구독을 추가하고 Kunavo를 선택하세요. 한도가 있는 전용 키는 앱 안에만 입력하세요.','해당 가상 모델 슬롯에 아래 Claude ID를 직접 입력하세요. 아래 주소는 업스트림 주소입니다.'],
  deepWarn:'수동 설정에서는 OpenAI Completions를 선택하세요. 기본 URL에는 이미 /v1이 포함됩니다. 요청 경로를 덧붙이지 마세요.',
  ccWarn:'연결 테스트에 요금이 부과되거나 다른 모델이 선택될 수 있습니다. 저장한 슬롯을 먼저 확인하세요. 여기에는 선택한 모델의 비용만 반영됩니다.'
 }
}
