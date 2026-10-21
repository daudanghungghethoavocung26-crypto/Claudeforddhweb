import type { FC } from "react";
import { disconnectedAiTutorService } from "../integrations/contracts.ts";
import { Icon } from "./Icon.tsx";

export const TutorView: FC = () => {
  return (
    <div className="tutor-view">
      <div className="card-panel">
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
          <h2 className="section-title">Gia sư AI &amp; Trợ lý Ngôn ngữ</h2>
          <span
            style={{
              fontSize: "0.75rem",
              padding: "2px 8px",
              borderRadius: "9999px",
              backgroundColor: "rgba(245, 158, 11, 0.15)",
              color: "var(--warning)",
              border: "1px solid rgba(245, 158, 11, 0.3)",
              fontWeight: 600,
            }}
          >
            Trạng thái cổng: {disconnectedAiTutorService.status}
          </span>
        </div>

        <p className="section-subtitle">
          Cổng tích hợp kiến trúc theo hợp đồng <code>src/integrations/contracts.ts</code>
        </p>

        <div
          style={{
            marginTop: "24px",
            backgroundColor: "var(--bg-surface)",
            borderRadius: "var(--radius-md)",
            padding: "24px",
            border: "1px solid var(--border-subtle)",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              backgroundColor: "rgba(245, 158, 11, 0.12)",
              color: "var(--warning)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <Icon name="shield" size={24} />
          </div>

          <h3 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: "8px" }}>
            Tính năng AI chưa kết nối nhà cung cấp
          </h3>

          <p style={{ maxWidth: "560px", margin: "0 auto 20px", fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: "1.6" }}>
            Theo quy ước kiến trúc của Mr. Đậu Language, hệ thống phân định rạch ròi giữa tính năng đã chạy thật và các dịch vụ bên ngoài. 
            Ứng dụng tuyệt đối không sinh phản hồi AI giả lập hay người dùng ảo khi chưa kết nối cổng tích hợp chính thức.
          </p>

          <div
            style={{
              backgroundColor: "var(--bg-card)",
              borderRadius: "var(--radius-sm)",
              padding: "16px",
              maxWidth: "520px",
              margin: "0 auto",
              textAlign: "left",
              fontFamily: "monospace",
              fontSize: "0.8rem",
              color: "var(--text-muted)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div>// Cổng tích hợp: AiTutorService</div>
            <div>export interface AiTutorService &#123;</div>
            <div>&nbsp;&nbsp;readonly status: "disconnected" | "connected";</div>
            <div>&nbsp;&nbsp;getExplanation(term, sentence): Promise&lt;string&gt;;</div>
            <div>&#125;</div>
          </div>
        </div>
      </div>
    </div>
  );
};
