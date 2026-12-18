export const up = (pgm) => {
  // === Физические пломбы ===
  pgm.createTable('seals', {
    id:            { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    asset_id:      { type: 'uuid', notNull: true, references: 'assets', onDelete: 'CASCADE' },
    pu_number:     { type: 'text', notNull: true },
    status:        { type: 'text', notNull: true, default: 'active',
                     check: "status IN ('active','broken','replaced','removed')" },
    prev_seal_id:  { type: 'uuid', references: 'seals' },
    installed_at:  { type: 'date' },
    removed_at:    { type: 'date' },
    location:      { type: 'text' },
    created_at:    { type: 'timestamptz', default: pgm.func('now()') },
    updated_at:    { type: 'timestamptz', default: pgm.func('now()') },
  });
  pgm.createIndex('seals', 'asset_id');
  pgm.createIndex('seals', 'pu_number');
  pgm.createIndex('seals', 'status');
  pgm.createIndex('seals', 'prev_seal_id');

  // === Журнал операций ===
  pgm.createTable('seal_operations', {
    id:            { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    ppp:           { type: 'int' },
    seal_id:       { type: 'uuid', notNull: true, references: 'seals', onDelete: 'CASCADE' },
    asset_id:      { type: 'uuid', notNull: true, references: 'assets', onDelete: 'CASCADE' },
    employee_id:   { type: 'uuid', references: 'employees', onDelete: 'SET NULL' },
    employee_name: { type: 'text', notNull: true },
    action:        { type: 'text', notNull: true,
                     check: "action IN ('seal','unseal','replace')" },
    action_date:   { type: 'date', notNull: true },
    pu_number:     { type: 'text', notNull: true },
    location:      { type: 'text' },
    reason_id:     { type: 'uuid', references: 'seal_reasons', onDelete: 'SET NULL' },
    reason_text:   { type: 'text' },
    note:          { type: 'text' },
    signature_data:{ type: 'text' },
    created_by:    { type: 'uuid', references: 'users', onDelete: 'SET NULL' },
    created_at:    { type: 'timestamptz', default: pgm.func('now()') },
    updated_at:    { type: 'timestamptz', default: pgm.func('now()') },
  });
  pgm.createIndex('seal_operations', 'seal_id');
  pgm.createIndex('seal_operations', 'asset_id');
  pgm.createIndex('seal_operations', 'employee_id');
  pgm.createIndex('seal_operations', 'action');
  pgm.createIndex('seal_operations', 'action_date');
  pgm.createIndex('seal_operations', 'ppp');
};

export const down = (pgm) => {
  pgm.dropTable('seal_operations');
  pgm.dropTable('seals');
};