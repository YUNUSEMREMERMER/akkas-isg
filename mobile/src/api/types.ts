/** Backend'in döndürdüğü veri tipleri (backend/README.md ile uyumlu). */

export type Role = "ADMIN" | "COMPANY_MANAGER" | "EMPLOYEE";
export type UserStatus = "PENDING" | "ACTIVE" | "PASSIVE";

export interface Company {
  id: string;
  code: string;
  name: string;
}

/** Firmanın aktif yetkilisi (çalışan yetkilisinin adını görür) */
export interface ManagerName {
  firstName: string;
  lastName: string;
}

export interface User {
  id: string;
  role: Role;
  username: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
  mustChangePassword: boolean;
  company: (Company & { manager: ManagerName | null }) | null;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
