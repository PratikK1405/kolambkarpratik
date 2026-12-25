import type { Request } from 'express';

export interface AuthUser {
  id: string;
  email: string;
  sid: string;
  csrfHash: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}
