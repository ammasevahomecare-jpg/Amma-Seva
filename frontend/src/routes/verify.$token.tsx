import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { generateVerificationCardBlob, type VerificationCardData } from "@/lib/verificationCardDownload";

export const Route = createFileRoute("/verify/$token")({
  head: () => ({
    meta: [
      { title: "Staff Verification — Amma Seva" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: VerifyStaff,
});

function VerifyStaff() {
  const { token } = Route.useParams();
  const [state, setState] = useState<"loading" | "ok" | "invalid" | "error">("loading");
  const [imgUrl, setImgUrl] = useState("");

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    setState("loading");
    (async () => {
      try {
        const res = await fetch(`/api/verify/${encodeURIComponent(token)}`, { cache: "no-store" });
        if (res.status === 404) return !cancelled && setState("invalid");
        if (!res.ok) return !cancelled && setState("error");
        const { profile } = await res.json();
        const data: VerificationCardData = {
          employeeId: profile.employeeId,
          name: profile.name,
          experience: profile.experience,
          designation: profile.designation,
          specialty: profile.specialty,
          profilePhoto: profile.profilePhoto,
          approvedAt: profile.approvedAt,
          docs: profile.docs,
        };
        const blob = await generateVerificationCardBlob(data);
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImgUrl(objectUrl);
        setState("ok");
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center px-3 py-6">
      <div className="w-full max-w-md">
        {state === "loading" && <p className="text-center text-sm font-semibold text-slate-500 py-24">Verifying…</p>}
        {state === "ok" && (
          <img src={imgUrl} alt="Amma Seva Professional Verification Profile" className="w-full h-auto block rounded-2xl shadow-xl" />
        )}
        {state === "invalid" && (
          <div className="bg-white rounded-2xl shadow p-8 text-center">
            <p className="text-lg font-extrabold text-rose-700">Not verified</p>
            <p className="text-sm text-slate-600 mt-2">This verification link is not valid, or the staff member is not currently approved by Amma Seva.</p>
          </div>
        )}
        {state === "error" && (
          <div className="bg-white rounded-2xl shadow p-8 text-center">
            <p className="text-lg font-extrabold text-slate-800">Could not verify right now</p>
            <p className="text-sm text-slate-600 mt-2">Please check your connection and scan again.</p>
          </div>
        )}
        <p className="text-center text-[11px] text-slate-400 mt-4">Verified record from ammaseva.in</p>
      </div>
    </div>
  );
}
