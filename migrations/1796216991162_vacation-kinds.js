export const up = (pgm) => {
  pgm.createTable('vacation_kinds', {
    code: { type: 'text', primaryKey: true },
    name: { type: 'text', notNull: true },
    color: { type: 'text', notNull: true, default: '#64748b' },
    sort_order: { type: 'smallint', notNull: true, default: 0 },
    is_active: { type: 'boolean', notNull: true, default: true },
    created_at: { type: 'timestamptz', default: pgm.func('now()') },
  });

  pgm.sql(`
    INSERT INTO vacation_kinds (code, name, color, sort_order) VALUES
      ('annual', 'Ежегодный оплачиваемый', '#2563eb', 1),
      ('unpaid', 'Без сохранения зарплаты', '#64748b', 2),
      ('sick',   'Больничный',            '#dc2626', 3),
      ('study',  'Учебный',               '#d97706', 4),
      ('other',  'Другое',                '#7c3aed', 5)
  `);

  // Меняем CHECK на vacations.kind → ссылку на таблицу
  pgm.dropConstraint('vacations', 'vacations_kind_check');
  pgm.addConstraint('vacations', 'vacations_kind_fk', {
    foreignKeys: { columns: 'kind', references: 'vacation_kinds(code)' },
  });
};

export const down = (pgm) => {
  pgm.dropConstraint('vacations', 'vacations_kind_fk');
  pgm.addConstraint('vacations', 'vacations_kind_check', {
    check: "kind IN ('annual','unpaid','sick','study','other')"
  });
  pgm.dropTable('vacation_kinds');
};