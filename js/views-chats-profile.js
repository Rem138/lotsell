import {
  POSTABLE_CATEGORIES,
  CATEGORY_SPECS,
  RUSSIAN_CITIES,
  getGroupsForCategory,
  getSubcatsForGroup,
  parseListingSpecs,
  verifyAutoIdentifiers,
  loadPrefs,
  escapeHtml,
  safeUrl,
  formatPrice,
  relativeTime,
  formatLastSeen,
  MessagePayload,
} from './config.js?v=15';
import {
  LS_MARK_SVG,
  icons,
  renderAvatar,
  renderTrustPill,
  renderListingCard,
  renderPostCard,
  renderMessageBubble,
} from './ui-components.js?v=15';

export function renderChatsView(state) {
  if (!state.user) {
    return `
      <div class="empty-box" style="max-width:480px;margin:40px auto;">
        <div style="font-size:18px;font-weight:700;color:var(--text);margin-bottom:8px;">Войдите, чтобы открыть чаты</div>
        <div style="font-size:14px;margin-bottom:18px;">Переписка, голосовые сообщения, фото и торг в реальном времени.</div>
        <button type="button" class="btn btn-primary" data-open-auth="login">Войти в LotSell</button>
      </div>
    `;
  }

  const f = state.chatFolder;
  const q = state.chatSearch.trim().toLowerCase();
  const filtered = state.chatItems.filter((item) => {
    if (f === 'unread' && item.unread <= 0) return false;
    if (f === 'deals' && !MessagePayload.isDeal(item.chat.last_message)) return false;
    if (q) {
      const name = (item.peer.display_name || item.peer.username || '').toLowerCase();
      const uname = (item.peer.username || '').toLowerCase();
      const prev = MessagePayload.preview(item.chat.last_message).toLowerCase();
      if (!name.includes(q) && !uname.includes(q) && !prev.includes(q)) return false;
    }
    return true;
  });

  const activeChat = state.activeChat;
  const offerStatuses = {};
  for (const m of state.chatMessages) {
    const p = MessagePayload.parse(m.text);
    if (p.type === 'offerStatus' && p.offerId) offerStatuses[p.offerId] = p.status;
  }

  return `
    <div class="chats-shell ${activeChat ? 'thread-open' : ''}">
      <div class="chats-list-pane">
        <div class="chats-pane-head">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:16px;letter-spacing:-0.02em;">Сообщения</strong>
            <button type="button" class="btn btn-secondary btn-sm" data-open-people="1">${icons.plus} Написать</button>
          </div>
          <input class="search-input" style="height:34px;padding:0 12px;" type="text" placeholder="Поиск по диалогам…" value="${escapeHtml(state.chatSearch)}" data-chat-search="1" />
          <div class="chips-row" style="padding-bottom:0;">
            <button type="button" class="chip ${f === 'all' ? 'active' : ''}" style="height:28px;font-size:12px;" data-chat-folder="all">Все</button>
            <button type="button" class="chip ${f === 'unread' ? 'active' : ''}" style="height:28px;font-size:12px;" data-chat-folder="unread">Непрочитанные</button>
            <button type="button" class="chip ${f === 'deals' ? 'active' : ''}" style="height:28px;font-size:12px;" data-chat-folder="deals">Сделки</button>
          </div>
        </div>

        <div class="chats-scroll">
          ${
            state.loadingChats
              ? `<div style="padding:16px;display:flex;flex-direction:column;gap:10px;">
                   ${Array.from({ length: 5 }).map(() => `<div class="skeleton" style="height:56px;"></div>`).join('')}
                 </div>`
              : filtered.length
              ? filtered
                  .map((item) => {
                    const isActive = activeChat && activeChat.chat.id === item.chat.id;
                    const peer = item.peer;
                    return `
                    <button type="button" class="chat-row ${isActive ? 'active' : ''}" data-open-chat="${escapeHtml(item.chat.id)}">
                      ${renderAvatar(peer, 46)}
                      <div class="chat-row-main">
                        <div class="chat-row-top">
                          <span style="display:flex;align-items:center;gap:4px;font-weight:600;font-size:14.5px;min-width:0;">
                            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(peer.display_name || peer.username)}</span>
                            ${peer.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
                          </span>
                          <span style="font-size:11.5px;color:var(--text-3);">${escapeHtml(item.chat.last_message_at ? relativeTime(item.chat.last_message_at) : '')}</span>
                        </div>
                        <div class="chat-row-bottom">
                          <span class="chat-preview">${escapeHtml(MessagePayload.preview(item.chat.last_message))}</span>
                          ${item.unread > 0 ? `<span class="nav-badge" style="min-width:18px;height:18px;">${item.unread}</span>` : ''}
                        </div>
                      </div>
                    </button>`;
                  })
                  .join('')
              : `<div style="padding:36px 20px;text-align:center;color:var(--text-3);font-size:13.5px;">
                   Диалогов пока нет. Нажмите «Написать» выше или напишите продавцу из карточки товара.
                 </div>`
          }
        </div>
      </div>

      <div class="chat-thread-pane">
        ${
          activeChat
            ? `
          <div class="chat-thread-head">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
              <button type="button" class="icon-btn chat-back-btn" style="width:34px;height:34px;flex-shrink:0;" data-close-chat="1">${icons.back}</button>
              <button type="button" style="display:flex;align-items:center;gap:9px;text-align:left;min-width:0;flex:1;" data-open-profile="${escapeHtml(activeChat.peer.id)}">
                ${renderAvatar(activeChat.peer, 36)}
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;gap:5px;font-weight:600;min-width:0;">
                    <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(activeChat.peer.display_name || activeChat.peer.username)}</span>
                    ${activeChat.peer.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
                    ${renderTrustPill(activeChat.peer)}
                  </div>
                  <div style="font-size:12px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    @${escapeHtml(activeChat.peer.username)}${(() => {
                      const seen = formatLastSeen(activeChat.peer.last_seen_at, activeChat.peer.show_online_status);
                      return seen ? ` · <span style="${seen === 'в сети' ? 'color:var(--ok);font-weight:600;' : ''}">${escapeHtml(seen)}</span>` : '';
                    })()}
                  </div>
                </div>
              </button>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
              <button type="button" class="btn btn-secondary btn-sm" data-confirm-deal-chat="1" title="Подтвердить сделку, чтобы покупатель мог оставить отзыв">✓ Сделка</button>
              <button type="button" class="icon-btn" style="width:34px;height:34px;" data-start-call="${escapeHtml(activeChat.peer.id)}" title="Аудиозвонок">${icons.phone}</button>
              <button type="button" class="btn btn-secondary btn-sm" data-open-profile="${escapeHtml(activeChat.peer.id)}">Профиль</button>
            </div>
          </div>

          <div class="messages-scroll" id="messages-scroll">
            ${
              state.chatMessages.length
                ? state.chatMessages.map((m) => renderMessageBubble(m, m.sender_id === state.user.id, offerStatuses)).join('')
                : `<div style="margin:auto;text-align:center;color:var(--text-3);font-size:13.5px;">Начните диалог с @${escapeHtml(activeChat.peer.username)}</div>`
            }
          </div>

          ${
            state.chatReplyTo
              ? `<div class="reply-bar">
                   <div class="reply-bar-quote">
                     <div style="font-weight:600;">Ответ @${escapeHtml(state.chatReplyTo.author)}</div>
                     <div style="color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(state.chatReplyTo.snippet)}</div>
                   </div>
                   <button type="button" class="icon-btn" style="width:28px;height:28px;" data-cancel-reply="1">${icons.close}</button>
                 </div>`
              : ''
          }

          ${
            state.voiceRecording?.active
              ? `<div class="voice-rec-bar">
                   <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                     <span class="rec-dot"></span>
                     <strong style="font-variant-numeric:tabular-nums;" id="voice-rec-timer">0:${String(state.voiceRecording.seconds || 0).padStart(2, '0')}</strong>
                     <span class="tg-rec-eq" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></span>
                   </div>
                   <div style="display:flex;gap:8px;align-items:center;">
                     <button type="button" class="btn btn-secondary btn-sm" data-voice-cancel="1">Отмена</button>
                     <button type="button" class="composer-action-btn send" data-voice-stop="1" title="Отправить голосовое">${icons.send}</button>
                   </div>
                 </div>`
              : `<form class="chat-composer" data-send-message="1">
                   <label class="icon-btn" title="Отправить фото" style="cursor:pointer;">
                     ${icons.image}
                     <input type="file" accept="image/*" hidden data-send-chat-photo="1" />
                   </label>
                   <textarea class="composer-input" name="text" rows="1" placeholder="Сообщение…" data-composer-input="1"></textarea>
                   <button type="button" id="chat-action-btn" class="composer-action-btn mic" data-voice-start="1" title="Записать голосовое">
                     ${icons.mic}
                   </button>
                 </form>`
          }`
            : `
          <div style="margin:auto;text-align:center;padding:30px;color:var(--text-3);">
            <div style="width:48px;height:48px;margin:0 auto 12px;opacity:.4;">${LS_MARK_SVG}</div>
            <div style="font-weight:600;color:var(--text);margin-bottom:4px;">Выберите диалог</div>
            <div style="font-size:13.5px;">Или найдите собеседника по нику</div>
          </div>`
        }
      </div>
    </div>
  `;
}

export function renderProfileView(state) {
  const pv = state.profileView;
  const targetId = pv?.profile?.id || state.user?.id;

  if (!targetId) {
    return `
      <div class="empty-box" style="max-width:480px;margin:40px auto;">
        <div style="width:46px;height:46px;margin:0 auto 14px;">${LS_MARK_SVG}</div>
        <div style="font-size:18px;font-weight:700;color:var(--text);margin-bottom:8px;">Личный кабинет LotSell</div>
        <div style="font-size:14px;margin-bottom:18px;">Войдите или создайте аккаунт, чтобы размещать объявления, вести шоурум и общаться в чатах.</div>
        <div style="display:flex;gap:10px;justify-content:center;">
          <button type="button" class="btn btn-primary" data-open-auth="login">Войти</button>
          <button type="button" class="btn btn-secondary" data-open-auth="register">Регистрация</button>
        </div>
      </div>
    `;
  }

  if (state.loadingProfile || !pv?.profile) {
    return `<div class="skeleton" style="height:260px;margin-bottom:18px;"></div><div class="skeleton" style="height:320px;"></div>`;
  }

  const p = pv.profile;
  const isMe = Boolean(state.user && state.user.id === p.id);
  const tab = state.profileTab;
  const revCount = pv.reviews.length;
  const avgRating = revCount ? pv.reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0) / revCount : null;
  const revStat = { count: revCount, avg: avgRating };
  const effectiveRealRating = revCount ? avgRating : null;

  return `
    ${
      pv.fromOther
        ? `<div style="margin-bottom:12px;">
             <button type="button" class="btn btn-secondary btn-sm" data-back-my-profile="1">${icons.back} Назад</button>
           </div>`
        : ''
    }

    <section class="profile-header-card">
      <div class="profile-top">
        <div style="display:flex;align-items:center;gap:16px;min-width:0;">
          ${renderAvatar(p, 76)}
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
              <h2 style="margin:0;font-size:21px;font-weight:700;letter-spacing:-0.025em;">${escapeHtml(p.display_name || p.username)}</h2>
              ${p.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
              ${renderTrustPill(p, revStat)}
            </div>
            <div style="font-size:13.5px;color:var(--text-3);margin-top:2px;">
              @${escapeHtml(p.username)}
              ${p.seller_role ? ` · ${escapeHtml(p.seller_role)}` : ''}
              ${p.city ? ` · ${escapeHtml(p.city)}` : ''}
              ${(() => {
                const seen = formatLastSeen(p.last_seen_at, p.show_online_status);
                return seen ? ` · <span style="${seen === 'в сети' ? 'color:var(--ok);font-weight:600;' : ''}">${escapeHtml(seen)}</span>` : '';
              })()}
            </div>
            ${p.bio ? `<p style="margin:10px 0 0;font-size:14px;color:var(--text-2);max-width:60ch;white-space:pre-wrap;">${escapeHtml(p.bio)}</p>` : ''}
            <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:8px;font-size:12.5px;color:var(--text-3);">
              ${p.response_note ? `<span>⏱ ${escapeHtml(p.response_note)}</span>` : ''}
              ${p.website ? `<span>🔗 ${escapeHtml(p.website)}</span>` : ''}
            </div>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button type="button" class="icon-btn" data-share-profile="${escapeHtml(p.username)}" title="Поделиться профилем">${icons.share}</button>
          ${
            isMe
              ? `<button type="button" class="btn btn-secondary" data-go-tab="my-listings">${icons.tag} Мои лоты</button>
                 <button type="button" class="btn btn-secondary" data-open-edit-profile="1">${icons.edit} Профиль</button>
                 <button type="button" class="btn btn-secondary" data-open-settings="1">${icons.settings} Настройки</button>
                 ${
                   !p.verified
                     ? `<button type="button" class="btn btn-secondary" data-open-verify-req="1">${icons.verified} Верификация</button>`
                     : ''
                 }
                 ${
                   state.isAdmin
                     ? `<button type="button" class="btn btn-primary" data-open-admin="1">${icons.shield} Админка</button>`
                     : ''
                 }
                 <button type="button" class="btn btn-danger" data-sign-out="1">Выйти</button>`
              : `<button type="button" class="btn ${pv.followInfo.isFollowing ? 'btn-secondary' : 'btn-primary'}" data-toggle-follow="${escapeHtml(p.id)}">
                   ${pv.followInfo.isFollowing ? 'Вы подписаны' : pv.followInfo.isRequested ? 'Запрос отправлен' : 'Подписаться'}
                 </button>
                 <button type="button" class="btn btn-secondary" data-message-user="${escapeHtml(p.id)}">Написать</button>
                 <button type="button" class="btn btn-secondary" data-start-call="${escapeHtml(p.id)}" title="Аудиозвонок">${icons.phone}</button>
                 <button type="button" class="btn btn-secondary" data-open-review="${escapeHtml(p.id)}">★ Отзыв</button>`
          }
        </div>
      </div>

      ${
        state.isAdmin && !isMe
          ? `<div class="admin-bar">
               <span style="font-size:12px;font-weight:600;color:var(--text-2);">Админ-панель:</span>
               <button type="button" class="btn btn-secondary btn-sm" data-admin-verify="${escapeHtml(p.id)}" data-next="${p.verified ? '0' : '1'}">
                 ${p.verified ? 'Снять галочку ✓' : 'Выдать галочку ✓'}
               </button>
               <button type="button" class="btn btn-secondary btn-sm" data-open-admin="1">Заявки и жалобы</button>
             </div>`
          : ''
      }

      ${
        effectiveRealRating !== null && effectiveRealRating < 3.5
          ? `<div style="margin-top:14px;padding:10px 14px;border-radius:12px;background:var(--coral-soft);color:var(--coral);border:1px solid rgba(255,90,95,0.28);font-size:13px;font-weight:600;">
               ⚠️ Рейтинг ниже 3.5 (${effectiveRealRating.toFixed(1)}). Покупайте у этого продавца только с личной проверкой товара и без предоплаты.
             </div>`
          : ''
      }

      <div class="profile-stats">
        <div class="stat-box"><strong>${pv.listings.length}</strong><span>объявлений</span></div>
        <div class="stat-box"><strong>${pv.posts.length}</strong><span>постов</span></div>
        <div class="stat-box"><strong>${pv.followInfo.followersCount}</strong><span>подписчиков</span></div>
        <div class="stat-box"><strong>${pv.followInfo.followingCount}</strong><span>подписок</span></div>
        <div class="stat-box"><strong style="${effectiveRealRating !== null && effectiveRealRating < 3.5 ? 'color:var(--coral);' : ''}">${effectiveRealRating !== null ? effectiveRealRating.toFixed(1) : '?'}</strong><span>рейтинг (${revCount})</span></div>
      </div>
    </section>

    <div class="chips-row" style="margin-bottom:16px;">
      <button type="button" class="chip ${tab === 'listings' ? 'active' : ''}" data-profile-tab="listings">Объявления (${pv.listings.length})</button>
      <button type="button" class="chip ${tab === 'posts' ? 'active' : ''}" data-profile-tab="posts">Посты (${pv.posts.length})</button>
      <button type="button" class="chip ${tab === 'reposts' ? 'active' : ''}" data-profile-tab="reposts">Репосты (${pv.reposts.length})</button>
      <button type="button" class="chip ${tab === 'reviews' ? 'active' : ''}" data-profile-tab="reviews">Отзывы (${pv.reviews.length})</button>
      ${isMe ? `<button type="button" class="chip ${tab === 'favorites' ? 'active' : ''}" data-profile-tab="favorites">Избранное (${pv.favorites.length})</button>` : ''}
    </div>

    ${renderProfileTabContent(state, pv, tab, isMe)}
  `;
}

function renderProfileTabContent(state, pv, tab, isMe) {
  if (tab === 'listings') {
    if (!pv.listings.length) return `<div class="empty-box">Объявлений пока нет</div>`;
    return `<div class="market-grid">${pv.listings.map((l) => renderListingCard(l, state.favoriteIds.has(l.id))).join('')}</div>`;
  }
  if (tab === 'favorites' && isMe) {
    if (!pv.favorites.length) return `<div class="empty-box">Вы ещё не добавили объявления в избранное</div>`;
    return `<div class="market-grid">${pv.favorites.map((l) => renderListingCard(l, true)).join('')}</div>`;
  }
  if (tab === 'posts') {
    if (!pv.posts.length) return `<div class="empty-box">Постов пока нет</div>`;
    return `<div class="post-list" style="max-width:680px;">${pv.posts
      .map((post) =>
        renderPostCard(
          post,
          pv.profile,
          post.attached_listing_id ? state.attachedListingsMap[post.attached_listing_id] : null,
          state
        )
      )
      .join('')}</div>`;
  }
  if (tab === 'reposts') {
    if (!pv.reposts.length) return `<div class="empty-box">Репостов пока нет</div>`;
    const listings = pv.reposts.filter((x) => x.kind === 'listing').map((x) => x.listing);
    const posts = pv.reposts.filter((x) => x.kind === 'post').map((x) => x.post);
    return `
      ${listings.length ? `<div class="market-grid" style="margin-bottom:18px;">${listings.map((l) => renderListingCard(l, state.favoriteIds.has(l.id))).join('')}</div>` : ''}
      ${posts.length ? `<div class="post-list" style="max-width:680px;">${posts.map((p) => renderPostCard(p, state.profiles[p.user_id], p.attached_listing_id ? state.attachedListingsMap[p.attached_listing_id] : null, state)).join('')}</div>` : ''}
    `;
  }
  if (tab === 'reviews') {
    if (!pv.reviews.length) return `<div class="empty-box">Отзывов пока нет</div>`;
    return `
      <div style="display:flex;flex-direction:column;gap:12px;max-width:680px;">
        ${pv.reviews
          .map(
            (r) => `
          <div class="post-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px;">
              <div style="display:flex;align-items:center;gap:8px;">
                ${renderAvatar({ username: r.reviewer_name, avatar_url: r.reviewer_avatar }, 32)}
                <div>
                  <strong style="font-size:14px;">@${escapeHtml(r.reviewer_name)}</strong>
                  ${r.listing_title ? `<div style="font-size:12px;color:var(--text-3);">Лот: ${escapeHtml(r.listing_title)}</div>` : ''}
                </div>
              </div>
              <span class="trust-pill">★ ${Number(r.rating).toFixed(0)}/5</span>
            </div>
            <div style="font-size:14px;color:var(--text-2);">${escapeHtml(r.comment)}</div>
          </div>`
          )
          .join('')}
      </div>
    `;
  }
  return '';
}

export function renderAuthModal(state) {
  const mode = state.authModal;
  if (!mode) return '';
  if (mode === 'confirm') {
    const email = state.pendingConfirmEmail || state.authDraft?.email || '';
    return `
      <div class="modal-backdrop">
        <div class="modal-card" style="max-width:430px;">
          <div class="modal-head">
            <div style="display:flex;align-items:center;gap:9px;">
              <span style="width:26px;height:26px;display:inline-flex;">${LS_MARK_SVG}</span>
              <span class="modal-title">Подтвердите почту</span>
            </div>
            <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
          </div>
          <form class="modal-body" data-submit-otp="1">
            <div style="padding:12px 14px;border-radius:12px;background:var(--surface-elevated);border:1px solid var(--border);font-size:13.5px;line-height:1.45;margin-bottom:14px;">
              Мы отправили письмо со ссылкой и кодом подтверждения на <strong>${escapeHtml(email)}</strong>.
              <div style="margin-top:6px;font-size:12.5px;color:var(--text-3);">Если письма нет во «Входящих», проверьте папку «Спам» или подождите минуту.</div>
            </div>
            <div class="field">
              <label class="field-label">Код подтверждения из письма (6 цифр)</label>
              <input class="input" name="token" inputmode="numeric" autocomplete="one-time-code" placeholder="Например, 123456" style="font-size:18px;letter-spacing:0.18em;text-align:center;font-weight:700;" />
            </div>
            ${state.authError ? `<div style="color:var(--danger);font-size:13px;margin-bottom:12px;">${escapeHtml(state.authError)}</div>` : ''}
            ${state.authNotice ? `<div style="color:var(--text-2);font-size:13px;margin-bottom:12px;">${escapeHtml(state.authNotice)}</div>` : ''}
            <button type="submit" class="btn btn-primary" style="width:100%;height:42px;margin-bottom:10px;">
              ${state.authBusy ? 'Проверка…' : 'Подтвердить код и войти'}
            </button>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-resend-confirm="${escapeHtml(email)}">Отправить ещё раз</button>
              <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" data-open-auth="login">Ко входу</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  const isReg = mode === 'register';
  return `
    <div class="modal-backdrop">
      <div class="modal-card" style="max-width:420px;">
        <div class="modal-head">
          <div style="display:flex;align-items:center;gap:9px;">
            <span style="width:26px;height:26px;display:inline-flex;">${LS_MARK_SVG}</span>
            <span class="modal-title">${isReg ? 'Регистрация в LotSell' : 'Вход в LotSell'}</span>
          </div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        <form class="modal-body" data-submit-auth="${isReg ? 'register' : 'login'}">
          ${
            isReg
              ? `<div class="field">
                   <label class="field-label">Никнейм (без @)</label>
                   <input class="input" name="username" required minlength="3" placeholder="например, alex_store" value="${escapeHtml(state.authDraft?.username || '')}" autocapitalize="off" autocomplete="username" />
                 </div>`
              : ''
          }
          <div class="field">
            <label class="field-label">Email</label>
            <input class="input" type="email" name="email" required placeholder="you@example.com" value="${escapeHtml(state.authDraft?.email || state.pendingConfirmEmail || '')}" autocomplete="email" />
          </div>
          <div class="field">
            <label class="field-label">Пароль</label>
            <input class="input" type="password" name="password" required minlength="6" placeholder="Минимум 6 символов" autocomplete="${isReg ? 'new-password' : 'current-password'}" />
          </div>
          ${state.authError ? `<div style="color:var(--danger);font-size:13px;margin-bottom:12px;">${escapeHtml(state.authError)}</div>` : ''}
          ${
            state.authNotice
              ? `<div style="padding:11px 12px;border-radius:12px;background:var(--surface-elevated);border:1px solid var(--border-strong);font-size:13px;line-height:1.45;margin-bottom:12px;">
                   <div>${escapeHtml(state.authNotice)}</div>
                   ${
                     state.pendingConfirmEmail
                       ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
                            <button type="button" class="btn btn-primary btn-sm" data-open-auth="confirm">Ввести код</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-resend-confirm="${escapeHtml(state.pendingConfirmEmail)}">Отправить повторно</button>
                          </div>`
                       : ''
                   }
                 </div>`
              : ''
          }
          <button type="submit" class="btn btn-primary" style="width:100%;height:42px;">
            ${state.authBusy ? 'Подождите…' : isReg ? 'Создать аккаунт' : 'Войти'}
          </button>
          <div style="text-align:center;margin-top:14px;font-size:13.5px;color:var(--text-2);">
            ${
              isReg
                ? `Уже есть аккаунт? <button type="button" style="color:var(--text);font-weight:600;text-decoration:underline;" data-open-auth="login">Войти</button>`
                : `Впервые в LotSell? <button type="button" style="color:var(--text);font-weight:600;text-decoration:underline;" data-open-auth="register">Зарегистрироваться</button>`
            }
          </div>
        </form>
      </div>
    </div>
  `;
}

export function renderPeopleModal(state) {
  if (!state.peopleModalOpen) return '';
  const mode = state.peopleMode || 'users';
  const placeholder = mode === 'listings'
    ? 'Поиск по названию, описанию, городу…'
    : 'Введите @юзернейм, имя или город…';
  return `
    <div class="modal-backdrop">
      <div class="modal-card" style="max-width:520px;">
        <div class="modal-head">
          <div class="modal-title">Поиск людей и объявлений</div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        <div class="modal-body">
          <div class="chips-row" style="margin-bottom:10px;">
            <button type="button" class="chip ${mode === 'users' ? 'active' : ''}" data-people-mode="users">По юзернейму / имени</button>
            <button type="button" class="chip ${mode === 'listings' ? 'active' : ''}" data-people-mode="listings">По объявлениям</button>
          </div>
          <input class="input" type="text" placeholder="${placeholder}" value="${escapeHtml(state.peopleQuery)}" data-people-search="1" autofocus />
          <div style="margin-top:14px;display:flex;flex-direction:column;gap:8px;max-height:54dvh;overflow-y:auto;">
            ${
              mode === 'listings'
                ? state.peopleListingsResults?.length
                  ? state.peopleListingsResults
                      .map(
                        ({ listing, seller }) => `
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 10px;border-radius:12px;border:1px solid var(--border);">
                        <button type="button" style="display:flex;align-items:center;gap:10px;text-align:left;min-width:0;flex:1;" data-open-listing="${escapeHtml(listing.id)}">
                          ${
                            safeUrl(listing.photos?.[0])
                              ? `<img src="${safeUrl(listing.photos[0])}" alt="" style="width:44px;height:44px;border-radius:9px;object-fit:cover;flex-shrink:0;" />`
                              : `<span class="avatar" style="width:44px;height:44px;border-radius:9px;flex-shrink:0;">${icons.image}</span>`
                          }
                          <div style="min-width:0;">
                            <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(listing.title)}</div>
                            <div style="font-size:12px;color:var(--text-3);">${formatPrice(listing.price)} · ${escapeHtml(listing.city || 'РФ')}${seller ? ` · @${escapeHtml(seller.username)}` : ''}</div>
                          </div>
                        </button>
                        ${
                          seller
                            ? `<button type="button" class="btn btn-secondary btn-sm" data-open-profile="${escapeHtml(seller.id)}">@${escapeHtml(seller.username)}</button>`
                            : ''
                        }
                      </div>`
                      )
                      .join('')
                  : `<div style="text-align:center;color:var(--text-3);padding:26px 0;">Объявления не найдены</div>`
                : state.peopleResults.length
                ? state.peopleResults
                    .map(
                      (p) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:12px;border:1px solid var(--border);">
                    <button type="button" style="display:flex;align-items:center;gap:10px;text-align:left;min-width:0;flex:1;" data-open-profile="${escapeHtml(p.id)}">
                      ${renderAvatar(p, 40)}
                      <div style="min-width:0;">
                        <div style="display:flex;align-items:center;gap:4px;font-weight:600;">
                          <span>${escapeHtml(p.display_name || p.username)}</span>
                          ${p.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
                        </div>
                        <div style="font-size:12px;color:var(--text-3);">@${escapeHtml(p.username)}${p.city ? ` · ${escapeHtml(p.city)}` : ''}</div>
                      </div>
                    </button>
                    <button type="button" class="btn btn-primary btn-sm" data-message-user="${escapeHtml(p.id)}">Написать</button>
                  </div>`
                    )
                    .join('')
                : `<div style="text-align:center;color:var(--text-3);padding:26px 0;">Пользователи не найдены</div>`
            }
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderCreateModal(state) {
  const cm = state.createModal;
  if (!cm) return '';

  if (cm.kind === 'chooser') {
    return `
      <div class="modal-backdrop">
        <div class="modal-card" style="max-width:420px;">
          <div class="modal-head">
            <div class="modal-title">Что опубликовать?</div>
            <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
          </div>
          <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;">
            <button type="button" class="side-user-card" style="padding:14px;" data-open-create="listing">
              <span class="icon-btn">${icons.market}</span>
              <div>
                <div style="font-weight:700;">Новое объявление</div>
                <div style="font-size:12.5px;color:var(--text-2);">Лот в Маркет: фото, цена, категория и характеристики</div>
              </div>
            </button>
            <button type="button" class="side-user-card" style="padding:14px;" data-open-create="post">
              <span class="icon-btn">${icons.club}</span>
              <div>
                <div style="font-weight:700;">Пост в Шоурум</div>
                <div style="font-size:12.5px;color:var(--text-2);">Фотографии, текст с #тегами и прикреплённый товар</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (cm.kind === 'listing') {
    const d = cm.data;
    const cat = POSTABLE_CATEGORIES.includes(d.category) ? d.category : POSTABLE_CATEGORIES[0];
    const groups = getGroupsForCategory(cat);
    const activeGroup = groups.includes(d.group) ? d.group : groups[0] || '';
    const subcats = activeGroup ? getSubcatsForGroup(cat, activeGroup) : [];
    const activeSubcat = subcats.includes(d.subcat) ? d.subcat : '';
    const specDefs = CATEGORY_SPECS[cat] || [];
    const specVals = d.specs || {};
    return `
      <div class="modal-backdrop">
        <div class="modal-card wide">
          <div class="modal-head">
            <div class="modal-title">${d.id ? 'Редактировать объявление' : 'Новое объявление'}</div>
            <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
          </div>
          <form class="modal-body" data-submit-listing="1">
            <div class="field">
              <label class="field-label">Фотографии (до 6)</label>
              <div class="upload-grid">
                ${d.photos
                  .map(
                    (item, idx) => `
                  <div class="upload-tile">
                    <img src="${safeUrl(item.previewUrl)}" alt="" />
                    <button type="button" class="upload-remove" data-remove-upload-photo="${idx}">×</button>
                  </div>`
                  )
                  .join('')}
                ${
                  d.photos.length < 6
                    ? `<label class="upload-add">
                         ${icons.plus}
                         <span>Добавить</span>
                         <input type="file" accept="image/*" multiple hidden data-pick-create-photos="listing" />
                       </label>`
                    : ''
                }
              </div>
            </div>
            <div class="field">
              <label class="field-label">Название</label>
              <input class="input" name="title" required value="${escapeHtml(d.title)}" placeholder="Например, Porsche 911 Carrera или Куртка Stone Island" />
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;">
              <div class="field">
                <label class="field-label">Цена, ₽</label>
                <input class="input" type="number" name="price" required min="1" value="${escapeHtml(d.price)}" />
              </div>
              <div class="field">
                <label class="field-label">Город</label>
                <input class="input" name="city" list="ru-cities-modal" required value="${escapeHtml(d.city)}" placeholder="Москва" />
                <datalist id="ru-cities-modal">
                  ${RUSSIAN_CITIES.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('')}
                </datalist>
              </div>
              <div class="field">
                <label class="field-label">Телефон для связи (по желанию)</label>
                <input class="input" type="tel" name="contact_phone" value="${escapeHtml(d.phone || '')}" placeholder="+7 (999) 123-45-67" />
              </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;">
              <div class="field">
                <label class="field-label">Категория</label>
                <select class="select" name="category" data-create-category="1">
                  ${POSTABLE_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${cat === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
                </select>
              </div>
              ${
                groups.length
                  ? `<div class="field">
                       <label class="field-label">Раздел</label>
                       <select class="select" name="spec_group" data-create-group="1">
                         ${groups.map((g) => `<option value="${escapeHtml(g)}" ${activeGroup === g ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('')}
                       </select>
                     </div>`
                  : ''
              }
              ${
                subcats.length
                  ? `<div class="field">
                       <label class="field-label">Подраздел</label>
                       <select class="select" name="spec_subcat">
                         <option value="">Выберите подраздел</option>
                         ${subcats.map((s) => `<option value="${escapeHtml(s)}" ${activeSubcat === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
                       </select>
                     </div>`
                  : ''
              }
            </div>

            ${
              specDefs.length
                ? `<div class="field">
                     <label class="field-label">Характеристики (${escapeHtml(cat)})</label>
                     <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;padding:12px;border-radius:12px;background:var(--surface-elevated);border:1px solid var(--border);">
                       ${specDefs
                         .map((sp) => {
                           const curVal = String(specVals[sp.key] || '');
                           if (sp.options?.length) {
                             return `
                               <div>
                                 <div style="font-size:11.5px;color:var(--text-3);margin-bottom:4px;">${escapeHtml(sp.label)}</div>
                                 <select class="select" style="height:36px;font-size:13.5px;" name="spec_${escapeHtml(sp.key)}">
                                   ${sp.options.map((opt) => `<option value="${escapeHtml(opt)}" ${curVal === opt ? 'selected' : ''}>${escapeHtml(opt || 'Не выбрано')}</option>`).join('')}
                                 </select>
                               </div>
                             `;
                           }
                           return `
                             <div>
                               <div style="font-size:11.5px;color:var(--text-3);margin-bottom:4px;">${escapeHtml(sp.label)}</div>
                               <input class="input" style="height:36px;font-size:13.5px;" name="spec_${escapeHtml(sp.key)}" value="${escapeHtml(curVal)}" placeholder="${escapeHtml(sp.placeholder || '')}" />
                             </div>
                           `;
                         })
                         .join('')}
                     </div>
                     ${
                       (cat === 'Авто' || cat === 'Мото')
                         ? (() => {
                             const chk = verifyAutoIdentifiers({ vin: specVals.vin || '', plate: specVals.plate || '' });
                             const parts = [];
                             if (!chk.plate.empty) parts.push(`${chk.plate.ok ? '✓' : '⚠️'} ${chk.plate.message}`);
                             if (!chk.vin.empty) parts.push(`${chk.vin.ok ? '✓' : '⚠️'} ${chk.vin.message}`);
                             return `<div id="auto-verify-live-hint" style="margin-top:6px;font-size:12px;color:var(--text-2);">${escapeHtml(parts.join(' · ') || 'Укажите гос. номер или 17-значный VIN — формат проверится автоматически')}</div>`;
                           })()
                         : ''
                     }
                   </div>`
                : ''
            }

            <div class="field">
              <label class="field-label">Описание</label>
              <textarea class="textarea" name="description" placeholder="Состояние, детали, замеры, комплект, условия встречи…">${escapeHtml(d.description)}</textarea>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;height:42px;" ${cm.busy ? 'disabled' : ''}>
              ${cm.busy ? 'Сохранение…' : d.id ? 'Сохранить изменения' : 'Опубликовать объявление'}
            </button>
          </form>
        </div>
      </div>
    `;
  }

  // Post create/edit
  const d = cm.data;
  return `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="modal-head">
          <div class="modal-title">${d.id ? 'Редактировать пост' : 'Новый пост в Шоурум'}</div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        <form class="modal-body" data-submit-post="1">
          <div class="field">
            <label class="field-label">Фотографии (до 5)</label>
            <div class="upload-grid">
              ${d.photos
                .map(
                  (item, idx) => `
                <div class="upload-tile">
                  <img src="${safeUrl(item.previewUrl)}" alt="" />
                  <button type="button" class="upload-remove" data-remove-upload-photo="${idx}">×</button>
                </div>`
                )
                .join('')}
              ${
                d.photos.length < 5
                  ? `<label class="upload-add">
                       ${icons.plus}
                       <span>Фото</span>
                       <input type="file" accept="image/*" multiple hidden data-pick-create-photos="post" />
                     </label>`
                  : ''
              }
            </div>
          </div>
          <div class="field">
            <label class="field-label">Текст поста (поддерживаются #теги и @упоминания)</label>
            <textarea class="textarea" name="caption" placeholder="Расскажите про лот, дроп или событие…">${escapeHtml(d.caption)}</textarea>
          </div>
          <div class="field">
            <label class="field-label">Прикрепить свой лот (необязательно)</label>
            <select class="select" name="attached_listing_id">
              <option value="">Без прикрепления</option>
              ${(state.myListingsForAttach || [])
                .map((l) => `<option value="${escapeHtml(l.id)}" ${d.attached_listing_id === l.id ? 'selected' : ''}>${escapeHtml(l.title)} — ${formatPrice(l.price)}</option>`)
                .join('')}
            </select>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;height:42px;" ${cm.busy ? 'disabled' : ''}>
            ${cm.busy ? 'Публикация…' : d.id ? 'Сохранить' : 'Опубликовать в Шоурум'}
          </button>
        </form>
      </div>
    </div>
  `;
}

export function renderEditProfileModal(state) {
  if (!state.editProfileOpen || !state.myProfile) return '';
  const p = state.myProfile;
  const d = state.editProfileDraft || p;
  return `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="modal-head">
          <div class="modal-title">Профиль и настройки</div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        <form class="modal-body" data-submit-profile="1">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
            ${renderAvatar(p, 60)}
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              Сменить фото
              <input type="file" accept="image/*" hidden data-pick-avatar="1" />
            </label>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="field">
              <label class="field-label">Никнейм (@)</label>
              <input class="input" name="username" required minlength="3" maxlength="32" value="${escapeHtml(d.username || '')}" placeholder="alex_store" autocapitalize="off" autocomplete="off" />
            </div>
            <div class="field">
              <label class="field-label">Отображаемое имя</label>
              <input class="input" name="display_name" value="${escapeHtml(d.display_name || '')}" />
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="field">
              <label class="field-label">Город</label>
              <input class="input" name="city" list="ru-cities-profile" value="${escapeHtml(d.city || '')}" placeholder="Москва" />
              <datalist id="ru-cities-profile">
                ${RUSSIAN_CITIES.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('')}
              </datalist>
            </div>
            <div class="field">
              <label class="field-label">Роль / специализация</label>
              <input class="input" name="seller_role" value="${escapeHtml(d.seller_role || '')}" placeholder="Частный продавец / Шоурум" />
            </div>
          </div>
          <div class="field">
            <label class="field-label">Сайт / Telegram</label>
            <input class="input" name="website" value="${escapeHtml(d.website || '')}" />
          </div>
          <div class="field">
            <label class="field-label">О себе</label>
            <textarea class="textarea" name="bio" style="min-height:74px;">${escapeHtml(d.bio || '')}</textarea>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div class="field">
              <label class="field-label">Кто может писать</label>
              <select class="select" name="message_privacy">
                <option value="everyone" ${(d.message_privacy || 'everyone') === 'everyone' ? 'selected' : ''}>Все</option>
                <option value="followers" ${d.message_privacy === 'followers' ? 'selected' : ''}>Подписчики</option>
                <option value="contactsOnly" ${d.message_privacy === 'contactsOnly' ? 'selected' : ''}>По объявлениям и диалогам</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label">Закрытый профиль</label>
              <select class="select" name="is_private">
                <option value="false" ${!d.is_private ? 'selected' : ''}>Открытый</option>
                <option value="true" ${d.is_private ? 'selected' : ''}>Закрытый (по заявкам)</option>
              </select>
            </div>
          </div>
          ${state.editProfileError ? `<div style="color:var(--danger);font-size:13px;margin-bottom:12px;">${escapeHtml(state.editProfileError)}</div>` : ''}
          <button type="submit" class="btn btn-primary" style="width:100%;height:42px;">Сохранить профиль</button>
        </form>
      </div>
    </div>
  `;
}

export function renderOfferModal(state) {
  const om = state.offerModal;
  if (!om) return '';
  return `
    <div class="modal-backdrop">
      <div class="modal-card" style="max-width:400px;">
        <div class="modal-head">
          <div class="modal-title">${om.mode === 'review' ? 'Оставить отзыв' : 'Предложить цену'}</div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        ${
          om.mode === 'review'
            ? om.blockedReason
              ? `<div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
                   <div style="padding:14px;border-radius:12px;background:var(--surface-elevated);border:1px solid var(--border);font-size:13.5px;line-height:1.45;">
                     <strong>Отзыв доступен после сделки</strong>
                     <div style="margin-top:6px;color:var(--text-2);">${escapeHtml(om.blockedReason)}</div>
                   </div>
                   <button type="button" class="btn btn-primary" style="width:100%;" data-message-user="${escapeHtml(om.sellerId)}">Написать продавцу в чат</button>
                 </div>`
              : `<form class="modal-body" data-submit-review="${escapeHtml(om.sellerId)}">
                   ${
                     om.verifiedDeal
                       ? `<div style="margin-bottom:12px;padding:8px 12px;border-radius:10px;background:var(--ok-soft);color:var(--ok);font-size:12.5px;font-weight:600;">✓ Сделка с продавцом подтверждена</div>`
                       : ''
                   }
                   ${
                     om.alreadyReviewed
                       ? `<div style="margin-bottom:12px;font-size:12.5px;color:var(--text-3);">Вы уже оценивали этого продавца — можно обновить свой отзыв (1 человек = 1 отзыв).</div>`
                       : ''
                   }
                   <div class="field">
                     <label class="field-label">Оценка (1–5)</label>
                     <select class="select" name="rating">
                       <option value="5" ${om.existingReview?.rating === 5 ? 'selected' : ''}>5 — Отлично</option>
                       <option value="4" ${om.existingReview?.rating === 4 ? 'selected' : ''}>4 — Хорошо</option>
                       <option value="3" ${om.existingReview?.rating === 3 ? 'selected' : ''}>3 — Нормально</option>
                       <option value="2" ${om.existingReview?.rating === 2 ? 'selected' : ''}>2 — Плохо</option>
                       <option value="1" ${om.existingReview?.rating === 1 ? 'selected' : ''}>1 — Проблема</option>
                     </select>
                   </div>
                   <div class="field">
                     <label class="field-label">Комментарий</label>
                     <textarea class="textarea" name="comment" required placeholder="Как прошла сделка или общение…">${escapeHtml(om.existingReview?.comment || '')}</textarea>
                   </div>
                   <button type="submit" class="btn btn-primary" style="width:100%;">${om.alreadyReviewed ? 'Обновить отзыв' : 'Опубликовать отзыв'}</button>
                 </form>`
            : `<form class="modal-body" data-submit-offer="${escapeHtml(om.listing.id)}">
                 <div style="font-size:13.5px;color:var(--text-2);margin-bottom:12px;">
                   Лот: <strong>${escapeHtml(om.listing.title)}</strong> (${formatPrice(om.listing.price)})
                 </div>
                 <div class="field">
                   <label class="field-label">Ваша цена, ₽</label>
                   <input class="input" type="number" name="price" required min="1" value="${om.listing.price}" />
                 </div>
                 <div class="field">
                   <label class="field-label">Комментарий к торгу</label>
                   <input class="input" name="note" placeholder="Готов забрать сегодня" />
                 </div>
                 <button type="submit" class="btn btn-primary" style="width:100%;">Отправить предложение в чат</button>
               </form>`
        }
      </div>
    </div>
  `;
}

export function renderNotificationsModal(state) {
  const nm = state.notificationsModal;
  if (!nm) return '';
  const unreadChats = (state.chatItems || []).filter((x) => x.unread > 0);
  const canAskPush = typeof Notification !== 'undefined' && Notification.permission === 'default';
  return `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="modal-head">
          <div class="modal-title">Уведомления</div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;">
          ${
            canAskPush
              ? `<div class="notif-row" style="align-items:center;justify-content:space-between;gap:12px;">
                   <div style="font-size:13px;color:var(--text-2);">Включите уведомления браузера, чтобы сразу видеть новые сообщения.</div>
                   <button type="button" class="btn btn-primary btn-sm" style="flex-shrink:0;" data-enable-push="1">Включить</button>
                 </div>`
              : ''
          }
          ${
            nm.loading
              ? `<div class="skeleton" style="height:64px;"></div><div class="skeleton" style="height:64px;"></div>`
              : `
                ${
                  unreadChats.length
                    ? `<div style="font-size:12px;font-weight:700;color:var(--text-3);text-transform:uppercase;">Новые сообщения</div>` +
                      unreadChats
                        .map(
                          (item) => `
                        <button type="button" class="notif-row" style="text-align:left;width:100%;align-items:center;" data-open-chat-from-notif="${escapeHtml(item.chat.id)}">
                          ${renderAvatar(item.peer, 36)}
                          <div style="min-width:0;flex:1;">
                            <div style="display:flex;justify-content:space-between;gap:8px;font-size:13.5px;font-weight:600;">
                              <span>@${escapeHtml(item.peer?.username || 'user')}</span>
                              <span class="nav-badge">${item.unread}</span>
                            </div>
                            <div style="font-size:13px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(MessagePayload.preview(item.chat.last_message))}</div>
                          </div>
                        </button>`
                        )
                        .join('')
                    : ''
                }
                ${
                  nm.requests.length
                    ? `<div style="font-size:12px;font-weight:700;color:var(--text-3);text-transform:uppercase;">Заявки в закрытый профиль</div>` +
                      nm.requests
                        .map(
                          (r) => `
                        <div class="notif-row" style="align-items:center;justify-content:space-between;">
                          <button type="button" style="display:flex;align-items:center;gap:10px;text-align:left;" data-open-profile="${escapeHtml(r.profile.id)}">
                            ${renderAvatar(r.profile, 36)}
                            <div>
                              <strong>@${escapeHtml(r.profile.username)}</strong>
                              <div style="font-size:12px;color:var(--text-3);">хочет подписаться</div>
                            </div>
                          </button>
                          <div style="display:flex;gap:6px;">
                            <button type="button" class="btn btn-primary btn-sm" data-accept-req="${escapeHtml(r.profile.id)}">Принять</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-decline-req="${escapeHtml(r.profile.id)}">Откл.</button>
                          </div>
                        </div>`
                        )
                        .join('')
                    : ''
                }
                ${
                  nm.events.length
                    ? nm.events
                        .map(
                          (ev) => `
                        <button type="button" class="notif-row" style="text-align:left;width:100%;" data-open-profile="${escapeHtml(ev.actor?.id || '')}">
                          ${renderAvatar(ev.actor, 36)}
                          <div style="min-width:0;flex:1;">
                            <div style="font-size:13.5px;font-weight:600;">${escapeHtml(ev.title)}</div>
                            ${ev.subtitle ? `<div style="font-size:13px;color:var(--text-2);margin-top:2px;">${escapeHtml(ev.subtitle)}</div>` : ''}
                            <div style="font-size:11.5px;color:var(--text-3);margin-top:3px;">${relativeTime(ev.created_at)}</div>
                          </div>
                        </button>`
                        )
                        .join('')
                    : !nm.requests.length && !unreadChats.length
                    ? `<div style="text-align:center;color:var(--text-3);padding:34px 0;">Пока нет новых уведомлений</div>`
                    : ''
                }
              `
          }
        </div>
      </div>
    </div>
  `;
}

export function renderVerifyRequestModal(state) {
  const vm = state.verifyModal;
  if (!vm) return '';
  return `
    <div class="modal-backdrop">
      <div class="modal-card" style="max-width:460px;">
        <div class="modal-head">
          <div class="modal-title">${icons.verified} Заявка на галочку</div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        <div class="modal-body">
          ${
            vm.existing?.status === 'pending'
              ? `<div style="padding:14px;border-radius:12px;background:var(--surface-elevated);font-size:14px;">
                   <strong>Заявка уже на рассмотрении</strong>
                   <div style="color:var(--text-2);margin-top:4px;">Отправлена ${relativeTime(vm.existing.created_at)}. После проверки ваш профиль получит знак верификации.</div>
                 </div>`
              : `<form data-submit-verify-req="1">
                   <p style="margin:0 0 14px;font-size:13.5px;color:var(--text-2);">
                     Верификация выдаётся проверенным продавцам, шоурумам и активным авторам.
                   </p>
                   <div class="field">
                     <label class="field-label">Telegram / ссылка для связи</label>
                     <input class="input" name="contact" required value="${escapeHtml(state.myProfile?.website || '')}" placeholder="@username или t.me/..." />
                   </div>
                   <div class="field">
                     <label class="field-label">Почему стоит выдать верификацию</label>
                     <textarea class="textarea" name="note" required placeholder="Шоурум, реальные сделки, отзывы или ссылка на канал…"></textarea>
                   </div>
                   <button type="submit" class="btn btn-primary" style="width:100%;height:42px;">Отправить заявку</button>
                 </form>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderAdminModal(state) {
  const am = state.adminModal;
  if (!am || !state.isAdmin) return '';
  return `
    <div class="modal-backdrop">
      <div class="modal-card wide">
        <div class="modal-head">
          <div class="modal-title">${icons.shield} Админка основателя LotSell</div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:18px;">
          ${
            am.loading
              ? `<div class="skeleton" style="height:100px;"></div>`
              : `
                <div>
                  <h4 style="margin:0 0 10px;font-size:14px;">Заявки на верификацию (${am.requests.length})</h4>
                  ${
                    am.requests.length
                      ? `<div style="display:flex;flex-direction:column;gap:8px;">
                           ${am.requests
                             .map(
                               (r) => `
                             <div class="notif-row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;">
                               <button type="button" style="display:flex;align-items:center;gap:10px;text-align:left;" data-open-profile="${escapeHtml(r.user_id)}">
                                 ${renderAvatar(r.profile, 36)}
                                 <div>
                                   <strong>@${escapeHtml(r.profile?.username || 'user')}</strong> · <span style="font-size:12px;color:var(--text-3);">${escapeHtml(r.contact || '')}</span>
                                   <div style="font-size:13px;color:var(--text-2);">${escapeHtml(r.note || '')}</div>
                                 </div>
                               </button>
                               <div style="display:flex;gap:6px;align-items:center;">
                                 ${
                                   r.status === 'pending'
                                     ? `<button type="button" class="btn btn-primary btn-sm" data-admin-resolve-req="${escapeHtml(r.id)}" data-uid="${escapeHtml(r.user_id)}" data-approve="1">Выдать ✓</button>
                                        <button type="button" class="btn btn-secondary btn-sm" data-admin-resolve-req="${escapeHtml(r.id)}" data-uid="${escapeHtml(r.user_id)}" data-approve="0">Отклонить</button>`
                                     : `<span class="trust-pill">${r.status === 'approved' ? '✓ Одобрено' : 'Отклонено'}</span>`
                                 }
                               </div>
                             </div>`
                             )
                             .join('')}
                         </div>`
                      : `<div style="color:var(--text-3);font-size:13.5px;">Заявок пока нет</div>`
                  }
                </div>

                <div>
                  <h4 style="margin:0 0 10px;font-size:14px;">Жалобы пользователей (${am.reports.length})</h4>
                  ${
                    am.reports.length
                      ? `<div style="display:flex;flex-direction:column;gap:8px;">
                           ${am.reports
                             .map(
                               (rep) => `
                             <div class="notif-row" style="flex-direction:column;gap:4px;">
                               <div style="display:flex;justify-content:space-between;width:100%;font-size:12.5px;">
                                 <span><strong>@${escapeHtml(rep.reporter?.username || '?')}</strong> → <button type="button" style="text-decoration:underline;font-weight:600;" data-open-profile="${escapeHtml(rep.reported_user_id)}">@${escapeHtml(rep.reported?.username || '?')}</button></span>
                                 <span style="color:var(--text-3);">${relativeTime(rep.created_at)}</span>
                               </div>
                               <div style="font-size:13.5px;font-weight:600;">${escapeHtml(rep.reason)}</div>
                               ${rep.details ? `<div style="font-size:13px;color:var(--text-2);">${escapeHtml(rep.details)}</div>` : ''}
                             </div>`
                             )
                             .join('')}
                         </div>`
                      : `<div style="color:var(--text-3);font-size:13.5px;">Жалоб нет</div>`
                  }
                </div>
              `
          }
        </div>
      </div>
    </div>
  `;
}

export function renderCallModal(state) {
  const c = state.activeCall;
  if (!c) return '';
  const peer = c.peer || { username: 'пользователь' };
  const s = Number(c.seconds || 0);
  const timerStr = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  let statusText = 'Соединение…';
  if (c.status === 'ringing') statusText = c.direction === 'in' ? 'Входящий аудиозвонок…' : 'Дозвон…';
  else if (c.status === 'connecting') statusText = 'Подключение аудио…';
  else if (c.status === 'active') statusText = timerStr;

  if (c.minimized) {
    return `
      <div class="call-mini-bar">
        <span class="call-secure-dot ${c.status === 'active' ? '' : 'connecting'}"></span>
        <button type="button" style="text-align:left;min-width:0;flex:1;" data-minimize-call="1">
          <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(peer.display_name || peer.username)}</div>
          <div id="call-status-label" style="font-size:11.5px;color:rgba(255,255,255,0.7);font-variant-numeric:tabular-nums;">${escapeHtml(statusText)}</div>
        </button>
        <button type="button" class="icon-btn" style="width:30px;height:30px;background:rgba(255,255,255,0.12);border:0;color:#fff;" data-mute-call="1" title="Микрофон">${c.muted ? icons.micOff : icons.mic}</button>
        <button type="button" class="icon-btn" style="width:30px;height:30px;background:#EF4444;border:0;color:#fff;" data-end-call="1" title="Завершить">${icons.phoneOff}</button>
      </div>
    `;
  }

  const isSpeaker = c.speaker !== false;

  return `
    <div class="modal-backdrop">
      <div class="modal-card call-card">
        <div class="call-card-top">
          <span class="call-secure-pill">
            <span class="call-secure-dot ${c.status === 'active' ? '' : 'connecting'}"></span>
            ${c.status === 'active' ? 'На связи · WebRTC' : 'Аудиозвонок'}
          </span>
          ${
            c.status !== 'ringing' || c.direction === 'out'
              ? `<button type="button" class="call-min-btn" data-minimize-call="1" title="Свернуть окно звонка">${icons.minimize}</button>`
              : '<span></span>'
          }
        </div>

        <div class="${c.status === 'ringing' || c.status === 'connecting' ? 'call-avatar-ring' : ''}" style="margin-top:4px;">
          ${renderAvatar(peer, 86)}
        </div>

        <div>
          <div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;">${escapeHtml(peer.display_name || peer.username)}</div>
          <div style="font-size:13px;color:rgba(244,244,246,0.58);margin-top:2px;">@${escapeHtml(peer.username)}</div>
          <div id="call-status-label" style="font-size:15px;font-weight:600;color:${c.status === 'active' ? '#4ADE80' : 'rgba(244,244,246,0.85)'};margin-top:10px;font-variant-numeric:tabular-nums;">
            ${escapeHtml(statusText)}
          </div>
          ${
            c.status === 'active'
              ? `<div class="call-live-wave" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>`
              : ''
          }
        </div>

        <div class="call-controls">
          ${
            c.direction === 'in' && c.status === 'ringing'
              ? `<div class="call-action-item">
                   <button type="button" class="call-circle-btn decline" data-decline-call="1" title="Отклонить">${icons.phoneOff}</button>
                   <span class="call-action-label">Отклонить</span>
                 </div>
                 <div class="call-action-item">
                   <button type="button" class="call-circle-btn accept" data-accept-call="1" title="Ответить">${icons.phone}</button>
                   <span class="call-action-label">Ответить</span>
                 </div>`
              : `<div class="call-action-item">
                   <button type="button" class="call-circle-btn mute ${c.muted ? 'active' : ''}" data-mute-call="1" title="Микрофон">${c.muted ? icons.micOff : icons.mic}</button>
                   <span class="call-action-label">${c.muted ? 'Микр. выкл' : 'Микрофон'}</span>
                 </div>
                 <div class="call-action-item">
                   <button type="button" class="call-circle-btn mute ${isSpeaker ? 'active' : ''}" data-speaker-call="1" title="Громкая связь">${isSpeaker ? icons.volume : icons.volumeOff}</button>
                   <span class="call-action-label">${isSpeaker ? 'Динамик' : 'Тише'}</span>
                 </div>
                 <div class="call-action-item">
                   <button type="button" class="call-circle-btn mute" data-open-call-chat="1" title="Открыть чат">${icons.chat}</button>
                   <span class="call-action-label">В чат</span>
                 </div>
                 <div class="call-action-item">
                   <button type="button" class="call-circle-btn decline" data-end-call="1" title="Завершить">${icons.phoneOff}</button>
                   <span class="call-action-label">Сбросить</span>
                 </div>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderSettingsModal(state) {
  if (!state.settingsModalOpen) return '';
  const p = state.myProfile;
  const prefs = loadPrefs();
  const hasPush = typeof Notification !== 'undefined';
  const perm = hasPush ? Notification.permission : 'unsupported';
  const canAskPush = hasPush && window.isSecureContext && perm === 'default';

  return `
    <div class="modal-backdrop">
      <div class="modal-card" style="max-width:540px;">
        <div class="modal-head">
          <div class="modal-title">Настройки LotSell</div>
          <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-modal="1">${icons.close}</button>
        </div>
        <div class="modal-body">
          ${
            p
              ? `<div class="settings-group-title">Профиль и приватность</div>
                 <div class="settings-group">
                   <div class="settings-row">
                     <div>
                       <div style="font-weight:600;font-size:14px;">Закрытый профиль</div>
                       <div style="font-size:12px;color:var(--text-3);">Профиль скрыт из открытых витрин и подборок. Найти вас можно только по точному @нику</div>
                     </div>
                     <button type="button" class="toggle-switch ${p.is_private ? 'on' : ''}" data-privacy-toggle="is_private" aria-label="Закрытый профиль"></button>
                   </div>
                   <div class="settings-row">
                     <div>
                       <div style="font-weight:600;font-size:14px;">Статус «в сети»</div>
                       <div style="font-size:12px;color:var(--text-3);">Показывать собеседникам время последней активности</div>
                     </div>
                     <button type="button" class="toggle-switch ${p.show_online_status !== false ? 'on' : ''}" data-privacy-toggle="show_online_status" aria-label="Показывать статус онлайн"></button>
                   </div>
                   <div class="settings-row">
                     <div>
                       <div style="font-weight:600;font-size:14px;">Скрывать историю продаж</div>
                       <div style="font-size:12px;color:var(--text-3);">Прятать завершённые сделки в публичном профиле</div>
                     </div>
                     <button type="button" class="toggle-switch ${p.hide_sales_history ? 'on' : ''}" data-privacy-toggle="hide_sales_history" aria-label="Скрывать историю продаж"></button>
                   </div>
                   <div class="settings-row">
                     <div>
                       <div style="font-weight:600;font-size:14px;">Кто может писать в чаты</div>
                       <div style="font-size:12px;color:var(--text-3);">Ограничение входящих диалогов</div>
                     </div>
                     <select class="mini-select" data-privacy-select="message_privacy" style="max-width:170px;">
                       <option value="everyone" ${(p.message_privacy || 'everyone') === 'everyone' ? 'selected' : ''}>Все</option>
                       <option value="followers" ${p.message_privacy === 'followers' ? 'selected' : ''}>Подписчики</option>
                       <option value="contactsOnly" ${p.message_privacy === 'contactsOnly' ? 'selected' : ''}>Только по лотам</option>
                     </select>
                   </div>
                 </div>`
              : ''
          }

          <div class="settings-group-title">Уведомления и отклик</div>
          <div class="settings-group">
            <div class="settings-row">
              <div>
                <div style="font-weight:600;font-size:14px;">Push-уведомления</div>
                <div style="font-size:12px;color:var(--text-3);">
                  ${
                    !window.isSecureContext
                      ? 'Доступно на HTTPS-версии сайта'
                      : perm === 'granted'
                      ? 'Включены для новых сообщений и звонков'
                      : perm === 'denied'
                      ? 'Заблокированы — разрешите в настройках браузера'
                      : 'Уведомления браузера отключены'
                  }
                </div>
              </div>
              ${
                canAskPush
                  ? `<button type="button" class="btn btn-primary btn-sm" data-enable-push="1">Включить</button>`
                  : `<span class="chip" style="height:26px;font-size:11.5px;cursor:default;">${perm === 'granted' ? 'Включены' : perm === 'denied' ? 'Заблок.' : 'Недоступно'}</span>`
              }
            </div>
            <div class="settings-row">
              <div>
                <div style="font-weight:600;font-size:14px;">Тактильный отклик</div>
                <div style="font-size:12px;color:var(--text-3);">Лёгкая вибрация при нажатиях, отправке и звонках (где поддерживается)</div>
              </div>
              <button type="button" class="toggle-switch ${prefs.haptics ? 'on' : ''}" data-pref-toggle="haptics" aria-label="Тактильный отклик"></button>
            </div>
            <div class="settings-row">
              <div>
                <div style="font-weight:600;font-size:14px;">Звуки уведомлений</div>
                <div style="font-size:12px;color:var(--text-3);">Мягкий звуковой сигнал при новых сообщениях и вызовах</div>
              </div>
              <button type="button" class="toggle-switch ${prefs.sounds ? 'on' : ''}" data-pref-toggle="sounds" aria-label="Звуки"></button>
            </div>
          </div>

          <div class="settings-group-title">Оформление</div>
          <div class="settings-group" style="padding:10px;">
            <div class="theme-segmented">
              <button type="button" class="theme-seg-btn ${state.themeMode === 'auto' ? 'active' : ''}" data-set-theme="auto">Авто</button>
              <button type="button" class="theme-seg-btn ${state.themeMode === 'light' ? 'active' : ''}" data-set-theme="light">${icons.sun} Светлая</button>
              <button type="button" class="theme-seg-btn ${state.themeMode === 'dark' ? 'active' : ''}" data-set-theme="dark">${icons.moon} Тёмная</button>
            </div>
          </div>

          ${
            p
              ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;">
                   <button type="button" class="btn btn-secondary btn-sm" data-open-edit-profile="1">${icons.edit} Редактировать профиль</button>
                   ${!p.verified ? `<button type="button" class="btn btn-secondary btn-sm" data-open-verify-req="1">${icons.verified} Получить галочку</button>` : ''}
                   <button type="button" class="btn btn-danger btn-sm" style="margin-left:auto;" data-sign-out="1">Выйти из аккаунта</button>
                 </div>`
              : `<button type="button" class="btn btn-primary" style="width:100%;" data-open-auth="login">Войти в аккаунт</button>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderSearchDrawer(state) {
  if (!state.searchDrawerOpen) return '';
  const scope = state.drawerScope || 'all';
  const q = state.drawerQuery || '';
  const users = state.drawerResults?.users || [];
  const listings = state.drawerResults?.listings || [];
  const posts = state.drawerResults?.posts || [];
  const reviewStats = state.sellerReviewStats || {};

  const quickShortcuts = [
    { cat: 'Одежда', group: 'Верхняя одежда', subcat: 'Куртки', label: 'Куртки и пуховики' },
    { cat: 'Одежда', group: 'Кофты и верх', subcat: 'Лонгсливы', label: 'Лонгсливы' },
    { cat: 'Одежда', group: 'Обувь', subcat: 'Кроссовки и кеды', label: 'Обувь · Кроссовки' },
    { cat: 'Мото', group: 'Мотоциклы', subcat: '', label: 'Мотоциклы' },
    { cat: 'Запчасти', group: 'Колёса и шины', subcat: 'Диски', label: 'Диски и шины' },
    { cat: 'Запчасти', group: 'Двигатель и трансмиссия', subcat: '', label: 'Двигатель и КПП' },
    { cat: 'Техника', group: 'Смартфоны и гаджеты', subcat: '', label: 'Смартфоны и гаджеты' },
    { cat: 'Аксессуары', group: 'Часы и украшения', subcat: '', label: 'Часы и украшения' },
  ];

  const showUsers = (scope === 'all' || scope === 'users') && users.length;
  const showListings = (scope === 'all' || scope === 'listings') && listings.length;
  const showPosts = (scope === 'all' || scope === 'posts') && posts.length;
  const emptyForQuery = Boolean(q.trim() && !showUsers && !showListings && !showPosts && !state.drawerBusy);

  return `
    <div class="search-drawer-backdrop" data-search-backdrop="1">
      <aside class="search-drawer" role="dialog" aria-label="Быстрый поиск">
        <div class="search-drawer-head">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="font-weight:700;font-size:16px;letter-spacing:-0.02em;">Умный поиск</div>
            <button type="button" class="icon-btn" style="width:32px;height:32px;" data-close-drawer="1">${icons.close}</button>
          </div>
          <div class="search-box" style="max-width:none;">
            ${icons.search}
            <input class="search-input" type="text" placeholder="Лот, @юзернейм, OEM/VIN, бренд или #тег…" value="${escapeHtml(q)}" data-drawer-search="1" autofocus />
            <button type="button" class="search-clear" data-clear-drawer-search="1" style="display:${q ? 'inline-flex' : 'none'};">×</button>
          </div>
          <div class="chips-row" style="padding-bottom:0;">
            <button type="button" class="chip ${scope === 'all' ? 'active' : ''}" data-drawer-scope="all">Всё</button>
            <button type="button" class="chip ${scope === 'listings' ? 'active' : ''}" data-drawer-scope="listings">Лоты</button>
            <button type="button" class="chip ${scope === 'users' ? 'active' : ''}" data-drawer-scope="users">Люди</button>
            <button type="button" class="chip ${scope === 'posts' ? 'active' : ''}" data-drawer-scope="posts">Шоурум</button>
          </div>
        </div>

        <div class="search-drawer-body">
          ${
            !q.trim()
              ? `<div>
                   <div class="drawer-sec-title">Быстрый выбор разделов</div>
                   <div style="display:flex;flex-wrap:wrap;gap:7px;">
                     ${quickShortcuts
                       .map(
                         (sc) => `
                       <button type="button" class="subchip" data-drawer-shortcut-cat="${escapeHtml(sc.cat)}" data-drawer-shortcut-group="${escapeHtml(sc.group)}" data-drawer-shortcut-subcat="${escapeHtml(sc.subcat)}">
                         ${escapeHtml(sc.label)}
                       </button>`
                       )
                       .join('')}
                   </div>
                 </div>
                 <div class="notif-row" style="flex-direction:column;gap:5px;">
                   <div style="font-size:13px;font-weight:600;display:flex;align-items:center;gap:6px;">
                     ${icons.lock} Приватность прежде всего
                   </div>
                   <div style="font-size:12.5px;color:var(--text-2);line-height:1.45;">
                     Начните вводить запрос выше, чтобы найти лоты, бренды, OEM/VIN или конкретного продавца по точному <strong>@юзернейму</strong>. Мы не показываем общий список пользователей без запроса.
                   </div>
                 </div>`
              : state.drawerBusy
              ? `<div style="display:flex;flex-direction:column;gap:8px;">
                   <div class="skeleton" style="height:56px;"></div>
                   <div class="skeleton" style="height:56px;"></div>
                   <div class="skeleton" style="height:56px;"></div>
                 </div>`
              : emptyForQuery
              ? `<div class="empty-box" style="padding:28px 16px;">Ничего не найдено по запросу «${escapeHtml(q)}»</div>`
              : `
                ${
                  showUsers
                    ? `<div>
                         <div class="drawer-sec-title">Люди (${users.length})</div>
                         <div style="display:flex;flex-direction:column;gap:7px;">
                           ${users
                             .slice(0, 10)
                             .map(
                               (u) => `
                             <div class="drawer-row" style="justify-content:space-between;">
                               <button type="button" style="display:flex;align-items:center;gap:10px;text-align:left;min-width:0;flex:1;" data-open-profile="${escapeHtml(u.id)}">
                                 ${renderAvatar(u, 36)}
                                 <div style="min-width:0;">
                                   <div style="display:flex;align-items:center;gap:4px;font-weight:600;font-size:13.5px;">
                                     <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(u.display_name || u.username)}</span>
                                     ${u.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
                                     ${renderTrustPill(u, reviewStats[String(u.id).toLowerCase()])}
                                   </div>
                                   <div style="font-size:12px;color:var(--text-3);">@${escapeHtml(u.username)}${u.city ? ` · ${escapeHtml(u.city)}` : ''}</div>
                                 </div>
                               </button>
                               <button type="button" class="btn btn-secondary btn-sm" data-message-user="${escapeHtml(u.id)}">Чат</button>
                             </div>`
                             )
                             .join('')}
                         </div>
                       </div>`
                    : ''
                }
                ${
                  showListings
                    ? `<div>
                         <div class="drawer-sec-title">Объявления (${listings.length})</div>
                         <div style="display:flex;flex-direction:column;gap:7px;">
                           ${listings
                             .slice(0, 12)
                             .map(({ listing, seller }) => {
                               const sp = parseListingSpecs(listing);
                               const subLine = sp.subcat || (sp.specs[0]?.value || listing.category);
                               return `
                                 <button type="button" class="drawer-row" data-open-listing="${escapeHtml(listing.id)}">
                                   ${
                                     safeUrl(listing.photos?.[0])
                                       ? `<img src="${safeUrl(listing.photos[0])}" style="width:46px;height:46px;border-radius:9px;object-fit:cover;flex-shrink:0;" alt="" />`
                                       : `<span class="avatar" style="width:46px;height:46px;border-radius:9px;flex-shrink:0;">${icons.image}</span>`
                                   }
                                   <div style="min-width:0;flex:1;">
                                     <div style="font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(listing.title)}</div>
                                     <div style="font-size:12px;color:var(--text-2);font-weight:700;">${formatPrice(listing.price)} <span style="font-weight:400;color:var(--text-3);">· ${escapeHtml(subLine)}${seller ? ` · @${escapeHtml(seller.username)}` : ''}</span></div>
                                   </div>
                                 </button>`;
                             })
                             .join('')}
                         </div>
                       </div>`
                    : ''
                }
                ${
                  showPosts
                    ? `<div>
                         <div class="drawer-sec-title">Посты в Шоуруме (${posts.length})</div>
                         <div style="display:flex;flex-direction:column;gap:7px;">
                           ${posts
                             .slice(0, 8)
                             .map(
                               ({ post, author }) => `
                             <button type="button" class="drawer-row" data-open-showroom-post="${escapeHtml(post.id)}">
                               ${
                                 safeUrl(post.photos?.[0] || post.photo_url)
                                   ? `<img src="${safeUrl(post.photos?.[0] || post.photo_url)}" style="width:44px;height:44px;border-radius:9px;object-fit:cover;flex-shrink:0;" alt="" />`
                                   : `<span class="avatar" style="width:44px;height:44px;border-radius:9px;flex-shrink:0;">${icons.club}</span>`
                               }
                               <div style="min-width:0;flex:1;">
                                 <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">@${escapeHtml(author?.username || 'user')}</div>
                                 <div style="font-size:12px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(post.caption || 'Пост без текста')}</div>
                               </div>
                             </button>`
                             )
                             .join('')}
                         </div>
                       </div>`
                    : ''
                }
              `
          }
        </div>
      </aside>
    </div>
  `;
}

export function renderMyListingsView(state) {
  if (!state.user) {
    return `
      <div class="empty-box" style="max-width:480px;margin:40px auto;">
        <div style="font-size:18px;font-weight:700;color:var(--text);margin-bottom:8px;">Войдите, чтобы управлять объявлениями</div>
        <div style="font-size:14px;margin-bottom:18px;">Здесь собраны ваши активные лоты, бронь, завершённые продажи и черновики.</div>
        <div style="display:flex;gap:10px;justify-content:center;">
          <button type="button" class="btn btn-primary" data-open-auth="login">Войти</button>
          <button type="button" class="btn btn-secondary" data-open-auth="register">Регистрация</button>
        </div>
      </div>
    `;
  }

  if (state.loadingMyListings && !(state.myListings || []).length) {
    return `<div class="market-grid">${Array.from({ length: 4 }).map(() => `<div class="skeleton" style="height:240px;"></div>`).join('')}</div>`;
  }

  const all = state.myListings || [];
  const activeCnt = all.filter((x) => x.status === 'active').length;
  const reservedCnt = all.filter((x) => x.status === 'reserved').length;
  const soldCnt = all.filter((x) => x.status === 'sold').length;
  const filter = state.myListingsFilter || 'all';
  const filtered = filter === 'all' ? all : all.filter((x) => x.status === filter);

  return `
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
      <div>
        <h2 style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.02em;">Мои объявления и продажи</h2>
        <div style="font-size:13px;color:var(--text-3);margin-top:2px;">Быстрое управление статусом, ценой и публикациями</div>
      </div>
      <button type="button" class="btn btn-primary" data-open-create="listing">${icons.plus} Разместить лот</button>
    </div>

    <div class="my-stats-grid">
      <div class="stat-tile"><strong>${all.length}</strong><span>Всего лотов</span></div>
      <div class="stat-tile"><strong>${activeCnt}</strong><span>В продаже</span></div>
      <div class="stat-tile"><strong>${reservedCnt}</strong><span>На брони</span></div>
      <div class="stat-tile"><strong>${soldCnt}</strong><span>Продано</span></div>
    </div>

    <div class="chips-row" style="margin-bottom:16px;">
      <button type="button" class="chip ${filter === 'all' ? 'active' : ''}" data-my-listings-filter="all">Все (${all.length})</button>
      <button type="button" class="chip ${filter === 'active' ? 'active' : ''}" data-my-listings-filter="active">Активные (${activeCnt})</button>
      <button type="button" class="chip ${filter === 'reserved' ? 'active' : ''}" data-my-listings-filter="reserved">Бронь (${reservedCnt})</button>
      <button type="button" class="chip ${filter === 'sold' ? 'active' : ''}" data-my-listings-filter="sold">Продано (${soldCnt})</button>
      <button type="button" class="chip ${filter === 'hidden' ? 'active' : ''}" data-my-listings-filter="hidden">Скрытые (${all.filter((x) => x.status === 'hidden').length})</button>
    </div>

    ${
      filtered.length
        ? `<div class="my-lots-list">
             ${filtered
               .map((l) => {
                 const thumb = safeUrl(l.photos?.[0]);
                 const parsed = parseListingSpecs(l);
                 const specSub = [l.category, parsed.group, parsed.subcat].filter(Boolean).join(' · ');
                 return `
                   <div class="my-lot-row">
                     <button type="button" class="my-lot-main" data-open-listing="${escapeHtml(l.id)}">
                       ${
                         thumb
                           ? `<img src="${thumb}" class="my-lot-thumb" alt="${escapeHtml(l.title)}" />`
                           : `<span class="my-lot-thumb placeholder">${icons.image}</span>`
                       }
                       <div style="min-width:0;flex:1;">
                         <div style="font-weight:700;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(l.title)}</div>
                         <div style="font-weight:700;font-size:14.5px;margin-top:2px;">${formatPrice(l.price)}</div>
                         <div style="font-size:12px;color:var(--text-3);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(specSub)}${l.city ? ` · ${escapeHtml(l.city)}` : ''}</div>
                       </div>
                     </button>
                     <div class="my-lot-actions">
                       <select class="mini-select" data-my-listing-status="${escapeHtml(l.id)}">
                         <option value="active" ${l.status === 'active' ? 'selected' : ''}>Активно</option>
                         <option value="reserved" ${l.status === 'reserved' ? 'selected' : ''}>Бронь</option>
                         <option value="sold" ${l.status === 'sold' ? 'selected' : ''}>Продано</option>
                         <option value="hidden" ${l.status === 'hidden' ? 'selected' : ''}>Скрыто</option>
                       </select>
                       <button type="button" class="btn btn-secondary btn-sm" data-open-listing="${escapeHtml(l.id)}">Открыть</button>
                       <button type="button" class="icon-btn" style="width:34px;height:34px;color:var(--danger);" data-delete-listing="${escapeHtml(l.id)}" title="Удалить">${icons.trash}</button>
                     </div>
                   </div>`;
               })
               .join('')}
           </div>`
        : `<div class="empty-box">
             <div style="font-size:16px;font-weight:700;color:var(--text);margin-bottom:6px;">Здесь пока пусто</div>
             <div style="font-size:13.5px;margin-bottom:14px;">Разместите объявление, чтобы управлять продажами прямо из бокового меню.</div>
             <button type="button" class="btn btn-primary" data-open-create="listing">${icons.plus} Разместить лот</button>
           </div>`
    }
  `;
}
