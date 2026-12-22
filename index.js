// index.js — локальный сервер для разработки (на Vercel работают файлы из api/)
const http = require('http');
const fs = require('fs');
const path = require('path');

// Простая загрузка .env без зависимостей
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
        if (match && process.env[match[1]] === undefined) {
            process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
        }
    }
}

const routes = {
    '/': require('./api/report'),
    '/report': require('./api/report'),
    '/api/report': require('./api/report'),
    '/api/ads': require('./api/ads'),
    '/api/telegram': require('./api/telegram'),
    '/api/cron': require('./api/cron')
};

function makeRes(res) {
    let statusCode = 200;
    const api = {
        status(code) { statusCode = code; return api; },
        setHeader(name, value) { res.setHeader(name, value); return api; },
        json(data) {
            if (!res.hasHeader('content-type')) res.setHeader('content-type', 'application/json; charset=utf-8');
            res.statusCode = statusCode;
            res.end(JSON.stringify(data));
        },
        send(data) {
            res.statusCode = statusCode;
            res.end(typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data));
        }
    };
    return api;
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const handler = routes[pathname];

    if (!handler) {
        res.statusCode = 404;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        return res.end(JSON.stringify({ ok: false, error: 'Not found', routes: Object.keys(routes) }));
    }

    const query = {};
    for (const [key, value] of url.searchParams.entries()) query[key] = value;

    let body = {};
    if (req.method === 'POST' || req.method === 'PUT') {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const raw = Buffer.concat(chunks).toString('utf8');
        try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }
    }

    try {
        await handler({ method: req.method, query, body, headers: req.headers }, makeRes(res));
    } catch (error) {
        console.error('Ошибка сервера:', error);
        if (!res.writableEnded) {
            res.statusCode = 500;
            res.setHeader('content-type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: error.message }));
        }
    }
});

const port = process.env.PORT || 3000;
server.listen(port, '127.0.0.1', () => {
    console.log(`🚀 Lalafo parser (локально): http://127.0.0.1:${port}/`);
    console.log(`   Отчёт: http://127.0.0.1:${port}/?category=2032&city=103184`);
    console.log(`   API:   http://127.0.0.1:${port}/api/ads?category=2032&city=103184`);
});
