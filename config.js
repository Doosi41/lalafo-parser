// config.js
const CATEGORIES = {
    houseRent: { id: 2032, name: 'Аренда домов' },
    houseLong: { id: 2033, name: 'Долгосрочная аренда домов' },
    houseDaily: { id: 2034, name: 'Аренда домов посуточно' }
};

const DEFAULT_CITY_ID = '103184'; // Бишкек

module.exports = {
    API_URL: 'https://lalafo.kg/api/search/v3/feed/search',
    LALAFO_URL: 'https://lalafo.kg',
    CATEGORIES,
    DEFAULT_CITY_ID,
    USER_AGENT: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
    HEADERS_TEMPLATE: {
        'accept': 'application/json, text/plain, */*',
        'country-id': '12',
        'language': 'ru_RU',
        'language-id': '2',
        'device': 'pc',
        'referer': 'https://lalafo.kg/'
    }
};
