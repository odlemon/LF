"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { dataRoomApi } from "@/lib/api/modules/dataroom.api";
import { DataRoomDocument } from "../types";
import toast from "react-hot-toast";

interface FixMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: DataRoomDocument;
  onSuccess: () => void;
}

function getInitialMapping(document: DataRoomDocument): Record<string, string> {
  const initialMap: Record<string, string> = {};

  Object.entries(document.columnMapping || {}).forEach(([header, field]) => {
    if (field) initialMap[field] = header;
  });

  if (document.category === "TIME_ENTRIES") {
    ["matterReference", "hoursLogged", "feeEarnerLevelCode", "taskDescription"].forEach((field) => {
      if (!(field in initialMap)) initialMap[field] = "";
    });
  }

  return initialMap;
}

export function FixMappingModal({ isOpen, onClose, document, onSuccess }: FixMappingModalProps) {
  // The editor uses canonical field -> source header. The API stores the inverse
  // (source header -> canonical field), which is what the importer resolves.
  const [mapping, setMapping] = useState<Record<string, string>>(() => getInitialMapping(document));
  // If a field is set to manual override, we track it here
  const [manualFields, setManualFields] = useState<Record<string, string>>({});
  const [saveTemplate, setSaveTemplate] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Dropdown options derived from resolved mapping and matching keys.
  // PRAGMATIC FRONTEND WORKAROUND:
  // Since we do not have a dedicated backend endpoint to retrieve the raw unparsed headers list
  // from the file itself, we populate options with:
  // Source headers are the keys in the backend's header -> canonical field map.
  const getDropdownOptions = (currentVal: string) => {
    const optionsSet = new Set<string>();
    // Add current value
    if (currentVal) optionsSet.add(currentVal);
    if (document && document.columnMapping) {
      Object.keys(document.columnMapping).forEach((header) => optionsSet.add(header));
    }
    return Array.from(optionsSet);
  };

  const handleDropdownChange = (sysField: string, value: string) => {
    setMapping((prev) => ({
      ...prev,
      [sysField]: value,
    }));
  };

  const handleManualTextChange = (sysField: string, value: string) => {
    setManualFields((prev) => ({
      ...prev,
      [sysField]: value,
    }));
  };

  const handleSaveAndReprocess = async () => {
    setIsSaving(true);
    try {
      // The document processor stores source header -> canonical field.
      const finalMapping: Record<string, string | null> = {};
      const templateMapping: Record<string, string> = {};
      Object.entries(mapping).forEach(([key, val]) => {
        const header = val === "__MANUAL__" ? manualFields[key]?.trim() : val?.trim();
        if (header) {
          finalMapping[header] = key;
          templateMapping[key] = header;
        }
      });

      // 1. Update document's column mapping
      await dataRoomApi.updateColumnMapping(document.uid, finalMapping);

      // 2. Optionally save mapping template
      if (saveTemplate) {
        // Retrieve dataset detail first to extract category and sourceSystem if available
        try {
          const dataset = await dataRoomApi.getDatasetDetail(document.datasetUid);
          await dataRoomApi.saveMappingTemplate({
            category: dataset.category,
            sourceSystem: dataset.sourceSystem || "Manual Upload",
            mapping: templateMapping,
          });
          toast.success("Mapping template saved successfully.");
        } catch (templateErr) {
          // Non-blocking log, allow retry flow to continue
          console.error("Failed to save mapping template:", templateErr);
        }
      }

      // 3. Trigger immediate document re-processing
      await dataRoomApi.retryDocument(document.uid);
      
      toast.success("Column mappings saved! Re-processing initiated.");
      onSuccess();
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save column mapping and retry.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Fix Column Mapping - ${document.originalFilename}`} size="2xl">
      <div className="flex flex-col gap-5 text-ink/90">
        <p className="text-xs font-semibold text-ink/60 leading-relaxed">
          The system could not automatically map all columns in this file. Review the mapping below and correct any mismatches, then re-process.
        </p>

        {/* Mappings Table */}
        <div className="border border-border/80 rounded-[2rem] overflow-hidden bg-surface shadow-sm shrink-0">
          <div className="overflow-x-auto rates-scrollable">
            <table className="min-w-full divide-y divide-gray-100 text-xs">

              <thead className="bg-field">
                <tr>
                  <th className="px-4 py-2.5 text-left font-bold text-ink/60 uppercase tracking-wider">System Field</th>
                  <th className="px-4 py-2.5 text-left font-bold text-ink/60 uppercase tracking-wider">File Column Match</th>
                  <th className="px-4 py-2.5 text-left font-bold text-ink/60 uppercase tracking-wider w-20">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-semibold">
                {Object.keys(mapping).map((sysField) => {
                  const currentVal = mapping[sysField];
                  const isMapped = currentVal && currentVal !== "__MANUAL__";
                  const isManualSelected = currentVal === "__MANUAL__";
                  const options = getDropdownOptions(currentVal);

                  const selectOptions = [
                    { value: "", label: "-- Choose Header --" },
                    ...options.map((opt) => ({ value: opt, label: opt })),
                    { value: "__MANUAL__", label: "Type column name manually..." },
                  ];

                  return (
                    <tr key={sysField}>
                      <td className="px-4 py-3 text-ink/80 font-bold max-w-[120px] truncate">
                        {({
                          matterReference: "Matter reference",
                          hoursLogged: "Hours",
                          feeEarnerLevelCode: "Grade",
                          taskDescription: "Narrative",
                        } as Record<string, string>)[sysField] || sysField}
                      </td>
                      <td className="px-4 py-3 flex flex-col gap-1.5">
                        <Select
                          placeholder="-- Choose Header --"
                          options={selectOptions}
                          value={currentVal}
                          onChange={(val) => handleDropdownChange(sysField, val)}
                        />

                        {isManualSelected && (
                          <input
                            type="text"
                            required
                            placeholder="Type headers manually..."
                            value={manualFields[sysField] || ""}
                            onChange={(e) => handleManualTextChange(sysField, e.target.value)}
                            className="w-full px-3.5 py-1.5 bg-surface border border-border rounded-full text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all"
                          />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isMapped || (isManualSelected && manualFields[sysField]?.trim()) ? (
                          <span className="text-[10px] font-bold text-ink/80 bg-hover px-2 py-0.5 rounded-full border border-border">
                            Mapped
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                            Not Found
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Save Template checkbox */}
        <div className="flex items-center gap-2 px-1 select-none shrink-0">
          <input
            type="checkbox"
            id="saveTemplate"
            checked={saveTemplate}
            onChange={(e) => setSaveTemplate(e.target.checked)}
            className="w-4 h-4 text-primary bg-canvas border-border rounded focus:ring-primary/20 cursor-pointer"
          />
          <label htmlFor="saveTemplate" className="text-xs font-bold text-ink/60 cursor-pointer">
            Save this mapping as a template for future uploads of this category
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border shrink-0">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="button" variant="primary" onClick={handleSaveAndReprocess} loading={isSaving}>
            Save & Re-process
          </Button>
        </div>
      </div>
    </Modal>
  );
}
