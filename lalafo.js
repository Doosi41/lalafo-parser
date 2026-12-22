// lalafo.js — запросы к API Lalafo на нативном fetch (работает на Vercel без браузера)
const { API_URL, USER_AGENT, HEADERS_TEMPLATE, DEFAULT_CITY_ID, CATEGORIES } = require('./config');

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function getPhones(item) {
    const phones = [];
    if (item.mobile) phones.push(String(item.mobile));

    const user = item.user || {};
    const contacts = user.business?.features?.contact_phones?.model?.contacts || [];
    for (const contact of contacts) {
        if (contact.phone && !phones.includes(String(contact.phone))) {
            phones.push(String(contact.phone));
        }
    }
    return phones;
}

function normalizeItem(item) {
    const images = Array.isArray(item.images) ? item.images : [];
    const url = item.url
        ? (String(item.url).startsWith('http') ? item.url : `https://lalafo.kg${item.url}`)
        : '';

    return {
        id: item.id,
        title: item.title || '',
        price: item.price ?? 0,
        currency: item.currency || '',
        city: item.city || '',
        url,
        phones: getPhones(item),
        description: item.description || '',
        username: (item.user && item.user.username) || '',
        created_time: item.created_time || null,
        updated_time: item.updated_time || null,
        images: images.map(img => ({
            original: img.original_url || '',
            thumbnail: img.thumbnail_url || img.original_url || ''
        }))
    };
}

/**
 * Запрос одной страницы объявлений с Lalafo.
 * @param {object} options
 * @param {number|string} options.categoryId - 2032 / 2033 / 2034
 * @param {string} options.cityId - ID города, пустая строка = весь Кыргызстан
 * @param {number} options.page - номер страницы
 * @param {number} options.perPage - сколько объявлений на странице
 * @returns {Promise<Array>} список нормализованных объявлений
 */
async function fetchAds({ categoryId = CATEGORIES.houseRent.id, cityId = DEFAULT_CITY_ID, page = 1, perPage = 40 } = {}) {
    const cookie = process.env.LALAFO_COOKIE || '';

    const url = new URL(API_URL);
    url.searchParams.set('expand', 'url');
    url.searchParams.set('per-page', String(perPage));
    url.searchParams.set('category_id', String(categoryId));
    url.searchParams.set('page', String(page));
    if (cityId) url.searchParams.set('city_id', String(cityId));

    const headers = { ...HEADERS_TEMPLATE, 'user-agent': USER_AGENT };
    if (cookie) headers.cookie = cookie;

    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const response = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });

            if (!response.ok) {
                console.error(`Lalafo API: статус ${response.status} (страница ${page})`);
                if ((response.status === 403 || response.status === 417 || response.status >= 500) && attempt === 0) {
                    await sleep(700);
                    continue;
                }
                return [];
            }

            const data = await response.json().catch(() => null);
            const items = data && Array.isArray(data.items) ? data.items : [];
            return items.map(normalizeItem);
        } catch (error) {
            console.error('Lalafo API ошибка:', error.message);
            if (attempt === 0) {
                await sleep(700);
                continue;
            }
            return [];
        }
    }
    return [];
}

/**
 * Запрос нескольких страниц подряд с удалением дублей.
 */
async function fetchAllAds({ categoryId = CATEGORIES.houseRent.id, cityId = DEFAULT_CITY_ID, pages = 3, perPage = 40 } = {}) {
    const byId = new Map();
    for (let page = 1; page <= pages; page++) {
        const items = await fetchAds({ categoryId, cityId, page, perPage });
        if (items.length === 0) break;
        for (const item of items) {
            if (!byId.has(item.id)) byId.set(item.id, item);
        }
        if (items.length < perPage) break;
    }
    return [...byId.values()];
}

module.exports = { fetchAds, fetchAllAds, normalizeItem, getPhones };
