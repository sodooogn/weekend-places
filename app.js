(function () {
  'use strict';

  var DATA_URL = 'data/places.json';
  var KOREA_CENTER = [36.4, 127.9];
  var KOREA_ZOOM = 7;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var regionsEl = document.getElementById('regions');
  var cardsEl = document.getElementById('cards');
  var statusEl = document.getElementById('status');
  var mapEl = document.getElementById('map');

  var data = null;
  var selected = null;

  var map = null;
  var layer = null;
  var markers = {};   // 장소 번호(places 배열 위치) -> 지도 마커
  var cardEls = {};   // 장소 번호 -> 카드 요소
  var activeId = null;

  /* ───── 공통 도우미 ───── */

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

  function hasCoords(place) {
    return typeof place.lat === 'number' && typeof place.lng === 'number' &&
      isFinite(place.lat) && isFinite(place.lng);
  }

  /* ───── 지도 ───── */

  function initMap() {
    if (typeof L === 'undefined') {
      mapEl.classList.add('map-fallback');
      mapEl.textContent = '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요. 카드는 그대로 볼 수 있어요.';
      return;
    }
    map = L.map(mapEl, { scrollWheelZoom: false }).setView(KOREA_CENTER, KOREA_ZOOM);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    layer = L.layerGroup().addTo(map);
  }

  function numberIcon(number) {
    return L.divIcon({
      className: 'pin-wrap',
      html: '<span class="pin">' + Number(number) + '</span>',
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -18]
    });
  }

  function dotIcon() {
    return L.divIcon({
      className: 'pin-wrap',
      html: '<span class="pin pin-dot"></span>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
      popupAnchor: [0, -10]
    });
  }

  function popupContent(place) {
    var box = document.createElement('div');
    var name = document.createElement('strong');
    name.className = 'popup-name';
    name.textContent = place.name;
    var kind = document.createElement('span');
    kind.className = 'popup-kind';
    kind.textContent = place.kind;
    box.append(name, kind);
    return box;
  }

  function pinOf(id) {
    var marker = markers[id];
    var el = marker && marker.getElement();
    return el ? el.querySelector('.pin') : null;
  }

  function setActive(id, scrollCard) {
    if (activeId !== null) {
      var oldPin = pinOf(activeId);
      if (oldPin) { oldPin.classList.remove('is-active'); }
      if (cardEls[activeId]) { cardEls[activeId].classList.remove('is-active'); }
    }
    activeId = id;
    if (id === null) { return; }

    var pin = pinOf(id);
    if (pin) { pin.classList.add('is-active'); }
    var card = cardEls[id];
    if (card) {
      card.classList.add('is-active');
      if (scrollCard) {
        card.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }
  }

  function focusPlace(id) {
    var marker = markers[id];
    if (!marker || !map) { return; }
    var target = marker.getLatLng();
    var zoom = Math.max(map.getZoom(), 14);
    if (reduceMotion) { map.setView(target, zoom); } else { map.flyTo(target, zoom); }
    marker.openPopup();
    setActive(id, false);
    mapEl.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function fitTo(latlngs) {
    if (latlngs.length === 0) {
      map.setView(KOREA_CENTER, KOREA_ZOOM);
    } else {
      map.fitBounds(L.latLngBounds(latlngs), { padding: [40, 40], maxZoom: 14 });
    }
  }

  function renderMap(visible) {
    if (!map) { return; }
    layer.clearLayers();
    markers = {};
    activeId = null;
    var latlngs = [];

    if (selected === null) {
      // 지역을 고르기 전: 모든 장소를 점으로 보여 주고, 누르면 그 지역으로 이동
      data.places.forEach(function (place, id) {
        if (!hasCoords(place)) { return; }
        var marker = L.marker([place.lat, place.lng], { icon: dotIcon(), title: place.name, keyboard: true });
        marker.on('click', function () { select(place.region, id); });
        marker.addTo(layer);
        markers[id] = marker;
        latlngs.push([place.lat, place.lng]);
      });
    } else {
      visible.forEach(function (item, index) {
        if (!hasCoords(item.place)) { return; }
        var marker = L.marker([item.place.lat, item.place.lng], {
          icon: numberIcon(index + 1),
          title: item.place.name,
          keyboard: true
        });
        marker.bindPopup(popupContent(item.place));
        marker.on('click', function () { setActive(item.id, true); });
        marker.on('popupclose', function () { if (activeId === item.id) { setActive(null); } });
        marker.addTo(layer);
        markers[item.id] = marker;
        latlngs.push([item.place.lat, item.place.lng]);
      });
    }
    fitTo(latlngs);
  }

  /* ───── 카드 ───── */

  function makeCard(item, index) {
    var place = item.place;
    var card = document.createElement('article');
    card.className = 'card';

    var head = document.createElement('div');
    head.className = 'card-head';
    var num = document.createElement('span');
    num.className = 'card-num';
    num.textContent = String(index + 1);
    num.setAttribute('aria-hidden', 'true');
    var kind = document.createElement('span');
    kind.className = 'card-kind';
    kind.textContent = place.kind;
    head.append(num, kind);

    var name = document.createElement('h3');
    name.className = 'card-name';
    name.textContent = place.name;

    var desc = document.createElement('p');
    desc.className = 'card-desc';
    desc.textContent = place.desc;

    var actions = document.createElement('div');
    actions.className = 'card-actions';

    if (hasCoords(place) && map) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'map-btn';
      btn.textContent = '지도에서 보기';
      btn.addEventListener('click', function () { focusPlace(item.id); });
      actions.append(btn);
    }

    var href = safeUrl(place.source);
    if (href) {
      var link = document.createElement('a');
      link.className = 'card-link';
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '출처 · ' + hostOf(href);
      actions.append(link);
    }

    card.append(head, name, desc, actions);
    cardEls[item.id] = card;
    return card;
  }

  /* ───── 화면 그리기 ───── */

  function render(focusId) {
    cardsEl.replaceChildren();
    cardEls = {};

    regionsEl.querySelectorAll('.chip').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.region === selected));
    });

    var visible = [];
    if (selected !== null) {
      data.places.forEach(function (place, id) {
        if (place.region === selected) { visible.push({ place: place, id: id }); }
      });
    }

    renderMap(visible);

    if (selected === null) {
      setStatus('위에서 지역을 고르면 갈 만한 곳이 카드로 나와요. 지도의 점을 눌러도 돼요.');
      return;
    }
    if (visible.length === 0) {
      setStatus(selected + ' 장소는 아직 준비 중이에요. 조금만 기다려 주세요.');
      return;
    }

    setStatus(selected + '에서 갈 만한 곳 ' + visible.length + '곳');
    cardsEl.append.apply(cardsEl, visible.map(makeCard));

    if (typeof focusId === 'number') { focusPlace(focusId); }
  }

  function select(region, focusId) {
    selected = region;
    render(focusId);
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
    initMap();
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
