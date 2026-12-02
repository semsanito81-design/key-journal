export const up = (pgm) => {
  pgm.createTable('help_history', {
    id:         { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    article_id: { type: 'uuid', notNull: true, references: 'help_articles', onDelete: 'CASCADE' },
    title:      { type: 'text', notNull: true },
    body_html:  { type: 'text', notNull: true },
    changed_by: { type: 'uuid', references: 'users' },
    changed_at: { type: 'timestamptz', default: pgm.func('now()') },
  });
  pgm.createIndex('help_history', 'article_id');
  pgm.createIndex('help_history', ['article_id', 'changed_at']);
};

export const down = (pgm) => {
  pgm.dropTable('help_history');
};