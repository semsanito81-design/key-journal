import { authHook, requireRole } from '../auth.js';
import { q } from '../db.js';

export default async function(app) {
  app.addHook('preHandler', authHook);

  app.get('/', async () => {
    const { rows } = await q('SELECT * FROM asset_types ORDER BY name');
    return rows;
  });

  app.post('/', { preHandler: requireRole('admin') }, async (req, reply) => {
    const { code, name } = req.body || {};
    if (!code || !name) return reply.code(400).send({ error: 'Укажите код и название' });
    try {
      const { rows } = await q(
        'INSERT INTO asset_types (code, name) VALUES ($1, $2) RETURNING *',
        [code, name]
      );
      return rows[0];
    } catch (e) {
      if (e.code === '23505') return reply.code(409).send({ error: 'Тип с таким кодом уже есть' });
      throw e;
    }
  });

  app.patch('/:code', { preHandler: requireRole('admin') }, async (req, reply) => {
    const { name } = req.body || {};
    if (!name) return reply.code(400).send({ error: 'Укажите название' });
    const { rows } = await q(
      'UPDATE asset_types SET name = $1 WHERE code = $2 RETURNING *',
      [name, req.params.code]
    );
    if (!rows[0]) return reply.code(404).send({ error: 'Не найдено' });
    return rows[0];
  });

  app.delete('/:code', { preHandler: requireRole('admin') }, async (req, reply) => {
    const { rows: used } = await q(
      'SELECT count(*) FROM assets WHERE type_code = $1', [req.params.code]
    );
    if (+used[0].count > 0)
      return reply.code(400).send({
        error: `Нельзя удалить: тип используется в ${used[0].count} активах`
      });
    await q('DELETE FROM asset_types WHERE code = $1', [req.params.code]);
    return { ok: true };
  });
}