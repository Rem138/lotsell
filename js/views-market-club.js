import {
  CATEGORIES,
  RUSSIAN_CITIES,
  escapeHtml,
  safeUrl,
  formatPrice,
  relativeTime,
  formatLastSeen,
  verifyAutoIdentifiers,
  getGroupsForCategory,
  getSubcatsForGroup,
  parseListingSpecs,
} from './config.js?v=16';
import {
  icons,
  renderAvatar,
  renderTrustPill,
  renderListingCard,
  renderPostCard,
} from './ui-components.js?v=16';

export function renderShowcaseHero(state) {
  if (state.user || state.heroDismissed) return '';
  return `
    <section class="hero-banner">
      <button type="button" class="hero-close" data-dismiss-hero="1" title="Скрыть">${icons.close}</button>
      <div>
        <div class="hero-eyebrow">${icons.shield} Приватный маркетплейс и шоурум</div>
        <h1 class="hero-title">LotSell — редкие лоты, шоурум и сделки без шума</h1>
        <p class="hero-desc">
          Минималистичная платформа для редких авто, запчастей, техники, одежды и аксессуаров.
          Обзоры и дропы в Шоуруме, паспорт доверия каждого продавца и прямые чаты с предложением цены.
        </p>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" data-open-auth="register">Создать аккаунт</button>
          <button type="button" class="btn btn-secondary" data-open-auth="login">Войти</button>
          <button type="button" class="btn btn-ghost" data-install-pwa="1" id="pwa-install-btn" style="display:none;">Установить как приложение</button>
        </div>
      </div>

      <div class="hero-pillars">
        <div class="pillar-card">
          <div class="pillar-title">${icons.verified} Паспорт доверия</div>
          <div class="pillar-sub">Верифицированные шоурумы, реальные отзывы и анти-скам индикаторы.</div>
        </div>
        <div class="pillar-card">
          <div class="pillar-title">${icons.club} Шоурум и истории</div>
          <div class="pillar-sub">Фото-истории, обзоры товаров с прикреплёнными лотами и обсуждения.</div>
        </div>
        <div class="pillar-card">
          <div class="pillar-title">${icons.chat} Живой мессенджер</div>
          <div class="pillar-sub">Чаты в реальном времени, голосовые сообщения, фото и торг в один клик.</div>
        </div>
        <div class="pillar-card">
          <div class="pillar-title">${icons.market} ПК и смартфон</div>
          <div class="pillar-sub">Адаптивный дизайн и установка на главный экран iPhone и Android.</div>
        </div>
      </div>
    </section>
  `;
}

function renderMobileSearchBox(state, placeholder) {
  return `
    <div class="mobile-search-wrap">
      <div class="search-box">
        ${icons.search}
        <input class="search-input" type="text" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(state.searchQuery)}" data-global-search="1" />
        <button type="button" class="search-clear" data-clear-search="1" style="display:${state.searchQuery ? 'inline-flex' : 'none'};">×</button>
      </div>
    </div>
  `;
}

function renderSmartPromptBanner(state) {
  if (state.smartPromptDismissed) return '';
  const hasPushApi = typeof Notification !== 'undefined' && window.isSecureContext;
  const needsPush = hasPushApi && Notification.permission === 'default';
  if (!needsPush && state.smartPromptConfigured) return '';
  return `
    <div class="smart-prompt-banner">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
        <span class="icon-btn" style="flex-shrink:0;">${icons.bell}</span>
        <div style="min-width:0;">
          <div style="font-size:13.5px;font-weight:600;">Уведомления и тактильный отклик</div>
          <div style="font-size:12px;color:var(--text-2);">Мгновенные оповещения о новых сообщениях и мягкий отклик интерфейса</div>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-shrink:0;">
        <button type="button" class="btn btn-primary btn-sm" data-enable-smart-prefs="1">Включить</button>
        <button type="button" class="btn btn-ghost btn-sm" data-dismiss-smart-prefs="1">Не сейчас</button>
      </div>
    </div>
  `;
}

export function renderMarketView(state) {
  const f = state.marketFilters;
  const groups = f.category !== 'Все' ? getGroupsForCategory(f.category) : [];
  const subcats = f.category !== 'Все' && f.group ? getSubcatsForGroup(f.category, f.group) : [];
  const advCount = (f.city.trim() ? 1 : 0) + (f.minPrice ? 1 : 0) + (f.maxPrice ? 1 : 0) + (f.verifiedOnly ? 1 : 0);
  const hasFilters = Boolean(state.searchQuery.trim() || f.category !== 'Все' || f.group || f.subcat || advCount > 0);
  return `
    ${renderShowcaseHero(state)}
    ${renderSmartPromptBanner(state)}
    ${renderMobileSearchBox(state, 'Поиск объявлений и @юзернеймов…')}

    <div class="filter-toolbar" style="margin-bottom:${groups.length || state.marketFiltersOpen ? '10px' : '18px'};">
      <div class="chips-row">
        ${CATEGORIES.map((cat) => `
          <button type="button" class="chip ${f.category === cat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">
            ${escapeHtml(cat)}
          </button>
        `).join('')}
      </div>

      <div class="filter-inputs">
        <button type="button" class="chip ${state.marketFiltersOpen || advCount > 0 ? 'active' : ''}" data-toggle-market-filters="1">
          ${icons.sliders} Фильтры${advCount ? ` · ${advCount}` : ''}
        </button>
        <select class="mini-select" data-filter-sort="1">
          <option value="newest" ${f.sort === 'newest' ? 'selected' : ''}>Сначала новые</option>
          <option value="cheapest" ${f.sort === 'cheapest' ? 'selected' : ''}>Сначала дешевле</option>
          <option value="expensive" ${f.sort === 'expensive' ? 'selected' : ''}>Сначала дороже</option>
        </select>
      </div>
    </div>

    ${
      groups.length
        ? `<div class="subcat-strip">
             <button type="button" class="subchip ${!f.group ? 'active' : ''}" data-market-group="">Все: ${escapeHtml(f.category)}</button>
             ${groups.map((g) => `<button type="button" class="subchip ${f.group === g ? 'active' : ''}" data-market-group="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}
           </div>`
        : ''
    }

    ${
      subcats.length
        ? `<div class="subcat-strip" style="margin-top:-4px;margin-bottom:14px;">
             <button type="button" class="subchip ${!f.subcat ? 'active' : ''}" data-market-subcat="">Все подкатегории</button>
             ${subcats.map((s) => `<button type="button" class="subchip ${f.subcat === s ? 'active' : ''}" data-market-subcat="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}
           </div>`
        : ''
    }

    <datalist id="ru-cities-list">
      ${RUSSIAN_CITIES.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('')}
    </datalist>

    ${
      state.marketFiltersOpen
        ? `<div class="filter-panel-card">
             <input class="input" type="text" list="ru-cities-list" placeholder="Город (Россия)" value="${escapeHtml(f.city)}" data-filter-city="1" />
             <input class="input" type="number" placeholder="Цена от, ₽" value="${escapeHtml(f.minPrice)}" data-filter-min="1" />
             <input class="input" type="number" placeholder="Цена до, ₽" value="${escapeHtml(f.maxPrice)}" data-filter-max="1" />
             <button type="button" class="chip ${f.verifiedOnly ? 'active' : ''}" style="height:36px;justify-content:center;" data-filter-verified="1">
               ${icons.verified} Только проверенные
             </button>
             <button type="button" class="btn btn-secondary btn-sm" style="height:36px;" data-reset-market-filters="1">Сбросить</button>
           </div>`
        : ''
    }

    ${
      state.searchQuery.trim() && state.marketMatchedUsers?.length
        ? `<div class="matched-users-strip">
             ${state.marketMatchedUsers
               .slice(0, 10)
               .map(
                 (u) => `
               <button type="button" class="matched-user-pill" data-open-profile="${escapeHtml(u.id)}">
                 ${renderAvatar(u, 34)}
                 <div>
                   <div style="display:flex;align-items:center;gap:4px;font-size:13px;font-weight:600;">
                     <span>${escapeHtml(u.display_name || u.username)}</span>
                     ${u.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
                   </div>
                   <div style="font-size:11.5px;color:var(--text-3);">@${escapeHtml(u.username)}${u.city ? ` · ${escapeHtml(u.city)}` : ''}</div>
                 </div>
               </button>`
               )
               .join('')}
           </div>`
        : ''
    }

    ${
      state.loadingMarket
        ? `<div class="market-grid">${Array.from({ length: 8 }).map(() => `<div class="skeleton" style="height:285px;"></div>`).join('')}</div>`
        : state.listings.length
        ? `<div class="market-grid">
            ${state.listings.map((l) => renderListingCard(l, state.favoriteIds.has(l.id))).join('')}
           </div>`
        : `<div class="empty-box">
             <div style="font-size:17px;font-weight:700;color:var(--text);margin-bottom:6px;">
               ${hasFilters ? 'По вашему запросу лотов не найдено' : 'На Маркете пока нет объявлений'}
             </div>
             <div style="font-size:14px;margin-bottom:16px;">
               ${hasFilters ? 'Попробуйте изменить фильтры или сбросить поиск.' : 'Станьте первым продавцом на LotSell — публикация займёт минуту.'}
             </div>
             <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
               <button type="button" class="btn btn-primary" data-open-create="listing">${icons.plus} Разместить объявление</button>
               ${hasFilters ? `<button type="button" class="btn btn-secondary" data-reset-market="1">Сбросить фильтры</button>` : ''}
             </div>
           </div>`
    }
  `;
}

function extractTopTags(posts, limit = 8) {
  const counts = {};
  for (const p of posts || []) {
    const matches = String(p.caption || '').match(/(?:^|[\s\n])(#[\wа-яА-ЯёЁ_]{2,})/g) || [];
    for (const raw of matches) {
      const tag = raw.trim().toLowerCase();
      counts[tag] = (counts[tag] || 0) + 1;
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

export function renderClubView(state) {
  const f = state.clubFilter;
  const topTags = extractTopTags(state.posts);
  const visiblePosts = state.posts.filter((p) => {
    if (f === 'following' && state.user) {
      if (p.user_id !== state.user.id && !state.followingIds.has(p.user_id)) return false;
    } else if (f === 'shoppable') {
      if (!p.attached_listing_id) return false;
    }
    if (state.clubHashtag) {
      if (!String(p.caption || '').toLowerCase().includes(state.clubHashtag.toLowerCase())) return false;
    }
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.trim().toLowerCase();
      const author = state.profiles[p.user_id];
      const matchCap = String(p.caption || '').toLowerCase().includes(q);
      const matchAuth = String(author?.username || '').toLowerCase().includes(q) || String(author?.display_name || '').toLowerCase().includes(q);
      if (!matchCap && !matchAuth) return false;
    }
    return true;
  });

  const hasShowroomFilter = Boolean(f !== 'all' || state.clubHashtag || state.searchQuery.trim());

  return `
    <div class="showroom-intro">
      <div>
        <div class="showroom-intro-title">${icons.club} Витрина Шоурума</div>
        <div class="showroom-intro-sub">Обзоры редких вещей, дропы и живые фото от проверенных продавцов.</div>
      </div>
      <button type="button" class="btn btn-primary btn-sm" data-open-create="post">${icons.plus} Пост в Шоурум</button>
    </div>

    ${renderMobileSearchBox(state, 'Поиск по Шоуруму и авторам…')}

    <div class="club-layout">
      <div>
        <div class="stories-strip">
          <label class="story-item" style="cursor:pointer;">
            <span class="story-ring add">
              ${renderAvatar(state.myProfile, 51)}
              <span class="story-plus">+</span>
            </span>
            <span class="story-name">Моя история</span>
            <input type="file" accept="image/*" hidden data-upload-story="1" />
          </label>
          ${
            state.stories.length
              ? state.stories
                  .map((g, idx) => `
                    <button type="button" class="story-item" data-open-story="${idx}">
                      <span class="story-ring">
                        ${renderAvatar({ username: g.username, avatar_url: g.avatar }, 51)}
                      </span>
                      <span class="story-name">@${escapeHtml(g.username)}</span>
                    </button>
                  `)
                  .join('')
              : `<div class="story-empty-hint">
                   <strong>Истории на 24 часа</strong>
                   <span>Покажите свежий привоз, распаковку или редкий лот</span>
                 </div>`
          }
        </div>

        <div class="filter-toolbar" style="margin-bottom:14px;">
          <div class="chips-row">
            <button type="button" class="chip ${f === 'all' ? 'active' : ''}" data-club-filter="all">Все</button>
            <button type="button" class="chip ${f === 'following' ? 'active' : ''}" data-club-filter="following">Подписки</button>
            <button type="button" class="chip ${f === 'shoppable' ? 'active' : ''}" data-club-filter="shoppable">С товарами</button>
            ${
              state.clubHashtag
                ? `<button type="button" class="chip active" data-clear-hashtag="1">${escapeHtml(state.clubHashtag)} ×</button>`
                : ''
            }
          </div>
        </div>

        ${
          state.loadingClub
            ? `<div class="post-list">${Array.from({ length: 3 }).map(() => `<div class="skeleton" style="height:320px;"></div>`).join('')}</div>`
            : visiblePosts.length
            ? `<div class="post-list">
                ${visiblePosts
                  .map((p) =>
                    renderPostCard(
                      p,
                      state.profiles[p.user_id],
                      p.attached_listing_id ? state.attachedListingsMap[p.attached_listing_id] : null,
                      state
                    )
                  )
                  .join('')}
               </div>`
            : `<div class="empty-box">
                 <div style="font-size:17px;font-weight:700;color:var(--text);margin-bottom:6px;">
                   ${hasShowroomFilter ? 'По вашему запросу постов не найдено' : 'В Шоуруме пока нет публикаций'}
                 </div>
                 <div style="font-size:14px;margin-bottom:16px;">
                   ${hasShowroomFilter ? 'Попробуйте сбросить фильтры или найти другого автора.' : 'Опубликуйте первый обзор товара, распаковку или подборку — к посту можно сразу прикрепить лот с Маркета.'}
                 </div>
                 <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
                   <button type="button" class="btn btn-primary" data-open-create="post">${icons.plus} Опубликовать в Шоурум</button>
                   ${hasShowroomFilter ? `<button type="button" class="btn btn-secondary" data-reset-showroom="1">Показать все посты</button>` : ''}
                 </div>
               </div>`
        }
      </div>

      <aside class="club-right-col">
        <div class="side-panel">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;">
            <h3 class="side-panel-title" style="margin:0;">Открытые витрины</h3>
            ${
              state.myProfile
                ? `<button type="button" style="font-size:11.5px;color:var(--text-3);text-decoration:underline;" data-open-settings="1">${state.myProfile.is_private ? 'Ваш профиль скрыт' : 'Приватность'}</button>`
                : ''
            }
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${
              state.suggestedProfiles.length
                ? state.suggestedProfiles
                    .map(
                      (p) => `
                  <button type="button" style="display:flex;align-items:center;gap:10px;text-align:left;width:100%;" data-open-profile="${escapeHtml(p.id)}">
                    ${renderAvatar(p, 38)}
                    <div style="min-width:0;flex:1;">
                      <div style="display:flex;align-items:center;gap:4px;font-size:13.5px;font-weight:600;">
                        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.display_name || p.username)}</span>
                        ${p.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
                      </div>
                      <div style="font-size:12px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.seller_role || `@${p.username}`)}${p.city ? ` · ${escapeHtml(p.city)}` : ''}</div>
                    </div>
                    ${renderTrustPill(p, state.sellerReviewStats?.[String(p.id).toLowerCase()])}
                  </button>`
                    )
                    .join('')
                : `<div style="font-size:13px;color:var(--text-3);">Здесь отображаются авторы с открытым профилем.</div>`
            }
          </div>
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);font-size:11.5px;color:var(--text-3);line-height:1.4;display:flex;align-items:center;gap:6px;">
            <span>${icons.lock}</span>
            <span>Закрытые профили не попадают в подборки. Управлять можно в Настройках.</span>
          </div>
        </div>

        ${
          topTags.length
            ? `<div class="side-panel">
                 <h3 class="side-panel-title">Популярные теги</h3>
                 <div style="display:flex;flex-wrap:wrap;gap:6px;">
                   ${topTags
                     .map(
                       ([tag, cnt]) => `
                     <button type="button" class="chip ${state.clubHashtag.toLowerCase() === tag ? 'active' : ''}" data-hashtag="${escapeHtml(tag)}">
                       ${escapeHtml(tag)} <span style="opacity:.6;margin-left:4px;">${cnt}</span>
                     </button>`
                     )
                     .join('')}
                 </div>
               </div>`
            : ''
        }

        <div class="side-panel">
          <h3 class="side-panel-title">Шоурум LotSell</h3>
          <p style="margin:0 0 12px;font-size:13px;color:var(--text-2);line-height:1.45;">
            Обзоры редких вещей, подборки и живые посты от авторов. Нажмите на прикреплённую карточку под постом, чтобы сразу открыть лот или написать продавцу.
          </p>
          <button type="button" class="btn btn-secondary btn-sm" style="width:100%;" data-open-search-drawer="1">
            ${icons.search} Найти по @нику или лоту
          </button>
        </div>
      </aside>
    </div>
  `;
}

export function renderListingModal(state) {
  const modal = state.listingModal;
  if (!modal) return '';
  const { listing, seller, stats, similar, photoIdx } = modal;
  const photos = Array.isArray(listing.photos) ? listing.photos : [];
  const activePhoto = safeUrl(photos[photoIdx] || photos[0]);
  const isOwner = state.user && listing.user_id === state.user.id;
  const isFav = state.favoriteIds.has(listing.id);
  const isRep = state.listingRepostIds.has(listing.id);
  const parsed = parseListingSpecs(listing);
  const sellerStat = seller ? state.sellerReviewStats?.[String(seller.id).toLowerCase()] : null;

  return `
    <div class="modal-backdrop">
      <div class="modal-card wide">
        <div class="modal-head">
          <div class="modal-title">${escapeHtml(listing.title)}</div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="icon-btn" style="width:32px;height:32px;" data-share-listing="${escapeHtml(listing.id)}" title="Поделиться ссылкой">${icons.share}</button>
            <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
          </div>
        </div>
        <div class="modal-body">
          <div class="listing-detail-grid">
            <div>
              <div class="detail-gallery">
                ${
                  activePhoto
                    ? `<img src="${activePhoto}" alt="${escapeHtml(listing.title)}" data-open-lightbox="${photoIdx}" />
                       <button type="button" class="gallery-zoom-hint" data-open-lightbox="${photoIdx}" title="Открыть фото полностью">${icons.zoom}</button>
                       ${
                         photos.length > 1
                           ? `<button type="button" class="carousel-nav prev" data-detail-photo-step="-1">${icons.back}</button>
                              <button type="button" class="carousel-nav next" data-detail-photo-step="1" style="transform:translateY(-50%) rotate(180deg);">${icons.back}</button>
                              <div class="gallery-count-pill">${photoIdx + 1} / ${photos.length}</div>`
                           : ''
                       }`
                    : `<div class="listing-placeholder">${icons.image}<span>Фото не добавлено</span></div>`
                }
              </div>
              ${
                photos.length > 1
                  ? `<div class="thumb-strip">
                      ${photos
                        .map(
                          (u, i) => `
                        <button type="button" class="thumb-btn ${i === photoIdx ? 'active' : ''}" data-detail-photo="${i}">
                          <img src="${safeUrl(u)}" alt="" />
                        </button>`
                        )
                        .join('')}
                     </div>`
                  : ''
              }
            </div>

            <div style="display:flex;flex-direction:column;gap:14px;">
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                  <span class="chip" style="height:26px;font-size:12px;cursor:default;">${escapeHtml(listing.category)}</span>
                  ${parsed.group ? `<span class="subchip" style="height:26px;cursor:default;">${escapeHtml(parsed.group)}</span>` : ''}
                  ${parsed.subcat ? `<span class="subchip" style="height:26px;cursor:default;">${escapeHtml(parsed.subcat)}</span>` : ''}
                  <span class="chip" style="height:26px;font-size:12px;cursor:default;">${escapeHtml(listing.city)}</span>
                  ${listing.status === 'reserved' ? `<span class="badge badge-reserved">Бронь</span>` : ''}
                  ${listing.status === 'sold' ? `<span class="badge badge-sold">Продано</span>` : ''}
                </div>
                <div style="font-size:28px;font-weight:700;letter-spacing:-0.03em;font-variant-numeric:tabular-nums;">
                  ${formatPrice(listing.price)}
                </div>
              </div>

              ${
                (listing.category === 'Авто' || listing.category === 'Мото') && (parsed.rawMap?.vin || parsed.rawMap?.plate)
                  ? (() => {
                      const check = verifyAutoIdentifiers({
                        vin: parsed.rawMap?.vin,
                        plate: parsed.rawMap?.plate,
                        brand: parsed.rawMap?.brand,
                        year: parsed.rawMap?.year,
                      });
                      const dec = check.vinDecoded;
                      const matchText = dec
                        ? [
                            dec.brandLabel ? `Марка: ${dec.brandLabel}` : '',
                            dec.modelYear ? `модельный год ~${dec.modelYear}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : '';
                      const hasMismatch = dec && (dec.brandMatch === false || dec.yearMatch === false);
                      const hasMatch = dec && !hasMismatch && (dec.brandMatch === true || dec.yearMatch === true);
                      return `
                        <div class="auto-verify-card">
                          <div style="font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;">
                            ${icons.shield} Проверка по VIN и гос. номеру
                          </div>
                          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                            ${
                              !check.plate.empty
                                ? `<span class="ru-plate-badge ${check.plate.ok ? 'ok' : 'warn'}">${escapeHtml(check.plate.formatted || check.plate.normalized)}</span>`
                                : ''
                            }
                            ${
                              !check.vin.empty
                                ? `<button type="button" class="vin-status-pill ${check.vin.ok ? 'ok' : 'warn'}" data-copy-text="${escapeHtml(check.vin.normalized)}" title="Нажмите, чтобы скопировать VIN">
                                     ${check.vin.ok ? '✓' : '⚠️'} ${escapeHtml(check.vin.message)}
                                   </button>`
                                : ''
                            }
                            ${
                              matchText
                                ? `<span class="vin-status-pill ${hasMismatch ? 'bad' : hasMatch ? 'ok' : ''}">
                                     ${hasMismatch ? '⚠️ Расхождение с объявлением' : hasMatch ? '✓ Совпадает с объявлением' : 'ℹ︎ Расшифровка VIN'} · ${escapeHtml(matchText)}
                                   </span>`
                                : ''
                            }
                          </div>
                          ${
                            !check.vin.empty
                              ? `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--text-3);font-family:var(--font-mono);">
                                   <span>VIN: ${escapeHtml(check.vin.normalized)}</span>
                                   <div style="display:flex;flex-wrap:wrap;gap:6px;">
                                     <button type="button" class="btn btn-secondary btn-sm" style="height:26px;padding:0 10px;font-size:11.5px;" data-copy-text="${escapeHtml(check.vin.normalized)}">Копировать</button>
                                     ${
                                       check.vin.ok
                                         ? `<a class="btn btn-secondary btn-sm" style="height:26px;padding:0 10px;font-size:11.5px;" href="https://xn--90adear.xn--p1ai/check/auto" target="_blank" rel="noopener noreferrer" data-copy-vin-link="${escapeHtml(check.vin.normalized)}">Проверить в ГИБДД ↗</a>
                                            <a class="btn btn-secondary btn-sm" style="height:26px;padding:0 10px;font-size:11.5px;" href="https://www.reestr-zalogov.ru/search/index" target="_blank" rel="noopener noreferrer" data-copy-vin-link="${escapeHtml(check.vin.normalized)}">Залоги ФНП ↗</a>`
                                         : ''
                                     }
                                   </div>
                                 </div>`
                              : ''
                          }
                        </div>
                      `;
                    })()
                  : ''
              }

              ${
                parsed.specs.length
                  ? `<div class="specs-grid">
                       ${parsed.specs
                         .map(
                           (sp) => `
                         <div class="spec-row">
                           <span class="spec-key">${escapeHtml(sp.label)}</span>
                           <span class="spec-val">${escapeHtml(sp.value)}</span>
                         </div>`
                         )
                         .join('')}
                     </div>`
                  : ''
              }

              <div style="font-size:14.5px;color:var(--text-2);white-space:pre-wrap;line-height:1.5;">
                ${escapeHtml(listing.description || 'Описание не заполнено')}
              </div>

              ${
                parsed.phone
                  ? (() => {
                      const telHref = `tel:${parsed.phone.replace(/[^\d+]/g, '')}`;
                      const showPhone = isOwner || Boolean(modal.phoneRevealed);
                      return `
                        <div class="phone-reveal-box">
                          ${
                            showPhone
                              ? `<a href="${escapeHtml(telHref)}" class="btn btn-primary btn-sm" style="flex:1;">${icons.phone} ${escapeHtml(parsed.phone)}</a>
                                 <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${escapeHtml(parsed.phone)}">Копировать</button>`
                              : `<button type="button" class="btn btn-secondary" style="width:100%;" data-reveal-phone="1">${icons.phone} Показать телефон продавца</button>`
                          }
                        </div>
                      `;
                    })()
                  : ''
              }

              <div style="display:flex;gap:14px;font-size:12.5px;color:var(--text-3);">
                <span>👁 ${stats.views} просм.</span>
                <span>♥ ${stats.favorites} в избр.</span>
                <span>↻ ${stats.reposts} репост.</span>
              </div>

              ${
                seller
                  ? (() => {
                      const seen = formatLastSeen(seller.last_seen_at, seller.show_online_status);
                      return `<button type="button" class="attached-lot" style="margin:0;" data-open-profile="${escapeHtml(seller.id)}">
                        ${renderAvatar(seller, 42)}
                        <div style="min-width:0;flex:1;">
                          <div style="display:flex;align-items:center;gap:5px;font-weight:600;">
                            <span>${escapeHtml(seller.display_name || seller.username)}</span>
                            ${seller.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
                            ${renderTrustPill(seller, sellerStat)}
                          </div>
                          <div style="font-size:12px;color:var(--text-3);">@${escapeHtml(seller.username)}${seen ? ` · <span style="${seen === 'в сети' ? 'color:var(--ok);font-weight:600;' : ''}">${escapeHtml(seen)}</span>` : ''}</div>
                        </div>
                        <span class="btn btn-secondary btn-sm">Профиль</span>
                      </button>`;
                    })()
                  : ''
              }

              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                ${
                  !isOwner
                    ? `<button type="button" class="btn btn-primary" style="flex:1;" data-message-seller="${escapeHtml(listing.id)}">Написать</button>
                       <button type="button" class="btn btn-secondary" data-offer-modal="${escapeHtml(listing.id)}">Предложить цену</button>
                       <button type="button" class="btn btn-secondary" data-toggle-fav="${escapeHtml(listing.id)}">${icons.heart(isFav)}</button>
                       <button type="button" class="btn btn-secondary" data-toggle-listing-repost="${escapeHtml(listing.id)}" title="Репост в профиль">${icons.repost} ${isRep ? 'Убрать' : ''}</button>`
                    : `<select class="select" style="width:auto;" data-owner-status="${escapeHtml(listing.id)}">
                         <option value="active" ${listing.status === 'active' ? 'selected' : ''}>Статус: Активно</option>
                         <option value="reserved" ${listing.status === 'reserved' ? 'selected' : ''}>Статус: Бронь</option>
                         <option value="sold" ${listing.status === 'sold' ? 'selected' : ''}>Статус: Продано</option>
                         <option value="hidden" ${listing.status === 'hidden' ? 'selected' : ''}>Статус: Скрыто</option>
                       </select>
                       <button type="button" class="btn btn-secondary" data-edit-listing="${escapeHtml(listing.id)}">${icons.edit} Изменить</button>
                       <button type="button" class="btn btn-danger" data-delete-listing="${escapeHtml(listing.id)}">${icons.trash} Удалить</button>`
                }
              </div>

              ${
                state.isAdmin
                  ? `<div class="admin-bar">
                       <span style="font-size:12px;font-weight:600;color:var(--text-2);">Админ:</span>
                       <button type="button" class="btn btn-secondary btn-sm" data-admin-promote="${escapeHtml(listing.id)}" data-promoted="${listing.is_promoted ? '0' : '1'}">
                         ${listing.is_promoted ? 'Снять из TOP' : 'Поднять в TOP'}
                       </button>
                       ${!isOwner ? `<button type="button" class="btn btn-danger btn-sm" data-delete-listing="${escapeHtml(listing.id)}">${icons.trash} Удалить лот</button>` : ''}
                     </div>`
                  : ''
              }
            </div>
          </div>

          ${
            similar.length
              ? `<div style="margin-top:24px;padding-top:18px;border-top:1px solid var(--border);">
                   <div style="font-weight:700;margin-bottom:12px;">Похожие лоты</div>
                   <div class="market-grid" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px;">
                     ${similar.map((s) => renderListingCard(s, state.favoriteIds.has(s.id))).join('')}
                   </div>
                 </div>`
              : ''
          }
        </div>
      </div>
    </div>
  `;
}

export function renderCommentsModal(state) {
  const cm = state.commentsModal;
  if (!cm) return '';
  return `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="modal-head">
          <div class="modal-title">Комментарии (${cm.items.length})</div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:12px;">
          ${
            cm.items.length
              ? cm.items
                  .map(
                    (c) => `
                <div style="display:flex;gap:10px;align-items:flex-start;">
                  ${renderAvatar({ username: c.username, avatar_url: c.avatar_url }, 34)}
                  <div style="flex:1;min-width:0;padding:10px 12px;border-radius:12px;background:var(--surface-elevated);">
                    <div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;">
                      <strong>@${escapeHtml(c.username)}</strong>
                      <span style="color:var(--text-3);">${relativeTime(c.created_at)}</span>
                    </div>
                    <div style="font-size:14px;margin-top:3px;">${escapeHtml(c.text)}</div>
                  </div>
                </div>`
                  )
                  .join('')
              : `<div style="color:var(--text-3);text-align:center;padding:24px 0;">Пока нет комментариев</div>`
          }
        </div>
        <form data-submit-comment="${escapeHtml(cm.postId)}" style="padding:12px 16px;border-top:1px solid var(--border);display:flex;gap:8px;">
          <input class="input" name="text" placeholder="Написать комментарий…" required style="margin:0;" />
          <button type="submit" class="btn btn-primary">Отправить</button>
        </form>
      </div>
    </div>
  `;
}

export function renderStoryModal(state) {
  const sm = state.storyModal;
  if (!sm) return '';
  const item = sm.group.items[sm.index];
  if (!item) return '';
  return `
    <div class="modal-backdrop" style="background:rgba(0,0,0,0.86);">
      <div class="modal-card" style="max-width:440px;background:#0D0D10;color:#fff;border-color:rgba(255,255,255,0.12);">
        <div class="modal-head" style="border-color:rgba(255,255,255,0.1);">
          <div style="display:flex;align-items:center;gap:10px;">
            ${renderAvatar({ username: sm.group.username, avatar_url: sm.group.avatar }, 32)}
            <div>
              <div style="font-weight:600;font-size:14px;">@${escapeHtml(sm.group.username)}</div>
              <div style="font-size:11.5px;opacity:.65;">${relativeTime(item.created_at)} · ${sm.index + 1}/${sm.group.items.length}</div>
            </div>
          </div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;background:rgba(255,255,255,0.1);border:0;color:#fff;" data-close-modal="1">${icons.close}</button>
        </div>
        <div style="position:relative;aspect-ratio:9/14;background:#000;display:flex;align-items:center;justify-content:center;">
          <img src="${safeUrl(item.image_url)}" alt="Story" style="width:100%;height:100%;object-fit:contain;" />
          ${sm.index > 0 ? `<button type="button" class="carousel-nav prev" data-story-prev="1">${icons.back}</button>` : ''}
          ${sm.index < sm.group.items.length - 1 ? `<button type="button" class="carousel-nav next" data-story-next="1" style="transform:translateY(-50%) rotate(180deg);">${icons.back}</button>` : ''}
        </div>
      </div>
    </div>
  `;
}

export function renderLightboxModal(state) {
  const lb = state.lightboxModal;
  if (!lb || !lb.photos?.length) return '';
  const idx = Math.max(0, Math.min(lb.photos.length - 1, lb.index || 0));
  const currentUrl = safeUrl(lb.photos[idx]);
  return `
    <div class="lightbox-backdrop" data-lightbox-backdrop="1">
      <div class="lightbox-top">
        <div style="min-width:0;">
          <div style="font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(lb.title || 'Просмотр фото')}</div>
          <div style="font-size:12px;opacity:.65;font-variant-numeric:tabular-nums;">${idx + 1} из ${lb.photos.length}</div>
        </div>
        <button type="button" class="icon-btn" style="width:36px;height:36px;background:rgba(255,255,255,0.14);border:0;color:#fff;" data-close-lightbox="1" title="Закрыть">${icons.close}</button>
      </div>

      <div class="lightbox-stage" data-lightbox-backdrop="1">
        <img class="lightbox-img" src="${currentUrl}" alt="${escapeHtml(lb.title || '')}" />
        ${
          lb.photos.length > 1
            ? `<button type="button" class="lightbox-nav prev" data-lightbox-step="-1" title="Предыдущее фото">${icons.back}</button>
               <button type="button" class="lightbox-nav next" data-lightbox-step="1" style="transform:translateY(-50%) rotate(180deg);" title="Следующее фото">${icons.back}</button>`
            : ''
        }
      </div>

      ${
        lb.photos.length > 1
          ? `<div class="lightbox-thumbs">
               ${lb.photos
                 .map(
                   (u, i) => `
                 <button type="button" class="lightbox-thumb ${i === idx ? 'active' : ''}" data-lightbox-index="${i}">
                   <img src="${safeUrl(u)}" alt="" />
                 </button>`
                 )
                 .join('')}
             </div>`
          : '<div></div>'
      }
    </div>
  `;
}
