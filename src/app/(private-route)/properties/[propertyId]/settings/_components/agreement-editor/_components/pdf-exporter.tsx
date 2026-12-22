"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Loader2 } from "lucide-react";
import KeywordReplacer from "./keyword-replace";

interface PdfExporterProps {
  content: string;
  filename?: string;
  headerInfo?: {
    title?: string;
    subtitle?: string;
    date?: string;
    documentNumber?: string;
  };
  companyName?: string;
  signatureLabel?: string;
}

export function PdfExporter({
  content,
  filename = "agreement",
  headerInfo = {
    title: "Tenant Agreement",
    subtitle: "",
    date: new Date().toLocaleDateString(),
    documentNumber: "DOC-001",
  },
  companyName = "",
  signatureLabel = "Tenant's Signature",
}: PdfExporterProps) {
  const [isExporting, setIsExporting] = useState(false);

  const margin = 20;
  const titleHeight = 5;
  const subtitleLines = headerInfo.subtitle?.split("\n") ?? [];
  const subtitleHeight = subtitleLines.length * 4;
  const headerY = 2.5;
  const footerY = 2.5;
  const headerHeight = 3.5 + titleHeight + subtitleHeight + 2;
  const footerHeight = 10;
  const pageHeight = 297;
  const pageWidth = 210;
  const contentMarginTop = 2;
  const contentMarginBottom = 6;
  const contentWidth = pageWidth - margin * 2;

  const availableContentHeight =
    pageHeight -
    headerY -
    headerHeight -
    footerY -
    footerHeight -
    contentMarginTop -
    contentMarginBottom;

  const exportToPdf = async (processedContent: string) => {
    setIsExporting(true);
    try {
      // Dynamic imports
      const jsPDF = (await import("jspdf")).default;
      const html2canvas = (await import("html2canvas-pro")).default;

      // Create PDF instance
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      // Add metadata
      pdf.setProperties({
        title: headerInfo.title || filename,
        subject: companyName ? `Tenant agreement for ${companyName}` : "Tenant agreement",
        author: companyName,
        creator: "Kirayedar",
      });

      // Create content container for rendering
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = processedContent;
      //   tempDiv.style.cssText = `
      //     position: absolute;
      //     top: -9999px;
      //     left: -9999px;
      //     width: 750px;
      //     padding: 0;
      //     margin: 0;
      //     font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif;
      //     font-size: 14px;
      //     line-height: 1.6;
      //     color: #333;
      //     background: white;
      //     box-sizing: border-box;
      //     overflow: visible;
      //   `;

      // Apply comprehensive styles

      tempDiv.style.cssText = `
      position: absolute;
      top: -9999px;
      left: -9999px;
      width: 750px;
      font-size: 14px;
      font-family: sans-serif;
      line-height: 1.6;
      background: white;
    `;

      const style = document.createElement("style");
      style.textContent = `
        .temp-pdf-content {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif;
          color: #333;
          background: white;
        }
        .temp-pdf-content * {
          box-sizing: border-box;
        }
        .temp-pdf-content h1 { 
          font-size: 24px; 
          font-weight: 700; 
          margin: 20px 0 16px 0; 
          color: #1a1a1a;
          line-height: 1.2;
        }
        .temp-pdf-content h2 { 
          font-size: 20px; 
          font-weight: 600; 
          margin: 18px 0 14px 0; 
          color: #1a1a1a;
          line-height: 1.3;
        }
        .temp-pdf-content h3 { 
          font-size: 16px; 
          font-weight: 600; 
          margin: 16px 0 12px 0; 
          color: #1a1a1a;
          line-height: 1.4;
        }
        .temp-pdf-content p { 
          margin: 8px 0; 
          line-height: 1.6;
          color: #333;
          font-size: 14px;
        }
        .temp-pdf-content ul, .temp-pdf-content ol { 
          margin: 12px 0; 
          padding-left: 24px; 
        }
        .temp-pdf-content li { 
          margin: 6px 0; 
          line-height: 1.5;
          font-size: 14px;
        }
        .temp-pdf-content ul {
          list-style-type: disc;
        }
        .temp-pdf-content ol {
          list-style-type: decimal;
        }
        .temp-pdf-content ul ul {
          list-style-type: circle;
          margin: 4px 0;
        }
        .temp-pdf-content ol ol {
          list-style-type: lower-alpha;
          margin: 4px 0;
        }
        .temp-pdf-content table { 
          border-collapse: collapse; 
          width: 100%; 
          margin: 16px 0; 
          border: 1px solid #ddd;
          font-size: 13px;
        }
        .temp-pdf-content td, .temp-pdf-content th { 
          border: 1px solid #ddd; 
          padding: 8px 10px; 
          text-align: left; 
          vertical-align: top;
          word-wrap: break-word;
        }
        .temp-pdf-content th { 
          background-color: #f8f9fa; 
          font-weight: 600;
          color: #1a1a1a;
        }
        .temp-pdf-content tbody tr:nth-child(even) {
          background-color: #fafafa;
        }
        .temp-pdf-content blockquote { 
          border-left: 4px solid #e0e0e0; 
          padding: 12px 16px; 
          margin: 16px 0; 
          font-style: italic; 
          color: #666; 
          background-color: #f9f9f9;
          border-radius: 4px;
          font-size: 13px;
        }
        .temp-pdf-content code { 
          background-color: #f1f3f4; 
          padding: 2px 6px; 
          border-radius: 3px; 
          font-family: 'Courier New', monospace; 
          font-size: 12px;
          color: #d73a49;
        }
        .temp-pdf-content pre { 
          background-color: #f6f8fa; 
          padding: 16px; 
          border-radius: 6px; 
          overflow-x: auto; 
          border: 1px solid #e1e4e8;
          margin: 16px 0;
          font-size: 12px;
        }
        .temp-pdf-content pre code {
          background: none;
          padding: 0;
          color: #24292e;
        }
        .temp-pdf-content a { 
          color: #0366d6; 
          text-decoration: underline; 
        }
        .temp-pdf-content strong { 
          font-weight: 600; 
          color: #1a1a1a;
        }
        .temp-pdf-content em { 
          font-style: italic; 
        }
        .temp-pdf-content u { 
          text-decoration: underline; 
        }
        .temp-pdf-content s { 
          text-decoration: line-through; 
        }
        .temp-pdf-content sub { 
          vertical-align: sub; 
          font-size: 0.8em; 
        }
        .temp-pdf-content sup { 
          vertical-align: super; 
          font-size: 0.8em; 
        }
        .temp-pdf-content hr { 
          border: none; 
          border-top: 2px solid #e1e4e8; 
          margin: 20px 0; 
        }
        .temp-pdf-content mark {
          background-color: #fff3cd;
          padding: 2px 4px;
          border-radius: 2px;
        }
      `;
      tempDiv.className = "temp-pdf-content";
      document.head.appendChild(style);
      document.body.appendChild(tempDiv);

      // Wait for rendering
      await new Promise((resolve) => setTimeout(resolve, 300));

      // Convert content to canvas
      const canvas = await html2canvas(tempDiv, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        width: 750,
        height: tempDiv.scrollHeight,
        scrollX: 0,
        scrollY: 0,
        logging: false,
        imageTimeout: 15000,
        removeContainer: false,
        foreignObjectRendering: false,
      });

      // Clean up
      document.body.removeChild(tempDiv);
      document.head.removeChild(style);

      // Get image data
     canvas.toDataURL("image/png", 1.0);
      const imgHeight = (canvas.height * contentWidth) / canvas.width;
      // Calculate pages needed
      const totalPages = Math.ceil(imgHeight / availableContentHeight);

      // Helper function to add watermark - properly centered on entire page
    //   const addWatermark = (
    //     pdf: any,
    //     contentStartY: number,
    //     contentHeight: number
    //   ) => {
    //     pdf.saveGraphicsState();
    //     //set z-index to 1000
    //     pdf.setGState(new pdf.GState({ opacity: 0.06 }));
    //     pdf.setTextColor(180, 180, 180);
    //     pdf.setFontSize(50);
    //     pdf.setFont("helvetica", "bold");

    //     const watermarkText = companyName.toUpperCase();

    //     const centerX = pageWidth / 2;
    //     const centerY = contentStartY + contentHeight / 2;

    //     pdf.text(watermarkText, centerX, centerY, {
    //       angle: 45,
    //       align: "center",
    //       baseline: "middle",
    //     });

    //     pdf.restoreGraphicsState();
    //   };

      // Helper function to add minimal black header with more space
      const addHeader = (pdf: any) => {
        const titleY = headerY + 3.5;

        pdf.setFontSize(11);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(0, 0, 0);
        pdf.text(headerInfo.title || "Document Title", margin, titleY);

        const subtitleLines = headerInfo.subtitle?.split("\n") ?? [];

        pdf.setFontSize(8);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(100, 100, 100);

        subtitleLines.forEach((line, index) => {
          pdf.text(line.trim(), margin, titleY + 4.5 + index * 4);
        });

        const dateText = `Date: ${headerInfo.date}`;
        const docText = `Doc #: ${headerInfo.documentNumber}`;
        const maxTextWidth = Math.max(
          pdf.getTextWidth(dateText),
          pdf.getTextWidth(docText)
        );

        pdf.text(dateText, pageWidth - margin - maxTextWidth, titleY);
        pdf.text(docText, pageWidth - margin - maxTextWidth, titleY + 4);

        const borderY = titleY + 4.5 + subtitleLines.length * 4;
        pdf.setDrawColor(0);
        pdf.setLineWidth(0.3);
        pdf.line(margin, borderY, pageWidth - margin, borderY);
      };

      // Helper function to add minimal black footer (unchanged)
      const addFooter = (pdf: any, pageNum: number, totalPages: number) => {
        const footerTopY = pageHeight - footerHeight - footerY;

        // Top border
        pdf.setDrawColor(0);
        pdf.setLineWidth(0.3);
        pdf.line(margin, footerTopY, pageWidth - margin, footerTopY);

        // Company name (left)
        pdf.setFontSize(7);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(80, 80, 80);
        if (companyName) pdf.text(companyName, margin, footerTopY + 4);

        // Page number (center)
        const pageText = `Page ${pageNum} of ${totalPages}`;
        const pageWidthText = pdf.getTextWidth(pageText);
        pdf.text(pageText, (pageWidth - pageWidthText) / 2, footerTopY + 4);

        // Signature ______ space for input
        if (pageNum === totalPages) {
          const sigX = pageWidth - margin - 45;
          const sigY = footerTopY + 4;

          pdf.setFontSize(7);
          pdf.text(signatureLabel, sigX, sigY);

          pdf.setFontSize(6);
          pdf.setTextColor(120);
          pdf.text("______________________", sigX + 2, sigY + 3.5);
        }
      };

      // Generate pages
      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        if (pageNum > 1) {
          pdf.addPage();
        }

        // Add minimal black header
        addHeader(pdf);

        // Add minimal black footer
        addFooter(pdf, pageNum, totalPages);

        const contentStartY = headerY + headerHeight + contentMarginTop;
        const sourceY =
          (pageNum - 1) * availableContentHeight * (canvas.height / imgHeight);
        const sourceHeight = Math.min(
          availableContentHeight * (canvas.height / imgHeight),
          canvas.height - sourceY
        );

        if (sourceHeight > 0) {
          // Create a temporary canvas for this page's content
          const pageCanvas = document.createElement("canvas");
          const pageCtx = pageCanvas.getContext("2d");

          pageCanvas.width = canvas.width;
          pageCanvas.height = sourceHeight;

          if (pageCtx) {
            pageCtx.drawImage(canvas, 0, -sourceY);
            const pageImgData = pageCanvas.toDataURL("image/png", 1.0);
            const pageImgHeight = (sourceHeight * contentWidth) / canvas.width;

            pdf.addImage(
              pageImgData,
              "PNG",
              margin,
              contentStartY,
              contentWidth,
              pageImgHeight,
              undefined,
              "FAST"
            );
          }
        }
      }

      // Save the PDF
      pdf.save(`${filename}.pdf`);
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert(
        `Error generating PDF: ${error instanceof Error ? error.message : "Unknown error"}. Please try again.`
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button
      variant="outline"
      disabled={isExporting}
      onClick={() => {
        //wait to replace the value of content with the value of the editor
        const processedContent = KeywordReplacer(content, {
          "{{TENANT_NAME}}": "John Doe",
          "{{TENANT_ADDRESS}}": "123 Main St, Anytown, USA",
          "{{TENANT_CITY}}": "Anytown",
          "{{TENANT_STATE}}": "CA",
          "{{TENANT_ZIP}}": "12345",
          "{{TENANT_PHONE}}": "123-456-7890",
          "{{TENANT_EMAIL}}": "john.doe@example.com",
          "{{COMPANY_NAME}}": companyName,
          "{{SIGNATURE_LABEL}}": signatureLabel,
        });
        exportToPdf(processedContent);
      }}
    >
      {isExporting ? (
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
      ) : (
        <Download className="h-4 w-4 mr-2" />
      )}
      {isExporting ? "Exporting PDF..." : "Export PDF"}
    </Button>
  );
}
