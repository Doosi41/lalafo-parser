// api/report.js — HTML-отчет: GET /?category=2032&city=103184&pages=3
const locations = require('../locations.json');
const { CATEGORIES, DEFAULT_CITY_ID } = require('../config');
const { fetchAllAds } = require('../lalafo');
const { buildHtml } = require('../htmlGenerator');

function clamp(value, min, max, fallback) {
    const num = parseInt(value, 10);
    if (Number.isNaN(num)) return fallback;
    return Math.min(Math.max(num, min), max);
}

module.exports = async (req, res) => {
    const query = req.query || {};
    const categoryId = clamp(query.category, 1000, 999999, CATEGORIES.houseRent.id);
    const cityId = query.city === 'all' ? '' : (query.city || DEFAULT_CITY_ID);
    const pages = clamp(query.pages, 1, 5, 3);

    const cat = Object.values(CATEGORIES).find(c => c.id === categoryId);
    const city = locations.find(c => String(c.id) === String(cityId));

    const apiKey = process.env.PARSER_API_KEY;
    if (apiKey) {
        const key = query.key || req.headers['x-api-key'];
        if (key !== apiKey) {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.status(401).send('<!DOCTYPE html><meta charset="utf-8"><p>Доступ запрещён. Нужен параметр ?key=...</p>');
        }
    }

    try {
        const items = await fetchAllAds({ categoryId, cityId, pages });
        const subtitle = `${cat ? cat.name : 'Аренда домов'} · ${city ? city.name : 'Весь Кыргызстан'}`;
        const html = buildHtml(items, { subtitle });

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
        return res.status(200).send(html);
    } catch (error) {
        console.error('api/report ошибка:', error.message);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(502).send('<!DOCTYPE html><meta charset="utf-8"><p>Не удалось загрузить объявления с Lalafo. Попробуйте позже.</p>');
    }
};
