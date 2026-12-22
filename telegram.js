// telegram.js — Telegram-бот через вебхук (без long polling, работает на Vercel)
const locations = require('./locations.json');
const { CATEGORIES, DEFAULT_CITY_ID } = require('./config');
const { fetchAllAds } = require('./lalafo');
const { buildHtml } = require('./htmlGenerator');
const { markSeen } = require('./state');

const CITIES_PER_PAGE = 15;
const COLUMNS_COUNT = 3;

const CATEGORIES_BY_ID = Object.values(CATEGORIES).reduce((acc, cat) => {
    acc[String(cat.id)] = cat;
    return acc;
}, {});

function chunkArray(array, chunkSize) {
    const result = [];
    for (let i = 0; i < array.length; i += chunkSize) {
        result.push(array.slice(i, i + chunkSize));
    }
    return result;
}

function botToken() {
    return process.env.TELEGRAM_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '';
}

function siteUrl() {
    const raw = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '';
    if (!raw) return '';
    const clean = raw.replace(/\/$/, '');
    return /^https?:\/\//.test(clean) ? clean : `https://${clean}`;
}

async function tg(method, payload, isForm = false) {
    const token = botToken();
    if (!token) throw new Error('TELEGRAM_TOKEN не задан');

    const options = isForm
        ? { method: 'POST', body: payload }
        : {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload)
        };

    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, options);
    const data = await response.json().catch(() => ({}));
    if (!data.ok) {
        console.error(`Telegram ${method}: ${response.status} ${data.description || ''}`);
    }
    return data;
}

function sendMessage(chatId, text, extra = {}) {
    return tg('sendMessage', { chat_id: chatId, text, ...extra });
}

function editMessageText(chatId, messageId, text, extra = {}) {
    return tg('editMessageText', { chat_id: chatId, message_id: messageId, text, ...extra });
}

function editMessageReplyMarkup(chatId, messageId, replyMarkup) {
    return tg('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: replyMarkup });
}

function answerCallback(callbackQueryId, text) {
    const payload = { callback_query_id: callbackQueryId };
    if (text) {
        payload.text = text;
        payload.show_alert = true;
    }
    return tg('answerCallbackQuery', payload);
}

function deleteMessage(chatId, messageId) {
    return tg('deleteMessage', { chat_id: chatId, message_id: messageId });
}

async function sendDocument(chatId, fileName, content, caption) {
    const form = new FormData();
    form.append('chat_id', String(chatId));
    if (caption) form.append('caption', caption);
    form.append('document', new Blob([content], { type: 'text/html; charset=utf-8' }), fileName);
    return tg('sendDocument', form, true);
}

// --- КЛАВИАТУРЫ ---

const keyboards = {
    main: {
        inline_keyboard: [
            [{ text: '🔍 Поиск', callback_data: 'menu_search' }],
            [{ text: '📚 Инструкция', callback_data: 'menu_help' }, { text: '🆘 Инфо', callback_data: 'menu_support' }]
        ]
    },
    searchCategory: {
        inline_keyboard: [
            [{ text: '🏢 Недвижимость', callback_data: 'type_real_estate' }],
            [{ text: '🚗 Транспорт', callback_data: 'type_transport' }],
            [{ text: '🔙 В начало', callback_data: 'nav_main' }]
        ]
    },
    realEstate: {
        inline_keyboard: [
            [{ text: '🏠 Аренда домов', callback_data: `cat:${CATEGORIES.houseRent.id}` }],
            [{ text: '📆 Долгосрочная аренда', callback_data: `cat:${CATEGORIES.houseLong.id}` }],
            [{ text: '🌙 Посуточная аренда', callback_data: `cat:${CATEGORIES.houseDaily.id}` }],
            [{ text: '🔙 Назад', callback_data: 'menu_search' }]
        ]
    }
};

function getCityKeyboard(categoryId, page = 0) {
    const totalPages = Math.max(1, Math.ceil(locations.length / CITIES_PER_PAGE));
    const safePage = Math.min(Math.max(parseInt(page, 10) || 0, 0), totalPages - 1);

    const start = safePage * CITIES_PER_PAGE;
    const citiesOnPage = locations.slice(start, start + CITIES_PER_PAGE);

    const cityButtons = citiesOnPage.map(city => ({
        text: city.name,
        callback_data: `setcity:${categoryId}:${city.id}`
    }));

    const keyboardRows = chunkArray(cityButtons, COLUMNS_COUNT);

    const navRow = [];
    if (safePage > 0) navRow.push({ text: '⬅️', callback_data: `cpage:${categoryId}:${safePage - 1}` });
    navRow.push({ text: `${safePage + 1}/${totalPages}`, callback_data: 'ignore' });
    if (safePage < totalPages - 1) navRow.push({ text: '➡️', callback_data: `cpage:${categoryId}:${safePage + 1}` });

    keyboardRows.push(navRow);
    keyboardRows.push([{ text: '🔙 Назад в меню', callback_data: 'nav_categories' }]);

    return { inline_keyboard: keyboardRows };
}

function controlPanel(categoryId, cityId) {
    return {
        inline_keyboard: [
            [{ text: '▶️ ЗАПУСТИТЬ ПОИСК', callback_data: `go:${categoryId}:${cityId}` }],
            [{ text: '🏙 Сменить город', callback_data: `cpage:${categoryId}:0` }],
            [{ text: '📂 Сменить категорию', callback_data: 'type_real_estate' }],
            [{ text: '🔙 В Главное меню', callback_data: 'nav_main' }]
        ]
    };
}

// --- ЛОГИКА ---

async function runSearch(chatId, messageId, callbackQueryId, categoryId, cityId) {
    await answerCallback(callbackQueryId);

    const cat = CATEGORIES_BY_ID[String(categoryId)];
    const cityObj = locations.find(c => String(c.id) === String(cityId));

    await editMessageReplyMarkup(chatId, messageId, {
        inline_keyboard: [[{ text: '⏳ Загружаю данные…', callback_data: 'ignore' }]]
    }).catch(() => {});

    const loading = await sendMessage(chatId, '⏳ Загружаю объявления с Lalafo…');

    const pages = Math.min(Math.max(parseInt(process.env.SEARCH_PAGES || '3', 10) || 3, 1), 5);
    const items = await fetchAllAds({ categoryId: Number(categoryId), cityId, pages });

    if (loading && loading.result && loading.result.message_id) {
        await deleteMessage(chatId, loading.result.message_id).catch(() => {});
    }
    await editMessageReplyMarkup(chatId, messageId, controlPanel(categoryId, cityId)).catch(() => {});

    if (items.length === 0) {
        await sendMessage(chatId, '❌ Объявлений не найдено. Попробуйте сменить город или категорию.');
        return;
    }

    await markSeen(items.map(item => item.id));

    const subtitle = `${cat ? cat.name : 'Аренда домов'} · ${cityObj ? cityObj.name : 'Весь Кыргызстан'}`;
    await sendDocument(chatId, 'lalafo_report.html', buildHtml(items, { subtitle }),
        `✅ Найдено ${items.length} объявлений: ${subtitle}`);

    const base = siteUrl();
    if (base) {
        const reportUrl = `${base}/?category=${categoryId}&city=${cityId || 'all'}`;
        await sendMessage(chatId, `📄 Отчёт также доступен на сайте: ${reportUrl}`);
    }
}

async function handleUpdate(update) {
    if (!update) return;

    // Команда /start
    if (update.message && typeof update.message.text === 'string' && update.message.text.startsWith('/start')) {
        await sendMessage(update.message.chat.id, '👋 Lalafo Parser v3.0\n\nВыберите раздел:', {
            reply_markup: keyboards.main
        });
        return;
    }

    const query = update.callback_query;
    if (!query) return;

    const chatId = query.message.chat.id;
    const messageId = query.message.message_id;
    const data = query.data || '';

    try {
        if (data === 'ignore') {
            await answerCallback(query.id);
            return;
        }
        if (data === 'type_transport') {
            await answerCallback(query.id, '⛔️ Транспорт пока в разработке');
            return;
        }
        if (data === 'nav_main') {
            await answerCallback(query.id);
            await editMessageText(chatId, messageId, '🏠 Главное меню:', { reply_markup: keyboards.main });
            return;
        }
        if (data === 'menu_search') {
            await answerCallback(query.id);
            await editMessageText(chatId, messageId, '📂 Выберите раздел:', { reply_markup: keyboards.searchCategory });
            return;
        }
        if (data === 'type_real_estate' || data === 'nav_categories') {
            await answerCallback(query.id);
            await editMessageText(chatId, messageId, '🏠 Выберите тип аренды домов:', { reply_markup: keyboards.realEstate });
            return;
        }
        if (data === 'menu_help') {
            await answerCallback(query.id);
            await editMessageText(chatId, messageId,
                '📚 Инструкция\n\n1. Нажмите «Поиск».\n2. Выберите тип аренды домов.\n3. Выберите город.\n4. Нажмите «Запустить поиск».\n\nБот пришлёт HTML-отчёт со ссылками и телефонами.',
                { reply_markup: { inline_keyboard: [[{ text: '🔙 Назад', callback_data: 'nav_main' }]] } });
            return;
        }
        if (data === 'menu_support') {
            await answerCallback(query.id);
            const base = siteUrl();
            await editMessageText(chatId, messageId,
                '🆘 Инфо\n\nПарсер аренды домов Lalafo (Кыргызстан).\nКатегории: аренда, долгосрочная и посуточная аренда домов.' +
                (base ? `\nСайт: ${base}` : ''),
                { reply_markup: { inline_keyboard: [[{ text: '🔙 Назад', callback_data: 'nav_main' }]] } });
            return;
        }

        const [action, a, b] = data.split(':');

        if (action === 'cat') {
            const cat = CATEGORIES_BY_ID[a];
            await answerCallback(query.id);
            if (!cat) return;
            await editMessageText(chatId, messageId,
                `✅ Категория: ${cat.name}\n📍 Теперь выберите город:`,
                { reply_markup: getCityKeyboard(cat.id, 0) });
            return;
        }

        if (action === 'cpage') {
            await answerCallback(query.id);
            await editMessageReplyMarkup(chatId, messageId, getCityKeyboard(a, b || 0));
            return;
        }

        if (action === 'setcity') {
            await answerCallback(query.id);
            const cat = CATEGORIES_BY_ID[a];
            const cityObj = locations.find(c => String(c.id) === String(b));
            if (!cat || !cityObj) return;

            const statusText =
                '⚙️ Панель управления\n' +
                `📂 Категория: ${cat.name}\n` +
                `📍 Город: ${cityObj.name}\n` +
                '📡 Поиск запускается по кнопке ниже';

            await editMessageText(chatId, messageId, statusText, {
                reply_markup: controlPanel(cat.id, cityObj.id)
            });
            return;
        }

        if (action === 'go') {
            const categoryId = a || CATEGORIES.houseRent.id;
            const cityId = b || DEFAULT_CITY_ID;
            await runSearch(chatId, messageId, query.id, categoryId, cityId);
            return;
        }

        await answerCallback(query.id);
    } catch (error) {
        console.error('Ошибка в меню:', error.message);
        try { await answerCallback(query.id); } catch (_) { /* ignore */ }
    }
}

// Отправка одного объявления в чат (для ежедневной рассылки)
async function sendAd(chatId, item) {
    const phone = (item.phones && item.phones[0]) || 'Не указан';
    const caption = [
        `🔥 ${item.title || 'Новое объявление'}`,
        '',
        `💰 ${item.price} ${item.currency}`,
        `📞 ${phone}`,
        `🏙 ${item.city || '-'}`,
        `🔗 ${item.url}`
    ].join('\n');

    const photo = item.images && item.images[0] && item.images[0].original;
    if (photo) {
        const result = await tg('sendPhoto', { chat_id: chatId, photo, caption });
        if (result.ok) return;
    }
    await sendMessage(chatId, caption);
}

module.exports = {
    handleUpdate,
    sendAd,
    sendMessage,
    editMessageText,
    editMessageReplyMarkup,
    answerCallback,
    deleteMessage,
    sendDocument,
    getCityKeyboard,
    controlPanel,
    keyboards,
    siteUrl
};
