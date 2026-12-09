import { useEffect, useState } from "react";
import { generateIdCardBlob, type IdCardData } from "@/lib/idCardDownload";

/** Shows the exact ID card image (same canvas the download uses): photo, signature, QR code and VERIFIED tag. */
export function IdCardPreview({ data }: { data: IdCardData }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify([data.employeeId, data.name, data.designation, data.specialty, data.staffCategory, data.isMtp, data.profilePhoto, data.verifyToken]);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    setFailed(false);
    generateIdCardBlob(data)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <div
      id="printable-id-card"
      className="relative rounded-3xl overflow-hidden shadow-2xl bg-white select-none border border-slate-300/80 shrink-0"
      style={{ width: "340px", height: "510.6px", aspectRatio: "682 / 1024" }}
    >
      {url ? (
        <img src={url} alt="Amma Seva ID Card" className="w-full h-full block" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-400">
          {failed ? "Could not load the ID card" : "Preparing ID card…"}
        </div>
      )}
    </div>
  );
}
