export const up = (pgm) => {
  pgm.createTable('seal_reasons', {
    id:         { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    name:       { type: 'text', notNull: true, unique: true },
    sort_order: { type: 'smallint', notNull: true, default: 100 },
    is_active:  { type: 'boolean', notNull: true, default: true },
    created_at: { type: 'timestamptz', default: pgm.func('now()') },
  });

  // Начальные обоснования (можно дополнить в админке)
  pgm.sql(`
    INSERT INTO seal_reasons (name, sort_order) VALUES
      ('Плановая установка', 10),
      ('Замена сорванной пломбы', 20),
      ('Ремонт оборудования', 30),
      ('Модернизация', 40),
      ('Перемещение оборудования', 50),
      ('Иное', 100)
  `);
};

export const down = (pgm) => {
  pgm.dropTable('seal_reasons');
};