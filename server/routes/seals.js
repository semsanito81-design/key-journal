import { authHook, requireRole } from '../auth.js';
import { q, pool } from '../db.js';

// Хелпер: пустая строка → null
const toNull = (v) => (v === '' || v === undefined ? null : v);

export default async function(app) {
  app.addHook('preHandler', authHook);

  // === СПИСОК ОПЕРАЦИЙ (журнал) ===
  app.get('/', async (req) => {
    const { asset_id, employee_id, action, date_from, date_to, status } = req.query;
    const cond = [], params = [];

    if (asset_id)    { params.push(asset_id);    cond.push(`o.asset_id = $${params.length}`); }
    if (employee_id) { params.push(employee_id); cond.push(`o.employee_id = $${params.length}`); }
    if (action)      { params.push(action);      cond.push(`o.action = $${params.length}`); }
    if (date_from)   { params.push(date_from);   cond.push(`o.action_date >= $${params.length}`); }
    if (date_to)     { params.push(date_to);     cond.push(`o.action_date <= $${params.length}`); }
    if (status)      { params.push(status);      cond.push(`s.status = $${params.length}`); }

    const where = cond.length ? 'WHERE ' + cond.join(' AND ') : '';

    const { rows } = await q(`
      SELECT
        o.id, o.ppp, o.asset_id, o.seal_id, o.employee_id, o.employee_name,
        o.action, o.action_date, o.pu_number, o.location,
        o.reason_id, o.reason_text, o.note, o.signature_data,
        o.created_by, o.created_at, o.updated_at,
        a.model AS asset_model, a.serial_number AS asset_serial,
        a.arm_name AS asset_arm, a.location AS asset_location,
        a.type_code AS asset_type,
        s.status AS seal_status, s.prev_seal_id, s.installed_at, s.removed_at,
        r.name AS reason_name,
        u.full_name AS created_by_name,
        prev.pu_number AS prev_pu_number
      FROM seal_operations o
      JOIN assets a ON a.id = o.asset_id
      JOIN seals s ON s.id = o.seal_id
      LEFT JOIN seals prev ON prev.id = s.prev_seal_id
      LEFT JOIN seal_reasons r ON r.id = o.reason_id
      LEFT JOIN users u ON u.id = o.created_by      
      ${where}
      ORDER BY o.ppp DESC NULLS LAST, o.action_date DESC, o.created_at DESC
    `, params);
    return rows;
  });

  // === ПОЛУЧИТЬ ОДНУ ОПЕРАЦИЮ ===
  app.get('/:id', async (req, reply) => {
    const { rows } = await q(`
      SELECT o.*, a.model AS asset_model, a.serial_number AS asset_serial,
             a.arm_name AS asset_arm, a.location AS asset_location,
             s.status AS seal_status, s.prev_seal_id,
             r.name AS reason_name
      FROM seal_operations o
      JOIN assets a ON a.id = o.asset_id
      JOIN seals s ON s.id = o.seal_id
      LEFT JOIN seal_reasons r ON r.id = o.reason_id
      WHERE o.id = $1
    `, [req.params.id]);
    if (!rows[0]) return reply.code(404).send({ error: 'Не найдено' });
    return rows[0];
  });

  // === ПОЛУЧИТЬ ПЛОМБЫ АКТИВА (история) ===
  app.get('/asset/:assetId/seals', async (req) => {
    const { rows } = await q(`
      SELECT s.*, r.name AS reason_name
      FROM seals s
      LEFT JOIN seal_operations o ON o.seal_id = s.id AND o.action = 'seal'
      LEFT JOIN seal_reasons r ON r.id = o.reason_id
      WHERE s.asset_id = $1
      ORDER BY s.installed_at DESC NULLS LAST, s.created_at DESC
    `, [req.params.assetId]);
    return rows;
  });

  // === СОЗДАТЬ ОПЕРАЦИЮ ===
  // action: 'seal' (опломбирование), 'unseal' (снятие), 'replace' (замена)
  app.post('/', { preHandler: requireRole('admin', 'operator') }, async (req, reply) => {
    const b = req.body || {};
    if (!b.asset_id || !b.employee_name || !b.action || !b.action_date || !b.pu_number)
      return reply.code(400).send({ error: 'asset_id, employee_name, action, action_date, pu_number обязательны' });

    if (!['seal', 'unseal', 'replace'].includes(b.action))
      return reply.code(400).send({ error: 'action: seal | unseal | replace' });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Сквозной номер п/п
      const { rows: maxr } = await client.query(
        'SELECT COALESCE(MAX(ppp), 0) + 1 AS n FROM seal_operations'
      );
      const ppp = maxr[0].n;

      let sealId;
      let prevSealId = b.prev_seal_id || null;

      if (b.action === 'seal' || b.action === 'replace') {
        // Создаём новую пломбу
        const { rows: sr } = await client.query(`
          INSERT INTO seals (asset_id, pu_number, status, prev_seal_id,
                             installed_at, location)
          VALUES ($1, $2, 'active', $3, $4, $5) RETURNING *
        `, [b.asset_id, b.pu_number, prevSealId, b.action_date, toNull(b.location)]);
        sealId = sr[0].id;

        // Если replace — старую пломбу помечаем replaced
        if (b.action === 'replace' && prevSealId) {
          await client.query(`
            UPDATE seals SET status = 'replaced', removed_at = $1, updated_at = now()
            WHERE id = $2 AND status = 'active'
          `, [b.action_date, prevSealId]);
        }
      } else {
        // unseal — ищем активную пломбу
        // Если передан prev_seal_id — берём её; иначе — последнюю активную для актива
        if (prevSealId) {
          sealId = prevSealId;
        } else {
          const { rows: sr } = await client.query(`
            SELECT id FROM seals
            WHERE asset_id = $1 AND status = 'active'
            ORDER BY installed_at DESC NULLS LAST, created_at DESC
            LIMIT 1
          `, [b.asset_id]);
          if (!sr[0]) {
            await client.query('ROLLBACK');
            return reply.code(400).send({ error: 'У актива нет активной пломбы для снятия' });
          }
          sealId = sr[0].id;
        }
        await client.query(`
          UPDATE seals SET status = 'broken', removed_at = $1, updated_at = now()
          WHERE id = $2
        `, [b.action_date, sealId]);
      }

      // Создаём запись в журнале операций
      const { rows: op } = await client.query(`
        INSERT INTO seal_operations
          (ppp, seal_id, asset_id, employee_id, employee_name,
           action, action_date, pu_number, location,
           reason_id, reason_text, note, signature_data, created_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
        RETURNING *
      `, [
        ppp, sealId, b.asset_id,
        b.employee_id || null, b.employee_name,
        b.action, b.action_date, b.pu_number,
        toNull(b.location), b.reason_id || null, toNull(b.reason_text),
        toNull(b.note), toNull(b.signature_data), req.user.id
      ]);

      await client.query('COMMIT');

      // Аудит
      await q(`INSERT INTO audit(user_id,user_name,action,entity,entity_id,details)
               VALUES($1,$2,'seal_create','seal_operation',$3,$4)`,
              [req.user.id, req.user.fullName, op[0].id, { action: b.action, pu_number: b.pu_number }]);

      return op[0];
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  });

  // === ОБНОВИТЬ ОПЕРАЦИЮ (только метаданные: обоснование, примечание, подпись, место) ===
  app.patch('/:id', { preHandler: requireRole('admin', 'operator') }, async (req, reply) => {
    const b = req.body || {};
    const { rows } = await q(`
      UPDATE seal_operations SET
        employee_id    = COALESCE($1, employee_id),
        employee_name  = COALESCE($2, employee_name),
        location       = CASE WHEN $3::text IS NULL THEN location ELSE NULLIF($3, '') END,
        reason_id      = COALESCE($4, reason_id),
        reason_text    = CASE WHEN $5::text IS NULL THEN reason_text ELSE NULLIF($5, '') END,
        note           = CASE WHEN $6::text IS NULL THEN note ELSE NULLIF($6, '') END,
        signature_data = COALESCE($7, signature_data),
        updated_at     = now()
      WHERE id = $8 RETURNING *
    `, [
      b.employee_id ?? null, b.employee_name ?? null,
      b.location ?? null, b.reason_id ?? null, b.reason_text ?? null,
      b.note ?? null, b.signature_data ?? null, req.params.id
    ]);
    if (!rows[0]) return reply.code(404).send({ error: 'Не найдено' });
    return rows[0];
  });

  // === УДАЛИТЬ ОПЕРАЦИЮ ===
  app.delete('/:id', { preHandler: requireRole('admin') }, async (req, reply) => {
    // Удаляем операцию; если у пломбы больше нет операций — удаляем и её
    const { rows: op } = await q('SELECT seal_id FROM seal_operations WHERE id=$1', [req.params.id]);
    if (!op[0]) return reply.code(404).send({ error: 'Не найдено' });
    const sealId = op[0].seal_id;

    await q('DELETE FROM seal_operations WHERE id=$1', [req.params.id]);

    const { rows: rest } = await q('SELECT count(*) FROM seal_operations WHERE seal_id=$1', [sealId]);
    if (+rest[0].count === 0) {
      await q('DELETE FROM seals WHERE id=$1', [sealId]);
    }

    await q(`INSERT INTO audit(user_id,user_name,action,entity,entity_id)
             VALUES($1,$2,'seal_delete','seal_operation',$3)`,
            [req.user.id, req.user.fullName, req.params.id]);
    return { ok: true };
  });
}