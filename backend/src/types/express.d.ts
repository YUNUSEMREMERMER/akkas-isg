import type { Role, UserStatus } from "../generated/prisma/enums.js";

export interface AuthUser {
  id: string;
  role: Role;
  companyId: string | null;
  status: UserStatus;
  mustChangePassword: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      valid?: Partial<Record<"body" | "query" | "params", unknown>>;
    }
  }
}

export {};
