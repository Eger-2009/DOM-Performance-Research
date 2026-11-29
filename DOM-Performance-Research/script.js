(() => {
    'use strict';

    // Получение HTML-элемента по его ID
    const $ = id => document.getElementById(id);

    // Список исследуемых методов оптимизации DOM
    const methods = [
        ['A', 'Чередование чтения/записи'],
        ['B', 'Группировка операций'],
        ['C', 'CSS-класс контейнера']
    ];

    // Массивы для хранения исходных измерений и итоговой статистики
    let raw = [];
    let summary = [];

    // Ожидание следующего кадра браузера
    const frame = () => new Promise(resolve => {
        requestAnimationFrame(() => resolve());
    });

    // Ожидание двух кадров для стабилизации отображения
    const settle = async () => {
        await frame();
        await frame();
    };

    // Вычисление среднего арифметического
    const avg = array => {
        return array.reduce((sum, value) => sum + value, 0) / array.length;
    };

    // Вычисление медианы
    const med = array => {
        const sorted = [...array].sort((a, b) => a - b);
        const middle = sorted.length >> 1;

        return sorted.length % 2
            ? sorted[middle]
            : (sorted[middle - 1] + sorted[middle]) / 2;
    };

    // Получение процентиля
    const pct = (array, percentile) => {
        const sorted = [...array].sort((a, b) => a - b);
        const index = Math.min(
            array.length - 1,
            Math.ceil(percentile * array.length) - 1
        );

        return sorted[index];
    };

    // Форматирование числа до трех знаков после запятой
    const fmt = value => value.toFixed(3);

    // Перемешивание элементов массива
    const shuffle = array => {
        array = [...array];

        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));

            [array[i], array[j]] = [array[j], array[i]];
        }

        return array;
    };


    // --------------------------------------------------
    // СОЗДАНИЕ ТЕСТОВОЙ DOM-СТРУКТУРЫ
    // --------------------------------------------------

    function build(n) {
        $('host').replaceChildren();

        const list = document.createElement('div');
        list.className = 'test-list';

        const fragment = document.createDocumentFragment();

        // Создание заданного количества тестовых элементов
        for (let i = 0; i < n; i++) {
            const element = document.createElement('div');

            element.className = 'test-card';
            element.textContent =
                `Элемент ${i + 1}. Тестовая строка для расчёта переноса текста и высоты блока.`;

            fragment.append(element);
        }

        // Добавление элементов в DOM одним действием
        list.append(fragment);
        $('host').append(list);

        // Принудительное получение высоты для расчета layout
        void list.offsetHeight;

        return list;
    }


    // --------------------------------------------------
    // СБРОС ИСХОДНОГО СОСТОЯНИЯ DOM
    // --------------------------------------------------

    function reset(list) {
        list.dataset.optimized = 'false';

        for (const element of list.children) {
            element.style.width = '';
        }
    }


    // --------------------------------------------------
    // МЕТОД A: ЧЕРЕДОВАНИЕ ЧТЕНИЯ И ЗАПИСИ
    // --------------------------------------------------

    function A(list) {
        for (const element of list.children) {
            element.style.width = '180px';

            // Чтение геометрии после изменения стиля
            void element.offsetHeight;
        }

        void list.lastElementChild.offsetHeight;
    }


    // --------------------------------------------------
    // МЕТОД B: ГРУППИРОВКА ОПЕРАЦИЙ
    // --------------------------------------------------

    function B(list) {
        // Сначала выполняется чтение размеров всех элементов
        const heights = [...list.children].map(element => {
            return element.offsetHeight;
        });

        // Затем выполняется изменение стилей
        for (const element of list.children) {
            element.style.width = '180px';
        }

        void list.lastElementChild.offsetHeight;
    }


    // --------------------------------------------------
    // МЕТОД C: ИЗМЕНЕНИЕ CSS-КЛАССА КОНТЕЙНЕРА
    // --------------------------------------------------

    function C(list) {
        // Изменение состояния контейнера через data-атрибут
        list.dataset.optimized = 'true';

        void list.lastElementChild.offsetHeight;
    }


    // --------------------------------------------------
    // ИЗМЕРЕНИЕ ВРЕМЕНИ ВЫПОЛНЕНИЯ МЕТОДА
    // --------------------------------------------------

    async function measure(list, id) {
        // Возвращение DOM к исходному состоянию
        reset(list);

        // Ожидание стабилизации браузера
        await settle();

        // Начало измерения
        const startTime = performance.now();

        // Выполнение выбранного метода
        ({ A, B, C })[id](list);

        // Возврат времени выполнения в миллисекундах
        return performance.now() - startTime;
    }


    // --------------------------------------------------
    // ОТОБРАЖЕНИЕ РЕЗУЛЬТАТОВ ИЗМЕРЕНИЙ
    // --------------------------------------------------

    function render() {
        const body = $('results');
        const chart = $('chart');

        body.replaceChildren();
        chart.replaceChildren();

        // Проверка наличия результатов
        if (!summary.length) {
            body.innerHTML = '<tr><td colspan="7">Пока нет результатов.</td></tr>';

            $('export').disabled = true;
            return;
        }

        // Заполнение таблицы итоговых результатов
        for (const result of summary) {
            const row = document.createElement('tr');

            const values = [
                result.size,
                result.id + ' — ' + result.name,
                result.n,
                fmt(result.mean),
                fmt(result.median),
                fmt(result.p95),
                fmt(result.min) + '–' + fmt(result.max)
            ];

            values.forEach((value, index) => {
                const cell = document.createElement('td');

                cell.textContent = value;

                if (index >= 3) {
                    cell.className = 'num';
                }

                row.append(cell);
            });

            body.append(row);
        }

        // Определение максимальной медианы для масштабирования диаграммы
        const max = Math.max(...summary.map(result => result.median));

        // Построение диаграммы
        for (const result of summary) {
            const row = document.createElement('div');
            row.className = 'barrow';

            // Подпись метода и размера DOM
            const label = document.createElement('span');
            label.textContent = result.size + ' · ' + result.id;

            // Контейнер полосы диаграммы
            const track = document.createElement('div');
            track.className = 'track';

            // Полоса, отображающая медианное время
            const bar = document.createElement('div');
            bar.className = 'bar';
            bar.style.width = (result.median / max * 100) + '%';

            track.append(bar);

            // Числовое значение рядом с полосой
            const value = document.createElement('b');
            value.textContent = fmt(result.median) + ' мс';

            row.append(label, track, value);
            chart.append(row);
        }

        $('export').disabled = false;
    }


    // --------------------------------------------------
    // ОСНОВНОЙ ЗАПУСК ЭКСПЕРИМЕНТА
    // --------------------------------------------------

    async function run() {
        // Получение количества повторений
        const n = Math.max(
            10,
            Math.min(100, parseInt($('samples').value) || 10)
        );

        $('samples').value = n;

        // Получение выбранных размеров DOM
        const sizes = [...$('sizes').selectedOptions]
            .map(option => +option.value);

        // Проверка выбора размера DOM
        if (!sizes.length) {
            $('status').textContent = 'Выберите размер DOM.';
            return;
        }

        // Блокировка кнопки запуска на время эксперимента
        $('run').disabled = true;

        raw = [];
        summary = [];

        render();

        try {
            // Последовательная проверка каждого размера DOM
            for (const size of sizes) {
                $('status').textContent =
                    'Подготовка ' + size + ' элементов…';

                const list = build(size);

                // Хранение результатов измерений каждого метода
                const values = {
                    A: [],
                    B: [],
                    C: []
                };

                // Предварительные запуски для прогрева
                for (let w = 0; w < 3; w++) {
                    for (const [id] of shuffle(methods)) {
                        await measure(list, id);
                    }
                }

                // Основная серия измерений
                for (let sample = 0; sample < n; sample++) {
                    // Случайное изменение порядка выполнения методов
                    for (const [id] of shuffle(methods)) {
                        const duration = await measure(list, id);

                        values[id].push(duration);

                        // Сохранение отдельного измерения
                        raw.push({
                            size,
                            id,
                            name: methods.find(method => method[0] === id)[1],
                            sample: sample + 1,
                            duration
                        });
                    }

                    // Обновление статуса эксперимента
                    $('status').textContent =
                        `${size} элементов: повтор ${sample + 1}/${n}`;
                }

                // Расчет статистических показателей
                for (const [id, name] of methods) {
                    const array = values[id];

                    summary.push({
                        size,
                        id,
                        name,
                        n: array.length,
                        mean: avg(array),
                        median: med(array),
                        p95: pct(array, 0.95),
                        min: Math.min(...array),
                        max: Math.max(...array)
                    });
                }

                // Очистка тестовой DOM-структуры
                $('host').replaceChildren();
            }

            // Обновление таблицы и диаграммы
            render();

            $('status').textContent =
                `Готово: ${raw.length} измерений. Экспортируйте CSV и сохраните условия запуска.`;

        } catch (error) {
            console.error(error);

            $('status').textContent = 'Ошибка: ' + error.message;

        } finally {
            // Разблокировка кнопки после завершения эксперимента
            $('run').disabled = false;
        }
    }


    // --------------------------------------------------
    // ЭКСПОРТ РЕЗУЛЬТАТОВ В CSV
    // --------------------------------------------------

    function exportCSV() {
        // Формирование заголовков и строк исходных измерений
        const rows = [
            [
                'dom_elements',
                'method',
                'method_name',
                'sample',
                'duration_ms'
            ],

            ...raw.map(result => [
                result.size,
                result.id,
                result.name,
                result.sample,
                result.duration.toFixed(6)
            ])
        ];

        // Добавление итоговой статистики
        rows.push(
            [],
            [
                'dom_elements',
                'method',
                'method_name',
                'n',
                'mean_ms',
                'median_ms',
                'p95_ms',
                'min_ms',
                'max_ms'
            ],
            ...summary.map(result => [
                result.size,
                result.id,
                result.name,
                result.n,
                result.mean,
                result.median,
                result.p95,
                result.min,
                result.max
            ])
        );

        // Преобразование данных в CSV с поддержкой UTF-8
        const csv = '\uFEFF' + rows
            .map(row => row
                .map(value => {
                    return '"' + String(value ?? '').replaceAll('"', '""') + '"';
                })
                .join(',')
            )
            .join('\r\n');

        // Создание файла и запуск скачивания
        const url = URL.createObjectURL(
            new Blob([csv], { type: 'text/csv;charset=utf-8' })
        );

        const link = document.createElement('a');

        link.href = url;
        link.download = 'dom-performance-results.csv';
        link.click();

        URL.revokeObjectURL(url);
    }


    // --------------------------------------------------
    // ОБРАБОТЧИКИ СОБЫТИЙ
    // --------------------------------------------------

    // Запуск эксперимента
    $('run').addEventListener('click', run);

    // Экспорт результатов
    $('export').addEventListener('click', exportCSV);

    // Очистка результатов
    $('clear').addEventListener('click', () => {
        raw = [];
        summary = [];

        render();

        $('status').textContent = 'Результаты очищены.';
    });

})();