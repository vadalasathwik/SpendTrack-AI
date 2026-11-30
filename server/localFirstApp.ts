import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import localAuthRoutes from './auth/localRoutes.js';
import { authenticateJWT, assertJwtSecretConfigured } from './auth/jwt.js';
import { extractReceipt } from './services/receipt.service.js';
import { isLocalFirstRuntime, validateEnvironment } from './config/env.js';
import { receiptScanRateLimit } from './middleware/rateLimit.js';
import { requestIdMiddleware, apiErrorHandler } from './middleware/apiError.js';

export function createLocalFirstApp() {
  validateEnvironment(); assertJwtSecretConfigured();
  if (!isLocalFirstRuntime()) throw new Error('The local-first app requires LOCAL_FIRST_MODE=true.');
  const app=express();
  const allowed=[...(process.env.APP_URL?[process.env.APP_URL.trim()]:[]),'http://localhost:3000','http://localhost:5173'];
  app.use(helmet({contentSecurityPolicy:false,referrerPolicy:{policy:'no-referrer'},hsts:process.env.NODE_ENV==='production'?undefined:false})); app.use(compression());
  app.use(cors({origin:(origin,cb)=>cb(null,!origin||allowed.includes(origin))})); app.use(requestIdMiddleware);
  app.use((req,res,next)=>express.json({limit:req.path.startsWith('/api/receipt/scan')?'8mb':'1mb'})(req,res,next));
  app.get('/api/health',(_req,res)=>res.json({status:'healthy',database:'local',version:'7.2.0',uptime:process.uptime()}));
  app.use('/api/auth',rateLimit({windowMs:15*60*1000,max:100,standardHeaders:true,legacyHeaders:false}),localAuthRoutes);
  app.use(authenticateJWT);
  app.get('/api/workspace/status',(_req,res)=>res.json({success:true,database:'local'}));
  app.post('/api/receipt/scan',receiptScanRateLimit,async(req,res)=>{try{const {base64Data,type}=req.body||{};if(!base64Data)return res.status(400).json({success:false,error:{code:'INVALID_RECEIPT_IMAGE',message:'Missing base64Data'}});res.json(await extractReceipt({base64Data,mimeType:type}));}catch(e:any){res.status(e?.kind==='RATE_LIMITED'?429:500).json({success:false,error:{code:'RECEIPT_AI_UNAVAILABLE',message:'Receipt processing is temporarily unavailable.'}});}});
  app.use(apiErrorHandler);
  return app;
}
