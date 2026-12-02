import { authHook, requireRole } from '../auth.js';
import { q } from '../db.js';

export default async function(app) {
  app.addHook('preHandler', authHook);

  // Список всех статей (видно всем авторизованным)
  app.get('/', async () => {
    const { rows } = await q(
      `SELECT id, slug, icon, title, body_html, sort_order, updated_at, updated_by
       FROM help_articles ORDER BY sort_order, title`
    );
    return rows;
  });

  // Создать (admin)
  app.post('/', { preHandler: requireRole('admin') }, async (req, reply) => {
    const { slug, icon, title, body_html, sort_order } = req.body || {};
    if (!slug || !title) return reply.code(400).send({ error: 'Укажите slug и title' });
    if (!/^[a-z_][a-z0-9_]*$/.test(slug))
      return reply.code(400).send({ error: 'slug: строчные латинские, цифры, _' });
    try {
      const { rows } = await q(
        `INSERT INTO help_articles (slug, icon, title, body_html, sort_order, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [slug, icon || '📄', title, body_html || '', sort_order || 100, req.user.id]
      );
      await q(`INSERT INTO audit(user_id,user_name,action,entity,entity_id)
               VALUES($1,$2,'help_create','help_article',$3)`,
              [req.user.id, req.user.fullName, rows[0].id]);
      return rows[0];
    } catch (e) {
      if (e.code === '23505') return reply.code(409).send({ error: 'Статья с таким slug уже есть' });
      throw e;
    }
  });

  // Обновить (admin)
  app.patch('/:id', { preHandler: requireRole('admin') }, async (req, reply) => {
    const { icon, title, body_html, sort_order } = req.body || {};
    // Сохраняем старую версию в историю
    const { rows: old } = await q(
      'SELECT title, body_html FROM help_articles WHERE id=$1', [req.params.id]
    );
    if (old[0]) {
      await q(
        `INSERT INTO help_history (article_id, title, body_html, changed_by)
         VALUES ($1, $2, $3, $4)`,
        [req.params.id, old[0].title, old[0].body_html, req.user.id]
      );
    }
    const { rows } = await q(
      `UPDATE help_articles SET
         icon = COALESCE($1, icon),
         title = COALESCE($2, title),
         body_html = COALESCE($3, body_html),
         sort_order = COALESCE($4, sort_order),
         updated_at = now(),
         updated_by = $5
       WHERE id = $6 RETURNING *`,
      [icon ?? null, title ?? null, body_html ?? null, sort_order ?? null, req.user.id, req.params.id]
    );
    if (!rows[0]) return reply.code(404).send({ error: 'Не найдено' });
    await q(`INSERT INTO audit(user_id,user_name,action,entity,entity_id)
             VALUES($1,$2,'help_update','help_article',$3)`,
            [req.user.id, req.user.fullName, req.params.id]);
    return rows[0];
  });

  // Удалить (admin)
  app.delete('/:id', { preHandler: requireRole('admin') }, async (req) => {
    await q('DELETE FROM help_articles WHERE id=$1', [req.params.id]);
    await q(`INSERT INTO audit(user_id,user_name,action,entity,entity_id)
             VALUES($1,$2,'help_delete','help_article',$3)`,
            [req.user.id, req.user.fullName, req.params.id]);
    return { ok: true };
  });

    // История версий статьи (admin)
  app.get('/:id/history', { preHandler: requireRole('admin') }, async (req) => {
    const { rows } = await q(
      `SELECT h.id, h.title, h.body_html, h.changed_at, u.full_name AS changed_by_name
       FROM help_history h
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.article_id = $1
       ORDER BY h.changed_at DESC`,
      [req.params.id]
    );
    return rows;
  });
}