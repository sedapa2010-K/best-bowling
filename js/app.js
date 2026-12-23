/* 볼링비서 (Bowling Secretary) — all data lives in this device's localStorage only. */
(() => {
  'use strict';

  const STORE_KEY = 'bestbowling:v1'; // kept from the app's first name (Best Bowling) so existing records load
  // Android app since 1.0.10: a Capacitor WebView carrying these files (tools/make-cap.mjs), no longer a TWA of the
  // live site. Capacitor's injected bridge gives window.Capacitor.nativePromise; native() calls the app's own
  // BBNative plugin (tools/cap/java/BBNativePlugin.java). Its records live in the app, apart from the site's.
  const NATIVE = !!(window.Capacitor && typeof window.Capacitor.nativePromise === 'function' && window.androidBridge);
  const native = (method, args = {}) => window.Capacitor.nativePromise('BBNative', method, args);
  const SITE_URL = 'https://sedapa2010-k.github.io/best-bowling/';
  // Moving from the TWA to the WebView app: the TWA (launched with an android-app:// referrer) asks for a backup
  // before the update; the new app, while empty, offers to import one. Each note is dismissed per device.
  const MOVE_KEY = 'bestbowling:moveNoticeDone', WELCOME_KEY = 'bestbowling:welcomeDone';
  const IN_TWA = (() => {
    try {
      if (document.referrer.startsWith('android-app://io.github.sedapa2010k.bestbowling')) sessionStorage.setItem('bb-twa', '1');
      return sessionStorage.getItem('bb-twa') === '1';
    } catch (e) { return false; }
  })();
  const flagSet = (k) => { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } };
  const setFlag = (k) => { try { localStorage.setItem(k, '1'); } catch (e) { /* shows again next time */ } };
  // App name per language: plain part + gold part (the logo shows the second part in gold).
  const BRAND = { ko: ['볼링', '비서'], en: ['Bowling ', 'Secretary'] };
  const TEAMS = ['A', 'B', 'C', 'D'];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toInt = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
  const HDCP_MAX = 100; // per game; real handicaps are rarely over ~80
  const toHdcp = (v) => Math.min(HDCP_MAX, Math.max(0, toInt(v)));

  /* ───────── i18n ───────── */
  const I18N = {
    ko: {
      tabRecord: '기록', tabMembers: '회원', tabCost: '정산', tabStats: '통계', tabSettings: '설정',
      allPlayers: '전체', extraCosts: '기타 금액', extraAdd: '항목 추가', extraEmpty: '음료, 간식 같은 추가 비용을 넣을 수 있어요.', extraLabelPh: '음료, 간식 등',
      extraSplit: '나눠서 부담', extraOne: '한 사람 부담', extraSplitHint: '{0}명이 1인당 {1}씩 나눠 내요', extraOneHint: '{0} 님이 {1} 모두 부담해요',
      extraPickOne: '부담할 사람을 선택하세요', extraNoOne: '정산에 포함된 사람이 없어요', extraNeedOne: '최소 한 명은 선택해야 해요', extraShort: '기타',
      betTitle: '내기 정산', betAdd: '내기 추가', betEmpty: '꼴찌 부담 같은 내기를 정하면 그날 점수로 자동 정산해요.', betEmptyTeam: '진 팀 부담, 꼴찌 부담 같은 내기를 정하면 그날 점수로 자동 정산해요.',
      betFees: '이긴 쪽 게임비', betFixed: '금액 정하기', betFeesHint: '이긴 쪽 게임비를 진 쪽이 나눠서 대신 내요. 신발 대여비와 기타 금액은 각자 내요.', betFeesHintShoes: '이긴 쪽 게임비와 신발 대여비를 진 쪽이 나눠서 대신 내요. 기타 금액은 각자 내요.', getBack: '{0} 받기',
      certBtnShort: '인증서 만들기', drawBtn: '뽑기', drawTitle: '뽑기', drawPen: '벌칙', drawPerson: '사람', drawOrder: '순서', drawSpin: '돌리기', drawAgain: '다시 돌리기', drawShuffle: '순서 섞기',
      drawWho: '벌칙 받을 사람', drawLastHint: '오늘 꼴찌가 먼저 골라져 있어요', drawPool: '뽑을 사람', drawReady: '버튼을 눌러 돌려 보세요!', drawOrderHint: '이 순서대로 던져요',
      drawToCost: '정산 기타 금액에 추가', drawAddedBtn: '정산에 추가했어요', drawAdded: '{0} 님 부담으로 정산 기타 금액에 넣었어요', drawPickWho: '벌칙 받을 사람을 먼저 골라 주세요',
      drawList: '벌칙 목록', drawEditBtn: '편집', drawPenAdd: '벌칙 추가', drawPenPh: '벌칙 내용', drawPenHint: '금액을 넣은 벌칙은 뽑힌 뒤 정산 기타 금액으로 보낼 수 있어요.',
      drawNeedPen: '벌칙을 하나 이상 넣어 주세요', drawNeed2: '두 명 이상 골라 주세요',
      penDefaults: '음료 쏘기:10000|간식 쏘기:15000|다음 게임비 내기:3000|다음 게임 반대 손으로 투구:0|다음 게임 양손으로 투구:0|모두의 공 닦아 주기:0',
      betWhoOne: '{0} 님이', betWhoMany: '{0} 님이 각각', betWhoTeam: '{0} {1}명이 각각', betHintEx: '{0} 예시: ', betAbout: '약 {0}',
      betHintPool: '{0} {1} 더 내고, {2}명 모두 {3}씩 덜 내요', betHintOthers: '{0} {1} 더 내고, 이긴 {2}명이 {3}씩 덜 내요',
      betHintPoolGen: '지는 사람이 1인당 {0} 더 내고, 그 돈만큼 진 사람 포함 모두가 나눠서 덜 내요', betHintOthersGen: '지는 사람이 1인당 {0} 더 내고, 그 돈만큼 이긴 사람들만 나눠서 덜 내요',
      betHintNoAmt: '지는 사람 1인당 금액을 넣어 주세요',
      betLow: '꼴찌 부담', betTeam: '진 팀 부담', betPerGame: '게임마다', betDay: '총점으로', betDayShort: '총점', betAmount: '지는 사람 1인당', betHdcp: '핸디 포함', betScratch: '핸디 제외',
      betToPool: '내기 금액 빼고 나누기', betToOthers: '내기 금액 이긴 쪽 내주기', betNoRecord: '이 날짜에 점수 기록이 있어야 계산돼요', betNoTeam: '팀전 기록에서만 쓸 수 있어요',
      betNone: '아직 결과가 없어요. 점수를 입력하면 바로 계산돼요', betPool: '내기로 오간 돈', betShort: '내기', betRule: '내기', betLoser: '진 쪽',
      extraItem: '항목', extraWhoCol: '부담', extraSplitN: '{0}명 나눠서', pracIncl: '연습 {0}회 포함', modeMixed: '혼합 입력', currency: '금액 단위', curKRW: '원화', curUSD: '달러', curEUR: '유로', curJPY: '엔화', entryHint: '입력한 점수에 따라 아래 경기 결과가 바로 바뀌어요', teamShort: '{0}팀', editTeamName: '팀 이름 수정', editRecord: '수정', lockedHint: '지난 기록이에요. 수정 버튼을 눌러야 바꿀 수 있어요',
      lockedTap: '위의 수정 버튼을 눌러 주세요', periodAll: '전체', periodMonth: '이번 달', period3m: '3개월', periodYear: '올해',
      noStatsPeriod: '이 기간에는 경기 기록이 없어요', appInfo: '앱 정보', byPerson: '개인별', byTeam: '팀별', teamSettle: '팀별 정산', noTeam: '팀 없음', practice: '연습', firstPractice: '첫 경기는 연습',
      statsTitle: '통계', noStats: '아직 경기 기록이 없어요', high: '최고', low: '최저', over200: '200점 이상', hdcpAvg: '핸디 포함 평균',
      exportXlsx: '엑셀', confirmXlsx: '{0} 기록을 엑셀 파일로 저장할까요?', xlsxSaved: '엑셀 파일을 저장했어요', xlsxGames: '게임 기록', xlsxDays: '날짜별 요약', xlsxMembers: '회원별 통계', xlsxColsGames: '날짜|요일|이름|팀|게임|점수|핸디|합계|연습|입력 방식', xlsxColsDays: '날짜|요일|이름|팀|게임 수|점수 합계|평균|핸디 합계|총점|최고점|순위', xlsxColsMembers: '이름|기본 핸디|참가 일수|게임 수|평균|최고|최저|200점 이상|핸디 포함 평균', xlsxYes: '예', xlsxFinal: '최종 점수', xlsxFrame: '프레임', sessionsN: '{0}회 출전', byGame: '게임별', byFinal: '날짜별', trendGames: '점수 추이', trendFinal: '평균 추이', lastGames: '최근 {0}게임', lastDays: '최근 {0}회',
      gameOrder: '게임 순서별 평균', highShort: '최고 {0}', gUnit: '게임', allGames: '게임 기록', game: '게임', score: '점수',
      finalTable: '날짜별 기록', tapRowHint: '날짜를 누르면 그날 기록으로 이동해요', leaderboard: '멤버 순위', byAvg: '평균 기준',
      today: '오늘', recent: '최근 기록', noRecent: '아직 저장된 기록이 없어요', gamesPeople: '{0}게임 · {1}명',
      selectedDate: '선택한 날짜', participants: '참가 멤버', nPeople: '{0}명', rosterShow: '펼치기', rosterHide: '접기',
      paid: '입금', unpaidLeft: '미입금 {0}명', allPaid: '모두 입금',
      noMembers: '등록된 멤버가 없어요. 아래에서 바로 추가해 보세요.', newMemberPh: '새 멤버 이름', hdcp: '핸디', add: '추가',
      individual: '개인전', teamMatch: '팀전', teamCount: '팀 수', teamHint: '멤버 옆의 팀 버튼(A·B…)을 눌러 팀을 옮길 수 있어요.', teamEmpty: '아직 멤버가 없어요', teamName: '{0}팀',
      pickHint: '참가할 멤버를 선택하면\n사람별로 점수를 입력할 수 있어요.',
      finalMode: '최종결과 입력', frameMode: '프레임별 입력',
      gameN: '{0}게임', gameLbl: '게임', vertView: '세로보기', horizView: '가로보기', deleteGame: '{0}게임 삭제', confirmDelGame: '{0}게임 기록을 삭제할까요?',
      tapToInput: '점수판을 누르면 키패드가 열려요',
      frameRoll: '{0}프레임 · {1}구', splitBtn: '스플릿', gameDone: '게임 완료', next: '다음 사람', done: '완료', allDone: '모든 멤버의 게임이 끝났어요',
      results: '경기 결과', name: '이름', total: '총점', avg: '평균', scratch: '스크래치', team: '팀',
      teamResults: '팀 결과', win: '승리', draw: '무승부',
      backExit: '뒤로 버튼을 한 번 더 누르면 종료돼요', certBtn: '인증서 만들기', certPick: '어떤 인증서를 만들까요?', certPerfect: '퍼펙트게임', certHigh: '하이스코어', certWin: '우승',
      certSub_perfect: '300점, 열두 번 연속 스트라이크', certSub_high: '오늘의 최고 점수', certSub_win: '오늘의 1위', certHead: '{0} 인증서', certBack: '뒤로',
      certDate: '날짜', certWho: '대상자', certScore: '점수', certMates: '함께한 동료', certPlace: '볼링장', certTheme: '테마', certTheme_navy: '로열 네이비', certTheme_black: '블랙 골드', certTheme_wine: '버건디', certTheme_emerald: '에메랄드', certEvent: '대회명', certEventPh: '예: 제3회 친선 볼링대회', certPlacePh: '예: OO볼링장', optional: '(선택)', certMatesPh: '이름을 쉼표로 구분해 주세요',
      certPhotos: '사진 (최대 2장)', certGallery: '갤러리', certCamera: '사진 찍기', certRemove: '사진 빼기', certNameReq: '대상자 이름을 넣어 주세요',
      certBodyPerfect: '위 사람은 {0} 볼링 경기에서 퍼펙트게임을 달성하였기에 그 영예를 기리어 이 인증서를 드립니다.',
      certBodyHigh: '위 사람은 {0} 볼링 경기에서 {1}점의 하이스코어를 기록하였기에 그 실력을 인정하여 이 인증서를 드립니다.',
      certBodyWin: '위 사람은 {0} 볼링 경기에서 우승하였기에 그 영광을 기리어 이 인증서를 드립니다.',
      certBodyWinEvent: '위 사람은 {0} {1}에서 우승하였기에 그 영광을 기리어 이 인증서를 드립니다.',
      saveImage: '이미지 저장', share: '공유하기', autosave: '입력한 기록은 이 휴대폰에 자동 저장돼요',
      deleteRecord: '기록 삭제', confirmDelRecord: '{0}\n기록을 삭제할까요?',
      cancel: '취소', delete: '삭제', ok: '확인', save: '저장', close: '닫기',
      membersTitle: '회원 관리', addMember: '멤버 추가', memberName: '이름', defaultHdcp: '기본 핸디',
      memberCount: '총 {0}명', noMembersYet: '아직 등록된 멤버가 없어요.\n위에서 첫 멤버를 추가해 보세요.',
      statLine: '{0}게임 · 평균 {1} · 최고 {2}', noGames: '아직 경기 기록 없음',
      confirmDelMember: '{0} 님을 삭제할까요?\n지난 기록의 점수는 그대로 남아요.',
      nameRequired: '이름을 입력해 주세요', dupName: '이미 같은 이름의 멤버가 있어요', added: '{0} 님을 추가했어요',
      renderErr: '화면을 그리는 중 문제가 생겼어요. 이 화면을 캡처해서 알려 주세요', costTitle: '비용 정산', moneyMax: '최대 {0}까지 입력할 수 있어요', date: '날짜', gameFee: '경기비', perGame: '1게임당', shoeFee: '신발비', perPerson: '1인당',
      perPersonTitle: '인원별 정산', loadFromRecord: '기록에서 불러오기', noRecordForDate: '이 날짜에 저장된 경기 기록이 없어요',
      confirmReload: '현재 정산 목록을 경기 기록 기준으로 다시 불러올까요?', loaded: '경기 기록을 불러왔어요',
      costEmpty: '기록에서 불러오거나 아래 멤버를 눌러 추가하세요.', addPerson: '멤버 추가',
      games: '게임', shoes: '신발', shoesIncl: '신발 포함', amount: '금액', people: '인원', totalGames: '총 게임', grandTotal: '총 금액',
      settingsTitle: '설정', language: '언어', theme: '화면 모드',
      light: '라이트', dark: '다크', system: '시스템',
      adPrivacy: '광고 개인정보 설정', bkTitle: '기록을 백업해 두세요', bkText: '백업하지 않은 기록이 {0}일치 있어요. 기록은 이 휴대폰에만 있어서 앱을 지우거나 휴대폰을 잃어버리면 되살릴 수 없어요.',
      bkTip: '저장한 파일을 카카오톡 나에게 보내기나 드라이브에도 올려 두면 더 안전해요.', bkLast: '마지막 백업: {0}', bkNever: '아직 백업하지 않았어요', bkDirty: '그 뒤 바뀐 기록 {0}일치',
      data: '데이터 관리', dataNote: '모든 기록은 서버 없이 이 휴대폰에만 저장돼요. 휴대폰을 바꾸기 전에 백업 파일을 내보내 주세요.',
      exportData: '백업 파일 내보내기', saveBackup: '백업 저장', importData: '백업 파일 가져오기', resetData: '모든 데이터 삭제',
      imported: '백업을 불러왔어요', badFile: '올바른 백업 파일이 아니에요',
      confirmReset: '모든 멤버와 기록을 삭제할까요?\n되돌릴 수 없어요.', resetDone: '모든 데이터를 삭제했어요', exported: '백업 파일을 저장했어요',
      savedImg: '이미지를 저장했어요', shareFallback: '공유를 지원하지 않아 이미지로 저장했어요', longPress: '이미지를 길게 눌러 사진에 저장하세요',
      storageErr: '저장 공간이 부족해 저장하지 못했어요', scoreMax: '점수는 300점까지예요', frameStats: '프레임 분석', frameGamesN: '프레임 입력 {0}게임', frameStatsEmpty: '프레임별로 입력한 게임이 있으면 스트라이크·스페어·클린 게임 같은 분석이 여기에 보여요.', strikeRate: '스트라이크', spareRate: '스페어 처리', openPerGame: '게임당 오픈', openTotal: '오픈 {0}회', splitMade: '스플릿 처리', frameOnly: '프레임 입력만 · 연습 제외', kpTurnLabel: '키패드 순서', kpTurnGame: '한 사람씩', kpTurnFrame: '프레임마다 교대', kpTurnFrameHint: '한 프레임을 마치면 다음 사람으로 넘어가요', openShort: '오픈', splitShort: '스플릿', fee: '경기비 {0} · 신발비 {1}',
      cleanGames: '클린 게임', firstBall: '첫 투구 평균', firstBallSub: '프레임당 쓰러뜨린 핀',
      hcTitle: '핸디 자동 계산', hcBase: '기준 점수', hcPct: '비율 (%)', hcGames: '최근 게임 수', hcFormula: '핸디 = (기준 점수 − 최근 평균) × 비율 · 0~{0}', hcNote: '바꾼 핸디는 앞으로 추가하는 참가자부터 쓰여요. 이미 저장된 기록의 핸디는 그대로예요.', hcApply: '적용', hcApplyAll: '모두 적용', hcApplied: '{0}명의 핸디를 바꿨어요', hcNone: '바꿀 핸디가 없어요', hcConfirm: '{0}명의 핸디를 제안값으로 바꿀까요?', hcRow: '평균 {0} · {1}게임', hcNoGames: '기록 없음', hcSame: '같음',
      recTitle: '개인 기록 · 배지', recAll: '전체 기간 기준 · 연습 게임 제외', recBest: '개인 최고점', recBestDay: '하루 최고 합계', recOver: '{0}점 이상', recPerfect: '퍼펙트 게임', recPlus50: '평균 +50점', recPlus50Sub: '그때까지 평균 기준', recFirstOn: '첫 달성 {0}', recTurkey: '터키 게임', recStreak: '최다 연속 스트라이크 {0}', recClean: '클린 게임', recCleanSub: '{0}게임 중', recSplit: '스플릿 처리', recXXX: '10프레임 XXX', recFrameNote: '여기부터는 프레임 입력이 끝난 게임 기준', recGamesN: '{0}게임',
      todayRec: '오늘의 기록', dayRec: '이날의 기록', evPb: '개인 최고점 {0}', evFirst: '첫 {0}점 돌파', evPerfect: '퍼펙트 게임!', evBestDay: '하루 최고 합계 {0}', evPlus50: '평균보다 +{0}점', evTurkey: '터키', evBagger: '{0}배거', evClean: '클린 게임', evSplit: '스플릿 처리', evXXX: '10프레임 올 스트라이크',
      teamAuto: '평균으로 팀 자동 편성', teamAutoHint: '최근 평균 + 핸디로 팀 합계가 비슷하게 나눠요. 다시 누르면 다른 조합을 보여줘요.', teamAutoConfirm: '이미 입력한 점수가 있어요. 팀을 다시 나누면 팀전 결과가 바뀌어요. 계속할까요?', teamAutoDone: '게임당 예상 · {0}', teamAutoNeed: '참가자가 팀 수보다 많아야 해요',
      attTitle: '출석', attNote: '모임 {0}회 기준', attDays: '참석', attRate: '참석률', attLast: '최근 참석', attDaysAgo: '{0}일 전', attToday: '오늘', attNever: '–', attEmpty: '이 기간에는 모임 기록이 없어요',
      importAsk: '백업 파일을 어떻게 불러올까요?\n\n합치기: 지금 기록은 그대로 두고, 백업에만 있는 회원과 날짜를 더해요. 같은 날짜는 더 최근에 고친 기록을 남겨요.\n\n덮어쓰기: 지금 데이터를 모두 지우고 백업으로 바꿔요.', importMerge: '합치기', importReplace: '덮어쓰기', merged: '합쳤어요 · 회원 {0}명 · 기록 {1}일 추가 · {2}일 갱신', mergedNone: '새로 더할 기록이 없어요',
      infoTitle: '경기 메모', infoCenter: '볼링장', infoLane: '레인', infoOil: '오일 패턴', infoNote: '메모', infoCenterPh: '예: 행복볼링장', infoLanePh: '예: 7-8', infoOilPh: '예: 하우스 42ft', infoNotePh: '레인 상태, 느낀 점…', infoHint: '볼링장을 적어 두면 통계 탭에서 볼링장별 평균을 볼 수 있어요.',
      bcTitle: '볼링장별 평균', recSeries: '3게임 시리즈 최고', recSeriesSub: '{0} · G{1}–{2}', rec600: '600 시리즈',
      savedTo: '저장했어요 · 다운로드 › BowlingSecretary › {0}', saveFail: '저장하지 못했어요',
      moveTitle: '앱이 새 버전으로 바뀌어요', moveText: '다음 업데이트부터 기록을 앱 안에 따로 저장해요. 업데이트 뒤 기록이 비어 보이면 백업 파일을 불러오면 돼요. 지금 백업을 저장해 두세요.', moveLater: '나중에',
      welcomeTitle: '이전에 쓰던 기록이 있나요?', welcomeText: '이 앱은 기록을 앱 안에 따로 저장해요. 이전 앱에서 저장한 백업 파일을 불러오면 그대로 이어서 쓸 수 있어요.', welcomeNoBackup: '백업이 없으면: Chrome에서 아래 주소를 열고 설정 → 백업 저장을 누른 뒤, 그 파일을 여기서 불러오세요.', welcomeOpenWeb: '웹에서 열기', welcomeSkip: '처음 사용해요',
    },
    en: {
      tabRecord: 'Scores', tabMembers: 'Members', tabCost: 'Settle', tabStats: 'Stats', tabSettings: 'Settings',
      allPlayers: 'All', extraCosts: 'Extra costs', extraAdd: 'Add item', extraEmpty: 'Add extras such as drinks or snacks.', extraLabelPh: 'Drinks, snacks…',
      extraSplit: 'Split', extraOne: 'One person', extraSplitHint: '{0} people pay {1} each', extraOneHint: '{0} pays the full {1}',
      extraPickOne: 'Choose who pays', extraNoOne: 'No one is included in the settlement', extraNeedOne: 'Pick at least one person', extraShort: 'Extra',
      betTitle: 'Side bets', betAdd: 'Add bet', betEmpty: 'Set a bet such as "last place pays" and it is settled from the day\'s scores.', betEmptyTeam: 'Set a bet such as "losing team pays" and it is settled from the day\'s scores.',
      betFees: "Winners' game fees", betFixed: 'Set amount', betFeesHint: "The losers split the winners' game fees. Shoe rental and extras stay with each person.", betFeesHintShoes: "The losers split the winners' game fees and shoe rental. Extras stay with each person.", getBack: 'Gets {0} back',
      certBtnShort: 'Certificate', drawBtn: 'Draw', drawTitle: 'Draw', drawPen: 'Penalty', drawPerson: 'Person', drawOrder: 'Order', drawSpin: 'Spin', drawAgain: 'Spin again', drawShuffle: 'Shuffle',
      drawWho: 'Who gets the penalty', drawLastHint: "Today's last place is picked first", drawPool: 'Draw from', drawReady: 'Tap the button to spin!', drawOrderHint: 'Bowl in this order',
      drawToCost: 'Add to settle extras', drawAddedBtn: 'Added to settle', drawAdded: 'Added to settle extras, paid by {0}', drawPickWho: 'Pick who gets the penalty first',
      drawList: 'Penalties', drawEditBtn: 'Edit', drawPenAdd: 'Add penalty', drawPenPh: 'Penalty', drawPenHint: 'A penalty with an amount can be sent to settle extras once drawn.',
      drawNeedPen: 'Add at least one penalty', drawNeed2: 'Pick at least two people',
      penDefaults: 'Buy drinks:10000|Buy snacks:15000|Pay for the next game:3000|Next game with your other hand:0|Next game two-handed:0|Wipe everyone\'s balls:0',
      betWhoOne: '{0} pays', betWhoMany: '{0} each pay', betWhoTeam: '{0} ({1}) each pay', betHintEx: 'e.g. {0}: ', betAbout: 'about {0}',
      betHintPool: '{0} {1} more; all {2} pay {3} less each', betHintOthers: '{0} {1} more; the {2} winners pay {3} less each',
      betHintPoolGen: 'Each loser pays {0} more, and everyone, losers included, shares it as a discount', betHintOthersGen: 'Each loser pays {0} more, and only the winners share it as a discount',
      betHintNoAmt: 'Enter what each loser pays',
      betLow: 'Last place', betTeam: 'Losing team', betPerGame: 'Each game', betDay: 'Day total', betDayShort: 'Total', betAmount: 'Each loser pays', betHdcp: 'With hdcp', betScratch: 'scratch',
      betToPool: 'Everyone pays less', betToOthers: 'Winners pay less', betNoRecord: 'Needs scores recorded on this date', betNoTeam: 'Only for team records',
      betNone: 'No result yet. It updates as scores are entered', betPool: 'Moved by bets', betShort: 'Bet', betRule: 'Bet', betLoser: 'Lost',
      extraItem: 'Item', extraWhoCol: 'Paid by', extraSplitN: 'Split by {0}', pracIncl: 'incl. {0} practice', modeMixed: 'Mixed input', currency: 'Currency', curKRW: 'KRW ₩', curUSD: 'USD $', curEUR: 'EUR €', curJPY: 'JPY ¥', entryHint: 'Results below update as you enter scores', teamShort: '{0}', editTeamName: 'Rename team', editRecord: 'Edit', lockedHint: 'This is a past record — tap Edit to change it',
      lockedTap: 'Tap Edit above to change it', periodAll: 'All', periodMonth: 'This month', period3m: '3 months', periodYear: 'This year',
      noStatsPeriod: 'No games in this period', appInfo: 'About', byPerson: 'Per person', byTeam: 'Per team', teamSettle: 'Per team', noTeam: 'No team', practice: 'Practice', firstPractice: '1st game is practice',
      statsTitle: 'Statistics', noStats: 'No games recorded yet', high: 'High', low: 'Low', over200: '200+ games', hdcpAvg: 'Avg with HDCP',
      exportXlsx: 'Excel', confirmXlsx: 'Save the records for {0} as an Excel file?', xlsxSaved: 'Excel file saved', xlsxGames: 'Games', xlsxDays: 'By date', xlsxMembers: 'By member', xlsxColsGames: 'Date|Day|Name|Team|Game|Score|HDCP|Total|Practice|Input', xlsxColsDays: 'Date|Day|Name|Team|Games|Scratch|Average|HDCP total|Total|High|Rank', xlsxColsMembers: 'Name|HDCP|Days|Games|Average|High|Low|200+|Avg incl. HDCP', xlsxYes: 'Yes', xlsxFinal: 'Final', xlsxFrame: 'Frame', sessionsN: '{0} sessions', byGame: 'By game', byFinal: 'By date', trendGames: 'Score trend', trendFinal: 'Average trend', lastGames: 'Last {0} games', lastDays: 'Last {0} days',
      gameOrder: 'Average by game order', highShort: 'High {0}', gUnit: 'g', allGames: 'Game log', game: 'Game', score: 'Score',
      finalTable: 'Results by date', tapRowHint: 'Tap a date to open that day\'s scores', leaderboard: 'Member ranking', byAvg: 'by average',
      today: 'Today', recent: 'Recent', noRecent: 'No saved records yet', gamesPeople: '{0} games · {1}',
      selectedDate: 'Selected date', participants: 'Players', nPeople: '{0} players', rosterShow: 'Show', rosterHide: 'Hide',
      paid: 'Paid', unpaidLeft: 'Unpaid: {0}', allPaid: 'All paid',
      noMembers: 'No members yet. Add one right below.', newMemberPh: 'Name', hdcp: 'HDCP', add: 'Add',
      individual: 'Singles', teamMatch: 'Teams', teamCount: 'Teams', teamHint: 'Tap a team letter next to a player to move them.', teamEmpty: 'No players yet', teamName: 'Team {0}',
      pickHint: 'Select the players\nto start entering scores.',
      finalMode: 'Final Score', frameMode: 'By Frame',
      gameN: 'Game {0}', gameLbl: 'Game', vertView: 'Vertical', horizView: 'Horizontal', deleteGame: 'Delete game {0}', confirmDelGame: 'Delete game {0}?',
      tapToInput: 'Tap a score sheet to open the keypad',
      frameRoll: 'Frame {0} · Ball {1}', splitBtn: 'Split', gameDone: 'Game complete', next: 'Next', done: 'Done', allDone: 'Everyone has finished the game',
      results: 'Results', name: 'Name', total: 'Total', avg: 'Avg', scratch: 'Scratch', team: 'Team',
      teamResults: 'Team results', win: 'Win', draw: 'Draw',
      backExit: 'Press back again to exit', certBtn: 'Make a certificate', certPick: 'Which certificate would you like?', certPerfect: 'Perfect Game', certHigh: 'High Score', certWin: 'Champion',
      certSub_perfect: '300 — twelve strikes in a row', certSub_high: 'Best game of the day', certSub_win: 'Top of the day', certHead: '{0}', certBack: 'Back',
      certDate: 'Date', certWho: 'Awarded to', certScore: 'Score', certMates: 'Bowled with', certPlace: 'Bowling alley', certTheme: 'Theme', certTheme_navy: 'Royal Navy', certTheme_black: 'Black Gold', certTheme_wine: 'Burgundy', certTheme_emerald: 'Emerald', certEvent: 'Event', certEventPh: 'e.g. Autumn Cup', certPlacePh: 'e.g. Sunset Lanes', optional: '(optional)', certMatesPh: 'Names, separated by commas',
      certPhotos: 'Photos (up to 2)', certGallery: 'Gallery', certCamera: 'Camera', certRemove: 'Remove photo', certNameReq: 'Enter a name',
      certBodyPerfect: 'For bowling a perfect game on {0}.',
      certBodyHigh: 'For rolling an outstanding high score of {1} on {0}.',
      certBodyWin: 'For winning the day on {0}.',
      certBodyWinEvent: 'For winning {1} on {0}.',
      saveImage: 'Save image', share: 'Share', autosave: 'Scores are saved automatically on this phone',
      deleteRecord: 'Delete record', confirmDelRecord: 'Delete the record for\n{0}?',
      cancel: 'Cancel', delete: 'Delete', ok: 'OK', save: 'Save', close: 'Close',
      membersTitle: 'Members', addMember: 'Add member', memberName: 'Name', defaultHdcp: 'Handicap',
      memberCount: '{0} total', noMembersYet: 'No members yet.\nAdd your first member above.',
      statLine: '{0} games · avg {1} · high {2}', noGames: 'No games yet',
      confirmDelMember: 'Delete {0}?\nPast scores will be kept.',
      nameRequired: 'Please enter a name', dupName: 'A member with that name already exists', added: '{0} added',
      renderErr: 'Something went wrong drawing this screen. Please send a screenshot of it', costTitle: 'Settle up', moneyMax: 'Up to {0}', date: 'Date', gameFee: 'Game fee', perGame: 'per game', shoeFee: 'Shoe rental', perPerson: 'per person',
      perPersonTitle: 'Per person', loadFromRecord: 'Load from scores', noRecordForDate: 'No scores saved for this date',
      confirmReload: 'Reload the list from this date\'s scores?', loaded: 'Loaded from scores',
      costEmpty: 'Load from scores, or tap a member below to add.', addPerson: 'Add member',
      games: 'Games', shoes: 'Shoes', shoesIncl: 'Shoes', amount: 'Amount', people: 'People', totalGames: 'Games', grandTotal: 'Total',
      settingsTitle: 'Settings', language: 'Language', theme: 'Appearance',
      light: 'Light', dark: 'Dark', system: 'System',
      adPrivacy: 'Ad privacy settings', bkTitle: 'Back up your records', bkText: 'Days not backed up yet: {0}. Records live only on this phone, so they are gone if you uninstall the app or lose the phone.',
      bkTip: 'For extra safety, also keep a copy of the file in cloud storage or email.', bkLast: 'Last backup: {0}', bkNever: 'Not backed up yet', bkDirty: 'days changed since: {0}',
      data: 'Data', dataNote: 'All records stay on this phone only — there is no server. Export a backup before switching phones.',
      exportData: 'Export backup', saveBackup: 'Save backup', importData: 'Import backup', resetData: 'Erase all data',
      imported: 'Backup imported', badFile: 'Not a valid backup file',
      confirmReset: 'Delete all members and records?\nThis cannot be undone.', resetDone: 'All data erased', exported: 'Backup saved',
      savedImg: 'Image saved', shareFallback: 'Sharing isn\'t supported, so the image was saved', longPress: 'Long-press the image to save it to Photos',
      storageErr: 'Storage is full — could not save', scoreMax: 'Scores go up to 300', frameStats: 'Frame analysis', frameGamesN: 'Frame games: {0}', frameStatsEmpty: 'Enter games frame by frame to see strikes, spares, clean games and more here.', strikeRate: 'Strikes', spareRate: 'Spares', openPerGame: 'Opens per game', openTotal: '{0} opens', splitMade: 'Splits made', frameOnly: 'Frame entries · no practice', kpTurnLabel: 'Keypad order', kpTurnGame: 'One bowler', kpTurnFrame: 'Each frame', kpTurnFrameHint: 'Moves to the next bowler after each frame', openShort: 'Opens', splitShort: 'Splits', fee: 'Game {0} · Shoes {1}',
      cleanGames: 'Clean games', firstBall: 'First-ball avg', firstBallSub: 'pins per frame',
      hcTitle: 'Auto handicap', hcBase: 'Base score', hcPct: 'Percent', hcGames: 'Recent games', hcFormula: 'Handicap = (base − recent average) × percent · 0–{0}', hcNote: 'New handicaps apply to players added from now on. Saved records keep theirs.', hcApply: 'Apply', hcApplyAll: 'Apply all', hcApplied: 'Updated {0} handicap(s)', hcNone: 'Nothing to change', hcConfirm: 'Change {0} handicap(s) to the suggested values?', hcRow: 'Avg {0} · {1} g', hcNoGames: 'No games', hcSame: 'Same',
      recTitle: 'Records & badges', recAll: 'All time · practice games left out', recBest: 'High game', recBestDay: 'Best day total', recOver: '{0}+ games', recPerfect: 'Perfect games', recPlus50: 'Avg +50', recPlus50Sub: 'vs. average so far', recFirstOn: 'First {0}', recTurkey: 'Turkey games', recStreak: 'Best streak {0}', recClean: 'Clean games', recCleanSub: 'of {0} games', recSplit: 'Splits made', recXXX: '10th-frame XXX', recFrameNote: 'From here: finished frame-by-frame games', recGamesN: '{0} g',
      todayRec: "Today's records", dayRec: "Day's records", evPb: 'New high game {0}', evFirst: 'First {0}+ game', evPerfect: 'Perfect game!', evBestDay: 'Best day total {0}', evPlus50: '+{0} over average', evTurkey: 'Turkey', evBagger: '{0}-bagger', evClean: 'Clean game', evSplit: 'Split converted', evXXX: 'Strike-out in the 10th',
      teamAuto: 'Balance teams by average', teamAutoHint: 'Splits players so team totals (recent average + handicap) come out even. Tap again for another mix.', teamAutoConfirm: 'Scores are already entered. New teams change the team results. Continue?', teamAutoDone: 'Expected per game · {0}', teamAutoNeed: 'Need more players than teams',
      attTitle: 'Attendance', attNote: '{0} meetups', attDays: 'Days', attRate: 'Rate', attLast: 'Last seen', attDaysAgo: '{0}d ago', attToday: 'Today', attNever: '–', attEmpty: 'No meetups in this period',
      importAsk: 'How should this backup be loaded?\n\nMerge: keeps your records and adds members and dates only in the backup. On the same date the more recently edited record stays.\n\nReplace: deletes current data and uses the backup.', importMerge: 'Merge', importReplace: 'Replace', merged: 'Merged · {0} members · {1} days added · {2} updated', mergedNone: 'Nothing new to add',
      infoTitle: 'Session notes', infoCenter: 'Center', infoLane: 'Lanes', infoOil: 'Oil pattern', infoNote: 'Notes', infoCenterPh: 'e.g. Sunset Lanes', infoLanePh: 'e.g. 7-8', infoOilPh: 'e.g. House 42ft', infoNotePh: 'Lane conditions, thoughts…', infoHint: 'Note the center to see your averages by center on the stats tab.',
      bcTitle: 'By center', recSeries: 'Best 3-game series', recSeriesSub: '{0} · G{1}–{2}', rec600: '600 series',
      savedTo: 'Saved · Download › BowlingSecretary › {0}', saveFail: 'Could not save the file',
      moveTitle: 'The app is changing', moveText: 'From the next update the app keeps its records inside itself. If your records look empty after updating, import a backup file. Save a backup now.', moveLater: 'Later',
      welcomeTitle: 'Records from before?', welcomeText: 'This app keeps its records inside itself. Import a backup file saved in the earlier app to carry on where you left off.', welcomeNoBackup: 'No backup? Open the address below in Chrome, tap Settings → Save backup, then import that file here.', welcomeOpenWeb: 'Open on the web', welcomeSkip: "I'm new here",
    },
  };
  const WD = { ko: ['일', '월', '화', '수', '목', '금', '토'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ───────── Storage ───────── */
  // Everything read from storage or an imported backup is untrusted: rebuild it field by field, keeping only
  // well-formed ids, dates, numbers and strings, so nothing unexpected can reach the HTML templates.
  const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  // Ids become object keys (game entries, the backup merge's id map), so names every object already has
  // (__proto__, constructor, toString…) are refused: a crafted backup could otherwise change Object.prototype.
  const isId = (v) => typeof v === 'string' && ID_RE.test(v) && !(v in Object.prototype);
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const clampInt = (v, lo, hi, dflt = 0) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
  const money = (v, dflt) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.min(1e9, Math.round(n * 100) / 100) : dflt; };
  // Money limits in won (other currencies scale by CUR_RATE): game/shoe fee per item, and an extra (drinks, food…).
  const MONEY_MAX = { fee: 100000, extra: 5000000 };
  // Rough value of each currency against the won, used to convert amounts when the currency is switched.
  const CUR_RATE = { KRW: 1, USD: 0.001, EUR: 0.001, JPY: 0.1 };
  const capMoney = (v, kind) => Math.min(MONEY_MAX[kind], money(v, 0));
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const entries = (o) => (isObj(o) ? Object.keys(o).map((k) => [k, o[k]]) : []);
  const INFO_KEYS = ['center', 'lane', 'oil', 'note'];
  const INFO_MAX = { center: 30, lane: 12, oil: 30, note: 200 };
  function cleanSession(date, x) {
    const teamCount = clampInt(x.teamCount, 2, 4, 2);
    const players = (Array.isArray(x.players) ? x.players : []).filter((q) => isObj(q) && isId(q.id))
      .map((q) => ({ id: q.id, name: str(q.name, 40), hdcp: clampInt(q.hdcp, 0, HDCP_MAX), team: clampInt(q.team, 0, teamCount - 1) }));
    // Day notes: bowling centre, lanes, oil pattern, free memo (each optional)
    const info = {};
    if (isObj(x.info)) INFO_KEYS.forEach((k) => { const v = str(x.info[k], INFO_MAX[k]); if (v) info[k] = v; });
    const games = (Array.isArray(x.games) ? x.games : []).slice(0, 50).filter(isObj).map((g) => {
      const ent = {};
      entries(g.entries).forEach(([id, e]) => {
        if (!isId(id) || !isObj(e)) return;
        const score = e.score === null || e.score === undefined || e.score === '' ? null : clampInt(e.score, 0, 300, null);
        const rolls = (Array.isArray(e.rolls) ? e.rolls : []).slice(0, 21).map((r) => clampInt(r, 0, 10));
        ent[id] = { score, rolls };
        // splits: indexes into rolls of first balls marked as a split (shown in red)
        const splits = (Array.isArray(e.splits) ? e.splits : []).map((i) => clampInt(i, 0, 20, -1))
          .filter((i, k, a) => i >= 0 && i < rolls.length && a.indexOf(i) === k && splitOk(rolls, i)).sort((a, b) => a - b);
        if (splits.length) ent[id].splits = splits;
      });
      return { mode: g.mode === 'frame' ? 'frame' : 'final', entries: ent };
    });
    if (!games.length) games.push({ mode: 'final', entries: {} });
    return {
      date, teamMode: !!x.teamMode, teamCount, firstPractice: !!x.firstPractice,
      teamNames: (Array.isArray(x.teamNames) ? x.teamNames : []).slice(0, 4).map((n) => str(n, 12)),
      players, games, active: clampInt(x.active, 0, games.length - 1), updatedAt: clampInt(x.updatedAt, 0, 1e15),
      ...(Object.keys(info).length ? { info } : {}),
    };
  }
  function cleanCost(date, x) {
    return {
      date, gameFee: capMoney(x.gameFee, 'fee'), shoeFee: capMoney(x.shoeFee, 'fee'),
      rows: (Array.isArray(x.rows) ? x.rows : []).filter((r) => isObj(r) && isId(r.id))
        .map((r) => ({ id: r.id, name: str(r.name, 40), on: r.on !== false, games: clampInt(r.games, 0, 99), shoes: !!r.shoes, ...(r.paid === true ? { paid: true } : {}) })),
      extras: (Array.isArray(x.extras) ? x.extras : []).slice(0, 30).filter((e) => isObj(e) && isId(e.id))
        .map((e) => ({ id: e.id, label: str(e.label, 20), amount: capMoney(e.amount, 'extra'), mode: e.mode === 'one' ? 'one' : 'split',
          who: (Array.isArray(e.who) ? e.who : []).filter((id) => typeof id === 'string' && isId(id)).slice(0, 60) })),
      ...(Array.isArray(x.bets) && x.bets.length ? { bets: x.bets.slice(0, 10).filter((b) => isObj(b) && isId(b.id))
        .map((b) => ({ id: b.id, kind: b.kind === 'team' ? 'team' : 'low', basis: b.basis === 'day' ? 'day' : 'game', amount: capMoney(b.amount, 'fee'),
          hdcp: b.hdcp !== false, to: b.to === 'others' ? 'others' : 'pool', ...(b.what === 'fees' ? { what: 'fees' } : {}), ...(b.shoes === true ? { shoes: true } : {}) })) } : {}),
    };
  }
  function normalize(d) {
    d = isObj(d) ? d : {};
    const ko = (navigator.language || 'ko').toLowerCase().startsWith('ko');
    const st = isObj(d.settings) ? d.settings : {}, fee = isObj(d.feeDefaults) ? d.feeDefaults : {};
    const sessions = {}, costs = {};
    entries(d.sessions).forEach(([k, x]) => { if (DATE_RE.test(k) && isObj(x)) sessions[k] = cleanSession(k, x); });
    entries(d.costs).forEach(([k, x]) => { if (DATE_RE.test(k) && isObj(x)) costs[k] = cleanCost(k, x); });
    return {
      members: (Array.isArray(d.members) ? d.members : []).filter((m) => isObj(m) && isId(m.id) && str(m.name, 40))
        .map((m) => ({ id: m.id, name: str(m.name, 40), handicap: clampInt(m.handicap, 0, HDCP_MAX) })),
      sessions, costs,
      settings: { lang: ['ko', 'en'].includes(st.lang) ? st.lang : ko ? 'ko' : 'en', theme: ['light', 'dark', 'system'].includes(st.theme) ? st.theme : 'system',
        ...(['KRW', 'USD', 'EUR', 'JPY'].includes(st.currency) ? { currency: st.currency } : {}),
        ...(st.resultsVert === true ? { resultsVert: true } : {}),
        ...(st.kpTurn === 'frame' ? { kpTurn: 'frame' } : {}),
        ...(isObj(st.hdcpCalc) ? { hdcpCalc: { base: clampInt(st.hdcpCalc.base, 0, 300, 200), pct: clampInt(st.hdcpCalc.pct, 0, 100, 80), games: clampInt(st.hdcpCalc.games, 1, 200, 20) } } : {}) },
      feeDefaults: { gameFee: Math.min(MONEY_MAX.fee, money(fee.gameFee, 3000)), shoeFee: Math.min(MONEY_MAX.fee, money(fee.shoeFee, 1500)) },
      // Penalty list for the draw (only once the user edits it; otherwise the built-in list is shown)
      ...(Array.isArray(d.penalties) ? { penalties: d.penalties.slice(0, 20).filter((p) => isObj(p) && isId(p.id))
        .map((p) => ({ id: p.id, label: str(p.label, 20), amount: capMoney(p.amount, 'extra') })) } : {}),
    };
  }
  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(STORE_KEY))); } catch (e) { return normalize(null); }
  }
  let db = load();
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch (e) { toast(t('storageErr')); }
  }

  const lang = () => (I18N[db.settings.lang] ? db.settings.lang : 'ko');
  const brandName = () => BRAND[lang()].join('');
  const brandHTML = () => `${BRAND[lang()][0]}<em>${BRAND[lang()][1]}</em>`;
  function t(k, ...args) {
    let s = I18N[lang()][k] ?? I18N.ko[k] ?? k;
    args.forEach((v, i) => { s = s.replace(`{${i}}`, v); });
    return s;
  }

  /* ───────── UI state ───────── */
  const now = new Date();
  const ui = {
    tab: 'record',
    date: ymd(now),
    calY: now.getFullYear(),
    calM: now.getMonth(),
    calOpen: false,    // month calendar expanded
    kp: null,          // { pid } while the frame keypad is open
    roster: null,      // { date, open }: participants card expanded or folded to a summary for that date
    statOpen: { order: true, all: true, rec: true, att: true }, // foldable cards that are open: stats 'order' / 'all' / 'rec' / 'att'; members 'hc' and record 'info' (folded until opened)
    kpScroll: false,
    editId: null,      // member being edited
    statId: null,      // member shown on the stats tab
    statView: 'game',  // 'game' | 'final'
    statPeriod: 'all', // 'all' | 'month' | '3m' | 'year'
    unlocked: null,    // past date the user unlocked for editing
    editTeam: null,    // team index whose name is being edited
    costView: 'person', // cost tab in team matches: 'person' | 'team'
    entryTeam: 'all',  // score-entry filter in team matches: 'all' or a team index
    busy: false,
    draft: null,       // unsaved empty session for the selected date
    cdraft: null,      // unsaved cost sheet for the selected date
  };

  /* ───────── Icons ───────── */
  const P = {
    pin: '<path d="M12 2.2c1.6 0 2.3 1.3 2.3 2.7 0 1.4-.9 2.2-.9 3.1 0 .9 2.5 2.9 2.5 6.5 0 3-1.1 5.5-1.7 7.3H9.8c-.6-1.8-1.7-4.3-1.7-7.3 0-3.6 2.5-5.6 2.5-6.5 0-.9-.9-1.7-.9-3.1 0-1.4.7-2.7 2.3-2.7z"/><path d="M10.5 6.1h3"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    frames: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M7 6v12M12 6v12M17 6v12"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v2M12 20.5v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1.5 12h2M20.5 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    auto: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    left: '<path d="M15 18l-6-6 6-6"/>',
    right: '<path d="M9 18l6-6-6-6"/>',
    crown: '<path d="M3 9.6l5.2 4.4L12 5.6l3.8 8.4L21 9.6V16H3z"/><path d="M3 16.2q9 2.6 18 0V19q-9 2.6-18 0z"/><circle cx="3" cy="7.9" r="1.3"/><circle cx="12" cy="3.9" r="1.4"/><circle cx="21" cy="7.9" r="1.3"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10z"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    back: '<path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><path d="M18 9l-6 6M12 9l6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/>',
    db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    shoe: '<path d="M2.5 17.5V9.5l3.5-1 2 2.5 3-1.5 3 3.5 5.3 1.4a2 2 0 0 1 1.5 1.9v1.7z"/><path d="M2.5 20.5h19"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    chart: '<path d="M3 20h18"/><path d="M6 16v-5M11 16V6M16 16v-8M21 16v-3" stroke-width="2.4"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    up: '<path d="M18 15l-6-6-6 6"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="16" cy="16" r="1.2"/>',
    shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    mapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  };
  // The winner's crown in colour (three points with balls, a band with gems), shared by the app (SVG) and the
  // share images (canvas, drawCrown) so both look the same. Coordinates are in a 24×24 box.
  const CROWN = [
    { d: 'M3 9.6L8.2 14 12 5.6 15.8 14 21 9.6V17H3Z', fill: '#f8c515', stroke: '#efa20a', w: 1.2 },
    { d: 'M2.6 15.7Q12 18.4 21.4 15.7V19.7Q12 22.4 2.6 19.7Z', fill: '#f59b0b' },
    ...[[3, 8.1, 1.75], [12, 4.1, 1.95], [21, 8.1, 1.75]].map(([cx, cy, r]) => ({ c: [cx, cy, r], fill: '#ffd51f', stroke: '#efa20a', w: 0.9 })),
    ...[[7.2, 18.7, 1.15], [12, 19.4, 1.35], [16.8, 18.7, 1.15]].map(([cx, cy, r]) => ({ c: [cx, cy, r], fill: '#ffe24d', stroke: '#f6b70c', w: 0.6 })),
  ];
  const crownArt = () => `<svg class="ic crown-art" viewBox="0 0 24 24" aria-hidden="true">${CROWN.map((p) => {
    const paint = `fill="${p.fill}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.w}" stroke-linejoin="round"` : ''}`;
    return p.d ? `<path d="${p.d}" ${paint}/>` : `<circle cx="${p.c[0]}" cy="${p.c[1]}" r="${p.c[2]}" ${paint}/>`;
  }).join('')}</svg>`;
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

  /* ───────── Formatting ───────── */
  function dateLong(k) {
    const d = parseYmd(k), w = WD[lang()][d.getDay()];
    return lang() === 'ko'
      ? `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${w})`
      : `${w}, ${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }
  // "11월 6일 (금)" / "Fri, Nov 6"; the year is added only when it isn't this year.
  function dateMid(k) {
    const d = parseYmd(k), w = WD[lang()][d.getDay()], y = d.getFullYear() !== new Date().getFullYear();
    return lang() === 'ko'
      ? `${y ? `${d.getFullYear()}년 ` : ''}${d.getMonth() + 1}월 ${d.getDate()}일 (${w})`
      : `${w}, ${MON[d.getMonth()]} ${d.getDate()}${y ? `, ${d.getFullYear()}` : ''}`;
  }
  function dateShort(k) {
    const d = parseYmd(k);
    return { main: `${d.getMonth() + 1}.${pad(d.getDate())}`, wd: WD[lang()][d.getDay()] };
  }
  const monthLabel = (y, m) => (lang() === 'ko' ? `${y}년 ${m + 1}월` : `${MON[m]} ${y}`);
  // Currency for the settle tab: chosen there (원화/달러/유로), otherwise won in Korean and dollars in English.
  // Won is whole numbers; dollars and euros allow cents.
  const CURRENCIES = ['KRW', 'USD', 'EUR', 'JPY'];
  const CUR_SYM = { KRW: '₩', USD: '$', EUR: '€', JPY: '¥' };
  const currency = () => (CURRENCIES.includes(db.settings.currency) ? db.settings.currency : lang() === 'ko' ? 'KRW' : 'USD');
  const hasCents = () => currency() !== 'KRW' && currency() !== 'JPY'; // won and yen are whole numbers
  const roundCur = (n, c) => (c === 'KRW' || c === 'JPY' ? Math.round(n) : Math.round(n * 100) / 100);
  // Largest amount an input takes in the current currency: 100,000원 / $100 / €100 / ¥10,000 for fees, 5,000,000원 / $5,000 / ¥500,000 for an extra.
  const moneyMax = (kind) => roundCur(MONEY_MAX[kind] * CUR_RATE[currency()], currency());
  // "12,345" / "12,345.5" — digits grouped by 3; up to 2 decimals for dollars/euros.
  const groupNum = (n) => (hasCents()
    ? (n || 0).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n || 0) ? 0 : 2, maximumFractionDigits: 2 })
    : Math.round(n || 0).toLocaleString('en-US'));
  function fmtMoney(n) {
    const c = currency();
    if (lang() === 'ko' && c === 'KRW') return `${groupNum(n)}원`;
    return `${CUR_SYM[c]}${groupNum(n)}`;
  }
  function moneyInput(k, v, inp = 'fee', id = '') {
    const c = currency();
    const input = `<input type="text" inputmode="${hasCents() ? 'decimal' : 'numeric'}" autocomplete="off" data-inp="${inp}" data-k="${k}"${id ? ` data-id="${esc(id)}"` : ''} value="${esc(v ? groupNum(v) : '')}" placeholder="0">`;
    if (lang() === 'ko' && c === 'KRW') return `<div class="money">${input}<em>원</em></div>`; // yen uses ¥ in Korean too
    return `<div class="money"><em>${CUR_SYM[c]}</em>${input}</div>`;
  }

  /* ───────── Bowling scoring ───────── */
  // Where the next ball goes: frame index, ball within frame, pins standing, and whether it is thrown at a full
  // rack (fresh: X is possible) or at what the previous ball left (/ is possible — even after a first-ball miss).
  function frameState(rolls) {
    let i = 0;
    for (let f = 0; f < 9; f++) {
      if (i >= rolls.length) return { frame: f, ball: 0, standing: 10, fresh: true, done: false };
      if (rolls[i] === 10) { i++; continue; }
      if (i + 1 >= rolls.length) return { frame: f, ball: 1, standing: 10 - rolls[i], fresh: false, done: false };
      i += 2;
    }
    const r = rolls.slice(i), n = r.length;
    if (n === 0) return { frame: 9, ball: 0, standing: 10, fresh: true, done: false };
    if (n === 1) return { frame: 9, ball: 1, standing: r[0] === 10 ? 10 : 10 - r[0], fresh: r[0] === 10, done: false };
    if (n === 2) {
      if (r[0] === 10) return { frame: 9, ball: 2, standing: r[1] === 10 ? 10 : 10 - r[1], fresh: r[1] === 10, done: false };
      if (r[0] + r[1] === 10) return { frame: 9, ball: 2, standing: 10, fresh: true, done: false };
    }
    return { frame: 9, ball: n, standing: 0, fresh: false, done: true };
  }
  // A split can only be marked on a ball thrown at a full rack that knocked down 1–8 pins.
  // (a function declaration: normalize() uses it while the stored data loads, before this line runs)
  function splitOk(rolls, i) { return rolls[i] >= 1 && rolls[i] <= 8 && frameState(rolls.slice(0, i)).fresh; }
  // The ball the split button acts on: the last ball, or the first ball of a frame whose second ball is already in.
  function splitTarget(rolls) {
    const n = rolls.length;
    if (!n) return -1;
    if (splitOk(rolls, n - 1)) return n - 1;
    if (n >= 2 && !frameState(rolls.slice(0, n - 1)).fresh && splitOk(rolls, n - 2)) return n - 2;
    return -1;
  }
  function splitFrames(rolls) {
    const fr = []; let i = 0;
    for (let f = 0; f < 9; f++) {
      if (i >= rolls.length) { fr.push([]); continue; }
      if (rolls[i] === 10) { fr.push([10]); i++; } else { fr.push(rolls.slice(i, i + 2)); i += 2; }
    }
    fr.push(rolls.slice(i, i + 3));
    return fr;
  }
  // Running totals per frame; null once a frame can't be scored yet.
  function cumScores(rolls) {
    const out = []; let i = 0, total = 0, ok = true;
    for (let f = 0; f < 10; f++) {
      const a = rolls[i], b = rolls[i + 1], c = rolls[i + 2];
      let s = null;
      if (ok && a !== undefined) {
        if (f < 9) {
          if (a === 10) { if (b !== undefined && c !== undefined) s = 10 + b + c; i += 1; }
          else if (b !== undefined) { if (a + b === 10) { if (c !== undefined) s = 10 + c; } else s = a + b; i += 2; }
        } else if (a === 10 || (b !== undefined && a + b === 10)) {
          if (b !== undefined && c !== undefined) s = a + b + c;
        } else if (b !== undefined) s = a + b;
      }
      if (s === null) ok = false; else total += s;
      out.push(ok ? total : null);
    }
    return out;
  }
  const mk = (v) => (v === undefined ? '' : v === 0 ? '-' : String(v));
  function frameMarks(fr, f) {
    const [a, b, c] = fr;
    if (f < 9) {
      if (a === 10) return ['', 'X'];
      return [mk(a), b === undefined ? '' : a + b === 10 ? '/' : mk(b)];
    }
    const m = ['', '', ''];
    if (a !== undefined) m[0] = a === 10 ? 'X' : mk(a);
    if (b !== undefined) m[1] = a === 10 ? (b === 10 ? 'X' : mk(b)) : a + b === 10 ? '/' : mk(b);
    if (c !== undefined) m[2] = a === 10 && b !== 10 ? (b + c === 10 ? '/' : mk(c)) : c === 10 ? 'X' : mk(c);
    return m;
  }
  // Score from frame-by-frame rolls (running total so far), or null when no ball has been entered.
  function rollsScore(e) {
    if (!e || !e.rolls || !e.rolls.length) return null;
    let last = 0;
    cumScores(e.rolls).forEach((v) => { if (v !== null) last = v; });
    return last;
  }
  const finalScore = (e) => (!e || e.score === null || e.score === undefined || e.score === '' ? null : Number(e.score));
  // A game's score uses its current input mode first and falls back to the other one, so switching
  // between "final score" and "by frame" never makes an already-entered score disappear from results.
  function entryScore(game, pid) {
    const e = game.entries[pid];
    if (!e) return null;
    return game.mode === 'frame' ? rollsScore(e) ?? finalScore(e) : finalScore(e) ?? rollsScore(e);
  }

  /* ───────── Sessions ───────── */
  const DEFAULT_GAMES = 4;
  const blankSession = (date) => ({ date, teamMode: false, teamCount: 2, players: [], games: Array.from({ length: DEFAULT_GAMES }, () => ({ mode: 'final', entries: {} })), active: 0 });
  const hasRecord = (s) => !!(s && s.players && s.players.length);
  function sess() {
    if (db.sessions[ui.date]) return db.sessions[ui.date];
    if (!ui.draft || ui.draft.date !== ui.date) ui.draft = blankSession(ui.date);
    return ui.draft;
  }
  function commit(s) {
    s.updatedAt = Date.now();
    if (s.players.length) db.sessions[s.date] = s; else delete db.sessions[s.date];
    save();
  }
  const memberById = (id) => db.members.find((m) => m.id === id);
  const pname = (p) => (memberById(p.id) ? memberById(p.id).name : p.name || '?');
  const avatar = (s, p) => (s.teamMode ? `<span class="team-badge t${p.team}">${TEAMS[p.team]}</span>` : '');
  const curGame = (s) => s.games[s.active] || s.games[0];
  // Saved records from past days are read-only until the user taps "Edit" (ui.unlocked holds that date).
  const isPastRecord = (s) => hasRecord(s) && s.date < ymd(new Date());
  const isLocked = (s) => isPastRecord(s) && ui.unlocked !== s.date;
  const EDIT_ACTS = new Set(['togglePlayer', 'quickAdd', 'matchMode', 'teamCount', 'cycleTeam', 'setTeam', 'teamAuto', 'editTeamName', 'saveTeamName',
    'addGame', 'delGame', 'mode', 'openKp', 'kp', 'practice', 'delRecord']);
  // A team's display name: the custom name set for that day, or "A팀" / "Team A".
  const teamLabel = (s, ti) => (s.teamNames && s.teamNames[ti]) || t('teamName', TEAMS[ti]);
  // Games up to the last one that has any score (at least 1) — empty trailing games are left out of results.
  const gameHasScore = (s, g) => s.players.some((p) => entryScore(g, p.id) !== null);
  function usedGames(s) {
    let n = 0;
    s.games.forEach((g, i) => { if (gameHasScore(s, g)) n = i + 1; });
    return s.games.slice(0, Math.max(1, n));
  }
  const rollsOf = (g, pid) => (g.entries[pid] && g.entries[pid].rolls) || [];
  // "First game is practice": game 1 of that day is shown but left out of totals and averages.
  const isPractice = (s, gi) => !!s.firstPractice && gi === 0;
  // Players on the score-entry screen: everyone (grouped by team), or just the team picked in the filter.
  // Lists are shown in name order (Korean collation in Korean, English otherwise); stored order is untouched.
  const byName = (a, b) => a.localeCompare(b, lang() === 'ko' ? 'ko' : 'en', { numeric: true, sensitivity: 'base' });
  const membersByName = () => db.members.slice().sort((a, b) => byName(a.name, b.name));
  const playersByName = (s) => s.players.slice().sort((a, b) => byName(pname(a), pname(b)));
  const rowsByName = (rows) => rows.slice().sort((a, b) => byName(rowName(a), rowName(b)));
  function entryPlayers(s) {
    if (!s.teamMode) return playersByName(s);
    if (ui.entryTeam === 'all' || ui.entryTeam >= s.teamCount) return playersByName(s).sort((a, b) => a.team - b.team);
    return playersByName(s).filter((p) => p.team === ui.entryTeam);
  }

  function playerStats(s) {
    return s.players.map((p) => {
      const scores = usedGames(s).map((g) => entryScore(g, p.id));
      const played = scores.filter((v, gi) => v !== null && !isPractice(s, gi));
      const scratch = played.reduce((a, b) => a + b, 0);
      const hd = (toInt(p.hdcp)) * played.length;
      return { p, scores, played: played.length, scratch, hdcp: hd, total: scratch + hd, avg: played.length ? Math.round(scratch / played.length) : 0 };
    }).sort((a, b) => b.total - a.total || b.scratch - a.scratch);
  }
  function teamStats(s) {
    const out = [];
    for (let ti = 0; ti < s.teamCount; ti++) {
      const ps = s.players.filter((p) => p.team === ti);
      const games = usedGames(s).map((g) => {
        let sum = null;
        ps.forEach((p) => { const v = entryScore(g, p.id); if (v !== null) sum = (sum || 0) + v + toInt(p.hdcp); });
        return sum;
      });
      out.push({ ti, ps, games, total: games.reduce((a, b, gi) => a + (isPractice(s, gi) ? 0 : b || 0), 0) });
    }
    const max = Math.max(...out.map((x) => x.total));
    const winners = out.filter((x) => x.total === max && max > 0).length;
    out.forEach((x) => { x.win = max > 0 && x.total === max && winners === 1; x.draw = max > 0 && x.total === max && winners > 1; });
    return out;
  }

  function memberStats(id) {
    let n = 0, sum = 0, hi = 0;
    Object.values(db.sessions).forEach((s) => {
      if (!s.players.some((p) => p.id === id)) return;
      s.games.forEach((g, gi) => { const v = entryScore(g, id); if (v !== null && !isPractice(s, gi)) { n++; sum += v; hi = Math.max(hi, v); } });
    });
    return { n, avg: n ? Math.round(sum / n) : 0, hi };
  }

  /* ───────── Render: shell ───────── */
  function renderTabbar() {
    const tabs = [['record', 'pin', 'tabRecord'], ['members', 'users', 'tabMembers'], ['cost', 'receipt', 'tabCost'], ['stats', 'chart', 'tabStats'], ['settings', 'gear', 'tabSettings']];
    $('#tabbar').innerHTML = tabs.map(([id, icon, label]) =>
      `<button class="${ui.tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}" aria-label="${t(label)}">${ic(icon)}<span>${t(label)}</span></button>`).join('');
  }
  function render() {
    document.documentElement.lang = lang();
    const brand = $('.brand span');
    if (brand) { brand.innerHTML = brandHTML(); brand.classList.toggle('ko', lang() === 'ko'); }
    document.title = brandName();
    renderTabbar();
    const v = $('#view');
    const prevTabs = $('.gtabs');
    const tabsScroll = prevTabs ? prevTabs.scrollLeft : 0;
    // A failure while drawing a tab used to leave the previous screen in place with the date tile gone;
    // show what failed instead, so a screenshot tells us the cause (seen once on a Galaxy Tab).
    try {
      renderTopCal();
      v.innerHTML = ui.tab === 'record' ? renderRecord()
        : ui.tab === 'members' ? renderMembers()
        : ui.tab === 'cost' ? renderCost()
        : ui.tab === 'stats' ? renderStats()
        : renderSettings();
      keepGameTabInView(tabsScroll);
      updateScrollBars();
      applyLock();
      renderKeypad();
    } catch (e) {
      v.innerHTML = errorCard(e);
    }
  }
  function errorCard(e) {
    const ua = (navigator.userAgent.match(/(Chrome|SamsungBrowser|Version)\/[\d.]+/g) || []).join(' ');
    return `<div class="card err-card"><b>${t('renderErr')}</b>
      <code>${esc(ui.tab)} · ${esc(e && e.name)}: ${esc(e && e.message)}</code><small>${esc(ua)}</small></div>`;
  }
  // Locked past record: inputs become read-only and editing controls are disabled (actions are also guarded).
  function applyLock() {
    const sec = $('#sess');
    if (!sec || ui.tab !== 'record') return;
    const locked = isLocked(sess());
    sec.classList.toggle('locked', locked);
    if (!locked) return;
    $$('input, textarea', sec).forEach((i) => { i.readOnly = true; });
    // aria-disabled, not disabled: a disabled button swallows the tap, and the tap should say "tap Edit" (lockedNudge)
    $$('[data-act]', sec).forEach((b) => { if (EDIT_ACTS.has(b.dataset.act) && 'disabled' in b && !b.disabled) b.setAttribute('aria-disabled', 'true'); });
  }
  // A tap on a locked past record: a short hint, and the Edit button pulses once.
  function lockedNudge() {
    toast(t('lockedTap'));
    const b = $('#sess [data-act="unlock"]');
    if (!b) return;
    b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
  }
  // Switching game / filter / input mode re-renders the score card. If a score box had focus, the phone's keyboard
  // closes at that moment and the browser drops the scroll it added to keep the box visible, so the page jumped.
  // Keep the game-tab strip at the same spot on screen instead: measure it (relative to the visible viewport) before,
  // and re-align after the render and again while the keyboard is closing.
  function renderKeepingGameTabs() {
    const vv = window.visualViewport, screenTop = (el) => el.getBoundingClientRect().top - (vv ? vv.offsetTop : 0);
    const strip = $('.gtabs'), top = strip ? screenTop(strip) : null;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    render();
    if (top === null) return;
    const fix = () => { const g = $('.gtabs'); if (g) window.scrollBy(0, screenTop(g) - top); };
    fix();
    if (vv) { vv.addEventListener('resize', fix); setTimeout(() => vv.removeEventListener('resize', fix), 800); }
    setTimeout(fix, 400);
  }
  // Re-rendering resets the game-tab strip's horizontal scroll; restore it and keep the selected game visible.
  function keepGameTabInView(scrollLeft) {
    const strip = $('.gtabs'), on = strip && $('.gtab.on', strip);
    if (!on) return;
    strip.scrollLeft = scrollLeft;
    const l = on.offsetLeft - strip.offsetLeft, r = l + on.offsetWidth;
    if (l < strip.scrollLeft) strip.scrollLeft = l - 8;
    else if (r > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = r - strip.clientWidth + 48;
  }

  /* ───────── Render: record tab ───────── */
  function calendarHTML() {
    if (!ui.calOpen) return '';
    const y = ui.calY, m = ui.calM;
    const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    const today = ymd(new Date());
    let cells = '';
    for (let i = 0; i < first; i++) cells += '<span></span>';
    for (let d = 1; d <= days; d++) {
      const k = `${y}-${pad(m + 1)}-${pad(d)}`;
      const cls = ['cal-d', (first + d - 1) % 7 === 0 && 'sun', k === today && 'today', hasRecord(db.sessions[k]) && 'has', k === ui.date && 'sel'].filter(Boolean).join(' ');
      cells += `<button class="${cls}" data-act="pick" data-date="${esc(k)}"><span>${d}</span></button>`;
    }
    return `<div class="card cal">
      <div class="cal-h">
        <button class="cal-nav" data-act="calToggle" aria-expanded="true" aria-label="close">${ic('up')}</button>
        <b>${monthLabel(y, m)}</b>
        <button class="cal-today" data-act="calToday">${t('today')}</button>
        <button class="cal-nav" data-act="calMove" data-d="-1" aria-label="prev">${ic('left')}</button>
        <button class="cal-nav" data-act="calMove" data-d="1" aria-label="next">${ic('right')}</button>
      </div>
      <div class="cal-w">${WD[lang()].map((w) => `<span>${lang() === 'en' ? w[0] : w}</span>`).join('')}</div>
      <div class="cal-g">${cells}</div>
    </div>`;
  }
  // Desk-calendar tile in the top bar (record and settle tabs): tap opens the month view, arrows step a day.
  function renderTopCal() {
    const box = $('#topcal');
    if (!box) return;
    if (ui.tab !== 'record' && ui.tab !== 'cost') { box.innerHTML = ''; return; }
    const d = parseYmd(ui.date), wd = d.getDay(), en = lang() === 'en';
    const isToday = ui.date === ymd(new Date());
    box.innerHTML = `<button class="tc-nav" data-act="calDay" data-d="-1" aria-label="prev">${ic('left')}</button>
      <button class="tc-tile${ui.calOpen ? ' open' : ''}${isToday ? ' today' : ''}" data-act="calToggle" aria-expanded="${ui.calOpen}" aria-label="${esc(dateLong(ui.date))}">
        <span class="tc-y">${d.getFullYear()}</span>
        <span class="tc-card"><span class="tc-m">${en ? MON[d.getMonth()].toUpperCase() : `${d.getMonth() + 1}월`}</span>
          <b class="tc-d">${d.getDate()}</b><span class="tc-w${wd === 0 ? ' sun' : wd === 6 ? ' sat' : ''}">${en ? WD.en[wd].toUpperCase() : WD.ko[wd]}</span></span>
      </button>
      <button class="tc-nav" data-act="calDay" data-d="1" aria-label="next">${ic('right')}</button>`;
  }
  function recentHTML() {
    const list = Object.values(db.sessions).filter(hasRecord).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    const chips = list.map((s) => {
      const d = dateShort(s.date);
      const n = s.games.filter((g) => gameHasScore(s, g)).length;
      return `<button class="rchip ${s.date === ui.date ? 'on' : ''}" data-act="pick" data-date="${esc(s.date)}" data-scroll="1">
        <b>${d.main} <small>${d.wd}</small></b><small>${n ? t('gamesPeople', n, s.players.length) : t('nPeople', s.players.length)}</small></button>`;
    }).join('');
    return `<div class="sec-label"><span>${t('recent')}</span></div>
      <div class="recent">${chips || `<div class="recent-empty">${t('noRecent')}</div>`}</div>`;
  }
  // The participants card folds to a short summary once a day has scores, so the score entry sits near the top.
  // Decided once per date (not on every render) so the card never folds under the user while they type.
  function rosterOpen(s) {
    if (!ui.roster || ui.roster.date !== s.date) ui.roster = { date: s.date, open: !s.players.length || !s.games.some((g) => gameHasScore(s, g)) };
    return ui.roster.open;
  }
  function rosterSummary(s) {
    const names = (ps) => ps.map((p) => esc(pname(p))).join(', ');
    const body = s.teamMode
      ? Array.from({ length: s.teamCount }, (_, ti) => {
        const ps = playersByName(s).filter((p) => p.team === ti);
        return `<div class="rs-line"><span class="team-badge t${ti}">${TEAMS[ti]}</span><b>${esc(teamLabel(s, ti))}</b><span class="rs-names">${names(ps) || '—'}</span></div>`;
      }).join('')
      : `<div class="rs-line"><span class="rs-mode">${ic('pin')}${t('individual')}</span><span class="rs-names">${names(playersByName(s))}</span></div>`;
    return `<div class="card roster-sum">
      <div class="card-h"><h3>${ic('users')}${t('participants')}<span class="muted rs-n">${t('nPeople', s.players.length)}</span></h3>
        <button class="btn sm ghost" data-act="roster" data-v="1" aria-expanded="false">${ic('down')}${t('rosterShow')}</button></div>
      <button class="rs-body" data-act="roster" data-v="1">${body}</button>
    </div>`;
  }
  function playersCard(s) {
    if (s.players.length && !rosterOpen(s)) return rosterSummary(s);
    const sel = new Set(s.players.map((p) => p.id));
    const chips = isLocked(s)
      ? playersByName(s).map((p) => `<span class="chip on">${ic('check')}${esc(pname(p))}</span>`).join('')
      : membersByName().map((m) =>
      `<button class="chip ${sel.has(m.id) ? 'on' : ''}" data-act="togglePlayer" data-id="${esc(m.id)}">${sel.has(m.id) ? ic('check') : ''}${esc(m.name)}</button>`).join('');
    let h = `<div class="card">
      <div class="card-h"><h3>${ic('users')}${t('participants')}${s.players.length ? `<span class="muted rs-n">${t('nPeople', s.players.length)}</span>` : ''}</h3>${s.players.length
        ? `<button class="btn sm ghost" data-act="roster" data-v="0" aria-expanded="true">${ic('up')}${t('rosterHide')}</button>`
        : `<span class="muted">${t('nPeople', 0)}</span>`}</div>
      ${chips ? `<div class="chips">${chips}</div>` : `<p class="hint">${t('noMembers')}</p>`}
      <div class="quick">
        <input id="qName" class="field" placeholder="${t('newMemberPh')}" maxlength="20" enterkeyhint="done">
        <input id="qH" class="field num" type="number" min="0" max="100" inputmode="numeric" placeholder="${t('hdcp')}">
        <button class="btn sm gold" data-act="quickAdd">${t('add')}</button>
      </div>`;
    if (s.players.length) {
      h += `<div class="divider"></div>
        <div class="seg">
          <button class="${!s.teamMode ? 'on' : ''}" data-act="matchMode" data-v="0">${ic('pin')}${t('individual')}</button>
          <button class="${s.teamMode ? 'on' : ''}" data-act="matchMode" data-v="1">${ic('users')}${t('teamMatch')}</button>
        </div>`;
      // Same look as the quick-add 핸디 box; a handicap of 0 shows as 0 (an empty box looked like "not entered yet")
      const hdInput = (p) => `<input class="field num hdf" type="number" inputmode="numeric" placeholder="${t('hdcp')}" aria-label="${t('hdcp')}" min="0" max="100" data-inp="hdcp" data-id="${esc(p.id)}" value="${toInt(p.hdcp)}">`;
      if (s.teamMode) {
        h += `<div class="row between" style="margin-top:12px">
            <span class="label">${t('teamCount')}</span>
            <div class="stepper"><button data-act="teamCount" data-d="-1">−</button><b>${s.teamCount}</b><button data-act="teamCount" data-d="1">+</button></div>
          </div>
          <p class="hint" style="margin-top:6px">${t('teamHint')}</p>
          <button class="btn ghost block team-auto" data-act="teamAuto">${ic('shuffle')}${t('teamAuto')}</button>
          <p class="hint team-auto-hint">${t('teamAutoHint')}</p>`;
        for (let ti = 0; ti < s.teamCount; ti++) {
          const ps = playersByName(s).filter((p) => p.team === ti);
          const moves = (p) => `<div class="tmove">${TEAMS.slice(0, s.teamCount).map((L, j) =>
            `<button class="${j === ti ? `on t${j}` : ''}" data-act="setTeam" data-id="${esc(p.id)}" data-t="${j}" ${j === ti ? 'disabled' : ''}>${L}</button>`).join('')}</div>`;
          h += `<div class="tsec tc${ti}">
            <div class="tsec-h"><span class="team-badge t${ti}">${TEAMS[ti]}</span>${ui.editTeam === ti
              ? `<input id="teamNameIn" class="field tname-in" maxlength="12" value="${esc((s.teamNames && s.teamNames[ti]) || '')}" placeholder="${t('teamName', TEAMS[ti])}" enterkeyhint="done">
                 <button class="icon-btn sm gold-ic" data-act="saveTeamName" data-t="${ti}" aria-label="${t('save')}">${ic('check')}</button>`
              : `<b>${esc(teamLabel(s, ti))}</b><button class="icon-btn sm" data-act="editTeamName" data-t="${ti}" aria-label="${t('editTeamName')}">${ic('edit')}</button>
                 <span class="muted">${t('nPeople', ps.length)}</span>`}</div>
            ${ps.length ? `<div class="plist">${ps.map((p) => `<div class="prow ${s.teamCount > 2 ? 'trow' : ''}">
              <span class="pname">${esc(pname(p))}</span>${hdInput(p)}${moves(p)}</div>`).join('')}</div>`
              : `<div class="tsec-empty">${t('teamEmpty')}</div>`}
          </div>`;
        }
      } else {
        h += `<div class="plist">${playersByName(s).map((p) => `<div class="prow">${avatar(s, p)}
            <span class="pname">${esc(pname(p))}</span>${hdInput(p)}</div>`).join('')}</div>`;
      }
    }
    return h + '</div>';
  }
  function totHTML(sc, hd) {
    if (sc === null) return '<span class="dim">—</span>';
    return hd ? `${sc + hd}<small>${sc} +${hd}</small>` : `${sc}`;
  }
  function finalEntries(s, g) {
    return `<div class="elist">${entryPlayers(s).map((p) => {
      const e = g.entries[p.id];
      const v = e && e.score !== null && e.score !== undefined ? e.score : '';
      return `<div class="erow">${avatar(s, p)}<span class="pname">${esc(pname(p))}</span>
        <input class="score-in" type="number" inputmode="numeric" min="0" max="300" placeholder="–" enterkeyhint="next" data-inp="score" data-id="${esc(p.id)}" value="${esc(v)}">
        <span class="etot" id="et-${esc(p.id)}">${totHTML(entryScore(g, p.id), toInt(p.hdcp))}</span></div>`;
    }).join('')}</div>`;
  }
  function frameEntries(s, g) {
    const turn = db.settings.kpTurn === 'frame' ? 'frame' : 'game';
    return `<div class="seg kp-turn" role="group" aria-label="${t('kpTurnLabel')}">
        <button class="${turn === 'game' ? 'on' : ''}" data-act="kpTurn" data-v="game" aria-pressed="${turn === 'game'}">${t('kpTurnGame')}</button>
        <button class="${turn === 'frame' ? 'on' : ''}" data-act="kpTurn" data-v="frame" aria-pressed="${turn === 'frame'}">${t('kpTurnFrame')}</button></div>
      <p class="tap-hint">${t(turn === 'frame' ? 'kpTurnFrameHint' : 'tapToInput')}</p><div class="elist">${entryPlayers(s).map((p) => {
      const rolls = rollsOf(g, p.id), st = frameState(rolls), cum = cumScores(rolls);
      const active = ui.kp && ui.kp.pid === p.id;
      const splits = (g.entries[p.id] && g.entries[p.id].splits) || [];
      let start = 0; // index in rolls of each frame's first ball
      const cells = splitFrames(rolls).map((f, i) => {
        const cur = active && !st.done && st.frame === i, at = start;
        start += f.length;
        // mark j sits on ball at+j, except a frame 1–9 strike, whose X is drawn in the second box (never a split)
        const marks = frameMarks(f, i).map((x, j) => `<span${splits.includes(at + j) && !(i < 9 && f[0] === 10) ? ' class="split"' : ''}>${x}</span>`);
        return `<div class="fr ${i === 9 ? 'f10' : ''} ${cur ? 'cur' : ''}"><div class="fr-n">${i + 1}</div>
          <div class="fr-r">${marks.join('')}</div>
          <div class="fr-s">${cum[i] ?? ''}</div></div>`;
      }).join('');
      const sc = entryScore(g, p.id), hd = toInt(p.hdcp);
      return `<div class="fblock ${active ? 'active' : ''}" data-act="openKp" data-id="${esc(p.id)}">
        <div class="fhead">${avatar(s, p)}<span class="pname">${esc(pname(p))}</span>
          <span class="ftot">${sc === null ? '—' : sc}${sc !== null && hd ? `<small>+${hd}</small>` : ''}</span></div>
        <div class="frames">${cells}</div></div>`;
    }).join('')}</div>`;
  }
  function gameCard(s) {
    const g = curGame(s);
    // Number-only tabs after a "게임" label, so more games fit on one line.
    const tabs = s.games.map((x, i) => `<button class="gtab ${i === s.active ? 'on' : ''}" data-act="game" data-i="${i}" aria-label="${t('gameN', i + 1)}">${i + 1}${isPractice(s, i) ? `<small class="prac-tag">${t('practice')}</small>` : ''}</button>`).join('');
    const filter = s.teamMode ? `<div class="seg entry-filter">
        <button class="${ui.entryTeam === 'all' ? 'on' : ''}" data-act="entryTeam" data-v="all">${t('allPlayers')}</button>
        ${TEAMS.slice(0, s.teamCount).map((L, j) => `<button class="${ui.entryTeam === j ? 'on' : ''}" data-act="entryTeam" data-v="${j}"><span class="tdot t${j}"></span><span class="fl">${s.teamNames && s.teamNames[j] ? esc(s.teamNames[j]) : t('teamShort', L)}</span></button>`).join('')}
      </div>` : '';
    return `<div class="card">
      <div class="entry-top">
        <p class="entry-hint">${ic('info')}${t('entryHint')}</p>
        <button class="mini-toggle ${s.firstPractice ? 'on' : ''}" data-act="practice" aria-pressed="${!!s.firstPractice}">${ic('check')}${t('firstPractice')}</button>
      </div>
      <div class="gtabs-row"><span class="gtabs-lbl">${t('gameLbl')}</span>
        <div class="gtabs">${tabs}<button class="gtab add" data-act="addGame" aria-label="add game">+</button></div></div>
      <div class="mode-switch">
        <button class="mode ${g.mode === 'final' ? 'on' : ''}" data-act="mode" data-v="final">${ic('edit')}<span>${t('finalMode')}</span></button>
        <button class="mode ${g.mode === 'frame' ? 'on' : ''}" data-act="mode" data-v="frame">${ic('frames')}<span>${t('frameMode')}</span></button>
      </div>
      ${filter}
      ${g.mode === 'frame' ? frameEntries(s, g) : finalEntries(s, g)}
      ${s.games.length > 1 ? `<button class="link danger" data-act="delGame">${t('deleteGame', s.active + 1)}</button>` : ''}
    </div>`;
  }
  function summaryInner(s) {
    const st = playerStats(s);
    const gh = usedGames(s).map((_, i) => (isPractice(s, i) ? `<th class="prac">${t('practice')}</th>` : `<th>G${i + 1}</th>`)).join('');
    // Which input mode the results come from: one mode for every game, or a mix.
    const modes = new Set(usedGames(s).map((g) => g.mode));
    const modeTag = modes.size > 1 ? t('modeMixed') : modes.has('frame') ? t('frameMode') : t('finalMode');
    const vert = !!db.settings.resultsVert;
    let h = `<div class="card-h"><h3>${ic('crown')}${t('results')}<span class="mode-tag">${modeTag}</span></h3>
        <button class="btn sm ghost vert-btn" data-act="sumVert" aria-pressed="${vert}">${ic(vert ? 'right' : 'down')}${t(vert ? 'horizView' : 'vertView')}</button></div>`;
    if (vert) h += resultsVertical(s, st);
    else h += `<div class="tbl-wrap"><table class="tbl pin2"><thead><tr><th></th><th class="nm">${t('name')}</th>${gh}<th>${t('hdcp')}</th><th>${t('total')}</th><th>${t('avg')}</th></tr></thead><tbody>
      ${st.map((x, i) => `<tr>
        <td class="rkn ${x.played && i === 0 ? 'top' : ''}">${i + 1}</td>
        <td class="nm"><span class="nm-in">${s.teamMode ? `<span class="tl tl${x.p.team}">${TEAMS[x.p.team]}</span>&nbsp;` : ''}${esc(pname(x.p))}</span></td>
        ${x.scores.map((v, gi) => `<td class="${v === null || isPractice(s, gi) ? 'dim' : ''} ${isPractice(s, gi) ? 'prac' : ''}">${v === null ? '-' : v}</td>`).join('')}
        <td class="dim">${x.hdcp ? '+' + x.hdcp : 0}</td><td class="tot">${x.total}</td><td>${x.avg}</td></tr>`).join('')}
      </tbody></table></div>`;
    if (s.teamMode) {
      h += `<div class="teams">${teamStats(s).map((x) => `<div class="team-card ${x.win ? 'win' : ''}">
          <span class="team-badge t${x.ti}">${TEAMS[x.ti]}</span>
          <div class="tm"><b>${esc(teamLabel(s, x.ti))}${x.win ? crownArt() : ''}</b>
            <small>${x.ps.map((p) => esc(pname(p))).join(', ') || '—'}</small></div>
          <div class="tt">${x.total}<small>${x.win ? t('win') : x.draw ? t('draw') : ''}</small></div>
          <div class="tg">${x.games.map((v, i) => `<span class="${isPractice(s, i) ? 'prac' : ''}">${isPractice(s, i) ? t('practice') : `G${i + 1}`} <b>${v ?? '-'}</b></span>`).join('')}</div></div>`).join('')}</div>`;
    }
    return h;
  }
  // Results turned on their side: one column per bowler (in rank order), one row per game, then handicap,
  // total and average. Easier to read with few bowlers and many games.
  function resultsVertical(s, st) {
    const games = usedGames(s);
    const head = st.map((x, i) => `<th class="vh"><span class="vr ${x.played && i === 0 ? 'top' : ''}">${i + 1}</span>
      <span class="nm-in">${s.teamMode ? `<span class="tl tl${x.p.team}">${TEAMS[x.p.team]}</span> ` : ''}${esc(pname(x.p))}</span></th>`).join('');
    const rows = games.map((_, gi) => `<tr class="${isPractice(s, gi) ? 'prac' : ''}"><th class="rl">${isPractice(s, gi) ? t('practice') : `G${gi + 1}`}</th>
      ${st.map((x) => { const v = x.scores[gi]; return `<td class="${v === null || isPractice(s, gi) ? 'dim' : ''}">${v === null ? '-' : v}</td>`; }).join('')}</tr>`).join('');
    return `<div class="tbl-wrap"><table class="tbl vtbl"><thead><tr><th class="rl"></th>${head}</tr></thead><tbody>${rows}
      <tr class="vsum vfirst"><th class="rl">${t('hdcp')}</th>${st.map((x) => `<td class="dim">${x.hdcp ? '+' + x.hdcp : 0}</td>`).join('')}</tr>
      <tr class="vsum"><th class="rl">${t('total')}</th>${st.map((x) => `<td class="tot">${x.total}</td>`).join('')}</tr>
      <tr><th class="rl">${t('avg')}</th>${st.map((x) => `<td>${x.avg}</td>`).join('')}</tr></tbody></table></div>`;
  }
  // Session notes: centre, lanes, oil pattern, memo. Typing saves without a re-render; centre and oil pattern
  // suggest what earlier records used.
  function infoCardHTML(s) {
    const info = s.info || {};
    const sum = [info.center, info.lane && `${t('infoLane')} ${info.lane}`, info.oil].filter(Boolean).join(' · ');
    const head = `<div class="card-h"><h3>${ic('mapPin')}${t('infoTitle')}</h3>${foldBtn('info')}</div>`;
    if (!ui.statOpen.info) return `<div class="card info-card">${head}${sum ? `<p class="info-sum">${esc(sum)}</p>` : ''}</div>`;
    const all = Object.values(db.sessions);
    const opts = (vals) => [...new Set(vals.filter(Boolean))].sort(byName).map((v) => `<option value="${esc(v)}"></option>`).join('');
    const f = (k, wide) => `<div class="${wide ? 'wide' : ''}"><label class="field-l" for="inf-${k}">${t('info' + k[0].toUpperCase() + k.slice(1))}</label>
      <input id="inf-${k}" class="field" maxlength="${INFO_MAX[k]}" data-inp="info" data-k="${k}" value="${esc(info[k] || '')}" placeholder="${t('info' + k[0].toUpperCase() + k.slice(1) + 'Ph')}"${k === 'center' || k === 'oil' ? ` list="dl-${k}"` : ''} autocomplete="off"></div>`;
    return `<div class="card info-card">${head}
      <div class="info-grid">${f('center', true)}${f('lane')}${f('oil')}
        <div class="wide"><label class="field-l" for="inf-note">${t('infoNote')}</label>
        <textarea id="inf-note" class="field info-note" rows="2" maxlength="${INFO_MAX.note}" data-inp="info" data-k="note" placeholder="${t('infoNotePh')}">${esc(info.note || '')}</textarea></div></div>
      <datalist id="dl-center">${opts(all.map((x) => x.info && x.info.center))}</datalist>
      <datalist id="dl-oil">${opts(all.map((x) => x.info && x.info.oil))}</datalist>
      <p class="hint">${t('infoHint')}</p></div>`;
  }
  // Notes for the move from the TWA to the WebView app (see IN_TWA / NATIVE): back up first, then import.
  function moveCardHTML() {
    const hasData = db.members.length || Object.keys(db.sessions).length;
    let later = false;
    try { later = sessionStorage.getItem('bb-move-later') === '1'; } catch (e) { /* show it */ }
    if (NATIVE || !IN_TWA || !hasData || later || flagSet(MOVE_KEY)) return '';
    return `<div class="card move-card"><div class="card-h"><h3>${ic('download')}${t('moveTitle')}</h3></div>
      <p class="muted">${t('moveText')}</p>
      <div class="btns"><button class="btn ghost" data-act="moveLater">${t('moveLater')}</button>
        <button class="btn gold" data-act="moveBackup">${ic('download')}${t('saveBackup')}</button></div></div>`;
  }
  function welcomeCardHTML() {
    if (!NATIVE || db.members.length || Object.keys(db.sessions).length || flagSet(WELCOME_KEY)) return '';
    return `<div class="card move-card"><div class="card-h"><h3>${ic('upload')}${t('welcomeTitle')}</h3></div>
      <p class="muted">${t('welcomeText')}</p>
      <button class="btn gold block" data-act="import">${ic('upload')}${t('importData')}</button>
      <p class="muted small">${t('welcomeNoBackup')}</p>
      <a class="btn ghost block" href="${esc(SITE_URL)}" target="_blank" rel="noopener">${esc(SITE_URL.replace('https://', ''))}</a>
      <button class="btn ghost block" data-act="welcomeSkip">${t('welcomeSkip')}</button></div>`;
  }

  // Backup reminder: records live only on this device, so once BACKUP_DAYS past days are new or changed since the last
  // backup file, the record tab asks for one (again BACKUP_SNOOZE after 나중에). The state is kept outside db, because
  // it belongs to this device and must not travel inside backup files. Today is left out so the card can't appear
  // while scores are being entered.
  const BACKUP_KEY = 'bestbowling:backup', BACKUP_DAYS = 4, BACKUP_SNOOZE = 7 * 86400000;
  function backupState() {
    let x = null;
    try { x = JSON.parse(localStorage.getItem(BACKUP_KEY)); } catch (e) { /* as if never backed up */ }
    const ts = (v) => (Number.isFinite(v) && v > 0 && v <= Date.now() ? v : 0);
    return { at: ts(x && x.at), later: ts(x && x.later) };
  }
  function setBackup(o) {
    try { localStorage.setItem(BACKUP_KEY, JSON.stringify({ ...backupState(), ...o })); } catch (e) { /* asks again */ }
  }
  function daysNotBackedUp() {
    const { at } = backupState(), today = ymd(new Date());
    return Object.values(db.sessions).filter((s) => hasRecord(s) && s.date < today && (!at || (s.updatedAt || 0) > at)).length;
  }
  function backupCardHTML() {
    const { later } = backupState(), n = daysNotBackedUp();
    if (n < BACKUP_DAYS || (later && Date.now() - later < BACKUP_SNOOZE)) return '';
    return `<div class="card move-card"><div class="card-h"><h3>${ic('shield')}${t('bkTitle')}</h3></div>
      <p class="muted">${t('bkText', n)}</p><p class="muted small">${t('bkTip')}</p>
      <div class="btns"><button class="btn ghost" data-act="backupLater">${t('moveLater')}</button>
        <button class="btn gold" data-act="export">${ic('download')}${t('saveBackup')}</button></div></div>`;
  }
  function backupStatus() {
    const { at } = backupState(), n = daysNotBackedUp();
    if (!at) return t('bkNever');
    return t('bkLast', dateLong(ymd(new Date(at)))) + (n ? ` · ${t('bkDirty', n)}` : '');
  }

  function renderRecord() {
    const s = sess();
    let h = welcomeCardHTML() + (moveCardHTML() || backupCardHTML()) + calendarHTML() + recentHTML();
    h += `<section id="sess">
      <div class="sess-h"><div><div class="eyebrow">${t('selectedDate')}</div><h2 class="display">${dateLong(s.date)}</h2></div>
        <div class="sess-btns">${s.date !== ymd(new Date()) ? `<button class="btn sm ghost today-btn" data-act="goToday">${t('today')}</button>` : ''}${isLocked(s)
          ? `<button class="btn sm ghost" data-act="unlock">${ic('edit')}${t('editRecord')}</button>`
          : `${isPastRecord(s) ? `<button class="btn sm gold" data-act="lock">${ic('check')}${t('done')}</button>` : ''}
             ${hasRecord(s) ? `<button class="icon-btn danger" data-act="delRecord" aria-label="${t('deleteRecord')}">${ic('trash')}</button>` : ''}`}</div></div>
      ${isLocked(s) ? `<p class="lock-note">${ic('shield')}${t('lockedHint')}</p>` : ''}
      ${playersCard(s)}`;
    if (s.players.length) {
      h += gameCard(s);
      h += `<div class="card" id="summary">${summaryInner(s)}</div><div id="dayFrames">${dayFramesHTML(s)}</div><div id="dayBadges">${dayBadgesHTML(s)}</div>
        ${infoCardHTML(s)}
        <div class="autosave">${ic('shield')}${t('autosave')}</div>
        <div class="actions">
          <button class="btn ghost" data-act="recImg" data-mode="save">${ic('download')}${t('saveImage')}</button>
          <button class="btn gold" data-act="recImg" data-mode="share">${ic('share')}${t('share')}</button>
        </div>
        <div class="fun-btns"><button class="btn cert-btn" data-act="certOpen">${crownArt()}${t('certBtnShort')}</button>
          <button class="btn cert-btn draw-btn" data-act="drawOpen">${ic('dice')}${t('drawBtn')}</button></div>`;
    } else {
      h += `<div class="empty">${esc(t('pickHint')).replace('\n', '<br>')}</div>`;
    }
    return h + '</section>';
  }
  // Phones hide scrollbars, so tables wider than the screen get their own always-visible bar underneath.
  function updateScrollBars() {
    $$('.tbl-wrap').forEach((w) => {
      let bar = w.nextElementSibling;
      if (!bar || !bar.classList.contains('hbar')) {
        bar = document.createElement('div');
        bar.className = 'hbar';
        bar.innerHTML = '<i></i>';
        w.after(bar);
      }
      syncScrollBar(w);
    });
  }
  function syncScrollBar(w) {
    const bar = w.nextElementSibling;
    if (!bar || !bar.classList.contains('hbar')) return;
    const over = w.scrollWidth - w.clientWidth > 2;
    bar.hidden = !over;
    w.classList.toggle('scrollable', over);
    if (!over) return;
    const thumb = bar.firstElementChild, ratio = w.clientWidth / w.scrollWidth;
    thumb.style.width = `${ratio * 100}%`;
    thumb.style.left = `${(w.scrollLeft / w.scrollWidth) * 100}%`;
  }
  function refreshRecordNumbers() {
    const s = sess(), g = curGame(s);
    s.players.forEach((p) => { const el = $(`#et-${p.id}`); if (el) el.innerHTML = totHTML(entryScore(g, p.id), toInt(p.hdcp)); });
    const sum = $('#summary');
    if (sum) { sum.innerHTML = summaryInner(s); updateScrollBars(); }
    const df = $('#dayFrames');
    if (df) df.innerHTML = dayFramesHTML(s);
    const badges = $('#dayBadges');
    if (badges) badges.innerHTML = dayBadgesHTML(s);
  }

  /* ───────── Ad banner (Android app only) ───────── */
  // The banner is a native strip under the WebView (tools/cap/java/AdBanner.java). It starts after the launch screen
  // and makes way for the frame keypad; the phone's own keyboard is handled in the app.
  let adsReady = false, adOn = false;
  function syncAd() {
    const on = adsReady && !document.body.classList.contains('kp-open');
    if (!NATIVE || on === adOn) return;
    adOn = on;
    native('adBanner', { on }).catch(() => {});
  }

  /* ───────── Frame keypad ───────── */
  function renderKeypad() {
    const el = $('#keypad');
    const s = sess(), g = curGame(s);
    const p = ui.kp && s.players.find((x) => x.id === ui.kp.pid);
    if (ui.tab !== 'record' || !p || g.mode !== 'frame') {
      ui.kp = null; el.hidden = true; document.body.classList.remove('kp-open'); syncAd();
      return;
    }
    const rolls = rollsOf(g, p.id), st = frameState(rolls);
    const sc = entryScore(g, p.id);
    const num = (n) => `<button data-act="kp" data-v="${n}" ${!st.done && n < st.standing ? '' : 'disabled'}>${n}</button>`;
    const sp = splitTarget(rolls), spOn = sp >= 0 && ((g.entries[p.id] && g.entries[p.id].splits) || []).includes(sp);
    el.innerHTML = `<div class="kp-h">${avatar(s, p)}
        <div><div class="pn">${esc(pname(p))}</div><div class="info">${st.done ? t('gameDone') : t('frameRoll', st.frame + 1, st.ball + 1)}</div></div>
        <button class="kp-split ${spOn ? 'on' : ''}" data-act="kp" data-v="split" aria-pressed="${spOn}" ${sp >= 0 ? '' : 'disabled'}>${t('splitBtn')}</button>
        <div class="sc">${sc ?? 0}</div></div>
      <div class="kp-g">
        ${num(1)}${num(2)}${num(3)}<button class="sp" data-act="kp" data-v="X" ${!st.done && st.fresh ? '' : 'disabled'}>X</button>
        ${num(4)}${num(5)}${num(6)}<button class="sp" data-act="kp" data-v="/" ${!st.done && !st.fresh ? '' : 'disabled'}>/</button>
        ${num(7)}${num(8)}${num(9)}<button class="sp" data-act="kp" data-v="0" ${st.done ? 'disabled' : ''}>-</button>
        <button class="act" data-act="kp" data-v="back" ${rolls.length ? '' : 'disabled'} aria-label="undo">${ic('back')}</button>
        <button class="act" data-act="kp" data-v="next">${t('next')}</button>
        <button class="go" data-act="kp" data-v="close">${ic('check')}${t('done')}</button>
      </div>`;
    el.hidden = false;
    document.body.classList.add('kp-open'); syncAd();
    if (ui.kpScroll) {
      ui.kpScroll = false;
      const blk = $('.fblock.active');
      if (blk) {
        const r = blk.getBoundingClientRect(), kpTop = window.innerHeight - el.offsetHeight;
        if (r.top < 70 || r.bottom > kpTop - 10) window.scrollBy({ top: r.bottom - kpTop + 16 + Math.max(0, 70 - r.top - (r.bottom - kpTop + 16)), behavior: 'smooth' });
      }
    }
  }
  function moveToNextPlayer(s, g) {
    const ids = entryPlayers(s).map((p) => p.id);
    const i = ids.indexOf(ui.kp.pid);
    for (let k = 1; k <= ids.length; k++) {
      const id = ids[(i + k) % ids.length];
      if (!frameState(rollsOf(g, id)).done) { ui.kp = { pid: id }; ui.kpScroll = true; return; }
    }
    ui.kp = null;
    toast(t('allDone'));
  }
  function keypadPress(v) {
    const s = sess(), g = curGame(s);
    if (!ui.kp) return;
    if (v === 'close') { ui.kp = null; render(); return; }
    if (v === 'next') { moveToNextPlayer(s, g); render(); return; }
    const e = g.entries[ui.kp.pid] || (g.entries[ui.kp.pid] = { score: null, rolls: [] });
    e.rolls = e.rolls || [];
    if (v === 'back') {
      e.rolls.pop();
      if (e.splits) { e.splits = e.splits.filter((i) => i < e.rolls.length); if (!e.splits.length) delete e.splits; }
      commit(s); render(); return;
    }
    if (v === 'split') { // toggle the split mark on the frame's first ball
      const i = splitTarget(e.rolls);
      if (i < 0) return;
      const set = new Set(e.splits || []);
      if (set.has(i)) set.delete(i); else set.add(i);
      if (set.size) e.splits = [...set].sort((a, b) => a - b); else delete e.splits;
      commit(s); render(); return;
    }
    const st = frameState(e.rolls);
    if (st.done) return;
    let pins;
    if (v === 'X') { if (!st.fresh) return; pins = 10; }
    else if (v === '/') { if (st.fresh) return; pins = st.standing; }
    else { pins = toInt(v); if (pins >= st.standing) return; }
    e.rolls.push(pins);
    commit(s);
    // By default stay on this bowler frame after frame and move on only when their game is complete; with
    // "take turns each frame" (settings.kpTurn) move on as soon as the frame is finished, like bowling order on a lane.
    // ("다음" moves any time.)
    const now = frameState(e.rolls);
    if (now.done || (db.settings.kpTurn === 'frame' && now.frame !== st.frame)) moveToNextPlayer(s, g);
    render();
  }

  /* ───────── Members: automatic handicap ───────── */
  // Suggested handicap per member: (base − average of the last N games) × percent, rounded, within 0–HDCP_MAX.
  // Practice games are left out; the member's stored handicap changes only when the user applies it.
  const hcCfg = () => db.settings.hdcpCalc || { base: 200, pct: 80, games: 20 };
  // Every scored game of a member over all time, oldest first, practice games left out.
  function memberScores(id) {
    const sc = [];
    Object.values(db.sessions).sort((a, b) => a.date.localeCompare(b.date)).forEach((s) => {
      if (!s.players.some((p) => p.id === id)) return;
      usedGames(s).forEach((g, gi) => { const v = entryScore(g, id); if (v !== null && !isPractice(s, gi)) sc.push(v); });
    });
    return sc;
  }
  function hcSuggest(id) {
    const c = hcCfg();
    const last = memberScores(id).slice(-c.games);
    if (!last.length) return null;
    const avg = last.reduce((a, b) => a + b, 0) / last.length;
    return { avg: Math.round(avg), n: last.length, hd: toHdcp(Math.round((Math.max(0, c.base - avg) * c.pct) / 100)) };
  }
  function hcListHTML() {
    return membersByName().map((m) => {
      const x = hcSuggest(m.id), cur = toInt(m.handicap);
      return `<div class="hc-row"><div class="hc-info"><b>${esc(m.name)}</b><small>${x ? t('hcRow', x.avg, x.n) : t('hcNoGames')}</small></div>
        <span class="hc-chg">${cur}${x ? ` → <b>${x.hd}</b>` : ''}</span>
        ${x && x.hd !== cur ? `<button class="btn sm ghost" data-act="hcApply" data-id="${esc(m.id)}">${t('hcApply')}</button>` : `<span class="hc-same">${x ? t('hcSame') : ''}</span>`}</div>`;
    }).join('');
  }
  function hcCardHTML() {
    if (!db.members.length) return '';
    const c = hcCfg();
    const f = (k, label, max) => `<div><label class="field-l" for="hc-${k}">${label}</label><input id="hc-${k}" class="field num" type="number" min="0" max="${max}" inputmode="numeric" data-inp="hc" data-k="${k}" value="${c[k]}"></div>`;
    return `<div class="card hc-card"><div class="card-h"><h3>${ic('chart')}${t('hcTitle')}</h3>${foldBtn('hc')}</div>
      ${!ui.statOpen.hc ? '' : `<div class="hc-grid">${f('base', t('hcBase'), 300)}${f('pct', t('hcPct'), 100)}${f('games', t('hcGames'), 200)}</div>
      <p class="hint">${t('hcFormula', HDCP_MAX)}</p>
      <div class="hc-list" id="hcList">${hcListHTML()}</div>
      <button class="btn gold block" data-act="hcApplyAll">${ic('check')}${t('hcApplyAll')}</button>
      <p class="hint hc-note">${t('hcNote')}</p>`}</div>`;
  }
  /* ───────── Render: members tab ───────── */
  function renderMembers() {
    const list = membersByName().map((m) => {
      if (ui.editId === m.id) {
        return `<div class="mcard editing">
          <div class="medit"><input id="eName" class="field" value="${esc(m.name)}" maxlength="20" aria-label="${t('memberName')}">
            <label class="hd hd-edit"><input id="eH" class="field num sm" type="number" min="0" max="100" inputmode="numeric" aria-label="${t('hdcp')}" value="${toInt(m.handicap)}"></label></div>
          <div class="mbtns"><button class="icon-btn" data-act="saveMember" data-id="${esc(m.id)}" aria-label="${t('save')}" style="color:var(--gold)">${ic('check')}</button>
          <button class="icon-btn" data-act="cancelEdit" aria-label="${t('cancel')}">${ic('x')}</button></div></div>`;
      }
      const st = memberStats(m.id);
      return `<div class="mcard">
        <div class="minfo"><b><span>${esc(m.name)}</span><em class="tag">${t('hdcp')} ${toInt(m.handicap)}</em></b>
          <div class="mstats">${st.n ? t('statLine', st.n, st.avg, st.hi) : t('noGames')}</div></div>
        <div class="mbtns"><button class="icon-btn" data-act="editMember" data-id="${esc(m.id)}" aria-label="edit">${ic('edit')}</button>
        <button class="icon-btn danger" data-act="delMember" data-id="${esc(m.id)}" aria-label="${t('delete')}">${ic('trash')}</button></div></div>`;
    }).join('');
    return `<div class="page-h"><div><div class="eyebrow">Members</div><h2 class="display">${t('membersTitle')}</h2></div><span class="muted">${t('memberCount', db.members.length)}</span></div>
      <div class="card">
        <div class="card-h"><h3>${ic('userPlus')}${t('addMember')}</h3></div>
        <div class="add-grid">
          <div><label class="field-l" for="mName">${t('memberName')}</label><input id="mName" class="field" maxlength="20" placeholder="${t('newMemberPh')}" enterkeyhint="done"></div>
          <div><label class="field-l" for="mH">${t('defaultHdcp')}</label><input id="mH" class="field num" type="number" min="0" max="100" inputmode="numeric" placeholder="0"></div>
        </div>
        <button class="btn gold block" data-act="addMember">${ic('plus')}${t('addMember')}</button>
      </div>
      ${hcCardHTML()}
      ${db.members.length ? `<div class="mlist">${list}</div>` : `<div class="empty">${esc(t('noMembersYet')).replace('\n', '<br>')}</div>`}`;
  }
  function addMember(name, hd) {
    name = (name || '').trim();
    if (!name) { toast(t('nameRequired')); return null; }
    if (db.members.some((m) => m.name === name)) { toast(t('dupName')); return null; }
    const m = { id: uid(), name, handicap: toHdcp(hd) };
    db.members.push(m);
    save();
    toast(t('added', name));
    return m;
  }

  /* ───────── Render: cost tab ───────── */
  function rowsFromSession(s) {
    return playersByName(s).map((p) => {
      const played = s.games.filter((g) => entryScore(g, p.id) !== null).length;
      return { id: p.id, name: pname(p), on: true, games: played || 1, shoes: true };
    });
  }
  function costDoc() {
    if (db.costs[ui.date]) return db.costs[ui.date];
    if (!ui.cdraft || ui.cdraft.date !== ui.date) {
      const s = db.sessions[ui.date];
      ui.cdraft = { date: ui.date, gameFee: db.feeDefaults.gameFee, shoeFee: db.feeDefaults.shoeFee, rows: hasRecord(s) ? rowsFromSession(s) : [] };
    }
    return ui.cdraft;
  }
  const commitCost = (c) => { db.costs[c.date] = c; save(); };
  const baseAmount = (r, c) => (r.on ? r.games * c.gameFee + (r.shoes ? c.shoeFee : 0) : 0);
  // Extra costs (drinks, snacks…): 'split' divides the amount among the chosen people (everyone included
  // when none are chosen); 'one' charges it all to the single chosen person. Won shares are whole numbers.
  function extraPayers(x, c) {
    const onIds = c.rows.filter((r) => r.on).map((r) => r.id);
    const who = (x.who || []).filter((id) => onIds.includes(id));
    if (x.mode === 'one') return who.slice(0, 1);
    return who.length ? who : onIds;
  }
  // Exact split: the amount is divided in the smallest unit (1 won or 1 cent) and any remainder goes to
  // the first payers, so the shares always add up to the item's amount.
  function splitShare(amount, payers, id) {
    const i = payers.indexOf(id);
    if (i < 0 || !amount) return 0;
    const unit = hasCents() ? 0.01 : 1, units = Math.round(amount / unit), base = Math.floor(units / payers.length);
    return Math.round((base + (i < units - base * payers.length ? 1 : 0)) * unit * 100) / 100;
  }
  function extraShare(r, c) {
    if (!r.on) return 0;
    return (c.extras || []).reduce((sum, x) => sum + splitShare(x.amount, extraPayers(x, c), r.id), 0);
  }
  // Side bets, settled from that day's scores: the lowest bowler ('low') or the lowest team ('team') loses, per game
  // or on the day's total, with or without handicap. Each loser pays the amount, and it is split back among everyone
  // ('pool': all players pay less) or among the winners only ('others'), so the day's total never changes. Practice games, ties for last by everyone, and games
  // still being entered frame by frame are left out. Only people included in the sheet and on the record take part.
  function betResult(b, c) {
    const s = db.sessions[c.date];
    if (!hasRecord(s)) return { err: 'betNoRecord' };
    if (b.kind === 'team' && !s.teamMode) return { err: 'betNoTeam' };
    const onIds = new Set(c.rows.filter((r) => r.on).map((r) => r.id));
    const ppl = playersByName(s).filter((p) => onIds.has(p.id));
    const sc = (g, p) => {
      const e = g.entries[p.id], v = entryScore(g, p.id);
      if (v === null) return null;
      if (g.mode === 'frame' && e && e.rolls.length && finalScore(e) === null && !frameState(e.rolls).done) return undefined; // in progress
      return v + (b.hdcp ? toInt(p.hdcp) : 0);
    };
    const games = usedGames(s).map((g, gi) => ({ g, gi })).filter((x) => !isPractice(s, x.gi));
    const units = [];
    const decide = (label, vals, gi = -1) => { // vals: [{key, v, ids}] → the lowest side(s) lose, unless everyone ties
      vals = vals.filter((x) => x.v !== null);
      if (vals.length < 2) return;
      const min = Math.min(...vals.map((x) => x.v)), lose = vals.filter((x) => x.v === min);
      if (lose.length === vals.length) return;
      const losers = lose.flatMap((x) => x.ids).filter((id) => onIds.has(id));
      if (losers.length) units.push({ label, lose, losers, gi });
    };
    const teamVals = (score) => Array.from({ length: s.teamCount }, (_, ti) => {
      const ps = s.players.filter((p) => p.team === ti);
      let v = null;
      ps.forEach((p) => { const x = score(p); if (x !== null) v = (v || 0) + x; });
      return { key: ti, v, ids: ps.map((p) => p.id) };
    });
    if (b.basis === 'game') {
      games.forEach(({ g, gi }) => {
        if (ppl.some((p) => sc(g, p) === undefined)) return;
        const label = `${gi + 1}G`;
        if (b.kind === 'team') decide(label, teamVals((p) => sc(g, p) ?? null), gi);
        else decide(label, ppl.map((p) => ({ key: p.id, v: sc(g, p), ids: [p.id] })), gi);
      });
    } else {
      const total = (p) => { let v = null; games.forEach(({ g }) => { const x = sc(g, p); if (x !== null && x !== undefined) v = (v || 0) + x; }); return v; };
      if (b.kind === 'team') decide(t('betDayShort'), teamVals(total));
      else decide(t('betDayShort'), ppl.map((p) => ({ key: p.id, v: total(p), ids: [p.id] })));
    }
    const pay = {};
    const add = (id, v) => { pay[id] = Math.round(((pay[id] || 0) + v) * 100) / 100; };
    let pool = 0;
    units.forEach((u) => {
      const winners = ppl.map((p) => p.id).filter((id) => !u.losers.includes(id));
      if (b.what === 'fees') {
        // The losers cover the winners' game fees (that game's fee for each winner who bowled it, or every game
        // on the sheet for the day's total), split evenly among the losers. Shoes and extras stay with each person.
        // With shoes, a winner's shoe rental moves too: all of it on the day's total, or spread over the games they
        // bowled for each game (rounded to the won/cent, so a few won may stay with them).
        const row = (id) => c.rows.find((r) => r.id === id) || {};
        const shoe = (id) => (b.shoes && row(id).shoes ? c.shoeFee : 0);
        const bowled = (id) => games.filter(({ g }) => entryScore(g, id) !== null).length || 1;
        const unit = hasCents() ? 0.01 : 1, rnd = (v) => Math.round(Math.round(v / unit) * unit * 100) / 100;
        const fee = (id) => (u.gi >= 0 ? (entryScore(s.games[u.gi], id) !== null ? c.gameFee + rnd(shoe(id) / bowled(id)) : 0) : (row(id).games || 0) * c.gameFee + shoe(id));
        u.sum = Math.round(winners.reduce((a, id) => a + fee(id), 0) * 100) / 100;
        winners.forEach((id) => add(id, -fee(id)));
        u.losers.forEach((id) => add(id, splitShare(u.sum, u.losers, id)));
      } else {
        u.sum = (b.amount || 0) * u.losers.length;
        const back = b.to === 'others' ? winners : ppl.map((p) => p.id);
        u.losers.forEach((id) => add(id, b.amount || 0));
        back.forEach((id) => add(id, -splitShare(u.sum, back, id)));
      }
      pool += u.sum;
    });
    return { units, pay, pool: Math.round(pool * 100) / 100, teams: b.kind === 'team' };
  }
  const betShare = (r, c) => (r.on ? Math.round((c.bets || []).reduce((a, b) => a + (betResult(b, c).pay?.[r.id] || 0), 0) * 100) / 100 : 0);
  const betsPool = (c) => (c.bets || []).reduce((a, b) => a + (betResult(b, c).pool || 0), 0);
  const rowAmount = (r, c) => (r.on ? Math.round((baseAmount(r, c) + extraShare(r, c) + betShare(r, c)) * 100) / 100 : 0);
  const extrasTotal = (c) => (c.extras || []).reduce((a, x) => a + (extraPayers(x, c).length ? x.amount || 0 : 0), 0);
  const rowName = (r) => (memberById(r.id) ? memberById(r.id).name : r.name);
  function costTotals(c) {
    const on = c.rows.filter((r) => r.on);
    const unpaid = on.filter((r) => !r.paid);
    return { people: on.length, games: on.reduce((a, r) => a + r.games, 0), total: Math.round(on.reduce((a, r) => a + rowAmount(r, c), 0) * 100) / 100,
      unpaid: unpaid.length, unpaidSum: Math.round(unpaid.reduce((a, r) => a + rowAmount(r, c), 0) * 100) / 100 };
  }
  // Team view of the cost sheet: rows grouped by the team each person played on that day.
  function costTeams(c) {
    const s = db.sessions[c.date];
    if (!hasRecord(s) || !s.teamMode) return null;
    const teamOf = (id) => { const p = s.players.find((x) => x.id === id); return p ? p.team : -1; };
    const groups = [];
    for (let ti = -1; ti < s.teamCount; ti++) {
      const rows = rowsByName(c.rows).filter((r) => r.on && teamOf(r.id) === ti);
      if (ti === -1 && !rows.length) continue;
      groups.push({ ti, rows, games: rows.reduce((a, r) => a + r.games, 0), total: Math.round(rows.reduce((a, r) => a + rowAmount(r, c), 0) * 100) / 100 });
    }
    return groups.sort((a, b) => (a.ti === -1) - (b.ti === -1));
  }
  const costTeamLabel = (c, ti) => (ti === -1 ? t('noTeam') : teamLabel(db.sessions[c.date], ti));
  function costTeamsHTML(c, groups) {
    return `<div class="tcosts">${groups.map((g) => `<div class="tsec ${g.ti >= 0 ? 'tc' + g.ti : 'tcx'}">
        <div class="tsec-h">${g.ti >= 0 ? `<span class="team-badge t${g.ti}">${TEAMS[g.ti]}</span>` : ''}<b>${esc(costTeamLabel(c, g.ti))}</b>
          <span class="amt">${fmtMoney(g.total)}</span></div>
        <div class="tcost-meta">${t('nPeople', g.rows.length)} · ${g.games}${t('gUnit')}</div>
        ${g.rows.length ? `<div class="tcost-list">${g.rows.map((r) => `<div class="tcost-row ${r.paid ? 'is-paid' : ''}"><span class="pname">${r.paid ? ic('check') : ''}${esc(rowName(r))}</span>
          <small>${r.games}G${r.shoes ? ' · ' + t('shoes') : ''}</small><b>${fmtDue(rowAmount(r, c))}</b></div>`).join('')}</div>`
          : `<div class="tsec-empty">${t('teamEmpty')}</div>`}
      </div>`).join('')}</div>`;
  }
  function extraHint(x, c) {
    const payers = extraPayers(x, c);
    if (!payers.length) return x.mode === 'one' ? t('extraPickOne') : t('extraNoOne');
    if (x.mode === 'one') return t('extraOneHint', rowName(c.rows.find((r) => r.id === payers[0])), fmtMoney(x.amount || 0));
    return t('extraSplitHint', payers.length, fmtMoney(splitShare(x.amount || 0, payers, payers[payers.length - 1])));
  }
  function extrasCardHTML(c) {
    const ppl = rowsByName(c.rows).filter((r) => r.on);
    const items = (c.extras || []).map((x) => {
      const payers = extraPayers(x, c);
      return `<div class="xitem">
        <div class="xitem-top">
          <input class="field xlabel" type="text" maxlength="20" placeholder="${t('extraLabelPh')}" data-inp="extraLabel" data-id="${esc(x.id)}" value="${esc(x.label)}">
          <div class="fee xamt">${moneyInput('amount', x.amount, 'extraAmt', x.id)}</div>
          <button class="x-btn" data-act="extraDel" data-id="${esc(x.id)}" aria-label="${t('delete')}">${ic('x')}</button>
        </div>
        <div class="seg xmode">
          <button class="${x.mode !== 'one' ? 'on' : ''}" data-act="extraMode" data-id="${esc(x.id)}" data-v="split">${ic('users')}${t('extraSplit')}</button>
          <button class="${x.mode === 'one' ? 'on' : ''}" data-act="extraMode" data-id="${esc(x.id)}" data-v="one">${ic('userPlus')}${t('extraOne')}</button>
        </div>
        ${ppl.length ? `<div class="chips xwho">${ppl.map((r) => `<button class="chip ${payers.includes(r.id) ? 'on' : ''}" data-act="extraWho" data-id="${esc(x.id)}" data-p="${esc(r.id)}">${payers.includes(r.id) ? ic('check') : ''}${esc(rowName(r))}</button>`).join('')}</div>` : ''}
        <p class="hint xhint" id="xh-${esc(x.id)}">${esc(extraHint(x, c))}</p>
      </div>`;
    }).join('');
    return `<div class="card">
      <div class="card-h"><h3>${ic('receipt')}${t('extraCosts')}</h3><button class="btn sm ghost" data-act="extraAdd">${ic('plus')}${t('extraAdd')}</button></div>
      ${items || `<p class="hint">${t('extraEmpty')}</p>`}
    </div>`;
  }
  // Small note under a name on the settle list: "기타 +2,000원 · 내기 +3,000원"
  const shareNote = (r, c) => [extraShare(r, c) ? `${t('extraShort')} +${fmtMoney(extraShare(r, c))}` : '', betShare(r, c) ? `${t('betShort')} ${fmtSigned(betShare(r, c))}` : ''].filter(Boolean).join(' · ');
  // A share below zero (a winner credited more than they owe) is money handed back: "1,000원 받기"
  const fmtDue = (v) => (v < 0 ? t('getBack', fmtMoney(-v)) : fmtMoney(v));
  const fmtSigned = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmtMoney(Math.abs(v));
  // Results of one bet: who lost each game (or the day) and each person's net amount.
  function betResultHTML(b, c) {
    const res = betResult(b, c);
    if (res.err) return `<p class="hint">${t(res.err)}</p>`;
    if (!res.units.length) return `<p class="hint">${t('betNone')}</p>${b.what === 'fees' ? '' : `<p class="hint bet-to-hint">${esc(betToHint(b, c))}</p>`}`;
    const s = db.sessions[c.date];
    const who = (u) => u.lose.map((x) => `${esc(res.teams ? teamLabel(s, x.key) : rowName(c.rows.find((r) => r.id === x.key) || { id: x.key, name: '?' }))} <small>${x.v}</small>`).join(', ');
    // Everyone in the bet: what they pay in all, with this bet's change beside it — "김철수 0원 (−10,500원)"
    const net = rowsByName(c.rows).filter((r) => r.on && db.sessions[c.date].players.some((p) => p.id === r.id));
    const hint = b.what === 'fees' ? '' : betToHint(b, c);
    return `<div class="bet-units">${res.units.map((u) => `<div class="bet-unit"><em>${esc(u.label)}</em><span>${who(u)}</span></div>`).join('')}</div>
      ${hint ? `<p class="hint bet-to-hint">${esc(hint)}</p>` : ''}
      ${net.length ? `<div class="bet-net">${net.map((r) => { const d = res.pay[r.id] || 0; return `<span>${esc(rowName(r))} <b>${fmtDue(rowAmount(r, c))}</b>${d ? ` <small class="${d > 0 ? 'minus' : 'plus'}">(${fmtSigned(d)})</small>` : ''}</span>`; }).join('')}</div>` : ''}`;
  }
  // One line under the pot buttons saying, with real names and amounts, where a fixed bet's money goes:
  // "1G 예시: 최지은 님이 2,000원 더 내고, 4명 모두 500원씩 덜 내요".
  function betToHint(b, c) {
    if (!b.amount) return t('betHintNoAmt');
    const res = betResult(b, c), others = b.to === 'others';
    const u = res.units && res.units[0];
    if (!u) return t(others ? 'betHintOthersGen' : 'betHintPoolGen', fmtMoney(b.amount));
    const s = db.sessions[c.date], name = (id) => rowName(c.rows.find((r) => r.id === id) || { id, name: '?' });
    const who = res.teams ? t('betWhoTeam', u.lose.map((x) => teamLabel(s, x.key)).join('·'), u.losers.length)
      : u.losers.length === 1 ? t('betWhoOne', name(u.losers[0])) : t('betWhoMany', u.losers.map(name).join('·'));
    const n = res.units.length > 1 ? t('betHintEx', u.label) : '';
    const ppl = playersByName(s).filter((p) => c.rows.some((r) => r.on && r.id === p.id)).length;
    const back = others ? ppl - u.losers.length : ppl;
    if (back < 1) return '';
    const per = b.amount * u.losers.length / back, unit = hasCents() ? 0.01 : 1;
    const perTxt = Math.abs(per / unit - Math.round(per / unit)) < 1e-9 ? fmtMoney(per) : t('betAbout', fmtMoney(Math.round(per / unit) * unit));
    return n + t(others ? 'betHintOthers' : 'betHintPool', who, fmtMoney(b.amount), back, perTxt);
  }
  function betsCardHTML(c) {
    const s = db.sessions[c.date], teams = hasRecord(s) && s.teamMode;
    const seg = (b, key, opts) => `<div class="seg bseg">${opts.map(([v, label]) => `<button class="${b[key] === v ? 'on' : ''}" data-act="betSet" data-id="${esc(b.id)}" data-k="${key}" data-v="${v}">${label}</button>`).join('')}</div>`;
    const items = (c.bets || []).map((b) => `<div class="xitem bitem">
        <div class="xitem-top">
          ${seg(b, 'kind', [['low', t('betLow')], ['team', t('betTeam')]])}
          <button class="x-btn" data-act="betDel" data-id="${esc(b.id)}" aria-label="${t('delete')}">${ic('x')}</button>
        </div>
        <div class="bet-row">${seg(b, 'basis', [['game', t('betPerGame')], ['day', t('betDay')]])}
          <button class="pill ${b.hdcp ? 'on' : ''}" data-act="betHdcp" data-id="${esc(b.id)}" aria-pressed="${b.hdcp}">${b.hdcp ? ic('check') : ''}${t('betHdcp')}</button></div>
        <div class="bet-what">${seg({ id: b.id, what: b.what || 'fixed' }, 'what', [['fees', t('betFees')], ['fixed', t('betFixed')]])}</div>
        ${b.what === 'fees' ? `<div class="bet-fees"><p class="hint bet-fees-hint">${t(b.shoes ? 'betFeesHintShoes' : 'betFeesHint')}</p>
          <button class="pill ${b.shoes ? 'on' : ''}" data-act="betShoes" data-id="${esc(b.id)}" aria-pressed="${!!b.shoes}">${b.shoes ? ic('check') : ic('shoe')}${t('shoesIncl')}</button></div>` : `<div class="bet-amt"><span class="field-l">${t('betAmount')}</span><div class="fee xamt">${moneyInput('amount', b.amount, 'betAmt', b.id)}</div></div>
        ${seg(b, 'to', [['pool', t('betToPool')], ['others', t('betToOthers')]])}`}
        <div class="bet-res" id="br-${esc(b.id)}">${betResultHTML(b, c)}</div>
      </div>`).join('');
    return `<div class="card bets-card">
      <div class="card-h"><h3>${ic('dice')}${t('betTitle')}</h3><button class="btn sm ghost" data-act="betAdd">${ic('plus')}${t('betAdd')}</button></div>
      ${items || `<p class="hint">${t(teams ? 'betEmptyTeam' : 'betEmpty')}</p>`}
    </div>`;
  }
  function costTotalsHTML(c) {
    const x = costTotals(c);
    return `<div class="eyebrow">${t('grandTotal')}</div>
      <div class="hero-total">${fmtMoney(x.total)}</div>
      <div class="hero-grid"><div><small>${t('people')}</small><b>${x.people}</b></div><div><small>${t('totalGames')}</small><b>${x.games}</b></div>
        ${extrasTotal(c) ? `<div class="hero-wide"><small>${t('extraCosts')}</small><b>${fmtMoney(extrasTotal(c))}</b></div>` : ''}
        ${betsPool(c) ? `<div class="hero-wide"><small>${t('betPool')}</small><b>${fmtMoney(betsPool(c))}</b></div>` : ''}
        ${x.people ? `<div class="hero-wide paid-sum ${x.unpaid ? '' : 'done'}"><small>${x.unpaid ? t('unpaidLeft', x.unpaid) : t('allPaid')}</small><b>${x.unpaid ? fmtMoney(x.unpaidSum) : ic('check')}</b></div>` : ''}</div>`;
  }
  function renderCost() {
    const c = costDoc();
    const inRows = new Set(c.rows.map((r) => r.id));
    const rows = rowsByName(c.rows).map((r) => `<div class="crow ${r.on ? '' : 'off'} ${r.on && r.paid ? 'is-paid' : ''}">
        <div class="crow-top">
          <button class="check ${r.on ? 'on' : ''}" data-act="costToggle" data-id="${esc(r.id)}" aria-label="include">${ic('check')}</button>
          <span class="pname">${esc(rowName(r))}<small class="xshare" id="xs-${esc(r.id)}">${shareNote(r, c)}</small></span>
          <span class="amt" id="amt-${esc(r.id)}">${fmtDue(rowAmount(r, c))}</span>
          ${r.on ? `<button class="paid-btn ${r.paid ? 'on' : ''}" data-act="costPaid" data-id="${esc(r.id)}" aria-pressed="${!!r.paid}">${ic('check')}${t('paid')}</button>` : ''}
        </div>
        <div class="crow-bot">
          <div class="stepper"><button data-act="costGames" data-id="${esc(r.id)}" data-d="-1">−</button><b>${r.games}</b><small>G</small><button data-act="costGames" data-id="${esc(r.id)}" data-d="1">+</button></div>
          <button class="pill ${r.shoes ? 'on' : ''}" data-act="costShoe" data-id="${esc(r.id)}">${ic('shoe')}${t('shoesIncl')}</button>
          <button class="x-btn" data-act="costRemove" data-id="${esc(r.id)}" aria-label="${t('delete')}">${ic('x')}</button>
        </div></div>`).join('');
    const others = membersByName().filter((m) => !inRows.has(m.id));
    const groups = costTeams(c), teamView = !!groups && ui.costView === 'team';
    return `<div class="page-h"><div><div class="eyebrow">Settlement</div><h2 class="display">${t('costTitle')}<span class="h-date">${esc(dateMid(c.date))}</span></h2></div></div>
      ${calendarHTML()}
      <div class="card">
        <div class="cur-row"><span class="label">${t('currency')}</span>
          <div class="seg cur-seg">${CURRENCIES.map((cc) => `<button class="${currency() === cc ? 'on' : ''}" data-act="currency" data-v="${cc}">${t('cur' + cc)}</button>`).join('')}</div></div>
        <div class="fee-grid">
          <label class="fee"><span>${t('gameFee')} <small>· ${t('perGame')}</small></span>${moneyInput('gameFee', c.gameFee)}</label>
          <label class="fee"><span>${t('shoeFee')} <small>· ${t('perPerson')}</small></span>${moneyInput('shoeFee', c.shoeFee)}</label>
        </div>
      </div>
      <div class="card">
        <div class="card-h"><h3>${ic('users')}${teamView ? t('teamSettle') : t('perPersonTitle')}</h3><button class="btn sm ghost" data-act="costLoad">${ic('download')}${t('loadFromRecord')}</button></div>
        ${groups ? `<div class="seg" style="margin-bottom:12px">
          <button class="${teamView ? '' : 'on'}" data-act="costView" data-v="person">${ic('users')}${t('byPerson')}</button>
          <button class="${teamView ? 'on' : ''}" data-act="costView" data-v="team">${ic('crown')}${t('byTeam')}</button></div>` : ''}
        ${teamView ? costTeamsHTML(c, groups) : rows ? `<div class="clist">${rows}</div>` : `<p class="hint">${t('costEmpty')}</p>`}
        ${others.length && !teamView ? `<div class="divider"></div><div class="field-l">${t('addPerson')}</div>
          <div class="chips">${others.map((m) => `<button class="chip dashed" data-act="costAdd" data-id="${esc(m.id)}">${ic('plus')}${esc(m.name)}</button>`).join('')}</div>` : ''}
      </div>
      ${extrasCardHTML(c)}
      ${betsCardHTML(c)}
      <div class="card hero" id="costTotals">${costTotalsHTML(c)}</div>
      <div class="actions">
        <button class="btn ghost" data-act="costImg" data-mode="save">${ic('download')}${t('saveImage')}</button>
        <button class="btn gold" data-act="costImg" data-mode="share">${ic('share')}${t('share')}</button>
      </div>`;
  }
  function refreshCostNumbers() {
    const c = costDoc();
    c.rows.forEach((r) => {
      const el = $(`#amt-${r.id}`); if (el) el.textContent = fmtDue(rowAmount(r, c));
      const xs = $(`#xs-${r.id}`); if (xs) xs.textContent = shareNote(r, c);
    });
    (c.extras || []).forEach((x) => { const h = $(`#xh-${x.id}`); if (h) h.textContent = extraHint(x, c); });
    (c.bets || []).forEach((b) => {
      const h = $(`#br-${b.id}`); if (h) h.innerHTML = betResultHTML(b, c);
    });
    $('#costTotals').innerHTML = costTotalsHTML(c);
    const tc = $('.tcosts'), groups = tc && costTeams(c);
    if (groups) tc.outerHTML = costTeamsHTML(c, groups);
  }

  /* ───────── Render: stats tab ───────── */
  // Every scored game a member played, oldest first.
  // Start date (inclusive) of the selected stats period; '' means all time.
  function periodFrom() {
    const d = new Date();
    if (ui.statPeriod === 'month') return ymd(new Date(d.getFullYear(), d.getMonth(), 1));
    if (ui.statPeriod === '3m') return ymd(new Date(d.getFullYear(), d.getMonth() - 3, d.getDate() + 1));
    if (ui.statPeriod === 'year') return `${d.getFullYear()}-01-01`;
    return '';
  }
  // "2026.10.01 ~ 2026.10.30" for the selected period (all time starts at the first record).
  function periodRange() {
    const dot = (k) => k.replace(/-/g, '.');
    const first = Object.values(db.sessions).filter(hasRecord).map((x) => x.date).sort()[0];
    const from = periodFrom() || first;
    return from ? `${dot(from)} ~ ${dot(ymd(new Date()))}` : t('noStats');
  }
  // A member's scored games in the stats period, oldest first. Practice games are left out unless
  // `withPractice` is set (only the game-order card uses them, flagged with `prac`).
  function memberGames(id, withPractice) {
    const out = [], from = periodFrom();
    Object.values(db.sessions).sort((a, b) => a.date.localeCompare(b.date)).forEach((s) => {
      const p = s.players.find((x) => x.id === id);
      if (!p || s.date < from) return;
      usedGames(s).forEach((g, gi) => {
        const v = entryScore(g, id);
        const prac = isPractice(s, gi);
        if (v !== null && (withPractice || !prac)) out.push({ date: s.date, gi, score: v, hdcp: toInt(p.hdcp), prac, center: (s.info && s.info.center) || '' });
      });
    });
    return out;
  }
  function bySession(games) {
    const map = new Map();
    games.forEach((g) => {
      const x = map.get(g.date) || { date: g.date, games: 0, sum: 0, hdcp: 0, high: 0 };
      x.games++; x.sum += g.score; x.hdcp += g.hdcp; x.high = Math.max(x.high, g.score);
      map.set(g.date, x);
    });
    return [...map.values()].map((x) => ({ ...x, final: x.sum + x.hdcp, avg: Math.round(x.sum / x.games) }));
  }
  const avgOf = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);
  // Strike / spare figures from a member's games entered frame by frame and finished, in the stats period, practice excluded.
  // Every ball thrown at a full rack is a strike chance (10th-frame fill balls included); a non-strike full-rack ball
  // followed by another ball is a spare chance (anything left standing after it is an open frame); marked splits count
  // as split chances, converted when the next ball clears the rest.
  // A finished game with a strike or spare in every frame (the 10th counts by its first two balls).
  const isClean = (rolls) => frameState(rolls).done && splitFrames(rolls).every((f) => f[0] === 10 || f[0] + f[1] === 10);
  // Longest run of strikes in a game (balls thrown at a full rack; any other full-rack ball ends the run).
  function strikeStreak(rolls) {
    let best = 0, cur = 0;
    rolls.forEach((v, i) => { if (!frameState(rolls.slice(0, i)).fresh) return; cur = v === 10 ? cur + 1 : 0; best = Math.max(best, cur); });
    return best;
  }
  const isXXX = (rolls) => { const f = splitFrames(rolls)[9]; return f[0] === 10 && f[1] === 10 && f[2] === 10; };
  const blankTally = () => ({ games: 0, racks: 0, strikes: 0, chances: 0, spares: 0, splits: 0, splitMade: 0, done: 0, clean: 0, firstSum: 0, firstN: 0 });
  function tallyRolls(r, e) {
    const rolls = e.rolls;
    r.games++;
    // first-ball average: pins on the first ball of each frame (frames 1-10)
    splitFrames(rolls).forEach((f) => { if (f.length) { r.firstSum += f[0]; r.firstN++; } });
    if (frameState(rolls).done) { r.done++; if (isClean(rolls)) r.clean++; }
    rolls.forEach((v, i) => {
      if (!frameState(rolls.slice(0, i)).fresh) return;
      r.racks++;
      if (v === 10) { r.strikes++; return; }
      if (rolls[i + 1] === undefined) return;
      const made = v + rolls[i + 1] === 10;
      r.chances++; if (made) r.spares++;
      if ((e.splits || []).includes(i)) { r.splits++; if (made) r.splitMade++; }
    });
  }
  function frameStats(id) {
    const r = blankTally(), from = periodFrom();
    Object.values(db.sessions).forEach((s) => {
      if (s.date < from || !s.players.some((p) => p.id === id)) return;
      usedGames(s).forEach((g, gi) => {
        const e = g.entries[id];
        if (isPractice(s, gi) || !e || !e.rolls || !e.rolls.length || !frameState(e.rolls).done) return;
        tallyRolls(r, e);
      });
    });
    return r;
  }
  // One day's strike / spare table on the record tab: every bowler with frame-by-frame balls that day (practice game
  // excluded). Unlike the stats tab it counts games still in progress, so it fills in live while the day is bowled.
  function dayFramesHTML(s) {
    const rows = s.players.map((p) => {
      const r = blankTally();
      usedGames(s).forEach((g, gi) => { const e = g.entries[p.id]; if (!isPractice(s, gi) && e && e.rolls && e.rolls.length) tallyRolls(r, e); });
      return { p, r };
    }).filter((x) => x.r.racks).sort((a, b) => b.r.strikes - a.r.strikes || pct(b.r.spares, b.r.chances) - pct(a.r.spares, a.r.chances) || byName(pname(a.p), pname(b.p)));
    if (!rows.length) return '';
    const best = rows[0].r.strikes;
    const cell = (n, of) => `<b>${n}</b><small>${of ? `/${of}` : ''}${of ? ` · ${pct(n, of)}%` : ''}</small>`;
    return `<div class="card day-frames"><div class="card-h"><h3>${ic('frames')}${t('frameStats')}</h3><span class="muted">${t('frameOnly')}</span></div>
      <div class="tbl-wrap"><table class="tbl dft"><thead><tr><th class="nm">${t('name')}</th><th>${t('strikeRate')}</th><th>${t('spareRate')}</th><th>${t('openShort')}</th><th>${t('splitShort')}</th></tr></thead><tbody>
      ${rows.map(({ p, r }) => `<tr><td class="nm"><span class="nm-in">${s.teamMode ? `<span class="tl tl${p.team}">${TEAMS[p.team]}</span>&nbsp;` : ''}${esc(pname(p))}</span></td>
        <td class="${best && r.strikes === best ? 'tot' : ''}">${cell(r.strikes, r.racks)}</td><td>${cell(r.spares, r.chances)}</td>
        <td><b>${r.chances - r.spares}</b></td><td>${r.splits ? `<b>${r.splitMade}</b><small>/${r.splits}</small>` : '<span class="dim">–</span>'}</td></tr>`).join('')}
      </tbody></table></div></div>`;
  }
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  function frameStatsCard(id) {
    const f = frameStats(id);
    const head = `<div class="card-h"><h3>${ic('frames')}${t('frameStats')}</h3>${f.games ? `<span class="muted">${t('frameGamesN', f.games)}</span>` : ''}</div>`;
    if (!f.games) return `<div class="card">${head}<p class="hint">${t('frameStatsEmpty')}</p></div>`;
    return `<div class="card">${head}<div class="fstat-grid">
        <div><small>${t('strikeRate')}</small><b>${pct(f.strikes, f.racks)}<i>%</i></b><span>${f.strikes}/${f.racks}</span></div>
        <div><small>${t('spareRate')}</small><b>${pct(f.spares, f.chances)}<i>%</i></b><span>${f.spares}/${f.chances}</span></div>
        <div><small>${t('openPerGame')}</small><b>${(Math.round(((f.chances - f.spares) / f.games) * 10) / 10).toFixed(1)}</b><span>${t('openTotal', f.chances - f.spares)}</span></div>
        <div><small>${t('cleanGames')}</small><b>${pct(f.clean, f.done)}<i>%</i></b><span>${f.clean}/${f.done}</span></div>
        <div><small>${t('firstBall')}</small><b>${f.firstN ? (f.firstSum / f.firstN).toFixed(1) : '–'}</b><span>${t('firstBallSub')}</span></div>
        <div><small>${t('splitMade')}</small><b>${f.splits ? pct(f.splitMade, f.splits) + '<i>%</i>' : '–'}</b><span>${f.splitMade}/${f.splits}</span></div>
      </div></div>`;
  }

  // Stats tab: the member's averages by bowling centre in the period (games on days with a centre noted).
  function centerCard(games) {
    const map = new Map();
    games.forEach((g) => { if (g.center) (map.get(g.center) || map.set(g.center, []).get(g.center)).push(g.score); });
    const rows = [...map].map(([label, sc]) => ({ label, sc, avg: avgOf(sc) })).sort((a, b) => b.sc.length - a.sc.length || b.avg - a.avg);
    if (!rows.length) return '';
    const best = Math.max(...rows.map((r) => r.avg));
    return `<div class="card bc-card"><div class="card-h"><h3>${ic('mapPin')}${t('bcTitle')}</h3></div>
      <div class="order-list">${rows.map((r) => `<div class="order-row bc-row">
        <span class="order-n">${esc(r.label)}</span>
        <div class="order-bar"><i style="width:${(r.avg / 300) * 100}%"></i></div>
        <span class="order-v ${rows.length > 1 && r.avg === best ? 'best' : ''}">${r.avg}</span>
        <small>${t('highShort', Math.max(...r.sc))} · ${r.sc.length}${t('gUnit')}</small></div>`).join('')}</div></div>`;
  }

  /* ───────── Personal records & badges ───────── */
  // A member's records over all time (practice games excluded), walked in date order so each game is compared with
  // the games before it. Score badges use every game; frame badges (turkey, clean, split, 10th XXX) only finished
  // frame-by-frame games. `events` lists what each game achieved (for the record tab's "today's records").
  function memberRecords(id) {
    const R = { n: 0, best: null, bestDay: null, series: null, s600: null, over: {}, plus50: 0, frameGames: 0, turkeys: 0, streak: 0, clean: 0, splitMade: 0, xxx: 0, events: [] };
    let sum = 0;
    Object.values(db.sessions).sort((a, b) => a.date.localeCompare(b.date)).forEach((s) => {
      if (!s.players.some((p) => p.id === id)) return;
      let day = 0, dayN = 0;
      const dayGames = []; // [game index, score] of the day's counted games, for 3-game series
      usedGames(s).forEach((g, gi) => {
        const v = entryScore(g, id);
        if (v === null || isPractice(s, gi)) return;
        const ev = (type, value) => R.events.push({ date: s.date, gi, type, value });
        if (R.n && v > R.best.score) ev('pb', v);
        const first = [300, 250, 200].find((th) => v >= th && !R.over[th]);
        if (first) ev(first === 300 ? 'perfect' : 'first', first);
        [200, 250, 300].forEach((th) => { if (v >= th) (R.over[th] = R.over[th] || { date: s.date, n: 0 }).n++; });
        if (R.n >= 5 && v - sum / R.n >= 50) { R.plus50++; ev('plus50', Math.round(v - sum / R.n)); }
        const e = g.entries[id];
        if (e && e.rolls && e.rolls.length && frameState(e.rolls).done) {
          R.frameGames++;
          const st = strikeStreak(e.rolls);
          R.streak = Math.max(R.streak, st);
          if (st >= 3) { R.turkeys++; ev('turkey', st); }
          if (isClean(e.rolls)) { R.clean++; ev('clean', 1); }
          const sm = (e.splits || []).filter((i) => e.rolls[i] + e.rolls[i + 1] === 10).length;
          if (sm) { R.splitMade += sm; ev('split', sm); }
          if (isXXX(e.rolls)) { R.xxx++; ev('xxx', 1); }
        }
        if (!R.best || v > R.best.score) R.best = { score: v, date: s.date, gi };
        R.n++; sum += v; day += v; dayN++; dayGames.push([gi, v]);
      });
      if (!dayN) return;
      // 3-game series: any three games in a row on one day (practice game and unscored games skipped).
      let dayBest = null;
      for (let i = 0; i + 2 < dayGames.length; i++) {
        const tot = dayGames[i][1] + dayGames[i + 1][1] + dayGames[i + 2][1];
        if (!dayBest || tot > dayBest.sum) dayBest = { sum: tot, date: s.date, g1: dayGames[i][0] + 1, g3: dayGames[i + 2][0] + 1 };
      }
      if (dayBest) {
        if (!R.series || dayBest.sum > R.series.sum) R.series = dayBest;
        if (dayBest.sum >= 600) (R.s600 = R.s600 || { date: s.date, n: 0 }).n++;
      }
      if (R.bestDay && day > R.bestDay.sum) R.events.push({ date: s.date, gi: -1, type: 'bestDay', value: day });
      if (!R.bestDay || day > R.bestDay.sum) R.bestDay = { sum: day, games: dayN, date: s.date };
    });
    return R;
  }
  const dotDate = (k) => k.replace(/-/g, '.');
  function recordsCard(id) {
    const R = memberRecords(id);
    if (!R.n) return '';
    const tile = (label, val, sub, on, fr) => `<div class="rec-tile${on ? '' : ' off'}${fr ? ' fr' : ''}"><small>${label}</small><b>${val}</b><span>${sub}</span></div>`;
    const over = (th) => { const o = R.over[th]; return tile(th === 300 ? t('recPerfect') : t('recOver', th), o ? o.n : 0, o ? t('recFirstOn', dotDate(o.date)) : '', !!o); };
    const count = (label, n, sub) => tile(label, n, sub, n > 0, true);
    return `<div class="card rec-card"><div class="card-h"><h3>${ic('crown')}${t('recTitle')}</h3>${foldBtn('rec')}</div>
      ${!ui.statOpen.rec ? '' : `<p class="rec-note top">${ic('calendar')}${t('recAll')}</p><div class="rec-grid">
        ${tile(t('recBest'), R.best.score, `${dotDate(R.best.date)} · G${R.best.gi + 1}`, true)}
        ${tile(t('recBestDay'), R.bestDay.sum, `${dotDate(R.bestDay.date)} · ${t('recGamesN', R.bestDay.games)}`, true)}
        ${R.series ? tile(t('recSeries'), R.series.sum, t('recSeriesSub', dotDate(R.series.date), R.series.g1, R.series.g3), true) : tile(t('recSeries'), '–', '', false)}
        ${tile(t('rec600'), R.s600 ? R.s600.n : 0, R.s600 ? t('recFirstOn', dotDate(R.s600.date)) : '', !!R.s600)}
        ${over(200)}${over(250)}${over(300)}
        ${tile(t('recPlus50'), R.plus50, t('recPlus50Sub'), R.plus50 > 0)}
      </div>
      <p class="rec-note">${ic('frames')}${t('recFrameNote')}</p>
      ${R.frameGames ? `<div class="rec-grid">
        ${count(t('recTurkey'), R.turkeys, t('recStreak', R.streak))}
        ${count(t('recClean'), R.clean, t('recCleanSub', R.frameGames))}
        ${count(t('recSplit'), R.splitMade, '')}
        ${count(t('recXXX'), R.xxx, '')}
      </div>` : `<p class="hint">${t('frameStatsEmpty')}</p>`}`}</div>`;
  }
  // Record tab: what each bowler achieved on that day (new high game, first 200, turkey, clean game…).
  function dayBadgesHTML(s) {
    const rows = playersByName(s).map((p) => {
      const ev = memberRecords(p.id).events.filter((x) => x.date === s.date);
      if (!ev.length) return null;
      const of = (type) => ev.filter((x) => x.type === type);
      const top = (list) => list.reduce((a, b) => (b.value > a.value ? b : a));
      const gs = (list) => list.filter((x) => x.gi >= 0).map((x) => `G${x.gi + 1}`).join(' ');
      const items = [];
      if (of('perfect').length) items.push([t('evPerfect'), gs(of('perfect'))]);
      else {
        if (of('first').length) { const x = top(of('first')); items.push([t('evFirst', x.value), gs([x])]); }
        if (of('pb').length) { const x = top(of('pb')); items.push([t('evPb', x.value), gs([x])]); }
      }
      if (of('bestDay').length) items.push([t('evBestDay', of('bestDay')[0].value), '']);
      if (of('plus50').length) { const x = top(of('plus50')); items.push([t('evPlus50', x.value), gs([x])]); }
      const tk = of('turkey');
      if (tk.length) { const x = top(tk); items.push([x.value >= 4 ? t('evBagger', x.value) : t('evTurkey'), gs(tk), 1]); }
      if (of('clean').length) items.push([t('evClean'), gs(of('clean')), 1]);
      if (of('split').length) { const n = of('split').reduce((a, x) => a + x.value, 0); items.push([t('evSplit') + (n > 1 ? ` ×${n}` : ''), gs(of('split')), 1]); }
      if (of('xxx').length) items.push([t('evXXX'), gs(of('xxx')), 1]);
      return { p, items };
    }).filter(Boolean);
    if (!rows.length) return '';
    return `<div class="card day-rec"><div class="card-h"><h3>${ic('crown')}${s.date === ymd(new Date()) ? t('todayRec') : t('dayRec')}</h3></div>
      <div class="drec-list">${rows.map(({ p, items }) => `<div class="drec-row">
        <b class="drec-name">${s.teamMode ? `<span class="tl tl${p.team}">${TEAMS[p.team]}</span>&nbsp;` : ''}${esc(pname(p))}</b>
        <div class="drec-items">${items.map(([label, g, fr]) => `<span class="badge-pill${fr ? ' fr' : ''}">${esc(label)}${g ? `<small>${g}</small>` : ''}</span>`).join('')}</div>
      </div>`).join('')}</div></div>`;
  }

  // Single-series bar chart (baseline 0, thin rounded bars, max value labelled, tap/hover for value).
  // Single-series line chart: SVG path stretched to the plot box, dots/labels as HTML so they stay round.
  // Y axis is fitted to the data in 50-point steps; tap/hover a point (wide hit area) to see its value.
  function lineChart(points, title) {
    if (!points.length) return '';
    const vals = points.map((p) => p.value);
    const max = Math.max(...vals), min = Math.min(...vals);
    let lo = Math.max(0, Math.floor((min - 10) / 50) * 50), hi = Math.min(300, Math.ceil((max + 10) / 50) * 50);
    if (hi - lo < 100) { hi = Math.min(300, lo + 100); lo = Math.max(0, hi - 100); }
    const n = points.length;
    const x = (i) => ((i + 0.5) / n) * 100;
    const y = (v) => ((v - lo) / (hi - lo)) * 100;
    const grid = [];
    for (let v = lo; v <= hi; v += 50) grid.push(v);
    const every = Math.ceil(n / 6);
    const maxIdx = vals.lastIndexOf(max);
    const avg = Math.round(vals.reduce((a, b) => a + b, 0) / n);
    return `<div class="chart line" role="img" aria-label="${esc(title)}">
      <div class="chart-top"><div class="chart-tip">${esc(points[n - 1].tip)}</div><span class="chart-avg-key"><i></i>${t('avg')} ${avg}</span></div>
      <div class="chart-plot">
        ${grid.map((v) => `<div class="chart-grid" style="bottom:${y(v)}%"><span>${v}</span></div>`).join('')}
        <div class="chart-avg" style="bottom:${y(avg)}%"></div>
        <svg class="chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points="${points.map((p, i) => `${x(i)},${100 - y(p.value)}`).join(' ')}" vector-effect="non-scaling-stroke"/>
        </svg>
        ${points.map((p, i) => `<button class="chart-pt ${i === n - 1 ? 'on' : ''}" style="left:${x(i)}%;width:${100 / n}%" data-tip="${esc(p.tip)}" aria-label="${esc(p.tip)}">
          <i style="bottom:${y(p.value)}%"></i>${i === maxIdx ? `<em style="bottom:${y(p.value)}%">${p.value}</em>` : ''}</button>`).join('')}
      </div>
      <div class="chart-x">${points.map((p, i) => `<span>${(n - 1 - i) % every === 0 ? esc(p.label) : ''}</span>`).join('')}</div>
    </div>`;
  }
  function barChart(points, title) {
    if (!points.length) return '';
    const max = Math.max(...points.map((p) => p.value));
    const top = Math.max(100, Math.ceil((max * 1.12) / 50) * 50);
    const grid = [100, 200, 300].filter((v) => v < top);
    const every = Math.ceil(points.length / 6);
    const maxIdx = points.findIndex((p) => p.value === max);
    return `<div class="chart" role="img" aria-label="${esc(title)}">
      <div class="chart-tip">${esc(points[points.length - 1].tip)}</div>
      <div class="chart-plot">
        ${grid.map((v) => `<div class="chart-grid" style="bottom:${(v / top) * 100}%"><span>${v}</span></div>`).join('')}
        <div class="chart-bars">${points.map((p, i) => `<button class="chart-bar" data-tip="${esc(p.tip)}" aria-label="${esc(p.tip)}">
          ${i === maxIdx ? `<em style="bottom:${(p.value / top) * 100}%">${p.value}</em>` : ''}
          <i style="height:${Math.max(1.5, (p.value / top) * 100)}%"></i></button>`).join('')}</div>
      </div>
      <div class="chart-x">${points.map((p, i) => `<span>${(points.length - 1 - i) % every === 0 ? esc(p.label) : ''}</span>`).join('')}</div>
    </div>`;
  }
  function foldBtn(k) {
    const open = !!ui.statOpen[k];
    return `<button class="btn sm ghost" data-act="statFold" data-v="${k}" aria-expanded="${open}">${ic(open ? 'up' : 'down')}${t(open ? 'rosterHide' : 'rosterShow')}</button>`;
  }
  function renderStats() {
    const withGames = membersByName().map((m) => ({ m, games: memberGames(m.id) }));
    if (!ui.statId || !memberById(ui.statId)) {
      const best = withGames.slice().sort((a, b) => b.games.length - a.games.length)[0];
      ui.statId = best ? best.m.id : null;
    }
    let h = `<div class="page-h"><div><div class="eyebrow">Statistics</div><h2 class="display">${t('statsTitle')}</h2></div>
        <button class="btn sm ghost xlsx-btn" data-act="exportXlsx">${ic('download')}${t('exportXlsx')}</button></div>
      <div class="seg period">${[['all', 'periodAll'], ['month', 'periodMonth'], ['3m', 'period3m'], ['year', 'periodYear']].map(([v, k]) =>
        `<button class="${ui.statPeriod === v ? 'on' : ''}" data-act="statPeriod" data-v="${v}">${t(k)}</button>`).join('')}</div>
      <p class="period-note">${ic('calendar')}${periodRange()}</p>`;
    if (!ui.statId) return h + `<div class="empty">${esc(t('noMembersYet')).replace('\n', '<br>')}</div>`;
    h += `<div class="chips stat-pick">${withGames.map(({ m, games }) =>
      `<button class="chip ${m.id === ui.statId ? 'on' : ''}" data-act="statPick" data-id="${esc(m.id)}">${esc(m.name)}<small>${games.length}</small></button>`).join('')}</div>`;

    const m = memberById(ui.statId), games = memberGames(m.id), scores = games.map((g) => g.score);
    if (!games.length) return h + `<div class="empty">${ui.statPeriod === 'all' ? t('noStats') : t('noStatsPeriod')}</div>` + leaderboard(withGames) + attendanceCard();
    const sessions = bySession(games);
    const sd = (k) => dateShort(k).main;
    h += `<div class="card hero">
        <div class="row between"><div class="hero-name">${esc(m.name)}</div><span class="tag">${t('hdcp')} ${toInt(m.handicap)}</span></div>
        <div class="hero-avg"><span>${t('avg')}</span><div class="hero-total">${avgOf(scores)}</div></div>
        <div class="hero-grid four">
          <div><small>${t('games')}</small><b>${games.length}</b></div>
          <div><small>${t('high')}</small><b>${Math.max(...scores)}</b></div>
          <div><small>${t('low')}</small><b>${Math.min(...scores)}</b></div>
          <div><small>${t('over200')}</small><b>${scores.filter((v) => v >= 200).length}</b></div>
        </div>
        <p class="hero-note">${t('hdcpAvg')} <b>${avgOf(games.map((g) => g.score + g.hdcp))}</b> · ${t('sessionsN', sessions.length)}</p>
      </div>
      <div class="seg" style="margin-bottom:14px">
        <button class="${ui.statView !== 'final' ? 'on' : ''}" data-act="statView" data-v="game">${ic('frames')}${t('byGame')}</button>
        <button class="${ui.statView === 'final' ? 'on' : ''}" data-act="statView" data-v="final">${ic('calendar')}${t('byFinal')}</button>
      </div>`;

    if (ui.statView !== 'final') {
      const recent = games.slice(-20);
      // Game-order averages include practice games (the 1st game on practice days), unlike the other stats.
      const order = [], pracN = [];
      memberGames(m.id, true).forEach((g) => { (order[g.gi] = order[g.gi] || []).push(g.score); if (g.prac) pracN[g.gi] = (pracN[g.gi] || 0) + 1; });
      const bestAvg = Math.max(...order.filter(Boolean).map(avgOf));
      h += `<div class="card"><div class="card-h"><h3>${ic('chart')}${t('trendGames')}</h3><span class="muted">${t('lastGames', recent.length)}</span></div>
          ${lineChart(recent.map((g) => ({ value: g.score, label: sd(g.date), tip: `${sd(g.date)} · ${t('gameN', g.gi + 1)} · ${g.score}` })), t('trendGames'))}</div>
        <div class="card"><div class="card-h"><h3>${ic('next')}${t('gameOrder')}</h3>${foldBtn('order')}</div>
          ${!ui.statOpen.order ? '' : `<div class="order-list">${order.map((arr, i) => (arr ? `<div class="order-row">
            <span class="order-n">${t('gameN', i + 1)}</span>
            <div class="order-bar"><i style="width:${(avgOf(arr) / 300) * 100}%"></i></div>
            <span class="order-v ${avgOf(arr) === bestAvg ? 'best' : ''}">${avgOf(arr)}</span>
            <small>${t('highShort', Math.max(...arr))} · ${arr.length}${t('gUnit')}${pracN[i] ? ` · ${t('pracIncl', pracN[i])}` : ''}</small></div>` : '')).join('')}</div>`}</div>
        <div class="card"><div class="card-h"><h3>${ic('fileText')}${t('allGames')}<span class="muted rs-n">${games.length}</span></h3>${foldBtn('all')}</div>
          ${!ui.statOpen.all ? '' : `<div class="tbl-wrap ${games.length > 10 ? 'tbl-scroll' : ''}"><table class="tbl"><thead><tr><th class="nm">${t('date')}</th><th>${t('game')}</th><th>${t('score')}</th><th>${t('hdcp')}</th><th>${t('total')}</th></tr></thead><tbody>
          ${games.slice().reverse().map((g) => `<tr><td class="nm">${sd(g.date)} <small class="muted">${dateShort(g.date).wd}</small></td><td>G${g.gi + 1}</td>
            <td class="${g.score >= 200 ? 'tot' : ''}">${g.score}</td><td class="dim">${g.hdcp ? '+' + g.hdcp : 0}</td><td><b>${g.score + g.hdcp}</b></td></tr>`).join('')}
          </tbody></table></div>`}</div>`;
    } else {
      const recent = sessions.slice(-12);
      h += `<div class="card"><div class="card-h"><h3>${ic('chart')}${t('trendFinal')}</h3><span class="muted">${t('lastDays', recent.length)}</span></div>
          ${barChart(recent.map((x) => ({ value: x.avg, label: sd(x.date), tip: `${sd(x.date)} · ${t('avg')} ${x.avg} · ${t('total')} ${x.final}` })), t('trendFinal'))}</div>
        <div class="card"><div class="card-h"><h3>${ic('calendar')}${t('finalTable')}</h3><span class="muted">${t('sessionsN', sessions.length)}</span></div>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th class="nm">${t('date')}</th><th>${t('games')}</th><th>${t('scratch')}</th><th>${t('hdcp')}</th><th>${t('total')}</th><th>${t('avg')}</th></tr></thead><tbody>
          ${sessions.slice().reverse().map((x) => `<tr class="link-row" data-act="pick" data-date="${esc(x.date)}" data-goto="record"><td class="nm">${sd(x.date)} <small class="muted">${dateShort(x.date).wd}</small></td><td>${x.games}</td><td>${x.sum}</td>
            <td class="dim">${x.hdcp ? '+' + x.hdcp : 0}</td><td class="tot">${x.final}</td><td>${x.avg}</td></tr>`).join('')}
          </tbody></table></div><p class="hint" style="margin-top:8px">${t('tapRowHint')}</p></div>`;
    }
    // Then what doesn't depend on the by-game / by-date switch: frame analysis (period), records (all time), ranking (period).
    return h + frameStatsCard(m.id) + centerCard(games) + recordsCard(m.id) + leaderboard(withGames) + attendanceCard();
  }
  // Attendance in the stats period: meetups are days up to today with at least one score (rosters made ahead are left out);
  // a member attended when they are on that day's player list. "Last seen" looks at all time.
  function attendanceCard() {
    if (!db.members.length) return '';
    const from = periodFrom(), today = ymd(new Date());
    const past = Object.values(db.sessions).filter((s) => hasRecord(s) && s.date <= today && s.games.some((g) => gameHasScore(s, g)));
    const days = past.filter((s) => s.date >= from);
    const head = `<div class="card-h"><h3>${ic('calendar')}${t('attTitle')}${days.length ? `<span class="muted rs-n">${t('attNote', days.length)}</span>` : ''}</h3>${foldBtn('att')}</div>`;
    if (!ui.statOpen.att) return `<div class="card att-card">${head}</div>`;
    if (!days.length) return `<div class="card att-card">${head}<p class="hint">${t('attEmpty')}</p></div>`;
    const last = {};
    past.forEach((s) => s.players.forEach((p) => { if (!last[p.id] || s.date > last[p.id]) last[p.id] = s.date; }));
    const ago = (k) => { if (!k) return t('attNever'); const d = Math.round((parseYmd(today) - parseYmd(k)) / 864e5); return d ? t('attDaysAgo', d) : t('attToday'); };
    const rows = db.members.map((m) => ({ m, n: days.filter((s) => s.players.some((p) => p.id === m.id)).length, last: last[m.id] || '' }))
      .sort((a, b) => b.n - a.n || b.last.localeCompare(a.last) || byName(a.m.name, b.m.name));
    const top = rows[0].n;
    return `<div class="card att-card">${head}
      <div class="tbl-wrap"><table class="tbl att-tbl"><thead><tr><th class="nm">${t('name')}</th><th>${t('attDays')}</th><th class="att-rate">${t('attRate')}</th><th>${t('attLast')}</th></tr></thead><tbody>
      ${rows.map((x) => `<tr class="link-row ${x.m.id === ui.statId ? 'sel' : ''}" data-act="statPick" data-id="${esc(x.m.id)}"><td class="nm">${esc(x.m.name)}</td>
        <td class="${x.n && x.n === top ? 'tot' : x.n ? '' : 'dim'}">${x.n}</td>
        <td class="att-rate"><span class="att-bar"><i style="width:${pct(x.n, days.length)}%"></i></span><b>${pct(x.n, days.length)}%</b></td>
        <td class="dim">${ago(x.last)}</td></tr>`).join('')}
      </tbody></table></div></div>`;
  }
  function leaderboard(withGames) {
    const rows = withGames.filter((x) => x.games.length).map(({ m, games }) => {
      const sc = games.map((g) => g.score);
      return { m, n: sc.length, avg: avgOf(sc), high: Math.max(...sc) };
    }).sort((a, b) => b.avg - a.avg || b.high - a.high);
    if (!rows.length) return '';
    return `<div class="card"><div class="card-h"><h3>${ic('users')}${t('leaderboard')}</h3><span class="muted">${t('byAvg')}</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th class="nm">${t('name')}</th><th>${t('games')}</th><th>${t('avg')}</th><th>${t('high')}</th></tr></thead><tbody>
      ${rows.map((x, i) => `<tr class="link-row ${x.m.id === ui.statId ? 'sel' : ''}" data-act="statPick" data-id="${esc(x.m.id)}"><td><span class="rk ${i < 3 ? 'rk' + (i + 1) : ''}">${i + 1}</span></td>
        <td class="nm">${esc(x.m.name)}</td><td>${x.n}</td><td class="tot">${x.avg}</td><td>${x.high}</td></tr>`).join('')}
      </tbody></table></div></div>`;
  }

  /* ───────── Render: settings tab ───────── */
  function renderSettings() {
    const L = lang(), th = db.settings.theme;
    return `<div class="page-h"><div><div class="eyebrow">Settings</div><h2 class="display">${t('settingsTitle')}</h2></div></div>
      <div class="card">
        <div class="set-row"><span class="set-ic">${ic('globe')}</span><div><b>${t('language')}</b></div></div>
        <div class="seg">
          <button class="${L === 'ko' ? 'on' : ''}" data-act="lang" data-v="ko">한국어</button>
          <button class="${L === 'en' ? 'on' : ''}" data-act="lang" data-v="en">English</button>
        </div>
      </div>
      <div class="card">
        <div class="set-row"><span class="set-ic">${ic(th === 'dark' ? 'moon' : th === 'light' ? 'sun' : 'auto')}</span><div><b>${t('theme')}</b></div></div>
        <div class="seg">
          <button class="${th === 'light' ? 'on' : ''}" data-act="theme" data-v="light">${ic('sun')}${t('light')}</button>
          <button class="${th === 'dark' ? 'on' : ''}" data-act="theme" data-v="dark">${ic('moon')}${t('dark')}</button>
          <button class="${th === 'system' ? 'on' : ''}" data-act="theme" data-v="system">${ic('auto')}${t('system')}</button>
        </div>
      </div>
      <div class="card">
        <div class="set-row"><span class="set-ic">${ic('db')}</span><div><b>${t('data')}</b></div></div>
        <p class="hint">${t('dataNote')}</p>
        <p class="bk-status">${ic('shield')}<span>${backupStatus()}</span></p>
        <div class="data-btns">
          <button class="btn ghost" data-act="export">${ic('download')}${t('saveBackup')}</button>
          <button class="btn ghost" data-act="import">${ic('upload')}${t('importData')}</button>
          <button class="btn outline-red" data-act="reset">${ic('trash')}${t('resetData')}</button>
        </div>
      </div>
      <div class="card">
        <div class="set-row"><span class="set-ic">${ic('info')}</span><div><b>${t('appInfo')}</b></div></div>
        <div class="link-list">${[['bowling', 'pin'], ['guide', 'book'], ['privacy', 'shield'], ['terms', 'fileText'], ['oss', 'code']].map(([k, i]) =>
          `<button class="link-item" data-act="doc" data-k="${k}">${ic(i)}<span>${docOf(k).title}</span>${ic('right')}</button>`).join('')}${ui.adPrivacy ? `<button class="link-item" data-act="adPrivacy">${ic('shield')}<span>${t('adPrivacy')}</span>${ic('right')}</button>` : ''}</div>
      </div>
      <div class="about"><img src="icons/icon.svg" alt=""><h2 class="${lang() === 'ko' ? 'ko' : ''}">${brandHTML()}</h2><p>VERSION ${APP_VERSION}</p></div>`;
  }

  /* ───────── Documents (guide, policies) ───────── */
  const APP_VERSION = '1.0.14'; // the Play Store app version: tools/make-cap.mjs reads it as the app's versionName
  const docOf = (k) => (window.BB_DOCS[lang()] || window.BB_DOCS.ko)[k];
  function showDoc(k) {
    const d = docOf(k), m = $('#modal');
    m.className = 'modal doc-modal';
    m.innerHTML = `<div class="doc" role="dialog" aria-label="${esc(d.title)}">
        <div class="doc-h"><h2>${esc(d.title)}</h2><button class="icon-btn" data-r="1" aria-label="${t('close')}">${ic('x')}</button></div>
        <div class="doc-body">${d.html}</div></div>`;
    m.hidden = false;
    m.onclick = (e) => {
      if (!e.target.closest('[data-r]') && e.target !== m) return;
      m.hidden = true; m.onclick = null; m.className = 'modal';
    };
  }

  /* ───────── Theme ───────── */
  function applyTheme() {
    const th = db.settings.theme, root = document.documentElement;
    if (th === 'system') root.removeAttribute('data-theme'); else root.dataset.theme = th;
  }

  /* ───────── Toast & dialogs ───────── */
  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }
  function ask(msg, okLabel = t('ok'), danger = false) {
    return new Promise((resolve) => {
      const m = $('#modal');
      m.innerHTML = `<div class="dialog" role="dialog"><p>${esc(msg)}</p><div class="btns">
        <button class="btn ghost" data-r="0">${t('cancel')}</button><button class="btn ${danger ? 'red' : 'gold'}" data-r="1">${esc(okLabel)}</button></div></div>`;
      m.hidden = false;
      m.onclick = (e) => {
        const b = e.target.closest('[data-r]');
        if (!b && e.target !== m) return;
        m.hidden = true; m.onclick = null;
        resolve(!!(b && b.dataset.r === '1'));
      };
    });
  }
  // A dialog with several choices: opts = [[value, label, style]], shown after Cancel. Resolves to a value, or null.
  function choose(msg, opts) {
    return new Promise((resolve) => {
      const m = $('#modal');
      m.innerHTML = `<div class="dialog" role="dialog"><p>${esc(msg)}</p><div class="btns n${opts.length + 1}">
        <button class="btn ghost" data-r="">${t('cancel')}</button>${opts.map(([v, label, st]) => `<button class="btn ${st}" data-r="${esc(v)}">${esc(label)}</button>`).join('')}</div></div>`;
      m.hidden = false;
      m.onclick = (e) => {
        const b = e.target.closest('[data-r]');
        if (!b && e.target !== m) return;
        m.hidden = true; m.onclick = null;
        resolve((b && b.dataset.r) || null);
      };
    });
  }
  function showPreview(url) {
    const m = $('#modal');
    m.innerHTML = `<div class="dialog preview"><img src="${url}" alt=""><p>${t('longPress')}</p><button class="btn gold block" data-r="1">${t('close')}</button></div>`;
    m.hidden = false;
    m.onclick = (e) => { if (e.target.closest('[data-r]') || e.target === m) { m.hidden = true; m.onclick = null; } };
  }


  /* ───────── Draw: penalty roulette, random person, bowling order (record tab) ───────── */
  // The penalty list is kept in db.penalties once edited; until then the built-in list for the language is used
  // (amounts in won, converted to the current currency). A drawn penalty with an amount can be added to that
  // day's settle sheet as an extra paid by one person.
  let draw = null, drawTimer = null;
  const PEN_MAX = 20;
  function penalties() {
    if (Array.isArray(db.penalties)) return db.penalties;
    return t('penDefaults').split('|').map((x, i) => {
      const [label, won] = x.split(':');
      return { id: `pd${i}00`, label, amount: roundCur(toInt(won) * CUR_RATE[currency()], currency()) };
    });
  }
  const ownPenalties = () => (db.penalties = penalties().map((p) => ({ ...p })));
  function drawPool() {
    const s = sess();
    return hasRecord(s) ? playersByName(s).map((p) => ({ id: p.id, name: pname(p) })) : membersByName().map((m) => ({ id: m.id, name: m.name }));
  }
  // Today's last place (lowest total among people who bowled), offered first as the one who gets the penalty.
  function lastPlace() {
    const s = sess();
    if (!hasRecord(s)) return null;
    const st = playerStats(s).filter((x) => x.played > 0);
    return st.length > 1 ? st[st.length - 1].p.id : null;
  }
  function openDraw() {
    const pool = drawPool();
    draw = { mode: 'pen', result: null, who: lastPlace(), pool: pool.map((p) => p.id), order: null, edit: false, added: false, spinning: false };
    const m = $('#modal');
    m.className = 'modal doc-modal';
    m.hidden = false;
    m.onclick = (e) => { if (e.target === m) closeDraw(); };
    renderDraw();
  }
  function closeDraw() {
    clearTimeout(drawTimer); drawTimer = null; draw = null;
    const m = $('#modal');
    m.hidden = true; m.onclick = null; m.className = 'modal'; m.innerHTML = '';
  }
  function drawResultHTML() {
    const pool = drawPool(), nm = (id) => (pool.find((p) => p.id === id) || {}).name || '?';
    if (draw.mode === 'order') {
      if (!draw.order) return `<div class="draw-box"><span class="draw-idle">${t('drawReady')}</span></div>`;
      return `<ol class="draw-order ${draw.spinning ? 'spin' : 'done'}">${draw.order.map((id) => `<li>${esc(nm(id))}</li>`).join('')}</ol>`;
    }
    const items = reelItems();
    const cur = items.find((x) => x.id === draw.result);
    return `<div class="slot" aria-hidden="true"><span class="slot-mark l"></span><span class="slot-mark r"></span>
        <div class="slot-strip" id="slotStrip">${slotRows(items, slotStill(items))}</div></div>
      <div class="draw-out ${draw.result && !draw.spinning ? 'done' : ''}">${cur
        ? `<b id="drawOut">${esc(cur.label)}</b><small id="drawAmt">${cur.amount ? fmtMoney(cur.amount) : ''}</small>`
        : `<span class="draw-idle">${t(items.length ? 'drawReady' : draw.mode === 'pen' ? 'drawNeedPen' : 'drawNeed2')}</span>`}</div>`;
  }
  // Reel rows: the penalties, or the people still in the draw.
  function reelItems() {
    if (draw.mode === 'pen') return penalties().map((p) => ({ id: p.id, label: p.label || '?', amount: p.amount }));
    return drawPool().filter((p) => draw.pool.includes(p.id)).map((p) => ({ id: p.id, label: p.name, amount: 0 }));
  }
  // Slot machine reel (penalty / person): a column of rows behind a 3-row window; the middle row is the pick.
  const SLOT_H = 56;
  const slotRow = (x) => `<div class="slot-row">${x ? `<b>${esc(x.label)}</b>${x.amount ? `<small>${fmtMoney(x.amount)}</small>` : ''}` : ''}</div>`;
  const slotRows = (items, list) => list.map((i) => slotRow(items[i])).join('');
  // The resting reel: the row above, the current one (the last result, else the first item) and the row below.
  function slotStill(items) {
    const n = items.length;
    if (!n) return [-1, -1, -1];
    const k = Math.max(0, items.findIndex((x) => x.id === draw.result));
    draw.reel = k;
    return [(k - 1 + n) % n, k, (k + 1) % n];
  }
  function renderDraw() {
    const m = $('#modal'), pool = drawPool(), pens = penalties();
    const seg = `<div class="seg draw-seg">${[['pen', 'drawPen'], ['person', 'drawPerson'], ['order', 'drawOrder']].map(([k, l]) =>
      `<button class="${draw.mode === k ? 'on' : ''}" data-act="drawMode" data-v="${k}">${t(l)}</button>`).join('')}</div>`;
    let body = '';
    if (draw.mode === 'pen') {
      const p = !draw.spinning && draw.result && pens.find((x) => x.id === draw.result);
      const canAdd = p && p.amount > 0;
      body = `<div class="draw-f"><span class="field-l">${t('drawWho')}</span>
          <div class="chips">${pool.map((q) => `<button class="chip ${draw.who === q.id ? 'on' : ''}" data-act="drawWho" data-id="${esc(q.id)}">${draw.who === q.id ? ic('check') : ''}${esc(q.name)}</button>`).join('')}</div>
          ${draw.who && draw.who === lastPlace() ? `<p class="hint">${t('drawLastHint')}</p>` : ''}</div>
        <button class="btn gold block draw-go" data-act="drawSpin" ${draw.spinning ? 'disabled' : ''}>${ic('dice')}${t(draw.result ? 'drawAgain' : 'drawSpin')}</button>
        ${canAdd ? `<button class="btn block ${draw.added ? 'ghost' : 'outline'} draw-cost" data-act="drawToCost" ${draw.added ? 'disabled' : ''}>${ic(draw.added ? 'check' : 'receipt')}${t(draw.added ? 'drawAddedBtn' : 'drawToCost')}</button>` : ''}
        <div class="draw-list">
          <div class="card-h"><h3>${t('drawList')} <small>${pens.length}</small></h3><button class="btn sm ghost" data-act="drawEdit">${draw.edit ? ic('check') : ic('edit')}${t(draw.edit ? 'done' : 'drawEditBtn')}</button></div>
          ${draw.edit ? `${pens.map((x) => `<div class="pen-row">
              <input class="field" type="text" maxlength="20" placeholder="${t('drawPenPh')}" data-inp="penLabel" data-id="${esc(x.id)}" value="${esc(x.label)}">
              <div class="fee xamt">${moneyInput('amount', x.amount, 'penAmt', x.id)}</div>
              <button class="x-btn" data-act="drawPenDel" data-id="${esc(x.id)}" aria-label="${t('delete')}">${ic('x')}</button></div>`).join('')}
            ${pens.length < PEN_MAX ? `<button class="btn sm ghost" data-act="drawPenAdd">${ic('plus')}${t('drawPenAdd')}</button>` : ''}
            <p class="hint">${t('drawPenHint')}</p>`
          : `<div class="pen-chips">${pens.map((x) => `<span class="${draw.result === x.id && !draw.spinning ? 'on' : ''}">${esc(x.label)}${x.amount ? ` <small>${fmtMoney(x.amount)}</small>` : ''}</span>`).join('')}</div>`}
        </div>`;
    } else {
      body = `<div class="draw-f"><span class="field-l">${t('drawPool')}</span>
          <div class="chips">${pool.map((q) => { const on = draw.pool.includes(q.id); return `<button class="chip ${on ? 'on' : ''}" data-act="drawPool" data-id="${esc(q.id)}">${on ? ic('check') : ''}${esc(q.name)}</button>`; }).join('')}</div></div>
        <button class="btn gold block draw-go" data-act="drawSpin" ${draw.spinning ? 'disabled' : ''}>${ic(draw.mode === 'order' ? 'shuffle' : 'dice')}${t(draw.mode === 'order' ? 'drawShuffle' : draw.result ? 'drawAgain' : 'drawSpin')}</button>
        ${draw.mode === 'order' && draw.order && !draw.spinning ? `<p class="hint">${t('drawOrderHint')}</p>` : ''}`;
    }
    m.innerHTML = `<div class="doc draw" role="dialog" aria-label="${t('drawTitle')}">
      <div class="doc-h"><h2>${ic('dice')}${t('drawTitle')}</h2><button class="icon-btn" data-act="drawClose" aria-label="${t('close')}">${ic('x')}</button></div>
      <div class="doc-body">${seg}<div id="drawRes">${drawResultHTML()}</div>${body}</div></div>`;
  }
  const rnd = (n) => Math.floor(Math.random() * n);
  function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // Slot spin (penalty / person): the result is picked first; the reel is built from the current row through the
  // items in order, several times round, ending on the result, and slides up with an ease-out so it lands there.
  function slotSpin(items) {
    const n = items.length, k = rnd(n);
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = Math.min(draw.reel || 0, n - 1);
    const steps = (reduce ? 1 : Math.max(4, Math.ceil(30 / n))) * n + ((k - from) % n + n) % n;
    const list = [(from - 1 + n) % n];
    for (let i = 0; i <= steps + 1; i++) list.push((from + i) % n); // list[1] = from … list[steps + 1] = k, then one more row
    const ms = reduce ? 600 : 3600;
    draw.spinning = true; draw.added = false; draw.result = null;
    renderDraw();
    const strip = $('#slotStrip');
    if (!strip) return;
    strip.innerHTML = slotRows(items, list);
    strip.style.transform = 'translateY(0)';
    void strip.getBoundingClientRect();
    strip.classList.add('blur');
    strip.style.transition = `transform ${ms}ms cubic-bezier(.12,.6,.1,1)`;
    strip.style.transform = `translateY(${-steps * SLOT_H}px)`;
    // the result line under the reel shows the row passing the window
    const box = $('.draw-out');
    let last = -1;
    const live = () => {
      if (!draw || !draw.spinning) return;
      const m = getComputedStyle(strip).transform.match(/matrix\(([^)]+)\)/);
      if (m) {
        const y = -Number(m[1].split(',')[5]);
        const row = Math.min(list.length - 1, Math.round(y / SLOT_H) + 1);
        if (row !== last && box) { last = row; box.innerHTML = `<b>${esc(items[list[row]].label)}</b>`; }
        if (y > steps * SLOT_H * 0.9) strip.classList.remove('blur');
      }
      requestAnimationFrame(live);
    };
    requestAnimationFrame(live);
    clearTimeout(drawTimer);
    drawTimer = setTimeout(() => {
      if (!draw) return;
      draw.spinning = false; draw.result = items[k].id;
      renderDraw();
      if (navigator.vibrate) try { navigator.vibrate(40); } catch (e) { /* not supported */ }
    }, ms + 80);
  }
  // Order: the list flicks through shuffles, slowing down, and lands on an order chosen up front.
  function drawSpin() {
    const pens = penalties(), pool = drawPool().filter((p) => draw.pool.includes(p.id));
    if (draw.mode === 'pen' && !pens.length) { toast(t('drawNeedPen')); return; }
    if (draw.mode !== 'pen' && pool.length < 2) { toast(t('drawNeed2')); return; }
    if (draw.mode !== 'order') { slotSpin(reelItems()); return; }
    const ids = pool.map((p) => p.id);
    const final = draw.mode === 'order' ? shuffled(ids) : ids[rnd(ids.length)];
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const steps = reduce ? 1 : 16;
    let i = 0;
    draw.spinning = true; draw.added = false;
    draw.result = draw.mode === 'order' ? null : ids[rnd(ids.length)];
    if (draw.mode === 'order') draw.order = shuffled(ids);
    renderDraw();
    const tick = () => {
      if (!draw) return;
      i++;
      if (i >= steps) {
        draw.spinning = false;
        if (draw.mode === 'order') draw.order = final; else draw.result = final;
        renderDraw();
        if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) { /* not supported */ }
        return;
      }
      if (draw.mode === 'order') draw.order = shuffled(ids);
      else { let next; do { next = ids[rnd(ids.length)]; } while (ids.length > 1 && next === draw.result); draw.result = next; }
      const box = $('#drawRes'); if (box) box.innerHTML = drawResultHTML();
      drawTimer = setTimeout(tick, 40 + i * i * 1.1);
    };
    drawTimer = setTimeout(tick, 45);
  }
  // The drawn penalty becomes an extra on that day's settle sheet, paid by the chosen person.
  function drawToCost() {
    const p = penalties().find((x) => x.id === draw.result);
    if (!p || !p.amount) return;
    if (!draw.who) { toast(t('drawPickWho')); return; }
    const c = costDoc();
    if (!c.rows.some((r) => r.id === draw.who)) {
      const q = drawPool().find((x) => x.id === draw.who);
      c.rows.push({ id: draw.who, name: q ? q.name : '', on: true, games: 1, shoes: true });
    }
    const r = c.rows.find((x) => x.id === draw.who); r.on = true;
    (c.extras = c.extras || []).push({ id: uid(), label: p.label.slice(0, 20), amount: Math.min(p.amount, moneyMax('extra')), mode: 'one', who: [draw.who] });
    commitCost(c);
    draw.added = true;
    toast(t('drawAdded', rowName(r)));
    renderDraw();
  }

  /* ───────── Image export (drawn on canvas, works offline) ───────── */
  const IMG_SANS = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","Segoe UI",Roboto,sans-serif';
  const IMG_SERIF = '"Playfair Display",Georgia,"Times New Roman",serif';
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  function rr(x, X, Y, w, h, r) {
    x.beginPath(); x.moveTo(X + r, Y);
    x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
  }
  function fit(x, s, w) {
    s = String(s);
    if (x.measureText(s).width <= w) return s;
    while (s.length > 1 && x.measureText(s + '…').width > w) s = s.slice(0, -1);
    return s + '…';
  }
  function cellText(x, v, X, w, cy, al) {
    x.textBaseline = 'middle';
    const s = fit(x, v, w - 24);
    if (al === 'l') { x.textAlign = 'left'; x.fillText(s, X + 14, cy); }
    else if (al === 'r') { x.textAlign = 'right'; x.fillText(s, X + w - 14, cy); }
    else { x.textAlign = 'center'; x.fillText(s, X + w / 2, cy); }
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  }
  const PADX = 64, RH = 66, HH = 58;
  const COL_UNIT = 92; // minimum px per column weight, so 3-digit scores never get cut off
  let W = 1080;        // widened per image when a table has many columns
  function drawCrown(x, X, cy) {
    // CROWN spans x 0.85–23.15, y 2.15–22.2 of its 24 box; draw it 30px wide starting at X, centred on cy.
    const k = 30 / 22.3;
    x.save();
    x.translate(X - 0.85 * k, cy - 12.2 * k);
    x.scale(k, k);
    x.lineJoin = 'round';
    CROWN.forEach((p) => {
      const path = new Path2D();
      if (p.d) path.addPath(new Path2D(p.d)); else path.arc(p.c[0], p.c[1], p.c[2], 0, Math.PI * 2);
      x.fillStyle = p.fill; x.fill(path);
      if (p.stroke) { x.strokeStyle = p.stroke; x.lineWidth = p.w; x.stroke(path); }
    });
    x.restore();
  }
  function drawTable(x, b, y) {
    const tw = W - 2 * PADX;
    if (b.title) { x.fillStyle = '#e9cf95'; x.font = `700 32px ${IMG_SANS}`; x.fillText(b.title, PADX + 4, y + 38); y += 66; }
    const sw = b.cols.reduce((a, c) => a + c.w, 0);
    const xs = []; let cx = PADX;
    b.cols.forEach((c) => { xs.push(cx); cx += (c.w / sw) * tw; });
    const cw = (i) => (b.cols[i].w / sw) * tw;
    x.fillStyle = 'rgba(214,180,110,.14)'; rr(x, PADX, y, tw, HH, 16); x.fill();
    x.fillStyle = '#d6b46e'; x.font = `700 23px ${IMG_SANS}`;
    b.cols.forEach((c, i) => cellText(x, c.t, xs[i], cw(i), y + HH / 2, c.al));
    y += HH;
    b.rows.forEach((r, ri) => {
      if (r.em) { x.fillStyle = 'rgba(214,180,110,.13)'; rr(x, PADX, y + 4, tw, RH - 8, 14); x.fill(); }
      else if (ri % 2) { x.fillStyle = 'rgba(255,255,255,.035)'; rr(x, PADX, y + 4, tw, RH - 8, 14); x.fill(); }
      const cy = y + RH / 2;
      r.cells.forEach((v, i) => {
        const c = b.cols[i];
        if (c.rank) {
          const med = { 1: ['#f3dca6', '#b88f45'], 2: ['#f1f1f3', '#9a9ca3'], 3: ['#ebbd94', '#9a5f34'] }[r.medal ? v : 0];
          const mx = xs[i] + cw(i) / 2;
          x.beginPath(); x.arc(mx, cy, 20, 0, Math.PI * 2);
          if (med) { const gg = x.createLinearGradient(mx - 20, cy - 20, mx + 20, cy + 20); gg.addColorStop(0, med[0]); gg.addColorStop(1, med[1]); x.fillStyle = gg; }
          else x.fillStyle = 'rgba(255,255,255,.08)';
          x.fill();
          x.fillStyle = med ? '#1a1408' : '#cfc9bd'; x.font = `800 21px ${IMG_SANS}`;
          cellText(x, v, xs[i], cw(i), cy, 'c');
          return;
        }
        x.fillStyle = c.gold || r.em ? '#e9cf95' : c.dim ? '#9d978b' : '#ece8df';
        x.font = `${c.gold ? 800 : c.bold ? 700 : 500} 28px ${IMG_SANS}`;
        if (i === 0 && r.crown && c.al === 'l') {
          // Winner: name first, then a small drawn crown right after it (emoji/symbol glyphs render unevenly).
          const s = fit(x, v, cw(i) - 24 - 40);
          cellText(x, s, xs[i], cw(i) - 40, cy, 'l');
          drawCrown(x, xs[i] + 14 + x.measureText(s).width + 10, cy);
          return;
        }
        cellText(x, v, xs[i], cw(i), cy, c.al);
      });
      y += RH;
    });
    return y + 36;
  }
  function drawKV(x, b, y, gold) {
    const n = b.items.length, gap = 16, tw = W - 2 * PADX, bw = (tw - gap * (n - 1)) / n, h = 132;
    b.items.forEach(([k, v], i) => {
      const X = PADX + i * (bw + gap);
      x.fillStyle = 'rgba(255,255,255,.045)'; rr(x, X, y, bw, h, 20); x.fill();
      x.strokeStyle = 'rgba(214,180,110,.3)'; x.lineWidth = 1.5; x.stroke();
      x.fillStyle = '#9d978b'; x.font = `600 24px ${IMG_SANS}`; x.fillText(fit(x, k, bw - 44), X + 22, y + 46);
      const last = b.big && i === n - 1;
      x.fillStyle = last ? gold : '#f1ead9'; x.font = `800 ${last ? 44 : 40}px ${IMG_SANS}`; x.fillText(fit(x, v, bw - 44), X + 22, y + 102);
    });
    return y + h + 36;
  }
  async function buildImage(subtitle, blocks) {
    try { await document.fonts.ready; } catch (e) { /* ignore */ }
    W = Math.max(1080, ...blocks.filter((b) => b.type === 'table')
      .map((b) => Math.ceil(2 * PADX + b.cols.reduce((a, c) => a + c.w, 0) * COL_UNIT)));
    const bh = (b) => (b.type === 'table' ? (b.title ? 66 : 0) + HH + b.rows.length * RH + 36 : 168);
    const H = Math.round(250 + blocks.reduce((a, b) => a + bh(b), 0) + 70);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#171b28'); bg.addColorStop(1, '#0a0b10');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    const glow = x.createRadialGradient(W * 0.88, 0, 0, W * 0.88, 0, 720);
    glow.addColorStop(0, 'rgba(214,180,110,.22)'); glow.addColorStop(1, 'rgba(214,180,110,0)');
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
    const gold = x.createLinearGradient(0, 0, W, 0);
    gold.addColorStop(0, '#f3dca6'); gold.addColorStop(0.5, '#d6b46e'); gold.addColorStop(1, '#a8823f');
    x.strokeStyle = 'rgba(214,180,110,.45)'; x.lineWidth = 2; rr(x, 22, 22, W - 44, H - 44, 34); x.stroke();
    try {
      const im = await loadImg('icons/icon-192.png');
      x.save(); rr(x, PADX, PADX, 104, 104, 26); x.clip(); x.drawImage(im, PADX, PADX, 104, 104); x.restore();
    } catch (e) { /* icon optional */ }
    x.fillStyle = gold; x.font = lang() === 'ko' ? `800 58px ${IMG_SANS}` : `italic 600 60px ${IMG_SERIF}`; x.fillText(brandName(), PADX + 134, PADX + 62);
    x.fillStyle = '#b5afa3'; x.font = `500 30px ${IMG_SANS}`; x.fillText(subtitle, PADX + 136, PADX + 104);
    let y = PADX + 150;
    x.fillStyle = gold; x.fillRect(PADX, y, W - 2 * PADX, 2);
    y += 32;
    for (const b of blocks) y = b.type === 'table' ? drawTable(x, b, y) : drawKV(x, b, y, gold);
    x.fillStyle = '#6f6a60'; x.font = `600 20px ${IMG_SANS}`; x.textAlign = 'center';
    x.fillText(lang() === 'ko' ? brandName().split('').join(' ') : brandName().toUpperCase().split('').join(' '), W / 2, H - 50);
    x.textAlign = 'left';
    return c;
  }
  // Team name for share images: "A · 스트라이크킹즈" when renamed, otherwise the default "A팀".
  const teamImgLabel = (s, ti) => (s.teamNames && s.teamNames[ti] ? `${TEAMS[ti]} · ${s.teamNames[ti]}` : teamLabel(s, ti));
  // Image columns per game; a practice game is labelled and greyed out.
  const gameCols = (s) => usedGames(s).map((_, i) => (isPractice(s, i) ? { t: t('practice'), w: 1.4, al: 'c', dim: true } : { t: `G${i + 1}`, w: 1, al: 'c' }));
  function recordBlocks(s) {
    const st = playerStats(s);
    const cols = [{ t: '#', w: 0.8, al: 'c', rank: true }, { t: t('name'), w: 2.6, al: 'l', bold: true }]
      .concat(gameCols(s))
      .concat([{ t: t('hdcp'), w: 1, al: 'c', dim: true }, { t: t('total'), w: 1.3, al: 'c', gold: true }, { t: t('avg'), w: 1.1, al: 'c' }]);
    const blocks = [{
      type: 'table', title: t('results'), cols,
      rows: st.map((x, i) => ({
        medal: x.played > 0 && i < 3,
        cells: [i + 1, (s.teamMode ? `${TEAMS[x.p.team]} · ` : '') + pname(x.p), ...x.scores.map((v) => (v === null ? '-' : v)), x.hdcp ? `+${x.hdcp}` : '0', x.total, x.avg],
      })),
    }];
    if (s.teamMode) {
      const ts = teamStats(s).sort((a, b) => b.total - a.total);
      blocks.push({
        type: 'table', title: t('teamResults'),
        cols: [{ t: t('team'), w: 2.6, al: 'l', bold: true }].concat(gameCols(s)).concat([{ t: t('total'), w: 1.4, al: 'c', gold: true }]),
        rows: ts.map((x) => ({ em: x.win, crown: x.win, cells: [`${teamImgLabel(s, x.ti)} (${x.ps.length})`, ...x.games.map((v) => v ?? '-'), x.total] })),
      });
    }
    return blocks;
  }
  function costBlocks(c) {
    const on = rowsByName(c.rows).filter((r) => r.on), x = costTotals(c);
    const groups = costTeams(c);
    // With extras, the settle tables get a 기타 column so each share is visible next to the total
    const hasX = on.some((r) => extraShare(r, c));
    const xCol = hasX ? [{ t: t('extraShort'), w: 1.5, al: 'r' }] : [];
    const xCell = (v) => (hasX ? [v ? '+' + fmtMoney(v) : '–'] : []);
    // Side bets get their own 내기 column (signed: winners may pay less) and a table of who lost
    const hasB = on.some((r) => betShare(r, c));
    if (hasB) xCol.push({ t: t('betShort'), w: 1.6, al: 'r' });
    const sumOf = (rows, f) => Math.round(rows.reduce((a, r) => a + f(r, c), 0) * 100) / 100;
    const cellsFor = (rows) => [...xCell(sumOf(rows, extraShare)), ...(hasB ? [sumOf(rows, betShare) ? fmtSigned(sumOf(rows, betShare)) : '–'] : [])];
    if (groups && ui.costView === 'team') {
      const teamName = (id) => { const g = groups.find((gg) => gg.rows.some((r) => r.id === id)); return g && g.ti >= 0 ? `${TEAMS[g.ti]} · ` : ''; };
      return [
        { type: 'kv', items: [[`${t('gameFee')} · ${t('perGame')}`, fmtMoney(c.gameFee)], [`${t('shoeFee')} · ${t('perPerson')}`, fmtMoney(c.shoeFee)]] },
        {
          type: 'table', title: t('teamSettle'),
          cols: [{ t: t('team'), w: 2.2, al: 'l', bold: true }, { t: t('people'), w: 1, al: 'c' }, { t: t('games'), w: 1, al: 'c' }, ...xCol, { t: t('amount'), w: 1.8, al: 'r', gold: true }],
          rows: groups.map((g) => ({ cells: [g.ti === -1 ? t('noTeam') : teamImgLabel(db.sessions[c.date], g.ti), g.rows.length, g.games,
            ...cellsFor(g.rows), fmtMoney(g.total)] })),
        },
        {
          type: 'table', title: t('perPersonTitle'),
          cols: [{ t: t('name'), w: 2.6, al: 'l', bold: true }, { t: t('games'), w: 1, al: 'c' }, { t: t('shoes'), w: 1, al: 'c' }, ...xCol, { t: t('amount'), w: 1.8, al: 'r', gold: true }],
          rows: groups.flatMap((g) => g.rows).map((r) => ({ cells: [teamName(r.id) + rowName(r), r.games, r.shoes ? '✓' : '–', ...cellsFor([r]), fmtDue(rowAmount(r, c))] })),
        },
        ...extraBlocks(c), ...betBlocks(c),
        { type: 'kv', big: true, items: [[t('people'), String(x.people)], [t('totalGames'), String(x.games)], [t('grandTotal'), fmtMoney(x.total)]] },
      ];
    }
    return [
      { type: 'kv', items: [[`${t('gameFee')} · ${t('perGame')}`, fmtMoney(c.gameFee)], [`${t('shoeFee')} · ${t('perPerson')}`, fmtMoney(c.shoeFee)]] },
      {
        type: 'table', title: t('perPersonTitle'),
        cols: [{ t: t('name'), w: 2.6, al: 'l', bold: true }, { t: t('games'), w: 1, al: 'c' }, { t: t('shoes'), w: 1, al: 'c' }, ...xCol, { t: t('amount'), w: 1.8, al: 'r', gold: true }],
        rows: on.map((r) => ({ cells: [rowName(r), r.games, r.shoes ? '✓' : '–', ...cellsFor([r]), fmtDue(rowAmount(r, c))] })),
      },
      ...extraBlocks(c), ...betBlocks(c),
      { type: 'kv', big: true, items: [[t('people'), String(x.people)], [t('totalGames'), String(x.games)], [t('grandTotal'), fmtMoney(x.total)]] },
    ];
  }
  function extraBlocks(c) {
    const xs = (c.extras || []).filter((x) => x.amount && extraPayers(x, c).length);
    if (!xs.length) return [];
    return [{
      type: 'table', title: t('extraCosts'),
      cols: [{ t: t('extraItem'), w: 2.2, al: 'l', bold: true }, { t: t('extraWhoCol'), w: 2.4, al: 'l' }, { t: t('amount'), w: 1.8, al: 'r', gold: true }],
      rows: xs.map((x) => {
        const payers = extraPayers(x, c);
        const who = x.mode === 'one' ? rowName(c.rows.find((r) => r.id === payers[0])) : t('extraSplitN', payers.length);
        return { cells: [x.label || t('extraCosts'), who, fmtMoney(x.amount)] };
      }),
    }];
  }
  function betBlocks(c) {
    const s = db.sessions[c.date];
    const rows = (c.bets || []).flatMap((b) => {
      const res = betResult(b, c);
      if (res.err || (b.what !== 'fees' && !b.amount)) return [];
      const rule = `${t(b.kind === 'team' ? 'betTeam' : 'betLow')}${b.hdcp ? '' : ` (${t('betScratch')})`}`;
      return res.units.map((u) => ({ cells: [`${u.label} · ${rule}`,
        u.lose.map((x) => (res.teams ? teamImgLabel(s, x.key) : rowName(c.rows.find((r) => r.id === x.key) || { id: x.key, name: '?' }))).join(', '),
        b.what === 'fees' ? fmtMoney(u.sum) : `${fmtMoney(b.amount)} × ${u.losers.length}`] })).filter((row, i) => res.units[i].sum);
    });
    if (!rows.length) return [];
    return [{ type: 'table', title: t('betTitle'),
      cols: [{ t: t('betRule'), w: 3, al: 'l', bold: true }, { t: t('betLoser'), w: 1.8, al: 'l' }, { t: t('amount'), w: 1.8, al: 'r', gold: true }], rows }];
  }
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const blobBase64 = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  // Saves a file and toasts `done`. In the Android app (a Capacitor WebView, see NATIVE) a WebView can't download
  // with <a download>, so the file goes to Download/BowlingSecretary through the BBNative plugin; Android 9 and
  // older (no Downloads access without a permission) get the share sheet instead. Resolves to false if nothing was saved.
  async function downloadBlob(blob, name, done) {
    if (NATIVE) {
      const args = { data: await blobBase64(blob), name, mime: blob.type || 'application/octet-stream' };
      try {
        const r = await native('saveFile', args);
        toast(t('savedTo', (r && r.name) || name));
        return true;
      } catch (e) {
        if (e && e.code === 'OLD_ANDROID') {
          try { await native('shareFile', { ...args, title: name }); return true; } catch (_) { /* reported below */ }
        }
      }
      toast(t('saveFail'));
      return false;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    if (done) toast(done);
    return true;
  }
  async function exportImage(canvas, name, mode) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (NATIVE) {
      if (mode !== 'share') { await downloadBlob(blob, name); return; }
      try { await native('shareFile', { data: await blobBase64(blob), name, mime: 'image/png', title: brandName() }); }
      catch (e) { toast(t('saveFail')); }
      return;
    }
    const file = new File([blob], name, { type: 'image/png' });
    if (mode === 'share' && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: brandName() }); }
      catch (e) { if (e.name !== 'AbortError') toast(e.message || 'Share failed'); }
      return;
    }
    if (isIOS()) { showPreview(URL.createObjectURL(blob)); return; }
    downloadBlob(blob, name, mode === 'share' ? t('shareFallback') : t('savedImg'));
  }
  async function withBusy(fn) {
    if (ui.busy) return;
    ui.busy = true;
    try { await fn(); } finally { ui.busy = false; }
  }

  /* ───────── Certificates (record tab: perfect game / high score / champion) ───────── */
  // A modal of its own: pick a type, fill in the fields (prefilled from the day's scores), add up to two
  // photos from the gallery or the camera, and save the certificate as an image. Nothing here is stored:
  // photos stay in memory only, and the modal is self-contained (its own click/input handlers, data-c).
  const CERT_TYPES = ['perfect', 'high', 'win'];
  // Background themes: spotlight gradient (centre → edge), the medal's centre, and the ribbon colours.
  const CERT_THEMES = {
    navy: { bg: ['#24426a', '#132640', '#060a12'], core: ['#2c4d7d', '#0b182b'], rib: ['#5e0d1c', '#b4253c', '#6b1022'] },
    black: { bg: ['#3d362c', '#17140f', '#050403'], core: ['#3e3628', '#0d0b08'], rib: ['#5e0d1c', '#b4253c', '#6b1022'] },
    wine: { bg: ['#74213a', '#3f0f1e', '#14040a'], core: ['#7d2540', '#2a0710'], rib: ['#0f2a4a', '#2a5c96', '#0f2a4a'] },
    emerald: { bg: ['#226650', '#0f3a2d', '#03120d'], core: ['#287259', '#082219'], rib: ['#5e0d1c', '#b4253c', '#6b1022'] },
  };
  let certTheme = 'navy';
  const certTh = () => CERT_THEMES[cert && cert.theme] || CERT_THEMES.navy;
  const CERT_MAX_SCORE = 9999;
  let cert = null;
  let certPlace = '', certEvent = ''; // the alley / event typed last, offered again while the app stays open
  const certTypeName = (k) => t({ perfect: 'certPerfect', high: 'certHigh', win: 'certWin' }[k]);
  const star = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="#f8c515" stroke="#efa20a" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  const certTypeIcon = (k) => (k === 'win' ? crownArt() : k === 'high' ? star : '<span class="cert-300">300</span>');
  function certDefaults(type) {
    const s = sess(), st = playerStats(s);
    const best = (p) => Math.max(0, ...usedGames(s).map((g, gi) => (isPractice(s, gi) ? null : entryScore(g, p.id))).filter((v) => v !== null));
    let pick = st[0] ? st[0].p : null;
    if (type !== 'win' && st.length) {
      const byBest = st.map((x) => ({ p: x.p, b: best(x.p) })).sort((a, b) => b.b - a.b);
      pick = (type === 'perfect' && byBest.find((x) => x.b === 300) || byBest[0]).p;
    }
    return { pid: pick ? pick.id : null, ...certFor(type, pick) };
  }
  // Name, score and teammates for one bowler of today's record.
  function certFor(type, p) {
    const s = sess(), st = playerStats(s);
    if (!p) return { name: '', score: type === 'perfect' ? 300 : '', mates: '' };
    const row = st.find((x) => x.p.id === p.id);
    const games = usedGames(s).map((g, gi) => (isPractice(s, gi) ? null : entryScore(g, p.id))).filter((v) => v !== null);
    const score = type === 'perfect' ? 300 : type === 'high' ? (games.length ? Math.max(...games) : '') : (row ? row.total : '');
    const mates = playersByName(s).filter((q) => q.id !== p.id).map(pname).join(', ');
    return { name: pname(p), score, mates };
  }
  function openCert() {
    cert = { type: null, date: ui.date, pid: null, name: '', score: '', mates: '', place: certPlace, event: certEvent, theme: certTheme, photos: [null, null] };
    const m = $('#modal');
    m.className = 'modal doc-modal';
    m.hidden = false;
    m.onclick = certClick;
    m.oninput = certInput;
    m.onchange = certChange;
    renderCert();
  }
  function closeCert() {
    const m = $('#modal');
    if (cert) cert.photos.forEach((ph) => ph && URL.revokeObjectURL(ph.url));
    cert = null;
    m.hidden = true; m.onclick = m.oninput = m.onchange = null; m.className = 'modal'; m.innerHTML = '';
  }
  function renderCert() {
    const m = $('#modal');
    const head = (title, back) => `<div class="doc-h">${back ? `<button class="icon-btn" data-c="back" aria-label="${t('certBack')}">${ic('left')}</button>` : ''}
      <h2>${esc(title)}</h2><button class="icon-btn" data-c="close" aria-label="${t('close')}">${ic('x')}</button></div>`;
    if (!cert.type) {
      m.innerHTML = `<div class="doc cert" role="dialog" aria-label="${t('certBtn')}">${head(t('certBtn'))}
        <div class="doc-body"><p class="cert-q">${t('certPick')}</p>
          <div class="cert-types">${CERT_TYPES.map((k) => `<button class="cert-type" data-c="type" data-k="${k}">
            <span class="cert-ic">${certTypeIcon(k)}</span><span><b>${certTypeName(k)}</b><small>${t('certSub_' + k)}</small></span>${ic('right')}</button>`).join('')}</div>
        </div></div>`;
      return;
    }
    const s = sess();
    const chips = playersByName(s).map((p) => `<button class="chip ${cert.pid === p.id ? 'on' : ''}" data-c="who" data-id="${esc(p.id)}">${esc(pname(p))}</button>`).join('');
    const slot = (i) => {
      const ph = cert.photos[i];
      return `<div class="cert-slot">${ph
        ? `<img src="${ph.url}" alt=""><button class="icon-btn sm cert-rm" data-c="rm" data-i="${i}" aria-label="${t('certRemove')}">${ic('x')}</button>`
        : `<label class="btn sm ghost">${ic('upload')}${t('certGallery')}<input type="file" accept="image/*" data-photo="${i}" hidden></label>
           <label class="btn sm ghost">${ic('plus')}${t('certCamera')}<input type="file" accept="image/*" capture="environment" data-photo="${i}" hidden></label>`}</div>`;
    };
    m.innerHTML = `<div class="doc cert" role="dialog" aria-label="${esc(certTypeName(cert.type))}">${head(t('certHead', certTypeName(cert.type)), true)}
      <div class="doc-body">
        <div class="cert-prev"><canvas id="certCv"></canvas></div>
        <div class="cert-form">
          <div class="cert-f"><span>${t('certTheme')}</span><div class="cert-themes">${Object.keys(CERT_THEMES).map((k) => {
            const th = CERT_THEMES[k];
            return `<button class="cert-theme ${cert.theme === k ? 'on' : ''}" data-c="theme" data-k="${k}" aria-pressed="${cert.theme === k}">
              <span class="ct-card" style="background:radial-gradient(circle at 50% 30%, ${th.bg[0]}, ${th.bg[1]} 55%, ${th.bg[2]})"><i style="background:radial-gradient(circle at 40% 35%, #fff3c4, #d4a640 55%, #7a5513)"></i></span>
              <b>${t('certTheme_' + k)}</b></button>`;
          }).join('')}</div></div>
          <label class="cert-f"><span>${t('certDate')}</span><input class="field" type="date" data-cf="date" value="${esc(cert.date)}"></label>
          ${cert.type === 'win' ? `<label class="cert-f"><span>${t('certEvent')} <small>${t('optional')}</small></span><input class="field" maxlength="30" data-cf="event" value="${esc(cert.event)}" placeholder="${t('certEventPh')}"></label>` : ''}
          <div class="cert-f"><span>${t('certWho')}</span>${chips ? `<div class="chips">${chips}</div>` : ''}
            <input class="field" maxlength="20" data-cf="name" value="${esc(cert.name)}" placeholder="${t('name')}"></div>
          <label class="cert-f"><span>${t('certScore')}</span><input class="field num" type="number" inputmode="numeric" min="0" max="${CERT_MAX_SCORE}" data-cf="score" value="${esc(cert.score)}"></label>
          <label class="cert-f"><span>${t('certMates')}</span><input class="field" maxlength="120" data-cf="mates" value="${esc(cert.mates)}" placeholder="${t('certMatesPh')}"></label>
          <label class="cert-f"><span>${t('certPlace')} <small>${t('optional')}</small></span><input class="field" maxlength="30" data-cf="place" value="${esc(cert.place)}" placeholder="${t('certPlacePh')}"></label>
          <div class="cert-f"><span>${t('certPhotos')}</span><div class="cert-slots">${slot(0)}${slot(1)}</div></div>
        </div>
        <div class="actions cert-actions">
          <button class="btn ghost" data-c="save" data-mode="save">${ic('download')}${t('saveImage')}</button>
          <button class="btn gold" data-c="save" data-mode="share">${ic('share')}${t('share')}</button>
        </div>
      </div></div>`;
    drawCertPreview();
  }
  function certClick(e) {
    const m = $('#modal');
    if (e.target === m) { closeCert(); return; } // also how the phone's back button closes it (backStep)
    const b = e.target.closest('[data-c]');
    if (!b) return;
    const c = b.dataset.c;
    if (c === 'close') closeCert();
    else if (c === 'back') { cert.type = null; renderCert(); }
    else if (c === 'theme') {
      cert.theme = certTheme = b.dataset.k;
      $$('[data-c="theme"]').forEach((x) => { const on = x.dataset.k === cert.theme; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      drawCertPreview();
    } else if (c === 'type') { cert.type = b.dataset.k; Object.assign(cert, certDefaults(cert.type)); renderCert(); }
    else if (c === 'who') {
      const p = sess().players.find((x) => x.id === b.dataset.id);
      cert.pid = p ? p.id : null; Object.assign(cert, certFor(cert.type, p)); renderCert();
    } else if (c === 'rm') {
      const i = toInt(b.dataset.i), ph = cert.photos[i];
      if (ph) URL.revokeObjectURL(ph.url);
      cert.photos[i] = null; renderCert();
    } else if (c === 'save') saveCert(b.dataset.mode);
  }
  let certTimer;
  function certInput(e) {
    const f = e.target.dataset.cf;
    if (!f || !cert) return;
    let v = e.target.value;
    if (f === 'score') { v = v === '' ? '' : Math.max(0, Math.min(CERT_MAX_SCORE, toInt(v))); if (v !== '' && String(v) !== e.target.value) e.target.value = v; }
    if (f === 'date' && !DATE_RE.test(v)) return;
    cert[f] = v;
    if (f === 'place') certPlace = v;
    if (f === 'event') certEvent = v;
    if (f === 'name') { cert.pid = null; $$('[data-c="who"]').forEach((x) => x.classList.toggle('on', pname(sess().players.find((p) => p.id === x.dataset.id) || {}) === v)); }
    clearTimeout(certTimer);
    certTimer = setTimeout(drawCertPreview, 120);
  }
  async function certChange(e) {
    const inp = e.target;
    if (!inp.matches('input[type=file][data-photo]') || !cert) return;
    const file = inp.files && inp.files[0];
    if (!file || !/^image\//.test(file.type)) return;
    const i = toInt(inp.dataset.photo), url = URL.createObjectURL(file);
    try {
      const img = await loadImg(url);
      if (!cert) { URL.revokeObjectURL(url); return; }
      if (cert.photos[i]) URL.revokeObjectURL(cert.photos[i].url);
      cert.photos[i] = { url, img };
      renderCert();
    } catch (err) { URL.revokeObjectURL(url); toast(t('badFile')); }
  }
  async function drawCertPreview() {
    const cv = $('#certCv');
    if (!cv || !cert || !cert.type) return;
    const src = await drawCert();
    cv.width = src.width; cv.height = src.height;
    cv.getContext('2d').drawImage(src, 0, 0);
  }
  function saveCert(mode) {
    if (!cert.name.trim()) { toast(t('certNameReq')); const n = $('[data-cf="name"]'); if (n) n.focus(); return; }
    withBusy(async () => {
      const cv = await drawCert();
      await exportImage(cv, `BowlingSecretary_${cert.type}_${cert.date}.png`, mode);
    });
  }
  function certDateText(k) {
    const d = parseYmd(k);
    return lang() === 'ko' ? `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일` : `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }
  // Word wrap for canvas text (Korean breaks at spaces too; a very long word is split by characters).
  function wrapText(x, text, maxW) {
    const out = []; let line = '';
    String(text).split(/\s+/).filter(Boolean).forEach((w) => {
      const tryLine = line ? `${line} ${w}` : w;
      if (x.measureText(tryLine).width <= maxW) { line = tryLine; return; }
      if (line) out.push(line);
      line = '';
      for (const ch of w) { if (x.measureText(line + ch).width > maxW && line) { out.push(line); line = ''; } line += ch; }
    });
    if (line) out.push(line);
    return out;
  }
  // Like wrapText, but two lines are split near the middle so the second line isn't a lone word.
  function wrapBalanced(x, text, maxW) {
    const ls = wrapText(x, text, maxW);
    if (ls.length !== 2) return ls;
    const words = String(text).split(/\s+/).filter(Boolean);
    let best = ls, bestW = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      const w = Math.max(x.measureText(a).width, x.measureText(b).width);
      if (w <= maxW && w < bestW) { best = [a, b]; bestW = w; }
    }
    return best;
  }
  function goldGrad(x, x0, y0, x1, y1) {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#f8e7a8'); g.addColorStop(0.35, '#e2bd62'); g.addColorStop(0.6, '#b8862b'); g.addColorStop(1, '#f3d67f');
    return g;
  }
  // Polaroid-style photo: white mat, cover-cropped picture, slight tilt, soft shadow.
  function drawPhoto(x, img, cx, cy, w, h, tilt) {
    const mat = 14;
    x.save();
    x.translate(cx, cy); x.rotate(tilt);
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 30; x.shadowOffsetY = 12;
    x.fillStyle = '#f7f3ea'; x.fillRect(-w / 2 - mat, -h / 2 - mat, w + 2 * mat, h + 2 * mat + 18);
    x.shadowColor = 'transparent';
    const r = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / r, sh = h / r;
    x.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, -w / 2, -h / 2, w, h);
    x.strokeStyle = 'rgba(184,134,43,.6)'; x.lineWidth = 2; x.strokeRect(-w / 2 - mat, -h / 2 - mat, w + 2 * mat, h + 2 * mat + 18);
    x.restore();
  }
  // Laurel branch: shaded leaves with a midrib along an arc on one side of the medal, plus a few gold
  // berries (side = -1 left, 1 right).
  function drawLaurel(x, cx, cy, R, side) {
    x.save();
    x.strokeStyle = '#9c7425'; x.lineWidth = 3.5; x.lineCap = 'round';
    x.beginPath(); x.arc(cx, cy, R, Math.PI / 2 + side * 0.22, Math.PI / 2 + side * 2.6, side < 0); x.stroke();
    for (let i = 0; i < 11; i++) {
      const a = Math.PI / 2 + side * (0.3 + i * 0.215);
      const out = i % 2 ? 9 : -9; // leaves alternate outside / inside the stem
      const px = cx + Math.cos(a) * (R + out), py = cy + Math.sin(a) * (R + out);
      const len = 24 - i * 0.7;
      x.save(); x.translate(px, py); x.rotate(a + side * (Math.PI / 2) + side * (i % 2 ? -0.5 : 0.5));
      const g = x.createLinearGradient(0, -8, 0, 8);
      g.addColorStop(0, '#fbe7a1'); g.addColorStop(0.5, '#d4a640'); g.addColorStop(1, '#8a6420');
      x.fillStyle = g;
      x.beginPath(); x.moveTo(-len, 0); x.quadraticCurveTo(0, -11, len, 0); x.quadraticCurveTo(0, 11, -len, 0); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(110,75,18,.65)'; x.lineWidth = 1.2;
      x.beginPath(); x.moveTo(-len + 3, 0); x.lineTo(len - 4, 0); x.stroke();
      x.restore();
      if (i % 3 === 1) {
        const bx = cx + Math.cos(a + side * 0.1) * (R - 1), by = cy + Math.sin(a + side * 0.1) * (R - 1);
        const bg = x.createRadialGradient(bx - 1.5, by - 1.5, 0.5, bx, by, 5);
        bg.addColorStop(0, '#fff5cf'); bg.addColorStop(1, '#c08a22');
        x.fillStyle = bg; x.beginPath(); x.arc(bx, by, 4.5, 0, Math.PI * 2); x.fill();
      }
    }
    x.restore();
  }
  // Four-point sparkle.
  function sparkle(x, sx, sy, r, alpha) {
    x.save(); x.translate(sx, sy);
    x.fillStyle = `rgba(255,240,190,${alpha})`;
    x.beginPath();
    x.moveTo(0, -r); x.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0); x.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
    x.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0); x.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r); x.closePath(); x.fill();
    x.restore();
  }
  // The medal on top of the certificate: a glow, crimson ribbon tails, a laurel wreath, a beaded rim and a
  // polished gold disc framing a navy centre with fine rays and the type's sign (300 / star / crown).
  function drawEmblem(x, type, cx, cy, th = CERT_THEMES.navy) {
    x.save();
    const halo = x.createRadialGradient(cx, cy, 40, cx, cy, 180);
    halo.addColorStop(0, 'rgba(255,214,120,.35)'); halo.addColorStop(1, 'rgba(255,214,120,0)');
    x.fillStyle = halo; x.beginPath(); x.arc(cx, cy, 180, 0, Math.PI * 2); x.fill();
    drawLaurel(x, cx, cy, 110, -1); drawLaurel(x, cx, cy, 110, 1);
    // ribbon tails, over the bottom of the wreath
    [-1, 1].forEach((side) => {
      x.save(); x.translate(cx + side * 30, cy + 62); x.rotate(side * 0.34);
      const rg = x.createLinearGradient(-18, 0, 18, 0);
      rg.addColorStop(0, th.rib[0]); rg.addColorStop(0.5, th.rib[1]); rg.addColorStop(1, th.rib[2]);
      x.fillStyle = rg;
      x.beginPath(); x.moveTo(-18, 0); x.lineTo(18, 0); x.lineTo(18, 46); x.lineTo(0, 36); x.lineTo(-18, 46); x.closePath(); x.fill();
      x.strokeStyle = '#e2bd62'; x.lineWidth = 2.5; x.stroke();
      x.strokeStyle = 'rgba(248,231,168,.55)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(-11, 4); x.lineTo(-11, 40); x.moveTo(11, 4); x.lineTo(11, 40); x.stroke();
      x.restore();
    });
    // beaded rim
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 26; x.shadowOffsetY = 6;
    x.fillStyle = '#7a5513'; x.beginPath(); x.arc(cx, cy, 86, 0, Math.PI * 2); x.fill();
    x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, bx = cx + Math.cos(a) * 83, by = cy + Math.sin(a) * 83;
      const bg = x.createRadialGradient(bx - 1, by - 1, 0.3, bx, by, 3.6);
      bg.addColorStop(0, '#fff3c4'); bg.addColorStop(1, '#c4932c');
      x.fillStyle = bg; x.beginPath(); x.arc(bx, by, 3.3, 0, Math.PI * 2); x.fill();
    }
    // polished gold disc
    const disc = x.createRadialGradient(cx - 26, cy - 30, 6, cx, cy, 80);
    disc.addColorStop(0, '#fff6cf'); disc.addColorStop(0.35, '#f0c75a'); disc.addColorStop(0.75, '#b8862b'); disc.addColorStop(1, '#7a5513');
    x.fillStyle = disc; x.beginPath(); x.arc(cx, cy, 78, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#6b4a10'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, 66, 0, Math.PI * 2); x.stroke();
    // navy centre with fine gold rays
    const navy = x.createRadialGradient(cx, cy - 20, 4, cx, cy, 64);
    navy.addColorStop(0, th.core[0]); navy.addColorStop(1, th.core[1]);
    x.fillStyle = navy; x.beginPath(); x.arc(cx, cy, 64, 0, Math.PI * 2); x.fill();
    x.save(); x.beginPath(); x.arc(cx, cy, 64, 0, Math.PI * 2); x.clip();
    x.translate(cx, cy);
    for (let i = 0; i < 24; i++) {
      x.rotate((Math.PI * 2) / 24);
      x.fillStyle = 'rgba(240,200,110,.12)';
      x.beginPath(); x.moveTo(0, 0); x.lineTo(-5, -64); x.lineTo(5, -64); x.closePath(); x.fill();
    }
    x.restore();
    x.strokeStyle = 'rgba(248,231,168,.8)'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, 59, 0, Math.PI * 2); x.stroke();
    // the type's sign
    x.save();
    x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 10; x.shadowOffsetY = 3;
    if (type === 'win') {
      const k = 4.6; x.translate(cx - 12 * k, cy - 12.8 * k); x.scale(k, k);
      CROWN.forEach((p) => {
        const path = new Path2D();
        if (p.d) path.addPath(new Path2D(p.d)); else path.arc(p.c[0], p.c[1], p.c[2], 0, Math.PI * 2);
        x.fillStyle = p.fill; x.fill(path);
        if (p.stroke) { x.strokeStyle = p.stroke; x.lineWidth = p.w; x.stroke(path); }
      });
    } else if (type === 'high') {
      const k = 4.2; x.translate(cx - 12 * k, cy - 12.2 * k); x.scale(k, k);
      const path = new Path2D('M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z');
      const sg = x.createLinearGradient(4, 3, 20, 20); sg.addColorStop(0, '#fff3b0'); sg.addColorStop(0.5, '#f8c515'); sg.addColorStop(1, '#d98e06');
      x.fillStyle = sg; x.fill(path); x.strokeStyle = '#a86a04'; x.lineWidth = 0.9; x.lineJoin = 'round'; x.stroke(path);
    } else {
      x.fillStyle = goldGrad(x, cx - 50, cy - 30, cx + 50, cy + 30);
      x.font = `800 54px ${IMG_SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('300', cx, cy + 3);
    }
    x.restore();
    // highlight on the disc and sparkles above the wreath
    x.save(); x.beginPath(); x.arc(cx, cy, 78, 0, Math.PI * 2); x.clip();
    const hl = x.createLinearGradient(cx - 70, cy - 80, cx + 10, cy);
    hl.addColorStop(0, 'rgba(255,255,255,.35)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = hl; x.beginPath(); x.ellipse(cx - 28, cy - 40, 52, 24, -0.6, 0, Math.PI * 2); x.fill();
    x.restore();
    sparkle(x, cx, cy - 118, 13, 0.95); sparkle(x, cx - 40, cy - 106, 7, 0.75); sparkle(x, cx + 40, cy - 106, 7, 0.75);
    sparkle(x, cx + 70, cy - 62, 5, 0.6);
    x.restore();
  }
  // The app mark at the bottom right: the app icon in a gold ring, then the name with its first part in
  // pearl white and the second in shining gold (like the logo), with a soft glow.
  async function drawCertBrand(x, right, base) {
    const [a, b] = BRAND[lang()], ko = lang() === 'ko';
    const font = ko ? `800 32px ${IMG_SANS}` : `italic 700 32px ${IMG_SERIF}`;
    x.save();
    x.font = font; x.textAlign = 'left';
    const wa = x.measureText(a).width, wb = x.measureText(b).width, ico = 44, gap = 12;
    const x0 = right - (ico + gap + wa + wb);
    try {
      const im = await loadImg('icons/icon-192.png');
      const iy = base - 33;
      x.shadowColor = 'rgba(232,196,110,.55)'; x.shadowBlur = 16;
      x.fillStyle = goldGrad(x, x0, iy, x0 + ico, iy + ico); rr(x, x0 - 3, iy - 3, ico + 6, ico + 6, 14); x.fill();
      x.shadowColor = 'transparent'; x.shadowBlur = 0;
      x.save(); rr(x, x0, iy, ico, ico, 11); x.clip(); x.drawImage(im, x0, iy, ico, ico); x.restore();
    } catch (e) { /* icon optional */ }
    const tx = x0 + ico + gap;
    const pearl = x.createLinearGradient(0, base - 30, 0, base + 4);
    pearl.addColorStop(0, '#ffffff'); pearl.addColorStop(1, '#d6dde8');
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 8; x.shadowOffsetY = 2;
    x.fillStyle = pearl; x.fillText(a, tx, base);
    x.shadowColor = 'rgba(248,210,110,.75)'; x.shadowBlur = 18; x.shadowOffsetY = 0;
    const shine = x.createLinearGradient(tx + wa, base - 32, tx + wa + wb, base + 4);
    shine.addColorStop(0, '#fff3c4'); shine.addColorStop(0.45, '#f2c94c'); shine.addColorStop(0.7, '#c8921f'); shine.addColorStop(1, '#ffe08a');
    x.fillStyle = shine; x.fillText(b, tx + wa, base);
    x.restore();
  }
  async function drawCert() {
    try { await document.fonts.ready; } catch (e) { /* ignore */ }
    const W2 = 1080, ko = lang() === 'ko';
    const photos = cert.photos.filter(Boolean);
    const m = document.createElement('canvas').getContext('2d');
    // Measure the wrapped texts first so the canvas height fits them.
    const score = cert.score === '' ? '' : String(cert.score);
    const ev = cert.type === 'win' ? cert.event.trim() : '';
    // With an event name the champion text names it: "제3회 친선 볼링대회에서" (or "OO배 대회에서" when the name has no 대회).
    const evPhrase = ko && ev && !/대회$/.test(ev) ? `${ev} 대회` : ev;
    const body = ev ? t('certBodyWinEvent', certDateText(cert.date), evPhrase)
      : t({ perfect: 'certBodyPerfect', high: 'certBodyHigh', win: 'certBodyWin' }[cert.type], certDateText(cert.date), score || '—');
    // Korean text breaks after "…하였기에" ("그 영광을 기리어…" starts a new line); on three lines or more the
    // closing words ("이 인증서를 드립니다.") also get a line of their own.
    m.font = `500 31px ${IMG_SANS}`;
    const wrapW = W2 - 220, brk = ko ? body.indexOf('기에 ') : -1;
    const parts = brk > 0 ? [body.slice(0, brk + 2), body.slice(brk + 3)] : [body];
    const tail = ko ? '이 인증서를 드립니다.' : '';
    const wrapLast = (pt) => {
      const ls = wrapBalanced(m, pt, wrapW);
      if (!tail || ls.length < 2 || !pt.endsWith(tail)) return ls;
      const rest = pt.slice(0, -tail.length).trim();
      return [...(rest ? wrapBalanced(m, rest, wrapW) : []), tail];
    };
    const bodyLines = [...parts.slice(0, -1).flatMap((pt) => wrapBalanced(m, pt, wrapW)), ...wrapLast(parts[parts.length - 1])];
    m.font = `600 28px ${IMG_SANS}`; const mateLines = cert.mates.trim() ? wrapText(m, cert.mates.trim(), W2 - 300).slice(0, 3) : [];
    const place = cert.place.trim();
    const photoH = photos.length === 1 ? 470 : photos.length === 2 ? 380 : 0;
    let H = 960 + bodyLines.length * 48 + (mateLines.length ? 70 + mateLines.length * 40 : 0) + (photoH ? photoH + 90 : 0) + 170;
    H = Math.max(H, 1350);
    const c = document.createElement('canvas'); c.width = W2; c.height = H;
    const x = c.getContext('2d');
    // Background: deep navy with a spotlight, gold light rays, scattered sparkles and a lane-board sheen.
    const th = certTh();
    const bg = x.createRadialGradient(W2 / 2, 330, 40, W2 / 2, 520, H * 0.95);
    bg.addColorStop(0, th.bg[0]); bg.addColorStop(0.45, th.bg[1]); bg.addColorStop(1, th.bg[2]);
    x.fillStyle = bg; x.fillRect(0, 0, W2, H);
    x.save(); x.translate(W2 / 2, 250);
    for (let i = 0; i < 36; i++) {
      x.rotate((Math.PI * 2) / 36);
      x.fillStyle = i % 2 ? 'rgba(232,196,110,.055)' : 'rgba(232,196,110,.02)';
      x.beginPath(); x.moveTo(0, 0); x.lineTo(-38, -H); x.lineTo(38, -H); x.closePath(); x.fill();
    }
    x.restore();
    for (let i = 0; i < 26; i++) { // lane boards fading in gradually towards the bottom
      const bx = (i / 26) * W2, a = i % 2 ? 0.025 : 0.045;
      const lg = x.createLinearGradient(0, H * 0.4, 0, H);
      lg.addColorStop(0, 'rgba(214,180,110,0)'); lg.addColorStop(1, `rgba(214,180,110,${a})`);
      x.fillStyle = lg; x.fillRect(bx, H * 0.4, W2 / 26, H * 0.6);
    }
    let seed = 11; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let i = 0; i < 90; i++) {
      const sx = 60 + rnd() * (W2 - 120), sy = 60 + rnd() * (H - 120), r = 0.8 + rnd() * 2.2;
      x.fillStyle = `rgba(248,226,160,${0.15 + rnd() * 0.45})`;
      x.beginPath(); x.arc(sx, sy, r, 0, Math.PI * 2); x.fill();
    }
    // Frames: thick gold outer, thin inner, ornaments in the corners.
    x.strokeStyle = goldGrad(x, 0, 0, W2, H); x.lineWidth = 10; x.strokeRect(30, 30, W2 - 60, H - 60);
    x.strokeStyle = 'rgba(232,196,110,.65)'; x.lineWidth = 2; x.strokeRect(54, 54, W2 - 108, H - 108);
    [[54, 54, 1, 1], [W2 - 54, 54, -1, 1], [54, H - 54, 1, -1], [W2 - 54, H - 54, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      x.save(); x.translate(cx, cy); x.scale(sx, sy);
      x.strokeStyle = goldGrad(x, 0, 0, 80, 80); x.lineWidth = 4;
      x.beginPath(); x.moveTo(0, 70); x.lineTo(0, 16); x.quadraticCurveTo(0, 0, 16, 0); x.lineTo(70, 0); x.stroke();
      x.fillStyle = '#f0d081'; x.beginPath(); x.moveTo(22, 10); x.lineTo(30, 22); x.lineTo(22, 34); x.lineTo(14, 22); x.closePath(); x.fill();
      x.restore();
    });
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    drawEmblem(x, cert.type, W2 / 2, 210, th);
    let y = 360;
    x.fillStyle = '#e8c46e'; x.font = `600 25px ${IMG_SERIF}`;
    x.fillText('C E R T I F I C A T E   O F   A C H I E V E M E N T', W2 / 2, y);
    y += 100;
    const title = ev ? `${ev} ${certTypeName(cert.type)}` : certTypeName(cert.type);
    const tFont = (px) => (ko ? `800 ${px}px ${IMG_SANS}` : `italic 700 ${px}px ${IMG_SERIF}`);
    let tpx = ko ? 86 : 94;
    x.font = tFont(tpx);
    while (tpx > 50 && x.measureText(title).width > W2 - 200) { tpx -= 4; x.font = tFont(tpx); }
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 18; x.shadowOffsetY = 6;
    x.fillStyle = goldGrad(x, 0, y - 80, 0, y + 10); x.fillText(fit(x, title, W2 - 200), W2 / 2, y);
    x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
    y += 44;
    x.strokeStyle = goldGrad(x, W2 / 2 - 220, 0, W2 / 2 + 220, 0); x.lineWidth = 2;
    x.beginPath(); x.moveTo(W2 / 2 - 220, y); x.lineTo(W2 / 2 - 22, y); x.moveTo(W2 / 2 + 22, y); x.lineTo(W2 / 2 + 220, y); x.stroke();
    x.fillStyle = '#e8c46e'; x.beginPath(); x.moveTo(W2 / 2, y - 10); x.lineTo(W2 / 2 + 10, y); x.lineTo(W2 / 2, y + 10); x.lineTo(W2 / 2 - 10, y); x.closePath(); x.fill();
    y += 120;
    x.fillStyle = '#ffffff'; x.font = `800 80px ${IMG_SANS}`;
    const nm = fit(x, cert.name.trim() || t('certWho'), W2 - 240); x.fillText(nm, W2 / 2, y);
    const nw = Math.min(W2 - 240, x.measureText(nm).width + 120);
    y += 30;
    x.fillStyle = goldGrad(x, W2 / 2 - nw / 2, 0, W2 / 2 + nw / 2, 0); x.fillRect(W2 / 2 - nw / 2, y, nw, 3);
    y += 76;
    x.fillStyle = '#e8c46e'; x.font = `700 24px ${IMG_SANS}`;
    x.fillText(cert.type === 'win' ? 'T O T A L' : 'S C O R E', W2 / 2, y);
    y += 118;
    x.font = `700 130px ${IMG_SERIF}`;
    x.shadowColor = 'rgba(232,196,110,.45)'; x.shadowBlur = 30;
    x.fillStyle = goldGrad(x, 0, y - 110, 0, y); x.fillText(score || '—', W2 / 2, y);
    x.shadowColor = 'transparent'; x.shadowBlur = 0;
    y += 74;
    x.fillStyle = '#ddd6c8'; x.font = `500 31px ${IMG_SANS}`;
    bodyLines.forEach((l) => { x.fillText(l, W2 / 2, y); y += 48; });
    if (mateLines.length) {
      y += 30;
      x.fillStyle = '#e8c46e'; x.font = `700 23px ${IMG_SANS}`; x.fillText(t('certMates'), W2 / 2, y);
      y += 44;
      x.fillStyle = '#f1ece2'; x.font = `600 28px ${IMG_SANS}`;
      mateLines.forEach((l) => { x.fillText(l, W2 / 2, y); y += 40; });
    }
    if (photoH) {
      y += 50;
      if (photos.length === 1) drawPhoto(x, photos[0].img, W2 / 2, y + photoH / 2, 620, photoH - 60, -0.015);
      else {
        drawPhoto(x, photos[0].img, W2 / 2 - 222, y + photoH / 2, 400, photoH - 70, -0.035);
        drawPhoto(x, photos[1].img, W2 / 2 + 222, y + photoH / 2 + 6, 400, photoH - 70, 0.03);
      }
      y += photoH;
    }
    // Footer: date on the left, bowling alley in the middle, app name on the right, a thin gold rule above.
    const fy = H - 110;
    x.fillStyle = 'rgba(232,196,110,.5)'; x.fillRect(120, fy - 40, W2 - 240, 1.5);
    x.font = `600 24px ${IMG_SANS}`; x.fillStyle = '#b9c2cf';
    x.textAlign = 'left'; x.fillText(certDateText(cert.date), 120, fy);
    if (place) { x.textAlign = 'center'; x.fillStyle = '#f1ece2'; x.font = `700 25px ${IMG_SANS}`; x.fillText(fit(x, place, ko ? 300 : 170), W2 / 2, fy); } // the English app name is wider
    await drawCertBrand(x, W2 - 120, fy);
    x.textAlign = 'left';
    return c;
  }

  /* ───────── Excel export (stats tab) ───────── */
  // Three sheets for the selected stats period: every game (practice flagged, not dropped), one row per player per day
  // (same numbers as the results table), and one row per member (same numbers as the stats tab). Built by js/xlsx.js.
  function xlsxSheets() {
    const from = periodFrom(), cols = (k) => t(k).split('|');
    const days = Object.values(db.sessions).filter((s) => hasRecord(s) && s.date >= from).sort((a, b) => a.date.localeCompare(b.date));
    const wd = (k) => WD[lang()][parseYmd(k).getDay()];
    const team = (s, p) => (s.teamMode ? teamLabel(s, p.team) : '');
    const games = [cols('xlsxColsGames')], perDay = [cols('xlsxColsDays')], perMember = [cols('xlsxColsMembers')];
    days.forEach((s) => {
      playersByName(s).forEach((p) => usedGames(s).forEach((g, gi) => {
        const v = entryScore(g, p.id);
        if (v === null) return;
        const hd = isPractice(s, gi) ? 0 : toInt(p.hdcp);
        games.push([{ date: s.date }, wd(s.date), pname(p), team(s, p), gi + 1, v, hd, v + hd,
          isPractice(s, gi) ? t('xlsxYes') : '', g.mode === 'frame' ? t('xlsxFrame') : t('xlsxFinal')]);
      }));
      playerStats(s).filter((r) => r.played).forEach((r, i) => {
        const counted = r.scores.filter((v, gi) => v !== null && !isPractice(s, gi));
        perDay.push([{ date: s.date }, wd(s.date), pname(r.p), team(s, r.p), r.played, r.scratch, r.avg, r.hdcp, r.total, Math.max(...counted), i + 1]);
      });
    });
    membersByName().forEach((m) => {
      const gs = memberGames(m.id);
      if (!gs.length) return;
      const sc = gs.map((g) => g.score);
      perMember.push([m.name, toInt(m.handicap), new Set(gs.map((g) => g.date)).size, sc.length, avgOf(sc), Math.max(...sc), Math.min(...sc),
        sc.filter((v) => v >= 200).length, avgOf(gs.map((g) => g.score + g.hdcp))]);
    });
    if (games.length === 1) return null;
    return [
      { name: t('xlsxGames'), widths: [12, 6, 14, 12, 6, 7, 7, 7, 7, 11], rows: games },
      { name: t('xlsxDays'), widths: [12, 6, 14, 12, 8, 10, 7, 10, 8, 8, 6], rows: perDay },
      { name: t('xlsxMembers'), widths: [14, 10, 10, 8, 8, 7, 7, 10, 14], rows: perMember },
    ];
  }
  async function exportXlsx() {
    const sheets = xlsxSheets();
    if (!sheets) { toast(ui.statPeriod === 'all' || !ui.statPeriod ? t('noStats') : t('noStatsPeriod')); return; }
    if (!(await ask(t('confirmXlsx', periodRange()), t('save')))) return;
    const blob = new Blob([window.BBXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await downloadBlob(blob, `BowlingSecretary_${ymd(new Date())}.xlsx`, t('xlsxSaved'));
  }

  /* ───────── Backup ───────── */
  const backupText = () => JSON.stringify({ app: 'best-bowling', version: 1, exportedAt: new Date().toISOString(), data: db }, null, 2);
  const backupName = () => `best-bowling-backup-${ymd(new Date())}`;
  async function exportData() {
    const at = Date.now(); // before the file is written, so a change made meanwhile still counts as not backed up
    if (!(await downloadBlob(new Blob([backupText()], { type: 'application/json' }), `${backupName()}.json`, t('exported')))) return;
    setFlag(MOVE_KEY);
    setBackup({ at, later: 0 });
    render();
  }
  const IMPORT_MAX = 5 * 1024 * 1024;
  async function importData(file) {
    if (!file) return;
    if (file.size > IMPORT_MAX) { toast(t('badFile')); return; }
    try {
      const json = JSON.parse(await file.text());
      const data = json && json.data ? json.data : json;
      if (!data || !Array.isArray(data.members) || typeof data.sessions !== 'object') throw new Error('bad');
      const how = await choose(t('importAsk'), [['replace', t('importReplace'), 'outline-red'], ['merge', t('importMerge'), 'gold']]);
      if (how === 'merge') {
        const r = mergeData(data);
        save(); ui.draft = ui.cdraft = null; render();
        toast(r.members || r.added || r.updated ? t('merged', r.members, r.added, r.updated) : t('mergedNone'));
      } else if (how === 'replace') {
        db = normalize(data);
        setBackup({ at: Date.now(), later: 0 }); // what is here now is exactly what the file holds
        save(); applyTheme(); ui.draft = ui.cdraft = null; render();
        toast(t('imported'));
      }
    } catch (e) { toast(t('badFile')); }
  }
  // Merge a backup into the current data (settings stay as they are). Backup members are matched to current ones
  // by id, then by exact name, and their ids in the backup's records are rewritten to the matched member. A date
  // only in the backup is added; a date in both keeps the record edited more recently (updatedAt). A cost sheet
  // comes along when its date's record came from the backup, or when there is no sheet for that date yet.
  function mergeData(raw) {
    const inc = normalize(raw), idMap = {}, taken = new Set();
    const r = { members: 0, added: 0, updated: 0 };
    inc.members.forEach((m) => {
      const same = memberById(m.id) || db.members.find((x) => x.name === m.name);
      if (same) { idMap[m.id] = same.id; return; }
      db.members.push(m); idMap[m.id] = m.id; r.members++;
    });
    const mapId = (id) => idMap[id] || id;
    const uniq = (list) => list.filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i);
    Object.values(inc.sessions).forEach((s) => {
      if (!hasRecord(s)) return;
      s.players = uniq(s.players.map((p) => ({ ...p, id: mapId(p.id) })));
      s.games.forEach((g) => { const e = {}; Object.keys(g.entries).forEach((k) => { if (!e[mapId(k)]) e[mapId(k)] = g.entries[k]; }); g.entries = e; });
      const cur = db.sessions[s.date];
      if (!hasRecord(cur)) { db.sessions[s.date] = s; taken.add(s.date); r.added++; }
      else if ((s.updatedAt || 0) > (cur.updatedAt || 0) && JSON.stringify(s) !== JSON.stringify(cur)) { db.sessions[s.date] = s; taken.add(s.date); r.updated++; }
    });
    Object.values(inc.costs).forEach((c) => {
      c.rows = uniq(c.rows.map((x) => ({ ...x, id: mapId(x.id) })));
      (c.extras || []).forEach((x) => { x.who = [...new Set(x.who.map(mapId))]; });
      const cur = db.costs[c.date];
      if ((taken.has(c.date) && c.rows.length) || !cur || !cur.rows.length) db.costs[c.date] = c;
    });
    return r;
  }

  /* ───────── Actions ───────── */
  function pickDate(k, scroll) {
    ui.date = k; ui.kp = null; ui.calOpen = false; ui.unlocked = null;
    const d = parseYmd(k); ui.calY = d.getFullYear(); ui.calM = d.getMonth();
    render();
    if (scroll) { const el = $('#sess'); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }); }
  }
  function quickAdd() {
    const m = addMember($('#qName').value, $('#qH').value);
    if (!m) return;
    const s = sess();
    s.players.push({ id: m.id, name: m.name, hdcp: m.handicap, team: nextTeam(s) });
    commit(s); render();
    const q = $('#qName'); if (q) q.focus();
  }
  function nextTeam(s) {
    const counts = Array.from({ length: s.teamCount }, (_, i) => s.players.filter((p) => p.team === i).length);
    return counts.indexOf(Math.min(...counts));
  }
  // Team auto-balance. Each player's strength is the average of their last 20 games (practice excluded; players
  // with no games get the others' average, or 150) plus that day's handicap, since team totals include handicaps.
  // Team sizes stay within one of each other. Many random starts are each filled greedily and then improved by
  // swapping players between teams; one of the near-best splits that differs from the current one is picked,
  // so tapping again shows another fair mix.
  function balanceTeams(s) {
    const T = s.teamCount, ps = s.players, n = ps.length;
    const avgs = ps.map((p) => { const sc = memberScores(p.id).slice(-20); return sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : null; });
    const known = avgs.filter((v) => v !== null);
    const fill = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 150;
    const str = ps.map((p, i) => (avgs[i] === null ? fill : avgs[i]) + toInt(p.hdcp));
    const sums = (a) => { const out = Array(T).fill(0); a.forEach((ti, i) => { out[ti] += str[i]; }); return out; };
    const cost = (a) => { const sm = sums(a), mean = sm.reduce((x, y) => x + y, 0) / T; return sm.reduce((x, v) => x + (v - mean) ** 2, 0); };
    const spread = (a) => { const sm = sums(a); return Math.max(...sm) - Math.min(...sm); };
    // Same grouping regardless of team letters: number the teams in order of first appearance.
    const key = (a) => { const m = {}; let k = 0; return a.map((ti) => (m[ti] ?? (m[ti] = k++))).join(','); };
    const cands = [];
    for (let trial = 0; trial < 60; trial++) {
      const cap = Array.from({ length: T }, (_, ti) => Math.floor(n / T) + (ti < n % T ? 1 : 0));
      const sm = Array(T).fill(0), a = Array(n).fill(0);
      // Half the starts fill greedily (strongest first, with some jitter), half at random; both then improve by swaps.
      const greedy = trial % 2 === 0;
      const jit = ps.map((_, i) => str[i] + Math.random() * 30);
      const order = ps.map((_, i) => i).sort(greedy ? (x, y) => jit[y] - jit[x] : () => Math.random() - 0.5);
      order.forEach((i) => {
        let best = -1;
        if (greedy) { for (let ti = 0; ti < T; ti++) if (cap[ti] && (best < 0 || sm[ti] < sm[best])) best = ti; }
        else { const open = cap.map((c, ti) => (c ? ti : -1)).filter((ti) => ti >= 0); best = open[Math.floor(Math.random() * open.length)]; }
        a[i] = best; cap[best]--; sm[best] += str[i];
      });
      for (let improved = true; improved;) {
        improved = false;
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
          if (a[i] === a[j]) continue;
          const before = cost(a);
          [a[i], a[j]] = [a[j], a[i]];
          if (cost(a) < before - 1e-9) improved = true; else [a[i], a[j]] = [a[j], a[i]];
        }
      }
      cands.push({ a, spread: spread(a), key: key(a) });
    }
    // Distinct splits other than the current one, fairest first. Pick at random among those within 6 points per game
    // of the fairest split found; if none is that close, take the fairest one that differs from the current split.
    // Small groups often reach the same split from every start; one swap away from each split found gives the
    // next fairest alternatives.
    [...new Map(cands.map((c) => [c.key, c])).values()].forEach(({ a }) => {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        if (a[i] === a[j]) continue;
        const b = a.slice(); [b[i], b[j]] = [b[j], b[i]];
        cands.push({ a: b, spread: spread(b), key: key(b) });
      }
    });
    const bestSpread = Math.min(...cands.map((c) => c.spread));
    const cur = key(ps.map((p) => p.team));
    const seen = new Set([cur]);
    const others = cands.sort((x, y) => x.spread - y.spread).filter((c) => !seen.has(c.key) && seen.add(c.key));
    const close = others.filter((c) => c.spread <= bestSpread + 6);
    const pick = close.length ? close[Math.floor(Math.random() * close.length)] : others[0] || cands[0];
    return { assign: pick.a, sums: sums(pick.a) };
  }

  const actions = {
    adPrivacy() { native('adPrivacy').catch(() => {}); },
    tab(el) { ui.tab = el.dataset.tab; ui.kp = null; ui.editId = null; render(); window.scrollTo(0, 0); },
    roster(el) { ui.roster = { date: ui.date, open: el.dataset.v === '1' }; render(); },
    statFold(el) { const k = el.dataset.v; ui.statOpen[k] = !ui.statOpen[k]; render(); },
    calToggle() {
      ui.calOpen = !ui.calOpen;
      if (ui.calOpen) { const d = parseYmd(ui.date); ui.calY = d.getFullYear(); ui.calM = d.getMonth(); }
      render();
    },
    calMove(el) { const d = new Date(ui.calY, ui.calM + toInt(el.dataset.d), 1); ui.calY = d.getFullYear(); ui.calM = d.getMonth(); render(); },
    calToday() { pickDate(ymd(new Date())); },
    calDay(el) { const d = parseYmd(ui.date); d.setDate(d.getDate() + toInt(el.dataset.d)); pickDate(ymd(d)); },
    pick(el) {
      if (el.dataset.goto) { ui.tab = el.dataset.goto; window.scrollTo(0, 0); }
      pickDate(el.dataset.date, !!el.dataset.scroll || !!el.dataset.goto);
    },
    entryTeam(el) { ui.entryTeam = el.dataset.v === 'all' ? 'all' : toInt(el.dataset.v); ui.kp = null; renderKeepingGameTabs(); },
    editTeamName(el) { ui.editTeam = toInt(el.dataset.t); render(); const i = $('#teamNameIn'); if (i) { i.focus(); i.select(); } },
    saveTeamName(el) {
      const s = sess(), ti = toInt(el.dataset.t), name = ($('#teamNameIn') || {}).value || '';
      s.teamNames = s.teamNames || [];
      s.teamNames[ti] = name.trim();
      ui.editTeam = null; commit(s); render();
    },
    currency(el) {
      const from = currency(), to = el.dataset.v;
      if (!CUR_RATE[to] || from === to) return;
      // The currency applies to every sheet, so convert all saved amounts (and the defaults) at the rough rate:
      // 3,500원 → $3.50 / €3.50 / ¥350. Won and yen come out whole, dollars and euros to the cent.
      const conv = (v) => roundCur((v || 0) * CUR_RATE[to] / CUR_RATE[from], to);
      [...Object.values(db.costs), ui.cdraft].forEach((c) => {
        if (!c) return;
        c.gameFee = conv(c.gameFee); c.shoeFee = conv(c.shoeFee);
        (c.extras || []).forEach((x) => { x.amount = conv(x.amount); });
        (c.bets || []).forEach((b) => { b.amount = conv(b.amount); });
      });
      (db.penalties || []).forEach((p) => { p.amount = conv(p.amount); });
      db.feeDefaults.gameFee = conv(db.feeDefaults.gameFee); db.feeDefaults.shoeFee = conv(db.feeDefaults.shoeFee);
      db.settings.currency = to;
      save(); render();
    },
    costView(el) { ui.costView = el.dataset.v; render(); },
    unlock() { ui.unlocked = ui.date; render(); },
    lock() { ui.unlocked = null; ui.kp = null; ui.editTeam = null; render(); },
    practice() { const s = sess(); s.firstPractice = !s.firstPractice; commit(s); render(); },
    statPeriod(el) { ui.statPeriod = el.dataset.v; render(); },
    exportXlsx() { exportXlsx(); },
    moveBackup: exportData,
    backupLater() { setBackup({ later: Date.now() }); render(); },
    moveLater() { try { sessionStorage.setItem('bb-move-later', '1'); } catch (e) { /* stays */ } render(); }, // asks again next launch
    welcomeSkip() { setFlag(WELCOME_KEY); render(); },
    doc(el) { showDoc(el.dataset.k); },
    statPick(el) { ui.statId = el.dataset.id; render(); },
    kpTurn(el) { // keypad order: one bowler's whole game, or take turns each frame; a view setting, allowed on locked records
      if (el.dataset.v === 'frame') db.settings.kpTurn = 'frame'; else delete db.settings.kpTurn;
      save(); render();
    },
    sumVert() { // results table orientation; a view setting, so allowed on locked records
      db.settings.resultsVert = !db.settings.resultsVert;
      if (!db.settings.resultsVert) delete db.settings.resultsVert;
      save();
      const sum = $('#summary');
      if (sum) { sum.innerHTML = summaryInner(sess()); updateScrollBars(); }
    },
    statView(el) { ui.statView = el.dataset.v; render(); },
    togglePlayer(el) {
      const s = sess(), id = el.dataset.id, i = s.players.findIndex((p) => p.id === id);
      if (i >= 0) s.players.splice(i, 1);
      else { const m = memberById(id); s.players.push({ id, name: m.name, hdcp: toInt(m.handicap), team: nextTeam(s) }); }
      if (ui.kp && ui.kp.pid === id) ui.kp = null;
      commit(s); render();
    },
    quickAdd,
    matchMode(el) { const s = sess(); s.teamMode = el.dataset.v === '1'; commit(s); render(); },
    teamCount(el) {
      const s = sess();
      s.teamCount = Math.min(4, Math.max(2, s.teamCount + toInt(el.dataset.d)));
      s.players.forEach((p) => { if (p.team >= s.teamCount) p.team = s.teamCount - 1; });
      commit(s); render();
    },
    setTeam(el) { const s = sess(), p = s.players.find((x) => x.id === el.dataset.id); p.team = toInt(el.dataset.t); commit(s); render(); },
    async teamAuto() {
      const s = sess();
      if (s.players.length < s.teamCount) { toast(t('teamAutoNeed')); return; }
      if (s.games.some((g) => gameHasScore(s, g)) && !(await ask(t('teamAutoConfirm')))) return;
      const r = balanceTeams(s);
      s.players.forEach((p, i) => { p.team = r.assign[i]; });
      commit(s); render();
      toast(t('teamAutoDone', r.sums.map((v, ti) => `${TEAMS[ti]} ${Math.round(v)}`).join(' · ')));
    },
    cycleTeam(el) { const s = sess(), p = s.players.find((x) => x.id === el.dataset.id); p.team = (p.team + 1) % s.teamCount; commit(s); render(); },
    game(el) { const s = sess(); s.active = toInt(el.dataset.i); ui.kp = null; commit(s); renderKeepingGameTabs(); },
    addGame() { const s = sess(); s.games.push({ mode: curGame(s).mode, entries: {} }); s.active = s.games.length - 1; ui.kp = null; commit(s); render(); },
    async delGame() {
      const s = sess();
      if (!(await ask(t('confirmDelGame', s.active + 1), t('delete'), true))) return;
      s.games.splice(s.active, 1); s.active = Math.max(0, s.active - 1); ui.kp = null; commit(s); render();
    },
    mode(el) {
      const s = sess(), g = curGame(s);
      g.mode = el.dataset.v;
      // Switching to final-score entry: copy each player's frame total into an empty score box.
      if (g.mode === 'final') Object.values(g.entries).forEach((e) => { if (finalScore(e) === null && rollsScore(e) !== null) e.score = rollsScore(e); });
      ui.kp = null; commit(s); renderKeepingGameTabs();
    },
    openKp(el) {
      if (ui.kp && ui.kp.pid === el.dataset.id) return;
      ui.kp = { pid: el.dataset.id }; ui.kpScroll = true; render();
    },
    kp(el) { keypadPress(el.dataset.v); },
    async delRecord() {
      if (!(await ask(t('confirmDelRecord', dateLong(ui.date)), t('delete'), true))) return;
      delete db.sessions[ui.date]; ui.draft = null; ui.kp = null; save(); render();
    },
    certOpen() { openCert(); },
    drawOpen() { openDraw(); },
    drawClose() { closeDraw(); },
    drawMode(el) { if (!draw || draw.spinning) return; clearTimeout(drawTimer); draw.mode = el.dataset.v; draw.result = null; draw.order = null; draw.added = false; renderDraw(); },
    drawWho(el) { if (!draw) return; draw.who = draw.who === el.dataset.id ? null : el.dataset.id; renderDraw(); },
    drawPool(el) {
      if (!draw || draw.spinning) return;
      const id = el.dataset.id;
      draw.pool = draw.pool.includes(id) ? draw.pool.filter((x) => x !== id) : draw.pool.concat(id);
      renderDraw();
    },
    drawSpin() { if (draw && !draw.spinning) drawSpin(); },
    drawToCost() { if (draw && !draw.added) drawToCost(); },
    drawEdit() { if (!draw || draw.spinning) return; draw.edit = !draw.edit; renderDraw(); },
    drawPenAdd() {
      const list = ownPenalties();
      if (list.length >= PEN_MAX) return;
      list.push({ id: uid(), label: '', amount: 0 }); save(); renderDraw();
      const ins = $$('.pen-row input[data-inp="penLabel"]'); if (ins.length) ins[ins.length - 1].focus();
    },
    drawPenDel(el) { db.penalties = ownPenalties().filter((p) => p.id !== el.dataset.id); if (draw.result === el.dataset.id) draw.result = null; save(); renderDraw(); },
    goToday() { pickDate(ymd(new Date())); },
    recImg(el) {
      withBusy(async () => {
        const s = sess();
        const cv = await buildImage(dateLong(s.date), recordBlocks(s));
        await exportImage(cv, `BowlingSecretary_${s.date}.png`, el.dataset.mode);
      });
    },
    addMember() {
      if (addMember($('#mName').value, $('#mH').value)) { render(); const n = $('#mName'); if (n) n.focus(); }
    },
    editMember(el) { ui.editId = el.dataset.id; render(); const n = $('#eName'); if (n) n.focus(); },
    cancelEdit() { ui.editId = null; render(); },
    hcApply(el) {
      const m = memberById(el.dataset.id), x = m && hcSuggest(m.id);
      if (!x) return;
      m.handicap = x.hd; save(); render(); toast(t('hcApplied', 1));
    },
    async hcApplyAll() {
      const list = db.members.map((m) => ({ m, x: hcSuggest(m.id) })).filter(({ m, x }) => x && x.hd !== toInt(m.handicap));
      if (!list.length) { toast(t('hcNone')); return; }
      if (!(await ask(t('hcConfirm', list.length)))) return;
      list.forEach(({ m, x }) => { m.handicap = x.hd; });
      save(); render(); toast(t('hcApplied', list.length));
    },
    saveMember(el) {
      const m = memberById(el.dataset.id), name = $('#eName').value.trim();
      if (!name) { toast(t('nameRequired')); return; }
      if (db.members.some((x) => x.name === name && x.id !== m.id)) { toast(t('dupName')); return; }
      m.name = name; m.handicap = toHdcp($('#eH').value); ui.editId = null; save(); render();
    },
    async delMember(el) {
      const m = memberById(el.dataset.id);
      if (!(await ask(t('confirmDelMember', m.name), t('delete'), true))) return;
      db.members = db.members.filter((x) => x.id !== m.id); save(); render();
    },
    async costLoad() {
      const s = db.sessions[ui.date];
      if (!hasRecord(s)) { toast(t('noRecordForDate')); return; }
      const c = costDoc();
      if (c.rows.length && !(await ask(t('confirmReload')))) return;
      // Reloading from the record keeps who has already paid
      const paid = new Set(c.rows.filter((r) => r.paid).map((r) => r.id));
      c.rows = rowsFromSession(s).map((r) => (paid.has(r.id) ? { ...r, paid: true } : r)); commitCost(c); render(); toast(t('loaded'));
    },
    costToggle(el) { const c = costDoc(), r = c.rows.find((x) => x.id === el.dataset.id); r.on = !r.on; commitCost(c); render(); },
    costPaid(el) { const c = costDoc(), r = c.rows.find((x) => x.id === el.dataset.id); if (!r) return; r.paid = !r.paid; commitCost(c); render(); },
    costShoe(el) { const c = costDoc(), r = c.rows.find((x) => x.id === el.dataset.id); r.shoes = !r.shoes; commitCost(c); render(); },
    costGames(el) { const c = costDoc(), r = c.rows.find((x) => x.id === el.dataset.id); r.games = Math.min(99, Math.max(0, r.games + toInt(el.dataset.d))); commitCost(c); render(); },
    extraAdd() {
      const c = costDoc();
      (c.extras = c.extras || []).push({ id: uid(), label: '', amount: 0, mode: 'split', who: [] });
      commitCost(c); render();
      const inputs = $$('.xlabel'); if (inputs.length) inputs[inputs.length - 1].focus();
    },
    extraDel(el) { const c = costDoc(); c.extras = (c.extras || []).filter((x) => x.id !== el.dataset.id); commitCost(c); render(); },
    extraMode(el) {
      const c = costDoc(), x = (c.extras || []).find((e) => e.id === el.dataset.id);
      if (!x) return;
      x.mode = el.dataset.v;
      // One person: keep the first chosen person (or the first player); split: back to everyone.
      const firstOn = rowsByName(c.rows).find((r) => r.on);
      if (x.mode === 'one') x.who = x.who.length ? [x.who[0]] : firstOn ? [firstOn.id] : [];
      else x.who = [];
      commitCost(c); render();
    },
    extraWho(el) {
      const c = costDoc(), x = (c.extras || []).find((e) => e.id === el.dataset.id), pid = el.dataset.p;
      if (!x) return;
      if (x.mode === 'one') x.who = [pid];
      else {
        const cur = extraPayers(x, c);
        const next = cur.includes(pid) ? cur.filter((id) => id !== pid) : cur.concat(pid);
        if (!next.length) { toast(t('extraNeedOne')); return; }
        const all = c.rows.filter((r) => r.on).map((r) => r.id);
        x.who = next.length === all.length ? [] : next;
      }
      commitCost(c); render();
    },
    betAdd() {
      const c = costDoc(), s = db.sessions[c.date];
      (c.bets = c.bets || []).push({ id: uid(), kind: hasRecord(s) && s.teamMode ? 'team' : 'low', basis: 'game', amount: 0, hdcp: true, to: 'others', what: 'fees' });
      commitCost(c); render();
      const inputs = $$('.bitem [data-inp="betAmt"]'); if (inputs.length) inputs[inputs.length - 1].focus();
    },
    betDel(el) { const c = costDoc(); c.bets = (c.bets || []).filter((b) => b.id !== el.dataset.id); commitCost(c); render(); },
    betSet(el) {
      const c = costDoc(), b = (c.bets || []).find((x) => x.id === el.dataset.id), k = el.dataset.k;
      if (!b || !['kind', 'basis', 'to', 'what'].includes(k)) return;
      if (k === 'what') { if (el.dataset.v === 'fees') b.what = 'fees'; else delete b.what; } else b[k] = el.dataset.v;
      commitCost(c); render();
    },
    betShoes(el) { const c = costDoc(), b = (c.bets || []).find((x) => x.id === el.dataset.id); if (!b) return; if (b.shoes) delete b.shoes; else b.shoes = true; commitCost(c); render(); },
    betHdcp(el) { const c = costDoc(), b = (c.bets || []).find((x) => x.id === el.dataset.id); if (!b) return; b.hdcp = !b.hdcp; commitCost(c); render(); },
    costRemove(el) { const c = costDoc(); c.rows = c.rows.filter((x) => x.id !== el.dataset.id); commitCost(c); render(); },
    costAdd(el) {
      const c = costDoc(), m = memberById(el.dataset.id), s = db.sessions[ui.date];
      c.rows.push({ id: m.id, name: m.name, on: true, games: hasRecord(s) ? s.games.filter((g) => gameHasScore(s, g)).length || 1 : 1, shoes: true });
      commitCost(c); render();
    },
    costImg(el) {
      withBusy(async () => {
        const c = costDoc();
        const cv = await buildImage(`${t('costTitle')} · ${dateLong(c.date)}`, costBlocks(c));
        await exportImage(cv, `BowlingSecretary_${c.date}_cost.png`, el.dataset.mode);
      });
    },
    lang(el) { db.settings.lang = el.dataset.v; save(); render(); },
    theme(el) { db.settings.theme = el.dataset.v; save(); applyTheme(); render(); },
    export: exportData,
    import() { const f = $('#importFile'); f.value = ''; f.click(); },
    async reset() {
      if (!(await ask(t('confirmReset'), t('delete'), true))) return;
      const settings = db.settings;
      db = normalize({ settings }); ui.draft = ui.cdraft = null; save(); render(); toast(t('resetDone'));
    },
  };

  /* ───────── Events ───────── */
  // Any other uncaught error (e.g. inside a button action) shows briefly instead of failing silently.
  window.addEventListener('error', (e) => { if (e.message) toast(`⚠ ${e.message}`); });
  window.addEventListener('unhandledrejection', (e) => { const r = e.reason; if (r && r.name !== 'AbortError') toast(`⚠ ${(r && r.message) || r}`); });
  document.addEventListener('click', (e) => {
    if (ui.tab === 'record' && e.target.closest('#sess.locked input[readonly], #sess.locked textarea[readonly]')) { lockedNudge(); return; }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (ui.tab === 'record' && EDIT_ACTS.has(el.dataset.act) && isLocked(sess())) { lockedNudge(); return; }
    const fn = actions[el.dataset.act];
    if (fn) fn(el);
  });
  // Chart tooltips: hovering or tapping a bar shows its value above the plot.
  const showTip = (e) => {
    const bar = e.target.closest && e.target.closest('[data-tip]');
    if (!bar) return;
    const chart = bar.closest('.chart');
    $$('[data-tip].on', chart).forEach((b) => b.classList.remove('on'));
    bar.classList.add('on');
    $('.chart-tip', chart).textContent = bar.dataset.tip;
  };
  document.addEventListener('pointerover', showTip);
  document.addEventListener('scroll', (e) => { if (e.target.classList && e.target.classList.contains('tbl-wrap')) syncScrollBar(e.target); }, true);
  window.addEventListener('resize', updateScrollBars);
  document.addEventListener('click', showTip);
  // Money text fields: keep only digits (and one decimal point for dollars/euros), re-show them grouped
  // by 3 digits while typing, and return the number.
  // Amounts above moneyMax(kind) are cut to it, with a short note.
  function readMoneyInput(el, kind) {
    let raw = el.value.replace(/[^\d.]/g, '');
    if (!hasCents()) raw = raw.replace(/\./g, '');
    const [int = '', ...rest] = raw.split('.');
    const dec = rest.join('').slice(0, 2);
    const v = Number(`${int || 0}.${dec || 0}`), max = moneyMax(kind);
    if (v > max) { el.value = groupNum(max); toast(t('moneyMax', fmtMoney(max))); return max; }
    el.value = int === '' && !raw.includes('.') ? '' : Number(int || 0).toLocaleString('en-US') + (raw.includes('.') ? `.${dec}` : '');
    return v;
  }
  document.addEventListener('input', (e) => {
    // Handicap boxes on the member forms: keep the typed value within 0–HDCP_MAX.
    if (['qH', 'mH', 'eH'].includes(e.target.id) && e.target.value !== '' && String(toHdcp(e.target.value)) !== e.target.value) e.target.value = toHdcp(e.target.value);
    const el = e.target.closest('[data-inp]');
    if (!el) return;
    const k = el.dataset.inp;
    if (['hdcp', 'score', 'info'].includes(k) && isLocked(sess())) return;
    if (k === 'info') {
      const s = sess(), key = el.dataset.k;
      if (!s.players.length || !INFO_KEYS.includes(key)) return;
      const v = el.value.trim().slice(0, INFO_MAX[key]);
      s.info = s.info || {};
      if (v) s.info[key] = v; else delete s.info[key];
      if (!Object.keys(s.info).length) delete s.info;
      commit(s);
      return;
    }
    if (k === 'hdcp') {
      const s = sess(), p = s.players.find((x) => x.id === el.dataset.id);
      if (!p) return;
      p.hdcp = toHdcp(el.value);
      if (el.value !== '' && String(p.hdcp) !== el.value) el.value = p.hdcp;
      commit(s); refreshRecordNumbers();
    } else if (k === 'score') {
      const s = sess(), g = curGame(s);
      // A score over 300 is a typo (999 meant 199), not a perfect game: drop the digit that pushed it over and say so,
      // rather than clamping it to 300.
      if (el.value !== '' && toInt(el.value) > 300) {
        let w = el.value;
        while (w !== '' && toInt(w) > 300) w = w.slice(0, -1);
        el.value = w; toast(t('scoreMax'));
      }
      let v = el.value === '' ? null : Math.max(0, Math.min(300, toInt(el.value)));
      if (v !== null && String(v) !== el.value) el.value = v;
      (g.entries[el.dataset.id] || (g.entries[el.dataset.id] = { score: null, rolls: [] })).score = v;
      commit(s); refreshRecordNumbers();
    } else if (k === 'fee') {
      const c = costDoc(), v = readMoneyInput(el, 'fee');
      c[el.dataset.k] = v; db.feeDefaults[el.dataset.k] = v;
      commitCost(c); refreshCostNumbers();
    } else if (k === 'hc') {
      // Auto-handicap settings: an empty box keeps the last value until something is typed; over the limit is cut back.
      const key = el.dataset.k, max = { base: 300, pct: 100, games: 200 }[key];
      if (!max || el.value === '') return;
      const v = clampInt(el.value, key === 'games' ? 1 : 0, max);
      if (toInt(el.value) > max) el.value = v;
      db.settings.hdcpCalc = { ...hcCfg(), [key]: v };
      save();
      const list = $('#hcList'); if (list) list.innerHTML = hcListHTML();
    } else if (k === 'extraAmt' || k === 'extraLabel') {
      const c = costDoc(), x = (c.extras || []).find((e) => e.id === el.dataset.id);
      if (!x) return;
      if (k === 'extraAmt') x.amount = readMoneyInput(el, 'extra'); else x.label = el.value.slice(0, 20);
      commitCost(c); refreshCostNumbers();
    } else if (k === 'penLabel' || k === 'penAmt') {
      const list = ownPenalties(), p = list.find((x) => x.id === el.dataset.id);
      if (!p) return;
      if (k === 'penAmt') p.amount = readMoneyInput(el, 'extra'); else p.label = el.value.slice(0, 20);
      save();
    } else if (k === 'betAmt') {
      const c = costDoc(), b = (c.bets || []).find((x) => x.id === el.dataset.id);
      if (!b) return;
      b.amount = readMoneyInput(el, 'fee');
      commitCost(c); refreshCostNumbers();
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'importFile') importData(e.target.files[0]);
  });
  // Enter in the name fields submits. While an IME is composing, Enter usually just commits the text: for Japanese/Chinese
  // that's picking the conversion, so it must not submit; for Korean it finishes the last syllable, and users expect the
  // same Enter to submit. So an Enter during composition waits for compositionend and submits only if Hangul was committed.
  // (Chrome fires keydown with isComposing before compositionend; Safari fires compositionend first, then keydown 229.)
  const ENTER_FIELDS = ['qName', 'qH', 'mName', 'mH', 'teamNameIn', 'eName', 'eH'];
  const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;
  let imeEnter = null, lastCommit = null;
  function submitField(el) {
    const id = el.id;
    if (id === 'qName' || id === 'qH') quickAdd();
    else if (id === 'mName' || id === 'mH') actions.addMember();
    else if (id === 'teamNameIn') { const b = $('[data-act="saveTeamName"]'); if (b) actions.saveTeamName(b); }
    else if (id === 'eName' || id === 'eH') { const b = $('[data-act="saveMember"]'); if (b) actions.saveMember(b); }
  }
  document.addEventListener('compositionend', (e) => {
    const hangul = HANGUL.test(e.data || '');
    lastCommit = { el: e.target, hangul, at: Date.now() };
    if (imeEnter === e.target) { imeEnter = null; if (hangul) setTimeout(() => submitField(e.target)); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.keyCode !== 229) return;
    if (ENTER_FIELDS.includes(e.target.id)) {
      if (e.isComposing) { if (e.key === 'Enter') imeEnter = e.target; return; }
      if (e.keyCode === 229) {
        const c = lastCommit;
        if (e.key === 'Enter' && c && c.el === e.target && Date.now() - c.at < 150 && c.hangul) { e.preventDefault(); submitField(e.target); }
        return;
      }
      e.preventDefault(); submitField(e.target);
    } else if (e.key === 'Enter' && e.target.dataset.inp === 'score') {
      e.preventDefault();
      const all = $$('[data-inp="score"]'), i = all.indexOf(e.target);
      if (all[i + 1]) all[i + 1].focus(); else e.target.blur();
    }
  });

  /* ───────── Phone back button ───────── */
  // Android's back button used to close the app at once (there was no page history). Keep one extra history
  // entry: each back press lands in popstate, which closes the top layer (dialog, keypad, calendar), returns
  // to the record tab, and only on a second press within 2 seconds leaves the app.
  let lastBack = 0;
  function backStep() {
    const m = $('#modal');
    if (m && !m.hidden) {
      if (cert && cert.type) { cert.type = null; renderCert(); return true; }
      m.click(); // every dialog treats a tap on its backdrop as cancel/close
      return true;
    }
    if (ui.kp) { ui.kp = null; render(); return true; }
    if (ui.calOpen) { ui.calOpen = false; render(); return true; }
    if (ui.editId !== null && ui.editId !== undefined) { ui.editId = null; render(); return true; }
    if (ui.tab !== 'record') { ui.tab = 'record'; render(); window.scrollTo(0, 0); return true; }
    return false;
  }
  // In the Android app the BBNative plugin sends every back press here as a "back" event instead (no history).
  if (NATIVE) {
    window.Capacitor.addListener('BBNative', 'back', () => {
      if (backStep()) return;
      if (Date.now() - lastBack < 2000) { native('exitApp'); return; }
      lastBack = Date.now();
      toast(t('backExit'));
    });
  } else {
    window.addEventListener('popstate', () => {
      if (backStep()) { history.pushState({ bb: 1 }, ''); return; }
      if (Date.now() - lastBack < 2000) { history.back(); return; } // second press: leave
      lastBack = Date.now();
      toast(t('backExit'));
      history.pushState({ bb: 1 }, '');
    });
  }

  /* ───────── Boot ───────── */
  if (window.top !== window.self) { document.documentElement.innerHTML = ''; return; }
  // Android launcher shortcuts (tools/twa-shortcuts.mjs) open ?tab=record|cost|stats; drop the query afterwards
  const startTab = new URLSearchParams(location.search).get('tab');
  if (['record', 'members', 'cost', 'stats', 'settings'].includes(startTab)) ui.tab = startTab;
  if (location.search) history.replaceState(history.state, '', location.pathname + location.hash);
  applyTheme();
  render();
  const openTab = (tab) => {
    if (!['record', 'cost', 'stats'].includes(tab)) return;
    ui.tab = tab; ui.kp = null; ui.editId = null; render(); window.scrollTo(0, 0);
  };
  if (NATIVE) { // launcher shortcuts: at launch, and while the app is already open
    native('launchTab').then((r) => openTab(r && r.tab)).catch(() => {});
    window.Capacitor.addListener('BBNative', 'tab', (r) => openTab(r && r.tab));
    // Where the law gives a choice about ads (Europe), Settings gets a row to change it
    window.Capacitor.addListener('BBNative', 'adPrivacy', (r) => { ui.adPrivacy = !!(r && r.needed); if (ui.tab === 'settings') render(); });
  } else if (!history.state || !history.state.bb) history.pushState({ bb: 1 }, '');
  const launch = $('#launch');
  if (launch) {
    const closeLaunch = () => { launch.classList.add('hide'); setTimeout(() => launch.remove(), 400); adsReady = true; syncAd(); };
    setTimeout(closeLaunch, 1000);
    launch.addEventListener('click', closeLaunch);
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  // (not in the Android app: its files ship inside it, and a worker would only keep stale copies)
  if (!NATIVE && 'serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    // No reload when an updated worker takes over: it fetches network-first with revalidation, so this launch
    // already runs the latest files, and a reload would flash the page.
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update()).catch(() => {}));
  }
})();
