(function () {
  'use strict';

  var DATA_URL = 'data/places.json';

  var regionsEl = document.getElementById('regions');
  var cardsEl = document.getElementById('cards');
  var statusEl = document.getElementById('status');

  var data = null;
  var selected = null;

  function showError(message) {
    statusEl.textContent = message;
    statusEl.classList.add('error');
  }

  function setStatus(message) {
    statusEl.textContent = message;
    statusEl.classList.remove('error');
  }

  function safeUrl(value) {
    return /^https?:\/\//i.test(value) ? value : null;
  }

  function hostOf(value) {
    try { return new URL(value).hostname.replace(/^www\./, ''); }
    catch (e) { return '출처'; }
  }

  function makeCard(place) {
    var card = document.createElement('article');
    card.className = 'card';

    var kind = document.createElement('span');
    kind.className = 'card-kind';
    kind.textContent = place.kind;

    var name = document.createElement('h3');
    name.className = 'card-name';
    name.textContent = place.name;

    var desc = document.createElement('p');
    desc.className = 'card-desc';
    desc.textContent = place.desc;

    card.append(kind, name, desc);

    var href = safeUrl(place.source);
    if (href) {
      var link = document.createElement('a');
      link.className = 'card-link';
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '출처 보기 · ' + hostOf(href);
      card.append(link);
    }
    return card;
  }

  function render() {
    cardsEl.replaceChildren();

    var buttons = regionsEl.querySelectorAll('.chip');
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.region === selected));
    });

    if (!selected) {
      setStatus('위에서 지역을 고르면 갈 만한 곳이 카드로 나와요.');
      return;
    }

    var places = data.places.filter(function (p) { return p.region === selected; });
    if (places.length === 0) {
      setStatus(selected + ' 장소는 아직 준비 중이에요. 조금만 기다려 주세요.');
      return;
    }

    setStatus(selected + '에서 갈 만한 곳 ' + places.length + '곳');
    cardsEl.append.apply(cardsEl, places.map(makeCard));
  }

  function select(region) {
    selected = region;
    render();
  }

  function buildRegions() {
    data.regions.forEach(function (region) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip';
      button.dataset.region = region;
      button.textContent = region;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', function () { select(region); });
      regionsEl.append(button);
    });
  }

  function load() {
    if (location.protocol === 'file:') {
      showError('파일을 더블클릭해서 열면 데이터를 읽을 수 없어요. 간단한 웹 서버로 열어 주세요.');
      return;
    }
    fetch(DATA_URL)
      .then(function (res) {
        if (!res.ok) { throw new Error('HTTP ' + res.status); }
        return res.json();
      })
      .then(function (json) {
        data = json;
        buildRegions();
        render();
      })
      .catch(function () {
        showError('장소 데이터를 불러오지 못했어요. data/places.json 파일을 확인해 주세요.');
      });
  }

  load();
})();
