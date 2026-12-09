/**
 * Asks the server right after "Personal Details" whether this mobile / email is already registered,
 * so nobody fills every step before finding out. Returns an error message, or "" when it is fine.
 * A network problem never blocks the person (the final submit checks again).
 */
export async function checkStaffRegistration(role: "caretaker" | "mtp", phone: string, email: string): Promise<string> {
  try {
    const res = await fetch("/api/auth/check-registration", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, phone: phone.replace(/\D/g, "").slice(-10), email: email.trim().toLowerCase() }),
    });
    if (res.status === 409 || res.status === 400 || res.status === 429) {
      const data = await res.json().catch(() => ({}));
      return data.error || "This mobile number or email is already registered. Please Sign In with OTP.";
    }
  } catch {
    /* offline: do not block */
  }
  return "";
}
