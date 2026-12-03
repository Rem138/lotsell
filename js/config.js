export const SUPABASE_URL = 'https://wmglxhpcecuebprjgkcg.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_xEhR4y8xup9GgPg7lKBC7A_ga4rYMEM';

export const CATEGORIES = ['Все', 'Авто', 'Запчасти', 'Техника', 'Номера/SIM', 'Одежда'];
export const POSTABLE_CATEGORIES = CATEGORIES.slice(1);

export function specialLabel(category) {
  switch (category) {
    case 'Авто': return 'VIN';
    case 'Запчасти': return 'OEM';
    case 'Техника': return 'IMEI';
    case 'Одежда': return 'Размер (size)';
    default: return 'Номер / оператор';
  }
}

export function generateUuid() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().toLowerCase();
  }
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function safeUrl(url) {
  if (!url) return '';
  const s = String(url).trim();
  if (/^https?:\/\//i.test(s) || /^data:image\//i.test(s) || /^blob:/i.test(s)) {
    return escapeHtml(s);
  }
  return '';
}

export function formatPrice(price) {
  const n = Number(price) || 0;
  return new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
}

export function relativeTime(iso) {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const diff = Math.max(0, (Date.now() - dt.getTime()) / 1000);
  if (diff < 60) return 'только что';
  if (diff < 3600) return `${Math.floor(diff / 60)} мин назад`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ч назад`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} дн назад`;
  return dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function shortTime(iso) {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  const sameDay = dt.toDateString() === now.toDateString();
  if (sameDay) {
    return dt.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }
  return dt.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
}

export function isOnlineRecently(lastSeenAt, showOnline = true) {
  if (!lastSeenAt || showOnline === false) return false;
  const dt = new Date(lastSeenAt);
  if (Number.isNaN(dt.getTime())) return false;
  return (Date.now() - dt.getTime()) < 180_000;
}

export function renderRichCaption(text) {
  const escaped = escapeHtml(text || '');
  return escaped.replace(/(^|\s)([#@][A-Za-zА-Яа-яЁё0-9_.-]{2,32})/g, (full, prefix, token) => {
    if (token.startsWith('#')) {
      return `${prefix}<button type="button" class="tag-link" data-hashtag="${escapeHtml(token)}">${token}</button>`;
    }
    const username = token.slice(1);
    return `${prefix}<button type="button" class="mention-link" data-mention="${escapeHtml(username)}">${token}</button>`;
  });
}

// Совместимость со структурированными сообщениями iOS-приложения
function sanitizePayloadPart(s) {
  return String(s || '')
    .replaceAll('|', ' ')
    .replaceAll(']]', ')')
    .replaceAll('\n', ' ')
    .trim();
}

export const MessagePayload = {
  encodePhoto(url) {
    return `📷 Фото [[photo:${url}]]`;
  },
  encodeListing(l) {
    const t = sanitizePayloadPart(l.title);
    const p = (Array.isArray(l.photos) && l.photos[0]) || '';
    return `🏷 Объявление: ${t} [[listing:${l.id}|${t}|${l.price}|${p}]]`;
  },
  encodeOffer(price, note = '', offerId = generateUuid()) {
    const n = sanitizePayloadPart(note);
    return `💎 Предложение цены: ${price} ₽ [[offer:${price}|${n}|${offerId}]]`;
  },
  encodeOfferStatus(offerId, status, price) {
    const label = status === 'accepted'
      ? `Принято предложение ${price} ₽`
      : `Отклонено предложение ${price} ₽`;
    return `${label} [[offer_status:${offerId}|${status}|${price}]]`;
  },
  encodeEscrow(stage, price, note) {
    const n = sanitizePayloadPart(note);
    const prefix = stage === 'reserved'
      ? `🛡 Безопасная сделка: средства ${price} ₽ зарезервированы`
      : `✓ Безопасная сделка завершена: ${price} ₽ переведены продавцу`;
    return `${prefix} [[escrow:${stage}|${price}|${n}]]`;
  },
  encodeReply(author, snippet, body) {
    const a = sanitizePayloadPart(author);
    const sn = sanitizePayloadPart(snippet).slice(0, 60);
    return `↩︎ ${a}: ${sn}\n[[reply:${a}|${sn}]]\n${body}`;
  },
  parse(raw) {
    if (!raw) return { type: 'text', text: '' };
    const s = String(raw);

    const fwd = s.match(/\[\[fwd:([^\]]+)\]\]([\s\S]*)$/);
    if (fwd) {
      return { type: 'forwarded', from: fwd[1], body: fwd[2].trim() };
    }

    const extract = (prefix) => {
      const idx = s.indexOf(`[[${prefix}`);
      if (idx === -1) return null;
      const end = s.indexOf(']]', idx);
      if (end === -1) return null;
      return s.slice(idx + 2 + prefix.length, end);
    };

    const photo = extract('photo:');
    if (photo) return { type: 'photo', url: photo };

    const listing = extract('listing:');
    if (listing) {
      const [id, title, price, photoURL] = listing.split('|');
      return { type: 'listing', id, title: title || 'Лот', price: Number(price) || 0, photoURL: photoURL || '' };
    }

    const offer = extract('offer:');
    if (offer) {
      const [price, note, offerId] = offer.split('|');
      return { type: 'offer', price: Number(price) || 0, note: note || '', offerId: offerId || '' };
    }

    const offerStatus = extract('offer_status:');
    if (offerStatus) {
      const [offerId, status, price] = offerStatus.split('|');
      return { type: 'offerStatus', offerId, status, price: Number(price) || 0 };
    }

    const escrow = extract('escrow:');
    if (escrow) {
      const [stage, price, note] = escrow.split('|');
      return { type: 'escrow', stage, price: Number(price) || 0, note: note || '' };
    }

    const loc = extract('loc:');
    if (loc) {
      const [lat, lon, title] = loc.split('|');
      return { type: 'location', lat: Number(lat), lon: Number(lon), title: title || 'Точка встречи' };
    }

    const replyIdx = s.indexOf('[[reply:');
    if (replyIdx !== -1) {
      const end = s.indexOf(']]', replyIdx);
      if (end !== -1) {
        const inner = s.slice(replyIdx + 8, end);
        const [author, snippet] = inner.split('|');
        const body = s.slice(end + 2).trim();
        return { type: 'reply', author: author || '', snippet: snippet || '', body };
      }
    }

    return { type: 'text', text: s };
  },
  preview(raw) {
    if (!raw) return 'Нет сообщений';
    const parsed = MessagePayload.parse(raw);
    switch (parsed.type) {
      case 'photo': return '📷 Фото';
      case 'listing': return `🏷 ${parsed.title}`;
      case 'offer': return `💎 Предложение: ${formatPrice(parsed.price)}`;
      case 'offerStatus':
        return parsed.status === 'accepted'
          ? `✓ Принято ${formatPrice(parsed.price)}`
          : `✕ Отклонено ${formatPrice(parsed.price)}`;
      case 'escrow':
        return parsed.stage === 'reserved' ? '🛡 Бронь в Escrow' : '✓ Сделка завершена';
      case 'location': return `📍 ${parsed.title}`;
      case 'forwarded': return `↪︎ ${parsed.body || 'Пересланное сообщение'}`;
      case 'reply': return parsed.body || parsed.snippet;
      default: return parsed.text || 'Нет сообщений';
    }
  },
  isDeal(raw) {
    const t = MessagePayload.parse(raw).type;
    return t === 'listing' || t === 'offer' || t === 'offerStatus' || t === 'escrow';
  }
};

export async function compressImageFile(file, maxSide = 1400, quality = 0.84) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Не удалось обработать изображение'))),
      'image/jpeg',
      quality
    );
  });
}
