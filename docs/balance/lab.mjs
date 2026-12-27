import {compare,fields,presets,snapshot,wallet} from './limits.mjs';

const locale=new URLSearchParams(location.search).get('lang');
const lang=['zh','id','ko'].includes(locale)?locale:'en';
const strings={
  en:{
    names:['Available after holds','Key remaining','Group remaining','Account remaining'],
    choose:'Choose an example',amount:'Job estimate in USD',guide:'Read the balance API documentation →',
    missing:'Unknown',uncapped:'No limit',line:'Job estimate',
    short:'Over the reported amount',equal:'At the reported limit',within:'Within the reported amounts',
    uncertain:'One check is missing',unclear:'The group limit was omitted. Check it before deciding.',
    gap:'Short by',tight:'Smallest reported amount',margin:'No margin remains on the smallest amount.',
    caveat:'A live request can still be declined.'
  },
  ko:{
    pausedCase:"키 한도 0달러",macTitle:"잔액이 있는데 왜 키에 EMPTY가 뜨나요?",
    macCaption:"별도 테스트 계정 · 사용 가능 금액 100달러 · 키 한도 0달러",
    macReading:"Available은 보류 금액을 제외한 잔액입니다. Key monthly에는 월 한도와 사용액이 표시됩니다. $0.00 of $0는 키의 지출 한도가 0달러라는 뜻입니다. 충전해도 한도는 그대로입니다.",
    macAction:"위에서 ‘키 한도 0달러’를 눌러 보세요. macOS에서 ClaudeBar의 Settings → Providers에서 Kunavo를 켜고 OpenCode에서 쓰는 키의 한도를 확인하세요. 키는 신뢰하는 앱에만 입력하세요. 이 페이지는 키를 요구하지 않습니다.",
    macGuide:"OpenCode 연결 설정 확인하기 →",deskTitle:"Tidemark 잔액 카드 읽는 법",
    deskMeaning:"Available은 보류 금액을 이미 뺀 값입니다. 키, 그룹, 계정에 설정된 월 한도별로 남은 금액을 확인하세요.",
    deskWallet:"지갑 잔액",deskReserved:"보류 금액",deskAvailable:"사용 가능 금액",
    deskSetup:"Linux 또는 Windows용 Tidemark에서 Add provider → Kunavo를 선택하세요. 잔액 조회는 무료지만 키로 유료 요청을 보낼 수도 있습니다. 신뢰하는 앱에만 키를 입력하세요.",
    deskGuide:"별도 키를 만들고 한도 설정하기 →",topic:"API 요금",title:"14달러가 남았는데 왜 5달러짜리 작업이 거절될까요?",
    lead:"처리 중인 작업 때문에 일부 금액이 보류될 수 있습니다. 키, 그룹, 계정별 월 한도도 확인해야 합니다. 예시를 바꿔 어느 금액이 부족한지 확인해 보세요.",
    keyCase:"키 한도",groupCase:"그룹 한도",holdsCase:"처리 중인 작업",missingCase:"누락된 항목",
    job:"예상 비용",held:"보류 금액",reset:"초기화",calc:"잔액 − 보류 금액 = 사용 가능 금액",
    record:"응답 예시에서 관련 항목 보기",next:"응답에 항목이 없다면?",
    notes:"null은 한도를 설정하지 않았다는 뜻입니다. 항목 자체가 없으면 한도 적용 여부를 알 수 없습니다. Kunavo MCP 0.1.0은 그룹 한도를 표시하지 않으므로 잔액 API에서 확인하세요.",
    guide:"잔액 API 문서 보기 →",source:"소스 코드와 테스트",disclosure:"Kunavo 운영팀이 Codex와 함께 만든 예시입니다. 가상의 금액만 사용하며 계좌 조회, 모델 호출, 결제를 하지 않습니다.",
    names:["보류 금액을 제외한 잔액","키의 남은 월 한도","그룹의 남은 월 한도","계정의 남은 월 한도"],
    choose:"예시 선택",amount:"예상 비용(미국 달러)",missing:"확인 불가",uncapped:"한도 없음",line:"예상 비용",
    short:"남은 금액을 초과합니다",equal:"남은 금액과 같습니다",within:"표시된 금액 이내입니다",uncertain:"확인할 항목이 남았습니다",
    unclear:"그룹 한도가 응답에 없습니다. 먼저 그룹 한도를 확인하세요.",gap:"부족한 금액",tight:"가장 적게 남은 금액",margin:"가장 낮은 한도를 전부 사용합니다.",caveat:"실제 요청은 거절될 수 있습니다."
  },
  zh:{
    pausedCase:"密钥限额为零",macTitle:"钱包有余额，为什么密钥显示 EMPTY？",
    macCaption:"另一组测试数据 · 可用 100 美元 · 密钥月限 0 美元",
    macReading:"Available 显示扣除占款后还能用多少钱。Key monthly 显示本月已用金额和上限。$0.00 of $0 表示这把密钥不能消费，给钱包充值也不会改变限额。",
    macAction:"在上方选择“密钥限额为零”。如使用 macOS，在 ClaudeBar 的 Settings → Providers 启用 Kunavo，核对 OpenCode 使用的同一把密钥。请只在可信应用内输入密钥，本页不收集密钥。",
    macGuide:"核对 OpenCode 接入设置 →",
    deskTitle:"读懂 Tidemark 余额卡片",
    deskMeaning:"可用余额已经扣除任务预留款。即使余额充足，密钥、密钥组或账户的月度限额也可能阻止这笔请求。请逐项核对剩余额度。",
    deskWallet:"钱包余额",
    deskReserved:"任务预留",
    deskAvailable:"可用余额",
    deskSetup:"在 Linux 或 Windows 上打开 Tidemark，选择 Add provider → Kunavo。只在可信的安装版本中填写密钥。查询余额免费，但同一密钥也能发起付费请求。此页仅使用模拟金额，不接收密钥。",
    deskGuide:"创建独立密钥并设置限制 →",
    topic:'API 费用',title:'钱包有 14 美元，5 美元的任务为何超限？',
    lead:'未结束的任务会占用余额。密钥、共享组和账户还可能各有月度限额。切换示例，查看哪一项会限制这次请求。',
    keyCase:'密钥限额',groupCase:'共享组限额',holdsCase:'任务占款',missingCase:'字段缺失',
    job:'任务预估金额',held:'已被占用',reset:'重置',calc:'钱包余额 − 占用金额 = 可用余额',
    record:'查看示例响应中的相关字段',next:'字段缺失时怎么办？',
    notes:'限额明确返回 null 才表示没有这项上限。缺失时应视为未知。Kunavo MCP 0.1.0 不展示共享组额度，使用组内密钥时请另查余额接口。模拟值无法保证真实请求会获准。',
    guide:'查看余额接口的字段说明 →',source:'源码与测试',
    disclosure:'Kunavo 运营团队与 Codex 制作。仅用模拟美元金额，不读取账户、不发送模型请求、不执行付款。',
    names:['扣除占款后的可用余额','密钥本月剩余','共享组本月剩余','账户本月剩余'],
    choose:'选择示例',amount:'预估金额（美元）',missing:'未知',uncapped:'无限额',line:'任务预估',
    short:'预估金额超限',equal:'刚好达到上限',within:'预估金额在已知额度内',
    uncertain:'还有一项无法确认',unclear:'响应没有返回共享组额度，需另行核实。',
    gap:'相差',tight:'最小可用金额',margin:'最低的一项已经没有余量。',caveat:'实际执行仍取决于服务端检查。'
  },
  id:{
    pausedCase:"Batas kunci nol",macTitle:"Mengapa kunci berstatus EMPTY padahal saldo masih ada?",
    macCaption:"Contoh terpisah · Saldo tersedia USD 100 · Batas kunci USD 0",
    macReading:"Available adalah saldo setelah dana yang ditahan dikurangi. Key monthly menunjukkan pemakaian dan batas bulanan. Jika tertulis $0.00 of $0, kunci tidak bisa digunakan untuk belanja. Isi ulang saldo tidak mengubah batas ini.",
    macAction:"Pilih Batas kunci nol di atas. Di macOS, aktifkan Kunavo di Settings → Providers pada ClaudeBar. Periksa kunci yang sama dengan yang dipakai di OpenCode. Masukkan kunci hanya di aplikasi tepercaya. Halaman ini tidak meminta kunci.",
    macGuide:"Periksa pengaturan OpenCode →",
    deskTitle:"Membaca kartu saldo Tidemark",
    deskMeaning:"Saldo tersedia sudah dikurangi dana yang ditahan. Batas bulanan kunci, grup atau akun masih bisa menghalangi permintaan. Periksa sisa setiap batas secara terpisah.",
    deskWallet:"Saldo dompet",
    deskReserved:"Dana ditahan",
    deskAvailable:"Tersedia",
    deskSetup:"Di Tidemark untuk Linux atau Windows, pilih Add provider → Kunavo. Masukkan kunci hanya pada instalasi tepercaya. Pemeriksaan saldo gratis, tetapi kunci juga dapat dipakai untuk permintaan berbayar. Halaman ini hanya memakai data simulasi dan tidak menerima kunci.",
    deskGuide:"Buat kunci terpisah dan tetapkan batas →",
    topic:'Biaya API',title:'Saldo $14, mengapa tugas $5 bisa melewati batas?',
    lead:'Tugas yang sedang berjalan menahan sebagian saldo. Kunci, grup, dan akun bisa memiliki batas bulanan masing-masing. Coba contoh berikut.',
    keyCase:'Batas kunci',groupCase:'Grup bersama',holdsCase:'Dana tertahan',missingCase:'Data tidak ada',
    job:'Estimasi biaya',held:'Dana tertahan',reset:'Atur ulang',calc:'Saldo − dana tertahan = tersedia',
    record:'Lihat bagian respons contoh',next:'Jika data batas tidak tersedia',
    notes:'Nilai null berarti tidak ada batas. Kolom yang tidak dikirim berarti batasnya belum diketahui. Kunavo MCP 0.1.0 tidak menampilkan batas grup. Periksa respons API untuk memastikan batas grup.',
    guide:'Baca dokumentasi API saldo →',source:'Kode dan pengujian',
    disclosure:'Dibuat oleh pengelola Kunavo bersama Codex. Simulasi dalam USD. Halaman ini tidak membaca akun, memanggil model, atau menyetujui pembayaran.',
    names:['Saldo tersedia','Sisa batas kunci','Sisa batas grup','Sisa batas akun'],
    choose:'Pilih contoh',amount:'Estimasi dalam USD',missing:'Belum diketahui',uncapped:'Tanpa batas',line:'Estimasi biaya',
    short:'Estimasi melebihi batas',equal:'Tepat di batas',within:'Estimasi masih dalam batas',
    uncertain:'Satu batas belum diketahui',unclear:'Respons tidak memuat batas grup. Periksa sebelum melanjutkan.',
    gap:'Kekurangan',tight:'Nilai terkecil',margin:'Tidak ada sisa pada batas terendah.',caveat:'Permintaan masih dapat ditolak.'
  }
};
const t=strings[lang];
const $=key=>document.getElementById(key);
const money=n=>'$'+(n/100).toFixed(2);
document.documentElement.lang=lang;
for(const node of document.querySelectorAll('[data-t]')) {
  const text=t[node.dataset.t];
  if(text)node.textContent=text;
}
if(t.title)document.title=t.title+' · Kunavo Examples';
$('scenarios').setAttribute('aria-label',t.choose);
$('amount').setAttribute('aria-label',t.amount);
const guide=new URL((lang==='en'?'':'/'+lang)+'/docs/usage','https://kunavo.com/');
if(lang!=='ko')guide.search=new URLSearchParams({utm_source:'github_pages',utm_medium:'referral',utm_campaign:'balance_lab_0038',utm_content:lang});
guide.hash='balance';
$('guide').href=guide.href;
const deskGuide=new URL((lang==='en'?'':'/'+lang)+'/docs/authentication','https://kunavo.com/');
if(lang!=='ko')deskGuide.search=new URLSearchParams({utm_source:'github_pages',utm_medium:'referral',utm_campaign:'tidemark_balance_0027',utm_content:lang});
deskGuide.hash='api-keys';
$('desk-guide').href=deskGuide.href;
const setup=new URL((lang==='en'?'':'/'+lang)+'/docs/integrations/opencode','https://kunavo.com/');
setup.search=new URLSearchParams({utm_source:'github_pages',utm_medium:'referral',utm_campaign:'oc_claudebar_0409',utm_content:lang});
$('opencode-guide').href=setup.href;
let mode='key';
const buttons=[...document.querySelectorAll('[data-mode]')];
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
const svgTag=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
function render(){
  const estimate=Number($('amount').value)*100;
  const held=Number($('held').value)*100;
  const data=snapshot(mode,held);
  const check=compare(data,estimate);
  $('desk-wallet').textContent=money(wallet);
  $('desk-reserved').textContent=money(held);
  $('desk-available').textContent=money(check.values.available);
  $('desk-numbers').hidden=false;
  $('hold').textContent=money(held);
  $('cost').textContent=money(estimate);
  $('math').textContent=money(wallet)+' − '+money(held)+' = '+money(wallet-held);
  $('raw').textContent=JSON.stringify(data,null,2);
  for(const n of buttons)n.setAttribute('aria-pressed',String(n.dataset.mode===mode));
  for(const a of document.querySelectorAll('nav a')){
    a.href=linkTo(a.lang);
    if(a.lang===lang)a.setAttribute('aria-current','page');
  }
  $('verdict').textContent=t[check.result];
  $('result').dataset.state=check.result;
  const limited=check.limiting.map(key=>t.names[fields.indexOf(key)]).join(' / ');
  const messages={
    short:limited+' · '+t.gap+' '+money(estimate-check.least)+(check.unknown.length?' · '+t.unclear:''),
    within:t.tight+' '+money(check.least)+' · '+t.caveat,
    equal:limited+' · '+t.margin,
    uncertain:t.unclear
  };
  $('reason').textContent=messages[check.result];
  $('target').textContent=t.line+' · '+money(estimate);
  $('bars').replaceChildren(...fields.map((key,i)=>{
    const n=check.values[key],item=el('div'),line=el('div'),bar=el('div');
    line.className='row';item.className='metric';bar.className='rail';
    line.append(el('span',t.names[i]),el('strong',n===null?t.uncapped:n===undefined?t.missing:money(n)));
    item.dataset.state=check.short.includes(key)?'short':'ok';
    bar.setAttribute('aria-hidden','true');
    if(Number.isSafeInteger(n)){
      const progress=el('progress');
      progress.max=1500;progress.value=n;
      const svg=svgTag('svg'),marker=svgTag('line');
      for(const k of ['x1','x2'])marker.setAttribute(k,estimate/15+'%');
      marker.setAttribute('y1','0');marker.setAttribute('y2','14');
      svg.append(marker);bar.append(progress,svg);
    }else bar.classList.add('absent');
    item.append(line,bar);
    return item;
  }));
}
function linkTo(language){
  const part=['#claudebar','#tidemark'].includes(location.hash)?location.hash:'';
  return '?'+new URLSearchParams({lang:language,example:mode})+part;
}
function select(value){
  mode=Object.hasOwn(presets,value)?value:'key';
  $('amount').value='5';
  $('held').value=String(presets[mode].held/100);
  render();
}
for(const b of buttons)b.addEventListener('click',()=>{
  select(b.dataset.mode);
  if(location.protocol==='http:'||location.protocol==='https:')history.replaceState(null,'',linkTo(lang));
});
for(const id of ['amount','held'])$(id).addEventListener('input',render);
$('reset').addEventListener('click',()=>select(mode));
select(new URLSearchParams(location.search).get('example'));
$('demo').hidden=false;
