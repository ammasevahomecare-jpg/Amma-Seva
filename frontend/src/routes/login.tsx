import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { validateName, validatePhone, validateEmail, sanitizeIndianPhone, sanitizeName } from "@/lib/validation";
import { fetchServices, type Service } from "../lib/services";
import { 
  Lock, Mail, User, Phone, ShieldAlert, CheckCircle2, 
  ArrowRight, HeartHandshake, Eye, EyeOff, Briefcase, Star, Sparkles, RefreshCw,
  ShieldCheck, Car, Heart, ChevronRight, Check, MapPin, Award, Clock, Gift,
  Camera, FileText, UploadCloud
} from "lucide-react";
import { StaffTermsAgreement } from "@/components/StaffTermsAgreement";
import { StaffTermsModal } from "@/components/StaffTermsModal";
import { RegistrationStepper } from "@/components/RegistrationStepper";
import { AppointmentLetterStep } from "@/components/AppointmentLetterStep";
import { SignedLetterTile } from "@/components/SignedLetterTile";
import { clearDraft, loadDraft, saveDraft } from "@/lib/registrationDraft";
import { checkStaffRegistration } from "@/lib/registrationCheck";
import { fileToCompactDataUrl } from "@/lib/imageCompress";

const STAFF_DRAFT_KEY = "ammaseva_reg_draft_staff";
const STAFF_STEPS = ["Personal Details", "Address & Work", "Appointment Letter", "Documents"];

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", 
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", 
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", 
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", 
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", 
  "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
];

// Only allow redirects back into this site (blocks "//evil.com", "https://evil.com", "javascript:")
function safeRedirect(target: string | null): string {
  const t = String(target || "").trim();
  if (!t.startsWith("/") || t.startsWith("//") || t.startsWith("/\\")) return "/dashboard";
  if (t.startsWith("/login")) return "/dashboard";
  return t;
}

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Authentication Gateway — Amma Seva" },
      { name: "description", content: "Sign in or register for an account to book and manage homecare services." }
    ],
  }),
  component: LoginPage,
});

function getInitialLoginState() {
  if (typeof window === "undefined") {
    return { role: "customer" as const, mode: "login" as const, referredBy: "", isReferralLocked: false };
  }
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const refParam = urlParams.get("ref") || urlParams.get("refer") || urlParams.get("referral") || urlParams.get("code") || sessionStorage.getItem("ammaseva_ref_code") || "";
    const typeParam = urlParams.get("type") || urlParams.get("role") || "";
    const modeParam = urlParams.get("mode") || urlParams.get("tab") || "";
    
    const isCaretaker = typeParam === "caretaker" || typeParam === "caregiver" || Boolean(refParam && refParam.trim());
    const isRegister = modeParam === "register" || Boolean(refParam && refParam.trim()) || typeParam === "caretaker";

    return {
      role: isCaretaker ? ("caretaker" as const) : ("customer" as const),
      mode: isRegister ? ("register" as const) : ("login" as const),
      referredBy: refParam ? refParam.trim().toUpperCase() : "",
      isReferralLocked: Boolean(refParam && refParam.trim()),
    };
  } catch (e) {
    return { role: "customer" as const, mode: "login" as const, referredBy: "", isReferralLocked: false };
  }
}

function LoginPage() {
  const navigate = useNavigate();
  const initial = getInitialLoginState();
  
  // Tabs and mode
  const [role, setRole] = useState<"customer" | "caretaker">(initial.role);
  const [mode, setMode] = useState<"login" | "register">(initial.mode);
  const [loginMethod, setLoginMethod] = useState<"phone" | "email">("phone");

  // Referral states
  const [referredBy, setReferredBy] = useState(initial.referredBy);
  const [isReferralLocked, setIsReferralLocked] = useState(initial.isReferralLocked);

  // Form states
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [specialty, setSpecialty] = useState("Elderly Care");
  const [experience, setExperience] = useState("3");
  const [servicesList, setServicesList] = useState<Service[]>([]);
  
  // Nurse vs Caregiver Role & ID Card states
  const [staffCategory, setStaffCategory] = useState<"NUR" | "CGV">("NUR");
  const [designation, setDesignation] = useState("Registered GNM Staff Nurse");
  
  // OTP flow states
  const [authStep, setAuthStep] = useState<"email" | "otp">("email");
  const [otp, setOtp] = useState("");
  const [countdown, setCountdown] = useState(0);

  // UI states
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Caregiver registration documents & profile states
  const [aadhaarFile, setAadhaarFile] = useState("");
  const [panFile, setPanFile] = useState("");
  const [certificateFile, setCertificateFile] = useState("");
  const [profilePhotoFile, setProfilePhotoFile] = useState("");
  const [experienceDetails, setExperienceDetails] = useState("");
  const [workingLocations, setWorkingLocations] = useState("");
  const [availableTimings, setAvailableTimings] = useState("");
  
  const [experienceCertificateFile, setExperienceCertificateFile] = useState("");
  const [policeVerificationFile, setPoliceVerificationFile] = useState("");
  const [additionalCertificatesFile, setAdditionalCertificatesFile] = useState("");
  
  const [stateName, setStateName] = useState("");
  const [cityName, setCityName] = useState("");
  const [googleMapLocation, setGoogleMapLocation] = useState("");
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  // staff registration wizard: 0 personal, 1 address, 2 appointment letter, 3 documents
  const [regStep, setRegStep] = useState(0);
  const [referenceNo, setReferenceNo] = useState("");
  const [signedLetterFile, setSignedLetterFile] = useState("");
  const [draftSavedAt, setDraftSavedAt] = useState(0);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [registrationSuccessData, setRegistrationSuccessData] = useState<{
    name: string;
    email: string;
    role: "customer" | "caretaker";
    specialty?: string;
    code?: string;
    employeeId?: string;
    staffCategory?: "NUR" | "CGV";
    designation?: string;
  } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, setFileState: (val: string) => void) => {
    const file = e.target.files?.[0];
    if (file) {
      // photos are shrunk first so the final submit uploads quickly
      fileToCompactDataUrl(file).then(setFileState).catch(() => {});
    }
  };

  // Resend countdown timer
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  // Load dynamic services for specialty dropdown
  useEffect(() => {
    fetchServices().then((list) => {
      setServicesList(list);
      if (list.length > 0) {
        setSpecialty((cur) => (list.some((s) => s.title === cur) ? cur : list[0].title));
      }
    }).catch(() => {});
  }, []);

  // Clear states on mode changes
  useEffect(() => {
    setName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setOtp("");
    setAuthStep("email");
    setError(null);
    setSuccessMsg(null);
    setStateName("");
    setCityName("");
    setGoogleMapLocation("");
    setAgreeTerms(false);
    setExperienceCertificateFile("");
    setPoliceVerificationFile("");
    setAdditionalCertificatesFile("");
    setSignedLetterFile("");
    setRegStep(0);
    setReferenceNo("");
  }, [mode, role]);

  // Staff registration draft: restore when the staff form opens, save while typing
  useEffect(() => {
    if (mode !== "register" || role !== "caretaker") return;
    const d = loadDraft<Record<string, any>>(STAFF_DRAFT_KEY);
    if (!d) return;
    const v = d.values || {};
    if (v.name) setName(v.name);
    if (v.email) setEmail(v.email);
    if (v.phone) setPhone(v.phone);
    if (v.designation) setDesignation(v.designation);
    if (v.specialty) setSpecialty(v.specialty);
    if (v.experience) setExperience(v.experience);
    if (v.staffCategory === "NUR" || v.staffCategory === "CGV") setStaffCategory(v.staffCategory);
    if (v.experienceDetails) setExperienceDetails(v.experienceDetails);
    if (v.workingLocations) setWorkingLocations(v.workingLocations);
    if (v.availableTimings) setAvailableTimings(v.availableTimings);
    if (v.stateName) setStateName(v.stateName);
    if (v.cityName) setCityName(v.cityName);
    if (v.googleMapLocation) setGoogleMapLocation(v.googleMapLocation);
    if (v.referredBy) setReferredBy((cur) => cur || v.referredBy);
    if (v.referenceNo) setReferenceNo(v.referenceNo);
    setRegStep(Math.min(3, Math.max(0, Number(d.step) || 0)));
    setDraftSavedAt(d.savedAt);
  }, [mode, role]);

  useEffect(() => {
    if (mode !== "register" || role !== "caretaker" || authStep !== "email") return;
    if (!name && !email && !phone && regStep === 0) return;
    const t = setTimeout(() => {
      setDraftSavedAt(
        saveDraft(STAFF_DRAFT_KEY, {
          name, email, phone, designation, specialty, experience, staffCategory, experienceDetails,
          workingLocations, availableTimings, stateName, cityName, googleMapLocation, referredBy, referenceNo,
        }, regStep)
      );
    }, 400);
    return () => clearTimeout(t);
  }, [mode, role, authStep, regStep, name, email, phone, designation, specialty, experience, staffCategory, experienceDetails, workingLocations, availableTimings, stateName, cityName, googleMapLocation, referredBy, referenceNo]);

  const clearStaffDraft = () => {
    clearDraft(STAFF_DRAFT_KEY);
    setDraftSavedAt(0);
    setName(""); setEmail(""); setPhone("");
    setExperienceDetails(""); setWorkingLocations(""); setAvailableTimings("");
    setStateName(""); setCityName(""); setGoogleMapLocation("");
    setReferenceNo(""); setSignedLetterFile(""); setRegStep(0);
  };

  // Per-step checks of the staff wizard (the final submit re-checks everything)
  const validateStaffStep = (step: number): string | null => {
    if (step === 0) {
      const nameErr = validateName(name, "Full name");
      if (nameErr) return nameErr;
      const emailErr = validateEmail(email.toLowerCase().trim(), true, "Email address");
      if (emailErr) return emailErr;
      const phoneErr = validatePhone(phone.replace(/\D/g, "").slice(-10), "Phone number");
      if (phoneErr) return phoneErr;
      if (!experienceDetails.trim() || experienceDetails.trim().length < 5) return "Please provide a brief description of your caregiving/nursing experience (at least 5 characters).";
      if (!workingLocations.trim() || workingLocations.trim().length < 3) return "Please enter preferred working locations/localities.";
      if (!availableTimings.trim()) return "Please enter your available timings (e.g. 12hr Day Shift / 24hr Live-in).";
    }
    if (step === 1) {
      if (!stateName.trim()) return "Please select your State.";
      if (!cityName.trim() || cityName.trim().length < 2) return "Please enter your City (e.g. Hyderabad).";
    }
    if (step === 2) {
      if (!referenceNo) return "Your reference number is still being prepared. Please wait a moment or press Retry.";
    }
    return null;
  };

  const goToStaffStep = (target: number) => {
    setError(null);
    setRegStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goNextStaffStep = async () => {
    const problem = validateStaffStep(regStep);
    if (problem) {
      setError(problem);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    // Already registered? Tell the person now, not after four steps.
    if (regStep === 0) {
      setIsLoading(true);
      const taken = await checkStaffRegistration("caretaker", phone, email);
      setIsLoading(false);
      if (taken) {
        setError(taken);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }
    goToStaffStep(regStep + 1);
  };

  // Check referral params & redirects if already logged in
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const refParam = urlParams.get("ref") || urlParams.get("refer") || urlParams.get("referral") || urlParams.get("code");
    if (refParam && refParam.trim()) {
      const cleanRef = refParam.trim().toUpperCase();
      setReferredBy(cleanRef);
      setIsReferralLocked(true);
      setRole("caretaker");
      setMode("register");
      try {
        sessionStorage.setItem("ammaseva_ref_code", cleanRef);
      } catch (e) {}
    } else {
      try {
        const stored = sessionStorage.getItem("ammaseva_ref_code");
        if (stored && stored.trim()) {
          setReferredBy(stored.trim().toUpperCase());
          setIsReferralLocked(true);
        }
      } catch (e) {}
    }

    const isLogout = urlParams.get("logout") === "true";
    if (isLogout) {
      try {
        localStorage.removeItem("ammaseva_user_token");
        localStorage.removeItem("ammaseva_user_details");
        localStorage.removeItem("ammaseva_caretaker_token");
        localStorage.removeItem("ammaseva_caretaker_details");
        localStorage.removeItem("ammaseva_token");
        localStorage.removeItem("token");
      } catch (e) {}
    } else if (localStorage.getItem("ammaseva_user_token") || localStorage.getItem("ammaseva_caretaker_token")) {
      const redirect = safeRedirect(urlParams.get("redirect"));
      window.location.href = redirect;
    }
  }, [navigate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (mode === "register" && role === "caretaker" && authStep === "email" && regStep < 3) {
      goNextStaffStep();
      return;
    }

    if (mode === "register") {
      if (authStep === "email") {
        // Step 1: Validate Registration Inputs & Dispatch OTP
        const nameErr = validateName(name, "Full name");
        if (nameErr) {
          setError(nameErr);
          return;
        }

        const emailErr = validateEmail(email.toLowerCase().trim(), true, "Email address");
        if (emailErr) {
          setError(emailErr);
          return;
        }

        const cleanPhoneDigits = phone.replace(/\D/g, "").slice(-10);
        const phoneErr = validatePhone(cleanPhoneDigits, "Phone number");
        if (phoneErr) {
          setError(phoneErr);
          return;
        }

        if (role === "caretaker") {
          if (!experienceDetails.trim() || experienceDetails.trim().length < 5) {
            setError("Please provide a brief description of your caregiving/nursing experience (at least 5 characters).");
            return;
          }
          if (!workingLocations.trim() || workingLocations.trim().length < 3) {
            setError("Please enter preferred working locations/localities.");
            return;
          }
          if (!availableTimings.trim()) {
            setError("Please enter your available timings (e.g. 12hr Day Shift / 24hr Live-in).");
            return;
          }
          if (!stateName.trim()) {
            setError("Please select your State.");
            return;
          }
          if (!cityName.trim() || cityName.trim().length < 2) {
            setError("Please enter your City (e.g. Hyderabad).");
            return;
          }
          const isNurse = staffCategory === "NUR";
          // [label, file, required]
          const documents: [string, string, boolean][] = [
            ["Passport Photo", profilePhotoFile, true],
            ["Aadhaar Card", aadhaarFile, true],
            ["PAN Card", panFile, isNurse],
            ["Qualification Certificate", certificateFile, isNurse],
            ["Police Verification Certificate", policeVerificationFile, true],
            ["Experience Certificate", isNurse ? experienceCertificateFile : "", isNurse],
            ["Signed Appointment Letter", signedLetterFile, true],
          ];
          const missing = documents.filter(([, file, required]) => required && !file).map(([label]) => label);
          if (missing.length) {
            setError(`Please upload: ${missing.join(", ")}.`);
            return;
          }
          // The server accepts at most 20 MB per request
          if (documents.reduce((size, [, file]) => size + file.length, 0) > 18 * 1024 * 1024) {
            setError("The uploaded files are too large together. Please use smaller photos or PDFs (total under 13 MB).");
            return;
          }
          if (!agreeTerms) {
            setError("You must agree to the Terms of Service & Care Policies.");
            return;
          }
        } else {
          if (!agreeTerms) {
            setError("You must agree to the Terms of Service & Care Policies.");
            return;
          }
        }

        setIsLoading(true);
        fetch("/api/auth/send-registration-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            phone: cleanPhoneDigits,
            role: role === "customer" ? "customer" : "caretaker"
          })
        })
          .then(async (res) => {
            const data = await res.json();
            if (!res.ok) {
              if (res.status === 409) {
                throw new Error(data.error || "An account with this mobile/email already exists. Please Sign In with OTP.");
              }
              throw new Error(data.error || "Failed to dispatch verification code.");
            }
            return data;
          })
          .then((data) => {
            if (data.success) {
              setAuthStep("otp");
              setCountdown(30);
              setSuccessMsg(data.message || `Verification code sent to +91 ${cleanPhoneDigits} and ${email.toLowerCase().trim()}.`);
            }
          })
          .catch((err) => {
            setError(err.message || "Failed to send verification code.");
          })
          .finally(() => {
            setIsLoading(false);
          });
      } else {
        // Step 2: Verify OTP & Finalize Account Creation
        const cleanOtp = otp.trim();
        if (!cleanOtp || cleanOtp.length < 6) {
          setError("Please enter the complete 6-digit verification code.");
          return;
        }

        const cleanPhoneDigits = phone.replace(/\D/g, "").slice(-10);
        setIsLoading(true);

        if (role === "customer") {
          fetch("/api/user/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: name.trim(),
              email: email.toLowerCase().trim(),
              phone: cleanPhoneDigits,
              otp: cleanOtp
            })
          })
            .then(async (res) => {
              const data = await res.json();
              if (!res.ok) {
                throw new Error(data.error || "Registration verification failed.");
              }
              return data;
            })
            .then((data) => {
              if (data.success && data.token && data.user) {
                localStorage.removeItem("ammaseva_caretaker_token");
                localStorage.removeItem("ammaseva_caretaker_details");
                localStorage.setItem("ammaseva_user_token", data.token);
                localStorage.setItem("ammaseva_user_details", JSON.stringify(data.user));
                setSuccessMsg("Account successfully verified and created! Loading your dashboard...");
                const urlParams = new URLSearchParams(window.location.search);
                const redirect = safeRedirect(urlParams.get("redirect"));
                setTimeout(() => {
                  window.location.href = redirect;
                }, 400);
              }
            })
            .catch((err) => {
              setError(err.message || "Invalid or expired verification code.");
            })
            .finally(() => {
              setIsLoading(false);
            });
        } else {
          // Caregiver registration
          const bodyData: any = {
            name: name.trim(),
            email: email.toLowerCase().trim(),
            phone: cleanPhoneDigits,
            specialty,
            experience: Number(experience),
            staffCategory,
            designation: designation.trim() || (staffCategory === "NUR" ? "Registered Staff Nurse" : "Certified Caregiver"),
            aadhaar: aadhaarFile,
            pan: panFile,
            certificates: certificateFile,
            profilePhoto: profilePhotoFile,
            experienceDetails,
            workingLocations,
            availableTimings,
            state: stateName,
            city: cityName,
            googleMapLocation,
            // A nurse certificate picked before switching to "Caregiver" is not sent
            experienceCertificate: staffCategory === "NUR" ? experienceCertificateFile : "",
            policeVerification: policeVerificationFile,
            additionalCertificates: additionalCertificatesFile,
            appointmentLetter: signedLetterFile,
            referenceNo,
            referredBy: referredBy.trim().toUpperCase(),
            otp: cleanOtp
          };

          fetch("/api/caretaker/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(bodyData)
          })
            .then(async (res) => {
              const data = await res.json();
              if (!res.ok) {
                throw new Error(data.error || "Staff registration failed.");
              }
              return data;
            })
            .then((data) => {
              if (data.success) {
                clearDraft(STAFF_DRAFT_KEY);
                setDraftSavedAt(0);
                setRegistrationSuccessData({
                  name: name.trim(),
                  email: email.toLowerCase().trim(),
                  role: "caretaker",
                  specialty,
                  code: data.caretaker?.referCode || data.caretaker?.uniqueId || undefined,
                  employeeId: data.caretaker?.employeeId,
                  staffCategory: data.caretaker?.staffCategory || staffCategory,
                  designation: data.caretaker?.designation || designation
                });
                setError(null);
                setSuccessMsg(null);
              }
            })
            .catch((err) => {
              setError(err.message || "Invalid or expired verification code.");
            })
            .finally(() => {
              setIsLoading(false);
            });
        }
      }
    } else {
      // Login mode validation: Accepts either valid Email OR valid 10-digit Indian Mobile Number
      const inputVal = email.trim();
      if (!inputVal) {
        setError("Please enter your registered mobile number or email address.");
        return;
      }

      const isEmail = inputVal.includes("@");
      if (isEmail) {
        const emailErr = validateEmail(inputVal.toLowerCase(), true, "Email address");
        if (emailErr) {
          setError(emailErr);
          return;
        }
      } else {
        const cleanDigits = inputVal.replace(/\D/g, "");
        if (cleanDigits.length < 10) {
          setError("Please enter a valid 10-digit mobile number or email address.");
          return;
        }
        const last10 = cleanDigits.slice(-10);
        if (!/^[6-9]\d{9}$/.test(last10)) {
          setError("Please enter a valid 10-digit Indian mobile number (starting with 6, 7, 8, or 9).");
          return;
        }
      }

      setIsLoading(true);

      // Login mode - Step 1: Send OTP
      if (authStep === "email") {
        fetch("/api/auth/send-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            identifier: inputVal,
            email: inputVal.includes("@") ? inputVal.toLowerCase() : undefined,
            phone: !inputVal.includes("@") ? inputVal.replace(/\D/g, "").slice(-10) : undefined
          })
        })
          .then(async (res) => {
            const data = await res.json();
            if (!res.ok) {
              if (res.status === 404 || (data.error && data.error.toLowerCase().includes("not registered"))) {
                // Auto pre-fill phone/email into registration state and switch to Register Profile tab
                if (inputVal.includes("@")) {
                  setEmail(inputVal.toLowerCase().trim());
                } else {
                  setPhone(sanitizeIndianPhone(inputVal));
                }
                setMode("register");
                setRole("customer");
                setAuthStep("email");
                throw new Error("This mobile number is not registered yet. Please complete your registration below to proceed.");
              }
              throw new Error(data.error || "Failed to dispatch verification code.");
            }
            return data;
          })
          .then((data) => {
            if (data.success) {
              setAuthStep("otp");
              setSuccessMsg(data.message || "Verification code has been dispatched.");
              setCountdown(30);
            }
          })
          .catch((err) => {
            setError(err.message || "Unable to reach database service.");
          })
          .finally(() => {
            setIsLoading(false);
          });
      } else {
        // Login mode - Step 2: Verify OTP
        fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            identifier: inputVal,
            email: inputVal.includes("@") ? inputVal.toLowerCase() : undefined,
            phone: !inputVal.includes("@") ? inputVal.replace(/\D/g, "").slice(-10) : undefined,
            otp: otp.trim() 
          })
        })
          .then(async (res) => {
            const data = await res.json();
            if (!res.ok) {
              throw new Error(data.error || "Verification failed.");
            }
            return data;
          })
          .then((data) => {
            if (data.success) {
              if (data.role === "admin") {
                localStorage.setItem("ammaseva_admin_token", data.token);
                window.location.href = "/admin";
              } else if (data.role === "caretaker") {
                // Drop any other account's session so the dashboard opens the account that just signed in
                localStorage.removeItem("ammaseva_user_token");
                localStorage.removeItem("ammaseva_user_details");
                localStorage.setItem("ammaseva_caretaker_token", data.token);
                localStorage.setItem("ammaseva_caretaker_details", JSON.stringify(data.caretaker));
                setSuccessMsg(`Welcome, ${data.caretaker?.isMtp ? "MTP Partner" : "Caregiver"} ${data.caretaker?.name || ""}!`);
                const urlParams = new URLSearchParams(window.location.search);
                const redirect = safeRedirect(urlParams.get("redirect"));
                window.location.href = redirect;
              } else if (data.role === "customer") {
                // Drop any other account's session so the dashboard opens the account that just signed in
                localStorage.removeItem("ammaseva_caretaker_token");
                localStorage.removeItem("ammaseva_caretaker_details");
                localStorage.setItem("ammaseva_user_token", data.token);
                localStorage.setItem("ammaseva_user_details", JSON.stringify(data.user));
                const urlParams = new URLSearchParams(window.location.search);
                const redirect = safeRedirect(urlParams.get("redirect"));
                window.location.href = redirect;
              }
            }
          })
          .catch((err) => {
            setError(err.message || "Invalid or expired verification code.");
          })
          .finally(() => {
            setIsLoading(false);
          });
      }
    }
  };

  const handleResendOtp = () => {
    if (countdown > 0 || isLoading) return;
    setError(null);
    setSuccessMsg(null);
    setIsLoading(true);

    if (mode === "register") {
      const cleanPhoneDigits = phone.replace(/\D/g, "").slice(-10);
      fetch("/api/auth/send-registration-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          name: name.trim(),
          email: email.toLowerCase().trim(),
          phone: cleanPhoneDigits,
          role: role === "customer" ? "customer" : "caretaker"
        })
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "Failed to resend code.");
          }
          return data;
        })
        .then((data) => {
          if (data.success) {
            setSuccessMsg(data.message || "A new verification code has been dispatched.");
            setCountdown(30);
            setOtp("");
          }
        })
        .catch((err) => {
          setError(err.message || "Failed to resend verification code.");
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      const inputVal = email.trim();
      fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          identifier: inputVal,
          email: inputVal.includes("@") ? inputVal.toLowerCase() : undefined,
          phone: !inputVal.includes("@") ? inputVal.replace(/\D/g, "").slice(-10) : undefined
        })
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "Failed to resend code.");
          }
          return data;
        })
        .then((data) => {
          if (data.success) {
            setSuccessMsg(data.message || "A new verification code has been dispatched.");
            setCountdown(30);
            setOtp("");
          }
        })
        .catch((err) => {
          setError(err.message || "Failed to resend verification code.");
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  };
  return (
    <SiteLayout>
      {/* ========================================================================= */}
      {/* MODE 1: FULL-WIDTH PREMIUM REGISTRATION (ALIGNED WITH HEADER max-w-7xl)    */}
      {/* ========================================================================= */}      {/* ========================================================================= */}
      {/* MODE 1: CAREGIVER FULL-WIDTH MULTI-COLUMN REGISTRATION (WHEN ROLE IS STAFF) */}
      {/* ========================================================================= */}
      {mode === "register" && role === "caretaker" ? (
        <div className="w-full min-h-[calc(100vh-76px)] bg-gradient-to-b from-slate-50 via-amber-50/15 to-slate-100/80 relative overflow-hidden py-4 sm:py-6 flex items-center">
          
          {/* Ambient Glowing Background Orbs */}
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#c9a24c]/10 blur-[130px] pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-indigo-500/10 blur-[140px] pointer-events-none" />

          {/* Main Container */}
          <div className="mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8 xl:px-12 relative z-10 w-full">
            <div className="w-full rounded-2xl sm:rounded-3xl border border-slate-200/90 bg-white/95 backdrop-blur-2xl p-4 sm:p-6 lg:p-7 shadow-xl shadow-slate-200/60 text-left transition-all duration-300 animate-in fade-in">
              
              {/* Brand Pill */}
              <div className="flex justify-center mb-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gold/10 border border-gold/30 text-[10.5px] font-extrabold text-[#8c6b16] tracking-wide uppercase shadow-xs">
                  <Sparkles className="h-3 w-3 text-gold" /> Amma Seva Certified Caregiver Network
                </span>
              </div>

              {/* Top Switcher Tabs: Sign In vs Register Profile */}
              <div className="grid grid-cols-2 p-1 bg-slate-100/90 rounded-xl mb-3 border border-slate-200/80 max-w-sm mx-auto shadow-inner">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setAuthStep("email");
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className="py-1.5 text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 text-slate-500 hover:text-slate-900"
                >
                  <Lock className="h-3 w-3" /> Sign In (OTP)
                </button>
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="py-1.5 text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 bg-[#1e2a5a] text-white shadow-sm"
                >
                  <User className="h-3 w-3 text-gold" /> Register Profile
                </button>
              </div>

              {/* Header */}
              <div className="mb-3 text-center">
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#1e2a5a] font-display">
                  Register as Certified Caregiver / Nurse
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 leading-relaxed font-medium max-w-2xl mx-auto">
                  Join Hyderabad's most trusted home healthcare network. Direct duty shifts, transparent weekly payouts, and continuous clinical support.
                </p>
              </div>

              {/* Role Selectors Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100/90 rounded-xl mb-4 border border-slate-200/80 max-w-sm mx-auto">
                <button
                  type="button"
                  onClick={() => {
                    setRole("customer");
                    setError(null);
                  }}
                  className="py-1.5 px-3 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 text-slate-500 hover:text-slate-800"
                >
                  <Heart className="h-3.5 w-3.5 text-rose-500" /> Customer / Patient
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRole("caretaker");
                    setError(null);
                  }}
                  className="py-1.5 px-3 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 bg-white text-[#1e2a5a] shadow-sm border border-slate-200/90 font-extrabold ring-1 ring-gold/30"
                >
                  <Briefcase className="h-3.5 w-3.5 text-gold" /> Caregiver / Staff
                </button>
              </div>

              {/* Success and Error alerts */}
              {error && (
                <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50/90 p-2.5 text-rose-800 text-xs flex gap-2 items-center animate-in fade-in max-w-3xl mx-auto">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
                  <span className="font-semibold">{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50/90 p-2.5 text-emerald-900 text-xs flex gap-2 items-center animate-in fade-in max-w-3xl mx-auto">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="font-semibold">{successMsg}</span>
                </div>
              )}

              {/* Caregiver Registration Form / OTP Step */}
              {authStep === "otp" ? (
                <div className="max-w-md mx-auto py-6 sm:py-8 text-center animate-in fade-in">
                  <div className="h-14 w-14 rounded-2xl bg-amber-500/10 border border-[#c9a24c]/30 flex items-center justify-center text-[#c9a24c] mx-auto mb-3.5 shadow-sm">
                    <ShieldCheck className="h-7 w-7 text-[#c9a24c]" />
                  </div>
                  <h3 className="text-xl font-black text-[#1e2a5a] font-display">
                    Verify Mobile &amp; Submit Application
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 font-medium">
                    We sent a 6-digit verification code to <span className="font-mono font-bold text-[#1e2a5a]">+91 {phone}</span>
                    {email ? <> and <span className="font-semibold text-[#1e2a5a]">{email}</span></> : null}.
                  </p>

                  <form onSubmit={handleSubmit} className="mt-5 space-y-3.5 text-left">
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1.5 text-center">
                        Enter 6-Digit Verification Code (OTP)
                      </label>
                      <div className="relative max-w-xs mx-auto">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gold" />
                        <input
                          type="text"
                          autoFocus
                          required
                          maxLength={6}
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                          placeholder="• • • • • •"
                          className="w-full pl-10 pr-4 py-2.5 text-center text-lg font-mono font-extrabold tracking-[0.35em] rounded-xl border-2 border-gold/40 bg-white outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 text-[#1e2a5a] shadow-inner"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-0.5 px-2 max-w-xs mx-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthStep("email");
                          setOtp("");
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className="text-gold font-bold hover:underline cursor-pointer text-xs"
                      >
                        ← Edit Details
                      </button>
                      <button
                        type="button"
                        disabled={countdown > 0 || isLoading}
                        onClick={handleResendOtp}
                        className={`font-bold hover:underline flex items-center gap-1 cursor-pointer text-xs ${
                          countdown > 0 ? "text-slate-400 cursor-not-allowed" : "text-[#1e2a5a]"
                        }`}
                      >
                        {isLoading && <RefreshCw className="h-3 w-3 animate-spin" />}
                        {countdown > 0 ? `Resend Code (${countdown}s)` : "Resend OTP"}
                      </button>
                    </div>

                    <div className="max-w-xs mx-auto pt-1">
                      <button
                        type="submit"
                        disabled={isLoading || otp.trim().length < 6}
                        className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-md ${
                          isLoading || otp.trim().length < 6
                            ? "bg-slate-300 text-slate-500 cursor-not-allowed shadow-none"
                            : "bg-gradient-to-r from-[#1e2a5a] via-[#2a3a78] to-[#1e2a5a] hover:from-[#141d3e] hover:to-[#223068] text-white shadow-[#1e2a5a]/20 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                        }`}
                      >
                        {isLoading ? (
                          <>
                            <RefreshCw className="h-3.5 w-3.5 animate-spin text-gold" />
                            <span>Verifying OTP &amp; Submitting...</span>
                          </>
                        ) : (
                          <>
                            <span>Verify OTP &amp; Submit Application</span>
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          </>
                        )}
                      </button>
                      {isLoading && (
                        <p className="text-center text-[11px] font-semibold text-slate-500">
                          Uploading your documents securely — this can take up to a minute on a slow network. Please keep this page open.
                        </p>
                      )}
                    </div>
                  </form>
                </div>
              ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <RegistrationStepper
                  steps={STAFF_STEPS}
                  current={regStep}
                  onStepClick={goToStaffStep}
                  draftSavedAt={draftSavedAt}
                  onClearDraft={clearStaffDraft}
                />
                <div className="space-y-3">

                  {/* STEP 1: Personal details */}
                  <div className={regStep === 0 ? "space-y-3" : "hidden"}>
                  {/* Referral Code Banner */}
                  {isReferralLocked ? (
                    <div className="bg-gradient-to-r from-[#1e2a5a] via-[#24356e] to-[#1e2a5a] border border-[#c9a24c]/40 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm text-white">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-gold/20 border border-gold/40 flex items-center justify-center text-gold shrink-0 font-bold">
                          <Gift className="h-4 w-4 text-gold" />
                        </div>
                        <div>
                          <div className="text-[9.5px] font-extrabold text-[#edd392] uppercase tracking-wider">
                            Invited by Care Partner
                          </div>
                          <div className="text-xs sm:text-sm font-black font-mono tracking-widest text-white">
                            {referredBy}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-emerald-300 bg-white/10 px-2.5 py-1 rounded-full border border-emerald-400/30 flex items-center gap-1 backdrop-blur-xs self-start sm:self-auto">
                        <Check className="h-3.5 w-3.5 text-emerald-400" /> Referral Code Applied (Locked)
                      </span>
                    </div>
                  ) : (
                    <div className="bg-slate-50/90 rounded-xl p-2.5 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#1e2a5a] flex items-center gap-1.5 shrink-0">
                        <Gift className="h-3.5 w-3.5 text-[#c9a24c]" /> Have a Partner Referral Code? (Optional)
                      </label>
                      <input
                        type="text"
                        value={referredBy}
                        onChange={(e) => setReferredBy(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                        placeholder="e.g. PRIYA3210"
                        className="w-full sm:w-52 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono font-bold text-[#1e2a5a] outline-none focus:ring-2 focus:ring-[#c9a24c]/30 focus:border-[#c9a24c] uppercase tracking-wider"
                      />
                    </div>
                  )}

                  {/* Professional Category Selection: Nurse vs Caregiver */}
                  <div className="bg-gradient-to-r from-blue-50/80 via-slate-50 to-amber-50/80 border border-slate-200/90 rounded-2xl p-3.5 mb-3 shadow-xs">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#1e2a5a] flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-[#c9a24c]" />
                        Select Staff Role Category <span className="text-rose-500">*</span>
                      </label>
                      <span className="text-[10px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                        Official ID Prefix
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {/* Option 1: Registered Nurse */}
                      <button
                        type="button"
                        onClick={() => {
                          setStaffCategory("NUR");
                          if (!designation || designation.includes("Caregiver") || designation.includes("Specialist")) {
                            setDesignation("Registered GNM Staff Nurse");
                          }
                        }}
                        className={`text-left p-3 rounded-xl border transition-all flex items-start gap-3 relative cursor-pointer ${
                          staffCategory === "NUR"
                            ? "border-blue-600 bg-white ring-2 ring-blue-500/20 shadow-sm"
                            : "border-slate-200 bg-white/70 hover:bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          staffCategory === "NUR" ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-600"
                        }`}>
                          <span className="text-base">🩺</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-bold text-[#091438]">Registered Nurse</p>
                            <span className="text-[9px] font-mono font-extrabold bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">
                              AS/NS/2026/xxxxx
                            </span>
                          </div>
                          <p className="text-[10.5px] text-slate-500 mt-0.5 leading-tight">
                            Hospital-grade nursing, GNM/B.Sc, vitals, post-op, ICU support & injections.
                          </p>
                        </div>
                        {staffCategory === "NUR" && (
                          <div className="w-2 h-2 rounded-full bg-blue-600 absolute top-2.5 right-2.5" />
                        )}
                      </button>

                      {/* Option 2: Certified Caregiver */}
                      <button
                        type="button"
                        onClick={() => {
                          setStaffCategory("CGV");
                          if (!designation || designation.includes("Nurse")) {
                            setDesignation("Elderly Care Specialist");
                          }
                        }}
                        className={`text-left p-3 rounded-xl border transition-all flex items-start gap-3 relative cursor-pointer ${
                          staffCategory === "CGV"
                            ? "border-amber-600 bg-white ring-2 ring-amber-500/20 shadow-sm"
                            : "border-slate-200 bg-white/70 hover:bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          staffCategory === "CGV" ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-600"
                        }`}>
                          <span className="text-base">🤲</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-bold text-[#091438]">Caregiver / Attendant</p>
                            <span className="text-[9px] font-mono font-extrabold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                              AS/CG/2026/xxxxx
                            </span>
                          </div>
                          <p className="text-[10.5px] text-slate-500 mt-0.5 leading-tight">
                            Compassionate eldercare, mother & newborn care, bedside recovery & mobility.
                          </p>
                        </div>
                        {staffCategory === "CGV" && (
                          <div className="w-2 h-2 rounded-full bg-amber-600 absolute top-2.5 right-2.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Section 1: Basic & Professional Details (3 Columns on Desktop) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 mb-1">
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(sanitizeName(e.target.value))}
                        placeholder="e.g. Priya Sharma"
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/20 text-[#1e2a5a] font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 mb-1">
                        Official Designation <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value)}
                        placeholder={staffCategory === "NUR" ? "e.g. Registered GNM Staff Nurse" : "e.g. Elderly Care Specialist"}
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/20 text-[#1e2a5a] font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 mb-1">
                        Phone Number <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <div className="absolute left-2.5 flex items-center gap-1 text-[11px] font-bold text-slate-600 border-r border-slate-200 pr-1.5 pointer-events-none">
                          <span>🇮🇳</span>
                          <span>+91</span>
                        </div>
                        <input
                          type="tel"
                          inputMode="numeric"
                          required
                          maxLength={10}
                          value={phone}
                          onChange={(e) => setPhone(sanitizeIndianPhone(e.target.value))}
                          placeholder="10-digit mobile"
                          className="w-full pl-14 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/20 text-[#1e2a5a] font-mono font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600">
                          Email Address <span className="text-rose-500">*</span>
                        </label>
                        {email && validateEmail(email, false, "Email") && (
                          <span className="text-[9.5px] text-rose-500 font-bold">Invalid</span>
                        )}
                      </div>
                      <input
                        type="text"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                        placeholder="staff@ammaseva.in"
                        className={`w-full px-3 py-2 text-xs sm:text-sm rounded-xl border outline-none focus:bg-white transition-all text-[#1e2a5a] font-medium ${
                          email && validateEmail(email, false, "Email")
                            ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
                            : "border-slate-200 bg-slate-50/60 focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/20"
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 mb-1">
                        Specialty Domain <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={specialty}
                        onChange={(e) => setSpecialty(e.target.value)}
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/20 text-[#1e2a5a] font-medium cursor-pointer"
                      >
                        {servicesList.length > 0 ? (
                          servicesList.map((s) => (
                            <option key={s.title} value={s.title}>
                              {s.title}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="Elderly Care">Elderly Care</option>
                            <option value="Mother & Baby Care">Mother & Baby Care</option>
                            <option value="Home Nursing Services">Home Nursing Services</option>
                            <option value="ICU/Home Recovery Support">ICU/Home Recovery Support</option>
                          </>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 mb-1">
                        Total Experience <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={experience}
                        onChange={(e) => setExperience(e.target.value)}
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/20 text-[#1e2a5a] font-medium cursor-pointer"
                      >
                        <option value="1">1-2 years experience</option>
                        <option value="3">3-5 years experience</option>
                        <option value="6">6-9 years experience</option>
                        <option value="10">10+ years experience</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 mb-1">
                        Available Shift Timings <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={availableTimings}
                        onChange={(e) => setAvailableTimings(e.target.value)}
                        placeholder="e.g. 12hr Day Shift / 24hr Live-in"
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/20 text-[#1e2a5a]"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 mb-1">
                        Preferred Localities / Areas <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={workingLocations}
                        onChange={(e) => setWorkingLocations(e.target.value)}
                        placeholder="e.g. Banjara Hills, Jubilee Hills, Gachibowli, Kukatpally, Madhapur"
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/20 text-[#1e2a5a]"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 mb-1">
                        Experience &amp; Skills Summary <span className="text-rose-500">*</span>
                      </label>
                      <textarea
                        required
                        value={experienceDetails}
                        onChange={(e) => setExperienceDetails(e.target.value)}
                        placeholder="Brief summary of previous hospital postings, eldercare, injection/IV expertise, patient mobility support..."
                        rows={2}
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/20 text-[#1e2a5a] resize-none"
                      />
                    </div>
                  </div>

                  </div>

                  {/* STEP 2: Address & work */}
                  <div className={regStep === 1 ? "space-y-3" : "hidden"}>
                  {/* Section 2: Location & GPS Geolocation */}
                  <div className="rounded-xl border border-slate-200/80 p-3 sm:p-3.5 bg-slate-50/70 space-y-2.5">
                    <div className="text-xs font-bold text-[#1e2a5a] uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200/60 pb-1.5">
                      <MapPin className="h-3.5 w-3.5 text-gold" /> Address &amp; GPS Location Pin
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10.5px] font-bold text-slate-600 uppercase mb-1">State <span className="text-rose-500">*</span></label>
                        <select
                          required
                          value={stateName}
                          onChange={(e) => setStateName(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white outline-none focus:border-[#c9a24c] font-medium"
                        >
                          <option value="">Select State</option>
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10.5px] font-bold text-slate-600 uppercase mb-1">City <span className="text-rose-500">*</span></label>
                        <input
                          type="text"
                          required
                          value={cityName}
                          onChange={(e) => setCityName(e.target.value)}
                          placeholder="e.g. Hyderabad"
                          className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white outline-none focus:border-[#c9a24c] font-medium"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (!navigator.geolocation) {
                            alert("Geolocation is not supported by your browser");
                            return;
                          }
                          setIsFetchingLocation(true);
                          navigator.geolocation.getCurrentPosition(
                            (position) => {
                              const lat = position.coords.latitude;
                              const lng = position.coords.longitude;
                              setGoogleMapLocation(`https://www.google.com/maps?q=${lat},${lng}`);
                              setIsFetchingLocation(false);
                            },
                            () => {
                              alert("Failed to fetch location. Please ensure location permissions are enabled.");
                              setIsFetchingLocation(false);
                            }
                          );
                        }}
                        disabled={isFetchingLocation}
                        className="w-full sm:w-auto px-3 py-1.5 bg-[#1e2a5a] hover:bg-[#141d3e] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer shadow-xs transition-all"
                      >
                        <MapPin className="h-3 w-3 text-gold" />
                        {isFetchingLocation ? "Detecting GPS..." : "Auto-Detect GPS Location"}
                      </button>
                      {googleMapLocation ? (
                        <span className="text-xs text-emerald-700 font-bold flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                          <Check className="h-3.5 w-3.5 text-emerald-600" /> Coordinates Saved Successfully
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-medium">
                          Click to tag your exact duty starting coordinates
                        </span>
                      )}
                    </div>
                  </div>

                  </div>

                  {/* STEP 3: Appointment letter (auto-filled, print, sign, upload next) */}
                  {regStep === 2 && (
                    <AppointmentLetterStep
                      role={staffCategory === "NUR" ? "nurse" : "caregiver"}
                      name={name}
                      phone={phone}
                      email={email}
                      referenceNo={referenceNo}
                      onReference={setReferenceNo}
                    />
                  )}

                  {/* STEP 4: Documents (+ signed letter) */}
                  <div className={regStep === 3 ? "space-y-3" : "hidden"}>
                  <SignedLetterTile
                    file={signedLetterFile}
                    onPick={(e) => handleFileChange(e, setSignedLetterFile)}
                    onRemove={() => setSignedLetterFile("")}
                  />
                  {/* Section 3: KYC Verification Upload Tiles (4 Columns on Desktop) */}
                  <div className="rounded-xl border border-slate-200/80 p-3 sm:p-3.5 bg-slate-50/70 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-1.5">
                      <div className="text-xs font-bold text-[#1e2a5a] uppercase tracking-wider flex items-center gap-1.5">
                        <Award className="h-3.5 w-3.5 text-gold" /> Required KYC Verification Documents
                      </div>
                      <span className="text-[11px] text-slate-400 font-medium">PDF / Image</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {/* 1: Passport Photo (Official ID Card) */}
                      <div className={`rounded-xl border p-2.5 transition-all flex flex-col justify-between gap-2 ${
                        profilePhotoFile ? "bg-amber-50/60 border-[#c9a24c] ring-1 ring-[#c9a24c]/40" : "bg-white border-slate-200 hover:border-slate-300"
                      }`}>
                        <div className="flex items-center gap-2 min-w-0">
                          {profilePhotoFile ? (
                            <img src={profilePhotoFile} alt="Profile" className="h-9 w-9 rounded-lg object-cover border border-[#c9a24c] shrink-0" />
                          ) : (
                            <div className="h-9 w-9 rounded-lg bg-amber-50 text-[#c9a24c] flex items-center justify-center shrink-0 border border-amber-200">
                              <Camera className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-800 truncate flex items-center gap-1">
                              <span>Photo (ID Card)</span>
                              <span className="text-rose-500">*</span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {profilePhotoFile ? <span className="text-emerald-700 font-bold">✓ Attached for ID Card</span> : "Formal badge portrait"}
                            </div>
                          </div>
                        </div>
                        <label className="text-[11px] font-bold text-[#1e2a5a] hover:text-[#c9a24c] bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer text-center border border-slate-200 w-full">
                          <span>{profilePhotoFile ? "Change Photo" : "Upload ID Photo"}</span>
                          <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, setProfilePhotoFile)} className="hidden" />
                        </label>
                      </div>

                      {/* 2: Aadhaar Card */}
                      <div className={`rounded-xl border p-2.5 transition-all flex flex-col justify-between gap-2 ${
                        aadhaarFile ? "bg-emerald-50/60 border-emerald-300 ring-1 ring-emerald-200" : "bg-white border-slate-200 hover:border-slate-300"
                      }`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                            aadhaarFile ? "bg-emerald-100 text-emerald-700" : "bg-amber-50 text-amber-700"
                          }`}>
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-800 truncate">Aadhaar Card <span className="text-rose-500">*</span></div>
                            <div className="text-[10px] text-slate-400">
                              {aadhaarFile ? <span className="text-emerald-700 font-bold">✓ Attached</span> : "Front & Back ID"}
                            </div>
                          </div>
                        </div>
                        <label className="text-[11px] font-bold text-[#1e2a5a] hover:text-[#c9a24c] bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer text-center border border-slate-200 w-full">
                          <span>{aadhaarFile ? "Change Aadhaar" : "Upload Aadhaar"}</span>
                          <input type="file" accept="image/*,application/pdf" onChange={(e) => handleFileChange(e, setAadhaarFile)} className="hidden" />
                        </label>
                      </div>

                      {/* 3: PAN Card */}
                      <div className={`rounded-xl border p-2.5 transition-all flex flex-col justify-between gap-2 ${
                        panFile ? "bg-emerald-50/60 border-emerald-300 ring-1 ring-emerald-200" : "bg-white border-slate-200 hover:border-slate-300"
                      }`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                            panFile ? "bg-emerald-100 text-emerald-700" : "bg-sky-50 text-sky-700"
                          }`}>
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-800 truncate">PAN Card {staffCategory === "NUR" ? <span className="text-rose-500">*</span> : <span className="font-medium text-slate-400">(Optional)</span>}</div>
                            <div className="text-[10px] text-slate-400">
                              {panFile ? <span className="text-emerald-700 font-bold">✓ Attached</span> : "Tax / Payout ID"}
                            </div>
                          </div>
                        </div>
                        <label className="text-[11px] font-bold text-[#1e2a5a] hover:text-[#c9a24c] bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer text-center border border-slate-200 w-full">
                          <span>{panFile ? "Change PAN" : "Upload PAN"}</span>
                          <input type="file" accept="image/*,application/pdf" onChange={(e) => handleFileChange(e, setPanFile)} className="hidden" />
                        </label>
                      </div>

                      {/* 4: Qualification Certificate */}
                      <div className={`rounded-xl border p-2.5 transition-all flex flex-col justify-between gap-2 ${
                        certificateFile ? "bg-emerald-50/60 border-emerald-300 ring-1 ring-emerald-200" : "bg-white border-slate-200 hover:border-slate-300"
                      }`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                            certificateFile ? "bg-emerald-100 text-emerald-700" : "bg-purple-50 text-purple-700"
                          }`}>
                            <Award className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-800 truncate">Qualification {staffCategory === "NUR" ? <span className="text-rose-500">*</span> : <span className="font-medium text-slate-400">(Optional)</span>}</div>
                            <div className="text-[10px] text-slate-400">
                              {certificateFile ? <span className="text-emerald-700 font-bold">✓ Attached</span> : "Nursing / Cert"}
                            </div>
                          </div>
                        </div>
                        <label className="text-[11px] font-bold text-[#1e2a5a] hover:text-[#c9a24c] bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer text-center border border-slate-200 w-full">
                          <span>{certificateFile ? "Change Cert" : "Upload Cert"}</span>
                          <input type="file" accept="image/*,application/pdf" onChange={(e) => handleFileChange(e, setCertificateFile)} className="hidden" />
                        </label>
                      </div>

                      {/* 5: Police Verification Certificate */}
                      <div className={`rounded-xl border p-2.5 transition-all flex flex-col justify-between gap-2 ${
                        policeVerificationFile ? "bg-emerald-50/60 border-emerald-300 ring-1 ring-emerald-200" : "bg-white border-slate-200 hover:border-slate-300"
                      }`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                            policeVerificationFile ? "bg-emerald-100 text-emerald-700" : "bg-indigo-50 text-indigo-700"
                          }`}>
                            <ShieldCheck className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-800 truncate">Police Verification <span className="text-rose-500">*</span></div>
                            <div className="text-[10px] text-slate-400">
                              {policeVerificationFile ? <span className="text-emerald-700 font-bold">✓ Attached</span> : "Police certificate"}
                            </div>
                          </div>
                        </div>
                        <label className="text-[11px] font-bold text-[#1e2a5a] hover:text-[#c9a24c] bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer text-center border border-slate-200 w-full">
                          <span>{policeVerificationFile ? "Change Certificate" : "Upload Certificate"}</span>
                          <input type="file" accept="image/*,application/pdf" onChange={(e) => handleFileChange(e, setPoliceVerificationFile)} className="hidden" />
                        </label>
                      </div>

                      {/* 6: Experience Certificate (nurses) */}
                      {staffCategory === "NUR" && (
                        <div className={`rounded-xl border p-2.5 transition-all flex flex-col justify-between gap-2 ${
                          experienceCertificateFile ? "bg-emerald-50/60 border-emerald-300 ring-1 ring-emerald-200" : "bg-white border-slate-200 hover:border-slate-300"
                        }`}>
                          <div className="flex items-center gap-2 min-w-0">
                            <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                              experienceCertificateFile ? "bg-emerald-100 text-emerald-700" : "bg-rose-50 text-rose-700"
                            }`}>
                              <Briefcase className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-slate-800 truncate">Experience <span className="text-rose-500">*</span></div>
                              <div className="text-[10px] text-slate-400">
                                {experienceCertificateFile ? <span className="text-emerald-700 font-bold">✓ Attached</span> : "Experience certificate"}
                              </div>
                            </div>
                          </div>
                          <label className="text-[11px] font-bold text-[#1e2a5a] hover:text-[#c9a24c] bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer text-center border border-slate-200 w-full">
                            <span>{experienceCertificateFile ? "Change Certificate" : "Upload Certificate"}</span>
                            <input type="file" accept="image/*,application/pdf" onChange={(e) => handleFileChange(e, setExperienceCertificateFile)} className="hidden" />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>

                  </div>

                </div>

                {/* Terms + submit: last step only */}
                <div className={regStep === 3 ? "space-y-3.5" : "hidden"}>
                {/* Terms Checkbox (Nurse, Caregiver & MTP Terms & Conditions, managed by admin) */}
                <div className="max-w-xl mx-auto pt-1">
                  <StaffTermsAgreement checked={agreeTerms} onChange={setAgreeTerms} />
                </div>

                {/* Submit CTA Button */}
                <div className="max-w-xs mx-auto pt-1">
                  <button
                    type="submit"
                    disabled={isLoading || !agreeTerms}
                    className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-md ${
                      isLoading || !agreeTerms
                        ? "bg-slate-300 text-slate-500 cursor-not-allowed shadow-none"
                        : "bg-gradient-to-r from-[#1e2a5a] via-[#2a3a78] to-[#1e2a5a] hover:from-[#141d3e] hover:to-[#223068] text-white shadow-[#1e2a5a]/20 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                    }`}
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-gold" />
                        <span>Sending Verification Code...</span>
                      </>
                    ) : (
                      <>
                        <span>Proceed to Verification Code</span>
                        <ArrowRight className="h-3.5 w-3.5 text-gold" />
                      </>
                    )}
                  </button>
                </div>
                </div>

                {/* Step navigation */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  {regStep > 0 ? (
                    <button
                      type="button"
                      onClick={() => goToStaffStep(regStep - 1)}
                      className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
                    >
                      ← Back
                    </button>
                  ) : <span />}
                  {regStep < 3 && (
                    <button
                      type="button"
                      onClick={goNextStaffStep}
                      disabled={isLoading}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1e2a5a] via-[#2a3a78] to-[#1e2a5a] px-7 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-md shadow-[#1e2a5a]/20 transition hover:-translate-y-0.5 hover:shadow-lg cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                    >
                      {isLoading && regStep === 0 ? "Checking…" : ["Next: Address & Work", "Next: Appointment Letter", "Next: Upload Documents"][regStep]} <span className="text-[#f4d793]">→</span>
                    </button>
                  )}
                </div>
              </form>
              )}

              {/* Bottom Swapper & Trust badges */}
              <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 w-full text-center flex flex-col items-center justify-center text-xs">
                <p className="w-full text-center text-slate-600 font-medium flex items-center justify-center gap-1.5">
                  <span>Already have an account?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setAuthStep("email");
                      setError(null);
                      setSuccessMsg(null);
                    }}
                    className="text-[#1e2a5a] font-extrabold hover:text-gold hover:underline cursor-pointer"
                  >
                    Sign in here
                  </button>
                </p>

                <div className="pt-0.5 flex flex-wrap items-center justify-center gap-2.5 text-[10.5px] text-slate-400 font-medium w-full">
                  <span className="flex items-center gap-1 text-slate-500">
                    <ShieldCheck className="h-3 w-3 text-emerald-600" /> 256-Bit SSL Encrypted
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-slate-500">
                    <Lock className="h-3 w-3 text-gold" /> Instant Verification
                  </span>
                  <span>•</span>
                  <Link to="/mtp" className="text-gold font-bold hover:underline flex items-center gap-1">
                    <Car className="h-3 w-3" /> Join MTP Partner →
                  </Link>
                </div>
              </div>

            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* MODE 2: UNIFIED SPLIT CARD (ZERO MIDDLE GAP, SEAMLESS LEFT-RIGHT ALIGN)   */
        /* ========================================================================= */
        <div className="w-full min-h-[calc(100vh-76px)] bg-gradient-to-b from-slate-50 via-amber-50/15 to-slate-100/80 relative overflow-hidden py-4 sm:py-6 flex items-center justify-center px-3 sm:px-6 lg:px-8">
          
          {/* Ambient Glowing Background Orbs */}
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#c9a24c]/10 blur-[130px] pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-indigo-500/10 blur-[140px] pointer-events-none" />
          
          {/* Unified Seamless Dual-Panel Card */}
          <div className="w-full max-w-[1080px] bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xl shadow-slate-200/70 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch relative z-10 animate-in fade-in">
            
            {/* Left Column: Luxury Sapphire & Gold Brand Showcase Panel (5 of 12) */}
            <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-[#060a16] via-[#0e172e] to-[#1a274e] relative flex-col justify-between p-6 xl:p-7 overflow-hidden text-left border-r border-slate-800/80">
              {/* Glowing ambient decorative meshes */}
              <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-gold/15 blur-[100px] pointer-events-none" />
              <div className="absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-indigo-500/20 blur-[110px] pointer-events-none" />

              {/* Top Brand Tag */}
              <div className="relative z-10 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-gold/30 bg-gold/10 text-[10.5px] text-[#edd392] font-extrabold tracking-wider uppercase backdrop-blur-md shadow-xs">
                  <Sparkles className="h-3 w-3 text-gold" /> Hyderabad's Premier Care Network
                </span>
              </div>

              {/* Center Main Copy */}
              <div className="relative z-10 space-y-3.5 my-auto max-w-sm">
                <h1 className="text-2xl xl:text-[26px] font-extrabold font-display leading-[1.2] text-white tracking-tight">
                  {mode === "register" ? (
                    <>
                      Compassionate Care,{" "}
                      <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#edd392] via-[#c9a24c] to-[#f5e6be] drop-shadow-sm">
                        With a Mother's Touch
                      </span>
                    </>
                  ) : (
                    <>
                      Welcome Back to{" "}
                      <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#edd392] via-[#c9a24c] to-[#f5e6be] drop-shadow-sm">
                        Amma Seva Health
                      </span>
                    </>
                  )}
                </h1>
                
                <p className="text-[11.5px] xl:text-xs text-slate-300 leading-relaxed font-sans font-medium">
                  {mode === "register" 
                    ? "Create your family account in seconds to schedule verified nurses, certified elderly attendants, newborn care, and post-surgery home recovery."
                    : "Access your personalized health dashboard, track active caregiver shifts, download GST receipts, and manage clinical care plans effortlessly."}
                </p>

                {/* 3 Luxury Glassmorphic Feature Highlights */}
                <div className="space-y-2 pt-1">
                  <div className="p-2.5 rounded-xl bg-white/[0.06] border border-white/10 backdrop-blur-md flex items-center gap-2.5 hover:bg-white/[0.09] transition-all group">
                    <div className="h-7 w-7 rounded-lg bg-gold/20 flex items-center justify-center text-gold shrink-0 border border-gold/30 group-hover:scale-105 transition-transform">
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </div>
                    <div className="text-xs">
                      <span className="block font-bold text-white text-[11.5px]">100% Police &amp; Aadhaar Verified</span>
                      <span className="text-slate-300 text-[10px]">Rigorous 3-tier background checks for every professional.</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/[0.06] border border-white/10 backdrop-blur-md flex items-center gap-2.5 hover:bg-white/[0.09] transition-all group">
                    <div className="h-7 w-7 rounded-lg bg-indigo-500/20 flex items-center justify-center text-indigo-300 shrink-0 border border-indigo-500/30 group-hover:scale-105 transition-transform">
                      <Clock className="h-3.5 w-3.5 text-indigo-300" />
                    </div>
                    <div className="text-xs">
                      <span className="block font-bold text-white text-[11.5px]">60-Min Emergency Response</span>
                      <span className="text-slate-300 text-[10px]">Rapid deployment across all Hyderabad localities.</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/[0.06] border border-white/10 backdrop-blur-md flex items-center gap-2.5 hover:bg-white/[0.09] transition-all group">
                    <div className="h-7 w-7 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-300 shrink-0 border border-amber-500/30 group-hover:scale-105 transition-transform">
                      <Heart className="h-3.5 w-3.5 text-amber-300 fill-amber-300/20" />
                    </div>
                    <div className="text-xs">
                      <span className="block font-bold text-white text-[11.5px]">Dedicated Care Manager</span>
                      <span className="text-slate-300 text-[10px]">Direct WhatsApp coordinator for patient vitals tracking.</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Live Activity Pill */}
              <div className="relative z-10 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <div className="flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span className="font-bold text-white text-[10.5px]">Live Care Desk Active</span>
                </div>
                <div className="flex items-center gap-1 text-gold font-bold text-[10.5px] bg-white/5 py-0.5 px-2 rounded-full border border-white/10 backdrop-blur-xs">
                  <Star className="h-3 w-3 fill-gold text-gold" />
                  <span>4.9 / 5</span>
                  <span className="text-slate-400 font-normal">(5k+ Families)</span>
                </div>
              </div>
            </div>

            {/* Right Column: Auth Card Container (7 of 12) */}
            <div className="lg:col-span-7 bg-white/95 backdrop-blur-2xl p-4 sm:p-6 lg:p-7 flex flex-col justify-center text-left">
              
              {/* Top Switcher Tabs: Sign In vs Register Profile */}
              <div className="grid grid-cols-2 p-1 bg-slate-100/90 rounded-xl mb-3 border border-slate-200/80 shadow-inner">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setAuthStep("email");
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className={`py-1.5 px-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    mode === "login"
                      ? "bg-[#1e2a5a] text-white shadow-sm scale-[1.01]"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Lock className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${mode === "login" ? "text-gold" : "text-slate-400"}`} />
                  <span>Sign In (OTP)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className={`py-1.5 px-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    mode === "register"
                      ? "bg-[#1e2a5a] text-white shadow-sm scale-[1.01]"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <User className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${mode === "register" ? "text-gold" : "text-slate-400"}`} />
                  <span>Register Profile</span>
                </button>
              </div>

              {/* In Register Mode: Role Switcher Tabs */}
              {mode === "register" && (
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100/90 rounded-xl mb-3 border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => {
                      setRole("customer");
                      setError(null);
                    }}
                    className={`py-1.5 px-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      role === "customer"
                        ? "bg-white text-[#1e2a5a] shadow-sm border border-slate-200/90 font-extrabold ring-1 ring-gold/25"
                        : "text-slate-500 hover:text-slate-800 hover:bg-white/50"
                    }`}
                  >
                    <Heart className={`h-3 w-3 ${role === "customer" ? "text-rose-500 fill-rose-500/20" : "text-slate-400"}`} />
                    <span>Customer / Patient</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRole("caretaker");
                      setError(null);
                    }}
                    className={`py-1.5 px-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      role === "caretaker"
                        ? "bg-white text-[#1e2a5a] shadow-sm border border-slate-200/90 font-extrabold ring-1 ring-gold/25"
                        : "text-slate-500 hover:text-slate-800 hover:bg-white/50"
                    }`}
                  >
                    <Briefcase className={`h-3 w-3 ${role === "caretaker" ? "text-gold" : "text-slate-400"}`} />
                    <span>Caregiver / Staff</span>
                  </button>
                </div>
              )}

              {/* Form Headers */}
              <div className="mb-3 text-center">
                {mode === "register" ? (
                  authStep === "email" ? (
                    <>
                      <h2 className="text-lg sm:text-xl font-extrabold text-[#1e2a5a] font-display">
                        Create Patient &amp; Family Account
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 font-medium">
                        Register in seconds to book verified attendants, home nursing, and recovery care.
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="text-lg sm:text-xl font-extrabold text-[#1e2a5a] font-display">
                        Verify Your Mobile &amp; Email
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 font-medium">
                        We sent a 6-digit verification code to <span className="font-mono font-bold text-[#1e2a5a]">+91 {phone}</span> and <span className="font-semibold text-[#1e2a5a]">{email}</span>
                      </p>
                    </>
                  )
                ) : (
                  <>
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#1e2a5a] font-display">
                      {authStep === "email" ? "Welcome Back to Amma Seva" : "Enter Verification Code"}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 font-medium">
                      {authStep === "email" 
                        ? "Enter your registered mobile number or email to receive an instant secure OTP." 
                        : `We sent a 6-digit verification code to ${email}`}
                    </p>
                  </>
                )}
              </div>

              {/* Success and Error alerts */}
              {error && (
                <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50/90 p-2.5 text-rose-800 text-xs flex gap-2 items-center animate-in fade-in">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
                  <span className="font-semibold">{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50/90 p-2.5 text-emerald-900 text-xs flex gap-2 items-center animate-in fade-in">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="font-semibold">{successMsg}</span>
                </div>
              )}

              {/* --- REGISTER FORM (CUSTOMER) --- */}
              {mode === "register" ? (
                authStep === "email" ? (
                  <form onSubmit={handleSubmit} className="space-y-2.5 sm:space-y-3">
                    <div>
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative group">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 rounded-md bg-slate-100 flex items-center justify-center text-slate-400 group-focus-within:bg-gold/15 group-focus-within:text-[#8c6b16] transition-colors">
                          <User className="h-3 w-3" />
                        </div>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(sanitizeName(e.target.value))}
                          placeholder="e.g. Rahul Sharma"
                          className="w-full pl-9 pr-3.5 py-2 sm:py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/15 transition-all font-semibold text-[#1e2a5a] placeholder:text-slate-400 placeholder:font-normal"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                          Email Address <span className="text-rose-500">*</span>
                        </label>
                        {email && validateEmail(email, false, "Email") && (
                          <span className="text-[9.5px] text-rose-500 font-bold">Invalid</span>
                        )}
                      </div>
                      <div className="relative group">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 rounded-md bg-slate-100 flex items-center justify-center text-slate-400 group-focus-within:bg-gold/15 group-focus-within:text-[#8c6b16] transition-colors">
                          <Mail className="h-3 w-3" />
                        </div>
                        <input
                          type="text"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                          placeholder="name@example.com"
                          className={`w-full pl-9 pr-3.5 py-2 sm:py-2.5 text-xs sm:text-sm rounded-xl border outline-none focus:bg-white transition-all font-semibold text-[#1e2a5a] placeholder:text-slate-400 placeholder:font-normal ${
                            email && validateEmail(email, false, "Email")
                              ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                              : "border-slate-200 bg-slate-50/60 focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/15"
                          }`}
                        />
                      </div>
                      {email && validateEmail(email, false, "Email address") && (
                        <p className="mt-0.5 text-[10.5px] text-rose-600 font-semibold leading-tight">
                          {validateEmail(email, false, "Email address")}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                          Phone Number <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-200/80">
                          ⚡ Instant OTP Verification
                        </span>
                      </div>
                      <div className="relative group flex items-center">
                        <div className="absolute left-2.5 flex items-center gap-1 text-[11px] font-extrabold text-slate-700 bg-slate-100/90 py-0.5 px-1.5 rounded-lg border border-slate-200 pointer-events-none group-focus-within:border-gold/50 group-focus-within:bg-gold/10 transition-colors">
                          <span>🇮🇳</span>
                          <span className="font-mono text-[10.5px]">+91</span>
                        </div>
                        <input
                          type="tel"
                          inputMode="numeric"
                          required
                          maxLength={10}
                          value={phone}
                          onChange={(e) => setPhone(sanitizeIndianPhone(e.target.value))}
                          placeholder="10-digit mobile number"
                          className="w-full pl-16 pr-3.5 py-2 sm:py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/15 transition-all font-mono font-bold text-[#1e2a5a] placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal"
                        />
                      </div>
                      <p className="mt-0.5 text-[10.5px] text-slate-400 font-medium">
                        Starts with 6, 7, 8, or 9 • Instant SMS OTP verification.
                      </p>
                    </div>

                    {/* Terms Checkbox */}
                    <div className="pt-1">
                      <label className="flex items-center gap-2 cursor-pointer p-2 rounded-xl bg-slate-50/80 border border-slate-200/70 hover:border-slate-300 transition-all select-none">
                        <input
                          type="checkbox"
                          required
                          checked={agreeTerms}
                          onChange={(e) => setAgreeTerms(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#1e2a5a] focus:ring-[#c9a24c] cursor-pointer shrink-0"
                        />
                        <span className="text-[11px] text-slate-600 font-medium leading-tight">
                          I agree to Amma Seva's{" "}
                          <button
                            type="button"
                            onClick={() => setShowTermsModal(true)}
                            className="text-gold font-bold hover:underline cursor-pointer inline focus:outline-none"
                          >
                            Terms of Service &amp; Care Policies
                          </button>
                          .
                        </span>
                      </label>
                    </div>

                    {/* Submit CTA Button */}
                    <button
                      type="submit"
                      disabled={isLoading || !agreeTerms}
                      className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-md mt-2 ${
                        isLoading || !agreeTerms
                          ? "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none border border-slate-200"
                          : "bg-gradient-to-r from-[#1e2a5a] via-[#283870] to-[#1e2a5a] hover:from-[#141d3e] hover:to-[#202d5a] text-white shadow-[#1e2a5a]/25 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 border border-indigo-900/30"
                      }`}
                    >
                      {isLoading ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin text-gold" />
                          <span>Sending Verification Code...</span>
                        </>
                      ) : (
                        <>
                          <span>Create Patient &amp; Family Account</span>
                          <ArrowRight className="h-3.5 w-3.5 text-gold" />
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1.5 text-center">
                        Enter 6-Digit Verification Code (OTP)
                      </label>
                      <div className="relative max-w-xs mx-auto">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gold" />
                        <input
                          type="text"
                          autoFocus
                          required
                          maxLength={6}
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                          placeholder="• • • • • •"
                          className="w-full pl-10 pr-4 py-2 text-center text-lg font-mono font-extrabold tracking-[0.35em] rounded-xl border-2 border-gold/40 bg-white outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 text-[#1e2a5a] shadow-inner"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-0.5 px-2 max-w-xs mx-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthStep("email");
                          setOtp("");
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className="text-gold font-bold hover:underline cursor-pointer text-[10.5px]"
                      >
                        ← Edit Details
                      </button>
                      <button
                        type="button"
                        disabled={countdown > 0 || isLoading}
                        onClick={handleResendOtp}
                        className={`font-bold hover:underline flex items-center gap-1 cursor-pointer text-[10.5px] ${
                          countdown > 0 ? "text-slate-400 cursor-not-allowed" : "text-[#1e2a5a]"
                        }`}
                      >
                        {isLoading && <RefreshCw className="h-3 w-3 animate-spin" />}
                        {countdown > 0 ? `Resend Code (${countdown}s)` : "Resend OTP"}
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading || otp.trim().length < 6}
                      className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-md mt-2 ${
                        isLoading || otp.trim().length < 6
                          ? "bg-slate-300 text-slate-500 cursor-not-allowed shadow-none"
                          : "bg-gradient-to-r from-[#1e2a5a] via-[#283870] to-[#1e2a5a] hover:from-[#141d3e] hover:to-[#202d5a] text-white shadow-[#1e2a5a]/25 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                      }`}
                    >
                      {isLoading ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin text-gold" />
                          <span>Verifying &amp; Creating Account...</span>
                        </>
                      ) : (
                        <>
                          <span>Verify &amp; Access Dashboard</span>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        </>
                      )}
                    </button>
                  </form>
                )
              ) : (
                /* --- LOGIN FORM (SIGN IN) --- */
                <form onSubmit={handleSubmit} className="space-y-2.5 sm:space-y-3">
                  {/* Method Switcher Tabs: Mobile SMS OTP vs Email OTP */}
                  {authStep === "email" && (
                    <div className="grid grid-cols-2 p-1 bg-slate-100/90 rounded-xl mb-3 border border-slate-200/80">
                      <button
                        type="button"
                        onClick={() => {
                          setLoginMethod("phone");
                          setEmail("");
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className={`py-1.5 px-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          loginMethod === "phone"
                            ? "bg-[#1e2a5a] text-white shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Phone className="h-3 w-3 text-emerald-400 shrink-0" />
                        <span>Mobile OTP</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginMethod("email");
                          setEmail("");
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className={`py-1.5 px-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          loginMethod === "email"
                            ? "bg-[#1e2a5a] text-white shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Mail className="h-3 w-3 text-indigo-300 shrink-0" />
                        <span>Email OTP</span>
                      </button>
                    </div>
                  )}

                  {authStep === "email" ? (
                    loginMethod === "phone" ? (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                            10-Digit Mobile Number <span className="text-rose-500">*</span>
                          </label>
                          <span className="text-[9.5px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-200">
                            ⚡ MSG91 Instant SMS
                          </span>
                        </div>
                        <div className="relative group flex items-center">
                          <div className="absolute left-2.5 flex items-center gap-1 text-[11px] font-extrabold text-slate-700 bg-slate-100/90 py-0.5 px-1.5 rounded-lg border border-slate-200 pointer-events-none group-focus-within:border-gold/50 group-focus-within:bg-gold/10 transition-colors">
                            <span>🇮🇳</span>
                            <span className="font-mono text-[10.5px]">+91</span>
                          </div>
                          <input
                            type="tel"
                            inputMode="numeric"
                            required
                            maxLength={10}
                            value={email}
                            onChange={(e) => setEmail(sanitizeIndianPhone(e.target.value))}
                            placeholder="e.g. 98765 43210"
                            className="w-full pl-16 pr-3.5 py-2 sm:py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/15 transition-all font-mono font-bold text-[#1e2a5a]"
                          />
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-slate-500">
                          Enter your registered 10-digit mobile number to receive instant SMS OTP.
                        </p>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                            Email Address <span className="text-rose-500">*</span>
                          </label>
                          <span className="text-[9.5px] font-bold text-indigo-800 bg-indigo-50 px-1.5 py-0.5 rounded-full border border-indigo-200">
                            ✉️ Email OTP
                          </span>
                        </div>
                        <div className="relative group">
                          <div className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 rounded-md bg-slate-100 flex items-center justify-center text-slate-400 group-focus-within:bg-gold/15 group-focus-within:text-[#8c6b16] transition-colors">
                            <Mail className="h-3 w-3" />
                          </div>
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@example.com"
                            className="w-full pl-9 pr-3.5 py-2 sm:py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/60 outline-none focus:bg-white focus:border-[#c9a24c] focus:ring-2 focus:ring-[#c9a24c]/15 transition-all font-medium text-[#1e2a5a]"
                          />
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-slate-500">
                          Enter your registered email address to receive a secure login OTP code.
                        </p>
                      </div>
                    )
                  ) : (
                    <div className="space-y-2.5 pt-0.5">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5 text-center">
                          Enter 6-Digit Verification Code (OTP)
                        </label>
                        <div className="relative max-w-xs mx-auto">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gold" />
                          <input
                            type="text"
                            required
                            maxLength={6}
                            value={otp}
                            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                            placeholder="• • • • • •"
                            className="w-full pl-9 pr-3 py-2 text-center text-base font-extrabold tracking-[0.3em] rounded-xl border-2 border-gold/40 bg-white outline-none focus:border-gold focus:ring-2 focus:ring-gold/15 text-[#1e2a5a] shadow-inner"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-0.5 px-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthStep("email");
                            setOtp("");
                            setError(null);
                            setSuccessMsg(null);
                          }}
                          className="text-gold font-bold hover:underline cursor-pointer text-[10.5px]"
                        >
                          ← Change Mobile / Email
                        </button>
                        <button
                          type="button"
                          disabled={countdown > 0 || isLoading}
                          onClick={handleResendOtp}
                          className={`font-bold hover:underline flex items-center gap-1 cursor-pointer text-[10.5px] ${
                            countdown > 0 ? "text-slate-400 cursor-not-allowed" : "text-[#1e2a5a]"
                          }`}
                        >
                          {isLoading && <RefreshCw className="h-3 w-3 animate-spin" />}
                          {countdown > 0 ? `Resend Code (${countdown}s)` : "Resend OTP"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Submit CTA Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-md mt-2 ${
                      isLoading
                        ? "bg-slate-300 text-slate-500 cursor-not-allowed shadow-none"
                        : "bg-gradient-to-r from-[#1e2a5a] via-[#283870] to-[#1e2a5a] hover:from-[#141d3e] hover:to-[#202d5a] text-white shadow-[#1e2a5a]/25 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                    }`}
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-gold" />
                        <span>Processing securely...</span>
                      </>
                    ) : authStep === "email" ? (
                      <>
                        <span>Send Verification Code</span>
                        <ArrowRight className="h-3.5 w-3.5 text-gold" />
                      </>
                    ) : (
                      <>
                        <span>Verify &amp; Access Dashboard</span>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Bottom Swapper & Trust badges */}
              <div className="mt-3.5 pt-2.5 border-t border-slate-100 space-y-1.5 w-full text-center flex flex-col items-center justify-center text-xs">
                <p className="w-full text-center text-slate-600 font-medium flex items-center justify-center gap-1.5">
                  {mode === "register" ? (
                    <>
                      <span>Already have an account?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("login");
                          setAuthStep("email");
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className="text-[#1e2a5a] font-extrabold hover:text-gold hover:underline cursor-pointer"
                      >
                        Sign in here
                      </button>
                    </>
                  ) : (
                    <>
                      <span>Don't have an account?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("register");
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className="text-[#1e2a5a] font-extrabold hover:text-gold hover:underline cursor-pointer"
                      >
                        Register here
                      </button>
                    </>
                  )}
                </p>

                <div className="pt-0.5 flex flex-wrap items-center justify-center gap-2.5 text-[10px] text-slate-400 font-medium w-full">
                  <span className="flex items-center gap-1 text-slate-500">
                    <ShieldCheck className="h-3 w-3 text-emerald-600" /> 256-Bit SSL Encrypted
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-slate-500">
                    <Lock className="h-3 w-3 text-gold" /> Instant Verification
                  </span>
                  <span>•</span>
                  <Link to="/mtp" className="text-gold font-bold hover:underline flex items-center gap-1">
                    <Car className="h-3 w-3" /> Join MTP Partner →
                  </Link>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleUp {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out forwards;
        }
        .animate-scaleUp {
          animation: scaleUp 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      {/* Terms & Conditions Modal */}
      {showTermsModal && role !== "customer" && (
        <StaffTermsModal open onClose={() => setShowTermsModal(false)} onAccept={() => setAgreeTerms(true)} />
      )}
      {showTermsModal && role === "customer" && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 animate-fadeIn">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-slate-100 transform transition-all duration-300 scale-100 animate-scaleUp">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-sans text-base font-bold text-slate-800">
                Amma Seva – Terms & Conditions
              </h3>
              <button 
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer h-8 w-8 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors focus:outline-none"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-600 leading-relaxed max-h-[60vh]">
              {role === "customer" ? (
                <>
                  <p className="font-semibold text-slate-800 text-sm">Effective Date: 10/08/2026</p>
                  <p className="font-medium text-slate-700">
                    Welcome to Amma Seva. By booking or using our services, you agree to the following Terms & Conditions.
                  </p>
                  
                  <div className="space-y-3.5">
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">1. Service Scope</h4>
                      <p>Amma Seva is a technology-enabled platform that connects clients with qualified nurses, caregivers, attendants, and home healthcare professionals.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">2. Booking Confirmation</h4>
                      <p>A booking is confirmed only after acceptance by Amma Seva and successful payment (where applicable).</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">3. Service Charges</h4>
                      <p>Service charges vary depending on the type of service, duration, location, and special requirements.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">4. Payment Terms</h4>
                      <p>Payments shall be made through the approved payment methods provided by Amma Seva. Outstanding dues must be cleared before future bookings.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">5. Cancellation & Rescheduling</h4>
                      <p>Cancellation or rescheduling is subject to Amma Seva's Cancellation & Refund Policy.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">6. Working Hours</h4>
                      <p>Caregivers will provide services only during the booked time. Extra hours will be charged separately.</p>
                    </div>
                    <div className="p-3 bg-rose-50/50 border border-rose-100 rounded-xl">
                      <h4 className="font-bold text-rose-800 text-xs flex items-center gap-1">
                        ⚠️ 7. No Medical Advice or Prescription
                      </h4>
                      <p className="text-rose-700 font-medium text-[11px]">Amma Seva does not diagnose illnesses, prescribe medications, recommend treatments, or sell/promote medicines. Our nurses and caregivers provide care strictly according to the treating doctor's valid prescription and instructions.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">8. Emergency Services</h4>
                      <p>Amma Seva is not an emergency medical service. In case of a medical emergency, clients must immediately contact the nearest hospital or ambulance service.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">9. Patient Information</h4>
                      <p>Clients must provide complete and accurate medical history, medications, allergies, and emergency contact details.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">10. Client Responsibilities</h4>
                      <p>Clients shall provide a safe, hygienic, and respectful environment for caregivers while services are being provided.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">11. Caregiver Safety</h4>
                      <p>Abusive behavior, harassment, violence, discrimination, or illegal activities towards caregivers will result in immediate termination of services.</p>
                    </div>
                    <div className="p-3 bg-amber-50/50 border border-amber-100 rounded-xl">
                      <h4 className="font-bold text-amber-800 text-xs">12. Direct Engagement</h4>
                      <p className="text-amber-700 font-medium text-[11px]">If a client or caregiver directly engages with each other without Amma Seva's knowledge or authorization, Amma Seva shall not be responsible for any payments, disputes, liabilities, damages, or consequences arising from such independent arrangements.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">13. No Employment Relationship</h4>
                      <p>Using Amma Seva does not create an employer-employee relationship between the client and the caregiver.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">14. No Guarantee of Medical Outcome</h4>
                      <p>Amma Seva does not guarantee recovery, cure, or any specific medical outcome.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">15. Confidentiality</h4>
                      <p>Patient information will be kept confidential and handled in accordance with applicable privacy laws.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">16. Personal Belongings</h4>
                      <p>Amma Seva is not responsible for the loss of cash, jewellery, valuables, or personal belongings kept at the client's premises.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">17. Background Verification</h4>
                      <p>Amma Seva makes reasonable efforts to verify the identity and qualifications of caregivers but cannot guarantee their conduct beyond the services provided.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">18. Service Refusal</h4>
                      <p>Amma Seva reserves the right to refuse, suspend, or terminate services in cases of abuse, unsafe conditions, non-payment, or violation of these Terms.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">19. Force Majeure</h4>
                      <p>Amma Seva shall not be liable for delays or service interruptions caused by events beyond its reasonable control, including natural disasters, government restrictions, strikes, epidemics, or technical failures.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">20. Intellectual Property</h4>
                      <p>The Amma Seva name, logo, website, mobile application, and related content are the intellectual property of Amma Seva and may not be copied or used without prior written permission.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">21. Jurisdiction</h4>
                      <p>Any disputes arising from these Terms & Conditions shall be subject to the exclusive jurisdiction of the competent courts where Amma Seva is registered.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">22. Amendments</h4>
                      <p>Amma Seva reserves the right to modify these Terms & Conditions at any time. Updated versions will be published on the official website and mobile application.</p>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs">23. Acceptance</h4>
                      <p>By using Amma Seva's services, the client confirms that they have read, understood, and agreed to these Terms & Conditions.</p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-semibold text-slate-800 text-sm">Amma Seva – Nurse & Caregiver Terms & Conditions</p>
                  <p className="font-medium text-slate-700">By registering with Amma Seva, you agree to the following:</p>
                  
                  <ol className="list-decimal pl-4 space-y-2.5">
                    <li>All information and documents submitted by you are true, accurate, and valid.</li>
                    <li>Amma Seva reserves the right to verify your identity, qualifications, experience, and other supporting documents.</li>
                    <li>You are registered as an independent service provider and not as an employee of Amma Seva.</li>
                    <li>You shall provide services professionally, ethically, and with respect for every client.</li>
                    <li>You shall provide nursing or caregiving services only within your qualifications and as per the treating doctor's prescription and instructions.</li>
                    <li>You shall maintain the confidentiality and privacy of all client information.</li>
                    <li>You shall report on time for assigned bookings and promptly inform Amma Seva in case of any delay or inability to attend.</li>
                    <li>You shall not demand or accept additional payments directly from clients unless authorized by Amma Seva.</li>
                    <li>You shall not directly engage with or continue providing services to Amma Seva clients outside the platform without prior written permission.</li>
                    <li>Any misconduct, negligence, abuse, harassment, fraud, submission of false documents, repeated cancellations, or violation of these Terms may result in suspension or permanent termination of your registration.</li>
                    <li>Payments will be processed by Amma Seva as per the applicable payment policy after successful completion of eligible services.</li>
                    <li>Amma Seva reserves the right to modify these Terms & Conditions at any time. Continued use of the platform constitutes acceptance of the revised Terms.</li>
                    <li>Any disputes shall be subject to the jurisdiction of the competent courts where Amma Seva is registered.</li>
                    <li>By clicking "Register", you confirm that you have read, understood, and agreed to these Terms & Conditions.</li>
                  </ol>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setAgreeTerms(true);
                  setShowTermsModal(false);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                I Agree & Accept
              </button>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Premium Registration Success Confirmation Modal */}
      {registrationSuccessData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-md">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-emerald-100 flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-6 sm:p-7 text-center relative overflow-hidden">
              <div className="absolute top-0 right-0 -mr-8 -mt-8 w-32 h-32 bg-white/10 rounded-full blur-xl pointer-events-none" />
              <div className="absolute bottom-0 left-0 -ml-8 -mb-8 w-32 h-32 bg-emerald-400/20 rounded-full blur-xl pointer-events-none" />
              
              <div className="w-16 h-16 bg-white rounded-2xl shadow-lg mx-auto flex items-center justify-center mb-4 text-emerald-600">
                <CheckCircle2 className="w-10 h-10 text-emerald-600" />
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-white text-xs font-bold uppercase tracking-wider mb-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Application Submitted Successfully</span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Thank You for Registering!
              </h2>
              <p className="text-emerald-100 text-xs sm:text-sm mt-1 font-medium">
                {registrationSuccessData.role === "caretaker" 
                  ? "Your Caregiver application & KYC details have been safely received." 
                  : "Your customer account has been created successfully."}
              </p>
            </div>

            {/* Modal Body */}
            <div className="p-6 sm:p-7 space-y-4 overflow-y-auto">
              {/* Status Box */}
              <div className="bg-amber-50/90 border border-amber-200/80 rounded-2xl p-4 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-700 mt-0.5">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wide">
                    {registrationSuccessData.role === "caretaker" ? "Under Clinical & KYC Verification" : "Account Active"}
                  </h4>
                  <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                    {registrationSuccessData.role === "caretaker"
                      ? "Our medical coordination desk is verifying your uploaded KYC & credentials. Verification is usually completed within 4–12 hours."
                      : "You can now book verified nurses, caregivers, and home health attendants across Hyderabad."}
                  </p>
                </div>
              </div>

              {/* Applicant Card Summary */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2.5 text-xs text-slate-700">
                <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Applicant Name</span>
                  <span className="font-bold text-slate-900">{registrationSuccessData.name}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Registered Email</span>
                  <span className="font-semibold text-slate-800 break-all">{registrationSuccessData.email}</span>
                </div>
                {registrationSuccessData.designation && (
                  <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Designation</span>
                    <span className="font-bold text-[#1e2a5a]">{registrationSuccessData.designation}</span>
                  </div>
                )}
                {registrationSuccessData.specialty && (
                  <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Specialty / Role</span>
                    <span className="font-bold text-teal-700">{registrationSuccessData.specialty}</span>
                  </div>
                )}
                {registrationSuccessData.employeeId && (
                  <div className="flex justify-between items-center py-1 bg-amber-50/80 -mx-4 px-4 border-y border-amber-200/70">
                    <span className="text-amber-900 font-bold flex items-center gap-1">
                      <span>🪪</span> Official Staff ID
                    </span>
                    <span className="font-mono font-extrabold text-[#091438] bg-white px-2.5 py-1 rounded-lg border border-amber-300 shadow-xs tracking-wider text-xs">
                      {registrationSuccessData.employeeId}
                    </span>
                  </div>
                )}
                {registrationSuccessData.code && (
                  <div className="flex justify-between items-center py-1">
                    <span className="text-slate-500 font-medium">Referral Code</span>
                    <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                      {registrationSuccessData.code}
                    </span>
                  </div>
                )}
              </div>

              {/* Email Confirmation Notice */}
              <div className="flex items-center gap-2 text-xs text-slate-600 bg-emerald-50/70 border border-emerald-100 rounded-xl p-3">
                <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  We've sent an official confirmation email to <strong>{registrationSuccessData.email}</strong>.
                </span>
              </div>

              <div className="text-center text-xs text-slate-500 leading-relaxed pt-1">
                Please log in with your registered email to track real-time KYC status and access your Amma Seva dashboard.
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-6 sm:p-7 pt-0 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  const regEmail = registrationSuccessData.email;
                  setRegistrationSuccessData(null);
                  setMode("login");
                  setEmail(regEmail);
                  setAuthStep("email");
                  setError(null);
                  setSuccessMsg("🎉 Registration complete! Click 'Send Verification Code' to log in.");
                }}
                className="w-full sm:flex-1 py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-bold rounded-xl shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Go to Login & Check Status</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegistrationSuccessData(null);
                  navigate({ to: "/" });
                }}
                className="w-full sm:w-auto py-3 px-5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-xl transition-colors cursor-pointer text-center"
              >
                Back to Home
              </button>
            </div>

          </div>
        </div>
      )}
    </SiteLayout>
  );
}
