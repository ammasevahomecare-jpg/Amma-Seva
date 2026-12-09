export interface StaffTerm {
  id: number;
  body: string;
  position: number;
  updatedAt?: string;
}

/** Terms & Conditions for Nurse / Caregiver / MTP registration (managed by the admin). */
export async function fetchStaffTerms(): Promise<StaffTerm[]> {
  const res = await fetch("/api/staff-terms", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load terms");
  const json = await res.json();
  return Array.isArray(json?.data) ? json.data : [];
}
