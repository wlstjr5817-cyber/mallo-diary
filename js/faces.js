/* 표정 그림: 기록할 때와 달력에서 같은 SVG를 크기만 바꿔 쓴다.
   색·얼굴 모양·눈과 입이 모두 달라 색을 구별하기 어려운 사람도 모양으로 알아볼 수 있다. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const SHAPES = {
    // 차분해요: 둥근 조약돌, 감은 눈, 잔잔한 미소
    calm: {body: 'M24 5C36.5 5 45 12.6 45 23.4 45 34 36.4 41 24 41 11.6 41 3 34 3 23.4 3 12.6 11.5 5 24 5Z',
      parts: [['path', 'M13.5 22.5q3.2 3.4 6.4 0'], ['path', 'M28.1 22.5q3.2 3.4 6.4 0'], ['path', 'M19.5 29.6q4.5 3.4 9 0']]},
    // 기뻐요: 동글고 살짝 기운 얼굴, 웃는 눈, 크게 벌린 입, 볼터치
    joy: {body: 'M24 3.5C37 3.5 45.5 11.6 45.5 23 45.5 34.8 36.6 42 24 42 11 42 2.5 34.6 2.5 22.6 2.5 11.4 11.6 3.5 24 3.5Z', rotate: -6,
      parts: [['path', 'M13.6 21.4q3.2-4.2 6.4 0'], ['path', 'M28 21.4q3.2-4.2 6.4 0'], ['fill', 'M17.6 26.6h12.8q-.4 7.6-6.4 7.6t-6.4-7.6Z'],
        ['cheek', 11.6, 27.6], ['cheek', 36.4, 27.6]]},
    // 그저 그래요: 네모에 가까운 얼굴, 점 눈, 일자 입
    okay: {body: 'M14 6H34C41.2 6 44 9 44 16V30C44 37 41 40 34 40H14C7 40 4 37 4 30V16C4 9 6.8 6 14 6Z',
      parts: [['dot', 17, 21], ['dot', 31, 21], ['path', 'M18.6 30.2h10.8']]},
    // 불안해요(폰 v2 추가): 살짝 기운 얼굴, 안쪽이 올라간 걱정 눈썹, 떨리는 입, 땀방울
    anxious: {body: 'M24 4.5C36 4.5 44.5 12 44.5 23 44.5 34.5 36 41.5 24 41.5 12 41.5 3.5 34.5 3.5 23 3.5 12 12 4.5 24 4.5Z', rotate: 3,
      parts: [['path', 'M13.4 17.8l6-2.2'], ['path', 'M28.6 15.6l6 2.2'], ['dot', 17, 23], ['dot', 31, 23],
        ['path', 'M17.8 31.6q1.55-1.8 3.1 0t3.1 0 3.1 0 3.1 0'], ['soft', 'M39.2 10.6q2.6 3.6 0 5.4q-2.6-1.8 0-5.4Z']]},
    // 화나요(폰 v2 추가): 단단한 얼굴, 안쪽이 내려간 눈썹, 꾹 다문 처진 입
    angry: {body: 'M24 5C35.6 5 44 10.8 44 21.6 44 33.6 36.2 41 24 41 11.8 41 4 33.6 4 21.6 4 10.8 12.4 5 24 5Z',
      parts: [['path', 'M12.8 15.4l7 3'], ['path', 'M28.2 18.4l7-3'], ['dot', 17.2, 23.4], ['dot', 30.8, 23.4], ['path', 'M18.4 32.6q5.6-4.2 11.2 0']]},
    // 가라앉아요(폰 v2 라벨: 슬퍼요): 아래로 처진 물방울 얼굴, 처진 눈썹, 내려간 입
    low: {body: 'M24 4.5C31.4 4.5 36.4 9.6 39.4 17.6 43.4 28.6 41 41.5 24 41.5 7 41.5 4.6 28.6 8.6 17.6 11.6 9.6 16.6 4.5 24 4.5Z',
      parts: [['path', 'M13.6 19.4l5.4-1.9'], ['path', 'M29 17.5l5.4 1.9'], ['dot', 17.4, 24.6], ['dot', 30.6, 24.6], ['path', 'M19.2 33.2q4.8-4.2 9.6 0']]},
    // 지쳤어요: 납작하게 기운 얼굴, 반쯤 감긴 눈, 물결 입
    tired: {body: 'M24 10C38.4 10 46 16.4 46 25.2 46 34.4 37 40.5 24 40.5 11 40.5 2 34.4 2 25.2 2 16.4 9.6 10 24 10Z', rotate: 5,
      parts: [['path', 'M12.6 24.2h7.6'], ['path', 'M27.8 24.2h7.6'], ['soft', 'M13.8 27.4q2.6 1.4 5.2 0'], ['soft', 'M29 27.4q2.6 1.4 5.2 0'],
        ['path', 'M18.6 33.4q2.7-2.2 5.4 0t5.4 0']]}
  };

  function el(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  }

  function face(mood, size, options) {
    const M = root.MalloModel;
    const info = typeof mood === 'object' && mood ? mood : (M.MOOD_BY_KEY[mood] || null);
    const key = info ? info.key : '';
    const shape = SHAPES[key];
    const svg = el('svg', {viewBox: '0 0 48 46', width: size || 40, height: Math.round((size || 40) * 46 / 48), class: 'face face-' + (shape ? key : 'other'), 'aria-hidden': 'true', focusable: 'false'});
    const color = info ? info.color : '#e4dfd3';
    const ink = info ? info.ink : '#3e3a2e';
    const g = el('g', shape && shape.rotate ? {transform: 'rotate(' + shape.rotate + ' 24 23)'} : {});
    g.append(el('path', {d: 'M24 44.5c-9 0-16-1.3-16-2.6s7-2.4 16-2.4 16 1 16 2.4-7 2.6-16 2.6Z', fill: '#2a3a2f', opacity: '.08'}));
    if (shape) {
      g.append(el('path', {d: shape.body, fill: color}));
      g.append(el('path', {d: shape.body, fill: 'none', stroke: ink, 'stroke-opacity': '.14', 'stroke-width': '1.2'}));
      for (const [type, a, b] of shape.parts) {
        if (type === 'path') g.append(el('path', {d: a, fill: 'none', stroke: ink, 'stroke-width': '2.3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));
        if (type === 'soft') g.append(el('path', {d: a, fill: 'none', stroke: ink, 'stroke-width': '1.4', 'stroke-linecap': 'round', opacity: '.45'}));
        if (type === 'fill') g.append(el('path', {d: a, fill: ink}));
        if (type === 'dot') g.append(el('circle', {cx: a, cy: b, r: '2.3', fill: ink}));
        if (type === 'cheek') g.append(el('ellipse', {cx: a, cy: b, rx: '2.9', ry: '1.9', fill: '#e48d6f', opacity: '.5'}));
      }
    } else {
      // 지금 표정 목록에 없는 과거 기분: 모양을 지어내지 않고 빈 얼굴 + 원래 라벨로 보여 준다.
      g.append(el('circle', {cx: 24, cy: 23, r: 19, fill: color, stroke: ink, 'stroke-opacity': '.3', 'stroke-dasharray': '3 3'}));
      const t = el('text', {x: 24, y: 28, 'text-anchor': 'middle', 'font-size': '14', fill: ink});
      t.textContent = '?';
      g.append(t);
    }
    svg.append(g);
    if (options && options.title) { const title = el('title', {}); title.textContent = options.title; svg.prepend(title); svg.removeAttribute('aria-hidden'); svg.setAttribute('role', 'img'); }
    return svg;
  }

  /* 글만 남긴 날의 쪽지 */
  function note(size) {
    const s = size || 24;
    const svg = el('svg', {viewBox: '0 0 24 26', width: s, height: Math.round(s * 26 / 24), class: 'note-icon', 'aria-hidden': 'true', focusable: 'false'});
    svg.append(
      el('path', {d: 'M5 3.5h10.5L20 8v13.5c0 .8-.7 1.5-1.5 1.5h-13c-.8 0-1.5-.7-1.5-1.5v-16.5c0-.8.7-1.5 1.5-1.5Z', fill: '#f6ead9', stroke: '#b4603f', 'stroke-width': '1.4', transform: 'rotate(-6 12 13)'}),
      el('path', {d: 'M8 11.5h8M8 15h8M8 18.5h5', stroke: '#b4603f', 'stroke-width': '1.3', 'stroke-linecap': 'round', opacity: '.8', transform: 'rotate(-6 12 13)'})
    );
    return svg;
  }

  root.MalloFaces = {face, note};
})(globalThis);
