export const up = (pgm) => {
  pgm.createTable('help_articles', {
    id:         { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    slug:       { type: 'text', notNull: true, unique: true },
    icon:       { type: 'text', notNull: true, default: '📄' },
    title:      { type: 'text', notNull: true },
    body_html:  { type: 'text', notNull: true, default: '' },
    sort_order: { type: 'smallint', notNull: true, default: 100 },
    updated_at: { type: 'timestamptz', default: pgm.func('now()') },
    updated_by: { type: 'uuid', references: 'users' },
  });
  pgm.createIndex('help_articles', 'sort_order');

  // Сид: 8 стартовых статей (из текущего renderHelp)
  const seed = [
    {
      slug: 'start', icon: '🚀', title: 'Быстрый старт (первый запуск)', sort: 1,
      body: `<p><b>1. Установка зависимостей:</b></p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px">npm install</pre>
<p><b>2. Настройка .env</b> (скопируйте .env.example):</p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px">Copy-Item .env.example .env</pre>
<p>Укажите DATABASE_URL (порт 5433), JWT_SECRET, PORT.</p>
<p><b>3. Миграции:</b></p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px">npm run migrate:up</pre>
<p><b>4. Запуск:</b></p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px">npm run dev</pre>
<div style="background:#fee2e2;border-left:3px solid #dc2626;padding:8px 12px;border-radius:4px;margin:8px 0;font-size:12px">После первого входа <b>смените пароль admin</b> в разделе «Профиль».</div>`
    },
    {
      slug: 'git', icon: '🔄', title: 'Git: коммиты и синхронизация дом ↔ работа', sort: 2,
      body: `<p><b>Ежедневный цикл дома:</b></p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px">git status
git add .
git commit -m "feat(модуль): описание"
git push</pre>
<p><b>Переезд дом → работа:</b></p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px"># дома:
git push
# на работе:
git pull
npm install
npm run migrate:up
npm run dev</pre>
<div style="background:#fee2e2;border-left:3px solid #dc2626;padding:8px 12px;border-radius:4px;margin:8px 0;font-size:12px">Перед <code>git pull</code> на работе — сделайте бэкап БД.</div>`
    },
    {
      slug: 'backup', icon: '💾', title: 'Бэкап БД: ручной, автоматический, восстановление', sort: 3,
      body: `<p><b>Ручной:</b></p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px">pg_dump -U kcj_app -h 127.0.0.1 -p 5433 key_journal -Fc -f backup.dump</pre>
<p><b>Автоматический:</b> Планировщик Windows + backup.bat, ежедневно в 02:00. Дампы в backups/, лог backups/backup.log, ротация 30 дней.</p>
<p><b>Восстановление:</b></p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px">psql -U postgres -h 127.0.0.1 -p 5433 -d template1 -c "CREATE DATABASE key_journal_restore OWNER kcj_app;"
pg_restore -U kcj_app -h 127.0.0.1 -p 5433 -d key_journal_restore --no-owner --no-privileges backup.dump</pre>`
    },
    {
      slug: 'users', icon: '👥', title: 'Добавление пользователей и ролей', sort: 4,
      body: `<p><b>Роли:</b></p><ul><li><b>admin</b> — полный доступ</li><li><b>operator</b> — работа с данными без админки</li><li><b>auditor</b> — только чтение + аудит</li></ul>
<p><b>Добавить:</b> ⚙ Администрирование → Пользователи → ➕ Пользователь. Логин (латиница), ФИО, роль, пароль (≥6).</p>
<div style="background:#fee2e2;border-left:3px solid #dc2626;padding:8px 12px;border-radius:4px;margin:8px 0;font-size:12px">Логин изменить нельзя после создания.</div>`
    },
    {
      slug: 'assets', icon: '🖥', title: 'Работа с оборудованием', sort: 5,
      body: `<p><b>Добавить:</b> Оборудование → ➕ Добавить. Заполните тип, модель, уникальный серийник, инв.№, АРМ, сотрудника, место.</p>
<p><b>Статусы:</b> управляются в ⚙ Администрирование → Статусы оборудования.</p>
<p><b>Поиск:</b> по модели, инв.№, серийнику, АРМ, месту и ФИО сотрудника.</p>
<p><b>QR-наклейки:</b> выделите активы → 🖨 Наклейки.</p>
<p><b>Группировка по АРМ:</b> галочка «Свернуть по АРМ».</p>`
    },
    {
      slug: 'carriers', icon: '🔑', title: 'Носители и сертификаты', sort: 6,
      body: `<p><b>Журнал:</b> Меню → Журнал. Токены (JaCarta, eToken) и сертификаты на них.</p>
<p><b>Добавить носитель:</b> ➕ Носитель → сотрудник, дата, тип, серийник, подпись мышкой.</p>
<p><b>Добавить сертификат:</b> в строке носителя — ➕. Дата окончания рассчитывается по типу.</p>
<p><b>Сроки:</b> за 60 дней — жёлтая подсветка, после — красная.</p>
<p><b>Печать акта:</b> 🖨 в строке носителя — А4-landscape с подписью.</p>`
    },
    {
      slug: 'calendar', icon: '📅', title: 'Календарь и отпуска', sort: 7,
      body: `<p><b>Календарь:</b> 12 месяцев, праздники/выходные/сокращённые дни.</p>
<p><b>Отпуска:</b> ➕ Отпуск → сотрудник, дата начала, количество дней. Полосы на календаре.</p>
<p><b>Пересечения:</b> разводятся по дорожкам, подписи не накладываются.</p>
<p><b>Новый год:</b> ➕ рядом с селектом года → год → 🔄 Сгенерировать. Праздники правьте кликом по дню.</p>
<p><b>Нормы:</b> кнопка 📊 Нормы.</p>
<p><b>Excel:</b> 📊 Отпуска и 📊 График.</p>`
    },
    {
      slug: 'errors', icon: '🆘', title: 'Решение проблем', sort: 8,
      body: `<p><b>permission denied for table ...</b> — нет прав на таблицу после миграции. Под владельцем:</p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px">GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO kcj_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO kcj_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO kcj_app;</pre>
<p><b>database is being accessed by other users</b> — DBeaver держит соединение. Закройте или:</p>
<pre style="background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow-x:auto;font-family:Consolas,monospace;font-size:12px">SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'имя_бд';</pre>
<p><b>Cannot read properties of undefined (reading '0')</b> — бэкенд вернул пустой ответ. Проверьте консоль (F12), часто <code>rows[0]</code> при <code>rows = undefined</code>.</p>
<p><b>statuses is not defined</b> — в функции нет <code>const statuses = await API.statuses()</code>.</p>
<p><b>duplicate key ... assets_serial_number_unique</b> — серийник уже есть. Проверьте поле «Серийный номер».</p>
<p><b>Страница пустая, Unexpected token / Identifier already declared</b> — синтаксическая ошибка в index.html. Двойное объявление переменной.</p>`
    },
  ];

  for (const s of seed) {
    pgm.sql(`
      INSERT INTO help_articles (slug, icon, title, body_html, sort_order)
      VALUES (${pgm.func(`'${s.slug.replace(/'/g, "''")}'`)},
              ${pgm.func(`'${s.icon.replace(/'/g, "''")}'`)},
              ${pgm.func(`'${s.title.replace(/'/g, "''")}'`)},
              ${pgm.func(`'${s.body.replace(/'/g, "''")}'`)},
              ${s.sort})
    `);
  }
};

export const down = (pgm) => {
  pgm.dropTable('help_articles');
};