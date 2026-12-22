// htmlGenerator.js — собирает HTML-отчет по объявлениям Lalafo
const fs = require('fs');

const HTML_ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => HTML_ESCAPE[ch]);
}

function formatDate(ts) {
    if (!ts) return '-';
    return new Date(ts * 1000).toLocaleString('ru-RU', {
        timeZone: 'Asia/Bishkek',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}

/**
 * Генерирует HTML-отчет на основе массива объявлений Lalafo
 * @param {Array} items - нормализованные объявления
 * @param {object} options - { subtitle: 'Аренда домов · Бишкек' }
 * @returns {string} HTML-страница
 */
function buildHtml(items, options = {}) {
    const subtitle = options.subtitle
        ? `<p class="sub">${esc(options.subtitle)} · обновлено ${esc(formatDate(Math.floor(Date.now() / 1000)))}</p>`
        : '';

    const rows = items.map((item, index) => {
        const phones = item.phones || [];
        const p1 = phones[0] || '-';
        const p2 = phones[1] || '-';
        const p3 = phones[2] || '-';
        const p4 = phones[3] || '-';

        const photoUrl = item.images && item.images[0] ? item.images[0].thumbnail : '';
        const url = item.url || '#';

        return `
        <tr>
            <td>${index + 1}</td>
            <td><code>${esc(item.id)}</code></td>
            <td>
                <a href="${esc(url)}" target="_blank" rel="noopener">
                    ${photoUrl ? `<img src="${esc(photoUrl)}" width="80" alt="photo" loading="lazy"><br>` : ''}
                    🔗 Ссылка
                </a>
            </td>
            <td class="phone"><b>${esc(p1)}</b></td>
            <td>${esc(p2)}</td>
            <td>${esc(p3)}</td>
            <td>${esc(p4)}</td>
            <td><b>${esc(item.title || '-')}</b></td>
            <td class="price">${esc(item.price || '0')} ${esc(item.currency || '')}</td>
            <td><div class="desc">${esc(item.description || '').replace(/\n/g, '<br>')}</div></td>
            <td>${esc(item.city || '-')}</td>
            <td>${esc(item.username || '-')}</td>
            <td>${esc(formatDate(item.created_time))}</td>
            <td>${esc(formatDate(item.updated_time))}</td>
        </tr>`;
    }).join('');

    const emptyRow = items.length === 0
        ? '<tr><td colspan="14" style="text-align:center;padding:30px;color:#888">Объявлений не найдено</td></tr>'
        : '';

    return `<!DOCTYPE html>
    <html lang="ru">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Lalafo: аренда домов</title>
        <style>
            body { font-family: -apple-system, system-ui, sans-serif; background: #f4f7f9; margin: 20px; color: #333; }
            h2 { color: #2c3e50; border-bottom: 2px solid #007bff; padding-bottom: 10px; margin-bottom: 5px; }
            .sub { margin: 0 0 15px; color: #666; font-size: 14px; }
            .wrap { overflow-x: auto; }
            table { width: 100%; border-collapse: collapse; background: white; box-shadow: 0 4px 6px rgba(0,0,0,0.1); border-radius: 8px; overflow: hidden; }
            th { background: #007bff; color: white; padding: 12px 10px; text-align: left; font-size: 13px; white-space: nowrap; }
            td { border-bottom: 1px solid #eee; padding: 10px; font-size: 13px; vertical-align: top; }
            tr:hover { background: #f1f8ff; }
            .price { font-weight: bold; color: #28a745; white-space: nowrap; font-size: 14px; }
            .phone { color: #d63031; white-space: nowrap; }
            .desc { max-height: 100px; overflow-y: auto; max-width: 400px; font-size: 11px; line-height: 1.4; color: #666; background: #fafafa; padding: 5px; border-radius: 4px; }
            code { background: #eee; padding: 2px 4px; border-radius: 3px; font-family: monospace; }
            img { border-radius: 4px; margin-bottom: 5px; border: 1px solid #ddd; }
            a { text-decoration: none; color: #007bff; font-weight: 500; }
        </style>
    </head>
    <body>
        <h2>📊 Отчет по аренде домов (Всего объявлений: ${items.length})</h2>
        ${subtitle}
        <div class="wrap">
        <table>
            <thead>
                <tr>
                    <th>№</th>
                    <th>ID</th>
                    <th>Превью / URL</th>
                    <th>Телефон 1</th>
                    <th>Телефон 2</th>
                    <th>Телефон 3</th>
                    <th>Телефон 4</th>
                    <th>Заголовок</th>
                    <th>Цена</th>
                    <th>Описание</th>
                    <th>Город</th>
                    <th>Имя</th>
                    <th>Создано</th>
                    <th>Обновлено</th>
                </tr>
            </thead>
            <tbody>
                ${rows}${emptyRow}
            </tbody>
        </table>
        </div>
    </body>
    </html>`;
}

// Локальное сохранение отчета в файл (для запуска вне Vercel)
function saveToHtml(items, fileName = 'lalafo_report.html') {
    try {
        fs.writeFileSync(fileName, buildHtml(items), 'utf8');
        console.log(`✅ Отчет успешно сохранен в файл: ${fileName}`);
        return fileName;
    } catch (err) {
        console.error('❌ Ошибка при сохранении HTML:', err);
        return null;
    }
}

module.exports = { buildHtml, saveToHtml, esc, formatDate };
