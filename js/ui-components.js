import {
  escapeHtml,
  safeUrl,
  formatPrice,
  relativeTime,
  shortTime,
  isOnlineRecently,
  renderRichCaption,
  MessagePayload,
  parseListingSpecs,
} from './config.js?v=16';

export const LS_MARK_SVG = `
<svg class="brand-mark" viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <rect x="2" y="2" width="60" height="60" rx="16" stroke="currentColor" stroke-width="2.6"/>
  <path d="M17.5 20V43.5H30" stroke="currentColor" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="miter"/>
  <path d="M46.5 24.5C46.5 21.6 43.8 20 39.8 20C35.9 20 33.2 21.8 33.2 25.1C33.2 28.4 35.8 29.7 40.1 30.8C44.5 31.9 47 33.5 47 37.3C47 41.2 43.9 43.8 39.3 43.8C35 43.8 32.3 41.8 31.8 38.8" stroke="currentColor" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="round"/>
</svg>`;

export const icons = {
  club: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6.5" width="16" height="14" rx="2.5"/><path d="M7.5 3.5h9"/><path d="m12 10.3 1.1 2.1 2.1 1.1-2.1 1.1L12 16.7l-1.1-2.1-2.1-1.1 2.1-1.1L12 10.3Z"/></svg>`,
  market: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>`,
  chat: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9A2.5 2.5 0 0 1 17.5 17H9l-4.5 3.5V5.5Z"/></svg>`,
  profile: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>`,
  plus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  search: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
  heart: (filled = false) =>
    filled
      ? `<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M12 21.35 10.55 20.03C5.4 15.36 2 12.27 2 8.5 2 5.41 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.08C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.41 22 8.5c0 3.77-3.4 6.86-8.55 11.54L12 21.35Z"/></svg>`
      : `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5S3.5 15.2 3.5 8.9A4.9 4.9 0 0 1 8.4 4c1.6 0 2.9.8 3.6 2a4.1 4.1 0 0 1 3.6-2 4.9 4.9 0 0 1 4.9 4.9c0 6.3-8.5 11.6-8.5 11.6Z"/></svg>`,
  comment: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6A8.4 8.4 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8Z"/></svg>`,
  repost: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>`,
  verified: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-label="Проверенный"><path d="M12 2 14.9 3.9 18.4 3.8 19.6 7.1 22.3 9.3 21.3 12.7 22.3 16 19.6 18.2 18.4 21.5 14.9 21.4 12 23.3 9.1 21.4 5.6 21.5 4.4 18.2 1.7 16 2.7 12.7 1.7 9.3 4.4 7.1 5.6 3.8 9.1 3.9 12 2Zm-1.2 13.7 5.7-5.7-1.4-1.4-4.3 4.3-2-2-1.4 1.4 3.4 3.4Z"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/></svg>`,
  users: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  close: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  back: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
  send: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>`,
  image: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-4.5-4.5L7 20"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5 10.5a7 7 0 0 0 14 0M12 17.5V21m-3.5 0h7"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14"/></svg>`,
  edit: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  bell: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  share: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z"/></svg>`,
  phoneOff: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-3.4-2.55M6.1 10.6a19.5 19.5 0 0 1-3.98-6.42A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`,
  micOff: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7 7 0 0 0 19 10.5M5 10.5a7 7 0 0 0 12 4.9M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V5.5a3 3 0 0 0-5.94-.6M12 17.5V21m-3.5 0h7"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2.2" fill="var(--surface)"/><circle cx="15" cy="17" r="2.2" fill="var(--surface)"/></svg>`,
  play: `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M7.5 5.25v13.5L18.75 12 7.5 5.25Z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>`,
  tag: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z"/><circle cx="7" cy="7" r="1.4" fill="currentColor"/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
  zoom: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
  volume: `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  volumeOff: `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
  minimize: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 14 6 6m0 0v-5m0 5H5M20 10l-6-6m0 0v5m0-5h5"/></svg>`,
};

export function renderAvatar(profile, size = 40) {
  const name = profile?.display_name || profile?.username || '?';
  const letter = escapeHtml(name.trim().slice(0, 1) || '?');
  const url = safeUrl(profile?.avatar_url);
  const fs = Math.max(12, Math.round(size * 0.4));
  return `
    <span class="avatar" style="width:${size}px;height:${size}px;font-size:${fs}px;">
      ${url ? `<img src="${url}" alt="${escapeHtml(name)}" loading="lazy" />` : letter}
    </span>
  `;
}

export function renderTrustPill(profile, reviewStat = null) {
  if (!profile) return '';
  if (reviewStat && reviewStat.count === 0) {
    return `<span class="trust-pill neutral" title="Отзывов пока нет — рейтинг появится после первых сделок">? Новый</span>`;
  }
  const hasReal = reviewStat && reviewStat.count > 0 && reviewStat.avg != null;
  if (!hasReal && (profile.rating == null || Number(profile.rating) <= 0)) {
    return `<span class="trust-pill neutral" title="Отзывов пока нет">? Новый</span>`;
  }
  const r = hasReal ? Number(reviewStat.avg) : Number(profile.rating);
  const cls = r < 3.5 ? 'risk' : '';
  const prefix = r < 2.5 ? '⚠️ ' : '★ ';
  return `<span class="trust-pill ${cls}">${prefix}${r.toFixed(1)}</span>`;
}

export function renderListingCard(listing, isFav = false) {
  const photos = Array.isArray(listing.photos) ? listing.photos : [];
  const thumb = safeUrl(photos[0]);
  const parsed = parseListingSpecs(listing);
  const specBadge = parsed.subcat || (parsed.specs[0] ? parsed.specs[0].value : '');
  let statusBadge = '';
  if (listing.status === 'reserved') {
    statusBadge = `<span class="badge badge-reserved">Бронь</span>`;
  } else if (listing.status === 'sold') {
    statusBadge = `<span class="badge badge-sold">Продано</span>`;
  } else if (listing.is_promoted) {
    statusBadge = `<span class="badge badge-glass">TOP</span>`;
  }

  return `
    <article class="listing-card" data-open-listing="${escapeHtml(listing.id)}">
      <div class="listing-media">
        ${
          thumb
            ? `<img src="${thumb}" alt="${escapeHtml(listing.title)}" loading="lazy" />`
            : `<div class="listing-placeholder">${icons.image}<span>${escapeHtml(listing.category)}</span></div>`
        }
        <div class="listing-badges-top">
          <div>${statusBadge}</div>
          <button
            type="button"
            class="fav-float-btn ${isFav ? 'active' : ''}"
            data-toggle-fav="${escapeHtml(listing.id)}"
            title="${isFav ? 'Убрать из избранного' : 'В избранное'}"
          >
            ${icons.heart(isFav)}
          </button>
        </div>
      </div>
      <div class="listing-body">
        <div class="listing-price">${formatPrice(listing.price)}</div>
        <div class="listing-title">${escapeHtml(listing.title)}</div>
        ${specBadge ? `<div class="listing-spec-line">${escapeHtml(specBadge)}</div>` : ''}
        <div class="listing-meta">
          <span>${escapeHtml(listing.city || 'Город не указан')}</span>
          <span>${escapeHtml(listing.category)}</span>
        </div>
      </div>
    </article>
  `;
}

export function renderPostCard(post, author, attachedListing, state) {
  const photos = [...new Set([...(Array.isArray(post.photos) ? post.photos : []), post.photo_url].filter(Boolean))];
  const slideIdx = Math.min(state.postSlides[post.id] || 0, Math.max(0, photos.length - 1));
  const currentImg = safeUrl(photos[slideIdx]);

  const liked = state.postLikeIds.has(post.id);
  const reposted = state.postRepostIds.has(post.id);
  const likesCount = state.postLikesCounts[post.id] ?? post.likes_count ?? 0;
  const viewsCount = state.postViewsCounts[post.id] ?? post.views_count ?? 0;
  const commentsCount = state.postCommentsCounts[post.id] ?? 0;
  const isOwner = state.user && post.user_id === state.user.id;
  const displayName = author?.display_name || author?.username || 'Продавец';
  const highlightedCls = state.highlightedPostId === post.id ? 'highlighted' : '';

  return `
    <article class="post-card ${highlightedCls}" data-post-id="${escapeHtml(post.id)}">
      <div class="post-head">
        <button type="button" class="post-author" data-open-profile="${escapeHtml(post.user_id)}">
          ${renderAvatar(author, 40)}
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <strong style="font-size:14.5px;">${escapeHtml(displayName)}</strong>
              ${author?.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
              ${author && author.rating < 3.5 ? renderTrustPill(author) : ''}
              ${isOnlineRecently(author?.last_seen_at, author?.show_online_status) ? `<span style="width:7px;height:7px;border-radius:50%;background:var(--ok);display:inline-block;" title="В сети"></span>` : ''}
            </div>
            <div style="font-size:12px;color:var(--text-3);">@${escapeHtml(author?.username || 'user')} · ${relativeTime(post.created_at)}</div>
          </div>
        </button>

        ${
          isOwner
            ? `<div style="display:flex;gap:6px;">
                <button type="button" class="icon-btn" style="width:32px;height:32px;" data-edit-post="${escapeHtml(post.id)}" title="Редактировать">${icons.edit}</button>
                <button type="button" class="icon-btn" style="width:32px;height:32px;color:var(--danger);" data-delete-post="${escapeHtml(post.id)}" title="Удалить">${icons.trash}</button>
              </div>`
            : state.isAdmin
            ? `<button type="button" class="icon-btn" style="width:32px;height:32px;color:var(--danger);" data-delete-post="${escapeHtml(post.id)}" title="Удалить (модерация)">${icons.trash}</button>`
            : ''
        }
      </div>

      ${post.caption ? `<p class="post-caption">${renderRichCaption(post.caption)}</p>` : ''}

      ${
        photos.length
          ? `<div class="post-carousel">
              <img class="post-carousel-img" src="${currentImg}" alt="Фото поста" loading="lazy" data-open-post-lightbox="${escapeHtml(post.id)}" />
              ${
                photos.length > 1
                  ? `<button type="button" class="carousel-nav prev" data-slide-prev="${escapeHtml(post.id)}">${icons.back}</button>
                     <button type="button" class="carousel-nav next" data-slide-next="${escapeHtml(post.id)}" style="transform:translateY(-50%) rotate(180deg);">${icons.back}</button>
                     <div class="carousel-dots">
                       ${photos.map((_, idx) => `<span class="carousel-dot ${idx === slideIdx ? 'active' : ''}"></span>`).join('')}
                     </div>`
                  : ''
              }
            </div>`
          : ''
      }

      ${
        attachedListing
          ? `<button type="button" class="attached-lot" data-open-listing="${escapeHtml(attachedListing.id)}">
              ${
                safeUrl(attachedListing.photos?.[0])
                  ? `<img src="${safeUrl(attachedListing.photos[0])}" alt="${escapeHtml(attachedListing.title)}" />`
                  : `<span class="avatar" style="width:52px;height:52px;border-radius:8px;">${icons.image}</span>`
              }
              <div style="min-width:0;flex:1;">
                <div style="font-size:11.5px;color:var(--text-3);">Прикреплённый лот</div>
                <div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(attachedListing.title)}</div>
                <div style="font-size:13.5px;font-weight:700;">${formatPrice(attachedListing.price)}</div>
              </div>
              <span class="btn btn-secondary btn-sm">Открыть</span>
            </button>`
          : ''
      }

      <div class="post-actions">
        <button type="button" class="action-stat ${liked ? 'liked' : ''}" data-like-post="${escapeHtml(post.id)}">
          ${icons.heart(liked)}
          <span>${likesCount}</span>
        </button>
        <button type="button" class="action-stat" data-comment-post="${escapeHtml(post.id)}">
          ${icons.comment}
          <span>${commentsCount}</span>
        </button>
        <button type="button" class="action-stat ${reposted ? 'reposted' : ''}" data-repost-post="${escapeHtml(post.id)}">
          ${icons.repost}
          <span>${reposted ? 'В профиле' : 'Репост'}</span>
        </button>
        <button type="button" class="action-stat" data-share-post="${escapeHtml(post.id)}" title="Поделиться постом">
          ${icons.share}
        </button>
        <span class="action-stat" style="margin-left:auto;cursor:default;">
          ${icons.eye}
          <span>${viewsCount}</span>
        </span>
      </div>
    </article>
  `;
}

function buildVoiceBars(seedStr) {
  let hash = 2166136261;
  const s = String(seedStr || 'voice');
  for (let i = 0; i < s.length; i += 1) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars = [];
  for (let i = 0; i < 24; i += 1) {
    hash = Math.imul(hash ^ (i + 7), 2246822519) >>> 0;
    const h = 28 + (hash % 68);
    bars.push(`<span class="tg-bar" style="height:${h}%;" data-bar-idx="${i}"></span>`);
  }
  return bars.join('');
}

function formatAudioClock(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function renderMessageBubble(msg, isOut, offerStatuses) {
  let content = '';
  if (msg.voice_url && safeUrl(msg.voice_url)) {
    const idAttr = escapeHtml(msg.id);
    const durStr = formatAudioClock(msg.voice_duration || 0);
    content = `
      <div class="tg-voice" data-tg-voice="${idAttr}">
        <button type="button" class="tg-play-btn" id="tg-play-${idAttr}" data-voice-toggle="${idAttr}" aria-label="Воспроизвести">${icons.play}</button>
        <div class="tg-voice-body">
          <div class="tg-wave" id="tg-wave-${idAttr}" data-voice-seek="${idAttr}">
            ${buildVoiceBars(msg.id)}
          </div>
          <div class="tg-voice-meta">
            <span id="tg-voice-time-${idAttr}" data-total-sec="${Math.max(0, Math.round(Number(msg.voice_duration || 0)))}">${durStr}</span>
            <button type="button" class="tg-speed-btn" id="tg-speed-${idAttr}" data-voice-speed="${idAttr}">1×</button>
          </div>
        </div>
        <audio id="tg-audio-${idAttr}" preload="metadata" playsinline src="${safeUrl(msg.voice_url)}"></audio>
      </div>
    `;
  } else {
    const p = MessagePayload.parse(msg.text);
    switch (p.type) {
      case 'photo':
        content = safeUrl(p.url)
          ? `<img class="msg-photo" src="${safeUrl(p.url)}" alt="Фото" loading="lazy" />`
          : `<span>📷 Фото</span>`;
        break;
      case 'listing':
        content = `
          <div class="msg-payload-card" data-open-listing="${escapeHtml(p.id)}" style="cursor:pointer;">
            <div style="font-size:11px;opacity:.75;text-transform:uppercase;letter-spacing:.04em;">Лот маркета</div>
            <div style="display:flex;align-items:center;gap:10px;">
              ${safeUrl(p.photoURL) ? `<img src="${safeUrl(p.photoURL)}" style="width:44px;height:44px;border-radius:8px;object-fit:cover;" alt="" />` : ''}
              <div>
                <div style="font-weight:600;font-size:14px;">${escapeHtml(p.title)}</div>
                <div style="font-weight:700;font-size:13.5px;">${formatPrice(p.price)}</div>
              </div>
            </div>
          </div>
        `;
        break;
      case 'offer': {
        const status = offerStatuses[p.offerId];
        content = `
          <div class="msg-payload-card">
            <div style="font-size:11px;opacity:.78;font-weight:600;">💎 ПРЕДЛОЖЕНИЕ ЦЕНЫ</div>
            <div style="font-size:18px;font-weight:700;">${formatPrice(p.price)}</div>
            ${p.note ? `<div style="font-size:13px;opacity:.85;">${escapeHtml(p.note)}</div>` : ''}
            ${
              status
                ? `<div style="font-size:12px;font-weight:600;opacity:.9;">${status === 'accepted' ? '✓ Предложение принято' : '✕ Предложение отклонено'}</div>`
                : !isOut
                ? `<div style="display:flex;gap:8px;margin-top:4px;">
                     <button type="button" class="btn btn-primary btn-sm" data-offer-reply="accepted" data-offer-id="${escapeHtml(p.offerId)}" data-offer-price="${p.price}">Принять</button>
                     <button type="button" class="btn btn-secondary btn-sm" data-offer-reply="declined" data-offer-id="${escapeHtml(p.offerId)}" data-offer-price="${p.price}">Отклонить</button>
                   </div>`
                : ''
            }
          </div>
        `;
        break;
      }
      case 'offerStatus':
        content = `<span>${p.status === 'accepted' ? '✓ Принято предложение' : '✕ Отклонено предложение'} <strong>${formatPrice(p.price)}</strong></span>`;
        break;
      case 'escrow':
        content = `
          <div class="msg-payload-card">
            <div style="font-size:11px;opacity:.7;font-weight:600;">ЗАПРОС НА СДЕЛКУ</div>
            <div style="font-size:15px;font-weight:700;">${formatPrice(p.price)}</div>
            <div style="font-size:13px;opacity:.85;">${escapeHtml(p.note || 'Архивное предложение')}</div>
          </div>
        `;
        break;
      case 'call': {
        const d = Math.max(0, Math.round(Number(p.duration) || 0));
        const clock = `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`;
        const isMiss = p.status === 'declined' || (p.status === 'missed') || (d === 0 && p.status !== 'active');
        const title = p.status === 'declined' ? 'Звонок отклонён' : d > 0 ? 'Аудиозвонок завершён' : 'Пропущенный звонок';
        const sub = d > 0 ? `Длительность ${clock}` : p.status === 'declined' ? 'Собеседник не ответил' : 'Вызов не состоялся';
        content = `
          <div style="display:flex;align-items:center;gap:10px;min-width:190px;padding:2px 0;">
            <span style="width:34px;height:34px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:${isMiss ? 'var(--coral-soft)' : 'var(--ok-soft)'};color:${isMiss ? 'var(--coral)' : 'var(--ok)'};flex-shrink:0;">
              ${isMiss ? icons.phoneOff : icons.phone}
            </span>
            <div style="min-width:0;">
              <div style="font-weight:600;font-size:13.5px;">${title}</div>
              <div style="font-size:11.5px;opacity:.72;">${sub}</div>
            </div>
          </div>
        `;
        break;
      }
      case 'location':
        content = `
          <a href="https://maps.google.com/?q=${encodeURIComponent(`${p.lat},${p.lon}`)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">
            📍 ${escapeHtml(p.title)}
          </a>
        `;
        break;
      case 'dealDone':
        content = `
          <div class="msg-payload-card" style="gap:6px;">
            <div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:13.5px;color:${isOut ? 'inherit' : 'var(--ok)'};">
              <span>✓ Сделка проведена</span>
            </div>
            ${p.note ? `<div style="font-size:13px;opacity:.88;">${escapeHtml(p.note)}</div>` : ''}
            ${
              !isOut
                ? `<button type="button" class="btn btn-secondary btn-sm" style="margin-top:2px;color:var(--text);background:var(--surface);" data-open-review="${escapeHtml(msg.sender_id)}">★ Оставить отзыв</button>`
                : `<div style="font-size:11.5px;opacity:.75;">Покупатель теперь может оценить сделку</div>`
            }
          </div>
        `;
        break;
      case 'reply':
        content = `
          <div style="border-left:2px solid currentColor;padding-left:8px;margin-bottom:5px;opacity:.75;font-size:12px;">
            <strong>${escapeHtml(p.author)}</strong>: ${escapeHtml(p.snippet)}
          </div>
          <div>${escapeHtml(p.body)}</div>
        `;
        break;
      case 'forwarded':
        content = `
          <div style="font-size:11.5px;opacity:.75;margin-bottom:4px;">↪︎ Переслано от @${escapeHtml(p.from)}</div>
          <div>${escapeHtml(p.body)}</div>
        `;
        break;
      default:
        content = `<span>${escapeHtml(p.text).replaceAll('\n', '<br />')}</span>`;
    }
  }

  return `
    <div class="msg-row ${isOut ? 'out' : 'in'}">
      <div class="msg-bubble">${content}</div>
      <div class="msg-time">
        ${shortTime(msg.created_at)}${isOut ? (msg.is_read ? ' · ✓✓' : ' · ✓') : ''}
         · <button type="button" style="font-size:11px;color:var(--text-3);text-decoration:underline;" data-reply-msg="${escapeHtml(msg.id)}">Ответить</button>
        ${
          isOut
            ? ` · <button type="button" style="font-size:11px;color:var(--text-3);text-decoration:underline;" data-del-msg="${escapeHtml(msg.id)}">Удалить</button>`
            : ''
        }
      </div>
    </div>
  `;
}
