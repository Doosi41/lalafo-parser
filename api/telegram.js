// api/telegram.js — вебхук Telegram: POST /api/telegram
const { handleUpdate } = require('../telegram');

module.exports = async (req, res) => {
    if (req.method === 'GET') {
        return res.status(200).json({
            ok: true,
            service: 'lalafo-parser',
            botTokenSet: Boolean(process.env.TELEGRAM_TOKEN || process.env.TELEGRAM_BOT_TOKEN),
            webhook: 'POST /api/telegram'
        });
    }

    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (secret && req.headers['x-telegram-bot-api-secret-token'] !== secret) {
        return res.status(401).json({ ok: false });
    }

    try {
        await handleUpdate(req.body || {});
    } catch (error) {
        console.error('Webhook ошибка:', error.message);
    }

    return res.status(200).json({ ok: true });
};
