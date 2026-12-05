import { SUPABASE_URL, SUPABASE_KEY, generateUuid, parseListingSpecs } from './config.js?v=16';

const SESSION_STORAGE_KEY = 'lotsell.sb.session.v1';

let refreshPromise = null;

function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSession(session) {
  try {
    if (!session) localStorage.removeItem(SESSION_STORAGE_KEY);
    else localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {}
}

function normalizeSession(raw) {
  if (!raw) return null;
  const src = raw.session || raw;
  if (!src.access_token || !src.user) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = Number(src.expires_at) || (nowSec + (Number(src.expires_in) || 3600));
  return {
    access_token: src.access_token,
    refresh_token: src.refresh_token || null,
    expires_at: expiresAt,
    user: src.user,
  };
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 15000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }
    return { res, data };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Сервер Supabase не ответил вовремя. Проверьте интернет или VPN.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function refreshSession() {
  if (refreshPromise) return refreshPromise;
  const current = readSession();
  if (!current?.refresh_token) {
    writeSession(null);
    return null;
  }
  refreshPromise = (async () => {
    try {
      const { res, data } = await fetchJson(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: current.refresh_token }),
      });
      if (!res.ok) {
        writeSession(null);
        return null;
      }
      const next = normalizeSession(data);
      writeSession(next);
      return next;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

async function ensureValidToken() {
  const s = readSession();
  if (!s) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (s.expires_at && s.expires_at < nowSec + 45) {
    const refreshed = await refreshSession();
    return refreshed?.access_token || s.access_token;
  }
  return s.access_token;
}

function extractApiError(data, status) {
  if (typeof data === 'string' && data) return data;
  const raw = data?.msg || data?.error_description || data?.message || data?.error || `Ошибка сервера (${status})`;
  if (/invalid login credentials/i.test(raw)) return 'Неверный email или пароль';
  if (/user already registered/i.test(raw)) return 'Пользователь с таким email уже зарегистрирован';
  if (/email not confirmed/i.test(raw)) return 'Подтвердите email (или отключите Confirm email в Supabase)';
  if (/password should be/i.test(raw)) return 'Пароль должен содержать минимум 6 символов';
  if (/duplicate key.*username|profiles_username_key|23505/i.test(raw)) return 'Этот юзернейм уже занят, выберите другой';
  return raw;
}

async function rest(pathAndQuery, { method = 'GET', body = null, headers = {}, retry = true } = {}) {
  const token = await ensureValidToken();
  const reqHeaders = {
    apikey: SUPABASE_KEY,
    ...headers,
  };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  if (body !== null && !(body instanceof Blob) && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const { res, data } = await fetchJson(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    method,
    headers: reqHeaders,
    body: body === null || body instanceof Blob ? body : JSON.stringify(body),
  });

  if (res.status === 401 && retry && readSession()?.refresh_token) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return rest(pathAndQuery, { method, body, headers, retry: false });
    }
  }

  if (!res.ok) {
    throw new Error(extractApiError(data, res.status));
  }
  return { res, data };
}

async function restCount(table, queryParams) {
  const qs = queryParams.toString();
  const { res } = await rest(`${table}?${qs}`, {
    method: 'HEAD',
    headers: { Prefer: 'count=exact' },
  });
  const cr = res.headers.get('content-range') || '';
  const parts = cr.split('/');
  const total = Number(parts[1]);
  return Number.isFinite(total) ? total : 0;
}

function encodeIn(values) {
  const clean = [...new Set((values || []).filter(Boolean).map((v) => String(v).trim()))];
  return `in.(${clean.join(',')})`;
}

export const api = {
  // MARK: Auth
  async getSessionUser() {
    const s = readSession();
    if (!s?.access_token) return null;
    const token = await ensureValidToken();
    if (!token) return null;
    const { res, data } = await fetchJson(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok || !data?.id) {
      if (res.status === 401 || res.status === 403) writeSession(null);
      return null;
    }
    const updated = { ...readSession(), user: data };
    writeSession(updated);
    return data;
  },

  async signIn(email, password) {
    const { res, data } = await fetchJson(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(extractApiError(data, res.status));
    const session = normalizeSession(data);
    if (!session) throw new Error('Не удалось получить сессию входа');
    writeSession(session);
    return session.user;
  },

  async signUp(email, password, username) {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { res, data } = await fetchJson(`${SUPABASE_URL}/auth/v1/signup?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        password,
        data: { username },
      }),
    });
    if (!res.ok) throw new Error(extractApiError(data, res.status));
    if (Array.isArray(data?.identities) && data.identities.length === 0) {
      throw new Error('Аккаунт с таким email уже существует. Попробуйте войти.');
    }
    const session = normalizeSession(data);
    const userObj = session?.user || data?.user || data;
    const isConfirmed = Boolean(userObj?.email_confirmed_at || userObj?.confirmed_at);
    if (!session || !isConfirmed) {
      writeSession(null);
      return { user: userObj, needsConfirmation: true, email };
    }
    writeSession(session);
    return { user: session.user, needsConfirmation: false, email };
  },

  async verifySignupOtp(email, token) {
    const cleanToken = String(token || '').trim();
    if (!cleanToken) throw new Error('Введите код из письма');
    let resObj = await fetchJson(`${SUPABASE_URL}/auth/v1/verify`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'signup', email, token: cleanToken }),
    });
    if (!resObj.res.ok) {
      const alt = await fetchJson(`${SUPABASE_URL}/auth/v1/verify`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'email', email, token: cleanToken }),
      });
      if (alt.res.ok) resObj = alt;
    }
    if (!resObj.res.ok) throw new Error(extractApiError(resObj.data, resObj.res.status));
    const session = normalizeSession(resObj.data);
    if (!session) throw new Error('Код подтверждён — теперь нажмите «Войти»');
    writeSession(session);
    return session.user;
  },

  async resendSignupEmail(email) {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { res, data } = await fetchJson(`${SUPABASE_URL}/auth/v1/resend`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'signup',
        email,
        email_redirect_to: redirectTo,
      }),
    });
    if (!res.ok) throw new Error(extractApiError(data, res.status));
    return true;
  },

  async consumeAuthCallbackFromUrl() {
    try {
      const hashRaw = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
      const hashParams = new URLSearchParams(hashRaw);
      const searchParams = new URLSearchParams(window.location.search);

      const errDesc = hashParams.get('error_description') || searchParams.get('error_description');
      if (errDesc) {
        history.replaceState(null, '', window.location.pathname);
        return { confirmed: false, error: decodeURIComponent(errDesc.replaceAll('+', ' ')) };
      }

      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      const type = hashParams.get('type') || searchParams.get('type') || 'signup';

      if (accessToken) {
        const { res, data: user } = await fetchJson(`${SUPABASE_URL}/auth/v1/user`, {
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}` },
        });
        if (res.ok && user?.id) {
          writeSession({
            access_token: accessToken,
            refresh_token: refreshToken || null,
            expires_at: Math.floor(Date.now() / 1000) + (Number(hashParams.get('expires_in')) || 3600),
            user,
          });
          history.replaceState(null, '', window.location.pathname);
          return { confirmed: true, type, user };
        }
      }

      const tokenHash = searchParams.get('token_hash');
      if (tokenHash) {
        const { res, data } = await fetchJson(`${SUPABASE_URL}/auth/v1/verify`, {
          method: 'POST',
          headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ token_hash: tokenHash, type }),
        });
        history.replaceState(null, '', window.location.pathname);
        if (!res.ok) return { confirmed: false, error: extractApiError(data, res.status) };
        const session = normalizeSession(data);
        if (session) {
          writeSession(session);
          return { confirmed: true, type, user: session.user };
        }
        return { confirmed: true, type };
      }
    } catch (err) {
      return { confirmed: false, error: err?.message || '' };
    }
    return { confirmed: false };
  },

  async signOut() {
    const token = readSession()?.access_token;
    writeSession(null);
    if (token) {
      await fetchJson(`${SUPABASE_URL}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {});
    }
  },

  // MARK: Profiles
  async fetchProfile(id) {
    const p = new URLSearchParams({ select: '*', id: `eq.${id}`, limit: '1' });
    const { data } = await rest(`profiles?${p}`);
    if (!data?.[0]) throw new Error('Профиль не найден');
    return data[0];
  },

  async fetchProfilesByIds(ids) {
    const unique = [...new Set((ids || []).filter(Boolean).map((x) => String(x).toLowerCase()))];
    if (!unique.length) return {};
    const p = new URLSearchParams({ select: '*', id: encodeIn(unique) });
    const { data } = await rest(`profiles?${p}`);
    const map = {};
    for (const item of data || []) map[String(item.id).toLowerCase()] = item;
    return map;
  },

  async fetchReviewStatsByIds(sellerIds) {
    const unique = [...new Set((sellerIds || []).filter(Boolean).map((x) => String(x).toLowerCase()))];
    if (!unique.length) return {};
    const p = new URLSearchParams({ select: 'seller_id,rating', seller_id: encodeIn(unique) });
    const { data } = await rest(`reviews?${p}`).catch(() => ({ data: [] }));
    const acc = {};
    for (const id of unique) acc[id] = { sum: 0, count: 0 };
    for (const row of data || []) {
      const sid = String(row.seller_id || '').toLowerCase();
      if (!acc[sid]) acc[sid] = { sum: 0, count: 0 };
      acc[sid].sum += Number(row.rating || 0);
      acc[sid].count += 1;
    }
    const out = {};
    for (const [sid, s] of Object.entries(acc)) {
      out[sid] = { count: s.count, avg: s.count ? s.sum / s.count : null };
    }
    return out;
  },

  async fetchProfileByUsername(username) {
    const clean = String(username || '').replace(/^@+/, '').trim().toLowerCase();
    if (!clean) return null;
    const p = new URLSearchParams({ select: '*', username: `ilike.${clean}`, limit: '1' });
    const { data } = await rest(`profiles?${p}`).catch(() => ({ data: [] }));
    return data?.[0] || null;
  },

  async searchUsers(q, currentUserId = null) {
    const clean = String(q || '').replace(/^@+/, '').trim();
    const p = new URLSearchParams({ select: '*', order: 'verified.desc,username.asc', limit: '30' });
    if (clean) {
      const safe = clean.replaceAll('"', '').replaceAll(',', ' ');
      p.set('or', `(username.ilike."*${safe}*",display_name.ilike."*${safe}*",city.ilike."*${safe}*")`);
    } else {
      p.set('is_private', 'not.is.true');
    }
    const { data } = await rest(`profiles?${p}`).catch(() => ({ data: [] }));
    const cleanLower = clean.toLowerCase();
    return (data || []).filter((item) => {
      if (currentUserId && item.id === currentUserId) return false;
      if (!item.is_private) return true;
      return Boolean(cleanLower && String(item.username || '').toLowerCase() === cleanLower);
    });
  },

  async fetchSuggestedProfiles(currentUserId = null, activeAuthorIds = []) {
    const activeSet = new Set((activeAuthorIds || []).filter(Boolean).map((x) => String(x).toLowerCase()));
    const p = new URLSearchParams({
      select: '*',
      is_private: 'not.is.true',
      order: 'verified.desc,rating.desc',
      limit: '18',
    });
    const { data } = await rest(`profiles?${p}`).catch(() => ({ data: [] }));
    const openShowrooms = (data || []).filter((item) => {
      if (currentUserId && item.id === currentUserId) return false;
      if (item.is_private) return false;
      const isActiveAuthor = activeSet.has(String(item.id).toLowerCase());
      return Boolean(item.verified || item.seller_role || isActiveAuthor);
    });
    return openShowrooms.slice(0, 5);
  },

  async updateProfile(userId, patch) {
    const p = new URLSearchParams({ id: `eq.${userId}`, select: '*' });
    const { data } = await rest(`profiles?${p}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: patch,
    });
    return data?.[0] || null;
  },

  async updateLastSeen(userId) {
    if (!userId) return;
    const p = new URLSearchParams({ id: `eq.${userId}` });
    await rest(`profiles?${p}`, {
      method: 'PATCH',
      body: { last_seen_at: new Date().toISOString() },
    }).catch(() => {});
  },

  // MARK: Storage
  async uploadBlob(userId, blob, bucket = 'photos', ext = 'jpg', contentType = 'image/jpeg') {
    const token = await ensureValidToken();
    const objectPath = `${userId.toLowerCase()}/${generateUuid()}.${ext}`;
    const headers = {
      apikey: SUPABASE_KEY,
      'x-upsert': 'true',
      'Content-Type': contentType,
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const { res, data } = await fetchJson(`${SUPABASE_URL}/storage/v1/object/${bucket}/${objectPath}`, {
      method: 'POST',
      headers,
      body: blob,
      timeoutMs: 30000,
    });
    if (!res.ok) throw new Error(extractApiError(data, res.status));
    return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${objectPath}`;
  },

  // MARK: Listings
  async fetchListings({ category = 'Все', group = '', subcat = '', query = '', city = '', minPrice = 0, maxPrice = 0, sort = 'newest', verifiedOnly = false, sellerIds = [] } = {}) {
    const p = new URLSearchParams({
      select: '*',
      status: 'in.(active,reserved)',
      order: 'created_at.desc',
      limit: '200',
    });
    if (category && category !== 'Все') {
      if (category === 'Одежда') p.set('category', 'in.(Одежда,Обувь)');
      else if (category === 'Мото') p.set('category', 'in.(Мото,Авто)');
      else p.set('category', `eq.${category}`);
    }
    if (query.trim()) {
      const safe = query.trim().replace(/^@+/, '').replaceAll('"', '').replaceAll(',', ' ');
      const sellerClause = sellerIds?.length ? `,user_id.in.(${sellerIds.join(',')})` : '';
      p.set('or', `(title.ilike."*${safe}*",description.ilike."*${safe}*",city.ilike."*${safe}*",special_field.ilike."*${safe}*"${sellerClause})`);
    }
    if (city.trim()) p.set('city', `ilike.*${city.trim()}*`);
    if (minPrice > 0 && maxPrice > 0) {
      p.append('price', `gte.${minPrice}`);
      p.append('price', `lte.${maxPrice}`);
    } else if (minPrice > 0) {
      p.set('price', `gte.${minPrice}`);
    } else if (maxPrice > 0) {
      p.set('price', `lte.${maxPrice}`);
    }

    const { data } = await rest(`listings?${p}`);
    let list = (data || []).slice();
    if (category === 'Мото') {
      list = list.filter((x) => {
        if (x.category === 'Мото') return true;
        return parseListingSpecs(x).group === 'Мото и спецтехника';
      });
    } else if (category === 'Авто') {
      list = list.filter((x) => parseListingSpecs(x).group !== 'Мото и спецтехника');
    }
    if (group || subcat) {
      list = list.filter((x) => {
        const parsed = parseListingSpecs(x);
        const effGroup = parsed.group || (x.category === 'Обувь' ? 'Обувь' : '');
        if (group && effGroup !== group) return false;
        if (subcat && parsed.subcat !== subcat) return false;
        return true;
      });
    }
    if (verifiedOnly && list.length) {
      const owners = await api.fetchProfilesByIds(list.map((x) => x.user_id));
      list = list.filter((x) => Boolean(owners[String(x.user_id).toLowerCase()]?.verified));
    }
    list.sort((a, b) => {
      const pa = Boolean(a.is_promoted);
      const pb = Boolean(b.is_promoted);
      if (pa !== pb) return pa ? -1 : 1;
      if (sort === 'cheapest' && a.price !== b.price) return a.price - b.price;
      if (sort === 'expensive' && a.price !== b.price) return b.price - a.price;
      return String(b.created_at).localeCompare(String(a.created_at));
    });
    return list;
  },

  async fetchListingById(id) {
    const p = new URLSearchParams({ select: '*', id: `eq.${id}`, limit: '1' });
    const { data } = await rest(`listings?${p}`).catch(() => ({ data: [] }));
    return data?.[0] || null;
  },

  async fetchListingsByIds(ids) {
    const unique = [...new Set((ids || []).filter(Boolean))];
    if (!unique.length) return {};
    const p = new URLSearchParams({ select: '*', id: encodeIn(unique) });
    const { data } = await rest(`listings?${p}`).catch(() => ({ data: [] }));
    const map = {};
    for (const item of data || []) map[item.id] = item;
    return map;
  },

  async fetchSimilarListings(listing) {
    const safeCat = String(listing.category || '').replaceAll('"', '');
    const p = new URLSearchParams({
      select: '*',
      status: 'in.(active,reserved)',
      id: `neq.${listing.id}`,
      or: `(category.eq."${safeCat}",user_id.eq.${listing.user_id})`,
      order: 'created_at.desc',
      limit: '6',
    });
    const { data } = await rest(`listings?${p}`).catch(() => ({ data: [] }));
    return data || [];
  },

  async userListings(userId, includeHidden = false) {
    const p = new URLSearchParams({
      select: '*',
      user_id: `eq.${userId}`,
      order: 'created_at.desc',
    });
    if (!includeHidden) p.set('status', 'neq.hidden');
    const { data } = await rest(`listings?${p}`).catch(() => ({ data: [] }));
    return data || [];
  },

  async createListing(payload) {
    const { data } = await rest('listings?select=*', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: payload,
    });
    return data?.[0];
  },

  async updateListing(id, patch) {
    const p = new URLSearchParams({ id: `eq.${id}`, select: '*' });
    const { data } = await rest(`listings?${p}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: patch,
    });
    return data?.[0];
  },

  async deleteListing(id) {
    const p = new URLSearchParams({ id: `eq.${id}` });
    await rest(`listings?${p}`, { method: 'DELETE' });
  },

  async trackListingView(listingId, viewerId) {
    if (!viewerId) return;
    const p = new URLSearchParams({ on_conflict: 'listing_id,viewer_id' });
    await rest(`listing_views?${p}`, {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: { listing_id: listingId, viewer_id: viewerId },
    }).catch(() => {});
  },

  async fetchListingStats(listingId) {
    const [views, favorites, reposts] = await Promise.all([
      restCount('listing_views', new URLSearchParams({ select: 'listing_id', listing_id: `eq.${listingId}` })).catch(() => 0),
      restCount('favorites', new URLSearchParams({ select: 'listing_id', listing_id: `eq.${listingId}` })).catch(() => 0),
      restCount('reposts', new URLSearchParams({ select: 'listing_id', listing_id: `eq.${listingId}` })).catch(() => 0),
    ]);
    return { views, favorites, reposts };
  },

  // MARK: Favorites & Reposts
  async fetchFavoriteIds(userId) {
    if (!userId) return new Set();
    const p = new URLSearchParams({ select: 'listing_id', user_id: `eq.${userId}` });
    const { data } = await rest(`favorites?${p}`).catch(() => ({ data: [] }));
    return new Set((data || []).map((x) => x.listing_id));
  },

  async toggleFavorite(userId, listingId, currentlyFav) {
    if (currentlyFav) {
      const p = new URLSearchParams({ user_id: `eq.${userId}`, listing_id: `eq.${listingId}` });
      await rest(`favorites?${p}`, { method: 'DELETE' });
      return false;
    }
    const p = new URLSearchParams({ on_conflict: 'user_id,listing_id' });
    await rest(`favorites?${p}`, {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: { user_id: userId, listing_id: listingId },
    });
    return true;
  },

  async fetchMyListingRepostIds(userId) {
    if (!userId) return new Set();
    const p = new URLSearchParams({ select: 'listing_id', user_id: `eq.${userId}` });
    const { data } = await rest(`reposts?${p}`).catch(() => ({ data: [] }));
    return new Set((data || []).map((x) => x.listing_id));
  },

  async toggleListingRepost(userId, listingId, currentlyReposted) {
    if (currentlyReposted) {
      const p = new URLSearchParams({ user_id: `eq.${userId}`, listing_id: `eq.${listingId}` });
      await rest(`reposts?${p}`, { method: 'DELETE' });
      return false;
    }
    const p = new URLSearchParams({ on_conflict: 'user_id,listing_id' });
    await rest(`reposts?${p}`, {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: { user_id: userId, listing_id: listingId },
    });
    return true;
  },

  // MARK: Club Posts
  async fetchPosts(userId = null) {
    const p = new URLSearchParams({ select: '*', order: 'created_at.desc', limit: '60' });
    if (userId) p.set('user_id', `eq.${userId}`);
    const { data } = await rest(`posts?${p}`);
    return data || [];
  },

  async fetchPostEngagement(postIds) {
    if (!postIds.length) return { likes: [], views: [], comments: [] };
    const inVal = encodeIn(postIds);
    const [likesRes, viewsRes, commentsRes] = await Promise.all([
      rest(`post_likes?${new URLSearchParams({ select: 'user_id,post_id', post_id: inVal })}`).catch(() => ({ data: [] })),
      rest(`post_views?${new URLSearchParams({ select: 'post_id,viewer_id', post_id: inVal })}`).catch(() => ({ data: [] })),
      rest(`post_comments?${new URLSearchParams({ select: 'post_id', post_id: inVal })}`).catch(() => ({ data: [] })),
    ]);
    return {
      likes: likesRes.data || [],
      views: viewsRes.data || [],
      comments: commentsRes.data || [],
    };
  },

  async trackPostView(postId, viewerId) {
    if (!viewerId) return;
    const p = new URLSearchParams({ on_conflict: 'post_id,viewer_id' });
    await rest(`post_views?${p}`, {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: { post_id: postId, viewer_id: viewerId },
    }).catch(() => {});
  },

  async fetchMyPostLikeIds(userId) {
    if (!userId) return new Set();
    const p = new URLSearchParams({ select: 'post_id', user_id: `eq.${userId}` });
    const { data } = await rest(`post_likes?${p}`).catch(() => ({ data: [] }));
    return new Set((data || []).map((x) => x.post_id));
  },

  async fetchMyPostRepostIds(userId) {
    if (!userId) return new Set();
    const p = new URLSearchParams({ select: 'post_id', user_id: `eq.${userId}` });
    const { data } = await rest(`post_reposts?${p}`).catch(() => ({ data: [] }));
    return new Set((data || []).map((x) => x.post_id));
  },

  async togglePostLike(userId, postId, currentlyLiked) {
    if (currentlyLiked) {
      const p = new URLSearchParams({ user_id: `eq.${userId}`, post_id: `eq.${postId}` });
      await rest(`post_likes?${p}`, { method: 'DELETE' });
      return false;
    }
    const p = new URLSearchParams({ on_conflict: 'user_id,post_id' });
    await rest(`post_likes?${p}`, {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: { user_id: userId, post_id: postId },
    });
    return true;
  },

  async togglePostRepost(userId, postId, currentlyReposted) {
    if (currentlyReposted) {
      const p = new URLSearchParams({ user_id: `eq.${userId}`, post_id: `eq.${postId}` });
      await rest(`post_reposts?${p}`, { method: 'DELETE' });
      return false;
    }
    const p = new URLSearchParams({ on_conflict: 'user_id,post_id' });
    await rest(`post_reposts?${p}`, {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: { user_id: userId, post_id: postId },
    });
    return true;
  },

  async createPost(payload) {
    const { data } = await rest('posts?select=*', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: payload,
    });
    return data?.[0];
  },

  async updatePost(id, patch) {
    const p = new URLSearchParams({ id: `eq.${id}`, select: '*' });
    const { data } = await rest(`posts?${p}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: patch,
    });
    return data?.[0];
  },

  async deletePost(id) {
    const p = new URLSearchParams({ id: `eq.${id}` });
    await rest(`posts?${p}`, { method: 'DELETE' });
  },

  async fetchComments(postId) {
    const p = new URLSearchParams({ select: '*', post_id: `eq.${postId}`, order: 'created_at.asc' });
    const { data } = await rest(`post_comments?${p}`).catch(() => ({ data: [] }));
    return data || [];
  },

  async addComment({ post_id, user_id, username, avatar_url, text }) {
    const { data } = await rest('post_comments?select=*', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: { id: generateUuid(), post_id, user_id, username, avatar_url, text },
    });
    return data?.[0];
  },

  // MARK: Stories
  async fetchStories() {
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const p = new URLSearchParams({
      select: '*,profiles(username,avatar_url)',
      created_at: `gte.${since}`,
      order: 'created_at.asc',
    });
    const { data } = await rest(`stories?${p}`).catch(() => ({ data: [] }));
    const groupsMap = new Map();
    for (const row of data || []) {
      if (!groupsMap.has(row.user_id)) {
        groupsMap.set(row.user_id, {
          id: row.user_id,
          username: row.profiles?.username || 'user',
          avatar: row.profiles?.avatar_url || null,
          items: [],
        });
      }
      groupsMap.get(row.user_id).items.push(row);
    }
    return Array.from(groupsMap.values());
  },

  async addStory(userId, imageUrl) {
    await rest('stories', {
      method: 'POST',
      body: { user_id: userId, image_url: imageUrl },
    });
  },

  // MARK: Follows
  async fetchFollowInfo(targetId, myId = null) {
    const [followersCount, followingCount, isFRes, pendingRes] = await Promise.all([
      restCount('follows', new URLSearchParams({ select: 'follower_id', following_id: `eq.${targetId}` })).catch(() => 0),
      restCount('follows', new URLSearchParams({ select: 'following_id', follower_id: `eq.${targetId}` })).catch(() => 0),
      myId
        ? rest(`follows?${new URLSearchParams({ select: 'follower_id', follower_id: `eq.${myId}`, following_id: `eq.${targetId}`, limit: '1' })}`).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
      myId
        ? rest(`follow_requests?${new URLSearchParams({ select: 'requester_id', requester_id: `eq.${myId}`, target_id: `eq.${targetId}`, limit: '1' })}`).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
    ]);
    return {
      followersCount,
      followingCount,
      isFollowing: Boolean(isFRes.data?.[0]),
      isRequested: Boolean(pendingRes.data?.[0]),
    };
  },

  async fetchFollowingIds(myId) {
    if (!myId) return new Set();
    const p = new URLSearchParams({ select: 'following_id', follower_id: `eq.${myId}` });
    const { data } = await rest(`follows?${p}`).catch(() => ({ data: [] }));
    return new Set((data || []).map((x) => x.following_id));
  },

  async toggleFollow(myId, targetProfile, currentlyFollowing, currentlyRequested) {
    if (currentlyFollowing) {
      const p = new URLSearchParams({ follower_id: `eq.${myId}`, following_id: `eq.${targetProfile.id}` });
      await rest(`follows?${p}`, { method: 'DELETE' });
      return { isFollowing: false, isRequested: false };
    }
    if (currentlyRequested) {
      const p = new URLSearchParams({ requester_id: `eq.${myId}`, target_id: `eq.${targetProfile.id}` });
      await rest(`follow_requests?${p}`, { method: 'DELETE' });
      return { isFollowing: false, isRequested: false };
    }
    if (targetProfile.is_private) {
      const p = new URLSearchParams({ on_conflict: 'requester_id,target_id' });
      await rest(`follow_requests?${p}`, {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates' },
        body: { requester_id: myId, target_id: targetProfile.id },
      });
      return { isFollowing: false, isRequested: true };
    }
    await rest('follows', {
      method: 'POST',
      body: { follower_id: myId, following_id: targetProfile.id },
    });
    return { isFollowing: true, isRequested: false };
  },

  // MARK: Reviews & Reposts Tab
  async fetchReviews(sellerId) {
    const p = new URLSearchParams({ select: '*', seller_id: `eq.${sellerId}`, order: 'created_at.desc' });
    const { data } = await rest(`reviews?${p}`).catch(() => ({ data: [] }));
    return data || [];
  },

  async checkCanReviewSeller(myId, sellerId) {
    if (!myId || !sellerId) return { allowed: false, reason: 'Войдите, чтобы оставить отзыв' };
    if (String(myId).toLowerCase() === String(sellerId).toLowerCase()) {
      return { allowed: false, reason: 'Нельзя оставить отзыв самому себе' };
    }
    const [existingRes, chatRes] = await Promise.all([
      rest(`reviews?${new URLSearchParams({ select: 'id,rating,comment', seller_id: `eq.${sellerId}`, reviewer_id: `eq.${myId}`, limit: '1' })}`).catch(() => ({ data: [] })),
      rest(`chats?${new URLSearchParams({
        select: 'id,user1_id,user2_id',
        or: `(and(user1_id.eq.${myId},user2_id.eq.${sellerId}),and(user1_id.eq.${sellerId},user2_id.eq.${myId}))`,
        limit: '1',
      })}`).catch(() => ({ data: [] })),
    ]);

    const existing = existingRes.data?.[0] || null;
    const chat = chatRes.data?.[0] || null;
    if (!chat) {
      return {
        allowed: false,
        alreadyReviewed: Boolean(existing),
        reason: 'Отзыв можно оставить только после сделки или переписки с этим продавцом в чате.',
      };
    }
    const msgsRes = await rest(`messages?${new URLSearchParams({
      select: 'id,sender_id,text',
      chat_id: `eq.${chat.id}`,
      limit: '100',
    })}`).catch(() => ({ data: [] }));
    const msgs = msgsRes.data || [];
    const hasBuyerMsg = msgs.some((m) => String(m.sender_id).toLowerCase() === String(myId).toLowerCase());
    const hasSellerReply = msgs.some((m) => String(m.sender_id).toLowerCase() === String(sellerId).toLowerCase());
    const hasDealConfirmed = msgs.some((m) => {
      const txt = String(m.text || '');
      return txt.includes('[[deal_done:') || (txt.includes('[[offer_status:') && txt.includes('|accepted|'));
    });

    if (!hasDealConfirmed && !(hasBuyerMsg && hasSellerReply)) {
      return {
        allowed: false,
        alreadyReviewed: Boolean(existing),
        reason: 'Чтобы защитить рейтинг от накрутки, отзыв открывается после ответа продавца или подтверждения сделки в чате.',
      };
    }
    return {
      allowed: true,
      alreadyReviewed: Boolean(existing),
      existingReview: existing,
      verifiedDeal: hasDealConfirmed,
    };
  },

  async submitReview({ seller_id, reviewer_id, reviewer_name, reviewer_avatar, listing_title, rating, comment }) {
    const payload = {
      seller_id,
      reviewer_id,
      reviewer_name,
      reviewer_avatar,
      listing_title,
      rating,
      comment,
      created_at: new Date().toISOString(),
    };
    const p = new URLSearchParams({ on_conflict: 'seller_id,reviewer_id', select: '*' });
    const { data } = await rest(`reviews?${p}`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: payload,
    });
    return data?.[0];
  },

  async fetchUnifiedReposts(userId) {
    const [listingReps, postReps] = await Promise.all([
      rest(`reposts?${new URLSearchParams({ select: 'listing_id,created_at', user_id: `eq.${userId}`, order: 'created_at.desc' })}`).catch(() => ({ data: [] })),
      rest(`post_reposts?${new URLSearchParams({ select: 'post_id,created_at', user_id: `eq.${userId}`, order: 'created_at.desc' })}`).catch(() => ({ data: [] })),
    ]);

    const listingIds = (listingReps.data || []).map((x) => x.listing_id);
    const postIds = (postReps.data || []).map((x) => x.post_id);

    const [listingsMap, postsDataRes] = await Promise.all([
      api.fetchListingsByIds(listingIds),
      postIds.length
        ? rest(`posts?${new URLSearchParams({ select: '*', id: encodeIn(postIds) })}`).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
    ]);

    const postsMap = {};
    for (const p of postsDataRes.data || []) postsMap[p.id] = p;

    const items = [];
    for (const r of listingReps.data || []) {
      const l = listingsMap[r.listing_id];
      if (l) items.push({ kind: 'listing', date: r.created_at || l.created_at, listing: l });
    }
    for (const r of postReps.data || []) {
      const p = postsMap[r.post_id];
      if (p) items.push({ kind: 'post', date: r.created_at || p.created_at, post: p });
    }
    items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return items;
  },

  // MARK: Chats & Messages
  async getOrCreateChat(myId, otherId) {
    const myStr = myId.toLowerCase();
    const otherStr = otherId.toLowerCase();
    const [a, b] = myStr < otherStr ? [myStr, otherStr] : [otherStr, myStr];
    const filter = `(and(user_a.eq.${a},user_b.eq.${b}),and(user_a.eq.${b},user_b.eq.${a}))`;

    const selParams = new URLSearchParams({ select: '*', or: filter, limit: '1' });
    const { data: existing } = await rest(`chats?${selParams}`);
    if (existing?.[0]) return existing[0];

    try {
      const { data: created } = await rest('chats?select=*', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: { user_a: a, user_b: b },
      });
      if (created?.[0]) return created[0];
    } catch (err) {
      const { data: retry } = await rest(`chats?${selParams}`).catch(() => ({ data: [] }));
      if (retry?.[0]) return retry[0];
      throw err;
    }
    throw new Error('Не удалось создать чат');
  },

  async fetchChatItems(myId) {
    if (!myId) return [];
    const me = myId.toLowerCase();
    const chatParams = new URLSearchParams({
      select: '*',
      or: `(user_a.eq.${me},user_b.eq.${me})`,
      order: 'last_message_at.desc',
    });
    const { data: chats } = await rest(`chats?${chatParams}`).catch(() => ({ data: [] }));
    if (!chats?.length) return [];

    const chatIds = chats.map((c) => c.id);
    const peerIds = chats.map((c) => (String(c.user_a).toLowerCase() === me ? c.user_b : c.user_a));
    const inChats = encodeIn(chatIds);

    const [peerMap, unreadRes, recentRes] = await Promise.all([
      api.fetchProfilesByIds(peerIds),
      rest(`messages?${new URLSearchParams({ select: 'chat_id', is_read: 'eq.false', sender_id: `neq.${me}`, chat_id: inChats })}`).catch(() => ({ data: [] })),
      rest(`messages?${new URLSearchParams({ select: 'id,chat_id,text,voice_url,created_at', chat_id: inChats, order: 'created_at.desc', limit: String(Math.max(80, chats.length * 6)) })}`).catch(() => ({ data: [] })),
    ]);

    const unreadCounts = {};
    for (const row of unreadRes.data || []) {
      unreadCounts[row.chat_id] = (unreadCounts[row.chat_id] || 0) + 1;
    }

    const latestByChat = {};
    for (const row of recentRes.data || []) {
      if (!latestByChat[row.chat_id]) latestByChat[row.chat_id] = row;
    }

    return chats
      .map((c) => {
        const pid = String(String(c.user_a).toLowerCase() === me ? c.user_b : c.user_a).toLowerCase();
        const peer = peerMap[pid];
        if (!peer) return null;
        const copy = { ...c };
        const latest = latestByChat[c.id];
        if (latest) {
          const preview = latest.voice_url ? '🎤 Голосовое сообщение' : (latest.text || '');
          const hasStored = Boolean((copy.last_message || '').trim());
          if (!hasStored || String(latest.created_at) > String(copy.last_message_at || '')) {
            copy.last_message = preview;
            copy.last_message_at = latest.created_at;
          }
        }
        return { chat: copy, peer, unread: unreadCounts[c.id] || 0 };
      })
      .filter(Boolean)
      .sort((a, b) => String(b.chat.last_message_at || '').localeCompare(String(a.chat.last_message_at || '')));
  },

  async fetchMessages(chatId) {
    const p = new URLSearchParams({ select: '*', chat_id: `eq.${chatId}`, order: 'created_at.asc' });
    const { data } = await rest(`messages?${p}`).catch(() => ({ data: [] }));
    return data || [];
  },

  async sendText(chatId, senderId, text) {
    const { data } = await rest('messages?select=*', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: { chat_id: chatId, sender_id: senderId, text },
    });
    const msg = data?.[0];
    if (msg) {
      await rest(`chats?${new URLSearchParams({ id: `eq.${chatId}` })}`, {
        method: 'PATCH',
        body: { last_message: text, last_message_at: msg.created_at },
      }).catch(() => {});
    }
    return msg;
  },

  async sendVoice(chatId, senderId, blob, durationSec) {
    const type = blob.type || 'audio/webm';
    const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
    const url = await api.uploadBlob(senderId, blob, 'voices', ext, type);
    const { data } = await rest('messages?select=*', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: { chat_id: chatId, sender_id: senderId, voice_url: url, voice_duration: durationSec },
    });
    const msg = data?.[0];
    if (msg) {
      await rest(`chats?${new URLSearchParams({ id: `eq.${chatId}` })}`, {
        method: 'PATCH',
        body: { last_message: '🎤 Голосовое сообщение', last_message_at: msg.created_at },
      }).catch(() => {});
    }
    return msg;
  },

  async markRead(chatId, myId) {
    const p = new URLSearchParams({
      chat_id: `eq.${chatId}`,
      sender_id: `neq.${myId}`,
      is_read: 'eq.false',
    });
    await rest(`messages?${p}`, {
      method: 'PATCH',
      body: { is_read: true },
    }).catch(() => {});
  },

  async deleteMessage(messageId, chatId, wasLatest, fallbackPrev) {
    await rest(`messages?${new URLSearchParams({ id: `eq.${messageId}` })}`, { method: 'DELETE' }).catch(() => {});
    if (wasLatest) {
      const preview = fallbackPrev
        ? (fallbackPrev.voice_url ? '🎤 Голосовое сообщение' : (fallbackPrev.text || ''))
        : null;
      await rest(`chats?${new URLSearchParams({ id: `eq.${chatId}` })}`, {
        method: 'PATCH',
        body: { last_message: preview, last_message_at: fallbackPrev?.created_at || null },
      }).catch(() => {});
    }
  },

  // MARK: Notifications & Follow Requests
  async acceptFollowRequest(requesterId, myId) {
    await rest('follows', {
      method: 'POST',
      body: { follower_id: requesterId, following_id: myId },
    });
    await rest(`follow_requests?${new URLSearchParams({ requester_id: `eq.${requesterId}`, target_id: `eq.${myId}` })}`, {
      method: 'DELETE',
    }).catch(() => {});
  },

  async declineFollowRequest(requesterId, myId) {
    await rest(`follow_requests?${new URLSearchParams({ requester_id: `eq.${requesterId}`, target_id: `eq.${myId}` })}`, {
      method: 'DELETE',
    }).catch(() => {});
  },

  async fetchNotifications(myId) {
    if (!myId) return { requests: [], events: [] };
    const myPostsRes = await rest(`posts?${new URLSearchParams({ select: 'id,caption', user_id: `eq.${myId}`, order: 'created_at.desc', limit: '30' })}`).catch(() => ({ data: [] }));
    const myPostIds = (myPostsRes.data || []).map((x) => x.id);

    const [reqRowsRes, followersRes, reviewsRes, commentsRes, likesRes] = await Promise.all([
      rest(`follow_requests?${new URLSearchParams({ select: '*', target_id: `eq.${myId}`, order: 'created_at.desc', limit: '20' })}`).catch(() => ({ data: [] })),
      rest(`follows?${new URLSearchParams({ select: '*', following_id: `eq.${myId}`, order: 'created_at.desc', limit: '15' })}`).catch(() => ({ data: [] })),
      rest(`reviews?${new URLSearchParams({ select: '*', seller_id: `eq.${myId}`, order: 'created_at.desc', limit: '15' })}`).catch(() => ({ data: [] })),
      myPostIds.length
        ? rest(`post_comments?${new URLSearchParams({ select: '*', post_id: encodeIn(myPostIds), user_id: `neq.${myId}`, order: 'created_at.desc', limit: '20' })}`).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
      myPostIds.length
        ? rest(`post_likes?${new URLSearchParams({ select: '*', post_id: encodeIn(myPostIds), user_id: `neq.${myId}`, order: 'created_at.desc', limit: '20' })}`).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
    ]);

    const actorIds = [
      ...(reqRowsRes.data || []).map((r) => r.requester_id),
      ...(followersRes.data || []).map((f) => f.follower_id),
      ...(reviewsRes.data || []).map((r) => r.reviewer_id),
      ...(commentsRes.data || []).map((c) => c.user_id),
      ...(likesRes.data || []).map((l) => l.user_id),
    ];
    const actors = await api.fetchProfilesByIds(actorIds);

    const requests = (reqRowsRes.data || [])
      .map((r) => ({ requester_id: r.requester_id, created_at: r.created_at, profile: actors[String(r.requester_id).toLowerCase()] }))
      .filter((x) => x.profile);

    const events = [];
    for (const f of followersRes.data || []) {
      const a = actors[String(f.follower_id).toLowerCase()];
      if (a) events.push({ kind: 'follow', actor: a, title: `@${a.username} подписался на вас`, subtitle: '', created_at: f.created_at });
    }
    for (const r of reviewsRes.data || []) {
      const a = actors[String(r.reviewer_id).toLowerCase()];
      events.push({ kind: 'review', actor: a || { id: r.reviewer_id, username: r.reviewer_name, avatar_url: r.reviewer_avatar }, title: `Новый отзыв ★ ${r.rating}/5`, subtitle: r.comment, created_at: r.created_at });
    }
    for (const c of commentsRes.data || []) {
      const a = actors[String(c.user_id).toLowerCase()];
      events.push({ kind: 'comment', actor: a || { id: c.user_id, username: c.username, avatar_url: c.avatar_url }, title: `@${c.username} прокомментировал пост`, subtitle: c.text, created_at: c.created_at });
    }
    for (const l of likesRes.data || []) {
      const a = actors[String(l.user_id).toLowerCase()];
      if (a) events.push({ kind: 'like', actor: a, title: `@${a.username} оценил ваш пост`, subtitle: '', created_at: l.created_at });
    }
    events.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    return { requests, events: events.slice(0, 40) };
  },

  // MARK: Verification Requests & Founder Admin
  async checkIsAdmin(userId) {
    if (!userId) return false;
    try {
      const p = new URLSearchParams({ select: 'user_id', user_id: `eq.${userId}`, limit: '1' });
      const { data } = await rest(`app_admins?${p}`);
      return Boolean(data?.[0]);
    } catch {
      return false;
    }
  },

  async fetchMyVerificationRequest(userId) {
    if (!userId) return null;
    try {
      const p = new URLSearchParams({ select: '*', user_id: `eq.${userId}`, order: 'created_at.desc', limit: '1' });
      const { data } = await rest(`verification_requests?${p}`);
      return data?.[0] || null;
    } catch {
      return null;
    }
  },

  async submitVerificationRequest(userId, { contact, note }) {
    const { data } = await rest('verification_requests?select=*', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: { user_id: userId, contact, note, status: 'pending' },
    });
    return data?.[0];
  },

  async adminSetVerified(targetUserId, verified) {
    const p = new URLSearchParams({ id: `eq.${targetUserId}`, select: '*' });
    const { data } = await rest(`profiles?${p}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { verified: Boolean(verified) },
    });
    return data?.[0];
  },

  async adminSetPromoted(listingId, isPromoted) {
    const p = new URLSearchParams({ id: `eq.${listingId}`, select: '*' });
    const { data } = await rest(`listings?${p}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { is_promoted: Boolean(isPromoted) },
    });
    return data?.[0];
  },

  async adminFetchDashboard() {
    const [reqRes, repRes] = await Promise.all([
      rest(`verification_requests?${new URLSearchParams({ select: '*', order: 'created_at.desc', limit: '50' })}`).catch(() => ({ data: [] })),
      rest(`reports?${new URLSearchParams({ select: '*', order: 'created_at.desc', limit: '50' })}`).catch(() => ({ data: [] })),
    ]);
    const ids = [
      ...(reqRes.data || []).map((r) => r.user_id),
      ...(repRes.data || []).map((r) => r.reporter_id),
      ...(repRes.data || []).map((r) => r.reported_user_id),
    ];
    const profiles = await api.fetchProfilesByIds(ids);
    return {
      requests: (reqRes.data || []).map((r) => ({ ...r, profile: profiles[String(r.user_id).toLowerCase()] })),
      reports: (repRes.data || []).map((r) => ({
        ...r,
        reporter: profiles[String(r.reporter_id).toLowerCase()],
        reported: profiles[String(r.reported_user_id).toLowerCase()],
      })),
    };
  },

  async adminResolveVerificationRequest(reqId, targetUserId, approved) {
    if (approved) {
      await api.adminSetVerified(targetUserId, true);
    }
    const p = new URLSearchParams({ id: `eq.${reqId}` });
    await rest(`verification_requests?${p}`, {
      method: 'PATCH',
      body: { status: approved ? 'approved' : 'rejected' },
    });
  },

  // MARK: Search Listings with Sellers
  async searchListingsWithSellers(query) {
    const clean = String(query || '').trim();
    const matchedUsers = clean ? await api.searchUsers(clean) : [];
    const listings = await api.fetchListings({ query: clean, sellerIds: matchedUsers.map((u) => u.id) });
    const top = listings.slice(0, 24);
    const profiles = await api.fetchProfilesByIds(top.map((l) => l.user_id));
    return top.map((listing) => ({
      listing,
      seller: profiles[String(listing.user_id).toLowerCase()] || null,
    }));
  },

  // MARK: Calls (WebRTC Signaling over calls table)
  safeParseCallRoom(room) {
    if (!room) return null;
    try {
      const parsed = JSON.parse(room);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  },

  async createCall({ chatId = null, callerId, calleeId, offerSdp, candidates = [] }) {
    const { data } = await rest('calls?select=*', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        chat_id: chatId || null,
        caller_id: callerId,
        callee_id: calleeId,
        room: JSON.stringify({ o: offerSdp, oc: candidates }),
        status: 'ringing',
      },
    });
    return data?.[0] || null;
  },

  async patchCallRoom(callId, roomObj) {
    const p = new URLSearchParams({ id: `eq.${callId}` });
    await rest(`calls?${p}`, {
      method: 'PATCH',
      body: { room: JSON.stringify(roomObj) },
    }).catch(() => {});
  },

  async fetchCall(callId) {
    const p = new URLSearchParams({ select: '*', id: `eq.${callId}`, limit: '1' });
    const { data } = await rest(`calls?${p}`).catch(() => ({ data: [] }));
    return data?.[0] || null;
  },

  async answerCall(callId, roomObj) {
    const p = new URLSearchParams({ id: `eq.${callId}`, select: '*' });
    const { data } = await rest(`calls?${p}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { status: 'answered', room: JSON.stringify(roomObj) },
    });
    return data?.[0] || null;
  },

  async updateCallStatus(callId, status) {
    const p = new URLSearchParams({ id: `eq.${callId}` });
    await rest(`calls?${p}`, {
      method: 'PATCH',
      body: { status },
    }).catch(() => {});
  },

  async fetchIncomingCalls(myId) {
    if (!myId) return [];
    const since = new Date(Date.now() - 45_000).toISOString();
    const p = new URLSearchParams({
      select: '*',
      callee_id: `eq.${myId}`,
      status: 'eq.ringing',
      created_at: `gte.${since}`,
      order: 'created_at.desc',
      limit: '3',
    });
    const { data } = await rest(`calls?${p}`).catch(() => ({ data: [] }));
    return data || [];
  },
};
