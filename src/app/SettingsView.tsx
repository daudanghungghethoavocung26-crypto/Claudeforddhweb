import { useState, type FC, type ChangeEvent } from "react";
import { exportBackup, validateAndRestore, type RestoreResult } from "../storage/backup.ts";
import { repository } from "../storage/repository.ts";
import { localDateString } from "../domain/dates.ts";
import { downloadTextFile } from "./download.ts";
import { Icon } from "./Icon.tsx";

interface SettingsViewProps {
  onDataChanged: () => void;
}

export const SettingsView: FC<SettingsViewProps> = ({ onDataChanged }) => {
  const [statusMessage, setStatusMessage] = useState<{
    type: "info" | "success" | "error";
    text: string;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleExport = async () => {
    try {
      setIsProcessing(true);
      const json = await exportBackup(repository);
      downloadTextFile(`mr-dau-language-backup-${localDateString()}.json`, json, "application/json");

      setStatusMessage({
        type: "success",
        text: "Đã tạo và tải bản sao lưu JSON kèm mã kiểm tra SHA-256 thành công.",
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: `Lỗi khi xuất sao lưu: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsProcessing(true);
      setStatusMessage({ type: "info", text: "Đang đọc và xác thực tệp sao lưu..." });

      const text = await file.text();
      const result: RestoreResult = await validateAndRestore(text, repository);

      if (result.success) {
        // Bản chụp trước khi khôi phục phải được giao cho người dùng, không chỉ nằm trong bộ nhớ.
        if (result.preRecoveryBackup) {
          downloadTextFile(
            `mr-dau-truoc-khi-khoi-phuc-${localDateString()}.json`,
            result.preRecoveryBackup,
            "application/json"
          );
        }
        setStatusMessage({
          type: "success",
          text: `Khôi phục thành công! Đã nạp ${result.cardsCount} thẻ từ và ${result.receiptsCount} biên nhận SRS. Bản dữ liệu trước khi khôi phục đã được tải về máy để bạn giữ lại.`,
        });
        onDataChanged();
      } else {
        setStatusMessage({
          type: "error",
          text: result.error ?? "Khôi phục thất bại do lỗi không xác định.",
        });
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: `Lỗi xử lý tệp: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsProcessing(false);
      e.target.value = "";
    }
  };

  const handleResetToSeed = async () => {
    if (!window.confirm("Bạn có chắc chắn muốn đặt lại dữ liệu mẫu ban đầu? Toàn bộ tiến độ và nội dung bạn đã nhập trên trình duyệt này sẽ bị xóa. Ứng dụng sẽ tự tải một bản sao lưu trước.")) {
      return;
    }
    try {
      setIsProcessing(true);
      downloadTextFile(
        `mr-dau-truoc-khi-dat-lai-${localDateString()}.json`,
        await exportBackup(repository),
        "application/json"
      );
      await repository.resetToInitial();
      setStatusMessage({
        type: "success",
        text: "Đã làm mới dữ liệu về bộ thẻ mẫu ban đầu. Bản sao lưu trước khi đặt lại đã được tải về máy.",
      });
      onDataChanged();
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: `Lỗi khi đặt lại: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="settings-view">
      <div className="card-panel">
        <h2 className="section-title">Quản lý Dữ liệu &amp; Sao lưu</h2>
        <p className="section-subtitle">
          Mr. Đậu Language lưu toàn bộ dữ liệu trên thiết bị của bạn bằng IndexedDB giao dịch nguyên tử.
        </p>

        {statusMessage && (
          <div className={`alert-box ${statusMessage.type}`} style={{ marginTop: "16px" }}>
            <Icon
              name={
                statusMessage.type === "success"
                  ? "check"
                  : statusMessage.type === "error"
                  ? "x"
                  : "sparkles"
              }
              size={18}
            />
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div style={{ marginTop: "24px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
          {/* Export Box */}
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderRadius: "var(--radius-md)",
              padding: "20px",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 600, marginBottom: "6px" }}>
                Tải bản sao lưu (JSON)
              </h3>
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
                Gói toàn bộ thẻ từ, lịch SRS và phiên học kèm chữ ký toàn vẹn SHA-256 để lưu trữ an toàn hoặc chuyển máy.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={handleExport}
              disabled={isProcessing}
            >
              <Icon name="database" size={16} />
              <span>Tải file sao lưu</span>
            </button>
          </div>

          {/* Import Box */}
          <div
            style={{
              backgroundColor: "var(--bg-surface)",
              borderRadius: "var(--radius-md)",
              padding: "20px",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 600, marginBottom: "6px" }}>
                Khôi phục từ tệp sao lưu
              </h3>
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
                Kiểm tra SHA-256, xác thực Zod schema và tự động tạo snapshot an toàn trước khi ghi đè.
              </p>
            </div>

            <label className="btn-secondary" style={{ cursor: "pointer", textAlign: "center" }}>
              <Icon name="rotate" size={16} />
              <span>Chọn tệp JSON để khôi phục</span>
              <input
                type="file"
                accept=".json,application/json"
                style={{ display: "none" }}
                onChange={handleFileImport}
                disabled={isProcessing}
              />
            </label>
          </div>
        </div>

        {/* Technical storage specs */}
        <div style={{ marginTop: "32px", paddingTop: "20px", borderTop: "1px solid var(--border-subtle)" }}>
          <h3 style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--text-secondary)", marginBottom: "12px" }}>
            Tiêu chuẩn lưu trữ &amp; an toàn dữ liệu:
          </h3>
          <ul style={{ fontSize: "0.85rem", color: "var(--text-muted)", paddingLeft: "20px", lineHeight: "1.8" }}>
            <li>Lưu trữ IndexedDB cục bộ (MrDauLanguageDB v1), bảo vệ trước xung đột nhiều tab.</li>
            <li>Giao dịch nguyên tử: Mỗi lượt đánh giá, cập nhật SRS và bước học đều commit đồng bộ.</li>
            <li>Bảo toàn dữ liệu: Không tự ý xóa dữ liệu hoặc reset ngầm khi gặp lỗi phục hồi.</li>
          </ul>

          <div style={{ marginTop: "20px" }}>
            <button
              type="button"
              className="btn-ghost"
              style={{ color: "var(--danger)", fontSize: "0.85rem" }}
              onClick={handleResetToSeed}
              disabled={isProcessing}
            >
              Đặt lại dữ liệu mẫu gốc (30 từ)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
