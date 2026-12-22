// getCountries.js — разовая утилита: скачать список городов Кыргызстана с API Lalafo
const fs = require('fs');

async function downloadCities() {
    console.log('📡 Подключаюсь к API Lalafo для сбора городов...');

    try {
        const response = await fetch('https://lalafo.kg/api/proxy/v3/countries/12/cities', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
                'Country-Id': '12',
                'Language-Id': '2'
            }
        });

        const data = await response.json();
        const list = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : []);

        if (list.length === 0) {
            console.error('❌ Сервер вернул пустой список или ошибку.');
            return;
        }

        const cities = list
            .map(city => ({ id: city.id, name: city.name }))
            .sort((a, b) => a.name.localeCompare(b.name));

        fs.writeFileSync('locations.json', JSON.stringify(cities, null, 2), 'utf8');
        console.log(`✅ Успех! Собрано ${cities.length} населенных пунктов. Файл: locations.json`);
    } catch (error) {
        console.error('❌ Ошибка запроса:', error.message);
    }
}

downloadCities();
