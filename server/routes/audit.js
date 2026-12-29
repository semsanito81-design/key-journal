import { authHook, requireRole } from '../auth.js';
import { q } from '../db.js';

export default async function(app){
  app.addHook('preHandler', authHook);
  app.addHook('preHandler', requireRole('admin','auditor'));

  app.get('/', async (req)=>{
    const limit = Math.min(+(req.query.limit||200), 2000);
    const { entity, entity_id, action } = req.query;
    const cond = [], params = [];
    if (entity)    { params.push(entity);    cond.push(`entity = $${params.length}`); }
    if (entity_id) { params.push(entity_id); cond.push(`entity_id = $${params.length}`); }
    if (action)    { params.push(action);    cond.push(`action = $${params.length}`); }
    const where = cond.length ? 'WHERE ' + cond.join(' AND ') : '';
    params.push(limit);
    const { rows } = await q(
      `SELECT * FROM audit ${where} ORDER BY ts DESC LIMIT $${params.length}`, params);
    return rows;
  });
}