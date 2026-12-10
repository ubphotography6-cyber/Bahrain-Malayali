import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

interface CloudinaryServerConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

interface AuthenticatedRequest extends Request {
  authUser?: DecodedIdToken;
  authToken?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
    if (
      !parsed.projectId ||
      parsed.projectId === 'remixed-project-id' ||
      parsed.firestoreDatabaseId === 'remixed-firestore-database-id'
    ) {
      return {};
    }
    return parsed;
  } catch {
    return {};
  }
}

const firebaseConfig = loadFirebaseConfig();
const adminApp = firebaseConfig.projectId
  ? getApps().length > 0
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId })
  : null;

function isPlaceholder(val?: string): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  return !trimmed || trimmed.startsWith('your_') || trimmed.startsWith('MY_');
}

function getCloudinaryServerConfig(): CloudinaryServerConfig | null {
  let cloudName =
    process.env.CLOUDINARY_CLOUD_NAME ||
    process.env.VITE_CLOUDINARY_CLOUD_NAME ||
    '';
  let apiKey = process.env.CLOUDINARY_API_KEY || '';
  let apiSecret = process.env.CLOUDINARY_API_SECRET || '';

  const cloudinaryUrl = process.env.CLOUDINARY_URL;
  if (cloudinaryUrl && cloudinaryUrl.startsWith('cloudinary://')) {
    try {
      const parsed = new URL(cloudinaryUrl);
      if (!apiKey && parsed.username) apiKey = decodeURIComponent(parsed.username);
      if (!apiSecret && parsed.password) apiSecret = decodeURIComponent(parsed.password);
      if (!cloudName && parsed.hostname) cloudName = parsed.hostname;
    } catch {
      // Ignore malformed CLOUDINARY_URL
    }
  }

  if (isPlaceholder(cloudName) || isPlaceholder(apiKey) || isPlaceholder(apiSecret)) {
    return null;
  }

  return {
    cloudName: cloudName.trim(),
    apiKey: apiKey.trim(),
    apiSecret: apiSecret.trim(),
  };
}

function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const paramString = Object.keys(params)
    .sort()
    .filter((key) => params[key] !== undefined && params[key] !== '')
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${paramString}${apiSecret}`).digest('hex');
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase Auth is not configured on the server.' });
    return;
  }
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match || !match[1]) {
    res.status(401).json({ error: 'Missing Authorization bearer token.' });
    return;
  }
  const token = match[1].trim();
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.authUser = decoded;
    req.authToken = token;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

async function getUserAvatarPublicIdFromFirestore(
  uid: string,
  idToken: string
): Promise<string | null> {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  if (!projectId) return null;

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/users/${encodeURIComponent(uid)}`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      fields?: { avatarPublicId?: { stringValue?: string } };
    };
    return data.fields?.avatarPublicId?.stringValue ?? null;
  } catch {
    return null;
  }
}

async function checkIsAdminViaFirestore(
  decoded: DecodedIdToken,
  idToken: string
): Promise<boolean> {
  if (decoded.email === 'ubphotography6@gmail.com' && decoded.email_verified === true) {
    return true;
  }
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  if (!projectId) return false;

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/admins/${encodeURIComponent(decoded.uid)}`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/cloudinary/status', (_req: Request, res: Response) => {
    const config = getCloudinaryServerConfig();
    res.json({
      signedConfigured: Boolean(config),
      deleteConfigured: Boolean(config),
    });
  });

  app.post(
    '/api/cloudinary/sign-upload',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const config = getCloudinaryServerConfig();
      if (!config) {
        res.json({ configured: false });
        return;
      }

      const user = req.authUser;
      const idToken = req.authToken;
      if (!user || !idToken) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const rawScope = typeof req.body?.scope === 'string' ? req.body.scope : 'post';
      let folder = `bahrain_malayali/posts/${user.uid}`;

      if (rawScope === 'avatar') {
        folder = `bahrain_malayali/avatars/${user.uid}`;
      } else if (rawScope === 'branding') {
        const isAdmin = await checkIsAdminViaFirestore(user, idToken);
        if (!isAdmin) {
          res.status(403).json({ error: 'Admin access required for branding upload.' });
          return;
        }
        folder = 'bahrain_malayali/branding';
      } else if (rawScope !== 'post') {
        res.status(400).json({ error: 'Invalid upload scope.' });
        return;
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const signature = signCloudinaryParams({ folder, timestamp }, config.apiSecret);

      res.json({
        configured: true,
        cloudName: config.cloudName,
        apiKey: config.apiKey,
        timestamp,
        signature,
        folder,
      });
    }
  );

  app.post(
    '/api/cloudinary/delete-avatar',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const user = req.authUser;
      const idToken = req.authToken;
      if (!user || !idToken) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const rawPublicId = req.body?.publicId;
      if (typeof rawPublicId !== 'string') {
        res.status(400).json({ error: 'publicId is required.' });
        return;
      }

      const publicId = rawPublicId.trim();
      if (
        !publicId ||
        publicId.length > 200 ||
        publicId.includes('..') ||
        !/^[a-zA-Z0-9_/-]+$/.test(publicId)
      ) {
        res.status(400).json({ error: 'Invalid publicId format.' });
        return;
      }

      const ownsByUidPrefix = publicId.startsWith(`bahrain_malayali/avatars/${user.uid}/`);
      let ownsByProfileDoc = false;
      if (!ownsByUidPrefix) {
        const savedPublicId = await getUserAvatarPublicIdFromFirestore(user.uid, idToken);
        ownsByProfileDoc = Boolean(savedPublicId && savedPublicId === publicId);
      }

      if (!ownsByUidPrefix && !ownsByProfileDoc) {
        res.status(403).json({ error: 'You do not have permission to delete this image.' });
        return;
      }

      const config = getCloudinaryServerConfig();
      if (!config) {
        res.status(503).json({
          deleted: false,
          reason: 'CLOUDINARY_DELETE_NOT_CONFIGURED',
        });
        return;
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const signature = signCloudinaryParams(
        {
          invalidate: 'true',
          public_id: publicId,
          timestamp,
        },
        config.apiSecret
      );

      try {
        const body = new URLSearchParams({
          public_id: publicId,
          invalidate: 'true',
          timestamp: String(timestamp),
          api_key: config.apiKey,
          signature,
        });

        const destroyRes = await fetch(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/destroy`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
          }
        );

        if (!destroyRes.ok) {
          res.status(502).json({ deleted: false, reason: 'CLOUDINARY_DESTROY_FAILED' });
          return;
        }

        const destroyJson = (await destroyRes.json()) as { result?: string };
        const result = destroyJson.result || 'unknown';
        res.json({
          deleted: result === 'ok' || result === 'not found',
          result,
        });
      } catch {
        res.status(502).json({ deleted: false, reason: 'CLOUDINARY_NETWORK_ERROR' });
      }
    }
  );

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
