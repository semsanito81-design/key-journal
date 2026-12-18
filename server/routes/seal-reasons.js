import { authHook, requireRole } from '../auth.js';
import { q } from '../db.js';

export default async function(app) {
  app.addHook('preHandler', authHook);

  // Список (все авторизованные)
  app.get('/', async (req) => {
    const all = req.query.all === '1';
    const { rows } = await q(
      `SELECT id, name, sort_order, is_active
       FROM seal_reasons
       ${all ? '' : 'WHERE is_active = true'}
       ORDER BY sort_order, name`
    );
    return rows;
  });

  // Создать (admin)
  app.post('/', { preHandler: requireRole('admin') }, async (req, reply) => {
    const { name, sort_order } = req.body || {};
    if (!name) return reply.code(400).send({ error: 'Укажите название' });
    try {
      const { rows } = await q(
        `INSERT INTO seal_reasons (name, sort_order) VALUES ($1, $2) RETURNING *`,
        [name.trim(), sort_order || 100]
      );
      return rows[0];
    } catch (e) {
      if (e.code === '23505') return reply.code(409).send({ error: 'Такое обоснование уже есть' });
      throw e;
    }
  });

  // Обновить (admin)
  app.patch('/:id', { preHandler: requireRole('admin') }, async (req, reply) => {
    const { name, sort_order, is_active } = req.body || {};
    const { rows } = await q(
      `UPDATE seal_reasons SET
         name = COALESCE($1, name),
         sort_order = COALESCE($2, sort_order),
         is_active = COALESCE($3, is_active)
       WHERE id = $4 RETURNING *`,
      [name ?? null, sort_order ?? null, is_active ?? null, req.params.id]
    );
    if (!rows[0]) return reply.code(404).send({ error: 'Не найдено' });
    return rows[0];
  });

  // Удалить (admin) — только если не используется
  app.delete('/:id', { preHandler: requireRole('admin') }, async (req, reply) => {
    const { rows: used } = await q(
      'SELECT count(*) FROM seal_operations WHERE reason_id = $1', [req.params.id]
    );
    if (+used[0].count > 0)
      return reply.code(400).send({
        error: `Нельзя удалить: используется в ${used[0].count} операциях. Деактивируйте вместо удаления.`
      });
    await q('DELETE FROM seal_reasons WHERE id = $1', [req.params.id]);
    return { ok: true };
  });
}