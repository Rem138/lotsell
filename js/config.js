export const SUPABASE_URL = 'https://wmglxhpcecuebprjgkcg.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_xEhR4y8xup9GgPg7lKBC7A_ga4rYMEM';

export const CATEGORIES = ['Все', 'Авто', 'Мото', 'Запчасти', 'Техника', 'Одежда', 'Аксессуары'];
export const POSTABLE_CATEGORIES = CATEGORIES.slice(1);

export const CAR_BRANDS = [
  'LADA (ВАЗ)', 'Audi', 'BMW', 'BYD', 'Cadillac', 'Changan', 'Chery', 'Chevrolet',
  'Citroen', 'Datsun', 'Dodge', 'Exeed', 'Ferrari', 'Ford', 'GAC', 'Geely',
  'Genesis', 'Haval', 'Honda', 'Hyundai', 'Infiniti', 'Jaguar', 'Jeep', 'Jetour',
  'Kia', 'Lamborghini', 'Land Rover', 'Lexus', 'LiXiang', 'Mazda', 'Mercedes-Benz',
  'MINI', 'Mitsubishi', 'Nissan', 'Omoda', 'Opel', 'Peugeot', 'Porsche', 'RAM',
  'Renault', 'Rolls-Royce', 'Skoda', 'Subaru', 'Suzuki', 'Tank', 'Tesla', 'Toyota',
  'Volkswagen', 'Volvo', 'Voyah', 'Zeekr', 'ГАЗ', 'Москвич', 'УАЗ', 'Другая марка',
];

export const RUSSIAN_CITIES = [
  'Москва', 'Санкт-Петербург', 'Новосибирск', 'Екатеринбург', 'Казань',
  'Нижний Новгород', 'Красноярск', 'Челябинск', 'Самара', 'Уфа',
  'Ростов-на-Дону', 'Краснодар', 'Омск', 'Воронеж', 'Пермь',
  'Волгоград', 'Саратов', 'Тюмень', 'Тольятти', 'Барнаул',
  'Ижевск', 'Махачкала', 'Хабаровск', 'Ульяновск', 'Иркутск',
  'Владивосток', 'Ярославль', 'Севастополь', 'Ставрополь', 'Оренбург',
  'Томск', 'Кемерово', 'Новокузнецк', 'Рязань', 'Набережные Челны',
  'Астрахань', 'Пенза', 'Киров', 'Липецк', 'Балашиха',
  'Чебоксары', 'Калининград', 'Тула', 'Курск', 'Сочи',
  'Улан-Удэ', 'Тверь', 'Магнитогорск', 'Сургут', 'Брянск',
  'Иваново', 'Якутск', 'Владимир', 'Симферополь', 'Белгород',
  'Нижний Тагил', 'Калуга', 'Чита', 'Грозный', 'Волжский',
  'Смоленск', 'Подольск', 'Саранск', 'Вологда', 'Курган',
  'Череповец', 'Орёл', 'Архангельск', 'Владикавказ', 'Нижневартовск',
  'Йошкар-Ола', 'Мурманск', 'Кострома', 'Тамбов', 'Нальчик',
  'Стерлитамак', 'Петрозаводск', 'Химки', 'Нижнекамск', 'Новороссийск',
  'Южно-Сахалинск', 'Петропавловск-Камчатский',
];

export function formatRuPhone(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const digits = s.replace(/\D/g, '');
  if (!digits) return '';
  let d = digits;
  if (d.length === 11 && (d[0] === '8' || d[0] === '7')) {
    d = `7${d.slice(1)}`;
    return `+7 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9, 11)}`;
  }
  if (d.length === 10) {
    return `+7 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6, 8)}-${d.slice(8, 10)}`;
  }
  return s.startsWith('+') ? s : `+${d}`;
}

const VIN_TRANSLIT = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
  '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
};
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export function validateVin(rawVin) {
  const clean = String(rawVin || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return { empty: true, ok: false, level: 'none', normalized: '', message: '' };
  if (clean.length !== 17 || /[IOQ]/.test(clean) || !/^[A-HJ-NPR-Z0-9]{17}$/.test(clean)) {
    return {
      empty: false,
      ok: false,
      level: 'invalid',
      normalized: clean,
      message: 'VIN должен содержать 17 латинских символов без I, O, Q',
    };
  }
  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    sum += (VIN_TRANSLIT[clean[i]] ?? 0) * VIN_WEIGHTS[i];
  }
  const rem = sum % 11;
  const expected = rem === 10 ? 'X' : String(rem);
  const checkMatched = clean[8] === expected;
  return {
    empty: false,
    ok: true,
    level: checkMatched ? 'verified' : 'format_ok',
    normalized: clean,
    message: checkMatched
      ? 'VIN подтверждён (контрольный разряд ISO 3779)'
      : 'Формат VIN корректный (17 знаков)',
  };
}

const PLATE_LAT_TO_CYR = {
  A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н',
  O: 'О', P: 'Р', C: 'С', T: 'Т', Y: 'У', X: 'Х',
};

export function validateRuPlate(rawPlate) {
  const raw = String(rawPlate || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!raw) return { empty: true, ok: false, normalized: '', formatted: '', region: '', message: '' };
  const norm = raw.split('').map((ch) => PLATE_LAT_TO_CYR[ch] || ch).join('').replace(/[^АВЕКМНОРСТУХ0-9]/g, '');
  const stdMatch = norm.match(/^([АВЕКМНОРСТУХ])(\d{3})([АВЕКМНОРСТУХ]{2})(\d{2,3})$/);
  if (stdMatch) {
    return {
      empty: false,
      ok: true,
      normalized: norm,
      formatted: `${stdMatch[1]} ${stdMatch[2]} ${stdMatch[3]} · ${stdMatch[4]}`,
      region: stdMatch[4],
      message: `Гос. номер РФ подтверждён (рег. ${stdMatch[4]})`,
    };
  }
  const motoMatch = norm.match(/^(\d{4})([АВЕКМНОРСТУХ]{2})(\d{2,3})$/);
  if (motoMatch) {
    return {
      empty: false,
      ok: true,
      normalized: norm,
      formatted: `${motoMatch[1]} ${motoMatch[2]} · ${motoMatch[3]}`,
      region: motoMatch[3],
      message: `Мото гос. номер РФ подтверждён (рег. ${motoMatch[3]})`,
    };
  }
  return {
    empty: false,
    ok: false,
    normalized: norm,
    formatted: norm,
    region: '',
    message: 'Проверьте формат номера РФ (например, А123ВС77)',
  };
}

const VIN_WMI_BRANDS = {
  XTA: ['LADA (ВАЗ)'],
  XTT: ['УАЗ'],
  X96: ['ГАЗ'],
  X4X: ['BMW'],
  X7L: ['Renault'],
  XW8: ['Volkswagen', 'Skoda'],
  XW7: ['Toyota'],
  Z94: ['Hyundai', 'Kia'],
  Z8N: ['Nissan'],
  Z8T: ['Peugeot', 'Citroen', 'Mitsubishi'],
  Z6F: ['Ford'],
  XWE: ['Kia'],
  WBA: ['BMW'],
  WBS: ['BMW'],
  WBY: ['BMW'],
  WMW: ['MINI'],
  WDB: ['Mercedes-Benz'],
  WDD: ['Mercedes-Benz'],
  WDC: ['Mercedes-Benz'],
  WDF: ['Mercedes-Benz'],
  W1K: ['Mercedes-Benz'],
  W1N: ['Mercedes-Benz'],
  WVW: ['Volkswagen'],
  WV1: ['Volkswagen'],
  WV2: ['Volkswagen'],
  WAU: ['Audi'],
  WA1: ['Audi'],
  TMB: ['Skoda'],
  WP0: ['Porsche'],
  WP1: ['Porsche'],
  W0L: ['Opel'],
  WF0: ['Ford'],
  VF1: ['Renault'],
  VF3: ['Peugeot'],
  VF7: ['Citroen'],
  KMH: ['Hyundai'],
  KNA: ['Kia'],
  KNC: ['Kia'],
  KND: ['Kia'],
  U5Y: ['Kia'],
  JTD: ['Toyota'],
  JTE: ['Toyota'],
  JTM: ['Toyota'],
  JTN: ['Toyota'],
  SB1: ['Toyota'],
  NMT: ['Toyota'],
  JTH: ['Lexus'],
  JTJ: ['Lexus'],
  JN1: ['Nissan'],
  SJN: ['Nissan'],
  JNK: ['Infiniti'],
  JMZ: ['Mazda'],
  JM1: ['Mazda'],
  JHM: ['Honda'],
  SHH: ['Honda'],
  JMB: ['Mitsubishi'],
  JF1: ['Subaru'],
  JF2: ['Subaru'],
  JS1: ['Suzuki'],
  JS2: ['Suzuki'],
  YV1: ['Volvo'],
  SAL: ['Land Rover'],
  SAJ: ['Jaguar'],
  LVV: ['Chery', 'Exeed', 'Omoda', 'Jetour'],
  L6T: ['Geely', 'Zeekr'],
  Y4K: ['Geely'],
  LGW: ['Haval', 'Tank'],
  LS4: ['Changan'],
  LS5: ['Changan'],
  LZW: ['LiXiang'],
  '5YJ': ['Tesla'],
  '7SA': ['Tesla'],
  '1FA': ['Ford'],
  '1FT': ['Ford'],
  '1G1': ['Chevrolet'],
  KL1: ['Chevrolet'],
  '1C4': ['Jeep'],
};

const VIN_YEAR_SEQ = 'ABCDEFGHJKLMNPRSTVWXY123456789';

function normBrandToken(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]/g, '');
}

export function decodeVinInfo(rawVin, declaredBrand = '', declaredYear = '') {
  const clean = String(rawVin || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length !== 17 || /[IOQ]/.test(clean)) {
    return null;
  }
  const wmi = clean.slice(0, 3);
  const candidates = VIN_WMI_BRANDS[wmi] || null;

  const yChar = clean[9];
  const yIdx = VIN_YEAR_SEQ.indexOf(yChar);
  let modelYear = null;
  if (yIdx !== -1) {
    const yModern = 2010 + yIdx;
    const yClassic = 1980 + yIdx;
    const maxPlausible = new Date().getFullYear() + 1;
    const declY = Number(String(declaredYear || '').replace(/\D/g, ''));
    if (declY >= 1980 && declY <= maxPlausible) {
      modelYear = Math.abs(yModern - declY) <= Math.abs(yClassic - declY) && yModern <= maxPlausible ? yModern : yClassic;
    } else {
      modelYear = yModern <= maxPlausible ? yModern : yClassic;
    }
  }

  let brandMatch = null;
  const declBrandNorm = normBrandToken(declaredBrand);
  if (candidates && declBrandNorm && declBrandNorm !== normBrandToken('Другая марка')) {
    brandMatch = candidates.some((c) => {
      const cn = normBrandToken(c);
      return cn === declBrandNorm || cn.includes(declBrandNorm) || declBrandNorm.includes(cn);
    });
  }

  let yearMatch = null;
  const declYearNum = Number(String(declaredYear || '').replace(/\D/g, ''));
  if (modelYear && declYearNum >= 1980 && declYearNum <= 2035) {
    yearMatch = Math.abs(modelYear - declYearNum) <= 1;
  }

  return {
    wmi,
    brands: candidates,
    brandLabel: candidates ? candidates.join(' / ') : '',
    modelYear,
    brandMatch,
    yearMatch,
  };
}

export function verifyAutoIdentifiers({ vin = '', plate = '', brand = '', year = '' } = {}) {
  const vinRes = validateVin(vin);
  const vinDecoded = vinRes.ok ? decodeVinInfo(vinRes.normalized, brand, year) : null;
  return {
    vin: vinRes,
    plate: validateRuPlate(plate),
    vinDecoded,
  };
}

export const CATALOG_TREE = {
  'Авто': {
    'Легковые': ['Седаны и лифтбеки', 'Купе и спорткары', 'Кроссоверы и внедорожники', 'Универсалы и хэтчбеки', 'Классика и янгтаймеры'],
    'Коммерческий транспорт': ['Микроавтобусы', 'Фургоны и пикапы'],
  },
  'Мото': {
    'Мотоциклы': ['Спортбайки', 'Нейкеды и стритфайтеры', 'Круизеры и чопперы', 'Эндуро и кросс', 'Туристические'],
    'Скутеры и питбайки': ['Макси-скутеры', 'Питбайки', 'Электромотоциклы'],
    'Квадроциклы и снегоходы': ['Квадроциклы', 'Багги', 'Снегоходы'],
  },
  'Запчасти': {
    'Двигатель и трансмиссия': ['Двигатель в сборе', 'КПП и сцепление', 'Турбины и впуск', 'Выхлопная система', 'Охлаждение'],
    'Ходовая и тормоза': ['Тормозная система', 'Амортизаторы и пневма', 'Рычаги и приводы', 'Рулевое управление'],
    'Колёса и шины': ['Диски', 'Шины', 'Колёса в сборе', 'Проставки и крепёж'],
    'Кузов и салон': ['Оптика и фары', 'Бамперы и обвесы', 'Кузовные элементы', 'Сиденья и руль', 'Элементы салона'],
    'Электрика и мультимедиа': ['ЭБУ и датчики', 'Мультимедиа и приборки', 'Генераторы и стартеры'],
  },
  'Техника': {
    'Смартфоны и гаджеты': ['Смартфоны', 'Планшеты', 'Смарт-часы', 'Наушники и аудио'],
    'Компьютеры и периферия': ['Ноутбуки', 'Моноблоки и ПК', 'Мониторы', 'Комплектующие'],
    'Фото, видео и консоли': ['Игровые приставки', 'Камеры и объективы', 'Дроны'],
  },
  'Одежда': {
    'Верхняя одежда': ['Куртки', 'Жилеты', 'Пуховики', 'Пальто и плащи', 'Ветровки и бомберы'],
    'Кофты и верх': ['Лонгсливы', 'Худи и свитшоты', 'Футболки и поло', 'Рубашки', 'Свитеры и кардиганы'],
    'Низ': ['Джинсы', 'Брюки и карго', 'Спортивные штаны', 'Шорты'],
    'Обувь': ['Кроссовки и кеды', 'Ботинки и челси', 'Лоферы и классика', 'Клоги и летняя'],
    'Комплекты и спорт': ['Спортивные костюмы', 'Термобельё', 'Трикотаж и комбинезоны'],
  },
  'Аксессуары': {
    'Часы и украшения': ['Наручные часы', 'Браслеты и кольца', 'Цепи и подвески'],
    'Сумки и багаж': ['Сумки через плечо', 'Рюкзаки', 'Дорожные сумки', 'Кошельки и картхолдеры'],
    'Очки и головные уборы': ['Солнцезащитные очки', 'Кепки и панамы', 'Шапки, шарфы и перчатки'],
  },
};

export const CATEGORY_SPECS = {
  'Авто': [
    { key: 'brand', label: 'Марка', options: ['', ...CAR_BRANDS] },
    { key: 'model', label: 'Модель / Комплектация', placeholder: '911 Carrera S / M5 F90' },
    { key: 'year', label: 'Год выпуска', placeholder: '2021' },
    { key: 'mileage', label: 'Пробег, км', placeholder: '34 000' },
    { key: 'engine', label: 'Двигатель', placeholder: '3.0 л · 450 л.с.' },
    { key: 'transmission', label: 'Коробка (КПП)', options: ['', 'Автомат', 'Робот', 'Механика', 'Вариатор'] },
    { key: 'drive', label: 'Привод', options: ['', 'Полный', 'Задний', 'Передний'] },
    { key: 'plate', label: 'Гос. номер РФ', placeholder: 'А123ВС77' },
    { key: 'vin', label: 'VIN / Кузов (17 знаков)', placeholder: 'WP0AB2A9...' },
    { key: 'condition', label: 'Состояние', options: ['', 'Как новый', 'Отличное', 'Хорошее', 'Требует внимания'] },
  ],
  'Мото': [
    { key: 'brand', label: 'Марка и модель', placeholder: 'Ducati Panigale V4' },
    { key: 'year', label: 'Год выпуска', placeholder: '2022' },
    { key: 'engine_cc', label: 'Объём двигателя, см³', placeholder: '998' },
    { key: 'mileage', label: 'Пробег, км / моточасы', placeholder: '4 800' },
    { key: 'vin', label: 'VIN / Номер рамы', placeholder: 'ZDM...' },
    { key: 'condition', label: 'Состояние', options: ['', 'Как новый', 'Отличное', 'Хорошее', 'После падения / ремонт'] },
  ],
  'Запчасти': [
    { key: 'part_brand', label: 'Бренд / Производитель', placeholder: 'Brembo / HRE / OEM' },
    { key: 'oem', label: 'OEM / Артикул', placeholder: '4M0615107...' },
    { key: 'fitment', label: 'Совместимость (модель/кузов)', placeholder: 'BMW G20 / G80, Porsche 992' },
    { key: 'origin', label: 'Тип детали', options: ['', 'Оригинал', 'Тюнинг / Спорт', 'Аналог'] },
    { key: 'condition', label: 'Состояние', options: ['', 'Новое', 'Снято с нового авто', 'Б/у оригинал', 'Восстановлено'] },
  ],
  'Техника': [
    { key: 'brand', label: 'Бренд и модель', placeholder: 'Apple iPhone 16 Pro' },
    { key: 'storage', label: 'Память / Конфигурация', placeholder: '256 GB / 16 GB RAM' },
    { key: 'serial', label: 'IMEI / Серийный номер', placeholder: 'По желанию' },
    { key: 'condition', label: 'Состояние', options: ['', 'Новое (запечатано)', 'Как новое', 'Отличное', 'Хорошее'] },
    { key: 'bundle', label: 'Комплектация', placeholder: 'Коробка, чек, кабель' },
  ],
  'Одежда': [
    { key: 'brand', label: 'Бренд', placeholder: "Stone Island / Nike / Arc'teryx" },
    { key: 'size', label: 'Размер (одежда / обувь)', placeholder: 'L / 50 / 42 EU' },
    { key: 'fit', label: 'Посадка / Силуэт', options: ['', 'Стандартная', 'Оверсайз', 'Приталенная', 'Укороченная', 'Кроссовки / Ботинки'] },
    { key: 'material', label: 'Материал', placeholder: '100% хлопок / Замша / Кожа' },
    { key: 'color', label: 'Цвет', placeholder: 'Чёрный / Графит' },
    { key: 'condition', label: 'Состояние', options: ['', 'Новое с бирками / DS', 'Новое без бирок', 'Отличное', 'Хорошее'] },
  ],
  'Обувь': [
    { key: 'brand', label: 'Бренд и силуэт', placeholder: 'New Balance 991v2' },
    { key: 'size', label: 'Размер (EU / US / см)', placeholder: '42 EU / 26.5 см' },
    { key: 'color', label: 'Расцветка', placeholder: 'Nimbus Cloud / Cream' },
    { key: 'material', label: 'Материалы', placeholder: 'Замша, сетка, кожа' },
    { key: 'condition', label: 'Состояние', options: ['', 'Новые в коробке (DS)', 'Примерялись', 'Отличное', 'Хорошее'] },
  ],
  'Аксессуары': [
    { key: 'brand', label: 'Бренд', placeholder: 'Oakley / Bottega Veneta / Omega' },
    { key: 'size', label: 'Размер / Габариты', placeholder: 'One Size / 40 мм' },
    { key: 'material', label: 'Материал', placeholder: 'Натуральная кожа / Титан / Сталь' },
    { key: 'condition', label: 'Состояние', options: ['', 'Новое (полный комплект)', 'Как новое', 'Хорошее'] },
    { key: 'auth', label: 'Документы / Легит', placeholder: 'Коробка, пыльник, чек' },
  ],
};

export function getGroupsForCategory(category) {
  const node = CATALOG_TREE[category];
  return node ? Object.keys(node) : [];
}

export function getSubcatsForGroup(category, group) {
  const node = CATALOG_TREE[category];
  if (!node) return [];
  if (group && node[group]) return node[group];
  return Object.values(node).flat();
}

export function specialLabel(category) {
  switch (category) {
    case 'Авто': return 'VIN / Кузов';
    case 'Мото': return 'VIN / Номер рамы';
    case 'Запчасти': return 'OEM / Артикул';
    case 'Техника': return 'IMEI / Серийный номер';
    case 'Одежда': return 'Размер (size)';
    case 'Обувь': return 'Размер (EU/US)';
    case 'Аксессуары': return 'Бренд / Материал';
    default: return 'Детали';
  }
}

export function encodeListingSpecs({ group = '', subcat = '', phone = '', specs = {} } = {}) {
  const cleanSpecs = {};
  for (const [k, val] of Object.entries(specs || {})) {
    const v = String(val || '').trim();
    if (v) cleanSpecs[k] = v;
  }
  const g = String(group || '').trim();
  const s = String(subcat || '').trim();
  const p = formatRuPhone(phone);
  if (!g && !s && !p && !Object.keys(cleanSpecs).length) return null;
  const payload = { g, s, v: cleanSpecs };
  if (p) payload.p = p;
  return `LS2::${JSON.stringify(payload)}`;
}

export function parseListingSpecs(listing) {
  const raw = String(listing?.special_field || '').trim();
  const cat = listing?.category || '';
  if (!raw) return { group: '', subcat: '', phone: '', specs: [], rawMap: {} };

  if (raw.startsWith('LS2::')) {
    try {
      const obj = JSON.parse(raw.slice(5));
      const defs = CATEGORY_SPECS[cat] || [];
      const rawMap = obj?.v && typeof obj.v === 'object' ? obj.v : {};
      const specs = [];
      const seen = new Set();
      for (const def of defs) {
        const val = String(rawMap[def.key] || '').trim();
        if (val) {
          specs.push({ key: def.key, label: def.label, value: val });
          seen.add(def.key);
        }
      }
      for (const [k, val] of Object.entries(rawMap)) {
        const s = String(val || '').trim();
        if (s && !seen.has(k)) specs.push({ key: k, label: k, value: s });
      }
      return {
        group: String(obj?.g || ''),
        subcat: String(obj?.s || ''),
        phone: formatRuPhone(obj?.p || ''),
        specs,
        rawMap,
      };
    } catch {}
  }

  return {
    group: '',
    subcat: '',
    phone: '',
    specs: [{ key: 'legacy', label: specialLabel(cat), value: raw }],
    rawMap: { legacy: raw },
  };
}

export function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem('lotsell.prefs') || '{}');
    return {
      haptics: raw.haptics !== false,
      sounds: raw.sounds !== false,
    };
  } catch {
    return { haptics: true, sounds: true };
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem('lotsell.prefs', JSON.stringify(prefs));
  } catch {}
}

export function triggerHaptic(kind = 'light') {
  try {
    const prefs = loadPrefs();
    if (!prefs.haptics) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const pattern = kind === 'heavy' ? [18, 25, 18] : kind === 'medium' ? 14 : 8;
      navigator.vibrate(pattern);
    }
  } catch {}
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
  return (Date.now() - dt.getTime()) < 240_000;
}

export function formatLastSeen(lastSeenAt, showOnline = true) {
  if (showOnline === false) return 'был(а) недавно';
  if (!lastSeenAt) return '';
  const dt = new Date(lastSeenAt);
  if (Number.isNaN(dt.getTime())) return '';
  const diffSec = Math.max(0, (Date.now() - dt.getTime()) / 1000);
  if (diffSec < 240) return 'в сети';
  if (diffSec < 3600) return `был(а) ${Math.max(1, Math.floor(diffSec / 60))} мин назад`;

  const now = new Date();
  const timeStr = dt.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (dt.toDateString() === now.toDateString()) {
    return `был(а) сегодня в ${timeStr}`;
  }
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (dt.toDateString() === yest.toDateString()) {
    return `был(а) вчера в ${timeStr}`;
  }
  return `был(а) ${dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}`;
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
  encodeCall(status = 'ended', duration = 0) {
    const d = Math.max(0, Math.round(Number(duration) || 0));
    const clock = `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`;
    const label = status === 'declined'
      ? '📞 Звонок отклонён'
      : d > 0
      ? `📞 Аудиозвонок · ${clock}`
      : '📞 Пропущенный звонок';
    return `${label} [[call:${status}|${d}]]`;
  },
  encodeDealDone(note = '') {
    const n = sanitizePayloadPart(note);
    return `✓ Сделка проведена${n ? `: ${n}` : ''} [[deal_done:${n}]]`;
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

    const call = extract('call:');
    if (call) {
      const [status, duration] = call.split('|');
      return { type: 'call', status: status || 'ended', duration: Number(duration) || 0 };
    }

    const dealDone = extract('deal_done:');
    if (dealDone !== null) {
      return { type: 'dealDone', note: dealDone || '' };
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
      case 'call': {
        const d = Math.max(0, Math.round(Number(parsed.duration) || 0));
        if (parsed.status === 'declined') return '📞 Звонок отклонён';
        return d > 0 ? `📞 Аудиозвонок · ${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}` : '📞 Пропущенный звонок';
      }
      case 'dealDone':
        return parsed.note ? `🤝 Сделка: ${parsed.note}` : '🤝 Сделка подтверждена';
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
