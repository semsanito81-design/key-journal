import 'dotenv/config';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import authRoutes from './routes/auth.js';
import carrierRoutes from './routes/carriers.js';
import userRoutes from './routes/users.js';
import auditRoutes from './routes/audit.js';
import certRoutes from './routes/certificates.js';
import employeeRoutes from './routes/employees.js';
import exportRoutes from './routes/export.js';
import assetRoutes from './routes/assets.js';
import adminRoutes from './routes/admin.js';
import calendarRoutes from './routes/calendar.js';
import vacationRoutes from './routes/vacations.js';
import assetStatusRoutes from './routes/asset-statuses.js';
import helpRoutes from './routes/help.js';
import assetTypeRoutes from './routes/asset-types.js';
import vacationKindRoutes from './routes/vacation-kinds.js';
import sealReasonRoutes from './routes/seal-reasons.js';
import sealRoutes from './routes/seals.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = Fastify({ logger:true });
await app.register(cookie);
await app.register(cors, { origin:true, credentials:true });
await app.register(fastifyStatic, {
  root: path.join(__dirname,'..','public'),
  prefix: '/',
});

app.register(authRoutes,  { prefix:'/api/auth' });
app.register(carrierRoutes,{ prefix:'/api/carriers' });
app.register(userRoutes,  { prefix:'/api/users' });
app.register(auditRoutes, { prefix:'/api/audit' });
app.register(certRoutes, { prefix:'/api/certificates' });
app.register(employeeRoutes, { prefix: '/api/employees' });
app.register(exportRoutes, { prefix: '/api/export' });
app.register(assetRoutes, { prefix: '/api/assets' });
app.register(adminRoutes, { prefix: '/api/admin' });
app.register(calendarRoutes, { prefix: '/api/calendar' });
app.register(vacationRoutes, { prefix: '/api/vacations' });
app.register(assetStatusRoutes, { prefix: '/api/asset-statuses' });
app.register(helpRoutes, { prefix: '/api/help' });
app.register(assetTypeRoutes, { prefix: '/api/asset-types' });
app.register(vacationKindRoutes, { prefix: '/api/vacation-kinds' });
app.register(sealReasonRoutes, { prefix: '/api/seal-reasons' });
app.register(sealRoutes, { prefix: '/api/seals' });

app.setErrorHandler((err,req,reply)=>{
  app.log.error(err);
  reply.code(err.statusCode||500).send({ error:err.message });
});

const port = +(process.env.PORT||3000);
app.listen({ port, host:'127.0.0.1' }, err=>{
  if(err){ app.log.error(err); process.exit(1); }
  console.log(`🚀 http://key-journal.local → http://127.0.0.1:${port}`);
});