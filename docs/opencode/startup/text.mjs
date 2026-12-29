export const copy={
 en:{
  title:"Did the plugin load before the model check?",
  intro:"A slow plugin now makes the list command fail. A gateway returning 404 can still leave a manual alias on screen. Compare both situations.",
  by:"I operate Kunavo. I used Codex for 24 isolated runs on macOS arm64. All responses were local. No real key or generation was used.",
  times:"3 runs per version and case",choose:"Select a test",get:"List request",ids:"Gateway IDs",err:"Startup error",timeout:"No active plugin after 5s",none:"None",action:"What to check",
  cases:[
   ["Plugin delay","A local plugin waits 8 seconds during setup. The profile includes one manual alias and no discovery request.","Check the exit code and stderr before reading IDs. In a temporary profile, compare a fast plugin with one slow plugin. The 5-second message describes a startup check, not the total command duration."],
   ["Fast plugin","The same local plugin now waits 0 seconds. Discovery is still disabled.","The manual alias is back. Since neither run queried the gateway, this only confirms the local configuration loaded."],
   ["Gateway 404","No added plugin. A local gateway returns 404 for its model list. The profile also defines a manual alias.","Find an ID supplied only by the gateway. Check the GET path and response code. A successful exit and a nonempty list can both occur when discovery fails."],
   ["Gateway 200","No added plugin or manual alias. The local gateway returns two IDs.","Both IDs were discovered. This verifies the list path alone. It does not tell you whether either model can answer a prompt."]],
  list:"Why did Kunavo go from 23 IDs to 22?",
  explain:"With a placeholder key, 2.6.7 bundled 23 Kunavo IDs and 2.7.0 bundled 22. Given the same saved public catalog, both listed 22. GPT-6 Luna is marked deprecated for this provider. Without a key, neither showed Kunavo in these runs.",
  limits:"These are catalog observations. Access, limits and actual charges depend on the account. This page does not test a live service.",
  setup:"Check your OpenCode configuration →",more:"Compare gateway paths →",source:"Method and test data",upstream:"Upstream change"
 },
 zh:{
  title:"OpenCode 插件超时还是网关 404？",
  intro:"插件启动太慢，新版会报错退出。网关列表返回 404，手动添加的模型却仍可能显示。切换场景，看看两种情况怎么区分。",
  by:"我是 Kunavo 的运营者，用 Codex 在 macOS arm64 上做了 24 次隔离测试。全部使用本地模拟响应，无需真实密钥或付费调用。",
  times:"每个版本、每个场景各测 3 次",choose:"选择实验",get:"列表请求",ids:"该网关下的条目",err:"启动错误",timeout:"5 秒后仍无活跃插件",none:"无",action:"下一步查什么",
  cases:[
   ["启动等 8 秒","模拟插件在初始化时等待 8 秒。配置中只有一个手动别名，未开启模型发现。","先检查退出码和标准错误，再读列表。在临时配置中用同一插件对比 0 秒和 8 秒延迟。报错里的 5 秒是插件就绪检查的时间，并非命令的总耗时。"],
   ["不延迟","只把同一插件的等待时间改成 0 秒。模型发现仍然关闭。","手动别名恢复显示。两次测试都没有向网关查模型，只能说明本地配置已加载。"],
   ["网关返回 404","没有额外插件。本地网关的模型列表返回 404，配置中仍有一个手动别名。","找一个只有网关才会返回的 ID，同时核对 GET 路径和状态码。即使命令成功退出、列表也非空，模型发现仍可能失败。"],
   ["网关返回 200","没有额外插件和手动别名。本地网关返回两个模型 ID。","两个 ID 均已出现。这里只验证了查询列表的路径，无法证明实际请求可以生成回答。"]],
  list:"为什么 Kunavo 从 23 个 ID 变成了 22 个？",
  explain:"用占位密钥测试内置目录时，2.6.7 列出 23 项，2.7.0 列出 22 项。改用同一份保存的公开目录，两版都列出 22 项。GPT-6 Luna 在该提供商下已标为 deprecated。无密钥的测试中，两版都没有列出 Kunavo。",
  limits:"列表只能说明有哪些条目可见。实际权限、限额与费用取决于账户。本页不访问真实网关。",
  setup:"核对 OpenCode 接入配置 →",more:"对照模型发现路径 →",source:"测试方法和记录",upstream:"上游改动"
 },
 ko:{
  title:"모델 목록을 읽기 전에 플러그인이 시작됐나요?",
  intro:"플러그인 시작이 늦으면 새 버전은 오류를 반환합니다. 반면 목록 요청이 404여도 직접 추가한 모델은 보일 수 있습니다. 두 경우를 비교해 보세요.",
  by:"Kunavo 운영자가 Codex를 사용해 macOS arm64에서 격리된 테스트를 24회 진행했습니다. 로컬 응답만 사용했으며 실제 키나 유료 호출은 없었습니다.",
  times:"버전별로 각 조건을 3회 확인",choose:"테스트 선택",get:"목록 요청",ids:"게이트웨이 항목",err:"시작 오류",timeout:"5초 후에도 활성 플러그인 없음",none:"없음",action:"다음 확인 단계",
  cases:[
   ["시작 지연 8초","로컬 플러그인이 초기화 중에 8초를 기다립니다. 별칭 하나를 직접 추가하고 모델 자동 검색은 껐습니다.","먼저 종료 코드와 표준 오류를 확인하세요. 임시 설정에서 같은 플러그인의 지연 시간을 0초와 8초로 바꿔 비교하세요. 메시지의 5초는 전체 실행 시간이 아니라 시작 확인에 쓰이는 시간입니다."],
   ["지연 없음","같은 플러그인의 지연 시간만 0초로 변경했습니다. 자동 검색은 여전히 꺼져 있습니다.","직접 추가한 별칭이 보입니다. 두 테스트 모두 게이트웨이에 목록을 요청하지 않았으므로 로컬 설정이 적용된 사실만 확인할 수 있습니다."],
   ["목록 요청 404","추가 플러그인 없이 로컬 게이트웨이가 404를 반환합니다. 설정에 별칭 하나가 있습니다.","게이트웨이에서만 반환하는 ID를 찾고 GET 경로와 응답 코드를 확인하세요. 종료 코드가 0이고 목록에 항목이 있어도 자동 검색이 실패했을 수 있습니다."],
   ["목록 요청 200","추가 플러그인과 별칭이 없습니다. 로컬 게이트웨이가 ID 두 개를 반환합니다.","두 ID가 모두 보입니다. 목록 조회 경로가 동작한다는 뜻입니다. 실제 생성 요청의 성공 여부는 알 수 없습니다."]],
  list:"Kunavo 모델이 23개에서 22개로 줄어든 이유는?",
  explain:"임시 키를 넣고 기본 목록을 확인하니 2.6.7에는 23개, 2.7.0에는 22개가 나왔습니다. 동일한 공개 목록 파일로 확인하면 두 버전 모두 22개입니다. 이 제공업체의 GPT-6 Luna는 deprecated로 표시됩니다. 키가 없을 때는 두 버전 모두 Kunavo가 표시되지 않았습니다.",
  limits:"실제 호출 권한과 한도, 비용은 계정에 따라 다릅니다. 이 페이지에서는 실제 게이트웨이에 접속하지 않습니다.",
  setup:"OpenCode 연결 설정 확인하기 →",more:"모델 목록 경로 비교하기 →",source:"테스트 방법과 결과",upstream:"OpenCode 변경 사항"
 },
 'pt-BR':{
  title:"O plugin iniciou antes da consulta de modelos?",
  intro:"Na versão nova, um plugin lento pode interromper o comando. Já um erro 404 no gateway pode deixar um apelido manual na lista. Compare os dois casos.",
  by:"Opero o Kunavo e usei o Codex em 24 testes isolados no macOS arm64. As respostas foram locais, sem chave real nem geração paga.",
  times:"3 testes por versão e cenário",choose:"Escolha um teste",get:"Consulta",ids:"IDs do gateway",err:"Erro ao iniciar",timeout:"Nenhum plugin ativo após 5s",none:"Nenhum",action:"O que verificar",
  cases:[
   ["Atraso de 8 s","Um plugin local espera 8 segundos ao iniciar. Há um apelido manual e a descoberta está desativada.","Confira o código de saída e a saída de erro antes de ler a lista. Em um perfil temporário, compare o mesmo plugin com 0 e 8 segundos de atraso. Os 5 segundos da mensagem são o prazo da verificação inicial."],
   ["Sem atraso","O mesmo plugin agora espera 0 segundos. A descoberta continua desativada.","O apelido voltou. Como nenhum dos testes consultou o gateway, só sabemos que a configuração local foi carregada."],
   ["Resposta 404","Sem plugin extra, o gateway local devolve 404 ao listar modelos. Há um apelido na configuração.","Procure um ID que só o gateway fornece. Confira o caminho do GET e a resposta. A descoberta pode falhar mesmo quando o comando termina com sucesso e a lista tem itens."],
   ["Resposta 200","Sem plugin extra nem apelidos manuais, o gateway local devolve dois IDs.","Os dois IDs aparecem. O teste verifica a consulta da lista. A geração de respostas pode depender de outras permissões."]],
  list:"Por que o Kunavo passou de 23 IDs para 22?",
  explain:"Com uma chave fictícia, o catálogo embutido mostrou 23 IDs no 2.6.7 e 22 no 2.7.0. Com a mesma cópia do catálogo público, ambos mostraram 22. O GPT-6 Luna está marcado como deprecated nesse provedor. Sem chave, o Kunavo não apareceu em nenhum dos dois testes.",
  limits:"O acesso, os limites e as cobranças dependem da conta. Esta página não acessa um gateway real.",
  setup:"Conferir a configuração do OpenCode →",more:"Comparar caminhos do gateway →",source:"Método e resultados",upstream:"Alteração no OpenCode"
 }
}
