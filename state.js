// state.js — память о просмотренных объявлениях.
// На Vercel файловая система только для чтения, поэтому ID хранятся в памяти функции,
// а если подключить Vercel KV / Upstash Redis (переменные KV_REST_API_URL и KV_REST_API_TOKEN) — в Redis.
const KEY = 'lalafo:seen';
const memory = new Set();

function kvConfig() {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

async function kv(command) {
    const cfg = kvConfig();
    if (!cfg) return null;
    try {
        const response = await fetch(cfg.url, {
            method: 'POST',
            headers: {
                authorization: `Bearer ${cfg.token}`,
                'content-type': 'application/json'
            },
            body: JSON.stringify(command),
            signal: AbortSignal.timeout(5000)
        });
        const data = await response.json().catch(() => null);
        return data ? data.result : null;
    } catch (error) {
        console.error('KV ошибка:', error.message);
        return null;
    }
}

async function getSeenIds() {
    const ids = new Set(memory);
    const remote = await kv(['SMEMBERS', KEY]);
    if (Array.isArray(remote)) {
        remote.forEach(id => ids.add(String(id)));
    }
    return ids;
}

async function markSeen(ids) {
    const list = [...new Set((ids || []).map(String))];
    list.forEach(id => memory.add(id));
    if (list.length === 0 || !kvConfig()) return;

    for (let i = 0; i < list.length; i += 100) {
        await kv(['SADD', KEY, ...list.slice(i, i + 100)]);
    }
}

module.exports = { getSeenIds, markSeen };
