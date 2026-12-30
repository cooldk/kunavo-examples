export const translations={
  en:{
    found:'Present',missing:'Missing',size:'IDs',first:'In first list',later:'Added after',absent:'No update',sent:'Response written'
  },
  zh:{
    title:'模型列表为何从 9 个变成 10 个？',
    intro:'即使接口返回正常，第一批模型里也可能没有刚配置的那一个。对照同一会话的首次列表和后续更新，就能看到它何时出现。',
    by:'我是 Kunavo 运营者。使用 Codex、macOS arm64 官方程序和本地模拟接口完成测试。没有使用真实密钥、发送提示词或产生调用费用。',
    delay:'给 GET /v1/models 增加延迟',trial:'测试轮次',
    found:'已出现',missing:'未出现',size:'项',first:'首批已出现',later:'后续补入，用时',absent:'未看到更新',sent:'已写出响应',
    clock:'从发出 session/new 开始计时，数据来自同一台电脑。GET 时间由模拟服务器记录，服务端写完响应时，客户端可能还没更新。',
    check:'客户端该怎么检查？',
    tip:'记录会话 ID 和 configOptions 里的型号。先比对同一会话后续的 config_option_update，再判断型号是否已移除。若一直没有更新，设置有限的复查时间，之后由用户决定是否切换。',
    limit:'这里只检查 ACP 的模型发现过程。没有测试特定编辑器，无法据此确定模型已下架或一定能调用。',
    other:'检查命令行启动情况 →',setup:'查看 Kunavo 接入说明 →',source:'复现脚本和数据',upstream:'OpenCode 源码'
  },
  ko:{
    title:'모델 목록이 9개에서 10개로 늘어난 이유는?',
    intro:'서버가 정상적으로 응답해도 첫 목록에 방금 설정한 모델이 빠질 수 있습니다. 같은 세션의 첫 목록과 이후 업데이트를 비교해 보세요.',
    by:'Kunavo 운영자입니다. Codex의 도움을 받아 macOS arm64 공식 버전과 로컬 모의 서버로 확인했습니다. 실제 키와 프롬프트를 사용하지 않았고 과금도 없었습니다.',
    delay:'GET /v1/models 응답 지연 추가',trial:'실행 회차',
    found:'포함',missing:'누락',size:'개',first:'첫 목록에 포함',later:'추가되기까지',absent:'업데이트 없음',sent:'응답 전송',
    clock:'한 기기에서 session/new 요청을 보낸 시점부터 측정했습니다. GET 시각은 모의 서버가 기록했습니다. 응답을 쓴 뒤에도 클라이언트 목록 갱신까지 시간이 걸릴 수 있습니다.',
    check:'클라이언트에서 무엇을 확인해야 할까요?',
    tip:'세션 ID와 configOptions의 모델 값을 기록하세요. 모델이 삭제됐다고 판단하기 전에 같은 세션의 config_option_update 이벤트를 확인하세요. 업데이트가 없으면 정해진 시간 안에 다시 확인한 후 사용자에게 모델 선택권을 주세요.',
    limit:'ACP의 모델 검색 과정만 확인했습니다. 특정 편집기에서 테스트하지 않았습니다. 실제 모델 삭제 여부나 호출 가능 여부는 이 결과만으로 알 수 없습니다.',
    other:'CLI 시작 문제 확인 →',setup:'Kunavo 연결 방법 →',source:'재현 스크립트와 데이터',upstream:'OpenCode 소스'
  },
  'pt-BR':{
    title:'Por que a lista passou de 9 para 10 modelos?',
    intro:'Mesmo com uma resposta válida, o modelo pode ficar de fora da primeira lista. Compare essa lista com as atualizações da mesma sessão.',
    by:'Sou responsável pelo Kunavo. Usei o Codex para testar a versão oficial para macOS arm64 com um servidor local, sem chaves reais, prompts ou cobranças.',
    delay:'Atraso extra em GET /v1/models',trial:'Execução',
    found:'Presente',missing:'Ausente',size:'IDs',first:'Na primeira lista',later:'Adicionado após',absent:'Sem atualização',sent:'Resposta enviada',
    clock:'Tempo desde session/new, medido em uma única máquina. O servidor de teste registrou o GET. O cliente pode levar mais tempo para atualizar a lista.',
    check:'O que conferir no cliente?',
    tip:'Registre o ID da sessão e os valores de modelo em configOptions. Confira os eventos config_option_update da mesma sessão antes de concluir que um modelo foi removido. Se não houver atualização, consulte de novo com um limite de tempo e deixe o usuário escolher outro modelo.',
    limit:'O teste isola a descoberta de modelos via ACP. Não avalia um editor específico nem confirma remoção ou disponibilidade para chamadas.',
    other:'Verificar a inicialização da CLI →',setup:'Configurar o Kunavo →',source:'Script e dados do teste',upstream:'Código do OpenCode'
  }
}
