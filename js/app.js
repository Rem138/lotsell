import {
  CATEGORY_SPECS,
  getGroupsForCategory,
  getSubcatsForGroup,
  encodeListingSpecs,
  parseListingSpecs,
  loadPrefs,
  savePrefs,
  triggerHaptic,
  escapeHtml,
  MessagePayload,
  compressImageFile,
  formatRuPhone,
  verifyAutoIdentifiers,
} from './config.js?v=16';
import { api } from './api.js?v=16';
import { LS_MARK_SVG, icons, renderAvatar, renderTrustPill, renderMessageBubble } from './ui-components.js?v=16';
import {
  renderMarketView,
  renderClubView,
  renderListingModal,
  renderCommentsModal,
  renderStoryModal,
  renderLightboxModal,
} from './views-market-club.js?v=16';
import {
  renderChatsView,
  renderProfileView,
  renderMyListingsView,
  renderAuthModal,
  renderPeopleModal,
  renderCreateModal,
  renderEditProfileModal,
  renderOfferModal,
  renderNotificationsModal,
  renderVerifyRequestModal,
  renderAdminModal,
  renderCallModal,
  renderSettingsModal,
  renderSearchDrawer,
} from './views-chats-profile.js?v=16';

const state = {
  tab: 'market', // 'market' | 'club' | 'chats' | 'profile'
  themeMode: localStorage.getItem('lotsell.theme') || 'auto', // 'auto' | 'light' | 'dark'
  heroDismissed: localStorage.getItem('lotsell.hero_dismissed') === '1',
  smartPromptDismissed: localStorage.getItem('lotsell.smart_prompt_dismissed') === '1',
  smartPromptConfigured: localStorage.getItem('lotsell.smart_prompt_configured') === '1',

  user: null,
  myProfile: null,

  searchQuery: '',
  marketFilters: {
    category: 'Все',
    group: '',
    subcat: '',
    city: '',
    minPrice: '',
    maxPrice: '',
    sort: 'newest',
    verifiedOnly: false,
  },
  marketFiltersOpen: false,
  listings: [],
  marketMatchedUsers: [],
  loadingMarket: true,
  sellerReviewStats: {},

  clubFilter: 'all', // 'all' | 'following' | 'shoppable'
  clubHashtag: '',
  highlightedPostId: null,
  posts: [],
  stories: [],
  profiles: {},
  attachedListingsMap: {},
  suggestedProfiles: [],
  postSlides: {},
  postLikeIds: new Set(),
  postRepostIds: new Set(),
  postLikesCounts: {},
  postViewsCounts: {},
  postCommentsCounts: {},
  loadingClub: true,

  favoriteIds: new Set(),
  listingRepostIds: new Set(),
  followingIds: new Set(),

  chatItems: [],
  totalUnread: 0,
  chatFolder: 'all',
  chatSearch: '',
  activeChat: null,
  chatMessages: [],
  chatReplyTo: null,
  voiceRecording: null,
  loadingChats: false,

  profileView: null,
  profileTab: 'listings',
  loadingProfile: false,
  myListings: [],
  myListingsFilter: 'all',
  loadingMyListings: false,
  isAdmin: false,

  listingModal: null,
  lightboxModal: null,
  commentsModal: null,
  storyModal: null,
  authModal: null,
  authDraft: { email: '', username: '' },
  authError: '',
  authNotice: '',
  pendingConfirmEmail: '',
  authBusy: false,
  peopleModalOpen: false,
  peopleMode: 'users',
  peopleQuery: '',
  peopleResults: [],
  peopleListingsResults: [],
  searchDrawerOpen: false,
  drawerScope: 'all',
  drawerQuery: '',
  drawerBusy: false,
  drawerResults: { users: [], listings: [], posts: [] },
  settingsModalOpen: false,
  createModal: null,
  myListingsForAttach: [],
  editProfileOpen: false,
  editProfileDraft: null,
  editProfileError: '',
  offerModal: null,
  notificationsModal: null,
  pendingFollowReqCount: 0,
  verifyModal: null,
  adminModal: null,
  activeCall: null,

  deferredInstallPrompt: null,
};

let chatPollTimer = null;
let chatsListPollTimer = null;
let incomingCallPollTimer = null;
let lastSeenTimer = null;
let callPollTimer = null;
let callDurationTimer = null;
let callRingTimer = null;
let callPeerConn = null;
let callLocalStream = null;
let callRemoteStream = null;
let callLocalCandidates = [];
let callCandidateFlushTimer = null;
let callPendingRemoteCandidates = [];
const callAddedCandidateKeys = new Set();
const dismissedCallIds = new Set();
let searchDebounce = null;
let peopleDebounce = null;
let drawerDebounce = null;
let toastTimer = null;
let voiceRecorder = null;
let voiceChunks = [];
let voiceTickTimer = null;
let sharedMicStream = null;
let micIdleTimer = null;
const loggedCallIds = new Set();
let activeVoiceId = null;
const voiceRates = {};

function syncUrl() {
  try {
    const url = new URL(window.location.href);
    url.search = '';
    if (state.listingModal?.listing?.id) {
      url.searchParams.set('lot', state.listingModal.listing.id);
    } else if (state.tab === 'profile' && state.profileView?.profile?.username) {
      url.searchParams.set('u', state.profileView.profile.username);
    } else if (state.tab !== 'market') {
      url.searchParams.set('tab', state.tab === 'club' ? 'showroom' : state.tab);
    }
    history.replaceState(null, '', `${url.pathname}${url.search}`);
  } catch {}
}

async function shareLink(url, title = 'LotSell') {
  try {
    if (navigator.share) {
      await navigator.share({ title, url });
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast('Ссылка скопирована');
  } catch {
    prompt('Скопируйте ссылку:', url);
  }
}

function syncSearchInputsUI(sourceEl = null) {
  document.querySelectorAll('[data-global-search="1"]').forEach((el) => {
    if (el !== sourceEl && el.value !== state.searchQuery) {
      el.value = state.searchQuery;
    }
  });
  document.querySelectorAll('[data-clear-search="1"]').forEach((btn) => {
    btn.style.display = state.searchQuery ? 'inline-flex' : 'none';
  });
}

function clearModalState() {
  state.listingModal = null;
  state.lightboxModal = null;
  state.commentsModal = null;
  state.storyModal = null;
  state.authModal = null;
  state.authNotice = '';
  state.pendingConfirmEmail = '';
  state.peopleModalOpen = false;
  state.searchDrawerOpen = false;
  state.settingsModalOpen = false;
  state.createModal = null;
  state.editProfileOpen = false;
  state.editProfileDraft = null;
  state.offerModal = null;
  state.notificationsModal = null;
  state.verifyModal = null;
  state.adminModal = null;
}

function fmtAudioSec(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateVoiceMessageVisual(id) {
  const audio = document.getElementById(`tg-audio-${id}`);
  const btn = document.getElementById(`tg-play-${id}`);
  const wave = document.getElementById(`tg-wave-${id}`);
  const timeEl = document.getElementById(`tg-voice-time-${id}`);
  const speedEl = document.getElementById(`tg-speed-${id}`);
  if (!audio) return;

  const isPlaying = !audio.paused && !audio.ended;
  if (btn) btn.innerHTML = isPlaying ? icons.pause : icons.play;

  const fallbackDur = Number(timeEl?.getAttribute('data-total-sec') || 0);
  const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallbackDur;
  const pct = dur > 0 ? Math.min(1, Math.max(0, audio.currentTime / dur)) : 0;

  if (wave) {
    const bars = wave.querySelectorAll('.tg-bar');
    const fillCount = isPlaying || pct > 0 ? Math.round(pct * bars.length) : 0;
    bars.forEach((b, idx) => b.classList.toggle('active', idx < fillCount));
  }
  if (timeEl) {
    timeEl.textContent = isPlaying || pct > 0 ? fmtAudioSec(audio.currentTime) : fmtAudioSec(dur);
  }
  if (speedEl) {
    const rate = voiceRates[id] || 1;
    speedEl.textContent = `${rate}×`;
  }
}

function bindVoiceAudioEvents(id, audio) {
  if (!audio || audio.dataset.tgBound === '1') return;
  audio.dataset.tgBound = '1';
  audio.addEventListener('loadedmetadata', () => updateVoiceMessageVisual(id));
  audio.addEventListener('timeupdate', () => updateVoiceMessageVisual(id));
  audio.addEventListener('pause', () => updateVoiceMessageVisual(id));
  audio.addEventListener('ended', () => {
    audio.currentTime = 0;
    if (activeVoiceId === id) activeVoiceId = null;
    updateVoiceMessageVisual(id);
  });
}

function toggleVoicePlayback(id) {
  const audio = document.getElementById(`tg-audio-${id}`);
  if (!audio) return;
  bindVoiceAudioEvents(id, audio);

  if (activeVoiceId && activeVoiceId !== id) {
    const prev = document.getElementById(`tg-audio-${activeVoiceId}`);
    if (prev) {
      prev.pause();
      updateVoiceMessageVisual(activeVoiceId);
    }
  }

  audio.playbackRate = voiceRates[id] || 1;
  if (audio.paused) {
    activeVoiceId = id;
    audio.play().catch(() => {});
  } else {
    audio.pause();
    if (activeVoiceId === id) activeVoiceId = null;
  }
  updateVoiceMessageVisual(id);
  triggerHaptic('light');
}

function seekVoiceMessage(id, clientX, waveEl) {
  const audio = document.getElementById(`tg-audio-${id}`);
  if (!audio || !waveEl) return;
  bindVoiceAudioEvents(id, audio);
  const rect = waveEl.getBoundingClientRect();
  if (!rect.width) return;
  const pct = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const fallbackDur = Number(document.getElementById(`tg-voice-time-${id}`)?.getAttribute('data-total-sec') || 0);
  const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallbackDur;
  if (dur > 0) {
    audio.currentTime = pct * dur;
    updateVoiceMessageVisual(id);
  }
}

function cycleVoiceSpeed(id) {
  const rates = [1, 1.5, 2];
  const cur = voiceRates[id] || 1;
  const next = rates[(rates.indexOf(cur) + 1) % rates.length];
  voiceRates[id] = next;
  const audio = document.getElementById(`tg-audio-${id}`);
  if (audio) audio.playbackRate = next;
  updateVoiceMessageVisual(id);
  triggerHaptic('light');
}

function syncComposerActionButton(inputEl) {
  const btn = document.getElementById('chat-action-btn');
  if (!btn || !inputEl) return;
  const hasText = Boolean(String(inputEl.value || '').trim());
  const isSendNow = btn.getAttribute('type') === 'submit';
  if (hasText && !isSendNow) {
    btn.setAttribute('type', 'submit');
    btn.removeAttribute('data-voice-start');
    btn.className = 'composer-action-btn send';
    btn.setAttribute('title', 'Отправить');
    btn.innerHTML = icons.send;
  } else if (!hasText && isSendNow) {
    btn.setAttribute('type', 'button');
    btn.setAttribute('data-voice-start', '1');
    btn.className = 'composer-action-btn mic';
    btn.setAttribute('title', 'Записать голосовое');
    btn.innerHTML = icons.mic;
  }
}

function closeAllModals() {
  if (state.activeCall && !state.activeCall.minimized) return;
  const hadListing = Boolean(state.listingModal);
  clearModalState();
  renderModals();
  if (hadListing) syncUrl();
}

async function acquireMicStream() {
  clearTimeout(micIdleTimer);
  micIdleTimer = null;
  const alive = sharedMicStream?.getAudioTracks?.().filter((t) => t.readyState === 'live') || [];
  if (alive.length > 0) {
    alive.forEach((tr) => { tr.enabled = true; });
    return sharedMicStream;
  }
  if (navigator.permissions?.query) {
    try {
      const perm = await navigator.permissions.query({ name: 'microphone' });
      if (perm.state === 'denied') {
        throw Object.assign(new Error('Микрофон запрещён'), { name: 'NotAllowedError' });
      }
    } catch (err) {
      if (err?.name === 'NotAllowedError') throw err;
    }
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: false,
  });
  sharedMicStream = stream;
  return stream;
}

function parkMicStream(forceStop = false) {
  clearTimeout(micIdleTimer);
  micIdleTimer = null;
  if (!sharedMicStream) return;
  if (forceStop) {
    try { sharedMicStream.getTracks().forEach((tr) => tr.stop()); } catch {}
    sharedMicStream = null;
    return;
  }
  try { sharedMicStream.getAudioTracks().forEach((tr) => { tr.enabled = false; }); } catch {}
  micIdleTimer = setTimeout(() => {
    if (!state.activeCall && !state.voiceRecording?.active) {
      parkMicStream(true);
    }
  }, 180_000);
}

function releaseVoiceRecorder() {
  clearInterval(voiceTickTimer);
  voiceTickTimer = null;
  parkMicStream(false);
  voiceRecorder = null;
}

function stopVoiceRecording(send = false) {
  if (state.voiceRecording) {
    state.voiceRecording.sendOnStop = Boolean(send);
  }
  if (voiceRecorder && voiceRecorder.state !== 'inactive') {
    try {
      voiceRecorder.stop();
      return;
    } catch {}
  }
  voiceChunks = [];
  releaseVoiceRecorder();
  if (state.voiceRecording) {
    state.voiceRecording = null;
    renderView();
  }
}

async function startVoiceRecording() {
  if (!state.activeChat || !state.user) return;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast(getRtcErrorMessage(null));
    return;
  }
  try {
    const stream = await acquireMicStream();
    const candidates = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    const mimeType = candidates.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
    voiceChunks = [];
    const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    voiceRecorder = rec;
    state.voiceRecording = { active: true, seconds: 0, sendOnStop: false };

    rec.ondataavailable = (ev) => {
      if (ev.data?.size > 0) voiceChunks.push(ev.data);
    };
    rec.onstop = async () => {
      const shouldSend = Boolean(state.voiceRecording?.sendOnStop);
      const duration = Math.max(1, Number(state.voiceRecording?.seconds || 1));
      const recType = rec.mimeType || mimeType || 'audio/webm';
      const chunks = voiceChunks.slice();
      const chatId = state.activeChat?.chat?.id;
      const uid = state.user?.id;
      voiceChunks = [];
      releaseVoiceRecorder();
      state.voiceRecording = null;
      renderView();

      if (!shouldSend || !chunks.length || !chatId || !uid) return;
      try {
        showToast('Отправка голосового…');
        const blob = new Blob(chunks, { type: recType });
        const msg = await api.sendVoice(chatId, uid, blob, duration);
        if (msg && state.activeChat?.chat?.id === chatId && !state.chatMessages.some((m) => m.id === msg.id)) {
          state.chatMessages.push(msg);
        }
        renderView();
        loadChatsList();
      } catch (err) {
        showToast(err.message || 'Не удалось отправить голосовое');
      }
    };

    rec.start(250);
    voiceTickTimer = setInterval(() => {
      if (!state.voiceRecording) return;
      state.voiceRecording.seconds += 1;
      const el = document.getElementById('voice-rec-timer');
      if (el) {
        const s = state.voiceRecording.seconds;
        el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      }
    }, 1000);
    triggerHaptic('medium');
    renderView();
  } catch (err) {
    releaseVoiceRecorder();
    state.voiceRecording = null;
    showToast(err?.name === 'NotAllowedError' ? 'Разрешите доступ к микрофону в настройках браузера' : 'Не удалось включить микрофон');
  }
}

function effectiveTheme() {
  if (state.themeMode === 'auto') {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return state.themeMode;
}

function applyTheme() {
  localStorage.setItem('lotsell.theme', state.themeMode);
  document.documentElement.dataset.theme = effectiveTheme();
}

function showToast(text, opts = {}) {
  const wrap = document.getElementById('toast-root');
  if (!wrap) return;
  const chatAttr = opts.chatId ? ` data-open-chat-toast="${escapeHtml(opts.chatId)}"` : '';
  const cls = opts.chatId ? 'toast clickable' : 'toast';
  wrap.innerHTML = `<div class="${cls}"${chatAttr}>${escapeHtml(text)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    wrap.innerHTML = '';
  }, opts.durationMs || (opts.chatId ? 4200 : 2600));
}

function playTone(kind = 'msg') {
  try {
    if (!loadPrefs().sounds) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playNote = (freq, startOffset, dur, vol = 0.05) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + dur);
    };
    if (kind === 'dial') {
      playNote(425, 0, 0.95, 0.042);
      playNote(440, 0.01, 0.92, 0.02);
    } else if (kind === 'ring') {
      playNote(523.25, 0, 0.22, 0.065);
      playNote(659.25, 0.23, 0.22, 0.065);
      playNote(783.99, 0.46, 0.30, 0.055);
    } else if (kind === 'end') {
      playNote(392, 0, 0.14, 0.045);
      playNote(277.18, 0.15, 0.2, 0.04);
    } else {
      playNote(587.33, 0, 0.12, 0.045);
      playNote(880, 0.11, 0.16, 0.04);
    }
    setTimeout(() => ctx.close().catch(() => {}), 1150);
  } catch {}
}

function notifyBrowser(title, body, onClickChatId = null) {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const n = new Notification(title, { body, icon: '/assets/icon-512.svg' });
    if (onClickChatId) {
      n.onclick = () => {
        window.focus?.();
        const found = state.chatItems.find((x) => x.chat.id === onClickChatId);
        if (found) {
          state.tab = 'chats';
          renderChrome();
          openChatByItem(found);
        }
      };
    }
  } catch {}
}

function getRtcErrorMessage(err) {
  if (!window.isSecureContext) {
    return 'Для звонков и микрофона нужен защищённый сайт https:// (после включения HTTPS)';
  }
  if (err?.name === 'NotAllowedError') {
    return 'Разрешите доступ к микрофону в настройках браузера';
  }
  return err?.message || 'Не удалось подключить звонок';
}

function waitForIceComplete(pc, timeoutMs = 3200) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(done, timeoutMs);
    function done() {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', onState);
      resolve();
    }
    function onState() {
      if (pc.iceGatheringState === 'complete') done();
    }
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

function primeCallAudioElement() {
  const audioEl = document.getElementById('call-remote-audio');
  if (!audioEl) return;
  try {
    audioEl.muted = false;
    audioEl.volume = state.activeCall?.speaker === false ? 0.65 : 1.0;
    const p = audioEl.play?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {}
}

function cleanupCall(closeModal = true) {
  clearInterval(callPollTimer);
  callPollTimer = null;
  clearInterval(callDurationTimer);
  callDurationTimer = null;
  clearInterval(callRingTimer);
  callRingTimer = null;
  clearTimeout(callCandidateFlushTimer);
  callCandidateFlushTimer = null;
  callLocalCandidates = [];
  callPendingRemoteCandidates = [];
  callAddedCandidateKeys.clear();
  try { callPeerConn?.close(); } catch {}
  callPeerConn = null;
  callLocalStream = null;
  parkMicStream(false);
  callRemoteStream = null;
  const audioEl = document.getElementById('call-remote-audio');
  if (audioEl) audioEl.srcObject = null;
  if (closeModal && state.activeCall) {
    state.activeCall = null;
    renderModals();
  }
}

async function flushPendingRemoteCandidates(pc) {
  if (!pc?.remoteDescription || !callPendingRemoteCandidates.length) return;
  const list = callPendingRemoteCandidates.splice(0);
  for (const cand of list) {
    try {
      await pc.addIceCandidate(new RTCIceCandidate(cand));
    } catch {}
  }
}

function ingestRemoteCandidates(pc, candidates = []) {
  if (!pc || !Array.isArray(candidates)) return;
  for (const c of candidates) {
    if (!c || !c.candidate) continue;
    const key = `${c.sdpMid || ''}|${c.sdpMLineIndex ?? ''}|${c.candidate}`;
    if (callAddedCandidateKeys.has(key)) continue;
    callAddedCandidateKeys.add(key);
    if (pc.remoteDescription) {
      pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
    } else {
      callPendingRemoteCandidates.push(c);
    }
  }
}

function scheduleCandidateSync() {
  if (!state.activeCall?.id) return;
  clearTimeout(callCandidateFlushTimer);
  callCandidateFlushTimer = setTimeout(async () => {
    const callId = state.activeCall?.id;
    const dir = state.activeCall?.direction;
    if (!callId || !dir || !callLocalCandidates.length) return;
    try {
      const row = await api.fetchCall(callId);
      const room = api.safeParseCallRoom(row?.room) || {};
      const field = dir === 'out' ? 'oc' : 'ac';
      const existing = Array.isArray(room[field]) ? room[field] : [];
      if (callLocalCandidates.length > existing.length) {
        room[field] = callLocalCandidates.slice(0, 35);
        await api.patchCallRoom(callId, room);
      }
    } catch {}
  }, 450);
}

function attachRemoteAudioStream(stream) {
  const audioEl = document.getElementById('call-remote-audio');
  if (!audioEl || !stream) return;
  audioEl.srcObject = stream;
  audioEl.muted = false;
  audioEl.volume = state.activeCall?.speaker === false ? 0.65 : 1.0;
  const tryPlay = () => {
    const p = audioEl.play?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  };
  tryPlay();
  setTimeout(tryPlay, 220);
}

function createCallPeerConnection() {
  callLocalCandidates = [];
  callPendingRemoteCandidates = [];
  callAddedCandidateKeys.clear();
  const pc = new RTCPeerConnection({
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' },
    ],
    iceCandidatePoolSize: 6,
  });
  callRemoteStream = new MediaStream();
  pc.onicecandidate = (ev) => {
    if (ev.candidate) {
      callLocalCandidates.push(ev.candidate.toJSON ? ev.candidate.toJSON() : {
        candidate: ev.candidate.candidate,
        sdpMid: ev.candidate.sdpMid,
        sdpMLineIndex: ev.candidate.sdpMLineIndex,
      });
      scheduleCandidateSync();
    }
  };
  pc.ontrack = (ev) => {
    const stream = ev.streams?.[0];
    if (stream) {
      callRemoteStream = stream;
      attachRemoteAudioStream(stream);
    } else if (ev.track) {
      callRemoteStream.addTrack(ev.track);
      attachRemoteAudioStream(callRemoteStream);
    }
    if (ev.track?.kind === 'audio') {
      ev.track.onunmute = () => attachRemoteAudioStream(callRemoteStream);
    }
  };
  const checkConnected = () => {
    const iceOk = pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed';
    const connOk = pc.connectionState === 'connected';
    if ((iceOk || connOk) && state.activeCall && state.activeCall.status !== 'active') {
      markCallConnected();
    } else if (pc.connectionState === 'failed' || pc.iceConnectionState === 'failed') {
      if (state.activeCall) {
        showToast('Не удалось установить P2P-соединение (возможен жёсткий NAT или VPN)');
        endActiveCall('ended');
      }
    }
  };
  pc.oniceconnectionstatechange = checkConnected;
  pc.onconnectionstatechange = checkConnected;
  return pc;
}

function markCallConnected() {
  if (!state.activeCall || state.activeCall.status === 'active') return;
  clearInterval(callRingTimer);
  callRingTimer = null;
  state.activeCall.status = 'active';
  state.activeCall.wasActive = true;
  state.activeCall.seconds = 0;
  renderModals();
  clearInterval(callDurationTimer);
  callDurationTimer = setInterval(() => {
    if (!state.activeCall || state.activeCall.status !== 'active') return;
    state.activeCall.seconds += 1;
    const lbl = document.getElementById('call-status-label');
    if (lbl) {
      const s = state.activeCall.seconds;
      lbl.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }
  }, 1000);
}

async function logCallToChat(callId, peerId, logStatus, durationSec = 0) {
  if (!callId || !peerId || !state.user || loggedCallIds.has(callId)) return;
  loggedCallIds.add(callId);
  try {
    const chat = await api.getOrCreateChat(state.user.id, peerId);
    if (!chat?.id) return;
    const msg = await api.sendText(chat.id, state.user.id, MessagePayload.encodeCall(logStatus, durationSec));
    if (msg && state.activeChat?.chat?.id === chat.id && !state.chatMessages.some((m) => m.id === msg.id)) {
      state.chatMessages.push(msg);
      if (state.tab === 'chats') renderView();
    }
    loadChatsList();
  } catch {}
}

function startActiveCallPolling(callId) {
  clearInterval(callPollTimer);
  callPollTimer = setInterval(async () => {
    if (!state.activeCall || state.activeCall.id !== callId) return;
    try {
      const row = await api.fetchCall(callId);
      if (!row) return;
      if (row.status === 'declined' || row.status === 'ended') {
        dismissedCallIds.add(callId);
        loggedCallIds.add(callId);
        playTone('end');
        showToast(row.status === 'declined' ? 'Собеседник отклонил звонок' : 'Звонок завершён');
        cleanupCall(true);
        if (state.activeChat) {
          state.chatMessages = await api.fetchMessages(state.activeChat.chat.id).catch(() => state.chatMessages);
          renderMessagesPaneOnly();
        }
        loadChatsList();
        return;
      }
      const room = api.safeParseCallRoom(row.room);
      if (state.activeCall.direction === 'out' && row.status === 'answered' && state.activeCall.status === 'ringing') {
        if (room?.a && callPeerConn) {
          state.activeCall.status = 'connecting';
          renderModals();
          await callPeerConn.setRemoteDescription(new RTCSessionDescription(room.a));
          await flushPendingRemoteCandidates(callPeerConn);
        }
      }
      if (callPeerConn && room) {
        const remoteList = state.activeCall.direction === 'out' ? room.ac : room.oc;
        ingestRemoteCandidates(callPeerConn, remoteList);
      }
    } catch {}
  }, 950);
}

async function startAudioCall(peerId) {
  if (!requireAuth()) return;
  if (peerId === state.user.id) {
    showToast('Нельзя позвонить самому себе');
    return;
  }
  if (state.activeCall) {
    showToast('Уже идёт звонок');
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
    showToast(getRtcErrorMessage(null));
    return;
  }
  primeCallAudioElement();
  try {
    const stream = await acquireMicStream();
    callLocalStream = stream;
    const peer = state.profiles[peerId] || await api.fetchProfile(peerId);
    state.profiles[peer.id] = peer;

    const pc = createCallPeerConnection();
    callPeerConn = pc;
    stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));

    const offer = await pc.createOffer({ offerToReceiveAudio: true });
    await pc.setLocalDescription(offer);
    await waitForIceComplete(pc, 3200);

    const chatItem = state.chatItems.find((x) => x.peer?.id === peerId);
    const created = await api.createCall({
      chatId: chatItem?.chat?.id || null,
      callerId: state.user.id,
      calleeId: peerId,
      offerSdp: pc.localDescription,
      candidates: callLocalCandidates.slice(0, 35),
    });
    if (!created) throw new Error('Не удалось создать звонок');

    dismissedCallIds.add(created.id);
    state.activeCall = {
      id: created.id,
      direction: 'out',
      status: 'ringing',
      wasActive: false,
      peer,
      muted: false,
      speaker: true,
      minimized: false,
      seconds: 0,
    };
    triggerHaptic('medium');
    renderModals();
    playTone('dial');
    clearInterval(callRingTimer);
    callRingTimer = setInterval(() => playTone('dial'), 3200);
    startActiveCallPolling(created.id);
  } catch (err) {
    cleanupCall(true);
    showToast(getRtcErrorMessage(err));
  }
}

async function acceptIncomingCall() {
  const c = state.activeCall;
  if (!c || c.direction !== 'in' || c.status !== 'ringing') return;
  if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
    showToast(getRtcErrorMessage(null));
    await endActiveCall('declined');
    return;
  }
  primeCallAudioElement();
  try {
    clearInterval(callRingTimer);
    callRingTimer = null;
    const stream = await acquireMicStream();
    callLocalStream = stream;
    c.status = 'connecting';
    renderModals();

    const row = await api.fetchCall(c.id);
    const room = api.safeParseCallRoom(row?.room);
    if (!room?.o) throw new Error('Сигнал вызова устарел');

    const pc = createCallPeerConnection();
    callPeerConn = pc;
    stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));

    await pc.setRemoteDescription(new RTCSessionDescription(room.o));
    ingestRemoteCandidates(pc, room.oc);
    await flushPendingRemoteCandidates(pc);

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitForIceComplete(pc, 3200);

    await api.answerCall(c.id, {
      ...room,
      a: pc.localDescription,
      ac: callLocalCandidates.slice(0, 35),
    });
    triggerHaptic('medium');
    if (pc.iceConnectionState === 'connected' || pc.connectionState === 'connected') {
      markCallConnected();
    }
  } catch (err) {
    showToast(getRtcErrorMessage(err));
    await endActiveCall('ended');
  }
}

async function endActiveCall(finalStatus = 'ended') {
  const c = state.activeCall;
  const callId = c?.id;
  const peerId = c?.peer?.id;
  const wasActive = Boolean(c?.wasActive || c?.status === 'active');
  const durationSec = Number(c?.seconds || 0);
  if (callId) {
    dismissedCallIds.add(callId);
    api.updateCallStatus(callId, finalStatus).catch(() => {});
  }
  playTone('end');
  cleanupCall(true);
  if (callId && peerId) {
    const logStatus = finalStatus === 'declined' ? 'declined' : wasActive ? 'ended' : 'missed';
    logCallToChat(callId, peerId, logStatus, wasActive ? durationSec : 0);
  }
}

function toggleCallMute() {
  if (!state.activeCall || !callLocalStream) return;
  const nextMuted = !state.activeCall.muted;
  state.activeCall.muted = nextMuted;
  callLocalStream.getAudioTracks().forEach((tr) => { tr.enabled = !nextMuted; });
  triggerHaptic('light');
  renderModals();
}

async function toggleCallSpeaker() {
  if (!state.activeCall) return;
  const nextSpeaker = state.activeCall.speaker === false;
  state.activeCall.speaker = nextSpeaker;
  const audioEl = document.getElementById('call-remote-audio');
  if (audioEl) {
    audioEl.volume = nextSpeaker ? 1.0 : 0.6;
    if (typeof audioEl.setSinkId === 'function' && navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const outputs = devices.filter((d) => d.kind === 'audiooutput');
        if (outputs.length > 1) {
          const preferred = nextSpeaker
            ? outputs.find((d) => /speaker|динамик|default/i.test(d.label)) || outputs[0]
            : outputs.find((d) => /earpiece|head|bluetooth|communications/i.test(d.label)) || outputs[outputs.length - 1];
          if (preferred?.deviceId) await audioEl.setSinkId(preferred.deviceId);
        }
      } catch {}
    }
  }
  triggerHaptic('light');
  showToast(nextSpeaker ? 'Динамик (громкая связь)' : 'Тихий режим динамика');
  renderModals();
}

function toggleCallMinimize() {
  if (!state.activeCall) return;
  state.activeCall.minimized = !state.activeCall.minimized;
  triggerHaptic('light');
  renderModals();
}

function setupIncomingCallPolling() {
  if (incomingCallPollTimer || !state.user) return;
  incomingCallPollTimer = setInterval(async () => {
    if (!state.user || state.activeCall) return;
    try {
      const list = await api.fetchIncomingCalls(state.user.id);
      const call = list.find((x) => !dismissedCallIds.has(x.id));
      if (!call) return;
      dismissedCallIds.add(call.id);
      const caller = state.profiles[call.caller_id] || await api.fetchProfile(call.caller_id).catch(() => ({ id: call.caller_id, username: 'user' }));
      state.profiles[caller.id] = caller;
      state.activeCall = { id: call.id, direction: 'in', status: 'ringing', peer: caller, muted: false, speaker: true, minimized: false, seconds: 0 };
      renderModals();
      playTone('ring');
      clearInterval(callRingTimer);
      callRingTimer = setInterval(() => playTone('ring'), 3000);
      notifyBrowser(`Входящий звонок · @${caller.username}`, 'Откройте LotSell, чтобы ответить');
      startActiveCallPolling(call.id);
    } catch {}
  }, 2400);
}

function requireAuth() {
  if (state.user) return true;
  state.authModal = 'login';
  state.authError = '';
  state.authNotice = '';
  renderModals();
  showToast('Войдите или создайте аккаунт LotSell');
  return false;
}

// MARK: Shell Mounting & Partial Renders
function mountShell() {
  const root = document.getElementById('app');
  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar-root"></aside>
      <div class="main-area">
        <header class="mobile-header" id="mobile-header-root"></header>
        <header class="topbar" id="topbar-root"></header>
        <main class="page-content" id="view-root"></main>
      </div>
      <nav class="mobile-dock" id="dock-root"></nav>
    </div>
    <div id="modal-root"></div>
    <div class="toast-wrap" id="toast-root"></div>
    <audio id="call-remote-audio" autoplay playsinline style="position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;"></audio>
  `;
  renderChrome();
  renderView();
  renderModals();
}

function renderChrome() {
  const unreadBadge = state.totalUnread > 0 ? `<span class="nav-badge">${state.totalUnread > 99 ? '99+' : state.totalUnread}</span>` : '';
  const activeLotsCount = (state.myListings || []).filter((x) => x.status === 'active' || x.status === 'reserved').length;
  const myLotsBadge = activeLotsCount > 0 ? `<span class="nav-badge">${activeLotsCount > 99 ? '99+' : activeLotsCount}</span>` : '';
  const dockBadge = state.totalUnread > 0 ? `<span class="dock-badge">${state.totalUnread > 99 ? '99+' : state.totalUnread}</span>` : '';
  const eff = effectiveTheme();
  const isMyProfileActive = state.tab === 'profile' && (!state.profileView?.fromOther);
  const myRevStat = state.myProfile ? state.sellerReviewStats?.[String(state.myProfile.id).toLowerCase()] : null;
  const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || '');
  const shortcutLabel = isMac ? '⌘K' : 'Ctrl+K';

  const sidebar = document.getElementById('sidebar-root');
  if (sidebar) {
    sidebar.innerHTML = `
      <button type="button" class="brand-btn" data-go-tab="market">
        ${LS_MARK_SVG}
        <div>
          <div class="brand-title">LotSell</div>
          <div class="brand-sub">Market & Showroom</div>
        </div>
      </button>

      <nav class="side-nav">
        <button type="button" class="nav-item ${state.tab === 'market' ? 'active' : ''}" data-go-tab="market">
          ${icons.market}<span>Маркет</span>
        </button>
        <button type="button" class="nav-item ${state.tab === 'club' ? 'active' : ''}" data-go-tab="club">
          ${icons.club}<span>Шоурум</span>
        </button>
        <button type="button" class="nav-item ${state.tab === 'my-listings' ? 'active' : ''}" data-go-tab="my-listings">
          ${icons.tag}<span>Мои лоты</span>${myLotsBadge}
        </button>
        <button type="button" class="nav-item ${state.tab === 'chats' ? 'active' : ''}" data-go-tab="chats">
          ${icons.chat}<span>Чаты</span>${unreadBadge}
        </button>
        <button type="button" class="nav-item ${state.searchDrawerOpen ? 'active' : ''}" data-open-search-drawer="1">
          ${icons.search}<span>Поиск</span><span class="kbd-hint">${shortcutLabel}</span>
        </button>
      </nav>

      <button type="button" class="side-create-btn" data-open-create="chooser">
        ${icons.plus}<span>Создать</span>
      </button>

      <div class="side-footer">
        <div class="theme-segmented" title="Оформление">
          <button type="button" class="theme-seg-btn ${state.themeMode === 'auto' ? 'active' : ''}" data-set-theme="auto">Авто</button>
          <button type="button" class="theme-seg-btn ${state.themeMode === 'light' ? 'active' : ''}" data-set-theme="light">${icons.sun}</button>
          <button type="button" class="theme-seg-btn ${state.themeMode === 'dark' ? 'active' : ''}" data-set-theme="dark">${icons.moon}</button>
        </div>

        ${
          state.myProfile
            ? `<div class="side-profile-dock ${isMyProfileActive ? 'active' : ''}">
                 <button type="button" class="side-profile-main" data-go-tab="profile">
                   <span class="avatar-status-wrap">
                     ${renderAvatar(state.myProfile, 38)}
                     ${state.myProfile.show_online_status !== false ? `<span class="online-dot-badge" title="В сети"></span>` : ''}
                   </span>
                   <div style="min-width:0;flex:1;">
                     <div style="display:flex;align-items:center;gap:4px;">
                       <span style="font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(state.myProfile.display_name || state.myProfile.username)}</span>
                       ${state.myProfile.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
                     </div>
                     <div style="font-size:11.5px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px;">@${escapeHtml(state.myProfile.username)}</div>
                   </div>
                 </button>
                 <button type="button" class="side-profile-gear" data-open-settings="1" title="Настройки">${icons.settings}</button>
               </div>`
            : `<button type="button" class="side-user-card" style="width:100%;justify-content:space-between;padding:10px 12px;" data-open-auth="login">
                 <span style="display:flex;align-items:center;gap:10px;">
                   <span class="avatar" style="width:34px;height:34px;">${icons.profile}</span>
                   <span>
                     <span style="display:block;font-size:13.5px;font-weight:600;">Личный кабинет</span>
                     <span style="display:block;font-size:11.5px;color:var(--text-3);">Войти или создать</span>
                   </span>
                 </span>
                 ${icons.chevronRight}
               </button>`
        }
      </div>
    `;
  }

  const notifCount = (state.totalUnread || 0) + (state.pendingFollowReqCount || 0);
  const notifDot = notifCount > 0 ? `<span class="notif-dot">${notifCount > 99 ? '99+' : notifCount}</span>` : '';
  document.body?.classList?.toggle('chat-thread-active', state.tab === 'chats' && Boolean(state.activeChat));
  try {
    document.title = state.totalUnread > 0
      ? `(${state.totalUnread}) LotSell — Приватный маркетплейс и шоурум`
      : 'LotSell — Приватный маркетплейс и шоурум';
  } catch {}

  const mobHeader = document.getElementById('mobile-header-root');
  if (mobHeader) {
    mobHeader.innerHTML = `
      <button type="button" style="display:flex;align-items:center;gap:9px;" data-go-tab="market">
        <span style="width:28px;height:28px;display:inline-flex;">${LS_MARK_SVG}</span>
        <strong style="font-size:16px;letter-spacing:-0.03em;">LotSell</strong>
      </button>

      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" class="icon-btn" style="width:34px;height:34px;" data-open-search-drawer="1" title="Поиск">${icons.search}</button>
        <button type="button" class="icon-btn notif-btn" style="width:34px;height:34px;display:${state.user ? 'inline-flex' : 'none'};" data-open-notifications="1" title="Уведомления">${icons.bell}${notifDot}</button>
        <button type="button" class="icon-btn" style="width:34px;height:34px;" data-open-settings="1" title="Настройки">${icons.settings}</button>
        ${
          state.myProfile
            ? `<button type="button" data-go-tab="profile">${renderAvatar(state.myProfile, 32)}</button>`
            : `<button type="button" class="btn btn-primary btn-sm" data-open-auth="login">Войти</button>`
        }
      </div>
    `;
  }

  const topbar = document.getElementById('topbar-root');
  if (topbar) {
    const titles = {
      market: 'Маркет',
      club: 'Шоурум',
      'my-listings': 'Мои лоты',
      chats: 'Мессенджер',
      profile: 'Профиль',
    };
    const showSearch = state.tab === 'market' || state.tab === 'club';
    const topbarProfileHtml = state.myProfile
      ? `<button type="button" class="topbar-profile-pill ${isMyProfileActive ? 'active' : ''}" data-go-tab="profile" title="Открыть профиль">
           ${renderAvatar(state.myProfile, 28)}
           <span class="topbar-profile-name">${escapeHtml(state.myProfile.display_name || state.myProfile.username)}</span>
           ${state.myProfile.verified ? `<span class="verified-badge">${icons.verified}</span>` : ''}
           ${renderTrustPill(state.myProfile, myRevStat)}
         </button>`
      : `<button type="button" class="btn btn-primary btn-sm" style="height:36px;border-radius:999px;" data-open-auth="login">Войти</button>`;
    const existingInput = topbar.querySelector('[data-global-search="1"]');
    const isFocused = document.activeElement === existingInput;

    if (!existingInput) {
      topbar.innerHTML = `
        <div class="topbar-title-wrap">
          <div class="topbar-title" id="topbar-title">${titles[state.tab]}</div>
        </div>
        <div class="topbar-actions">
          <div class="search-box" id="topbar-search-wrap" style="display:${showSearch ? 'block' : 'none'};">
            ${icons.search}
            <input class="search-input" type="text" placeholder="Поиск лотов, @юзернеймов…" value="${escapeHtml(state.searchQuery)}" data-global-search="1" />
            <button type="button" class="search-clear" data-clear-search="1" style="display:${state.searchQuery ? 'inline-flex' : 'none'};">×</button>
          </div>
          <button type="button" class="icon-btn notif-btn" id="topbar-notif-btn" data-open-notifications="1" title="Уведомления" style="display:${state.user ? 'inline-flex' : 'none'};">${icons.bell}${notifDot}</button>
          <button type="button" class="icon-btn" data-open-search-drawer="1" title="Умный поиск (${shortcutLabel})">${icons.users}</button>
          <button type="button" class="icon-btn" data-open-settings="1" title="Настройки">${icons.settings}</button>
          <button type="button" class="icon-btn" id="topbar-theme-btn" data-set-theme="${eff === 'dark' ? 'light' : 'dark'}" title="Переключить тему">
            ${eff === 'dark' ? icons.sun : icons.moon}
          </button>
          <div id="topbar-profile-wrap">${topbarProfileHtml}</div>
        </div>
      `;
    } else {
      const tEl = document.getElementById('topbar-title');
      if (tEl) tEl.textContent = titles[state.tab];
      const sw = document.getElementById('topbar-search-wrap');
      if (sw) sw.style.display = showSearch ? 'block' : 'none';
      const nb = document.getElementById('topbar-notif-btn');
      if (nb) {
        nb.style.display = state.user ? 'inline-flex' : 'none';
        nb.innerHTML = `${icons.bell}${notifDot}`;
      }
      const clr = topbar.querySelector('[data-clear-search="1"]');
      if (clr) clr.style.display = state.searchQuery ? 'inline-flex' : 'none';
      if (!isFocused && existingInput.value !== state.searchQuery) existingInput.value = state.searchQuery;
      const tb = document.getElementById('topbar-theme-btn');
      if (tb) {
        tb.setAttribute('data-set-theme', eff === 'dark' ? 'light' : 'dark');
        tb.innerHTML = eff === 'dark' ? icons.sun : icons.moon;
      }
      const pw = document.getElementById('topbar-profile-wrap');
      if (pw) pw.innerHTML = topbarProfileHtml;
    }
  }

  const dock = document.getElementById('dock-root');
  if (dock) {
    dock.innerHTML = `
      <button type="button" class="dock-btn ${state.tab === 'market' ? 'active' : ''}" data-go-tab="market">
        ${icons.market}<span>Маркет</span>
      </button>
      <button type="button" class="dock-btn ${state.tab === 'club' ? 'active' : ''}" data-go-tab="club">
        ${icons.club}<span>Шоурум</span>
      </button>
      <button type="button" class="dock-create" data-open-create="chooser" aria-label="Создать">
        ${icons.plus}
      </button>
      <button type="button" class="dock-btn ${state.tab === 'chats' ? 'active' : ''}" data-go-tab="chats">
        ${icons.chat}<span>Чаты</span>${dockBadge}
      </button>
      <button type="button" class="dock-btn ${state.tab === 'profile' ? 'active' : ''}" data-go-tab="profile">
        ${icons.profile}<span>Профиль</span>
      </button>
    `;
  }
}

function renderView() {
  document.body?.classList?.toggle('chat-thread-active', state.tab === 'chats' && Boolean(state.activeChat));
  const root = document.getElementById('view-root');
  if (!root) return;

  if (state.tab === 'market') root.innerHTML = renderMarketView(state);
  else if (state.tab === 'club') root.innerHTML = renderClubView(state);
  else if (state.tab === 'my-listings') root.innerHTML = renderMyListingsView(state);
  else if (state.tab === 'chats') {
    root.innerHTML = renderChatsView(state);
    scrollMessagesToBottom();
  } else if (state.tab === 'profile') root.innerHTML = renderProfileView(state);

  const pwaBtn = document.getElementById('pwa-install-btn');
  if (pwaBtn && state.deferredInstallPrompt) pwaBtn.style.display = 'inline-flex';
}

function syncCreateFormDraft() {
  const d = state.createModal?.data;
  if (!d) return;
  const form = document.querySelector('#modal-root [data-submit-listing="1"], #modal-root [data-submit-post="1"]');
  if (!form) return;
  const fd = new FormData(form);
  if (state.createModal.kind === 'listing') {
    d.title = String(fd.get('title') ?? d.title);
    d.price = String(fd.get('price') ?? d.price);
    d.category = String(fd.get('category') ?? d.category);
    d.city = String(fd.get('city') ?? d.city);
    d.phone = String(fd.get('contact_phone') ?? d.phone ?? '');
    d.group = String(fd.get('spec_group') ?? d.group ?? '');
    d.subcat = String(fd.get('spec_subcat') ?? d.subcat ?? '');
    const nextSpecs = { ...(d.specs || {}) };
    for (const sp of CATEGORY_SPECS[d.category] || []) {
      const val = fd.get(`spec_${sp.key}`);
      if (val !== null) nextSpecs[sp.key] = String(val);
    }
    d.specs = nextSpecs;
    d.description = String(fd.get('description') ?? d.description);
  } else if (state.createModal.kind === 'post') {
    d.caption = String(fd.get('caption') ?? d.caption);
    d.attached_listing_id = String(fd.get('attached_listing_id') ?? d.attached_listing_id ?? '');
  }
}

function renderModals() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML =
    renderSearchDrawer(state) +
    renderListingModal(state) +
    renderCommentsModal(state) +
    renderStoryModal(state) +
    renderAuthModal(state) +
    renderPeopleModal(state) +
    renderCreateModal(state) +
    renderEditProfileModal(state) +
    renderSettingsModal(state) +
    renderOfferModal(state) +
    renderNotificationsModal(state) +
    renderVerifyRequestModal(state) +
    renderAdminModal(state) +
    renderCallModal(state) +
    renderLightboxModal(state);
}

function scrollMessagesToBottom() {
  const el = document.getElementById('messages-scroll');
  if (el) el.scrollTop = el.scrollHeight;
}

async function applyRouteFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const lotId = params.get('lot');
    const postId = params.get('post');
    const username = params.get('u');
    const tab = params.get('tab');

    if (lotId) {
      await openListingDetail(lotId);
      return;
    }
    if (postId) {
      state.tab = 'club';
      state.highlightedPostId = postId;
      renderChrome();
      renderView();
      setTimeout(() => {
        const esc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(postId) : postId.replace(/[^a-zA-Z0-9_-]/g, '');
        document.querySelector(`[data-post-id="${esc}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
      return;
    }
    if (username) {
      const p = await api.fetchProfileByUsername(username);
      if (p) {
        await openProfile(p.id, true);
      } else {
        showToast('Пользователь не найден');
      }
      return;
    }
    const normalizedTab = tab === 'showroom' ? 'club' : tab;
    if (normalizedTab && ['market', 'club', 'my-listings', 'chats', 'profile'].includes(normalizedTab)) {
      state.tab = normalizedTab;
      renderChrome();
      if (normalizedTab === 'profile' && state.user) {
        await openProfile(state.user.id, false);
      } else if (normalizedTab === 'my-listings' && state.user) {
        await loadMyListings();
      } else if (normalizedTab === 'chats' && state.user) {
        await loadChatsList();
      } else {
        renderView();
      }
    }
  } catch (err) {
    console.warn('applyRouteFromUrl:', err);
  }
}

// MARK: Data Loaders
async function initSession() {
  const publicLoad = Promise.all([loadMarket(), loadClub()]);
  let authCb = { confirmed: false };
  try {
    authCb = await api.consumeAuthCallbackFromUrl();
    const user = authCb.user || await api.getSessionUser();
    state.user = user;
    if (user) {
      await loadAccountData(user.id);
    }
  } catch (err) {
    console.warn('initSession:', err);
  }
  await publicLoad;
  await applyRouteFromUrl();
  if (authCb.confirmed) {
    showToast('Email подтверждён! Добро пожаловать в LotSell!');
  } else if (authCb.error) {
    showToast(authCb.error);
  }
}

async function loadAccountData(uid) {
  try {
    const [profile, favs, listingReps, postLikes, postReps, following, isAdmin, notifRes, myListings] = await Promise.all([
      api.fetchProfile(uid),
      api.fetchFavoriteIds(uid),
      api.fetchMyListingRepostIds(uid),
      api.fetchMyPostLikeIds(uid),
      api.fetchMyPostRepostIds(uid),
      api.fetchFollowingIds(uid),
      api.checkIsAdmin(uid),
      api.fetchNotifications(uid).catch(() => ({ requests: [], events: [] })),
      api.userListings(uid, true).catch(() => []),
    ]);
    state.myProfile = profile;
    state.profiles[uid] = profile;
    state.myListings = myListings || [];
    state.favoriteIds = favs;
    state.listingRepostIds = listingReps;
    state.postLikeIds = postLikes;
    state.postRepostIds = postReps;
    state.followingIds = following;
    state.isAdmin = Boolean(isAdmin);
    state.pendingFollowReqCount = notifRes.requests?.length || 0;
    ensureReviewStats([uid]).catch(() => {});
    api.updateLastSeen(uid).catch(() => {});
    clearInterval(lastSeenTimer);
    lastSeenTimer = setInterval(() => {
      if (state.user?.id && !document.hidden) {
        api.updateLastSeen(state.user.id).catch(() => {});
      }
    }, 60000);
    await loadChatsList();
    setupChatsListRealtime();
    setupIncomingCallPolling();
  } catch (err) {
    console.error('loadAccountData:', err);
  }
  renderChrome();
}

async function ensureReviewStats(ids) {
  try {
    const unique = [...new Set((ids || []).filter(Boolean).map((x) => String(x).toLowerCase()))];
    if (!unique.length) return;
    const stats = await api.fetchReviewStatsByIds(unique);
    Object.assign(state.sellerReviewStats, stats);
  } catch {}
}

async function runDrawerSearch() {
  const q = state.drawerQuery.trim();
  const qLower = q.toLowerCase();
  state.drawerBusy = true;
  renderModals();
  const focusDrawerInput = () => {
    const inp = document.querySelector('[data-drawer-search="1"]');
    if (inp) {
      inp.focus();
      const len = inp.value.length;
      inp.setSelectionRange(len, len);
    }
  };
  focusDrawerInput();

  try {
    const [users, listingsRes] = await Promise.all([
      api.searchUsers(q, state.user?.id),
      q ? api.searchListingsWithSellers(q) : Promise.resolve([]),
    ]);
    await ensureReviewStats([
      ...users.map((u) => u.id),
      ...listingsRes.map((x) => x.listing?.user_id),
    ]);
    const matchedPosts = q
      ? (state.posts || [])
          .filter((p) => {
            const author = state.profiles[p.user_id];
            const text = `${p.caption || ''} ${author?.username || ''} ${author?.display_name || ''}`.toLowerCase();
            return text.includes(qLower);
          })
          .map((post) => ({ post, author: state.profiles[post.user_id] || null }))
      : [];
    state.drawerResults = { users, listings: listingsRes, posts: matchedPosts };
  } catch {
    state.drawerResults = { users: [], listings: [], posts: [] };
  } finally {
    state.drawerBusy = false;
    renderModals();
    focusDrawerInput();
  }
}

async function loadMarket() {
  state.loadingMarket = true;
  const q = state.searchQuery.trim();
  if (state.tab === 'market') renderView();
  try {
    const matchedUsers = q ? await api.searchUsers(q, state.user?.id) : [];
    state.marketMatchedUsers = matchedUsers;
    state.listings = await api.fetchListings({
      category: state.marketFilters.category,
      group: state.marketFilters.group,
      subcat: state.marketFilters.subcat,
      query: q,
      city: state.marketFilters.city,
      minPrice: Number(state.marketFilters.minPrice) || 0,
      maxPrice: Number(state.marketFilters.maxPrice) || 0,
      sort: state.marketFilters.sort,
      verifiedOnly: state.marketFilters.verifiedOnly,
      sellerIds: matchedUsers.map((u) => u.id),
    });
    ensureReviewStats(matchedUsers.map((u) => u.id)).catch(() => {});
  } catch (err) {
    console.error('loadMarket:', err);
    showToast('Ошибка загрузки объявлений');
  } finally {
    state.loadingMarket = false;
    if (state.tab === 'market') renderView();
  }
}

async function loadMyListings() {
  if (!state.user) return;
  state.loadingMyListings = (state.myListings || []).length === 0;
  if (state.tab === 'my-listings') renderView();
  try {
    state.myListings = await api.userListings(state.user.id, true);
  } catch (err) {
    console.error('loadMyListings:', err);
  } finally {
    state.loadingMyListings = false;
    renderChrome();
    if (state.tab === 'my-listings') renderView();
  }
}

async function loadClub() {
  state.loadingClub = true;
  if (state.tab === 'club') renderView();
  try {
    const [posts, stories] = await Promise.all([
      api.fetchPosts(),
      api.fetchStories(),
    ]);
    const activeAuthors = posts.map((p) => p.user_id).filter(Boolean);
    const suggested = await api.fetchSuggestedProfiles(state.user?.id, activeAuthors);
    state.posts = posts;
    state.stories = stories;
    state.suggestedProfiles = suggested;

    const userIds = posts.map((p) => p.user_id);
    const attachedIds = posts.map((p) => p.attached_listing_id).filter(Boolean);
    const postIds = posts.map((p) => p.id);

    const [profilesMap, attachedMap, engagement] = await Promise.all([
      api.fetchProfilesByIds(userIds),
      api.fetchListingsByIds(attachedIds),
      api.fetchPostEngagement(postIds),
    ]);
    await ensureReviewStats([...userIds, ...(suggested || []).map((s) => s.id)]);
    Object.assign(state.profiles, profilesMap);
    Object.assign(state.attachedListingsMap, attachedMap);

    for (const id of postIds) {
      state.postLikesCounts[id] = engagement.likes.filter((x) => x.post_id === id).length;
      state.postViewsCounts[id] = engagement.views.filter((x) => x.post_id === id).length;
      state.postCommentsCounts[id] = engagement.comments.filter((x) => x.post_id === id).length;
    }
  } catch (err) {
    console.error('loadClub:', err);
  } finally {
    state.loadingClub = false;
    if (state.tab === 'club') renderView();
  }
}

async function loadChatsList() {
  if (!state.user) return;
  state.loadingChats = state.chatItems.length === 0;
  if (state.tab === 'chats') renderView();
  try {
    state.chatItems = await api.fetchChatItems(state.user.id);
    state.totalUnread = state.chatItems.reduce((acc, x) => acc + (x.unread || 0), 0);
  } catch (err) {
    console.error('loadChatsList:', err);
  } finally {
    state.loadingChats = false;
    renderChrome();
    if (state.tab === 'chats') renderView();
  }
}

async function openChatByItem(item) {
  stopVoiceRecording(false);
  state.chatReplyTo = null;
  state.activeChat = item;
  state.chatMessages = await api.fetchMessages(item.chat.id);
  if (state.user) {
    await api.markRead(item.chat.id, state.user.id);
    item.unread = 0;
    state.totalUnread = state.chatItems.reduce((acc, x) => acc + (x.unread || 0), 0);
    renderChrome();
  }
  renderView();
  syncUrl();
  setupActiveChatRealtime(item.chat.id);
}

async function startChatWithUser(otherId, contextListing = null) {
  if (!requireAuth()) return;
  if (otherId === state.user.id) {
    showToast('Нельзя открыть чат с самим собой');
    return;
  }
  try {
    const [chat, peer] = await Promise.all([
      api.getOrCreateChat(state.user.id, otherId),
      state.profiles[otherId] ? Promise.resolve(state.profiles[otherId]) : api.fetchProfile(otherId),
    ]);
    state.profiles[peer.id] = peer;

    if (contextListing) {
      const payload = MessagePayload.encodeListing(contextListing);
      await api.sendText(chat.id, state.user.id, payload);
    }

    clearModalState();
    state.tab = 'chats';
    renderChrome();
    renderModals();
    await loadChatsList();
    const existing = state.chatItems.find((x) => x.chat.id === chat.id) || { chat, peer, unread: 0 };
    await openChatByItem(existing);
  } catch (err) {
    showToast(err.message || 'Не удалось открыть чат');
  }
}

async function openProfile(userId, fromOther = true) {
  if (!userId && !requireAuth()) return;
  const targetId = userId || state.user.id;
  clearModalState();
  state.tab = 'profile';
  state.loadingProfile = true;
  state.profileTab = 'listings';
  renderChrome();
  renderModals();
  renderView();

  try {
    const isMe = Boolean(state.user && state.user.id === targetId);
    const [profile, listings, posts, reposts, reviews, followInfo, favListings] = await Promise.all([
      api.fetchProfile(targetId),
      api.userListings(targetId, isMe),
      api.fetchPosts(targetId),
      api.fetchUnifiedReposts(targetId),
      api.fetchReviews(targetId),
      api.fetchFollowInfo(targetId, state.user?.id),
      isMe && state.favoriteIds.size ? api.fetchListingsByIds([...state.favoriteIds]).then((m) => Object.values(m)) : Promise.resolve([]),
    ]);

    state.profiles[profile.id] = profile;
    const revCount = reviews.length;
    const avg = revCount ? reviews.reduce((a, r) => a + Number(r.rating || 0), 0) / revCount : null;
    state.sellerReviewStats[String(profile.id).toLowerCase()] = { count: revCount, avg };
    const attachedIds = posts.map((p) => p.attached_listing_id).filter(Boolean);
    if (attachedIds.length) {
      Object.assign(state.attachedListingsMap, await api.fetchListingsByIds(attachedIds));
    }

    state.profileView = {
      profile,
      listings,
      posts,
      reposts,
      reviews,
      followInfo,
      favorites: favListings,
      fromOther: Boolean(fromOther && !isMe),
    };
  } catch (err) {
    showToast('Не удалось загрузить профиль');
  } finally {
    state.loadingProfile = false;
    renderView();
    syncUrl();
  }
}

async function openListingDetail(id) {
  try {
    const listing = state.listings.find((x) => x.id === id) || (await api.fetchListingById(id));
    if (!listing) {
      showToast('Объявление не найдено');
      return;
    }
    const [seller, stats, similar] = await Promise.all([
      state.profiles[listing.user_id] ? Promise.resolve(state.profiles[listing.user_id]) : api.fetchProfile(listing.user_id).catch(() => null),
      api.fetchListingStats(listing.id),
      api.fetchSimilarListings(listing),
    ]);
    if (seller) {
      state.profiles[seller.id] = seller;
      await ensureReviewStats([seller.id]);
    }
    state.peopleModalOpen = false;
    state.listingModal = { listing, seller, stats, similar, photoIdx: 0 };
    renderModals();
    syncUrl();
    if (state.user) api.trackListingView(listing.id, state.user.id).catch(() => {});
  } catch (err) {
    showToast('Ошибка загрузки лота');
  }
}

function renderMessagesPaneOnly() {
  const el = document.getElementById('messages-scroll');
  if (!el || !state.activeChat || !state.user) return;
  const offerStatuses = {};
  for (const m of state.chatMessages) {
    const p = MessagePayload.parse(m.text);
    if (p.type === 'offerStatus' && p.offerId) offerStatuses[p.offerId] = p.status;
  }
  const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
  el.innerHTML = state.chatMessages.length
    ? state.chatMessages.map((m) => renderMessageBubble(m, m.sender_id === state.user.id, offerStatuses)).join('')
    : `<div style="margin:auto;text-align:center;color:var(--text-3);font-size:13.5px;">Начните диалог с @${escapeHtml(state.activeChat.peer.username)}</div>`;
  if (nearBottom) scrollMessagesToBottom();
}

// MARK: Живое обновление чатов
function stopRealtimeTimers() {
  clearInterval(chatPollTimer);
  chatPollTimer = null;
  clearInterval(chatsListPollTimer);
  chatsListPollTimer = null;
  clearInterval(incomingCallPollTimer);
  incomingCallPollTimer = null;
  clearInterval(lastSeenTimer);
  lastSeenTimer = null;
  cleanupCall(true);
}

function setupChatsListRealtime() {
  if (chatsListPollTimer || !state.user) return;
  chatsListPollTimer = setInterval(async () => {
    if (!state.user) return;
    try {
      const prevMap = new Map(state.chatItems.map((x) => [x.chat.id, x]));
      const next = await api.fetchChatItems(state.user.id);
      const sigBefore = state.chatItems.map((x) => `${x.chat.id}:${x.chat.last_message_at}:${x.unread}`).join('|');
      const sigAfter = next.map((x) => `${x.chat.id}:${x.chat.last_message_at}:${x.unread}`).join('|');
      if (sigBefore !== sigAfter) {
        const newlyMessaged = next.find((item) => {
          const prev = prevMap.get(item.chat.id);
          const grewUnread = item.unread > (prev?.unread || 0);
          const notCurrentlyReading = state.tab !== 'chats' || state.activeChat?.chat?.id !== item.chat.id || document.hidden;
          return grewUnread && notCurrentlyReading;
        });

        state.chatItems = next;
        state.totalUnread = next.reduce((acc, x) => acc + (x.unread || 0), 0);
        renderChrome();
        if (state.tab === 'chats' && !state.activeChat) renderView();

        if (newlyMessaged) {
          const uname = newlyMessaged.peer?.username || 'пользователь';
          const preview = MessagePayload.preview(newlyMessaged.chat.last_message);
          playTone('msg');
          showToast(`💬 @${uname}: ${preview}`, { chatId: newlyMessaged.chat.id });
          notifyBrowser(`@${uname} · LotSell`, preview, newlyMessaged.chat.id);
        }
      }
    } catch {}
  }, 4000);
}

function setupActiveChatRealtime(chatId) {
  clearInterval(chatPollTimer);
  chatPollTimer = setInterval(async () => {
    if (!state.user || state.tab !== 'chats' || state.activeChat?.chat.id !== chatId || document.hidden) return;
    try {
      const latest = await api.fetchMessages(chatId);
      const sigBefore = state.chatMessages.map((m) => `${m.id}:${m.is_read}`).join('|');
      const sigAfter = latest.map((m) => `${m.id}:${m.is_read}`).join('|');
      if (sigBefore !== sigAfter) {
        state.chatMessages = latest;
        const hasUnread = latest.some((m) => m.sender_id !== state.user.id && !m.is_read);
        if (hasUnread) {
          api.markRead(chatId, state.user.id).catch(() => {});
        }
        renderMessagesPaneOnly();
      }
    } catch {}
  }, 2500);
}

// MARK: Event Delegation
function bindEvents() {
  document.addEventListener('click', async (e) => {
    const t = e.target;

    const tabBtn = t.closest('[data-go-tab]');
    if (tabBtn) {
      const next = tabBtn.getAttribute('data-go-tab');
      if (next !== 'chats') stopVoiceRecording(false);
      state.tab = next;
      renderChrome();
      if (next === 'profile') {
        if (state.user) await openProfile(state.user.id, false);
        else {
          state.profileView = null;
          renderView();
          syncUrl();
        }
      } else if (next === 'my-listings') {
        if (state.user) await loadMyListings();
        renderView();
        syncUrl();
      } else if (next === 'chats') {
        if (state.user) await loadChatsList();
        renderView();
        syncUrl();
      } else {
        renderView();
        syncUrl();
      }
      return;
    }

    const myFiltBtn = t.closest('[data-my-listings-filter]');
    if (myFiltBtn) {
      state.myListingsFilter = myFiltBtn.getAttribute('data-my-listings-filter') || 'all';
      triggerHaptic('light');
      renderView();
      return;
    }

    const themeBtn = t.closest('[data-set-theme]');
    if (themeBtn) {
      state.themeMode = themeBtn.getAttribute('data-set-theme');
      applyTheme();
      renderChrome();
      return;
    }

    if (t.closest('[data-dismiss-hero]')) {
      state.heroDismissed = true;
      localStorage.setItem('lotsell.hero_dismissed', '1');
      renderView();
      return;
    }

    if (t.closest('[data-install-pwa]')) {
      if (state.deferredInstallPrompt) {
        state.deferredInstallPrompt.prompt();
        await state.deferredInstallPrompt.userChoice;
        state.deferredInstallPrompt = null;
        renderView();
      }
      return;
    }

    const authBtn = t.closest('[data-open-auth]');
    if (authBtn) {
      const nextMode = authBtn.getAttribute('data-open-auth');
      state.authModal = nextMode;
      state.authError = '';
      if (nextMode !== 'confirm' && nextMode !== 'login') {
        state.authNotice = '';
        state.pendingConfirmEmail = '';
      }
      renderModals();
      return;
    }

    const resendBtn = t.closest('[data-resend-confirm]');
    if (resendBtn) {
      const email = resendBtn.getAttribute('data-resend-confirm');
      if (!email) return;
      try {
        await api.resendSignupEmail(email);
        showToast('Письмо отправлено повторно!');
      } catch (err) {
        showToast(err.message || 'Не удалось отправить письмо');
      }
      return;
    }

    const toastChatBtn = t.closest('[data-open-chat-toast], [data-open-chat-from-notif]');
    if (toastChatBtn) {
      const cid = toastChatBtn.getAttribute('data-open-chat-toast') || toastChatBtn.getAttribute('data-open-chat-from-notif');
      const wrap = document.getElementById('toast-root');
      if (wrap) wrap.innerHTML = '';
      closeAllModals();
      const found = state.chatItems.find((x) => x.chat.id === cid);
      if (found) {
        state.tab = 'chats';
        renderChrome();
        await openChatByItem(found);
      }
      return;
    }

    if (t.closest('[data-enable-push]')) {
      if (typeof Notification === 'undefined') {
        showToast('Уведомления не поддерживаются в этом браузере');
        return;
      }
      if (!window.isSecureContext) {
        showToast('Системные уведомления заработают после включения HTTPS');
        return;
      }
      const perm = await Notification.requestPermission();
      renderModals();
      showToast(perm === 'granted' ? 'Уведомления включены!' : 'Разрешение не выдано');
      return;
    }

    const callBtn = t.closest('[data-start-call]');
    if (callBtn) {
      await startAudioCall(callBtn.getAttribute('data-start-call'));
      return;
    }

    if (t.closest('[data-accept-call]')) {
      await acceptIncomingCall();
      return;
    }

    if (t.closest('[data-decline-call]')) {
      await endActiveCall('declined');
      return;
    }

    if (t.closest('[data-end-call]')) {
      await endActiveCall('ended');
      return;
    }

    if (t.closest('[data-mute-call]')) {
      toggleCallMute();
      return;
    }

    if (t.closest('[data-speaker-call]')) {
      await toggleCallSpeaker();
      return;
    }

    if (t.closest('[data-minimize-call]')) {
      toggleCallMinimize();
      return;
    }

    if (t.closest('[data-open-call-chat]') && state.activeCall?.peer?.id) {
      const peerId = state.activeCall.peer.id;
      state.activeCall.minimized = true;
      await startChatWithUser(peerId, null);
      renderModals();
      return;
    }

    if (t.classList?.contains('modal-backdrop') || t.closest('[data-close-modal]')) {
      closeAllModals();
      return;
    }

    if (t.hasAttribute?.('data-search-backdrop') || t.closest('[data-close-drawer]')) {
      state.searchDrawerOpen = false;
      renderChrome();
      renderModals();
      return;
    }

    if (t.closest('[data-open-search-drawer]')) {
      triggerHaptic('light');
      clearModalState();
      state.searchDrawerOpen = true;
      renderChrome();
      await runDrawerSearch();
      return;
    }

    const drawerScopeBtn = t.closest('[data-drawer-scope]');
    if (drawerScopeBtn) {
      state.drawerScope = drawerScopeBtn.getAttribute('data-drawer-scope');
      triggerHaptic('light');
      renderModals();
      return;
    }

    if (t.closest('[data-clear-drawer-search]')) {
      state.drawerQuery = '';
      await runDrawerSearch();
      return;
    }

    const drawerShortcut = t.closest('[data-drawer-shortcut-cat]');
    if (drawerShortcut) {
      state.marketFilters.category = drawerShortcut.getAttribute('data-drawer-shortcut-cat') || 'Все';
      state.marketFilters.group = drawerShortcut.getAttribute('data-drawer-shortcut-group') || '';
      state.marketFilters.subcat = drawerShortcut.getAttribute('data-drawer-shortcut-subcat') || '';
      state.searchDrawerOpen = false;
      state.tab = 'market';
      triggerHaptic('light');
      renderChrome();
      renderModals();
      await loadMarket();
      syncUrl();
      return;
    }

    const drawerPostBtn = t.closest('[data-open-showroom-post]');
    if (drawerPostBtn) {
      state.highlightedPostId = drawerPostBtn.getAttribute('data-open-showroom-post');
      state.searchDrawerOpen = false;
      state.tab = 'club';
      triggerHaptic('light');
      renderChrome();
      renderModals();
      renderView();
      syncUrl();
      return;
    }

    if (t.closest('[data-open-settings]')) {
      triggerHaptic('light');
      clearModalState();
      state.settingsModalOpen = true;
      renderChrome();
      renderModals();
      return;
    }

    const prefToggle = t.closest('[data-pref-toggle]');
    if (prefToggle) {
      const key = prefToggle.getAttribute('data-pref-toggle');
      const prefs = loadPrefs();
      prefs[key] = !prefs[key];
      savePrefs(prefs);
      localStorage.setItem('lotsell.smart_prompt_configured', '1');
      state.smartPromptConfigured = true;
      triggerHaptic('medium');
      if (key === 'sounds' && prefs.sounds) playTone('msg');
      renderModals();
      return;
    }

    const privacyToggle = t.closest('[data-privacy-toggle]');
    if (privacyToggle && state.user && state.myProfile) {
      const field = privacyToggle.getAttribute('data-privacy-toggle');
      const cur = field === 'show_online_status' ? state.myProfile[field] !== false : Boolean(state.myProfile[field]);
      const nextVal = !cur;
      triggerHaptic('medium');
      try {
        state.myProfile = await api.updateProfile(state.user.id, { [field]: nextVal });
        state.profiles[state.user.id] = state.myProfile;
        if (state.profileView?.profile?.id === state.user.id) state.profileView.profile = state.myProfile;
        renderModals();
        showToast('Настройка приватности сохранена');
      } catch (err) {
        showToast(err.message || 'Не удалось сохранить настройку');
      }
      return;
    }

    if (t.closest('[data-enable-smart-prefs]')) {
      const prefs = loadPrefs();
      prefs.haptics = true;
      prefs.sounds = true;
      savePrefs(prefs);
      triggerHaptic('medium');
      if (typeof Notification !== 'undefined' && window.isSecureContext && Notification.permission === 'default') {
        await Notification.requestPermission().catch(() => {});
      }
      localStorage.setItem('lotsell.smart_prompt_dismissed', '1');
      localStorage.setItem('lotsell.smart_prompt_configured', '1');
      state.smartPromptDismissed = true;
      state.smartPromptConfigured = true;
      renderView();
      renderModals();
      showToast('Уведомления и тактильный отклик настроены');
      return;
    }

    if (t.closest('[data-dismiss-smart-prefs]')) {
      localStorage.setItem('lotsell.smart_prompt_dismissed', '1');
      state.smartPromptDismissed = true;
      renderView();
      return;
    }

    const vToggle = t.closest('[data-voice-toggle]');
    if (vToggle) {
      toggleVoicePlayback(vToggle.getAttribute('data-voice-toggle'));
      return;
    }

    const vSeek = t.closest('[data-voice-seek]');
    if (vSeek) {
      seekVoiceMessage(vSeek.getAttribute('data-voice-seek'), e.clientX, vSeek);
      return;
    }

    const vSpeed = t.closest('[data-voice-speed]');
    if (vSpeed) {
      cycleVoiceSpeed(vSpeed.getAttribute('data-voice-speed'));
      return;
    }

    if (t.closest('[data-clear-search]')) {
      state.searchQuery = '';
      syncSearchInputsUI();
      loadMarket();
      if (state.tab === 'club') renderView();
      return;
    }

    if (t.closest('[data-toggle-market-filters]')) {
      state.marketFiltersOpen = !state.marketFiltersOpen;
      triggerHaptic('light');
      renderView();
      return;
    }

    const catBtn = t.closest('[data-cat]');
    if (catBtn) {
      state.marketFilters.category = catBtn.getAttribute('data-cat');
      state.marketFilters.group = '';
      state.marketFilters.subcat = '';
      triggerHaptic('light');
      loadMarket();
      return;
    }

    const groupBtn = t.closest('[data-market-group]');
    if (groupBtn) {
      state.marketFilters.group = groupBtn.getAttribute('data-market-group') || '';
      state.marketFilters.subcat = '';
      triggerHaptic('light');
      loadMarket();
      return;
    }

    const subcatBtn = t.closest('[data-market-subcat]');
    if (subcatBtn) {
      state.marketFilters.subcat = subcatBtn.getAttribute('data-market-subcat') || '';
      triggerHaptic('light');
      loadMarket();
      return;
    }

    if (t.closest('[data-filter-verified]')) {
      state.marketFilters.verifiedOnly = !state.marketFilters.verifiedOnly;
      triggerHaptic('light');
      loadMarket();
      return;
    }

    if (t.closest('[data-reset-market], [data-reset-market-filters]')) {
      state.searchQuery = '';
      state.marketFilters = {
        category: 'Все',
        group: '',
        subcat: '',
        city: '',
        minPrice: '',
        maxPrice: '',
        sort: 'newest',
        verifiedOnly: false,
      };
      syncSearchInputsUI();
      loadMarket();
      return;
    }

    if (t.closest('[data-reset-showroom]')) {
      state.clubFilter = 'all';
      state.clubHashtag = '';
      state.highlightedPostId = null;
      state.searchQuery = '';
      syncSearchInputsUI();
      renderView();
      return;
    }

    const shareListingBtn = t.closest('[data-share-listing]');
    if (shareListingBtn) {
      const lid = shareListingBtn.getAttribute('data-share-listing');
      const url = `${window.location.origin}${window.location.pathname}?lot=${encodeURIComponent(lid)}`;
      await shareLink(url, state.listingModal?.listing?.title || 'Лот на LotSell');
      return;
    }

    const sharePostBtn = t.closest('[data-share-post]');
    if (sharePostBtn) {
      const pid = sharePostBtn.getAttribute('data-share-post');
      const url = `${window.location.origin}${window.location.pathname}?tab=showroom&post=${encodeURIComponent(pid)}`;
      await shareLink(url, 'Пост в Шоуруме LotSell');
      return;
    }

    const shareProfileBtn = t.closest('[data-share-profile]');
    if (shareProfileBtn) {
      const uname = shareProfileBtn.getAttribute('data-share-profile');
      const url = `${window.location.origin}${window.location.pathname}?u=${encodeURIComponent(uname)}`;
      await shareLink(url, `@${uname} в LotSell`);
      return;
    }

    if (t.closest('[data-open-notifications]')) {
      if (!requireAuth()) return;
      state.notificationsModal = { loading: true, requests: [], events: [] };
      renderModals();
      try {
        const data = await api.fetchNotifications(state.user.id);
        state.pendingFollowReqCount = data.requests?.length || 0;
        renderChrome();
        if (state.notificationsModal) {
          state.notificationsModal = { loading: false, ...data };
          renderModals();
        }
      } catch {
        showToast('Не удалось загрузить уведомления');
        closeAllModals();
      }
      return;
    }

    const acceptReqBtn = t.closest('[data-accept-req]');
    if (acceptReqBtn && state.user && state.notificationsModal) {
      const rid = acceptReqBtn.getAttribute('data-accept-req');
      try {
        await api.acceptFollowRequest(rid, state.user.id);
        state.notificationsModal.requests = state.notificationsModal.requests.filter((r) => r.profile.id !== rid);
        state.pendingFollowReqCount = state.notificationsModal.requests.length;
        renderChrome();
        renderModals();
        showToast('Запрос в подписчики принят');
      } catch (err) {
        showToast(err.message || 'Не удалось принять запрос');
      }
      return;
    }

    const declineReqBtn = t.closest('[data-decline-req]');
    if (declineReqBtn && state.user && state.notificationsModal) {
      const rid = declineReqBtn.getAttribute('data-decline-req');
      await api.declineFollowRequest(rid, state.user.id);
      state.notificationsModal.requests = state.notificationsModal.requests.filter((r) => r.profile.id !== rid);
      state.pendingFollowReqCount = state.notificationsModal.requests.length;
      renderChrome();
      renderModals();
      showToast('Запрос отклонён');
      return;
    }

    if (t.closest('[data-open-verify-req]')) {
      if (!requireAuth()) return;
      const existing = await api.fetchMyVerificationRequest(state.user.id);
      state.verifyModal = { existing };
      renderModals();
      return;
    }

    if (t.closest('[data-open-admin]')) {
      if (!requireAuth() || !state.isAdmin) return;
      state.adminModal = { loading: true, requests: [], reports: [] };
      renderModals();
      try {
        const dash = await api.adminFetchDashboard();
        if (state.adminModal) {
          state.adminModal = { loading: false, ...dash };
          renderModals();
        }
      } catch (err) {
        showToast(err.message || 'Не удалось открыть админку');
        closeAllModals();
      }
      return;
    }

    const adminVerifyBtn = t.closest('[data-admin-verify]');
    if (adminVerifyBtn && state.isAdmin) {
      const uid = adminVerifyBtn.getAttribute('data-admin-verify');
      const next = adminVerifyBtn.getAttribute('data-next') === '1';
      try {
        const updated = await api.adminSetVerified(uid, next);
        if (updated) {
          state.profiles[uid] = updated;
          if (state.profileView?.profile?.id === uid) state.profileView.profile = updated;
          if (state.myProfile?.id === uid) state.myProfile = updated;
        }
        renderChrome();
        renderView();
        renderModals();
        showToast(next ? 'Галочка выдана ✓' : 'Галочка снята');
      } catch (err) {
        showToast(err.message || 'Не удалось изменить верификацию');
      }
      return;
    }

    const adminPromoteBtn = t.closest('[data-admin-promote]');
    if (adminPromoteBtn && state.isAdmin) {
      const lid = adminPromoteBtn.getAttribute('data-admin-promote');
      const next = adminPromoteBtn.getAttribute('data-promoted') === '1';
      try {
        const updated = await api.adminSetPromoted(lid, next);
        if (state.listingModal?.listing?.id === lid && updated) {
          state.listingModal.listing = updated;
        }
        renderModals();
        loadMarket();
        showToast(next ? 'Лот поднят в TOP' : 'Снято из TOP');
      } catch (err) {
        showToast(err.message || 'Не удалось обновить статус TOP');
      }
      return;
    }

    const adminResolveBtn = t.closest('[data-admin-resolve-req]');
    if (adminResolveBtn && state.isAdmin && state.adminModal) {
      const reqId = adminResolveBtn.getAttribute('data-admin-resolve-req');
      const uid = adminResolveBtn.getAttribute('data-uid');
      const approve = adminResolveBtn.getAttribute('data-approve') === '1';
      try {
        await api.adminResolveVerificationRequest(reqId, uid, approve);
        const row = state.adminModal.requests.find((r) => r.id === reqId);
        if (row) row.status = approve ? 'approved' : 'rejected';
        if (approve && state.profiles[uid]) state.profiles[uid].verified = true;
        if (approve && state.profileView?.profile?.id === uid) state.profileView.profile.verified = true;
        renderModals();
        renderView();
        showToast(approve ? 'Верификация одобрена ✓' : 'Заявка отклонена');
      } catch (err) {
        showToast(err.message || 'Ошибка обработки заявки');
      }
      return;
    }

    const clubFilterBtn = t.closest('[data-club-filter]');
    if (clubFilterBtn) {
      const f = clubFilterBtn.getAttribute('data-club-filter');
      if (f === 'following' && !requireAuth()) return;
      state.clubFilter = f;
      state.highlightedPostId = null;
      renderView();
      return;
    }

    const tagBtn = t.closest('[data-hashtag]');
    if (tagBtn) {
      state.clubHashtag = tagBtn.getAttribute('data-hashtag');
      state.highlightedPostId = null;
      state.tab = 'club';
      renderChrome();
      renderView();
      syncUrl();
      return;
    }

    if (t.closest('[data-clear-hashtag]')) {
      state.clubHashtag = '';
      state.highlightedPostId = null;
      renderView();
      return;
    }

    const mentionBtn = t.closest('[data-mention]');
    if (mentionBtn) {
      const prof = await api.fetchProfileByUsername(mentionBtn.getAttribute('data-mention'));
      if (prof) openProfile(prof.id, true);
      else showToast('Пользователь не найден');
      return;
    }

    const favBtn = t.closest('[data-toggle-fav]');
    if (favBtn) {
      e.stopPropagation();
      if (!requireAuth()) return;
      const id = favBtn.getAttribute('data-toggle-fav');
      const cur = state.favoriteIds.has(id);
      if (cur) state.favoriteIds.delete(id);
      else state.favoriteIds.add(id);
      renderView();
      renderModals();
      api.toggleFavorite(state.user.id, id, cur).catch(() => {});
      return;
    }

    const repListingBtn = t.closest('[data-toggle-listing-repost]');
    if (repListingBtn) {
      if (!requireAuth()) return;
      const id = repListingBtn.getAttribute('data-toggle-listing-repost');
      const cur = state.listingRepostIds.has(id);
      if (cur) state.listingRepostIds.delete(id);
      else state.listingRepostIds.add(id);
      renderModals();
      api.toggleListingRepost(state.user.id, id, cur).catch(() => {});
      showToast(cur ? 'Удалено из репостов' : 'Репост добавлен в профиль');
      return;
    }

    const openListingEl = t.closest('[data-open-listing]');
    if (openListingEl) {
      openListingDetail(openListingEl.getAttribute('data-open-listing'));
      return;
    }

    const detPhotoBtn = t.closest('[data-detail-photo]');
    if (detPhotoBtn && state.listingModal) {
      state.listingModal.photoIdx = Number(detPhotoBtn.getAttribute('data-detail-photo')) || 0;
      renderModals();
      return;
    }

    const detStepBtn = t.closest('[data-detail-photo-step]');
    if (detStepBtn && state.listingModal) {
      const photos = Array.isArray(state.listingModal.listing.photos) ? state.listingModal.listing.photos : [];
      if (photos.length > 1) {
        const step = Number(detStepBtn.getAttribute('data-detail-photo-step')) || 1;
        state.listingModal.photoIdx = (state.listingModal.photoIdx + step + photos.length) % photos.length;
        renderModals();
      }
      return;
    }

    const openLbBtn = t.closest('[data-open-lightbox]');
    if (openLbBtn && state.listingModal) {
      const photos = Array.isArray(state.listingModal.listing.photos) ? state.listingModal.listing.photos : [];
      if (photos.length) {
        const idx = Number(openLbBtn.getAttribute('data-open-lightbox')) || 0;
        state.lightboxModal = { photos, index: idx, title: state.listingModal.listing.title };
        renderModals();
      }
      return;
    }

    const openPostLbBtn = t.closest('[data-open-post-lightbox]');
    if (openPostLbBtn) {
      const pid = openPostLbBtn.getAttribute('data-open-post-lightbox');
      const post = state.posts.find((x) => x.id === pid) || state.profileView?.posts?.find((x) => x.id === pid);
      if (post) {
        const photos = Array.isArray(post.photos) && post.photos.length ? post.photos : post.photo_url ? [post.photo_url] : [];
        if (photos.length) {
          const slideIdx = state.postSlides[pid] || 0;
          state.lightboxModal = { photos, index: slideIdx, title: 'Фото из Шоурума' };
          renderModals();
        }
      }
      return;
    }

    if (t.closest('[data-close-lightbox]') || (t.hasAttribute?.('data-lightbox-backdrop') && !t.closest('.lightbox-img'))) {
      state.lightboxModal = null;
      renderModals();
      return;
    }

    const lbStepBtn = t.closest('[data-lightbox-step]');
    if (lbStepBtn && state.lightboxModal?.photos?.length) {
      const step = Number(lbStepBtn.getAttribute('data-lightbox-step')) || 1;
      const n = state.lightboxModal.photos.length;
      state.lightboxModal.index = (state.lightboxModal.index + step + n) % n;
      renderModals();
      return;
    }

    const lbIdxBtn = t.closest('[data-lightbox-index]');
    if (lbIdxBtn && state.lightboxModal) {
      state.lightboxModal.index = Number(lbIdxBtn.getAttribute('data-lightbox-index')) || 0;
      renderModals();
      return;
    }

    const msgSellerBtn = t.closest('[data-message-seller]');
    if (msgSellerBtn && state.listingModal) {
      await startChatWithUser(state.listingModal.listing.user_id, state.listingModal.listing);
      return;
    }

    const offerModalBtn = t.closest('[data-offer-modal]');
    if (offerModalBtn && state.listingModal) {
      if (!requireAuth()) return;
      state.offerModal = { mode: 'offer', listing: state.listingModal.listing };
      renderModals();
      return;
    }

    const msgUserBtn = t.closest('[data-message-user]');
    if (msgUserBtn) {
      await startChatWithUser(msgUserBtn.getAttribute('data-message-user'));
      return;
    }

    const openProfBtn = t.closest('[data-open-profile]');
    if (openProfBtn) {
      await openProfile(openProfBtn.getAttribute('data-open-profile'), true);
      return;
    }

    if (t.closest('[data-back-my-profile]')) {
      await openProfile(state.user?.id, false);
      return;
    }

    const profTabBtn = t.closest('[data-profile-tab]');
    if (profTabBtn) {
      state.profileTab = profTabBtn.getAttribute('data-profile-tab');
      renderView();
      return;
    }

    const followBtn = t.closest('[data-toggle-follow]');
    if (followBtn && state.profileView?.profile) {
      if (!requireAuth()) return;
      const target = state.profileView.profile;
      const fi = state.profileView.followInfo;
      const res = await api.toggleFollow(state.user.id, target, fi.isFollowing, fi.isRequested);
      fi.isFollowing = res.isFollowing;
      fi.isRequested = res.isRequested;
      if (res.isFollowing) {
        fi.followersCount += 1;
        state.followingIds.add(target.id);
      } else if (state.followingIds.has(target.id)) {
        fi.followersCount = Math.max(0, fi.followersCount - 1);
        state.followingIds.delete(target.id);
      }
      renderView();
      return;
    }

    const revealPhoneBtn = t.closest('[data-reveal-phone]');
    if (revealPhoneBtn) {
      const box = revealPhoneBtn.closest('.phone-reveal-box');
      if (box) {
        const num = box.getAttribute('data-phone') || '';
        const tel = box.getAttribute('data-tel') || num;
        box.innerHTML = `<a class="phone-revealed-link" href="tel:${escapeHtml(tel)}">📞 ${escapeHtml(num)}</a><button type="button" class="btn-outline" style="height:30px;padding:0 10px;font-size:12px" data-copy-text="${escapeHtml(num)}">Копировать</button>`;
        triggerHaptic('light');
      }
      return;
    }

    const copyVinLink = t.closest('[data-copy-vin-link]');
    if (copyVinLink) {
      const vinTxt = copyVinLink.getAttribute('data-copy-vin-link') || '';
      if (vinTxt && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(vinTxt).then(() => showToast('VIN скопирован — вставьте его на открывшейся странице')).catch(() => {});
      }
      triggerHaptic('light');
      return;
    }

    const copyTextBtn = t.closest('[data-copy-text]');
    if (copyTextBtn) {
      const txt = copyTextBtn.getAttribute('data-copy-text') || '';
      if (txt && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast('Скопировано')).catch(() => {});
      } else if (txt) {
        showToast(txt);
      }
      triggerHaptic('light');
      return;
    }

    const confirmDealBtn = t.closest('[data-confirm-deal-chat]');
    if (confirmDealBtn) {
      if (!requireAuth() || !state.activeChat) return;
      const peer = state.profiles[state.activeChat.otherId];
      const peerName = peer?.display_name || peer?.username || 'пользователем';
      if (!confirm(`Подтвердить состоявшуюся сделку с ${peerName}? После этого покупатель сможет оставить проверенный отзыв.`)) return;
      try {
        const listing = state.activeChat.listingId ? state.listings.find((l) => String(l.id) === String(state.activeChat.listingId)) : null;
        const msg = await api.sendMessage({
          senderId: state.user.id,
          receiverId: state.activeChat.otherId,
          listingId: state.activeChat.listingId || null,
          content: MessagePayload.encodeDealDone(listing?.title || ''),
        });
        state.chatMessages.push(msg);
        renderView();
        scrollChatToBottom();
        triggerHaptic('success');
        showToast('Сделка подтверждена');
        loadChatsList().catch(() => {});
      } catch (err) {
        showToast(err.message || 'Не удалось подтвердить сделку');
      }
      return;
    }

    const openReviewBtn = t.closest('[data-open-review]');
    if (openReviewBtn) {
      if (!requireAuth()) return;
      const sellerId = openReviewBtn.getAttribute('data-open-review');
      state.offerModal = {
        mode: 'review',
        sellerId,
        checking: true,
        rating: 5,
        comment: '',
      };
      renderModals();
      api.checkCanReviewSeller(state.user.id, sellerId).then((res) => {
        if (!state.offerModal || state.offerModal.mode !== 'review' || state.offerModal.sellerId !== sellerId) return;
        if (!res.allowed) {
          state.offerModal.checking = false;
          state.offerModal.blockedReason = res.reason || 'Отзыв недоступен';
          renderModals();
          return;
        }
        state.offerModal.checking = false;
        state.offerModal.verifiedDeal = Boolean(res.verifiedDeal);
        state.offerModal.alreadyReviewed = Boolean(res.alreadyReviewed);
        if (res.existingReview) {
          state.offerModal.rating = Number(res.existingReview.rating) || 5;
          state.offerModal.comment = res.existingReview.comment || '';
        }
        renderModals();
      }).catch(() => {
        if (!state.offerModal || state.offerModal.mode !== 'review' || state.offerModal.sellerId !== sellerId) return;
        state.offerModal.checking = false;
        renderModals();
      });
      return;
    }

    if (t.closest('[data-open-edit-profile]')) {
      state.editProfileDraft = null;
      state.editProfileError = '';
      state.editProfileOpen = true;
      renderModals();
      return;
    }

    if (t.closest('[data-sign-out]')) {
      stopRealtimeTimers();
      stopVoiceRecording(false);
      parkMicStream(true);
      await api.signOut();
      state.user = null;
      state.myProfile = null;
      state.myListings = [];
      state.isAdmin = false;
      state.pendingFollowReqCount = 0;
      state.chatItems = [];
      state.activeChat = null;
      state.chatReplyTo = null;
      state.totalUnread = 0;
      state.profileView = null;
      renderChrome();
      renderView();
      syncUrl();
      showToast('Вы вышли из аккаунта');
      return;
    }

    // People modal
    if (t.closest('[data-open-people]')) {
      state.peopleModalOpen = true;
      state.peopleMode = 'users';
      state.peopleQuery = '';
      state.peopleResults = await api.searchUsers('', state.user?.id);
      state.peopleListingsResults = [];
      renderModals();
      return;
    }

    const peopleModeBtn = t.closest('[data-people-mode]');
    if (peopleModeBtn) {
      state.peopleMode = peopleModeBtn.getAttribute('data-people-mode');
      if (state.peopleMode === 'listings') {
        state.peopleListingsResults = await api.searchListingsWithSellers(state.peopleQuery);
      } else {
        state.peopleResults = await api.searchUsers(state.peopleQuery, state.user?.id);
      }
      renderModals();
      return;
    }

    // Create / Edit Modals
    const createBtn = t.closest('[data-open-create]');
    if (createBtn) {
      if (!requireAuth()) return;
      const kind = createBtn.getAttribute('data-open-create');
      if (kind === 'chooser') {
        state.createModal = { kind: 'chooser' };
      } else if (kind === 'listing') {
        state.createModal = {
          kind: 'listing',
          busy: false,
          data: {
            id: null,
            title: '',
            price: '',
            category: 'Авто',
            group: getGroupsForCategory('Авто')[0] || '',
            subcat: '',
            specs: {},
            city: state.myProfile?.city || 'Москва',
            phone: '',
            description: '',
            photos: [],
          },
        };
      } else if (kind === 'post') {
        state.myListingsForAttach = await api.userListings(state.user.id, false);
        state.createModal = {
          kind: 'post',
          busy: false,
          data: { id: null, caption: '', attached_listing_id: '', photos: [] },
        };
      }
      renderModals();
      return;
    }

    const editListingBtn = t.closest('[data-edit-listing]');
    if (editListingBtn && state.listingModal) {
      const l = state.listingModal.listing;
      const parsed = parseListingSpecs(l);
      state.listingModal = null;
      state.createModal = {
        kind: 'listing',
        busy: false,
        data: {
          id: l.id,
          title: l.title,
          price: String(l.price),
          category: l.category,
          group: parsed.group || getGroupsForCategory(l.category)[0] || '',
          subcat: parsed.subcat || '',
          specs: parsed.rawMap || {},
          city: l.city,
          phone: parsed.phone || '',
          description: l.description || '',
          photos: (l.photos || []).map((url) => ({ existingUrl: url, previewUrl: url })),
        },
      };
      renderModals();
      return;
    }

    const delListingBtn = t.closest('[data-delete-listing]');
    if (delListingBtn) {
      const id = delListingBtn.getAttribute('data-delete-listing');
      if (!confirm('Удалить это объявление?')) return;
      await api.deleteListing(id);
      state.myListings = (state.myListings || []).filter((x) => x.id !== id);
      state.listingModal = null;
      renderChrome();
      renderModals();
      syncUrl();
      showToast('Объявление удалено');
      await loadMarket();
      if (state.tab === 'my-listings') renderView();
      if (state.tab === 'profile') {
        await openProfile(state.profileView?.profile?.id || state.user.id, state.profileView?.fromOther ?? false);
      }
      return;
    }

    const editPostBtn = t.closest('[data-edit-post]');
    if (editPostBtn) {
      if (!requireAuth()) return;
      const pid = editPostBtn.getAttribute('data-edit-post');
      const post = state.posts.find((x) => x.id === pid) || state.profileView?.posts.find((x) => x.id === pid);
      if (!post) return;
      state.myListingsForAttach = await api.userListings(state.user.id, false);
      const urls = [...new Set([...(post.photos || []), post.photo_url].filter(Boolean))];
      state.createModal = {
        kind: 'post',
        busy: false,
        data: {
          id: post.id,
          caption: post.caption || '',
          attached_listing_id: post.attached_listing_id || '',
          photos: urls.map((u) => ({ existingUrl: u, previewUrl: u })),
        },
      };
      renderModals();
      return;
    }

    const delPostBtn = t.closest('[data-delete-post]');
    if (delPostBtn) {
      const pid = delPostBtn.getAttribute('data-delete-post');
      if (!confirm('Удалить этот пост из Шоурума?')) return;
      await api.deletePost(pid);
      state.posts = state.posts.filter((x) => x.id !== pid);
      if (state.profileView) {
        state.profileView.posts = state.profileView.posts.filter((x) => x.id !== pid);
      }
      renderView();
      showToast('Пост удалён');
      return;
    }

    const rmPhotoBtn = t.closest('[data-remove-upload-photo]');
    if (rmPhotoBtn && state.createModal?.data) {
      syncCreateFormDraft();
      const idx = Number(rmPhotoBtn.getAttribute('data-remove-upload-photo'));
      state.createModal.data.photos.splice(idx, 1);
      renderModals();
      return;
    }

    // Post interactions
    const slidePrev = t.closest('[data-slide-prev]');
    if (slidePrev) {
      const pid = slidePrev.getAttribute('data-slide-prev');
      state.postSlides[pid] = Math.max(0, (state.postSlides[pid] || 0) - 1);
      renderView();
      return;
    }
    const slideNext = t.closest('[data-slide-next]');
    if (slideNext) {
      const pid = slideNext.getAttribute('data-slide-next');
      state.postSlides[pid] = (state.postSlides[pid] || 0) + 1;
      renderView();
      return;
    }

    const likePostBtn = t.closest('[data-like-post]');
    if (likePostBtn) {
      if (!requireAuth()) return;
      const pid = likePostBtn.getAttribute('data-like-post');
      const cur = state.postLikeIds.has(pid);
      if (cur) {
        state.postLikeIds.delete(pid);
        state.postLikesCounts[pid] = Math.max(0, (state.postLikesCounts[pid] || 1) - 1);
      } else {
        state.postLikeIds.add(pid);
        state.postLikesCounts[pid] = (state.postLikesCounts[pid] || 0) + 1;
      }
      renderView();
      api.togglePostLike(state.user.id, pid, cur).catch(() => {});
      return;
    }

    const repPostBtn = t.closest('[data-repost-post]');
    if (repPostBtn) {
      if (!requireAuth()) return;
      const pid = repPostBtn.getAttribute('data-repost-post');
      const cur = state.postRepostIds.has(pid);
      if (cur) state.postRepostIds.delete(pid);
      else state.postRepostIds.add(pid);
      renderView();
      api.togglePostRepost(state.user.id, pid, cur).catch(() => {});
      return;
    }

    const comBtn = t.closest('[data-comment-post]');
    if (comBtn) {
      const pid = comBtn.getAttribute('data-comment-post');
      const items = await api.fetchComments(pid);
      state.commentsModal = { postId: pid, items };
      renderModals();
      if (state.user) api.trackPostView(pid, state.user.id).catch(() => {});
      return;
    }

    // Stories
    const openStoryBtn = t.closest('[data-open-story]');
    if (openStoryBtn) {
      const idx = Number(openStoryBtn.getAttribute('data-open-story'));
      if (state.stories[idx]) {
        state.storyModal = { group: state.stories[idx], index: 0 };
        renderModals();
      }
      return;
    }
    if (t.closest('[data-story-prev]') && state.storyModal) {
      state.storyModal.index = Math.max(0, state.storyModal.index - 1);
      renderModals();
      return;
    }
    if (t.closest('[data-story-next]') && state.storyModal) {
      state.storyModal.index = Math.min(state.storyModal.group.items.length - 1, state.storyModal.index + 1);
      renderModals();
      return;
    }

    // Chats
    const folderBtn = t.closest('[data-chat-folder]');
    if (folderBtn) {
      state.chatFolder = folderBtn.getAttribute('data-chat-folder');
      renderView();
      return;
    }

    const openChatBtn = t.closest('[data-open-chat]');
    if (openChatBtn) {
      const cid = openChatBtn.getAttribute('data-open-chat');
      const found = state.chatItems.find((x) => x.chat.id === cid);
      if (found) await openChatByItem(found);
      return;
    }

    if (t.closest('[data-close-chat]')) {
      clearInterval(chatPollTimer);
      chatPollTimer = null;
      stopVoiceRecording(false);
      state.chatReplyTo = null;
      state.activeChat = null;
      renderView();
      return;
    }

    const replyMsgBtn = t.closest('[data-reply-msg]');
    if (replyMsgBtn && state.activeChat) {
      const mid = replyMsgBtn.getAttribute('data-reply-msg');
      const m = state.chatMessages.find((x) => x.id === mid);
      if (m) {
        const parsed = MessagePayload.parse(m.text);
        let snippet = m.voice_url ? '🎤 Голосовое сообщение' : (m.text || '');
        if (parsed.type === 'text') snippet = parsed.text;
        else if (parsed.type === 'reply') snippet = parsed.body;
        else if (parsed.type === 'forwarded') snippet = parsed.body;
        else if (parsed.type === 'photo') snippet = '📷 Фото';
        else if (parsed.type === 'listing') snippet = `🏷 ${parsed.title}`;
        else if (parsed.type === 'offer') snippet = `💎 Предложение ${parsed.price} ₽`;
        else if (parsed.type === 'escrow') snippet = `🛡 Сделка ${parsed.price} ₽`;
        else if (parsed.type === 'call') snippet = parsed.status === 'missed' ? '📞 Пропущенный звонок' : parsed.status === 'declined' ? '📞 Отклонённый звонок' : '📞 Звонок';
        else if (parsed.type === 'dealDone') snippet = `🤝 Сделка подтверждена${parsed.note ? `: ${parsed.note}` : ''}`;
        const author = m.sender_id === state.user?.id
          ? (state.myProfile?.username || 'вы')
          : (state.activeChat.peer?.username || 'пользователь');
        state.chatReplyTo = { id: m.id, author, snippet: String(snippet).slice(0, 80) };
        renderView();
        document.querySelector('[data-composer-input="1"]')?.focus();
      }
      return;
    }

    if (t.closest('[data-cancel-reply]')) {
      state.chatReplyTo = null;
      renderView();
      return;
    }

    if (t.closest('[data-voice-start]')) {
      await startVoiceRecording();
      return;
    }

    if (t.closest('[data-voice-stop]')) {
      stopVoiceRecording(true);
      return;
    }

    if (t.closest('[data-voice-cancel]')) {
      stopVoiceRecording(false);
      return;
    }

    const offerReplyBtn = t.closest('[data-offer-reply]');
    if (offerReplyBtn && state.activeChat && state.user) {
      const status = offerReplyBtn.getAttribute('data-offer-reply');
      const offerId = offerReplyBtn.getAttribute('data-offer-id');
      const price = Number(offerReplyBtn.getAttribute('data-offer-price'));
      const msg = await api.sendText(state.activeChat.chat.id, state.user.id, MessagePayload.encodeOfferStatus(offerId, status, price));
      state.chatMessages.push(msg);
      renderView();
      return;
    }

    const delMsgBtn = t.closest('[data-del-msg]');
    if (delMsgBtn && state.activeChat) {
      const mid = delMsgBtn.getAttribute('data-del-msg');
      const wasLatest = state.chatMessages.at(-1)?.id === mid;
      state.chatMessages = state.chatMessages.filter((m) => m.id !== mid);
      const prev = state.chatMessages.at(-1) || null;
      renderView();
      await api.deleteMessage(mid, state.activeChat.chat.id, wasLatest, prev);
      await loadChatsList();
      return;
    }
  });

  // Inputs & Change events
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-global-search="1"]')) {
      state.searchQuery = t.value;
      syncSearchInputsUI(t);
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        if (state.tab === 'market') loadMarket();
        else if (state.tab === 'club') renderView();
      }, 260);
    } else if (t.matches('[data-filter-city="1"]')) {
      state.marketFilters.city = t.value;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(loadMarket, 280);
    } else if (t.matches('[data-filter-min="1"]')) {
      state.marketFilters.minPrice = t.value;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(loadMarket, 280);
    } else if (t.matches('[data-filter-max="1"]')) {
      state.marketFilters.maxPrice = t.value;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(loadMarket, 280);
    } else if (t.matches('[data-chat-search="1"]')) {
      state.chatSearch = t.value;
      const pos = t.selectionStart;
      renderView();
      const again = document.querySelector('[data-chat-search="1"]');
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    } else if (t.matches('[data-composer-input="1"]')) {
      syncComposerActionButton(t);
      t.style.height = 'auto';
      t.style.height = `${Math.min(110, t.scrollHeight)}px`;
    } else if (t.closest('[data-submit-auth]') && (t.name === 'email' || t.name === 'username')) {
      state.authDraft = {
        ...state.authDraft,
        [t.name]: t.value,
      };
    } else if (t.matches('[data-drawer-search="1"]')) {
      state.drawerQuery = t.value;
      clearTimeout(drawerDebounce);
      drawerDebounce = setTimeout(runDrawerSearch, 210);
    } else if (t.matches('[data-people-search="1"]')) {
      state.peopleQuery = t.value;
      clearTimeout(peopleDebounce);
      peopleDebounce = setTimeout(async () => {
        if (state.peopleMode === 'listings') {
          state.peopleListingsResults = await api.searchListingsWithSellers(state.peopleQuery);
        } else {
          state.peopleResults = await api.searchUsers(state.peopleQuery, state.user?.id);
        }
        renderModals();
        const inp = document.querySelector('[data-people-search="1"]');
        if (inp) { inp.focus(); const len = inp.value.length; inp.setSelectionRange(len, len); }
      }, 220);
    } else if (t.name === 'spec_vin' || t.name === 'spec_plate' || t.name === 'spec_year') {
      const form = t.closest('form');
      const hint = document.getElementById('auto-verify-live-hint');
      if (form && hint) {
        const vinVal = form.querySelector('[name="spec_vin"]')?.value || '';
        const plateVal = form.querySelector('[name="spec_plate"]')?.value || '';
        const brandVal = form.querySelector('[name="spec_brand"]')?.value || '';
        const yearVal = form.querySelector('[name="spec_year"]')?.value || '';
        const av = verifyAutoIdentifiers({ vin: vinVal, plate: plateVal, brand: brandVal, year: yearVal });
        const pills = [];
        if (!av.plate.empty) {
          pills.push(`<span class="vin-status-pill ${av.plate.ok ? 'ok' : 'bad'}">${escapeHtml(av.plate.message)}</span>`);
        }
        if (!av.vin.empty) {
          pills.push(`<span class="vin-status-pill ${av.vin.ok ? 'ok' : 'bad'}">${escapeHtml(av.vin.message)}</span>`);
        }
        if (av.vinDecoded) {
          const dec = av.vinDecoded;
          const info = [dec.brandLabel ? `Марка: ${dec.brandLabel}` : '', dec.modelYear ? `год ~${dec.modelYear}` : ''].filter(Boolean).join(' · ');
          const mismatch = dec.brandMatch === false || dec.yearMatch === false;
          const match = !mismatch && (dec.brandMatch === true || dec.yearMatch === true);
          if (info) {
            pills.push(`<span class="vin-status-pill ${mismatch ? 'bad' : match ? 'ok' : ''}">${mismatch ? '⚠️ Расхождение' : match ? '✓ Совпадает' : 'ℹ︎'} · ${escapeHtml(info)}</span>`);
          }
        }
        hint.innerHTML = pills.join(' ');
      }
    }
  });

  document.addEventListener('focusin', (e) => {
    if (e.target.matches('[data-composer-input="1"]')) {
      setTimeout(scrollMessagesToBottom, 260);
    }
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-filter-sort="1"]')) {
      state.marketFilters.sort = t.value;
      loadMarket();
    } else if (t.matches('[data-privacy-select]') && state.user && state.myProfile) {
      const field = t.getAttribute('data-privacy-select');
      try {
        state.myProfile = await api.updateProfile(state.user.id, { [field]: t.value });
        state.profiles[state.user.id] = state.myProfile;
        triggerHaptic('light');
        showToast('Настройка приватности сохранена');
      } catch (err) {
        showToast(err.message || 'Не удалось сохранить');
      }
    } else if (t.matches('[data-create-category="1"]') && state.createModal?.data) {
      syncCreateFormDraft();
      state.createModal.data.category = t.value;
      state.createModal.data.group = getGroupsForCategory(t.value)[0] || '';
      state.createModal.data.subcat = '';
      renderModals();
    } else if (t.matches('[data-create-group="1"]') && state.createModal?.data) {
      syncCreateFormDraft();
      state.createModal.data.group = t.value;
      state.createModal.data.subcat = '';
      renderModals();
    } else if (t.matches('[data-owner-status]') && state.listingModal) {
      const id = t.getAttribute('data-owner-status');
      await api.updateListing(id, { status: t.value });
      state.listingModal.listing.status = t.value;
      const inMy = (state.myListings || []).find((x) => x.id === id);
      if (inMy) inMy.status = t.value;
      renderChrome();
      showToast('Статус обновлён');
      loadMarket();
      if (state.tab === 'my-listings') renderView();
    } else if (t.matches('[data-my-listing-status]')) {
      const id = t.getAttribute('data-my-listing-status');
      await api.updateListing(id, { status: t.value });
      const inMy = (state.myListings || []).find((x) => x.id === id);
      if (inMy) inMy.status = t.value;
      triggerHaptic('light');
      renderChrome();
      renderView();
      showToast('Статус обновлён');
      loadMarket();
    } else if (t.matches('[data-pick-create-photos]') && state.createModal?.data) {
      syncCreateFormDraft();
      const kind = t.getAttribute('data-pick-create-photos');
      const max = kind === 'listing' ? 6 : 5;
      const files = Array.from(t.files || []).slice(0, max - state.createModal.data.photos.length);
      for (const file of files) {
        const blob = await compressImageFile(file);
        state.createModal.data.photos.push({ blob, previewUrl: URL.createObjectURL(blob) });
      }
      renderModals();
    } else if (t.matches('[data-pick-avatar="1"]') && state.user) {
      const file = t.files?.[0];
      if (!file) return;
      try {
        showToast('Загрузка фото…');
        const blob = await compressImageFile(file, 800, 0.85);
        const url = await api.uploadBlob(state.user.id, blob, 'photos', 'jpg', 'image/jpeg');
        state.myProfile = await api.updateProfile(state.user.id, { avatar_url: url });
        if (state.profileView?.profile?.id === state.user.id) state.profileView.profile = state.myProfile;
        renderChrome();
        renderView();
        renderModals();
        showToast('Аватар обновлён');
      } catch (err) {
        showToast(err.message || 'Ошибка загрузки');
      }
    } else if (t.matches('[data-upload-story="1"]')) {
      if (!requireAuth()) return;
      const file = t.files?.[0];
      if (!file) return;
      try {
        showToast('Публикация истории…');
        const blob = await compressImageFile(file, 1280, 0.85);
        const url = await api.uploadBlob(state.user.id, blob, 'photos', 'jpg', 'image/jpeg');
        await api.addStory(state.user.id, url);
        state.stories = await api.fetchStories();
        renderView();
        showToast('История добавлена');
      } catch (err) {
        showToast(err.message || 'Не удалось добавить историю');
      }
    } else if (t.matches('[data-send-chat-photo="1"]') && state.activeChat && state.user) {
      const file = t.files?.[0];
      if (!file) return;
      try {
        const blob = await compressImageFile(file, 1400, 0.84);
        const url = await api.uploadBlob(state.user.id, blob, 'photos', 'jpg', 'image/jpeg');
        const msg = await api.sendText(state.activeChat.chat.id, state.user.id, MessagePayload.encodePhoto(url));
        if (!state.chatMessages.some((m) => m.id === msg.id)) state.chatMessages.push(msg);
        renderView();
        loadChatsList();
      } catch (err) {
        showToast(err.message || 'Не удалось отправить фото');
      }
    }
  });

  // Enter to send message, Cmd/Ctrl+K for search drawer, Escape to close modals
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      state.searchDrawerOpen = !state.searchDrawerOpen;
      renderChrome();
      if (state.searchDrawerOpen) runDrawerSearch();
      else renderModals();
      return;
    }
    if (e.key === 'Escape') {
      if (state.lightboxModal) {
        state.lightboxModal = null;
        renderModals();
        return;
      }
      if (state.searchDrawerOpen || document.querySelector('.modal-backdrop')) {
        closeAllModals();
        renderChrome();
        return;
      }
    }
    if (state.lightboxModal?.photos?.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const step = e.key === 'ArrowLeft' ? -1 : 1;
      const n = state.lightboxModal.photos.length;
      state.lightboxModal.index = (state.lightboxModal.index + step + n) % n;
      renderModals();
      return;
    }
    if (e.target.matches('[data-composer-input="1"]') && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      e.target.closest('form')?.requestSubmit();
    }
  });

  // Form submissions
  document.addEventListener('submit', async (e) => {
    const form = e.target;

    if (form.matches('[data-submit-auth]')) {
      e.preventDefault();
      const mode = form.getAttribute('data-submit-auth');
      const fd = new FormData(form);
      const email = String(fd.get('email') || '').trim();
      const password = String(fd.get('password') || '');
      const username = String(fd.get('username') || '').trim().toLowerCase();
      state.authDraft = {
        email: email || state.authDraft?.email || '',
        username: mode === 'register' ? (username || state.authDraft?.username || '') : (state.authDraft?.username || ''),
      };
      state.authBusy = true;
      state.authError = '';
      state.authNotice = '';
      renderModals();
      try {
        if (mode === 'register') {
          const res = await api.signUp(email, password, username);
          if (res.needsConfirmation) {
            state.authModal = 'confirm';
            state.pendingConfirmEmail = email;
            state.authNotice = '';
            showToast('Проверьте почту для подтверждения аккаунта');
            return;
          }
          state.user = res.user;
        } else {
          state.user = await api.signIn(email, password);
        }
        state.authModal = null;
        state.authDraft = { email: '', username: '' };
        state.authNotice = '';
        state.pendingConfirmEmail = '';
        await loadAccountData(state.user.id);
        renderChrome();
        renderModals();
        await Promise.all([loadMarket(), loadClub()]);
        if (state.tab === 'profile') await openProfile(state.user.id, false);
        showToast('Добро пожаловать в LotSell!');
      } catch (err) {
        const msg = err.message || 'Ошибка авторизации';
        if (/email not confirmed/i.test(msg)) {
          state.pendingConfirmEmail = email;
          state.authNotice = 'Сначала подтвердите email кодом или ссылкой из письма.';
        }
        state.authError = msg;
      } finally {
        state.authBusy = false;
        renderModals();
      }
      return;
    }

    if (form.matches('[data-submit-otp="1"]')) {
      e.preventDefault();
      const fd = new FormData(form);
      const token = String(fd.get('token') || '').trim();
      const email = state.pendingConfirmEmail || state.authDraft?.email || '';
      if (!email) {
        state.authError = 'Введите email во вкладке входа';
        renderModals();
        return;
      }
      state.authBusy = true;
      state.authError = '';
      renderModals();
      try {
        state.user = await api.verifySignupOtp(email, token);
        state.authModal = null;
        state.authDraft = { email: '', username: '' };
        state.authNotice = '';
        state.pendingConfirmEmail = '';
        await loadAccountData(state.user.id);
        renderChrome();
        renderModals();
        await Promise.all([loadMarket(), loadClub()]);
        if (state.tab === 'profile') await openProfile(state.user.id, false);
        showToast('Почта подтверждена! Добро пожаловать в LotSell!');
      } catch (err) {
        state.authError = err.message || 'Неверный код подтверждения';
      } finally {
        state.authBusy = false;
        renderModals();
      }
      return;
    }

    if (form.matches('[data-submit-comment]') && state.commentsModal) {
      e.preventDefault();
      if (!requireAuth()) return;
      const pid = form.getAttribute('data-submit-comment');
      const text = String(new FormData(form).get('text') || '').trim();
      if (!text) return;
      try {
        const comment = await api.addComment({
          post_id: pid,
          user_id: state.user.id,
          username: state.myProfile?.username || 'user',
          avatar_url: state.myProfile?.avatar_url || null,
          text,
        });
        state.commentsModal.items.push(comment);
        state.postCommentsCounts[pid] = state.commentsModal.items.length;
        renderView();
        renderModals();
      } catch (err) {
        showToast(err.message || 'Не удалось отправить комментарий');
      }
      return;
    }

    if (form.matches('[data-send-message="1"]') && state.activeChat && state.user) {
      e.preventDefault();
      const input = form.querySelector('[data-composer-input="1"]');
      const text = String(input?.value || '').trim();
      if (!text) return;
      const replyCtx = state.chatReplyTo;
      const payload = replyCtx
        ? MessagePayload.encodeReply(replyCtx.author, replyCtx.snippet, text)
        : text;
      input.value = '';
      input.style.height = 'auto';
      syncComposerActionButton(input);
      triggerHaptic('light');
      try {
        const msg = await api.sendText(state.activeChat.chat.id, state.user.id, payload);
        state.chatReplyTo = null;
        if (!state.chatMessages.some((m) => m.id === msg.id)) state.chatMessages.push(msg);
        renderView();
        loadChatsList();
      } catch (err) {
        input.value = text;
        syncComposerActionButton(input);
        showToast(err.message || 'Ошибка отправки');
      }
      return;
    }

    if (form.matches('[data-submit-listing="1"]') && state.createModal?.data) {
      e.preventDefault();
      if (!requireAuth()) return;
      const fd = new FormData(form);
      const d = state.createModal.data;
      d.title = String(fd.get('title') || '').trim();
      d.price = Number(fd.get('price')) || 0;
      d.category = String(fd.get('category') || 'Авто');
      d.city = String(fd.get('city') || '').trim();
      const rawPhone = String(fd.get('contact_phone') || '').trim();
      d.phone = rawPhone ? formatRuPhone(rawPhone) : '';
      d.group = String(fd.get('spec_group') || '').trim();
      d.subcat = String(fd.get('spec_subcat') || '').trim();
      const specObj = {};
      for (const sp of CATEGORY_SPECS[d.category] || []) {
        const val = String(fd.get(`spec_${sp.key}`) || '').trim();
        if (val) specObj[sp.key] = val;
      }
      d.specs = specObj;
      d.description = String(fd.get('description') || '').trim();
      state.createModal.busy = true;
      renderModals();

      try {
        const photoUrls = [];
        for (const item of d.photos) {
          if (item.existingUrl) photoUrls.push(item.existingUrl);
          else if (item.blob) photoUrls.push(await api.uploadBlob(state.user.id, item.blob, 'photos', 'jpg', 'image/jpeg'));
        }
        const encodedSpecs = encodeListingSpecs({
          group: d.group,
          subcat: d.subcat,
          specs: d.specs,
          phone: d.phone,
        });
        const payload = {
          title: d.title,
          price: d.price,
          category: d.category,
          city: d.city,
          special_field: encodedSpecs,
          description: d.description,
          photos: photoUrls,
        };
        if (d.id) {
          await api.updateListing(d.id, payload);
          showToast('Объявление обновлено');
        } else {
          await api.createListing({ ...payload, user_id: state.user.id });
          showToast('Объявление опубликовано!');
        }
        triggerHaptic('medium');
        state.createModal = null;
        renderModals();
        await Promise.all([loadMarket(), loadMyListings()]);
        if (state.tab === 'profile') await openProfile(state.user.id, false);
      } catch (err) {
        state.createModal.busy = false;
        renderModals();
        showToast(err.message || 'Ошибка сохранения объявления');
      }
      return;
    }

    if (form.matches('[data-submit-post="1"]') && state.createModal?.data) {
      e.preventDefault();
      if (!requireAuth()) return;
      const fd = new FormData(form);
      const d = state.createModal.data;
      d.caption = String(fd.get('caption') || '').trim();
      d.attached_listing_id = String(fd.get('attached_listing_id') || '') || null;
      state.createModal.busy = true;
      renderModals();

      try {
        const photoUrls = [];
        for (const item of d.photos) {
          if (item.existingUrl) photoUrls.push(item.existingUrl);
          else if (item.blob) photoUrls.push(await api.uploadBlob(state.user.id, item.blob, 'photos', 'jpg', 'image/jpeg'));
        }
        const payload = {
          caption: d.caption,
          photo_url: photoUrls[0] || null,
          photos: photoUrls.length ? photoUrls : null,
          attached_listing_id: d.attached_listing_id,
        };
        if (d.id) {
          await api.updatePost(d.id, payload);
          showToast('Пост обновлён');
        } else {
          await api.createPost({ ...payload, user_id: state.user.id });
          showToast('Пост опубликован в Шоурум!');
        }
        state.createModal = null;
        renderModals();
        await loadClub();
        if (state.tab === 'profile') await openProfile(state.user.id, false);
      } catch (err) {
        state.createModal.busy = false;
        renderModals();
        showToast(err.message || 'Ошибка публикации поста');
      }
      return;
    }

    if (form.matches('[data-submit-profile="1"]') && state.user) {
      e.preventDefault();
      const fd = new FormData(form);
      const rawUsername = String(fd.get('username') || state.myProfile?.username || '').trim().replace(/^@+/, '').toLowerCase();
      state.editProfileDraft = {
        username: rawUsername,
        display_name: String(fd.get('display_name') || '').trim(),
        city: String(fd.get('city') || '').trim(),
        seller_role: String(fd.get('seller_role') || '').trim(),
        website: String(fd.get('website') || '').trim(),
        bio: String(fd.get('bio') || '').trim(),
        message_privacy: String(fd.get('message_privacy') || 'everyone'),
        is_private: fd.get('is_private') === 'true',
      };
      if (rawUsername.length < 3 || rawUsername.length > 32) {
        state.editProfileError = 'Юзернейм должен быть от 3 до 32 символов';
        renderModals();
        return;
      }
      if (!/^[a-z0-9_.]+$/.test(rawUsername)) {
        state.editProfileError = 'В юзернейме допустимы только латинские буквы, цифры, _ и .';
        renderModals();
        return;
      }

      state.editProfileError = '';
      try {
        const currentUsername = String(state.myProfile?.username || '').toLowerCase();
        const patch = {
          display_name: state.editProfileDraft.display_name || null,
          city: state.editProfileDraft.city || null,
          seller_role: state.editProfileDraft.seller_role || null,
          website: state.editProfileDraft.website || null,
          bio: state.editProfileDraft.bio || null,
          message_privacy: state.editProfileDraft.message_privacy,
          is_private: state.editProfileDraft.is_private,
        };
        if (rawUsername !== currentUsername) {
          const taken = await api.fetchProfileByUsername(rawUsername);
          if (taken && taken.id !== state.user.id) {
            state.editProfileError = `Юзернейм @${rawUsername} уже занят`;
            renderModals();
            return;
          }
          patch.username = rawUsername;
        }

        state.myProfile = await api.updateProfile(state.user.id, patch);
        state.profiles[state.user.id] = state.myProfile;
        state.editProfileDraft = null;
        state.editProfileOpen = false;
        if (state.profileView?.profile?.id === state.user.id) {
          state.profileView.profile = state.myProfile;
        }
        renderChrome();
        renderView();
        renderModals();
        syncUrl();
        showToast('Профиль сохранён');
      } catch (err) {
        state.editProfileError = err.message || 'Ошибка обновления профиля';
        renderModals();
      }
      return;
    }

    if (form.matches('[data-submit-verify-req="1"]') && state.user) {
      e.preventDefault();
      const fd = new FormData(form);
      const contact = String(fd.get('contact') || '').trim();
      const note = String(fd.get('note') || '').trim();
      if (!contact || !note) return;
      try {
        const row = await api.submitVerificationRequest(state.user.id, { contact, note });
        state.verifyModal = { existing: row || { status: 'pending', created_at: new Date().toISOString() } };
        renderModals();
        showToast('Заявка отправлена на проверку');
      } catch (err) {
        showToast(err.message || 'Не удалось отправить заявку');
      }
      return;
    }

    if (form.matches('[data-submit-offer]') && state.offerModal?.listing && state.user) {
      e.preventDefault();
      const fd = new FormData(form);
      const price = Number(fd.get('price')) || state.offerModal.listing.price;
      const note = String(fd.get('note') || '');
      const listing = state.offerModal.listing;
      state.offerModal = null;
      await startChatWithUser(listing.user_id, null);
      if (state.activeChat) {
        const msg = await api.sendText(state.activeChat.chat.id, state.user.id, MessagePayload.encodeOffer(price, note));
        if (!state.chatMessages.some((m) => m.id === msg.id)) state.chatMessages.push(msg);
        renderView();
        loadChatsList();
      }
      return;
    }

    if (form.matches('[data-submit-review]') && state.user && state.myProfile) {
      e.preventDefault();
      const sellerId = form.getAttribute('data-submit-review');
      const fd = new FormData(form);
      try {
        await api.submitReview({
          seller_id: sellerId,
          reviewer_id: state.user.id,
          reviewer_name: state.myProfile.username,
          reviewer_avatar: state.myProfile.avatar_url,
          listing_title: null,
          rating: Number(fd.get('rating')) || 5,
          comment: String(fd.get('comment') || '').trim(),
        });
        state.offerModal = null;
        renderModals();
        await openProfile(sellerId, true);
        showToast('Отзыв опубликован');
      } catch (err) {
        showToast(err.message || 'Не удалось сохранить отзыв');
      }
    }
  });
}

// MARK: Boot
window.addEventListener('pagehide', () => {
  parkMicStream(true);
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.deferredInstallPrompt = e;
  const btn = document.getElementById('pwa-install-btn');
  if (btn) btn.style.display = 'inline-flex';
});

window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (state.themeMode === 'auto') {
    applyTheme();
    renderChrome();
  }
});

applyTheme();
mountShell();
bindEvents();
initSession();
