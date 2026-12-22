import { ImageResponse } from "next/og";
import { BrandMark } from "@/components/seo/brand-mark";
import { SITE_URL } from "@/lib/site";

export const alt = "Kirayedar: hostel and PG management software";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const chips = ["Automatic monthly rent", "Dues & deposits", "Tenant QR codes", "Expenses & PDF reports"];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #ffffff 0%, #eef3fb 55%, #dbe6f7 100%)",
          color: "#0f172a",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <BrandMark size={84} />
          <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: -1 }}>Kirayedar</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, maxWidth: 980 }}>
            Hostel &amp; PG management, done for you
          </div>
          <div style={{ fontSize: 30, color: "#334155", maxWidth: 940 }}>
            Beds, tenants, rent, expenses and staff in one place.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", maxWidth: 860 }}>
            {chips.map((c) => (
              <div
                key={c}
                style={{
                  display: "flex",
                  fontSize: 24,
                  padding: "10px 20px",
                  borderRadius: 999,
                  background: "#ffffff",
                  border: "2px solid #c7d6ef",
                  color: "#1e3a6e",
                }}
              >
                {c}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 24, color: "#475569" }}>{SITE_URL.replace(/^https?:\/\//, "")}</div>
        </div>
      </div>
    ),
    size,
  );
}
