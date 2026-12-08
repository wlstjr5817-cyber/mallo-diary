/* 말로일기 폰 v2 · 일기 뒤에 건네는 위로 한마디 · 질문 하나 · 선인의 문장
   - AI가 아니다. 고른 마음 무리(mood)와 글 속 낱말만 보고 아래 모음에서 고른다. 일기 내용은 기기 밖으로 나가지 않는다.
   - 선인의 문장은 2026-12-08에 원문 페이지에서 글자를 확인한 것만 넣었다(확인 주소는 각 항목의 url).
     우리말 문장은 말로일기가 옮긴 것이다. 에픽테토스·마르쿠스 아우렐리우스는 영어 번역(카터·롱)을 바탕으로 옮겼다. */
(function (root) {
  'use strict';
  const AN = 'https://zh.wikisource.org/wiki/%E8%AB%96%E8%AA%9E/%E5%85%A8%E8%A6%BD';
  const MZ = 'https://zh.wikisource.org/wiki/%E5%AD%9F%E5%AD%90/%E5%85%A8%E8%A6%BD';
  const SL = n => 'https://www.thelatinlibrary.com/sen/seneca.ep' + n + '.shtml';

  const QUOTES = [
    {id: 'an-1-1', fam: ['angry', 'low'], text: '남이 알아주지 않아도 서운해하지 않는다면, 그 또한 군자답지 않은가.', who: '공자', book: '『논어』 학이편', orig: '人不知而不慍，不亦君子乎', url: AN},
    {id: 'an-1-4', fam: ['okay', 'none'], text: '나는 날마다 세 번 나 자신을 돌아본다.', who: '증자', book: '『논어』 학이편', orig: '吾日三省吾身', url: AN},
    {id: 'an-7-36', fam: ['anxious'], text: '군자는 마음이 평탄하고 너그럽지만, 소인은 늘 근심에 잠겨 있다.', who: '공자', book: '『논어』 술이편', orig: '君子坦蕩蕩，小人長戚戚', url: AN},
    {id: 'an-7-18', fam: ['joy'], text: '무언가에 몰두하면 끼니를 잊고, 즐거워서 근심을 잊으며, 늙어 가는 줄도 모른다.', who: '공자', book: '『논어』 술이편', orig: '發憤忘食，樂以忘憂，不知老之將至云爾', url: AN},
    {id: 'an-9-28', fam: ['low', 'tired'], text: '날이 추워진 뒤에야 소나무와 잣나무가 늦게 시든다는 것을 안다.', who: '공자', book: '『논어』 자한편', orig: '歲寒，然後知松柏之後凋也', url: AN},
    {id: 'an-9-29', fam: ['anxious'], text: '지혜로운 사람은 미혹되지 않고, 어진 사람은 근심하지 않으며, 용기 있는 사람은 두려워하지 않는다.', who: '공자', book: '『논어』 자한편', orig: '知者不惑，仁者不憂，勇者不懼', url: AN},
    {id: 'an-9-17', fam: ['okay'], text: '흘러가는 것은 이와 같구나. 밤낮을 쉬지 않는다.', who: '공자', book: '『논어』 자한편', orig: '逝者如斯夫！不舍晝夜', url: AN},
    {id: 'an-12-4', fam: ['anxious'], text: '안으로 돌아보아 부끄러움이 없다면, 무엇을 근심하고 무엇을 두려워하겠는가.', who: '공자', book: '『논어』 안연편', orig: '內省不疚，夫何憂何懼', url: AN},
    {id: 'an-15-29', fam: ['low'], text: '잘못하고도 고치지 않는 것, 그것을 잘못이라 한다.', who: '공자', book: '『논어』 위령공편', orig: '過而不改，是謂過矣', url: AN},
    {id: 'an-6-9', fam: ['calm', 'joy'], text: '한 그릇 밥과 한 바가지 물로 누추한 골목에 살면 남들은 그 근심을 견디지 못하는데, 안회는 그 즐거움을 바꾸지 않는구나.', who: '공자', book: '『논어』 옹야편', orig: '一簞食，一瓢飮，在陋巷，人不堪其憂，回也不改其樂', url: AN},
    {id: 'an-4-17', fam: ['okay', 'angry'], text: '어진 사람을 보면 그와 같아지기를 생각하고, 그렇지 못한 사람을 보면 속으로 나를 돌아본다.', who: '공자', book: '『논어』 이인편', orig: '見賢思齊焉，見不賢而內自省也', url: AN},
    {id: 'mz-6b-15', fam: ['tired', 'low'], text: '하늘이 어떤 사람에게 큰일을 맡기려 할 때는, 반드시 먼저 그 마음을 괴롭히고 그 몸을 수고롭게 한다.', who: '맹자', book: '『맹자』 고자 하편', orig: '天將降大任於是人也，必先苦其心志，勞其筋骨', url: MZ},
    {id: 'sen-13-4', fam: ['anxious'], text: '우리를 짓누르는 것보다 겁주는 것이 더 많다. 우리는 실제보다 생각 때문에 더 자주 괴로워한다.', who: '세네카', book: '『루킬리우스에게 보내는 편지』 13', orig: 'Plura sunt, Lucili, quae nos terrent quam quae premunt, et saepius opinione quam re laboramus.', url: SL(2)},
    {id: 'sen-1-3', fam: ['tired', 'okay'], text: '모든 것은 남의 것이지만, 시간만은 우리의 것이다.', who: '세네카', book: '『루킬리우스에게 보내는 편지』 1', orig: 'Omnia, Lucili, aliena sunt, tempus tantum nostrum est', url: SL(1)},
    {id: 'sen-2-6', fam: ['calm', 'okay'], text: '가진 것이 적은 사람이 아니라, 더 많이 바라는 사람이 가난하다.', who: '세네카', book: '『루킬리우스에게 보내는 편지』 2', orig: 'non qui parum habet, sed qui plus cupit, pauper est', url: SL(1)},
    {id: 'sen-28-1', fam: ['low', 'tired'], text: '바꿔야 할 것은 하늘(사는 곳)이 아니라 마음이다.', who: '세네카', book: '『루킬리우스에게 보내는 편지』 28', orig: 'Animum debes mutare, non caelum.', url: SL(3)},
    {id: 'sen-9-6', fam: ['low'], text: '사랑받고 싶다면, 먼저 사랑하라.', who: '세네카', book: '『루킬리우스에게 보내는 편지』 9 (헤카톤의 말을 옮김)', orig: 'si vis amari, ama', url: SL(1)},
    {id: 'sen-23-4', fam: ['joy'], text: '믿어 보라, 참된 기쁨은 진지한 것이다.', who: '세네카', book: '『루킬리우스에게 보내는 편지』 23', orig: 'Mihi crede, verum gaudium res severa est.', url: SL(3)},
    {id: 'sen-brev-1-3', fam: ['tired', 'okay'], text: '우리에게 주어진 시간이 짧은 것이 아니라, 우리가 많이 잃어버린 것이다.', who: '세네카', book: '『인생의 짧음에 관하여』 1', orig: 'Non exiguum temporis habemus, sed multum perdidimus.', url: 'https://www.thelatinlibrary.com/sen/sen.brevita.shtml'},
    {id: 'sen-ira-3-12', fam: ['angry'], text: '분노를 다스리는 가장 큰 약은 미루는 것이다.', who: '세네카', book: '『분노에 관하여』 3권 12', orig: 'maximum remedium irae dilatio est', url: 'https://www.thelatinlibrary.com/sen/sen.ira3.shtml'},
    {id: 'epi-5', fam: ['angry', 'anxious'], text: '사람을 괴롭히는 것은 일 자체가 아니라, 그 일에 대해 품은 생각이다.', who: '에픽테토스', book: '『엥케이리디온』 5', orig: 'Men are disturbed, not by things, but by the principles and notions which they form concerning things. (Carter 영역)', url: 'https://classics.mit.edu/Epictetus/epicench.html'},
    {id: 'ma-8', fam: ['angry', 'anxious'], text: '바깥의 무언가 때문에 괴롭다면, 너를 흔드는 것은 그것이 아니라 그것에 대한 너의 판단이다.', who: '마르쿠스 아우렐리우스', book: '『명상록』 8권', orig: 'If thou art pained by any external thing, it is not this thing that disturbs thee, but thy own judgement about it. (Long 영역)', url: 'https://classics.mit.edu/Antoninus/meditations.8.eight.html'},
    {id: 'ma-4-3', fam: ['tired', 'calm'], text: '사람이 자기 마음속으로 물러날 때만큼 고요하고 걱정 없는 곳은 없다.', who: '마르쿠스 아우렐리우스', book: '『명상록』 4권', orig: 'For nowhere either with more quiet or more freedom from trouble does a man retire than into his own soul (Long 영역)', url: 'https://classics.mit.edu/Antoninus/meditations.4.four.html'},
    {id: 'ma-5-16', fam: ['calm', 'none'], text: '늘 품는 생각이 곧 마음의 모양이 된다. 영혼은 생각으로 물든다.', who: '마르쿠스 아우렐리우스', book: '『명상록』 5권', orig: 'Such as are thy habitual thoughts, such also will be the character of thy mind; for the soul is dyed by the thoughts. (Long 영역)', url: 'https://classics.mit.edu/Antoninus/meditations.5.five.html'}
  ];
  const QUOTE_BY_ID = Object.fromEntries(QUOTES.map(q => [q.id, q]));

  /* 위로 한마디: {마음}은 사용자가 고른 낱말(예: ‘서운해요’)로 바뀐다. */
  const COMFORT = {
    joy: ['{마음} 마음이 오늘을 환하게 만들었네요. 이 순간을 오래 기억해요.', '좋은 일을 좋다고 적어 둔 것, 그것도 나를 아끼는 일이에요.'],
    calm: ['{마음} 하루를 보낸 나에게 잘했다고 말해 주세요.', '마음이 고요한 날의 기록은 흔들리는 날에 다시 꺼내 볼 힘이 돼요.'],
    okay: ['특별하지 않은 날도 나의 하루예요. 꺼내 놓은 마음, 잘 받았어요.', '{마음} 날에도 마음을 들여다본 것만으로 충분해요.'],
    anxious: ['{마음} 마음은 무언가를 소중히 여긴다는 뜻이기도 해요. 천천히 숨을 한 번 쉬어 봐요.', '걱정을 글로 꺼내면 머릿속에서만 돌던 것이 조금 작아져요. 잘 꺼냈어요.'],
    angry: ['화가 나는 건 자연스러운 일이에요. 글로 꺼낸 것만으로도 한 걸음 물러설 수 있어요.', '{마음} 마음 밑에는 지키고 싶었던 무언가가 있었을 거예요.'],
    low: ['{마음} 마음을 혼자 견디지 않고 꺼내 줘서 고마워요. 오늘은 나에게 조금 더 다정해도 괜찮아요.', '마음이 내려앉은 날도 지나가요. 오늘의 나를 그대로 안아 주세요.'],
    tired: ['많이 애쓴 하루였네요. 오늘은 쉬어도 괜찮아요.', '{마음} 날에는 해낸 것보다 버틴 것을 먼저 알아봐 주세요.'],
    none: ['마음을 꺼내 놓았어요. 오늘의 나를 그대로 받아 주세요.']
  };

  /* 질문: 감정을 단정하지 않고, 스스로 돌아보게 하는 것만. */
  const QUESTIONS = {
    joy: ['이 기쁨을 만든 건 무엇이었나요? 다시 만들 수 있는 것인가요?', '기뻤던 그 순간, 몸은 어떤 느낌이었나요?', '이 마음을 함께 나누고 싶은 사람이 있나요?', '오늘의 나에게 고맙다고 한다면, 무엇 때문일까요?'],
    calm: ['지금의 편안함은 어디에서 왔을까요?', '이 마음을 내일도 이어 가려면 무엇이 필요할까요?', '오늘 내려놓은 것이 있다면 무엇인가요?'],
    okay: ['오늘 하루를 한 낱말로 고쳐 부른다면 어떤 말이 될까요?', '별일 없던 하루에도 마음에 걸린 작은 장면이 있었나요?', '지금 가장 바라는 것은 무엇인가요?'],
    anxious: ['걱정되는 일 가운데 실제로 일어난 일과 아직 일어나지 않은 일을 나눠 본다면요?', '그 걱정이 정말 지키고 싶은 것은 무엇일까요?', '지금 할 수 있는 가장 작은 한 가지는 무엇일까요?', '가장 친한 친구가 같은 걱정을 한다면, 뭐라고 말해 줄 건가요?'],
    angry: ['화가 난 바로 그 순간, 무엇이 지켜지지 않았다고 느꼈나요?', '그 화 밑에 서운함이나 피곤함이 숨어 있지는 않나요?', '하루 뒤에 다시 보면 이 일은 어떻게 보일 것 같아요?', '그 사람에게 바랐던 것을 한 문장으로 쓴다면요?'],
    low: ['이 슬픔이 아끼는 것은 무엇일까요?', '오늘 나를 가장 아프게 한 말이나 장면은 무엇이었나요?', '지금 나에게 필요한 위로는 어떤 모양인가요?', '작게라도 나를 돌볼 수 있는 일 하나는 무엇일까요?'],
    tired: ['오늘 무엇이 가장 많은 힘을 가져갔나요?', '내려놓아도 괜찮은 일이 하나 있다면 무엇일까요?', '푹 쉬었다고 느낀 마지막 때는 언제였나요?'],
    none: ['이 글을 쓰기 직전과 지금, 마음이 어떻게 달라졌나요?', '오늘 이 장면에 이름을 붙인다면 뭐라고 부를까요?']
  };

  /* 글 속 낱말 → 그 이야기에 맞춘 질문(먼저 건넨다). 낱말이 글에 그대로 있을 때만 쓴다. */
  const TOPICS = [
    {name: '일', words: ['회사', '업무', '상사', '팀장', '출근', '야근', '과제', '시험', '발표', '마감', '면접'],
      qs: ['그 일에서 가장 마음이 쓰인 순간은 언제였나요?', '그 일이 잘 풀린다면, 무엇이 달라질 것 같아요?']},
    {name: '가족', words: ['엄마', '아빠', '부모', '가족', '동생', '언니', '오빠', '누나', '남편', '아내', '아이', '딸', '아들'],
      qs: ['그 사람에게 정말 하고 싶었던 말은 무엇이었나요?', '그 사람과 있을 때 내가 바라는 내 모습은 어떤 모습인가요?']},
    {name: '사람', words: ['친구', '동료', '연락', '애인', '남자친구', '여자친구', '팀원'],
      qs: ['그 사람과의 일에서 내가 바랐던 것은 무엇이었을까요?', '그 사람의 입장에서 오늘을 본다면 어떻게 보일까요?']},
    {name: '쉼', words: ['잠', '못 잤', '피곤', '졸려', '쉬고', '쉬지', '아파', '아팠'],
      qs: ['오늘 나를 조금이라도 쉬게 해 준 것은 무엇이었나요?', '내 몸이 지금 가장 바라는 것은 무엇일까요?']},
    {name: '돈', words: ['돈', '월세', '카드값', '매출', '주문', '대출', '적금'],
      qs: ['그 걱정 가운데 지금 내가 할 수 있는 것과 할 수 없는 것을 나눠 본다면요?']},
    {name: '앞날', words: ['내일', '앞으로', '미래', '다음 주', '계획'],
      qs: ['내일의 나에게 한 문장을 건넨다면 뭐라고 할까요?']}
  ];

  const seedOf = id => [...String(id || '')].reduce((a, c) => a + c.charCodeAt(0), 0);

  /* n: 같은 기록에서 '다른 질문'을 누른 횟수(0부터). 같은 n이면 늘 같은 결과(다시 열어도 바뀌지 않게). */
  function make(entry, n) {
    const M = root.MalloModel;
    const k = Number(n) || 0;
    const fam = entry && M.MOOD_BY_KEY[entry.mood] ? entry.mood : 'none';
    const label = (entry && entry.moodLabel) || (M.MOOD_BY_KEY[fam] || {}).label || '';
    const text = String((entry && entry.original) || '');
    const seed = seedOf(entry && entry.id);
    const topics = TOPICS.filter(t => t.words.some(w => text.includes(w)));
    const topicQs = topics.flatMap(t => t.qs);
    const pool = [...topicQs, ...QUESTIONS[fam]];
    const qIndex = topicQs.length ? k % pool.length : (seed + k) % pool.length;
    const comforts = COMFORT[fam];
    const comfort = comforts[(seed + k) % comforts.length].replace('{마음}', label ? '‘' + label + '’' : '그런');
    const quotes = QUOTES.filter(q => q.fam.includes(fam));
    const quote = quotes[(seed + k) % quotes.length];
    return {comfort, question: pool[qIndex], quoteId: quote.id, topics: topics.map(t => t.name)};
  }

  root.MalloReflect = {make, QUOTES, QUOTE_BY_ID, source: 'mallo-rule'};
})(globalThis);
