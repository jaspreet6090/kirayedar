"use client";

import { useState } from "react";
import TipTapEditor from "./_components/tip-tap-editor";
import { Button } from "@/components/ui/button";
import "./editor.module.css";
import { useEditorStore } from "./store";
import { PdfExporter } from "./_components/pdf-exporter";
import useGetProperty from "../../../dashboard/_hooks/use-get-property";

export default function AgreementEditor() {
  const { content, setContent } = useEditorStore();
  const [isEditable, setIsEditable] = useState(false);
  const { data } = useGetProperty();
  const property = data?.property;

  // Print the owner's own property on the agreement, not a placeholder.
  const cityLine = [property?.city, property?.pincode].filter(Boolean).join(" ");
  const subtitle = [property?.address, cityLine].filter(Boolean).join("\n");

  return (
    <section>
     <div className="flex justify-end items-center gap-4 my-4">
     <PdfExporter
        content={content}
        headerInfo={{
          title: property?.name || "Tenant Agreement",
          subtitle,
          date: new Date().toLocaleDateString(),
          documentNumber: "DOC-001",
        }}
        companyName={property?.name ?? ""}
      />
      <Button onClick={() => setIsEditable(!isEditable)}>
        {isEditable ? "Preview" : "Edit"}
      </Button>
     </div>
      <TipTapEditor
        isEditable={isEditable}
        content={content}
        onChange={setContent}
        placeholder="Start writing your content here..."
        className="mb-4"
      />
    </section>
  );
}
