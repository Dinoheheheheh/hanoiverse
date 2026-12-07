// HanoiVerse Interactive Application
(function () {
  const DATA = window.HANOIVERSE_DATA;
  const I18N = window.HANOIVERSE_I18N;
  const STORAGE_KEY = "hanoiverse_state_v1";

  const defaultState = {
    lang: "vi",
    points: 40,
    exploredArticles: ["van-mieu"],
    exploredFood: ["pho-bo"],
    unlockedBadges: ["Khởi Hành Hà Nội"],
    stamps: [],
    mysteryStep: 0,
    mysteryDone: false,
    quizIndex: 0,
    quizScore: 0,
    quizDone: false,
    user: null,
    registeredEvents: [],
    customCheckins: [],
    customReviews: []
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(defaultState));
      return Object.assign(JSON.parse(JSON.stringify(defaultState)), JSON.parse(raw));
    } catch (e) {
      return JSON.parse(JSON.stringify(defaultState));
    }
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore quota errors in restricted modes
    }
    updateGamifyBar();
    renderCollections();
  }

  // UI filters
  let ui = {
    persCats: ["heritage", "history"],
    persMood: "old-hanoi",
    unseenOnly: false,
    libCat: "all",
    libSearch: "",
    libDistrict: "all",
    libEra: "all",
    libExpanded: false,
    foodTag: "all",
    mapLayer: "all",
    mapMode: "multi",
    mapTile: "road",
    selectedPinId: "pin-hoguom",
    expTab: "mystery",
    checkinFilter: "all",
    activeCollectionId: null
  };

  // Scroll-Reveal Observer
  let revealObserver = null;
  function initScrollReveal() {
    document.documentElement.classList.add("js-reveal-ready");
    if (!("IntersectionObserver" in window)) {
      document.querySelectorAll("[data-reveal], .reveal-item").forEach((el) => el.classList.add("is-visible"));
      return;
    }
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" }
    );
    observeReveals(document);
  }

  function observeReveals(root) {
    const scope = root || document;
    const els = scope.querySelectorAll("[data-reveal], .reveal-item");
    els.forEach((el) => {
      if (el.classList.contains("is-visible")) return;
      if (revealObserver) {
        revealObserver.observe(el);
      } else {
        el.classList.add("is-visible");
      }
    });
  }

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const box = $("toastContainer");
    const el = document.createElement("div");
    el.className = "toast-msg";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3600);
  }

  function addBadge(name, pts) {
    if (!state.unlockedBadges.includes(name)) {
      state.unlockedBadges.push(name);
      state.points += pts || 0;
      showToast(`🏅 Mở khóa huy hiệu mới: ${name} (+${pts || 0} điểm)`);
    }
  }

  function checkTreasureHunts() {
    DATA.treasureHunts.forEach((hunt) => {
      const source = hunt.type === "food" ? state.exploredFood : state.exploredArticles;
      const done = hunt.requiredIds.every((id) => source.includes(id));
      if (done) {
        addBadge(hunt.badge, hunt.points);
      }
    });
  }

  function markExplored(type, id) {
    const list = type === "food" ? state.exploredFood : state.exploredArticles;
    if (!list.includes(id)) {
      list.push(id);
      state.points += 25;
      showToast("✓ Đã đánh dấu khám phá (+25 điểm văn hóa)");
      checkTreasureHunts();
      DATA.collections.forEach((col) => {
        if (col.items.every((itemId) => state.exploredArticles.includes(itemId))) {
          addBadge(col.badgeName, 80);
        }
      });
      saveState();
    } else {
      showToast("Bạn đã khám phá mục này rồi!");
    }
    renderPersonalizer();
  }

  function shareContent(title) {
    const url = window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(`${title} — Khám phá trên HanoiVerse: ${url}`).catch(() => {});
    }
    showToast(`🔗 Đã sao chép liên kết chia sẻ "${title}" lên Facebook / Instagram / TikTok!`);
  }

  // 1. i18n
  function applyI18n() {
    const dict = I18N[state.lang] || I18N.vi;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (dict[key]) el.textContent = dict[key];
    });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
      const key = el.getAttribute("data-i18n-ph");
      if (dict[key]) el.placeholder = dict[key];
    });
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === state.lang);
    });
    updateAuthHeader();
    renderTeam();
    renderLibraryTabs();
    renderLibrary();
    renderCollections();
    renderFood();
  }

  // 2. Team
  function renderTeam() {
    const grid = $("teamGrid");
    grid.innerHTML = DATA.team
      .map((m, idx) => {
        const role = state.lang === "en" ? m.role_en : m.role_vi;
        const quote = state.lang === "en" ? m.quote_en : m.quote_vi;
        return `
        <article class="team-card reveal-item" style="--reveal-delay:${(idx % 4) * 70}ms">
          <div class="team-photo-wrap">
            <img src="${m.photo}" alt="${escapeHtml(m.name)}" style="object-position:${m.focus}" loading="lazy" />
          </div>
          <div class="team-info">
            <h3>${escapeHtml(m.name)}</h3>
            <span class="team-role">${escapeHtml(role)}</span>
            <p class="team-quote">“${escapeHtml(quote)}”</p>
          </div>
        </article>`;
      })
      .join("");
    observeReveals(grid);
  }

  // 3. Video chapters
  function initVideoControls() {
    const video = $("promoVideo");
    const btns = document.querySelectorAll(".chapter-btn");
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const sec = parseFloat(btn.getAttribute("data-seek") || "0");
        video.currentTime = sec;
        video.play().catch(() => {});
        btns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
      });
    });
    video.addEventListener("timeupdate", () => {
      const t = video.currentTime;
      let activeIdx = 0;
      btns.forEach((b, i) => {
        if (t >= parseFloat(b.getAttribute("data-seek") || "0")) activeIdx = i;
      });
      btns.forEach((b, i) => b.classList.toggle("active", i === activeIdx));
    });
  }

  // 4. Personalizer
  function renderPersonalizer() {
    let matches = DATA.articles.filter((a) => {
      const catMatch = ui.persCats.length === 0 || ui.persCats.includes(a.category);
      const moodMatch = !ui.persMood || a.moods.includes(ui.persMood);
      const unseenOk = !ui.unseenOnly || !state.exploredArticles.includes(a.id);
      return catMatch && moodMatch && unseenOk;
    });
    if (matches.length === 0) {
      matches = DATA.articles.filter((a) => !ui.unseenOnly || !state.exploredArticles.includes(a.id)).slice(0, 4);
    } else {
      matches = matches.slice(0, 4);
    }

    $("persCountBadge").textContent = `${matches.length} gợi ý phù hợp`;
    $("recommendationGrid").innerHTML = matches
      .map((a) => {
        const isNew = !state.exploredArticles.includes(a.id);
        return `
        <article class="rec-card">
          <img src="${a.image}" alt="${escapeHtml(a.title)}" loading="lazy" />
          <div class="rec-card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span style="font-size:0.74rem;font-weight:700;color:#1d5b57;">${escapeHtml(a.district)}</span>
              ${isNew ? '<span class="badge-soft" style="font-size:0.7rem;padding:2px 8px;">Mới với bạn</span>' : '<span style="font-size:0.72rem;color:#5a5048;">✓ Đã khám phá</span>'}
            </div>
            <h4>${escapeHtml(state.lang === "en" ? a.title_en : a.title)}</h4>
            <p>${escapeHtml(state.lang === "en" ? a.summary_en : a.summary)}</p>
            <button type="button" class="btn btn-outline btn-sm" data-open-article="${a.id}">Xem chi tiết</button>
          </div>
        </article>`;
      })
      .join("");
  }

  // 5. Cultural Library
  function renderLibraryTabs() {
    $("libraryCatTabs").innerHTML = DATA.categories
      .map(
        (c) => `<button type="button" class="chip ${ui.libCat === c.id ? "active" : ""}" data-lib-cat="${c.id}">
          ${escapeHtml(state.lang === "en" ? c.label_en : c.label_vi)}
        </button>`
      )
      .join("");
  }

  function renderLibrary() {
    const q = ui.libSearch.trim().toLowerCase();
    const isUnfilteredAll = ui.libCat === "all" && ui.libDistrict === "all" && ui.libEra === "all" && !q;
    const list = DATA.articles.filter((a) => {
      if (ui.libCat !== "all" && a.category !== ui.libCat) return false;
      if (ui.libDistrict !== "all" && a.district !== ui.libDistrict) return false;
      if (ui.libEra !== "all" && a.era !== ui.libEra) return false;
      if (q) {
        const hay = `${a.title} ${a.title_en} ${a.summary} ${a.district} ${a.story}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const moreWrap = $("libraryMoreWrap");
    const moreBtn = $("toggleLibraryMoreBtn");

    if (list.length === 0) {
      $("libraryGrid").innerHTML = `<div class="card-surface" style="grid-column:1/-1;text-align:center;">Không tìm thấy bài viết phù hợp với bộ lọc hiện tại. Hãy thử đổi từ khóa hoặc chọn "Tất cả".</div>`;
      if (moreWrap) moreWrap.classList.add("hidden");
      return;
    }

    const visibleList = isUnfilteredAll && !ui.libExpanded ? list.slice(0, 6) : list;
    if (moreWrap && moreBtn) {
      if (isUnfilteredAll && list.length > 6) {
        moreWrap.classList.remove("hidden");
        moreBtn.textContent = ui.libExpanded
          ? (state.lang === "en" ? "Show fewer ↑" : "Thu gọn thư viện ↑")
          : (state.lang === "en" ? `View all ${list.length} articles ↓` : `Xem tất cả ${list.length} bài viết ↓`);
      } else {
        moreWrap.classList.add("hidden");
      }
    }

    const grid = $("libraryGrid");
    grid.innerHTML = visibleList
      .map((a, idx) => {
        const catObj = DATA.categories.find((c) => c.id === a.category);
        const catLabel = catObj ? (state.lang === "en" ? catObj.label_en : catObj.label_vi) : a.category;
        const done = state.exploredArticles.includes(a.id);
        return `
        <article class="article-card reveal-item" style="--reveal-delay:${(idx % 3) * 70}ms">
          <div class="article-img-wrap">
            <img src="${a.image}" alt="${escapeHtml(a.title)}" loading="lazy" />
            <span class="article-tag-top">${escapeHtml(catLabel)}</span>
            ${a.isFreeStudent ? '<span class="article-free-tag">Miễn phí SV</span>' : ""}
          </div>
          <div class="article-body">
            <div class="article-meta">${escapeHtml(a.district)} · ${escapeHtml(a.era)}</div>
            <h3>${escapeHtml(state.lang === "en" ? a.title_en : a.title)}</h3>
            <p>${escapeHtml(state.lang === "en" ? a.summary_en : a.summary)}</p>
            <div class="article-actions">
              <button type="button" class="btn btn-primary btn-sm" data-open-article="${a.id}">Khám phá</button>
              <button type="button" class="btn btn-outline btn-sm" data-mark-article="${a.id}">
                ${done ? "✓ Đã khám phá" : "+ Lưu tiến độ"}
              </button>
            </div>
          </div>
        </article>`;
      })
      .join("");
    observeReveals(grid);
  }

  // 6. Collections
  function renderCollections() {
    const cGrid = $("collectionsGrid");
    cGrid.innerHTML = DATA.collections
      .map((col, idx) => {
        const doneCount = col.items.filter((id) => state.exploredArticles.includes(id)).length;
        const pct = Math.round((doneCount / col.items.length) * 100);
        return `
        <article class="collection-card reveal-item" style="--reveal-delay:${idx * 70}ms">
          <img src="${col.image}" alt="${escapeHtml(col.title)}" loading="lazy" />
          <div class="collection-body">
            <h3>${escapeHtml(state.lang === "en" ? col.title_en : col.title)}</h3>
            <p>${escapeHtml(col.desc)}</p>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div class="progress-label">Tiến độ: ${doneCount}/${col.items.length} điểm (${pct}%)</div>
            <button type="button" class="btn btn-outline btn-sm" data-open-collection="${col.id}">Khám phá theo lộ trình</button>
          </div>
        </article>`;
      })
      .join("");
    observeReveals(cGrid);

    if (ui.activeCollectionId) {
      const col = DATA.collections.find((c) => c.id === ui.activeCollectionId);
      const drawer = $("collectionDrawer");
      if (col) {
        drawer.classList.remove("hidden");
        const stops = col.items.map((id) => DATA.articles.find((a) => a.id === id)).filter(Boolean);
        drawer.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <span class="badge-soft">Huy hiệu thưởng: ${escapeHtml(col.badgeName)}</span>
              <h3 style="margin:6px 0 0;font-family:var(--font-display);">${escapeHtml(col.title)}</h3>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="closeCollectionDrawer">Đóng lộ trình</button>
          </div>
          <div class="collection-stops">
            ${stops
              .map((s, idx) => {
                const done = state.exploredArticles.includes(s.id);
                return `
                <div class="stop-card">
                  <strong>Điểm ${idx + 1}: ${escapeHtml(s.title)}</strong>
                  <p style="font-size:0.84rem;color:#5a5048;margin:6px 0 10px;">${escapeHtml(s.summary)}</p>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-primary btn-sm" data-open-article="${s.id}">Đọc câu chuyện</button>
                    <button type="button" class="btn btn-outline btn-sm" data-mark-article="${s.id}">${done ? "✓ Xong" : "Đánh dấu"}</button>
                  </div>
                </div>`;
              })
              .join("")}
          </div>`;
      }
    }
  }

  // 7. Food & Map
  function renderFood() {
    const items = DATA.food.filter((f) => ui.foodTag === "all" || f.tags.includes(ui.foodTag));
    const fGrid = $("foodGrid");
    fGrid.innerHTML = items
      .map((f, idx) => {
        const done = state.exploredFood.includes(f.id);
        return `
        <article class="food-card reveal-item" style="--reveal-delay:${(idx % 3) * 70}ms">
          <img src="${f.image}" alt="${escapeHtml(f.name)}" loading="lazy" />
          <div class="food-card-body">
            <div class="food-price">${escapeHtml(f.district)} · ${escapeHtml(f.price)}</div>
            <h3>${escapeHtml(state.lang === "en" ? f.name_en : f.name)}</h3>
            <p>${escapeHtml(f.story)}</p>
            <div style="font-size:0.82rem;color:#1d5b57;font-weight:600;">📍 Gợi ý: ${escapeHtml(f.spots[0])}</div>
            <div class="article-actions">
              <button type="button" class="btn btn-primary btn-sm" data-open-food="${f.id}">Câu chuyện &amp; Quán ngon</button>
              <button type="button" class="btn btn-outline btn-sm" data-mark-food="${f.id}">${done ? "✓ Đã thử" : "+ Đánh dấu"}</button>
            </div>
          </div>
        </article>`;
      })
      .join("");
    observeReveals(fGrid);
  }

  // Google Maps (Leaflet + Google Tiles & Google Maps Embed)
  let gMap = null;
  let gMarkerLayer = null;
  let gRoadLayer = null;
  let gSatLayer = null;
  const gMarkersById = {};

  function getGoogleMapsLink(pin) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pin.title}, ${pin.address}`)}`;
  }

  function getGoogleEmbedUrl(pin) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(`${pin.title}, ${pin.address}`)}&ll=${pin.lat},${pin.lng}&hl=vi&z=16&output=embed`;
  }

  function initGoogleInteractiveMap() {
    const mapEl = $("googleInteractiveMap");
    if (!mapEl) return;

    if (typeof L === "undefined") {
      setMapMode("embed");
      return;
    }

    gMap = L.map(mapEl, {
      center: [21.0285, 105.8500],
      zoom: 13,
      scrollWheelZoom: false
    });

    gRoadLayer = L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
      attribution: "© Google Maps"
    });

    gSatLayer = L.tileLayer("https://mt{s}.google.com/vt/lyrs=y&hl=vi&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
      attribution: "© Google Maps Satellite"
    });

    gRoadLayer.addTo(gMap);
    gMarkerLayer = L.layerGroup().addTo(gMap);

    // Keep Leaflet viewport synced when grid stretches or section reveals
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        if (gMap && ui.mapMode === "multi") gMap.invalidateSize();
      });
      ro.observe(mapEl);
    }
    setTimeout(() => {
      if (gMap) gMap.invalidateSize();
    }, 250);
  }

  function setMapMode(mode) {
    ui.mapMode = mode;
    const multiEl = $("googleInteractiveMap");
    const embedEl = $("googleEmbedWrap");
    document.querySelectorAll("#mapModeSwitch [data-map-mode]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-map-mode") === mode);
    });
    if (mode === "embed") {
      if (multiEl) multiEl.classList.add("hidden");
      if (embedEl) embedEl.classList.remove("hidden");
      const pin = DATA.mapPins.find((p) => p.id === ui.selectedPinId) || DATA.mapPins[0];
      if (pin && $("googleEmbedFrame")) {
        $("googleEmbedFrame").src = getGoogleEmbedUrl(pin);
      }
    } else {
      if (embedEl) embedEl.classList.add("hidden");
      if (multiEl) multiEl.classList.remove("hidden");
      if (gMap) {
        setTimeout(() => gMap.invalidateSize(), 60);
      }
    }
  }

  function renderMapPins(fitAll) {
    const pins = DATA.mapPins.filter((p) => ui.mapLayer === "all" || p.type === ui.mapLayer);
    const typeMeta = {
      heritage: { icon: "🏛️", label: "Di tích" },
      food: { icon: "🍜", label: "Ẩm thực" },
      craft: { icon: "🏺", label: "Làng nghề" },
      architecture: { icon: "🏰", label: "Kiến trúc" }
    };

    if ($("mapFilteredCount")) {
      $("mapFilteredCount").textContent = `${pins.length} điểm`;
    }

    if ($("mapPlacesList")) {
      $("mapPlacesList").innerHTML = pins
        .map((p) => {
          const meta = typeMeta[p.type] || { icon: "📍", label: p.type };
          const active = p.id === ui.selectedPinId ? "active" : "";
          return `
          <button type="button" class="map-place-item ${active}" data-pin-id="${p.id}">
            <span class="map-place-badge pin-${p.type}">${meta.icon}</span>
            <span class="map-place-text">
              <strong>${escapeHtml(p.title)}</strong>
              <small>${escapeHtml(p.address)}</small>
            </span>
          </button>`;
        })
        .join("");
    }

    if (gMap && gMarkerLayer) {
      gMarkerLayer.clearLayers();
      Object.keys(gMarkersById).forEach((k) => delete gMarkersById[k]);

      const latLngs = [];
      pins.forEach((p) => {
        const meta = typeMeta[p.type] || { icon: "📍", label: p.type };
        const isActive = p.id === ui.selectedPinId;
        const icon = L.divIcon({
          className: "hv-marker-wrap",
          html: `<div class="hv-map-marker pin-${p.type} ${isActive ? "active" : ""}">
                  <span class="hv-pin-ico">${meta.icon}</span>
                  <span class="hv-pin-lbl">${escapeHtml(p.title)}</span>
                </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 28]
        });

        const btnAttr = p.refType === "food" ? `data-open-food="${p.refId}"` : `data-open-article="${p.refId}"`;
        const popupHtml = `
          <div class="hv-popup-card">
            <img src="${p.image}" alt="${escapeHtml(p.title)}" />
            <div class="hv-popup-body">
              <span class="badge-soft" style="font-size:0.7rem;padding:2px 8px;">${meta.label}</span>
              <h4>${escapeHtml(p.title)}</h4>
              <div class="hv-popup-addr">📍 ${escapeHtml(p.address)}</div>
              <p>${escapeHtml(p.desc)}</p>
              <div class="hv-popup-actions">
                <button type="button" class="btn btn-primary btn-sm" ${btnAttr}>Xem chi tiết</button>
                <a href="${getGoogleMapsLink(p)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Chỉ đường ↗</a>
              </div>
            </div>
          </div>`;

        const marker = L.marker([p.lat, p.lng], { icon }).bindPopup(popupHtml, {
          maxWidth: 270,
          autoPanPaddingTopLeft: L.point(20, 52),
          autoPanPaddingBottomRight: L.point(20, 20)
        });
        marker.on("click", () => inspectMapPin(p.id, false));
        marker.addTo(gMarkerLayer);
        gMarkersById[p.id] = marker;
        latLngs.push([p.lat, p.lng]);
      });

      if (fitAll && latLngs.length > 0) {
        gMap.fitBounds(L.latLngBounds(latLngs).pad(0.16), { maxZoom: 15 });
      }
    }
  }

  function inspectMapPin(pinId, flyToMarker) {
    const pin = DATA.mapPins.find((p) => p.id === pinId);
    if (!pin) return;
    ui.selectedPinId = pinId;

    document.querySelectorAll("#mapPlacesList .map-place-item").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("data-pin-id") === pinId);
    });
    document.querySelectorAll(".hv-map-marker").forEach((el) => el.classList.remove("active"));

    const marker = gMarkersById[pinId];
    if (marker) {
      const mEl = marker.getElement();
      if (mEl) {
        const inner = mEl.querySelector(".hv-map-marker");
        if (inner) inner.classList.add("active");
      }
      if (flyToMarker && gMap && ui.mapMode === "multi") {
        gMap.flyTo([pin.lat, pin.lng], 15.5, { duration: 0.65 });
      }
      if (flyToMarker) marker.openPopup();
    }

    if ($("googleEmbedFrame")) {
      $("googleEmbedFrame").src = getGoogleEmbedUrl(pin);
    }

    const labels = { heritage: "Di tích – Danh thắng", food: "Ẩm thực Hà Nội", craft: "Làng nghề", architecture: "Kiến trúc" };
    const btnAttr = pin.refType === "food" ? `data-open-food="${pin.refId}"` : `data-open-article="${pin.refId}"`;
    $("mapInspector").innerHTML = `
      <img src="${pin.image}" alt="${escapeHtml(pin.title)}" class="inspector-thumb" />
      <span class="badge-soft">${labels[pin.type] || pin.type}</span>
      <h4>${escapeHtml(pin.title)}</h4>
      <div style="font-size:0.84rem;font-weight:700;color:#1d5b57;">📍 ${escapeHtml(pin.address)}</div>
      <div style="font-size:0.78rem;color:#5a5048;">Tọa độ GPS: ${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}</div>
      <p style="font-size:0.9rem;color:#5a5048;margin:4px 0 10px;">${escapeHtml(pin.desc)}</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button type="button" class="btn btn-primary btn-sm" ${btnAttr}>Mở hồ sơ chi tiết</button>
        <a href="${getGoogleMapsLink(pin)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Chỉ đường Google Maps ↗</a>
      </div>`;
  }

  // 8. Detail Modal
  function openArticleModal(id) {
    const a = DATA.articles.find((x) => x.id === id);
    if (!a) return;
    const done = state.exploredArticles.includes(a.id);
    $("detailModalBody").innerHTML = `
      <img src="${a.image}" alt="${escapeHtml(a.title)}" style="width:100%;max-height:300px;object-fit:cover;border-radius:14px;margin-bottom:16px;" />
      <span class="badge-soft">${escapeHtml(a.district)} · ${escapeHtml(a.era)}</span>
      <h2 id="detailModalTitle" style="font-family:var(--font-display);margin:10px 0 8px;">${escapeHtml(a.title)}</h2>
      <p>${escapeHtml(a.story)}</p>
      <div class="card-surface" style="background:var(--bg-parchment);margin:14px 0;padding:14px 16px;">
        <div><strong>Thông tin tham quan:</strong> ${escapeHtml(a.visitInfo)}</div>
        <div style="margin-top:6px;color:var(--teal);"><strong>Mẹo sinh viên:</strong> ${escapeHtml(a.studentTip)}</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;">
        <button type="button" class="btn btn-primary" data-mark-article="${a.id}">${done ? "✓ Đã lưu vào hành trình" : "Đánh dấu đã khám phá (+25đ)"}</button>
        <button type="button" class="btn btn-outline" data-share-title="${escapeHtml(a.title)}">Chia sẻ Facebook / TikTok</button>
      </div>`;
    $("detailModal").classList.remove("hidden");
  }

  function openFoodModal(id) {
    const f = DATA.food.find((x) => x.id === id);
    if (!f) return;
    const done = state.exploredFood.includes(f.id);
    $("detailModalBody").innerHTML = `
      <img src="${f.image}" alt="${escapeHtml(f.name)}" style="width:100%;max-height:300px;object-fit:cover;border-radius:14px;margin-bottom:16px;" />
      <span class="badge-soft">${escapeHtml(f.district)} · ${escapeHtml(f.price)}</span>
      <h2 id="detailModalTitle" style="font-family:var(--font-display);margin:10px 0 8px;">${escapeHtml(f.name)}</h2>
      <p>${escapeHtml(f.story)}</p>
      <div class="card-surface" style="background:var(--bg-parchment);margin:14px 0;padding:14px 16px;">
        <strong>Địa chỉ thưởng thức gợi ý cho sinh viên:</strong>
        <ul style="margin:8px 0 0;padding-left:20px;">
          ${f.spots.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}
        </ul>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;">
        <button type="button" class="btn btn-primary" data-mark-food="${f.id}">${done ? "✓ Đã thưởng thức" : "Đánh dấu đã thưởng thức (+25đ)"}</button>
        <button type="button" class="btn btn-outline" data-share-title="${escapeHtml(f.name)}">Chia sẻ món ngon</button>
      </div>`;
    $("detailModal").classList.remove("hidden");
  }

  // 9. Gamification Hub
  function updateGamifyBar() {
    $("userPointsVal").textContent = state.points;
    $("userBadgesCount").textContent = state.unlockedBadges.length;
    $("userStampsCount").textContent = `${state.stamps.length}/${DATA.passportLandmarks.length}`;
    $("heroLiveProgress").textContent = `Đã khám phá ${state.exploredArticles.length}/12 di sản · ${state.points} điểm`;
    $("unlockedBadgesList").innerHTML = state.unlockedBadges
      .map((b) => `<span class="badge-earned">🏅 ${escapeHtml(b)}</span>`)
      .join("");
  }

  function renderExpPanel() {
    const panel = $("expPanel");
    if (ui.expTab === "mystery") {
      if (state.mysteryDone) {
        panel.innerHTML = `
          <h3>🎉 Chúc mừng Nhà Giải Mã Thăng Long!</h3>
          <p>Bạn đã giải mã thành công tất cả 5 bí ẩn địa danh và ẩm thực Hà Nội.</p>
          <button type="button" class="btn btn-outline" id="resetMysteryBtn">Chơi lại hành trình Mystery Hanoi</button>`;
        return;
      }
      const st = DATA.mysteryStages[state.mysteryStep];
      panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <span class="badge-soft">Chặng ${st.step}/${DATA.mysteryStages.length} · Mystery Hanoi</span>
          <span style="font-size:0.86rem;color:#1d5b57;font-weight:700;">Phần thưởng cuối: Huy hiệu Nhà Giải Mã Thăng Long</span>
        </div>
        <h3 style="margin:12px 0 8px;font-family:var(--font-display);">Đoán đúng địa danh / món ăn qua dữ kiện:</h3>
        <p style="font-size:1.05rem;">“${escapeHtml(st.clue)}”</p>
        <p style="font-size:0.86rem;color:#5a5048;"><strong>Gợi ý:</strong> ${escapeHtml(st.hint)}</p>
        <div class="mystery-options">
          ${st.options.map((opt, idx) => `<button type="button" class="option-btn" data-mystery-ans="${idx}">${escapeHtml(opt)}</button>`).join("")}
        </div>
        <div id="mysteryFeedback" style="font-weight:600;margin-top:8px;"></div>`;
    } else if (ui.expTab === "quiz") {
      if (state.quizDone) {
        panel.innerHTML = `
          <h3>Hoàn thành Quiz Văn hóa Hà Nội!</h3>
          <p>Bạn trả lời đúng <strong>${state.quizScore}/${DATA.quizQuestions.length}</strong> câu hỏi.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" data-share-title="Đạt ${state.quizScore}/${DATA.quizQuestions.length} điểm Quiz HanoiVerse">Chia sẻ kết quả</button>
            <button type="button" class="btn btn-outline" id="resetQuizBtn">Làm lại Quiz</button>
          </div>`;
        return;
      }
      const q = DATA.quizQuestions[state.quizIndex];
      panel.innerHTML = `
        <span class="badge-soft">Câu hỏi ${state.quizIndex + 1}/${DATA.quizQuestions.length}</span>
        <h3 style="margin:12px 0;font-family:var(--font-display);">${escapeHtml(q.q)}</h3>
        <div class="quiz-options">
          ${q.options.map((opt, idx) => `<button type="button" class="option-btn" data-quiz-ans="${idx}">${escapeHtml(opt)}</button>`).join("")}
        </div>
        <div id="quizFeedback" style="font-weight:600;margin-top:8px;"></div>`;
    } else if (ui.expTab === "treasure") {
      panel.innerHTML = `
        <h3>Săn tìm Kho báu Văn hóa (Hanoi Treasure Hunt)</h3>
        <p>Hoàn thành các nhiệm vụ theo chủ đề bằng cách đọc và đánh dấu khám phá mục tương ứng trong Thư viện / Ẩm thực.</p>
        <div class="hunt-grid">
          ${DATA.treasureHunts
            .map((h) => {
              const source = h.type === "food" ? state.exploredFood : state.exploredArticles;
              const cnt = h.requiredIds.filter((id) => source.includes(id)).length;
              const pct = Math.round((cnt / h.requiredIds.length) * 100);
              return `
              <div class="hunt-card">
                <span class="badge-soft">+${h.points}đ · ${escapeHtml(h.badge)}</span>
                <h4 style="margin:8px 0 4px;">${escapeHtml(h.title)}</h4>
                <p style="font-size:0.85rem;color:#5a5048;margin:0 0 10px;">${escapeHtml(h.desc)}</p>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
                <div class="progress-label" style="margin-top:6px;">${cnt}/${h.requiredIds.length} mục hoàn thành</div>
              </div>`;
            })
            .join("")}
        </div>`;
    } else {
      panel.innerHTML = `
        <h3>Check-in Thực địa (QR / GPS) &amp; Hộ chiếu Hà Nội</h3>
        <p>Khi đến di tích thật, quét mã QR tại bảng thông tin hoặc dùng GPS để đóng mộc Hộ chiếu Hà Nội và mở khóa câu chuyện bí mật.</p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin:14px 0;">
          <input type="text" id="qrCodeInput" class="input-field" style="max-width:260px;" placeholder="Nhập mã QR (VD: HV-VANMIEU)" />
          <button type="button" class="btn btn-primary" id="qrCheckinBtn">Xác nhận Mã QR</button>
          <button type="button" class="btn btn-secondary" id="gpsCheckinBtn">📍 Check-in GPS tại chỗ</button>
        </div>
        <div style="font-size:0.82rem;color:#5a5048;margin-bottom:10px;">Thử nhanh mã:
          ${DATA.passportLandmarks.map((l) => `<button type="button" class="chip" data-quick-qr="${l.qr}" style="padding:3px 10px;font-size:0.76rem;">${l.qr}</button>`).join(" ")}
        </div>
        <div class="passport-grid">
          ${DATA.passportLandmarks
            .map((l) => {
              const stamped = state.stamps.includes(l.id);
              return `
              <div class="passport-stamp ${stamped ? "stamped" : ""}">
                <strong>${stamped ? "✅ ĐÃ ĐÓNG MỘC" : "⬜ Chưa check-in"} · ${escapeHtml(l.name)}</strong>
                <div style="font-size:0.78rem;color:#5a5048;margin:4px 0;">Mã QR: ${l.qr}</div>
                ${stamped ? `<p style="font-size:0.84rem;margin:8px 0 0;color:#1d5b57;font-weight:600;">🔓 ${escapeHtml(l.secret)}</p>` : `<p style="font-size:0.82rem;margin:8px 0 0;color:#5a5048;">Check-in để mở khóa nội dung ẩn tại địa điểm này.</p>`}
              </div>`;
            })
            .join("")}
        </div>`;
    }
  }

  function applyPassportStamp(landmark) {
    if (!state.stamps.includes(landmark.id)) {
      state.stamps.push(landmark.id);
      state.points += 40;
      if (!state.exploredArticles.includes(landmark.id) && DATA.articles.some((a) => a.id === landmark.id)) {
        state.exploredArticles.push(landmark.id);
      }
      if (state.stamps.length >= 3) addBadge("Nhà Du Hành Hộ Chiếu", 100);
      saveState();
      showToast(`📘 Đã đóng mộc Hộ chiếu tại ${landmark.name}! (+40 điểm)`);
    } else {
      showToast(`Bạn đã check-in tại ${landmark.name} trước đó rồi.`);
    }
    renderExpPanel();
  }

  // 10. Budget Calculator
  function renderBudget() {
    const amount = parseInt($("budgetAmountRange").value, 10);
    const dur = $("budgetDuration").value;
    const trans = $("budgetTransport").value;
    $("budgetAmountDisplay").textContent = amount.toLocaleString("vi-VN") + "đ";

    const transRatio = trans === "walk-bus" ? 0.1 : trans === "bike" ? 0.18 : 0.28;
    const foodRatio = 0.45;
    const ticketRatio = 0.25;
    const expRatio = Math.max(0.08, 1 - transRatio - foodRatio - ticketRatio);

    const rows = [
      { label: "🍜 Ẩm thực đường phố & cà phê", val: Math.round(amount * foodRatio), pct: Math.round(foodRatio * 100) },
      { label: "🏛️ Vé tham quan di tích (ưu đãi SV)", val: Math.round(amount * ticketRatio), pct: Math.round(ticketRatio * 100) },
      { label: "🚌 Di chuyển", val: Math.round(amount * transRatio), pct: Math.round(transRatio * 100) },
      { label: "🎨 Workshop / Trải nghiệm / Gửi xe", val: Math.round(amount * expRatio), pct: Math.round(expRatio * 100) }
    ];

    $("budgetBreakdown").innerHTML = rows
      .map(
        (r) => `
      <div class="budget-bar-row">
        <div class="budget-bar-label"><span>${r.label}</span><span>${r.val.toLocaleString("vi-VN")}đ (${r.pct}%)</span></div>
        <div class="progress-track"><div class="progress-fill" style="width:${r.pct}%"></div></div>
      </div>`
      )
      .join("");

    const tierHighlight = amount <= 150000 ? 0 : amount <= 350000 ? 1 : 2;
    const durText = dur === "half" ? "Nửa ngày" : dur === "full" ? "1 ngày" : "Cuối tuần 2 ngày";
    const tiers = [
      {
        name: "Tiết kiệm (≤ 150k)",
        plan: `${durText}: Đi bộ Hồ Gươm, Ô Quan Chưởng, Nhà thờ Lớn (0đ), trà chanh + bún chả (65k), bus 47A.`
      },
      {
        name: "Chuẩn Sinh viên (150k – 350k)",
        plan: `${durText}: Vé SV Văn Miếu (35k) + Hoàng Thành (50k), Phở + Cà phê trứng (95k), nặn gốm Bát Tràng (65k).`
      },
      {
        name: "Trải nghiệm Trọn vẹn (> 350k)",
        plan: `${durText}: Đêm Văn Miếu 3D Mapping, Chả cá Lã Vọng cùng nhóm bạn, Múa rối nước & quà lưu niệm lụa Vạn Phúc.`
      }
    ];

    $("budgetCompareGrid").innerHTML = tiers
      .map(
        (t, i) => `
      <div class="tier-card ${i === tierHighlight ? "recommended" : ""}">
        ${i === tierHighlight ? '<span class="badge-soft" style="margin-bottom:6px;">Phù hợp ngân sách bạn</span>' : ""}
        <h4>${t.name}</h4>
        <p style="margin:0;color:#5a5048;">${t.plan}</p>
      </div>`
      )
      .join("");
  }

  // 11. Check-in Gallery
  function renderCheckins() {
    const all = [...state.customCheckins, ...DATA.initialCheckins];
    const filtered = all.filter((c) => {
      if (ui.checkinFilter === "all") return true;
      if (ui.checkinFilter === "mine") return c.mine;
      return c.placeId === ui.checkinFilter;
    });
    const gal = $("checkinGallery");
    if (filtered.length === 0) {
      gal.innerHTML = `<div class="card-surface" style="grid-column:1/-1;text-align:center;">Bạn chưa đăng ảnh nào vào “Hành trình khám phá Hà Nội của tôi”. Hãy nhấn nút “+ Đăng ảnh / Bài viết Sinh viên” ở trên!</div>`;
      return;
    }
    gal.innerHTML = filtered
      .map(
        (c, idx) => `
      <article class="checkin-card reveal-item" style="--reveal-delay:${(idx % 3) * 70}ms">
        <img src="${c.image}" alt="${escapeHtml(c.placeName)}" loading="lazy" />
        <div class="checkin-card-body">
          <div class="checkin-place-pill">📍 ${escapeHtml(c.placeName)} · ${escapeHtml(c.time)}</div>
          <p>${escapeHtml(c.caption)}</p>
          <div class="checkin-author">${escapeHtml(c.author)}</div>
        </div>
      </article>`
      )
      .join("");
    observeReveals(gal);
  }

  // 12. Events & Registration
  function renderEvents() {
    const eGrid = $("eventsGrid");
    eGrid.innerHTML = DATA.events
      .map(
        (ev, idx) => `
      <article class="event-card reveal-item" style="--reveal-delay:${(idx % 3) * 70}ms">
        <span class="badge-soft">${escapeHtml(ev.category)} · Còn ${ev.spotsLeft} suất</span>
        <h3>${escapeHtml(ev.title)}</h3>
        <div class="event-meta">🗓 ${escapeHtml(ev.date)}</div>
        <div class="event-meta">📍 ${escapeHtml(ev.location)}</div>
        <div class="event-fee">🎟 ${escapeHtml(ev.fee)}</div>
        <p style="font-size:0.88rem;color:#5a5048;margin:4px 0 8px;flex:1;">${escapeHtml(ev.desc)}</p>
        <button type="button" class="btn btn-primary btn-sm" data-pick-event="${ev.id}">Đăng ký tham gia</button>
      </article>`
      )
      .join("");
    observeReveals(eGrid);

    const sel = $("regEventSelect");
    const prev = sel.value;
    sel.innerHTML = DATA.events.map((ev) => `<option value="${ev.id}">${escapeHtml(ev.title)}</option>`).join("");
    if (prev) sel.value = prev;

    const regBox = $("registeredListBox");
    if (state.registeredEvents.length > 0) {
      regBox.innerHTML = `<strong>Hoạt động bạn đã đăng ký (${state.registeredEvents.length}):</strong>` +
        state.registeredEvents
          .slice(0, 3)
          .map((r) => `<div style="margin-top:6px;padding:8px 10px;background:#e7f2f1;border-radius:8px;">🎫 <strong>${escapeHtml(r.code)}</strong> — ${escapeHtml(r.eventTitle)} (${escapeHtml(r.slots)} người)</div>`)
          .join("");
    } else {
      regBox.innerHTML = "";
    }
  }

  // 13. Reviews
  function renderReviews() {
    const all = [...state.customReviews, ...DATA.initialReviews];
    const avg = (all.reduce((s, r) => s + Number(r.rating), 0) / all.length).toFixed(1);
    $("avgRatingValue").textContent = avg;
    $("totalReviewsCount").textContent = `${all.length} đánh giá xác thực`;

    const rGrid = $("reviewsGrid");
    rGrid.innerHTML = all
      .map(
        (r, idx) => `
      <article class="review-card reveal-item" style="--reveal-delay:${(idx % 3) * 70}ms">
        <div class="review-stars">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</div>
        <p>“${escapeHtml(r.comment)}”</p>
        <div class="review-author">
          <strong>${escapeHtml(r.name)}</strong>
          <span>${escapeHtml(r.role)} · ${escapeHtml(r.date)}</span>
        </div>
      </article>`
      )
      .join("");
    observeReveals(rGrid);
  }

  // 14. Auth & Profile Modal
  function updateAuthHeader() {
    const lbl = $("authTriggerLabel");
    lbl.textContent = state.user ? `👤 ${state.user.name}` : (I18N[state.lang]?.nav_login || "Đăng nhập");
  }

  function openAuthModal(mode) {
    const body = $("authModalBody");
    if (state.user && mode !== "login") {
      body.innerHTML = `
        <h2 id="authModalTitle" style="font-family:var(--font-display);margin-top:0;">Hồ sơ Sinh viên HanoiVerse</h2>
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
          <img src="${state.user.avatar || "assets/logo.svg"}" alt="Avatar" style="width:68px;height:68px;border-radius:50%;object-fit:cover;border:2px solid var(--gold);" />
          <div>
            <strong>${escapeHtml(state.user.name)}</strong>
            <div style="font-size:0.85rem;color:#5a5048;">${escapeHtml(state.user.email)}</div>
            <div style="font-size:0.85rem;color:#1d5b57;font-weight:700;">${state.points} điểm · ${state.unlockedBadges.length} huy hiệu</div>
          </div>
        </div>
        <form id="profileUpdateForm">
          <div class="form-group">
            <label for="profName">Tên hiển thị</label>
            <input type="text" id="profName" class="input-field" value="${escapeHtml(state.user.name)}" required />
          </div>
          <div class="form-group">
            <label for="profSchool">Trường đại học / Khoa</label>
            <input type="text" id="profSchool" class="input-field" value="${escapeHtml(state.user.school || "")}" placeholder="VD: ĐH Quốc gia Hà Nội" />
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary">Cập nhật hồ sơ</button>
            <button type="button" class="btn btn-outline" id="logoutBtn">Đăng xuất</button>
          </div>
        </form>`;
    } else {
      const m = mode || "login";
      body.innerHTML = `
        <h2 id="authModalTitle" style="font-family:var(--font-display);margin-top:0;">
          ${m === "register" ? "Đăng ký Tài khoản Sinh viên" : m === "forgot" ? "Khôi phục Mật khẩu" : "Đăng nhập HanoiVerse"}
        </h2>
        <div style="display:flex;gap:8px;margin-bottom:14px;">
          <button type="button" class="chip ${m === "login" ? "active" : ""}" data-auth-mode="login">Đăng nhập</button>
          <button type="button" class="chip ${m === "register" ? "active" : ""}" data-auth-mode="register">Đăng ký</button>
          <button type="button" class="chip ${m === "forgot" ? "active" : ""}" data-auth-mode="forgot">Quên mật khẩu</button>
        </div>
        <form id="authSubmitForm" data-mode="${m}">
          ${m === "register" ? '<div class="form-group"><label for="authName">Họ và tên</label><input type="text" id="authName" class="input-field" required /></div>' : ""}
          <div class="form-group">
            <label for="authEmail">Email</label>
            <input type="email" id="authEmail" class="input-field" placeholder="sinhvien@edu.vn" required />
          </div>
          ${m !== "forgot" ? '<div class="form-group"><label for="authPass">Mật khẩu</label><input type="password" id="authPass" class="input-field" minlength="6" required /></div>' : ""}
          <button type="submit" class="btn btn-primary btn-full">
            ${m === "register" ? "Tạo tài khoản ngay" : m === "forgot" ? "Gửi liên kết đặt lại mật khẩu" : "Đăng nhập"}
          </button>
        </form>`;
    }
    $("authModal").classList.remove("hidden");
  }

  // Global Event Delegation & Listeners
  function closeMobileNav() {
    const nav = $("mainNav");
    const btn = $("menuToggleBtn");
    nav.classList.remove("open");
    btn.textContent = "☰";
    btn.setAttribute("aria-expanded", "false");
  }

  function initHeaderUX() {
    const header = document.querySelector(".site-header");
    const nav = $("mainNav");
    const menuBtn = $("menuToggleBtn");
    const navMore = $("navMore");
    const navMoreBtn = $("navMoreBtn");
    const backTop = $("backToTopBtn");
    const navLinks = Array.from(document.querySelectorAll(".main-nav a.nav-link"));

    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !nav.classList.contains("open");
      nav.classList.toggle("open", willOpen);
      menuBtn.textContent = willOpen ? "✕" : "☰";
      menuBtn.setAttribute("aria-expanded", String(willOpen));
    });

    if (navMoreBtn && navMore) {
      navMoreBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = navMore.classList.toggle("open");
        navMoreBtn.setAttribute("aria-expanded", String(isOpen));
      });
    }

    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        closeMobileNav();
        if (navMore) navMore.classList.remove("open");
      });
    });

    document.addEventListener("click", (e) => {
      if (!nav.contains(e.target) && !menuBtn.contains(e.target)) {
        closeMobileNav();
      }
      if (navMore && !navMore.contains(e.target)) {
        navMore.classList.remove("open");
        if (navMoreBtn) navMoreBtn.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeMobileNav();
        if (navMore) navMore.classList.remove("open");
        $("detailModal").classList.add("hidden");
        $("authModal").classList.add("hidden");
      }
    });

    window.addEventListener(
      "scroll",
      () => {
        const y = window.scrollY || window.pageYOffset;
        header.classList.toggle("scrolled", y > 16);
        if (backTop) backTop.classList.toggle("hidden", y < 520);

        let currentId = "";
        navLinks.forEach((link) => {
          const href = link.getAttribute("href");
          if (!href || !href.startsWith("#")) return;
          const sec = document.querySelector(href);
          if (sec && sec.getBoundingClientRect().top <= 130) {
            currentId = href;
          }
        });
        navLinks.forEach((link) => {
          link.classList.toggle("active", link.getAttribute("href") === currentId);
        });
      },
      { passive: true }
    );

    if (backTop) {
      backTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  function bindEvents() {
    initHeaderUX();

    const libMoreBtn = $("toggleLibraryMoreBtn");
    if (libMoreBtn) {
      libMoreBtn.addEventListener("click", () => {
        ui.libExpanded = !ui.libExpanded;
        renderLibrary();
      });
    }

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.getAttribute("data-lang");
        saveState();
        applyI18n();
      });
    });

    // Personalizer
    $("interestChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      const cat = btn.getAttribute("data-cat");
      btn.classList.toggle("active");
      if (ui.persCats.includes(cat)) {
        ui.persCats = ui.persCats.filter((c) => c !== cat);
      } else {
        ui.persCats.push(cat);
      }
      renderPersonalizer();
    });

    $("moodGrid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mood]");
      if (!btn) return;
      ui.persMood = btn.getAttribute("data-mood");
      document.querySelectorAll(".mood-card").forEach((c) => c.classList.toggle("active", c === btn));
      renderPersonalizer();
    });

    $("unseenOnlyToggle").addEventListener("change", (e) => {
      ui.unseenOnly = e.target.checked;
      renderPersonalizer();
    });

    // Library filters
    $("libraryCatTabs").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lib-cat]");
      if (!btn) return;
      ui.libCat = btn.getAttribute("data-lib-cat");
      renderLibraryTabs();
      renderLibrary();
    });
    $("libSearchInput").addEventListener("input", (e) => {
      ui.libSearch = e.target.value;
      renderLibrary();
    });
    $("libDistrictSelect").addEventListener("change", (e) => {
      ui.libDistrict = e.target.value;
      renderLibrary();
    });
    $("libEraSelect").addEventListener("change", (e) => {
      ui.libEra = e.target.value;
      renderLibrary();
    });

    // Food & Map
    $("foodFilterBar").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-food-tag]");
      if (!btn) return;
      ui.foodTag = btn.getAttribute("data-food-tag");
      document.querySelectorAll("#foodFilterBar .chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderFood();
    });

    $("mapLayerToggles").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-layer]");
      if (!btn) return;
      ui.mapLayer = btn.getAttribute("data-layer");
      document.querySelectorAll("#mapLayerToggles .chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderMapPins(true);
    });

    if ($("mapPlacesList")) {
      $("mapPlacesList").addEventListener("click", (e) => {
        const item = e.target.closest("[data-pin-id]");
        if (item) inspectMapPin(item.getAttribute("data-pin-id"), true);
      });
    }

    if ($("mapModeSwitch")) {
      $("mapModeSwitch").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-map-mode]");
        if (btn) setMapMode(btn.getAttribute("data-map-mode"));
      });
    }

    if ($("mapTileToggle")) {
      $("mapTileToggle").addEventListener("click", () => {
        if (!gMap || !gRoadLayer || !gSatLayer) return;
        const btn = $("mapTileToggle");
        if (ui.mapTile === "road") {
          ui.mapTile = "sat";
          gMap.removeLayer(gRoadLayer);
          gSatLayer.addTo(gMap);
          btn.textContent = "🗺️ Bản đồ Đường phố";
          btn.classList.add("active");
        } else {
          ui.mapTile = "road";
          gMap.removeLayer(gSatLayer);
          gRoadLayer.addTo(gMap);
          btn.textContent = "🛰️ Chế độ Vệ tinh";
          btn.classList.remove("active");
        }
      });
    }

    if ($("mapResetBoundsBtn")) {
      $("mapResetBoundsBtn").addEventListener("click", () => {
        setMapMode("multi");
        renderMapPins(true);
      });
    }

    // Gamification tabs
    document.querySelectorAll(".exp-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        ui.expTab = tab.getAttribute("data-exp-tab");
        document.querySelectorAll(".exp-tab").forEach((t) => t.classList.toggle("active", t === tab));
        renderExpPanel();
      });
    });

    $("expPanel").addEventListener("click", (e) => {
      const mBtn = e.target.closest("[data-mystery-ans]");
      if (mBtn) {
        const idx = parseInt(mBtn.getAttribute("data-mystery-ans"), 10);
        const st = DATA.mysteryStages[state.mysteryStep];
        if (idx === st.answerIndex) {
          state.points += 30;
          showToast(`✓ ${st.rewardText}`);
          if (state.mysteryStep + 1 >= DATA.mysteryStages.length) {
            state.mysteryDone = true;
            addBadge("Nhà Giải Mã Thăng Long", 100);
          } else {
            state.mysteryStep += 1;
          }
          saveState();
          renderExpPanel();
        } else {
          $("mysteryFeedback").innerHTML = `<span style="color:#9e1f24;">Chưa chính xác! Hãy đọc kỹ gợi ý và thử lại nhé.</span>`;
        }
      }

      const qBtn = e.target.closest("[data-quiz-ans]");
      if (qBtn) {
        const idx = parseInt(qBtn.getAttribute("data-quiz-ans"), 10);
        const q = DATA.quizQuestions[state.quizIndex];
        if (idx === q.correct) {
          state.quizScore += 1;
          state.points += 20;
          showToast(`✓ Chính xác! ${q.explain}`);
        } else {
          showToast(`Chưa đúng! Đáp án đúng: ${q.options[q.correct]}`);
        }
        if (state.quizIndex + 1 >= DATA.quizQuestions.length) {
          state.quizDone = true;
          if (state.quizScore >= 4) addBadge("Thông Thái Hà Thành", 80);
        } else {
          state.quizIndex += 1;
        }
        saveState();
        renderExpPanel();
      }

      if (e.target.id === "resetMysteryBtn") {
        state.mysteryStep = 0;
        state.mysteryDone = false;
        saveState();
        renderExpPanel();
      }
      if (e.target.id === "resetQuizBtn") {
        state.quizIndex = 0;
        state.quizScore = 0;
        state.quizDone = false;
        saveState();
        renderExpPanel();
      }

      const quickQr = e.target.closest("[data-quick-qr]");
      if (quickQr) {
        $("qrCodeInput").value = quickQr.getAttribute("data-quick-qr");
      }

      if (e.target.id === "qrCheckinBtn") {
        const code = ($("qrCodeInput").value || "").trim().toUpperCase();
        const found = DATA.passportLandmarks.find((l) => l.qr === code);
        if (!found) {
          showToast("Mã QR không hợp lệ. Hãy chọn hoặc nhập mã như HV-VANMIEU.");
        } else {
          applyPassportStamp(found);
        }
      }

      if (e.target.id === "gpsCheckinBtn") {
        if (!navigator.geolocation) {
          applyPassportStamp(DATA.passportLandmarks[0]);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude } = pos.coords;
            let nearest = DATA.passportLandmarks[0];
            let bestDist = Infinity;
            DATA.passportLandmarks.forEach((l) => {
              const d = Math.hypot(latitude - l.lat, longitude - l.lng);
              if (d < bestDist) {
                bestDist = d;
                nearest = l;
              }
            });
            applyPassportStamp(nearest);
          },
          () => {
            showToast("Đang dùng chế độ mô phỏng GPS sinh viên tại Hồ Hoàn Kiếm.");
            applyPassportStamp(DATA.passportLandmarks[1]);
          },
          { timeout: 4000 }
        );
      }
    });

    // Budget
    $("budgetAmountRange").addEventListener("input", renderBudget);
    $("budgetDuration").addEventListener("change", renderBudget);
    $("budgetTransport").addEventListener("change", renderBudget);

    // Check-ins
    $("checkinFilterChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-place]");
      if (!btn) return;
      ui.checkinFilter = btn.getAttribute("data-place");
      document.querySelectorAll("#checkinFilterChips .chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderCheckins();
    });
    $("toggleCheckinFormBtn").addEventListener("click", () => $("checkinPostForm").classList.toggle("hidden"));
    $("cancelCheckinFormBtn").addEventListener("click", () => $("checkinPostForm").classList.add("hidden"));

    $("checkinPostForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const author = $("chkAuthor").value.trim();
      const placeSel = $("chkPlace");
      const placeId = placeSel.value;
      const placeName = placeSel.options[placeSel.selectedIndex].text;
      const caption = $("chkCaption").value.trim();
      const fileInput = $("chkFile");
      const presetImg = $("chkPreset").value;

      function commitCheckin(imgSrc) {
        state.customCheckins.unshift({
          id: "chk-" + Date.now(),
          author,
          placeId,
          placeName,
          caption,
          image: imgSrc,
          time: "Vừa xong",
          mine: true
        });
        state.points += 20;
        saveState();
        renderCheckins();
        $("checkinPostForm").reset();
        $("checkinPostForm").classList.add("hidden");
        showToast("📸 Đã đăng ảnh vào Góc Check-in & Hành trình của tôi (+20đ)");
      }

      if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = () => commitCheckin(reader.result);
        reader.readAsDataURL(fileInput.files[0]);
      } else {
        commitCheckin(presetImg);
      }
    });

    // Events & Activity Registration Form
    $("activityRegisterForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("regName").value.trim();
      const email = $("regEmail").value.trim();
      const phone = $("regPhone").value.trim();
      const school = $("regSchool").value.trim();
      const sel = $("regEventSelect");
      const eventId = sel.value;
      const eventTitle = sel.options[sel.selectedIndex].text;
      const slots = $("regSlots").value;
      const code = "HV-2026-" + Math.floor(1000 + Math.random() * 9000);

      state.registeredEvents.unshift({ code, name, email, phone, school, eventId, eventTitle, slots });
      state.points += 50;
      addBadge("Đại Sứ Sự Kiện", 50);
      saveState();
      renderEvents();

      const conf = $("regConfirmation");
      conf.classList.remove("hidden");
      conf.innerHTML = `
        <strong>🎉 Đăng ký hoạt động thành công!</strong><br/>
        Mã xác nhận của <strong>${escapeHtml(name)}</strong> (${escapeHtml(school)}): <strong>${code}</strong><br/>
        Hoạt động: <em>${escapeHtml(eventTitle)}</em> (${slots} người). Đã cộng +50 điểm vào Hộ chiếu Hà Nội!`;
      showToast(`🎫 Đăng ký thành công! Mã vé: ${code}`);
    });

    // Review submit
    $("reviewSubmitForm").addEventListener("submit", (e) => {
      e.preventDefault();
      state.customReviews.unshift({
        id: "rev-" + Date.now(),
        name: $("revName").value.trim(),
        role: $("revRole").value.trim(),
        rating: parseInt($("revRating").value, 10),
        date: "12/2026",
        comment: $("revComment").value.trim()
      });
      state.points += 15;
      saveState();
      renderReviews();
      $("reviewSubmitForm").reset();
      showToast("⭐ Cảm ơn bạn đã gửi đánh giá về HanoiVerse!");
    });

    // Contact & Newsletter
    $("contactMessageForm").addEventListener("submit", (e) => {
      e.preventDefault();
      $("contactMessageForm").reset();
      showToast("✉️ Tin nhắn đã được gửi tới đội ngũ HanoiVerse. Chúng tôi sẽ phản hồi trong 24h!");
    });
    $("newsletterForm").addEventListener("submit", (e) => {
      e.preventDefault();
      $("newsletterForm").reset();
      showToast("📬 Đã đăng ký nhận bản tin văn hóa Hà Nội hàng tuần!");
    });

    // Modals & Global Click Actions
    $("authTriggerBtn").addEventListener("click", () => openAuthModal("login"));
    $("closeDetailModal").addEventListener("click", () => $("detailModal").classList.add("hidden"));
    $("closeAuthModal").addEventListener("click", () => $("authModal").classList.add("hidden"));

    $("detailModal").addEventListener("click", (e) => {
      if (e.target === $("detailModal")) $("detailModal").classList.add("hidden");
    });
    $("authModal").addEventListener("click", (e) => {
      if (e.target === $("authModal")) $("authModal").classList.add("hidden");
      const modeBtn = e.target.closest("[data-auth-mode]");
      if (modeBtn) openAuthModal(modeBtn.getAttribute("data-auth-mode"));
      if (e.target.id === "logoutBtn") {
        state.user = null;
        saveState();
        updateAuthHeader();
        $("authModal").classList.add("hidden");
        showToast("Đã đăng xuất tài khoản.");
      }
    });

    $("authModalBody").addEventListener("submit", (e) => {
      e.preventDefault();
      if (e.target.id === "authSubmitForm") {
        const mode = e.target.getAttribute("data-mode");
        const email = $("authEmail").value.trim();
        if (mode === "forgot") {
          showToast(`📧 Đã gửi hướng dẫn khôi phục mật khẩu tới ${email}`);
          $("authModal").classList.add("hidden");
          return;
        }
        const name = mode === "register" ? $("authName").value.trim() : email.split("@")[0];
        state.user = { name, email, school: "Sinh viên tại Hà Nội", avatar: "assets/logo.svg" };
        saveState();
        updateAuthHeader();
        $("authModal").classList.add("hidden");
        showToast(`👋 Xin chào ${name}! Chào mừng bạn đến với HanoiVerse.`);
      } else if (e.target.id === "profileUpdateForm") {
        state.user.name = $("profName").value.trim();
        state.user.school = $("profSchool").value.trim();
        saveState();
        updateAuthHeader();
        $("authModal").classList.add("hidden");
        showToast("✓ Đã cập nhật thông tin cá nhân.");
      }
    });

    document.body.addEventListener("click", (e) => {
      const artBtn = e.target.closest("[data-open-article]");
      if (artBtn) openArticleModal(artBtn.getAttribute("data-open-article"));

      const foodBtn = e.target.closest("[data-open-food]");
      if (foodBtn) openFoodModal(foodBtn.getAttribute("data-open-food"));

      const markArt = e.target.closest("[data-mark-article]");
      if (markArt) {
        markExplored("article", markArt.getAttribute("data-mark-article"));
        renderLibrary();
      }

      const markFood = e.target.closest("[data-mark-food]");
      if (markFood) {
        markExplored("food", markFood.getAttribute("data-mark-food"));
        renderFood();
      }

      const colBtn = e.target.closest("[data-open-collection]");
      if (colBtn) {
        ui.activeCollectionId = colBtn.getAttribute("data-open-collection");
        renderCollections();
        $("collectionDrawer").scrollIntoView({ behavior: "smooth", block: "nearest" });
      }

      if (e.target.id === "closeCollectionDrawer") {
        ui.activeCollectionId = null;
        $("collectionDrawer").classList.add("hidden");
      }

      const pickEvt = e.target.closest("[data-pick-event]");
      if (pickEvt) {
        $("regEventSelect").value = pickEvt.getAttribute("data-pick-event");
        $("activity-register").scrollIntoView({ behavior: "smooth" });
        $("regName").focus();
      }

      const shareBtn = e.target.closest("[data-share-title]");
      if (shareBtn) shareContent(shareBtn.getAttribute("data-share-title"));
    });
  }

  // Initialize
  function init() {
    // Tag benefit cards for staggered scroll reveal
    document.querySelectorAll(".benefit-card").forEach((el, idx) => {
      el.classList.add("reveal-item");
      el.style.setProperty("--reveal-delay", `${idx * 70}ms`);
    });
    applyI18n();
    initVideoControls();
    renderPersonalizer();
    initGoogleInteractiveMap();
    renderMapPins(true);
    inspectMapPin("pin-hoguom", false);
    updateGamifyBar();
    renderExpPanel();
    renderBudget();
    renderCheckins();
    renderEvents();
    renderReviews();
    bindEvents();
    initScrollReveal();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
