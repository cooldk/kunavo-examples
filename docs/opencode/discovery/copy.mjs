export const copy={
 en:{
  heading:'Why is my model missing?',intro:'A gateway returned 404, yet OpenCode exited with code 0. See how a manual model can make the list look healthy.',
  credit:'I operate Kunavo. I ran these checks with Codex using mock data. No key or model call is needed here.',
  replay:'Replay a gateway response',endpoint:'List request',active:'Discovered',manual:'Manual',copy:'Copy JSON',
  copied:'Copied',select:'Select and copy',noRequest:'No GET',empty:'No gatewaylab/ rows',
  modes:['Default path','Root path','404','Add a manual ID','404 + manual ID','Manual only'],
  results:['The base path is preserved. Both IDs came from a single GET.','An explicit /models replaces the whole path on the same host. The URL no longer includes /openai/v1.','Discovery failed. The command still exited normally. Check for the expected gatewaylab/ IDs.','Two discovered IDs and a manually configured alias appear together.','The only visible ID came from the configuration. Check the URL and the response before relying on this list.','Only the configured alias appears. The gateway received no list request.'],
  note:'Local fixture only. Port 8080 is an example. Use a gateway you control. Merge the provider into your config and keep existing entries. This page never sends the request.',
  compare:'Check the version before refreshing',step:'Run opencode --version and opencode models --help first. The built-in Kunavo catalog and a custom gateway are separate.',
  counts:'built-in Kunavo IDs',v1:'The help lists --refresh. The bundled list did not include gpt-6-2-sol.',
  v2:'The bundled list included gpt-6-2-sol. This build rejects --refresh. The --standalone flag starts a private server.',
  evidence:'macOS arm64, isolated profiles, bundled catalogs and a dummy key. The public price feed listed 22 chat models when checked. A catalog entry cannot prove access for your key.',
  next:'Before spending credit',how:'Check the exact model ID, endpoint and account limits. The list does not verify which requests will succeed. Real generation uses prepaid funds.',
  rates:'GPT-6.2 Sol rates & API example →',lab:'Try the local cache cost lab →',source:'Source and replay notes',docs:'OpenCode provider reference'
 },
 zh:{
  heading:'OpenCode 为什么找不到模型？',intro:'网关返回 404，命令却正常退出。如果还手动配了一个模型，列表看起来甚至像是正常的。试试下面六种情况。',
  credit:'我是 Kunavo 的运营者，用 Codex 协助完成了模拟测试。页面不收密钥，也不调用模型。',
  replay:'回放网关的模型列表请求',endpoint:'列表请求',active:'自动发现',manual:'手动配置',copy:'复制 JSON',copied:'已复制',select:'请选中复制',noRequest:'未发送 GET',empty:'没有 gatewaylab/ 条目',
  modes:['默认路径','根路径','返回 404','加手动配置','404 加手动配置','只用手动配置'],
  results:['默认路径保留 /openai/v1。两个模型 ID 都来自同一次 GET。','显式设置 /models 会从同一主机的根路径开始，替换掉 /openai/v1。','请求失败时命令仍正常退出。请检查列表中是否真的出现了预期的 gatewaylab/ 条目。','两个自动发现的模型和一个手动配置的别名同时出现。','唯一可见的条目来自手动配置。不能据此判断发现成功。先检查网关的请求地址和响应。','只显示手动配置的别名，网关没有收到列表请求。'],
  note:'8080 为本机模拟的示例端口。接入时请换成自己管理的网关，合并配置并保留已有条目。本页面不会发出请求。',
  compare:'先查版本，再选择命令',step:'先运行 opencode --version 和 opencode models --help。内置 Kunavo 目录与自定义网关分别核对。',
  counts:'个内置 Kunavo 模型 ID',v1:'帮助中有 --refresh。内置目录里没有 gpt-6-2-sol。',v2:'内置目录包含 gpt-6-2-sol。此版本拒绝 --refresh 参数。--standalone 会启动独立服务进程。',
  evidence:'在 macOS arm64 的独立环境中使用模拟密钥核对。同期公开价格表有 22 个聊天模型。目录中出现某个 ID，不代表你的密钥拥有权限。',
  next:'发出付费请求之前',how:'核对完整模型 ID、接口路径和账户限额。模型列表无法验证实际调用能否成功。真实生成会消耗预付余额。',
  rates:'查看 GPT-6.2 Sol 价格与 API 示例 →',lab:'试算缓存费用 →',source:'源码与复测说明',docs:'OpenCode 提供商文档'
 },
 ko:{
  heading:'OpenCode에서 모델이 보이지 않나요?',intro:'게이트웨이가 404를 반환해도 종료 코드는 0일 수 있습니다. 수동으로 등록한 모델이 남아 있으면 문제를 놓치기 쉽습니다.',
  credit:'Kunavo 운영자입니다. Codex의 도움으로 모의 환경에서 확인했습니다. 이 페이지에는 키를 입력할 필요가 없으며 모델을 호출하지 않습니다.',
  replay:'게이트웨이 응답 비교',endpoint:'목록 요청',active:'자동 검색',manual:'직접 등록',copy:'JSON 복사',copied:'복사 완료',select:'직접 선택해 복사',noRequest:'GET 요청 없음',empty:'gatewaylab/ 항목 없음',
  modes:['기본 경로','루트 경로','404 응답','수동 등록 추가','404 및 수동 등록','수동 등록만'],
  results:['기본 경로에 /openai/v1이 유지됩니다. GET 요청 한 번으로 두 모델을 찾았습니다.','/models를 직접 지정하면 같은 호스트의 전체 경로가 바뀌어 /openai/v1이 빠집니다.','모델 검색이 실패했지만 명령은 정상 종료됐습니다. gatewaylab/로 시작하는 모델이 실제로 있는지 확인하세요.','자동으로 찾은 모델 두 개와 직접 등록한 별칭 하나가 함께 표시됩니다.','유일한 항목은 직접 등록한 별칭입니다. 게이트웨이의 요청 경로와 응답을 확인하세요.','설정에 있는 별칭만 표시됩니다. 게이트웨이로 목록 요청을 보내지 않았습니다.'],
  note:'로컬 모의 예시에서 8080은 예시 포트입니다. 본인이 관리하는 게이트웨이 주소로 바꾸고 기존 설정에 항목을 추가하세요. 이 페이지는 요청을 보내지 않습니다.',
  compare:'새로 고침 전에 버전 확인',step:'먼저 opencode --version과 opencode models --help를 실행하세요. 기본 Kunavo 목록과 사용자 지정 게이트웨이는 따로 확인해야 합니다.',
  counts:'개의 내장 Kunavo 모델 ID',v1:'도움말에 --refresh가 있습니다. 내장 목록에는 gpt-6-2-sol이 없었습니다.',v2:'내장 목록에 gpt-6-2-sol이 있습니다. 이 버전은 --refresh를 지원하지 않습니다. --standalone은 별도 서버를 시작합니다.',
  evidence:'macOS arm64의 별도 환경에서 모의 키로 확인했습니다. 같은 시점의 공개 요금표에는 채팅 모델이 22개였습니다. 목록에 표시돼도 해당 키로 모델을 사용할 수 있다는 보장은 없습니다.',
  next:'유료 요청 전 확인 사항',how:'모델 ID와 엔드포인트, 계정 한도를 확인하세요. 모델 목록만으로 실제 요청의 성공 여부를 알 수 없습니다. 생성 요청에는 선불 잔액이 사용됩니다.',
  rates:'GPT-6.2 Sol 요금 및 API 예제 →',lab:'캐시 비용 계산 예제(영어) →',source:'소스와 재현 방법',docs:'OpenCode 제공업체 문서'
 },
 'pt-BR':{
  heading:'O modelo sumiu do OpenCode?',intro:'O gateway respondeu com 404 e o comando terminou com código 0. Um modelo cadastrado manualmente pode esconder a falha na lista.',
  credit:'Sou responsável pelo Kunavo. Fiz estes testes com dados simulados e a ajuda do Codex. Esta página não recebe chaves nem chama modelos.',
  replay:'Compare as respostas do gateway',endpoint:'Requisição da lista',active:'Descobertos',manual:'Manuais',copy:'Copiar JSON',copied:'Copiado',select:'Selecione para copiar',noRequest:'Sem GET',empty:'Nenhum ID gatewaylab/',
  modes:['Caminho padrão','Raiz do host','Erro 404','Incluir ID manual','404 com ID manual','Só manual'],
  results:['O prefixo /openai/v1 foi mantido. Os dois IDs vieram da mesma requisição GET.','Definir /models substitui todo o caminho no mesmo host. O prefixo /openai/v1 desaparece.','A descoberta falhou, mas o comando terminou com sucesso. Procure os IDs esperados com o prefixo gatewaylab/.','Dois modelos descobertos e um apelido definido à mão aparecem juntos.','Só aparece o apelido configurado. Confira o endereço do gateway e a resposta antes de confiar na lista.','A lista contém apenas o apelido cadastrado. O gateway não recebeu uma requisição de lista.'],
  note:'Simulação local. A porta 8080 é ilustrativa. Use o endereço de um gateway sob seu controle e preserve as entradas existentes ao adicionar a configuração. Esta página não envia requisições.',
  compare:'Confira a versão antes de atualizar',step:'Comece com opencode --version e opencode models --help. Confira separadamente o catálogo interno do Kunavo e o gateway personalizado.',
  counts:'IDs internos do Kunavo',v1:'A ajuda inclui --refresh. O catálogo interno não continha gpt-6-2-sol.',v2:'O catálogo interno incluía gpt-6-2-sol. A opção --refresh foi rejeitada. Use --standalone para iniciar um servidor privado.',
  evidence:'Testado no macOS arm64 com perfis isolados e chave fictícia. A tabela pública tinha 22 modelos de chat na data do teste. Um ID listado não garante acesso para a sua chave.',
  next:'Antes de gastar créditos',how:'Confira o ID exato, a rota e os limites da conta. A lista não garante o sucesso de uma chamada. Gerações reais usam o saldo pré-pago.',
  rates:'Preços e exemplo de GPT-6.2 Sol →',lab:'Simular os custos de cache →',source:'Código e testes',docs:'Referência de provedores do OpenCode'
 }
}
