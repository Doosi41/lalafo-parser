// api/cron.js — ежедневная проверка новых объявлений и отправка в Telegram
// Запускается по расписанию Vercel Cron (см. vercel.json) или вручную: GET /api/cron
const { CATEGORIES, DEFAULT_CITY_ID } = require('../config');
const { fetchAds } = require('../lalafo');
const { getSeenIds, markSeen } = require('../state');
const { sendAd } = require('../telegram');

module.exports = async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (secret && req.headers.authorization !== `Bearer ${secret}`) {
        return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const chatId = process.env.TELEGRAM_CHAT_ID;
    const token = process.env.TELEGRAM_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
    if (!chatId || !token) {
        return res.status(200).json({
            ok: true,
            skipped: 'Задайте TELEGRAM_TOKEN и TELEGRAM_CHAT_ID в переменных окружения Vercel'
        });
    }

    const categoryIds = (process.env.CRON_CATEGORIES || String(CATEGORIES.houseRent.id))
        .split(',')
        .map(value => parseInt(value.trim(), 10))
        .filter(Boolean);

    const cityEnv = process.env.CRON_CITY_ID;
    const cityId = cityEnv === 'all' ? '' : (cityEnv || DEFAULT_CITY_ID);

    const windowHours = parseInt(process.env.CRON_WINDOW_HOURS || '24', 10) || 24;
    const since = Math.floor(Date.now() / 1000) - windowHours * 3600;
    const maxAds = parseInt(process.env.CRON_MAX_ADS || '10', 10) || 10;

    try {
        const seen = await getSeenIds();
        const candidates = new Map();

        for (const categoryId of categoryIds) {
            const items = await fetchAds({ categoryId, cityId, page: 1, perPage: 40 });
            for (const item of items) {
                const timestamp = item.updated_time || item.created_time || 0;
                if (timestamp && timestamp < since) continue;
                if (seen.has(String(item.id))) continue;
                if (!candidates.has(item.id)) candidates.set(item.id, item);
            }
        }

        const sorted = [...candidates.values()].sort((a, b) => {
            const ta = a.created_time || a.updated_time || 0;
            const tb = b.created_time || b.updated_time || 0;
            return tb - ta;
        });

        const toSend = sorted.slice(0, maxAds);
        for (const item of toSend) {
            await sendAd(chatId, item);
            await markSeen([item.id]);
        }

        return res.status(200).json({
            ok: true,
            categories: categoryIds,
            found: candidates.size,
            sent: toSend.length
        });
    } catch (error) {
        console.error('api/cron ошибка:', error.message);
        return res.status(500).json({ ok: false, error: error.message });
    }
};
