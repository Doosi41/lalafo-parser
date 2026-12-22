// api/ads.js — JSON API: GET /api/ads?category=2032&city=103184&pages=2
const { CATEGORIES, DEFAULT_CITY_ID } = require('../config');
const { fetchAllAds } = require('../lalafo');

function clamp(value, min, max, fallback) {
    const num = parseInt(value, 10);
    if (Number.isNaN(num)) return fallback;
    return Math.min(Math.max(num, min), max);
}

module.exports = async (req, res) => {
    if (req.method !== 'GET') {
        return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    const apiKey = process.env.PARSER_API_KEY;
    if (apiKey) {
        const key = req.headers['x-api-key'] || (req.query && req.query.key);
        if (key !== apiKey) {
            return res.status(401).json({ ok: false, error: 'Unauthorized' });
        }
    }

    const query = req.query || {};
    const categoryId = clamp(query.category, 1000, 999999, CATEGORIES.houseRent.id);
    const cityId = query.city === 'all' ? '' : (query.city || DEFAULT_CITY_ID);
    const pages = clamp(query.pages, 1, 5, 1);

    try {
        const items = await fetchAllAds({ categoryId, cityId, pages });
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
        return res.status(200).json({
            ok: true,
            category: categoryId,
            city: cityId || 'all',
            count: items.length,
            items
        });
    } catch (error) {
        console.error('api/ads ошибка:', error.message);
        return res.status(502).json({ ok: false, error: 'Lalafo API error' });
    }
};
