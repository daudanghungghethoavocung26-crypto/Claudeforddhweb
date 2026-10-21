import { BackupPayloadSchema, type BackupPayload } from "../domain/model.ts";
import type { AppRepository } from "./repository.ts";

export interface BackupFileEnvelope {
  format: "mr-dau-language-backup";
  version: 1;
  sha256: string;
  data: BackupPayload;
}

export async function computeSha256(str: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    // Không dùng hàm băm yếu thay thế: một "checksum" giả còn tệ hơn không có.
    throw new Error("Trình duyệt không hỗ trợ SHA-256 (cần HTTPS hoặc localhost).");
  }
  const hashBuffer = await subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function exportBackup(repo: AppRepository): Promise<string> {
  const [cards, decks, srs, receipts, sessions] = await Promise.all([
    repo.getCards(),
    repo.getDecks(),
    repo.getSrsItems(),
    repo.getReceipts(),
    repo.getAllSessions(),
  ]);

  const payload: BackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    cards,
    decks,
    srs,
    receipts,
    sessions,
  };

  const payloadJson = JSON.stringify(payload);
  const sha256 = await computeSha256(payloadJson);

  const envelope: BackupFileEnvelope = {
    format: "mr-dau-language-backup",
    version: 1,
    sha256,
    data: payload,
  };

  return JSON.stringify(envelope, null, 2);
}

export interface RestoreResult {
  success: boolean;
  preRecoveryBackup?: string;
  error?: string;
  cardsCount?: number;
  receiptsCount?: number;
}

export async function validateAndRestore(
  rawJson: string,
  repo: AppRepository
): Promise<RestoreResult> {
  try {
    const parsed = JSON.parse(rawJson);

    if (parsed.format !== "mr-dau-language-backup" || parsed.version !== 1) {
      return {
        success: false,
        error: "Định dạng tệp sao lưu không được hỗ trợ (cần version 1).",
      };
    }

    const payloadJson = JSON.stringify(parsed.data);
    const expectedSha = await computeSha256(payloadJson);

    if (parsed.sha256 !== expectedSha) {
      return {
        success: false,
        error: "Kiểm tra tính toàn vẹn SHA-256 thất bại: tệp có thể đã bị sửa đổi.",
      };
    }

    const validated = BackupPayloadSchema.safeParse(parsed.data);
    if (!validated.success) {
      return {
        success: false,
        error: `Dữ liệu không khớp schema: ${validated.error.issues.map((i) => i.message).join(", ")}`,
      };
    }

    // Create pre-recovery snapshot
    const preRecovery = await exportBackup(repo);

    // Atomic restore
    await repo.restoreAll({
      cards: validated.data.cards,
      decks: validated.data.decks,
      srs: validated.data.srs,
      receipts: validated.data.receipts,
      sessions: validated.data.sessions,
    });

    return {
      success: true,
      preRecoveryBackup: preRecovery,
      cardsCount: validated.data.cards.length,
      receiptsCount: validated.data.receipts.length,
    };
  } catch (err) {
    return {
      success: false,
      error: `Không thể đọc tệp sao lưu: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
