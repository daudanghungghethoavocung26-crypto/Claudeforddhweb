/**
 * Integration Ports for Mr. Đậu Language Foundation.
 * As defined in AGENTS.md:
 * "Keep AI, auth and sync behind integration ports. A proposed provider is not a connected feature.
 *  Never invent AI feedback, users, progress, scores or a passing QA result."
 */

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthService {
  readonly status: "disconnected" | "connected";
  getCurrentUser(): Promise<AuthUser | null>;
  login(): Promise<never>;
  logout(): Promise<void>;
}

export interface AiTutorService {
  readonly status: "disconnected" | "connected";
  getExplanation(term: string, contextSentence: string): Promise<string>;
}

export interface CloudSyncService {
  readonly status: "disconnected" | "connected";
  syncProgress(): Promise<void>;
}

export const disconnectedAuthService: AuthService = {
  status: "disconnected",
  async getCurrentUser() {
    return null;
  },
  async login() {
    throw new Error("Cổng xác thực tài khoản chưa kết nối trong phiên bản này.");
  },
  async logout() {
    // No-op
  },
};

export const disconnectedAiTutorService: AiTutorService = {
  status: "disconnected",
  async getExplanation() {
    throw new Error("Gia sư AI chưa được kết nối nhà cung cấp dịch vụ (cổng tích hợp đang mở).");
  },
};

export const disconnectedCloudSyncService: CloudSyncService = {
  status: "disconnected",
  async syncProgress() {
    throw new Error("Đồng bộ đám mây chưa được kết nối trong phiên bản này.");
  },
};
