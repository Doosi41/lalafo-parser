# lalafo-parser (Vercel)

Парсер аренды домов с lalafo.kg для Vercel. Ноль зависимостей — только Node.js 20+ и встроенный `fetch`.

## Что умеет

- 🏠 **Категории:** аренда домов (2032), долгосрочная аренда (2033), посуточная аренда (2034). Продажа не парсится.
- 💬 **Telegram-бот на вебхуке:** меню, выбор категории и города, отчёт HTML-документом в чат.
- 📄 **Веб-отчёт на главной:** `https://<проект>.vercel.app/?category=2032&city=103184`
- 🔌 **JSON API для сайта:** `GET /api/ads?category=2032&city=103184&pages=2`
- ⏰ **Cron:** раз в сутки проверяет новые объявления и присылает их в Telegram.

## Деплой на Vercel

1. Запушьте репозиторий в GitHub.
2. Vercel → **Add New Project** → импорт `Doosi41/lalafo-parser`. Framework: **Other**. Build command и Install command оставьте пустыми.
3. В **Environment Variables** добавьте `TELEGRAM_TOKEN` (обязательно для бота) и `TELEGRAM_CHAT_ID` (для cron). Остальные переменные — по желанию, см. `.env.example`.
4. Нажмите **Deploy**.
5. Подключите вебхук Telegram (один раз):

```bash
curl "https://api.telegram.org/bot<ТОКЕН>/setWebhook?url=https://<проект>.vercel.app/api/telegram"
```

Если задан `TELEGRAM_WEBHOOK_SECRET`, добавьте в конец `&secret_token=<секрет>`.
6. Проверьте: `https://<проект>.vercel.app/` — должна открыться таблица объявлений.
7. Cron из `vercel.json` запускается ежедневно в 06:00 UTC (12:00 по Бишкеку). На плане Hobby это 1 запуск в день.

## Локальный запуск

```bash
cp .env.example .env
node index.js
```

Откройте http://127.0.0.1:3000/

## API

### `GET /api/ads`

| Параметр | По умолчанию | Описание |
|:--|:--|:--|
| `category` | `2032` | 2032 — аренда домов, 2033 — долгосрочная, 2034 — посуточно |
| `city` | `103184` | ID города из `locations.json`; `all` — весь Кыргызстан |
| `pages` | `1` | от 1 до 5 страниц |
| `key` | — | если задан `PARSER_API_KEY` (или заголовок `x-api-key`) |

Ответ:

```json
{
  "ok": true,
  "category": 2032,
  "city": "103184",
  "count": 40,
  "items": [
    {
      "id": 59044269,
      "title": "100 м², 3 комнаты",
      "price": 45000,
      "currency": "KGS",
      "city": "Бишкек",
      "url": "https://lalafo.kg/...",
      "phones": ["+996..."],
      "description": "...",
      "username": "...",
      "created_time": 1770000000,
      "updated_time": 1770000000,
      "images": [{ "original": "...", "thumbnail": "..." }]
    }
  ]
}
```

### Остальные адреса

| Адрес | Что делает |
|:--|:--|
| `/` | HTML-отчёт (параметры `category`, `city`, `pages`) |
| `/api/telegram` | Вебхук Telegram (POST) |
| `/api/cron` | Проверка новых объявлений и отправка в Telegram (GET) |

## Переменные окружения

| Переменная | Нужна | Что делает |
|:--|:--|:--|
| `TELEGRAM_TOKEN` | для бота | Токен из @BotFather |
| `TELEGRAM_CHAT_ID` | для cron | Чат для ежедневных уведомлений |
| `TELEGRAM_WEBHOOK_SECRET` | нет | Секрет вебхука Telegram |
| `CRON_SECRET` | нет | Защита `/api/cron` |
| `SITE_URL` | нет | Адрес для ссылки на отчёт (по умолчанию адрес Vercel) |
| `PARSER_API_KEY` | нет | Ключ для `/api/ads` и `/` |
| `LALAFO_COOKIE` | нет | Куки Lalafo, если сайт начнёт блокировать |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | нет | Vercel KV / Upstash Redis для памяти просмотренных объявлений |
| `SEARCH_PAGES` | нет | Сколько страниц качать по кнопке поиска (по умолчанию 3) |
| `CRON_CATEGORIES` | нет | Категории для cron через запятую (по умолчанию `2032`) |
| `CRON_CITY_ID` | нет | Город для cron (по умолчанию `103184`, `all` — весь Кыргызстан) |
| `CRON_WINDOW_HOURS` | нет | За сколько часов брать новые объявления (по умолчанию 24) |
| `CRON_MAX_ADS` | нет | Максимум объявлений за один запуск cron (по умолчанию 10) |

## Файлы

| Файл | Что делает |
|:--|:--|
| `api/report.js` | HTML-отчёт на главной |
| `api/ads.js` | JSON API |
| `api/telegram.js` | Вебхук Telegram-бота |
| `api/cron.js` | Ежедневная проверка новых объявлений |
| `lalafo.js` | Запросы к API Lalafo через `fetch` |
| `telegram.js` | Меню и сообщения бота |
| `htmlGenerator.js` | Сборка HTML-отчёта |
| `state.js` | Память просмотренных ID (память функции или Redis) |
| `config.js`, `locations.json` | Настройки и города |
| `vercel.json` | Маршруты, лимит времени, расписание cron |
| `index.js` | Локальный сервер для разработки |

## Заметки

- Браузер (Playwright) больше не нужен: парсер ходит в API Lalafo обычными HTTP-запросами.
- Если Lalafo начнёт отвечать 403/417, задайте `LALAFO_COOKIE`.
- Будьте вежливы к сайту: не шлите много запросов подряд.
- В объявлениях есть личные данные (телефоны). Не публикуйте отчёты и не коммитьте `.env`.
