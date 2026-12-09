import React, { useState, useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { SiteLayout, contact } from "@/components/SiteLayout";
import { sanitizeIndianPhone, sanitizeName, validateName, validateEmail } from "@/lib/validation";
import {
  Car,
  Clock,
  ShieldCheck,
  Award,
  HeartHandshake,
  CheckCircle2,
  Phone,
  MessageCircle,
  MapPin,
  Sparkles,
  Users,
  ChevronRight,
  Send,
  HelpCircle,
  Briefcase,
  AlertCircle,
  FileText,
  Upload,
  Trash2,
  FileCheck,
  CreditCard,
  GraduationCap,
  ShieldAlert,
  Lock,
  RefreshCw,
  ArrowRight,
  X
} from "lucide-react";
import { StaffTermsAgreement } from "@/components/StaffTermsAgreement";
import { RegistrationStepper } from "@/components/RegistrationStepper";
import { AppointmentLetterStep } from "@/components/AppointmentLetterStep";
import { SignedLetterTile } from "@/components/SignedLetterTile";
import { clearDraft, loadDraft, saveDraft } from "@/lib/registrationDraft";
import { checkStaffRegistration } from "@/lib/registrationCheck";
import { fileToCompactDataUrl } from "@/lib/imageCompress";

const MTP_DRAFT_KEY = "ammaseva_reg_draft_mtp";
const MTP_STEPS = ["Personal Details", "Address & Work", "Appointment Letter", "Documents"];
import { toast } from "sonner";
import confetti from "canvas-confetti";

export const Route = createFileRoute("/mtp")({
  head: () => ({
    meta: [
      { title: "MTP (Multi Tasking Professionals) — Join Amma Seva Hyderabad" },
      {
        name: "description",
        content:
          "Register as a Multi Tasking Professional (MTP) with Amma Seva. Flexible part-time gigs: patient hospital dropping, elderly walking, medicine pickup, and home support.",
      },
      { property: "og:title", content: "MTP (Multi Tasking Professionals) — Amma Seva" },
      {
        property: "og:description",
        content: "Flexible, part-time and on-demand care gigs in Hyderabad. Weekly payouts, choose your hours.",
      },
      { property: "og:url", content: "/mtp" },
    ],
    links: [{ rel: "canonical", href: "/mtp" }],
  }),
  component: MTPPage,
});

export const REGIONAL_CONFIG: Record<
  string,
  { state: string; defaultCity: string; label: string; zones: string[] }
> = {
  "Telangana": {
    state: "Telangana",
    defaultCity: "Hyderabad",
    label: "Telangana (Hyderabad / Warangal Region)",
    zones: [
      "Banjara Hills & Jubilee Hills",
      "Gachibowli & Hitec City",
      "Madhapur & Kondapur",
      "Kukatpally & Miyapur",
      "Secunderabad & Begumpet",
      "Ameerpet & SR Nagar",
      "Mehdipatnam & Tolichowki",
      "LB Nagar & Dilsukhnagar",
      "Uppal & Habsiguda",
      "Manikonda, Narsingi & Kokapet",
      "Attapur & Rajendranagar",
      "Warangal - Hanamkonda & Kazipet",
      "Warangal - Subedari & Naimnagar",
      "Warangal - Hunter Road & Kakaji Colony",
      "Warangal - Station Road & Mulugu Road",
      "Warangal City - Other Area",
      "Other Locality in Telangana / Hyderabad"
    ],
  },
  "Andhra Pradesh": {
    state: "Andhra Pradesh",
    defaultCity: "Amaravathi",
    label: "Andhra Pradesh (Amaravathi / Vijayawada / Vizag)",
    zones: [
      "Amaravathi Capital Region & Secretariat",
      "Vijayawada Central & Benz Circle",
      "Vijayawada - One Town & Governorpet",
      "Vijayawada - Auto Nagar & Kanuru",
      "Guntur City - Brodipet & Arundelpet",
      "Guntur - Lakshmipuram & Pattabhipuram",
      "Mangalagiri & Tadepalli",
      "Tenali & Surroundings",
      "Visakhapatnam (Vizag) - MVP Colony & Siripuram",
      "Visakhapatnam (Vizag) - Gajuwaka & Madhurawada",
      "Tirupati & Chittoor Region",
      "Other Locality in Andhra Pradesh / Amaravathi"
    ],
  },
  "Tamil Nadu": {
    state: "Tamil Nadu",
    defaultCity: "Chennai",
    label: "Tamil Nadu (Chennai Region)",
    zones: [
      "Chennai Central & T. Nagar",
      "Anna Nagar & Kilpauk",
      "Adyar & Besant Nagar",
      "Velachery & Guindy",
      "OMR & Sholinganallur (IT Corridor)",
      "Tambaram, Chromepet & Pallavaram",
      "Porur, Vadapalani & Koyambedu",
      "Mylapore & Alwarpet",
      "Nungambakkam & Egmore",
      "Perambur & Kolathur",
      "Other Locality in Tamil Nadu / Chennai"
    ],
  },
  "Karnataka": {
    state: "Karnataka",
    defaultCity: "Bengaluru",
    label: "Karnataka (Bengaluru Region)",
    zones: [
      "Indiranagar & Domlur",
      "Koramangala & HSR Layout",
      "Whitefield & Marathahalli",
      "Electronic City & Bommanahalli",
      "Jayanagar & JP Nagar",
      "BTM Layout & Madiwala",
      "Malleshwaram & Rajajinagar",
      "Hebbal & Yelahanka",
      "Banashankari & Basavanagudi",
      "Bellandur & Sarjapur Road",
      "Other Locality in Karnataka / Bengaluru"
    ],
  },
  "Other": {
    state: "Other State",
    defaultCity: "Other City",
    label: "Other State / Custom Region",
    zones: [
      "Specify Custom Address / Locality Below"
    ],
  },
};

export interface MTPTaskItem {
  id: number;
  icon: string;
  title: string;
  description: string;
  shiftType?: string;
  earningEstimate?: string;
  active?: boolean;
}

function MTPPage() {
  const navigate = useNavigate();
  // Dynamic Tasks strictly fetched from Database
  const [mtpTasks, setMtpTasks] = useState<MTPTaskItem[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(true);

  // Form State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState("Male");
  const [age, setAge] = useState("");
  const [selectedState, setSelectedState] = useState("Telangana");
  const [locality, setLocality] = useState(REGIONAL_CONFIG["Telangana"].zones[0]);
  const [customAddress, setCustomAddress] = useState("");
  const [customStateName, setCustomStateName] = useState("");
  const [customCityName, setCustomCityName] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [availability, setAvailability] = useState("Part-time (Flexible)");
  const [vehicle, setVehicle] = useState("Two-wheeler (Bike / Scooty)");
  const [drivingLicense, setDrivingLicense] = useState("Yes");
  const [experience, setExperience] = useState("Fresher / Ready to Learn");
  const [skillsSummary, setSkillsSummary] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");

  // Document Uploads State
  const [aadhaarDoc, setAadhaarDoc] = useState("");
  const [aadhaarDocName, setAadhaarDocName] = useState("");

  const [panDoc, setPanDoc] = useState("");
  const [panDocName, setPanDocName] = useState("");

  const [drivingLicenseDoc, setDrivingLicenseDoc] = useState("");
  const [drivingLicenseDocName, setDrivingLicenseDocName] = useState("");

  const [tenthCertificateDoc, setTenthCertificateDoc] = useState("");
  const [tenthCertificateDocName, setTenthCertificateDocName] = useState("");

  const [policeVerificationDoc, setPoliceVerificationDoc] = useState("");
  const [policeVerificationDocName, setPoliceVerificationDocName] = useState("");

  const [profilePhoto, setProfilePhoto] = useState("");
  const [profilePhotoName, setProfilePhotoName] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState<any | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // OTP Verification Flow States
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [registrationOtp, setRegistrationOtp] = useState("");
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  // registration wizard: 0 personal, 1 address & work, 2 appointment letter, 3 documents
  const [regStep, setRegStep] = useState(0);
  const [referenceNo, setReferenceNo] = useState("");
  const [signedLetter, setSignedLetter] = useState("");
  const [signedLetterName, setSignedLetterName] = useState("");
  const [draftSavedAt, setDraftSavedAt] = useState(0);
  const [termsAttention, setTermsAttention] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<any | null>(null);

  useEffect(() => {
    let timer: any;
    if (otpCountdown > 0) {
      timer = setInterval(() => {
        setOtpCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [otpCountdown]);

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setDoc: (val: string) => void,
    setDocName: (name: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size must be under 10MB.");
      return;
    }

    // photos are shrunk first so the final submit uploads quickly
    fileToCompactDataUrl(file)
      .then((dataUrl) => {
        setDoc(dataUrl);
        setDocName(file.name);
        toast.success(`${file.name} attached successfully.`);
      })
      .catch(() => toast.error("Could not read that file. Please try another one."));
  };

  // Fetch dynamic MTP Tasks from DB
  useEffect(() => {
    setIsLoadingTasks(true);
    fetch("/api/mtp/tasks")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const activeTasks = data.filter((t) => t.active !== false);
          setMtpTasks(activeTasks);
          if (activeTasks.length > 0) {
            setSelectedRoles((cur) => (cur.length === 0 ? [`${activeTasks[0].icon || "🚗"} ${activeTasks[0].title}`] : cur));
          }
        }
      })
      .catch((err) => console.error("Failed to fetch MTP tasks from database:", err))
      .finally(() => setIsLoadingTasks(false));
  }, []);

  // Draft: restore once on load, save while typing (documents are not stored in the draft)
  useEffect(() => {
    const d = loadDraft<Record<string, any>>(MTP_DRAFT_KEY);
    if (!d) return;
    const v = d.values || {};
    if (v.name) setName(v.name);
    if (v.phone) setPhone(v.phone);
    if (v.email) setEmail(v.email);
    if (v.gender) setGender(v.gender);
    if (v.age) setAge(v.age);
    if (v.selectedState && REGIONAL_CONFIG[v.selectedState]) setSelectedState(v.selectedState);
    if (v.locality) setLocality(v.locality);
    if (v.customAddress) setCustomAddress(v.customAddress);
    if (v.customStateName) setCustomStateName(v.customStateName);
    if (v.customCityName) setCustomCityName(v.customCityName);
    if (v.availability) setAvailability(v.availability);
    if (v.vehicle) setVehicle(v.vehicle);
    if (v.drivingLicense) setDrivingLicense(v.drivingLicense);
    if (v.experience) setExperience(v.experience);
    if (v.skillsSummary) setSkillsSummary(v.skillsSummary);
    if (v.aadhaar) setAadhaar(v.aadhaar);
    if (v.emergencyContactName) setEmergencyContactName(v.emergencyContactName);
    if (v.emergencyContactPhone) setEmergencyContactPhone(v.emergencyContactPhone);
    if (Array.isArray(v.selectedRoles) && v.selectedRoles.length) setSelectedRoles(v.selectedRoles);
    if (v.referenceNo) setReferenceNo(v.referenceNo);
    setRegStep(Math.min(3, Math.max(0, Number(d.step) || 0)));
    setDraftSavedAt(d.savedAt);
  }, []);

  useEffect(() => {
    if (!name && !phone && !email && regStep === 0) return;
    const t = setTimeout(() => {
      setDraftSavedAt(
        saveDraft(MTP_DRAFT_KEY, {
          name, phone, email, gender, age, selectedState, locality, customAddress, customStateName, customCityName,
          availability, vehicle, drivingLicense, experience, skillsSummary, aadhaar, emergencyContactName,
          emergencyContactPhone, selectedRoles, referenceNo,
        }, regStep)
      );
    }, 400);
    return () => clearTimeout(t);
  }, [regStep, name, phone, email, gender, age, selectedState, locality, customAddress, customStateName, customCityName, availability, vehicle, drivingLicense, experience, skillsSummary, aadhaar, emergencyContactName, emergencyContactPhone, selectedRoles, referenceNo]);

  const clearMtpDraft = () => {
    clearDraft(MTP_DRAFT_KEY);
    setDraftSavedAt(0);
    setName(""); setPhone(""); setEmail(""); setAge("");
    setCustomAddress(""); setCustomStateName(""); setCustomCityName("");
    setSkillsSummary(""); setAadhaar("");
    setEmergencyContactName(""); setEmergencyContactPhone("");
    setReferenceNo(""); setSignedLetter(""); setSignedLetterName("");
    setRegStep(0);
  };

  const goToMtpStep = (target: number) => {
    setRegStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Per-step validation (the final submit re-checks everything)
  const validateMtpStep = (step: number): boolean => {
    if (step === 0) {
      const nameErr = validateName(name, "Full name");
      if (nameErr) { toast.error(nameErr); focusField("mtp-name-input"); return false; }
      const cleanPhone = phone.replace(/[^0-9]/g, "");
      if (!cleanPhone) { toast.error("Please enter your mobile / WhatsApp number."); focusField("mtp-phone-input"); return false; }
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) { toast.error("Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9."); focusField("mtp-phone-input"); return false; }
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail) { toast.error("Please enter your email address for account alerts."); focusField("mtp-email-input"); return false; }
      const emailErr = validateEmail(cleanEmail, true, "Email address");
      if (emailErr) { toast.error(emailErr); focusField("mtp-email-input"); return false; }
      if (age) {
        const numAge = Number(age);
        if (isNaN(numAge) || numAge < 18 || numAge > 70) { toast.error("Applicant age must be between 18 and 70 years."); focusField("mtp-age-input"); return false; }
      }
      const cleanAadhaar = aadhaar.replace(/[^0-9]/g, "");
      if (cleanAadhaar && cleanAadhaar.length !== 12) { toast.error("Aadhaar Number must be exactly 12 digits."); focusField("mtp-aadhaar-input-number"); return false; }
    }
    if (step === 1) {
      const cleanPhone = phone.replace(/[^0-9]/g, "");
      if (selectedRoles.length === 0) { toast.error("Please select at least one preferred task or role."); focusField("mtp-roles-section"); return false; }
      const emergencyNameErr = validateName(emergencyContactName, "Emergency Contact Person");
      if (emergencyNameErr) { toast.error(emergencyNameErr); focusField("mtp-emergency-name-input"); return false; }
      const ep = emergencyContactPhone.replace(/[^0-9]/g, "");
      if (!ep) { toast.error("Please enter the Emergency Contact mobile number."); focusField("mtp-emergency-phone-input"); return false; }
      if (!/^[6-9]\d{9}$/.test(ep)) { toast.error("Please enter a valid 10-digit Indian Emergency mobile number starting with 6, 7, 8, or 9."); focusField("mtp-emergency-phone-input"); return false; }
      if (ep === cleanPhone) { toast.error("Emergency Contact number cannot be identical to your own mobile number."); focusField("mtp-emergency-phone-input"); return false; }
      if (selectedState === "Other") {
        if (!customStateName.trim()) { toast.error("Please specify your State name."); focusField("mtp-custom-state-input"); return false; }
        if (!customCityName.trim()) { toast.error("Please specify your City name."); focusField("mtp-custom-city-input"); return false; }
      }
      if ((selectedState === "Other" || isOtherLocality) && !customAddress.trim()) {
        toast.error("Please enter your exact locality or full address.");
        focusField("mtp-custom-address-input");
        return false;
      }
    }
    if (step === 2 && !referenceNo) {
      toast.error("Your reference number is still being prepared. Please wait a moment or press Retry.");
      return false;
    }
    return true;
  };

  const [checkingStep, setCheckingStep] = useState(false);
  const goNextMtpStep = async () => {
    if (!validateMtpStep(regStep)) return;
    // Already registered? Tell the person now, not after four steps.
    if (regStep === 0) {
      setCheckingStep(true);
      const taken = await checkStaffRegistration("mtp", phone, email);
      setCheckingStep(false);
      if (taken) {
        toast.error(taken);
        focusField("mtp-phone-input");
        return;
      }
    }
    goToMtpStep(regStep + 1);
  };

  const toggleRole = (roleLabel: string) => {
    if (selectedRoles.includes(roleLabel)) {
      if (selectedRoles.length === 1) {
        toast.error("Please select at least one task or role.");
        return;
      }
      setSelectedRoles(selectedRoles.filter((r) => r !== roleLabel));
    } else {
      setSelectedRoles([...selectedRoles, roleLabel]);
    }
  };

  const handleStateSelect = (stateKey: string) => {
    setSelectedState(stateKey);
    const cfg = REGIONAL_CONFIG[stateKey] || REGIONAL_CONFIG["Telangana"];
    setLocality(cfg.zones[0]);
    if (stateKey !== "Other" && !cfg.zones[0].toLowerCase().includes("other")) {
      setCustomAddress("");
    }
  };

  const isOtherLocality =
    locality.toLowerCase().includes("other") ||
    locality.toLowerCase().includes("specify") ||
    selectedState === "Other";

  const handleCloseModal = () => {
    setShowSuccessModal(false);
    setSubmittedData(null);
    setName("");
    setPhone("");
    setEmail("");
    setAge("");
    setSelectedState("Telangana");
    setLocality(REGIONAL_CONFIG["Telangana"].zones[0]);
    setCustomAddress("");
    setCustomStateName("");
    setCustomCityName("");
    setAadhaar("");
    setEmergencyContactName("");
    setEmergencyContactPhone("");
    setSkillsSummary("");
    setAadhaarDoc("");
    setAadhaarDocName("");
    setPanDoc("");
    setPanDocName("");
    setDrivingLicenseDoc("");
    setDrivingLicenseDocName("");
    setTenthCertificateDoc("");
    setTenthCertificateDocName("");
    setPoliceVerificationDoc("");
    setPoliceVerificationDocName("");
    setProfilePhoto("");
    setProfilePhotoName("");
    setRegistrationOtp("");
    setShowOtpModal(false);
    setPendingPayload(null);
    setSignedLetter("");
    setSignedLetterName("");
    setReferenceNo("");
    setRegStep(0);
  };

  const focusField = (id: string) => {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
    }, 60);
  };

  // Step 1: Validate inputs and trigger Registration OTP to Mobile & Email
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regStep < 3) {
      goNextMtpStep();
      return;
    }

    // 1. Full Name Validation
    const nameErr = validateName(name, "Full name");
    if (nameErr) {
      toast.error(nameErr);
      focusField("mtp-name-input");
      return;
    }
    const cleanName = name.trim();

    // 2. Mobile Number Validation (Strict Indian 10-digit mobile starting with 6,7,8,9)
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    if (!cleanPhone) {
      toast.error("Please enter your mobile / WhatsApp number.");
      focusField("mtp-phone-input");
      return;
    }
    if (cleanPhone.length !== 10) {
      toast.error("Mobile number must be exactly 10 digits.");
      focusField("mtp-phone-input");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      toast.error("Please enter a valid Indian mobile number starting with 6, 7, 8, or 9.");
      focusField("mtp-phone-input");
      return;
    }

    // 3. Email Validation (Mandatory for MTP Registration & Updates)
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      toast.error("Please enter your email address for account alerts.");
      focusField("mtp-email-input");
      return;
    }
    const emailErr = validateEmail(cleanEmail, true, "Email address");
    if (emailErr) {
      toast.error(emailErr);
      focusField("mtp-email-input");
      return;
    }

    // 4. Age Validation
    if (age) {
      const numAge = Number(age);
      if (isNaN(numAge) || numAge < 18 || numAge > 70) {
        toast.error("Applicant age must be between 18 and 70 years.");
        focusField("mtp-age-input");
        return;
      }
    }

    // 5. Aadhaar Number Validation (If provided, must be exactly 12 digits)
    const cleanAadhaar = aadhaar.replace(/[^0-9]/g, "");
    if (cleanAadhaar && cleanAadhaar.length !== 12) {
      toast.error("Aadhaar Number must be exactly 12 digits.");
      focusField("mtp-aadhaar-input-number");
      return;
    }

    // 6. Selected Roles Validation
    if (selectedRoles.length === 0) {
      toast.error("Please select at least one preferred task or role.");
      focusField("mtp-roles-section");
      return;
    }

    // 7. Emergency Contact Validation
    const emergencyNameErr = validateName(emergencyContactName, "Emergency Contact Person");
    if (emergencyNameErr) {
      toast.error(emergencyNameErr);
      focusField("mtp-emergency-name-input");
      return;
    }
    const cleanEmergencyName = emergencyContactName.trim();
    const cleanEmergencyPhone = emergencyContactPhone.replace(/[^0-9]/g, "");
    if (!cleanEmergencyPhone) {
      toast.error("Please enter the Emergency Contact mobile number.");
      focusField("mtp-emergency-phone-input");
      return;
    }
    if (cleanEmergencyPhone.length !== 10) {
      toast.error("Emergency Contact mobile number must be exactly 10 digits.");
      focusField("mtp-emergency-phone-input");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanEmergencyPhone)) {
      toast.error("Please enter a valid 10-digit Indian Emergency mobile number starting with 6, 7, 8, or 9.");
      focusField("mtp-emergency-phone-input");
      return;
    }
    if (cleanEmergencyPhone === cleanPhone) {
      toast.error("Emergency Contact number cannot be identical to your own mobile number.");
      focusField("mtp-emergency-phone-input");
      return;
    }

    // 8. Locality & Custom Address Validation
    let finalState = selectedState === "Other" ? (customStateName.trim() || "Other State") : (REGIONAL_CONFIG[selectedState]?.state || selectedState);
    let finalCity = selectedState === "Other" ? (customCityName.trim() || "Other City") : (/^Warangal/i.test(locality) ? "Warangal" : (REGIONAL_CONFIG[selectedState]?.defaultCity || "Hyderabad"));
    let finalLocality = locality;

    if (selectedState === "Other") {
      if (!customStateName.trim()) {
        toast.error("Please specify your State name.");
        focusField("mtp-custom-state-input");
        return;
      }
      if (!customCityName.trim()) {
        toast.error("Please specify your City name.");
        focusField("mtp-custom-city-input");
        return;
      }
      if (!customAddress.trim()) {
        toast.error("Please enter your exact locality or full address.");
        focusField("mtp-custom-address-input");
        return;
      }
      finalLocality = customAddress.trim();
    } else if (isOtherLocality) {
      if (!customAddress.trim()) {
        toast.error("Please enter your exact area / colony or full address.");
        focusField("mtp-custom-address-input");
        return;
      }
      finalLocality = customAddress.trim();
    }

    // 9. Required KYC Documents Validation
    if (!aadhaarDoc) {
      toast.error("Please upload your Aadhaar Card document for identity verification.");
      focusField("mtp-docs-section");
      return;
    }

    if (!panDoc) {
      toast.error("Please upload your PAN Card document for payout & tax verification.");
      focusField("mtp-docs-section");
      return;
    }

    if (!policeVerificationDoc) {
      toast.error("Please upload your Police Verification Certificate or acknowledgment copy.");
      focusField("mtp-docs-section");
      return;
    }

    if (!signedLetter) {
      toast.error("Please upload your signed Appointment & Registration Letter.");
      focusField("signed-letter-input");
      return;
    }

    const payload = {
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      gender,
      age: age.trim(),
      state: finalState,
      city: finalCity,
      locality: finalLocality,
      roles: selectedRoles,
      availability,
      vehicle,
      drivingLicense,
      experience,
      skillsSummary: skillsSummary.trim(),
      aadhaar: cleanAadhaar,
      emergencyContact: `${cleanEmergencyName} (${cleanEmergencyPhone})`,
      aadhaarDoc,
      panDoc,
      drivingLicenseDoc,
      tenthCertificateDoc,
      policeVerificationDoc,
      profilePhoto,
      appointmentLetter: signedLetter,
      referenceNo,
    };

    if (!agreeTerms) {
      toast.error("Please read and accept the Terms & Conditions to continue.");
      setTermsAttention(true);
      document.getElementById("mtp-terms")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setPendingPayload(payload);
    setIsSendingOtp(true);

    try {
      const res = await fetch("/api/auth/send-registration-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: cleanPhone,
          email: cleanEmail,
          name: cleanName,
          role: "mtp",
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setShowOtpModal(true);
        setOtpCountdown(60);
        setRegistrationOtp("");
        toast.success(data.message || "6-digit OTP code sent to your Mobile & Email!");
      } else {
        toast.error(data.error || "Failed to dispatch verification code. Please try again.");
      }
    } catch (err) {
      console.error("Failed to send OTP:", err);
      toast.error("Network error. Could not dispatch OTP.");
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Step 2: Resend Registration OTP
  const handleResendRegistrationOtp = async () => {
    if (otpCountdown > 0 || isSendingOtp || !pendingPayload) return;
    setIsSendingOtp(true);
    try {
      const res = await fetch("/api/auth/send-registration-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: pendingPayload.phone,
          email: pendingPayload.email,
          name: pendingPayload.name,
          role: "mtp",
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setOtpCountdown(60);
        setRegistrationOtp("");
        toast.success(data.message || "A new 6-digit OTP code has been dispatched.");
      } else {
        toast.error(data.error || "Failed to resend verification code.");
      }
    } catch (err) {
      toast.error("Network error. Failed to resend code.");
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Step 3: Verify OTP and finalize MTP Registration
  const handleVerifyAndRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = registrationOtp.trim();
    if (!cleanOtp || cleanOtp.length < 4) {
      toast.error("Please enter the 6-digit verification code.");
      return;
    }
    if (!pendingPayload) {
      toast.error("Registration session expired. Please fill the form again.");
      setShowOtpModal(false);
      return;
    }

    setIsVerifyingOtp(true);

    try {
      const res = await fetch("/api/mtp/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...pendingPayload,
          otp: cleanOtp,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        clearDraft(MTP_DRAFT_KEY);
        setDraftSavedAt(0);
        const finalData = data.data || pendingPayload;
        // Save session tokens for instant dashboard access
        if (data.token) {
          localStorage.removeItem("ammaseva_user_token");
          localStorage.removeItem("ammaseva_user_details");
          localStorage.setItem("ammaseva_caretaker_token", data.token);
          localStorage.setItem("ammaseva_caretaker_details", JSON.stringify(data.caretaker || finalData));
        }
        setSubmittedData(finalData);
        setShowOtpModal(false);
        setRegistrationOtp("");
        // Clean all form fields so the form is completely reset
        setName("");
        setPhone("");
        setEmail("");
        setAge("");
        setSelectedState("Telangana");
        setLocality(REGIONAL_CONFIG["Telangana"]?.zones[0] || "Ameerpet / SR Nagar");
        setCustomAddress("");
        setCustomStateName("");
        setCustomCityName("");
        setAadhaar("");
        setEmergencyContactName("");
        setEmergencyContactPhone("");
        setSkillsSummary("");
        setProfilePhoto("");
        setAadhaarDoc("");
        setPanDoc("");
        setDrivingLicenseDoc("");
        setTenthCertificateDoc("");
        setPoliceVerificationDoc("");
        setShowSuccessModal(true);
        try {
          confetti({
            particleCount: 120,
            spread: 80,
            origin: { y: 0.6 },
          });
        } catch (e) {}
        toast.success("MTP Registration verified & submitted successfully!");
      } else {
        toast.error(data.error || "Verification failed. Please check the code and try again.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Network error during verification. Please try again.");
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  return (
    <SiteLayout>
      {/* Hero Header Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#fbfbfe] via-cream/30 to-white py-8 sm:py-10 border-b border-border/40">
        <div className="absolute top-0 right-0 -z-10 h-96 w-96 rounded-full bg-gold/10 blur-3xl opacity-60" />
        <div className="absolute top-20 left-10 -z-10 h-80 w-80 rounded-full bg-primary/5 blur-3xl opacity-60" />

        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-12 text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-3.5 py-1 text-xs font-bold text-gold tracking-wider uppercase mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            Hyderabad&apos;s Multi Tasking Professionals (MTP)
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <h1 className="text-4xl font-extrabold leading-tight text-primary sm:text-5xl lg:text-6xl font-display">
                Earn with Purpose. <br />
                <span className="text-gold italic font-medium">Work with Total Flexibility.</span>
              </h1>
              <p className="max-w-3xl text-base sm:text-lg text-slate-600 leading-relaxed">
                Join Amma Seva as an <strong>MTP (Multi Tasking Professional)</strong>. Anyone can register to provide on-demand support — from <strong>patient hospital dropping &amp; escort</strong> to <strong>elderly walking, medicine errands, and flexible homecare shifts</strong> across Hyderabad.
              </p>

              {/* Badges row */}
              <div className="pt-2 flex flex-wrap gap-2.5 sm:gap-3 text-xs font-semibold text-primary">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs">
                  <Clock className="h-4 w-4 text-gold" /> Choose Your Own Hours
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs">
                  <Award className="h-4 w-4 text-gold" /> Weekly Direct Payouts
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs">
                  <MapPin className="h-4 w-4 text-gold" /> Hyperlocal Neighborhood Gigs
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs">
                  <ShieldCheck className="h-4 w-4 text-gold" /> Official Amma Seva Digital ID
                </span>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white/90 backdrop-blur-md rounded-2xl border border-gold/30 p-5 sm:p-6 shadow-xl space-y-3.5 text-left">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-gold/15 flex items-center justify-center text-gold font-bold">
                  <Car className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-gold">Fast Track Onboarding</div>
                  <div className="text-lg font-bold text-primary font-display">Instant Registration</div>
                </div>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Fill the form below in 2 minutes. Our Hyderabad Care Coordination desk will verify and activate your profile within 4–12 hours.
              </p>
              <a
                href="#register-form"
                className="w-full inline-flex items-center justify-center gap-2 btn-gold py-2.5 text-sm font-bold shadow-md"
              >
                Register as MTP Now <ChevronRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* What is an MTP & Tasks Grid */}
      <section className="py-8 sm:py-10 bg-white border-b border-border/40">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-12 text-left">
          <div className="max-w-3xl mb-6 sm:mb-8">
            <h2 className="gold-rule text-3xl font-extrabold text-primary sm:text-4xl font-display">
              What Does an MTP Do?
            </h2>
            <p className="mt-2 text-base text-slate-600">
              MTPs are versatile, compassionate problem-solvers who assist local families with everyday care, logistics, and mobility tasks:
            </p>
          </div>

          {isLoadingTasks ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-44 rounded-2xl bg-slate-100 border border-slate-200" />
              ))}
            </div>
          ) : mtpTasks.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 text-slate-400">
              No active MTP task categories available currently.
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {mtpTasks.map((item) => (
                <div
                  key={item.id}
                  className="group relative rounded-2xl border border-slate-200/80 bg-background p-6 transition-all duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-xl"
                >
                  <div className="text-2xl mb-3">{item.icon || "🚗"}</div>
                  <h3 className="text-lg font-bold text-primary font-display mb-2 group-hover:text-gold transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-500 leading-relaxed">{item.description}</p>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-gold">
                    <span>{item.shiftType || "Part-time / On-Demand"}</span>
                    <span>{item.earningEstimate || "₹300 - ₹1,500 / task"}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Why Join Benefits */}
      <section className="py-8 sm:py-10 bg-cream/35 border-b border-border/40">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-12 text-left">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary uppercase tracking-wider">
                Why Join Amma Seva
              </span>
              <h2 className="text-3xl font-extrabold text-primary sm:text-4xl font-display leading-tight">
                Designed for Part-Timers, Students &amp; Professionals
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Whether you have 2 spare hours every morning, want to do weekend runs, or seek daily shift opportunities — Amma Seva connects you with verified families right in your neighborhood.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-3">
                  <div className="mt-1 h-5 w-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <strong className="text-sm text-primary block">No Rigid Medical Degree Required</strong>
                    <span className="text-xs text-slate-500">Basic empathy, punctual attitude, and valid ID are all you need to start.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="mt-1 h-5 w-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <strong className="text-sm text-primary block">Direct UPI / Bank Payouts</strong>
                    <span className="text-xs text-slate-500">Fast, transparent payments credited every week with zero hidden deductions.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="mt-1 h-5 w-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <strong className="text-sm text-primary block">Verified Safe Patient Families</strong>
                    <span className="text-xs text-slate-500">All client bookings are pre-screened and logged on our central system.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* How It Works Steps */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm">
              <h3 className="text-xl font-bold text-primary font-display mb-5">
                How Onboarding Works (4 Simple Steps)
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 space-y-1.5">
                  <div className="h-8 w-8 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs">
                    01
                  </div>
                  <h4 className="font-bold text-primary text-sm">Register Online</h4>
                  <p className="text-xs text-slate-500">Fill your contact, preferred localities and task interests below.</p>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 space-y-1.5">
                  <div className="h-8 w-8 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs">
                    02
                  </div>
                  <h4 className="font-bold text-primary text-sm">Quick Phone Check</h4>
                  <p className="text-xs text-slate-500">Our coordinator verifies your ID and gives a 10-min safety briefing.</p>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 space-y-1.5">
                  <div className="h-8 w-8 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs">
                    03
                  </div>
                  <h4 className="font-bold text-primary text-sm">Receive Gig Alerts</h4>
                  <p className="text-xs text-slate-500">Get nearby task requests via WhatsApp or phone call. Accept what fits.</p>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 space-y-1.5">
                  <div className="h-8 w-8 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs">
                    04
                  </div>
                  <h4 className="font-bold text-primary text-sm">Complete &amp; Get Paid</h4>
                  <p className="text-xs text-slate-500">Deliver quality care and receive direct payouts to your account.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Registration Form Section */}
      <section id="register-form" className="py-8 sm:py-10 bg-slate-50/60 border-t border-slate-100">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-12">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-10 lg:p-12 shadow-xl shadow-slate-900/5 text-left space-y-8">
            <div className="border-b border-slate-100 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-gold font-bold text-xs uppercase tracking-wider mb-1.5">
                  <Briefcase className="h-4 w-4" /> Official Registration Form
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-primary font-display tracking-tight">
                  MTP Registration — Amma Seva Network
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Fill in your accurate details below. No application fees. Safe, transparent and flexible.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-8">
                
                <RegistrationStepper
                  steps={MTP_STEPS}
                  current={regStep}
                  onStepClick={goToMtpStep}
                  draftSavedAt={draftSavedAt}
                  onClearDraft={clearMtpDraft}
                />

                {/* STEP 1: Personal details */}
                <div className={regStep === 0 ? "space-y-8" : "hidden"}>
                {/* 1. Basic Personal Info (3 in a Row) */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-gold" /> 1. Personal &amp; Contact Details
                    </h3>
                    <span className="text-[11px] text-slate-400 font-medium">Fields with * are mandatory</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="mtp-name-input"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(sanitizeName(e.target.value))}
                        placeholder="e.g. Ramesh Kumar / Anitha Reddy"
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Mobile / WhatsApp Number <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <div className="absolute left-2.5 flex items-center gap-1 text-[11px] font-bold text-slate-600 border-r border-slate-200 pr-1.5 pointer-events-none">
                          <span>🇮🇳</span>
                          <span>+91</span>
                        </div>
                        <input
                          id="mtp-phone-input"
                          type="tel"
                          inputMode="numeric"
                          required
                          maxLength={10}
                          value={phone}
                          onChange={(e) => setPhone(sanitizeIndianPhone(e.target.value))}
                          placeholder="10-digit mobile"
                          className="w-full h-11 pl-14 pr-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm text-slate-800 font-mono font-bold placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Email Address <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="mtp-email-input"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value.toLowerCase().trim())}
                        placeholder="yourname@gmail.com"
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Gender
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-800 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium cursor-pointer"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Age (Years)
                      </label>
                      <input
                        id="mtp-age-input"
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={age}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 2);
                          setAge(val);
                        }}
                        placeholder="e.g. 25"
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Aadhaar Number <span className="text-slate-400 font-normal">(12 Digits)</span>
                      </label>
                      <input
                        id="mtp-aadhaar-input-number"
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        value={aadhaar}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 12);
                          setAadhaar(val);
                        }}
                        placeholder="12-digit Aadhaar Number"
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium"
                      />
                    </div>
                  </div>
                </div>

                </div>

                {/* STEP 2: Address & work */}
                <div className={regStep === 1 ? "space-y-8" : "hidden"}>
                {/* 2. Locality, Transport & Work Preferences (3 in a Row) */}
                <div className="space-y-4 pt-6 border-t border-slate-100">
                  <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-gold" /> 2. Operating State, Locality &amp; Transport
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {/* Operating State / Region */}
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Operating State / Region <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={selectedState}
                        onChange={(e) => handleStateSelect(e.target.value)}
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-800 font-bold focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all cursor-pointer"
                      >
                        {Object.entries(REGIONAL_CONFIG).map(([key, config]) => (
                          <option key={key} value={key}>
                            {config.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Preferred Zone / Area (Dynamic based on selected state) */}
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Preferred Zone / Locality <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={locality}
                        onChange={(e) => setLocality(e.target.value)}
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-800 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium cursor-pointer"
                      >
                        {(REGIONAL_CONFIG[selectedState]?.zones || []).map((zone) => (
                          <option key={zone} value={zone}>
                            {zone}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* If Selected State is Other, show Custom State & City inputs */}
                    {selectedState === "Other" && (
                      <>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            State Name <span className="text-rose-500">*</span>
                          </label>
                          <input
                            id="mtp-custom-state-input"
                            type="text"
                            required
                            value={customStateName}
                            onChange={(e) => setCustomStateName(e.target.value)}
                            placeholder="e.g. Karnataka / Maharashtra"
                            className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm text-slate-800 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            City / District <span className="text-rose-500">*</span>
                          </label>
                          <input
                            id="mtp-custom-city-input"
                            type="text"
                            required
                            value={customCityName}
                            onChange={(e) => setCustomCityName(e.target.value)}
                            placeholder="e.g. Bengaluru / Pune"
                            className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm text-slate-800 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium"
                          />
                        </div>
                      </>
                    )}

                    {/* Conditional Custom Address / Other Locality Field */}
                    {isOtherLocality && (
                      <div className="col-span-1 sm:col-span-2 lg:col-span-3">
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-gold" /> Specify Your Exact Area / Full Address <span className="text-rose-500">*</span>
                          </span>
                          <span className="text-[11px] text-emerald-600 font-semibold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                            Saved directly to Database
                          </span>
                        </label>
                        <input
                          id="mtp-custom-address-input"
                          type="text"
                          required
                          value={customAddress}
                          onChange={(e) => setCustomAddress(e.target.value)}
                          placeholder={
                            selectedState === "Tamil Nadu"
                              ? "e.g. Flat 4B, Ruby Enclave, Gandhi Road, Tambaram / T. Nagar, Chennai - 600045"
                              : selectedState === "Andhra Pradesh"
                              ? "e.g. Door No. 12-4-8, Benz Circle / Brodipet / Amaravathi Rd, Vijayawada - 520010"
                              : selectedState === "Telangana"
                              ? "e.g. Plot 104, Green Meadows, Narsingi / Manikonda / Miyapur, Hyderabad - 500075"
                              : "e.g. Door / Flat No, Street, Landmark, Colony, City & Pincode"
                          }
                          className="w-full h-11 rounded-xl border-2 border-gold/50 bg-amber-50/20 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/20 outline-none transition-all font-medium shadow-sm"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Vehicle Available
                      </label>
                      <select
                        value={vehicle}
                        onChange={(e) => {
                          const val = e.target.value;
                          setVehicle(val);
                          if (val === "No Vehicle (Public Transport / Walking)") {
                            setDrivingLicense("No");
                          }
                        }}
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-800 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium cursor-pointer"
                      >
                        <option value="Two-wheeler (Bike / Scooty)">Two-wheeler (Bike / Scooty)</option>
                        <option value="Four-wheeler (Car)">Four-wheeler (Car)</option>
                        <option value="No Vehicle (Public Transport / Walking)">No Vehicle (Public Transport / Walking)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Driving License Status {vehicle === "No Vehicle (Public Transport / Walking)" && <span className="text-slate-400 font-normal text-[11px] lowercase">(disabled)</span>}
                      </label>
                      <select
                        disabled={vehicle === "No Vehicle (Public Transport / Walking)"}
                        value={vehicle === "No Vehicle (Public Transport / Walking)" ? "No" : drivingLicense}
                        onChange={(e) => setDrivingLicense(e.target.value)}
                        className={`w-full h-11 rounded-xl border px-3 text-sm transition-all font-medium ${
                          vehicle === "No Vehicle (Public Transport / Walking)"
                            ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed select-none"
                            : "border-slate-200 bg-slate-50/60 text-slate-800 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none cursor-pointer"
                        }`}
                      >
                        <option value="Yes">Yes, Active License</option>
                        <option value="No">No Driving License</option>
                        <option value="Learning">Learning / Applied</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Availability Preference
                      </label>
                      <select
                        value={availability}
                        onChange={(e) => setAvailability(e.target.value)}
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-800 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium cursor-pointer"
                      >
                        <option value="Part-time (Flexible)">Part-time (Flexible / On-Demand)</option>
                        <option value="Part-time (Morning Shifts)">Part-time (Morning Shifts)</option>
                        <option value="Part-time (Evening Shifts)">Part-time (Evening Shifts)</option>
                        <option value="Weekends Only (Sat/Sun)">Weekends Only (Sat/Sun)</option>
                        <option value="Full-time (12h Shifts)">Full-time (12h Shifts)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Prior Work Experience
                      </label>
                      <select
                        value={experience}
                        onChange={(e) => setExperience(e.target.value)}
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm text-slate-800 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium cursor-pointer"
                      >
                        <option value="Fresher / Ready to Learn">Fresher / Ready to Learn</option>
                        <option value="1-2 Years Experience">1-2 Years Experience</option>
                        <option value="3-5 Years Experience">3-5 Years Experience</option>
                        <option value="5+ Years Healthcare/Driver/Helper">5+ Years Healthcare / Driver / Helper</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Emergency Contact Person <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="mtp-emergency-name-input"
                        type="text"
                        required
                        value={emergencyContactName}
                        onChange={(e) => setEmergencyContactName(sanitizeName(e.target.value))}
                        placeholder="e.g. Suresh Kumar (Brother)"
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Emergency Mobile Number <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <div className="absolute left-2.5 flex items-center gap-1 text-[11px] font-bold text-slate-600 border-r border-slate-200 pr-1.5 pointer-events-none">
                          <span>🇮🇳</span>
                          <span>+91</span>
                        </div>
                        <input
                          id="mtp-emergency-phone-input"
                          type="tel"
                          inputMode="numeric"
                          required
                          maxLength={10}
                          value={emergencyContactPhone}
                          onChange={(e) => setEmergencyContactPhone(sanitizeIndianPhone(e.target.value))}
                          placeholder="10-digit mobile"
                          className="w-full h-11 pl-14 pr-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm text-slate-800 font-mono font-bold placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all"
                        />
                      </div>
                    </div>

                    {/* Full-width Bio */}
                    <div className="col-span-1 sm:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Languages Spoken &amp; Short Bio <span className="text-slate-400 font-normal">(Optional)</span>
                      </label>
                      <textarea
                        rows={2}
                        value={skillsSummary}
                        onChange={(e) => setSkillsSummary(e.target.value)}
                        placeholder="e.g. Fluent in Telugu and Hindi. Familiar with Banjara Hills & Gachibowli routes. Gentle and patient with elderly."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15 outline-none transition-all resize-none font-medium"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Preferred Tasks / Roles (3 in a Row Grid) */}
                <div id="mtp-roles-section" className="space-y-3.5 pt-6 border-t border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-gold" /> 3. Select Tasks You Can Perform
                    </h3>
                    <span className="text-[11px] text-slate-400 font-semibold">Select all tasks that match your skills</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {mtpTasks.map((t) => {
                      const roleLabel = `${t.icon || "🚗"} ${t.title}`;
                      const isChecked = selectedRoles.includes(roleLabel) || selectedRoles.includes(t.title);
                      return (
                        <div
                          key={t.id}
                          onClick={() => toggleRole(roleLabel)}
                          className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all duration-200 ${
                            isChecked
                              ? "border-gold bg-gold/10 text-primary font-medium shadow-xs ring-1 ring-gold/40"
                              : "border-slate-200 bg-slate-50/40 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleRole(roleLabel)}
                            className="mt-0.5 h-4 w-4 rounded text-gold focus:ring-gold border-slate-300 pointer-events-none shrink-0"
                          />
                          <div className="text-xs leading-relaxed min-w-0 flex-1">
                            <span className="font-bold text-primary block truncate">{roleLabel}</span>
                            <span className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{t.description}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                </div>

                {/* STEP 3: Appointment letter (auto-filled, print, sign, upload next) */}
                {regStep === 2 && (
                  <AppointmentLetterStep
                    role="mtp"
                    name={name}
                    phone={phone}
                    email={email}
                    referenceNo={referenceNo}
                    onReference={setReferenceNo}
                  />
                )}

                {/* STEP 4: Documents + signed letter + terms + submit */}
                <div className={regStep === 3 ? "space-y-8" : "hidden"}>
                <SignedLetterTile
                  file={signedLetter}
                  onPick={(e) => handleFileUpload(e, setSignedLetter, setSignedLetterName)}
                  onRemove={() => { setSignedLetter(""); setSignedLetterName(""); }}
                />
                {/* 4. Document Uploads & KYC Verification (3 in a Row on Desktop) */}
                <div id="mtp-docs-section" className="space-y-4 pt-6 border-t border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-gold" /> 4. Document Uploads &amp; KYC Verification
                    </h3>
                    <span className="text-[11px] text-slate-400 font-semibold">Accepted: JPG, PNG, PDF (Max 10MB)</span>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    Please upload clear photos or scanned copies of your official documents for fast-track profile verification and direct payout processing.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {/* 0. Passport / Profile Photo (For Official ID Card) */}
                    <div className={`rounded-2xl border p-4 transition-all flex flex-col justify-between ${profilePhoto ? 'border-[#c9a24c] bg-amber-50/40 shadow-xs ring-1 ring-[#c9a24c]/40' : 'border-slate-200 bg-slate-50/50'}`}>
                      <div className="flex items-start gap-3">
                        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl overflow-hidden border ${profilePhoto ? 'border-[#c9a24c] bg-white shadow-xs' : 'border-slate-200 bg-white text-gold shadow-xs'}`}>
                          {profilePhoto ? (
                            <img src={profilePhoto} alt="Profile preview" className="h-full w-full object-cover" />
                          ) : (
                            <Sparkles className="h-6 w-6 text-gold" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary truncate">Profile Photo</span>
                            <span className="rounded-md bg-amber-100 text-[#091438] px-1.5 py-0.5 text-[10px] font-black shrink-0 border border-[#c9a24c]/30">ID Card Badge</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">Formal portrait for Amma Seva ID Card</p>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-200/60">
                        {profilePhoto ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium truncate">
                              <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                              <span className="truncate max-w-[130px] font-bold text-emerald-700">{profilePhotoName || "Photo Attached"}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <label htmlFor="mtp-photo-input" className="text-[10px] font-bold text-primary hover:underline cursor-pointer bg-white px-2 py-0.5 rounded-lg border border-slate-200 shadow-2xs">Change</label>
                              <button type="button" onClick={() => { setProfilePhoto(""); setProfilePhotoName(""); }} className="text-rose-600 hover:bg-rose-50 p-1 rounded-lg cursor-pointer" title="Remove"><Trash2 className="h-3 w-3" /></button>
                            </div>
                          </div>
                        ) : (
                          <label htmlFor="mtp-photo-input" className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#c9a24c]/70 bg-white py-2 text-xs font-bold text-[#091438] hover:border-[#c9a24c] hover:bg-amber-50/50 transition-all cursor-pointer">
                            <Upload className="h-3.5 w-3.5 text-gold" />
                            <span>Upload Profile Photo</span>
                          </label>
                        )}
                        <input id="mtp-photo-input" type="file" accept="image/*" onChange={(e) => handleFileUpload(e, setProfilePhoto, setProfilePhotoName)} className="hidden" />
                      </div>
                    </div>

                    {/* 1. Aadhaar Card (Required) */}
                    <div className={`rounded-2xl border p-4 transition-all flex flex-col justify-between ${aadhaarDoc ? 'border-emerald-300 bg-emerald-50/40 shadow-xs' : 'border-slate-200 bg-slate-50/50'}`}>
                      <div className="flex items-start gap-3">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${aadhaarDoc ? 'bg-emerald-500 text-white' : 'bg-white text-primary border border-slate-200 shadow-xs'}`}>
                          {aadhaarDoc ? <CheckCircle2 className="h-5 w-5" /> : <FileText className="h-5 w-5 text-gold" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary truncate">Aadhaar Card</span>
                            <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 shrink-0">Required *</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">Front/Back or PDF</p>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-200/60">
                        {aadhaarDoc ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium truncate">
                              <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                              <span className="truncate max-w-[130px]">{aadhaarDocName || "Attached"}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <label htmlFor="mtp-aadhaar-input" className="text-[10px] font-bold text-primary hover:underline cursor-pointer bg-white px-2 py-0.5 rounded-lg border border-slate-200 shadow-2xs">Change</label>
                              <button type="button" onClick={() => { setAadhaarDoc(""); setAadhaarDocName(""); }} className="text-rose-600 hover:bg-rose-50 p-1 rounded-lg cursor-pointer" title="Remove"><Trash2 className="h-3 w-3" /></button>
                            </div>
                          </div>
                        ) : (
                          <label htmlFor="mtp-aadhaar-input" className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white py-2 text-xs font-bold text-slate-700 hover:border-gold hover:text-primary transition-all cursor-pointer hover:bg-gold/5">
                            <Upload className="h-3.5 w-3.5 text-gold" />
                            <span>Upload Aadhaar</span>
                          </label>
                        )}
                        <input id="mtp-aadhaar-input" type="file" accept="image/*,application/pdf" onChange={(e) => handleFileUpload(e, setAadhaarDoc, setAadhaarDocName)} className="hidden" />
                      </div>
                    </div>

                    {/* 2. PAN Card (Required) */}
                    <div className={`rounded-2xl border p-4 transition-all flex flex-col justify-between ${panDoc ? 'border-emerald-300 bg-emerald-50/40 shadow-xs' : 'border-slate-200 bg-slate-50/50'}`}>
                      <div className="flex items-start gap-3">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${panDoc ? 'bg-emerald-500 text-white' : 'bg-white text-primary border border-slate-200 shadow-xs'}`}>
                          {panDoc ? <CheckCircle2 className="h-5 w-5" /> : <CreditCard className="h-5 w-5 text-gold" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary truncate">PAN Card</span>
                            <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 shrink-0">Required *</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">For direct bank payouts</p>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-200/60">
                        {panDoc ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium truncate">
                              <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                              <span className="truncate max-w-[130px]">{panDocName || "Attached"}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <label htmlFor="mtp-pan-input" className="text-[10px] font-bold text-primary hover:underline cursor-pointer bg-white px-2 py-0.5 rounded-lg border border-slate-200 shadow-2xs">Change</label>
                              <button type="button" onClick={() => { setPanDoc(""); setPanDocName(""); }} className="text-rose-600 hover:bg-rose-50 p-1 rounded-lg cursor-pointer" title="Remove"><Trash2 className="h-3 w-3" /></button>
                            </div>
                          </div>
                        ) : (
                          <label htmlFor="mtp-pan-input" className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white py-2 text-xs font-bold text-slate-700 hover:border-gold hover:text-primary transition-all cursor-pointer hover:bg-gold/5">
                            <Upload className="h-3.5 w-3.5 text-gold" />
                            <span>Upload PAN</span>
                          </label>
                        )}
                        <input id="mtp-pan-input" type="file" accept="image/*,application/pdf" onChange={(e) => handleFileUpload(e, setPanDoc, setPanDocName)} className="hidden" />
                      </div>
                    </div>

                    {/* 3. Driving Licence (Optional) */}
                    <div className={`rounded-2xl border p-4 transition-all flex flex-col justify-between ${drivingLicenseDoc ? 'border-emerald-300 bg-emerald-50/40 shadow-xs' : 'border-slate-200 bg-slate-50/50'}`}>
                      <div className="flex items-start gap-3">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${drivingLicenseDoc ? 'bg-emerald-500 text-white' : 'bg-white text-primary border border-slate-200 shadow-xs'}`}>
                          {drivingLicenseDoc ? <CheckCircle2 className="h-5 w-5" /> : <Car className="h-5 w-5 text-gold" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary truncate">Driving Licence</span>
                            <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">Optional</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">For escort &amp; dropping gigs</p>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-200/60">
                        {drivingLicenseDoc ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium truncate">
                              <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                              <span className="truncate max-w-[130px]">{drivingLicenseDocName || "Attached"}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <label htmlFor="mtp-dl-input" className="text-[10px] font-bold text-primary hover:underline cursor-pointer bg-white px-2 py-0.5 rounded-lg border border-slate-200 shadow-2xs">Change</label>
                              <button type="button" onClick={() => { setDrivingLicenseDoc(""); setDrivingLicenseDocName(""); }} className="text-rose-600 hover:bg-rose-50 p-1 rounded-lg cursor-pointer" title="Remove"><Trash2 className="h-3 w-3" /></button>
                            </div>
                          </div>
                        ) : (
                          <label htmlFor="mtp-dl-input" className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white py-2 text-xs font-bold text-slate-700 hover:border-gold hover:text-primary transition-all cursor-pointer hover:bg-gold/5">
                            <Upload className="h-3.5 w-3.5 text-gold" />
                            <span>Upload Driving Licence</span>
                          </label>
                        )}
                        <input id="mtp-dl-input" type="file" accept="image/*,application/pdf" onChange={(e) => handleFileUpload(e, setDrivingLicenseDoc, setDrivingLicenseDocName)} className="hidden" />
                      </div>
                    </div>

                    {/* 4. 10th Certificate (Optional) */}
                    <div className={`rounded-2xl border p-4 transition-all flex flex-col justify-between ${tenthCertificateDoc ? 'border-emerald-300 bg-emerald-50/40 shadow-xs' : 'border-slate-200 bg-slate-50/50'}`}>
                      <div className="flex items-start gap-3">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tenthCertificateDoc ? 'bg-emerald-500 text-white' : 'bg-white text-primary border border-slate-200 shadow-xs'}`}>
                          {tenthCertificateDoc ? <CheckCircle2 className="h-5 w-5" /> : <GraduationCap className="h-5 w-5 text-gold" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary truncate">10th Certificate</span>
                            <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">Optional</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">Marksheet or qualification</p>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-200/60">
                        {tenthCertificateDoc ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium truncate">
                              <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                              <span className="truncate max-w-[130px]">{tenthCertificateDocName || "Attached"}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <label htmlFor="mtp-10th-input" className="text-[10px] font-bold text-primary hover:underline cursor-pointer bg-white px-2 py-0.5 rounded-lg border border-slate-200 shadow-2xs">Change</label>
                              <button type="button" onClick={() => { setTenthCertificateDoc(""); setTenthCertificateDocName(""); }} className="text-rose-600 hover:bg-rose-50 p-1 rounded-lg cursor-pointer" title="Remove"><Trash2 className="h-3 w-3" /></button>
                            </div>
                          </div>
                        ) : (
                          <label htmlFor="mtp-10th-input" className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white py-2 text-xs font-bold text-slate-700 hover:border-gold hover:text-primary transition-all cursor-pointer hover:bg-gold/5">
                            <Upload className="h-3.5 w-3.5 text-gold" />
                            <span>Upload 10th Certificate</span>
                          </label>
                        )}
                        <input id="mtp-10th-input" type="file" accept="image/*,application/pdf" onChange={(e) => handleFileUpload(e, setTenthCertificateDoc, setTenthCertificateDocName)} className="hidden" />
                      </div>
                    </div>

                    {/* 5. Police Verification Certificate (Required / Priority) - Spans 2 cols on desktop */}
                    <div className={`rounded-2xl border p-4 sm:col-span-2 lg:col-span-2 transition-all flex flex-col justify-between ${policeVerificationDoc ? 'border-emerald-300 bg-emerald-50/40 shadow-xs' : 'border-slate-200 bg-slate-50/50'}`}>
                      <div className="flex items-start gap-3">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${policeVerificationDoc ? 'bg-emerald-500 text-white' : 'bg-white text-primary border border-slate-200 shadow-xs'}`}>
                          {policeVerificationDoc ? <CheckCircle2 className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5 text-gold" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary truncate">Police Verification Certificate (PCC)</span>
                            <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 shrink-0">Required *</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">Police clearance certificate (PCC), acknowledgment copy, or character certificate</p>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-200/60">
                        {policeVerificationDoc ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium truncate">
                              <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                              <span className="truncate">{policeVerificationDocName || "Police Verification Attached"}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <label htmlFor="mtp-pcc-input" className="text-[10px] font-bold text-primary hover:underline cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">Change</label>
                              <button type="button" onClick={() => { setPoliceVerificationDoc(""); setPoliceVerificationDocName(""); }} className="text-rose-600 hover:bg-rose-50 p-1 rounded-lg cursor-pointer" title="Remove"><Trash2 className="h-3.5 w-3.5" /></button>
                            </div>
                          </div>
                        ) : (
                          <label htmlFor="mtp-pcc-input" className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 hover:border-gold hover:text-primary transition-all cursor-pointer hover:bg-gold/5">
                            <Upload className="h-3.5 w-3.5 text-gold" />
                            <span>Upload Police Verification Certificate</span>
                          </label>
                        )}
                        <input id="mtp-pcc-input" type="file" accept="image/*,application/pdf" onChange={(e) => handleFileUpload(e, setPoliceVerificationDoc, setPoliceVerificationDocName)} className="hidden" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Terms & Conditions agreement */}
                <div id="mtp-terms" className="pt-2">
                  <StaffTermsAgreement
                    checked={agreeTerms}
                    attention={termsAttention && !agreeTerms}
                    onChange={(v) => {
                      setAgreeTerms(v);
                      if (v) setTermsAttention(false);
                    }}
                  />
                </div>

                {/* Submit Action */}
                <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-[11px] text-slate-400 max-w-md leading-relaxed">
                    🔒 By registering, you agree to undergo standard identity verification and adhere to the Amma Seva professional code of conduct.
                  </div>

                  <button
                    type="submit"
                    disabled={isSendingOtp}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 btn-gold px-9 py-3.5 text-sm font-bold shadow-lg shadow-gold/25 cursor-pointer disabled:opacity-50 hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    {isSendingOtp ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" /> Sending Verification Code...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" /> Submit MTP Registration
                      </>
                    )}
                  </button>
                </div>
                </div>

                {/* Step navigation */}
                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
                  {regStep > 0 ? (
                    <button
                      type="button"
                      onClick={() => goToMtpStep(regStep - 1)}
                      className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-xs sm:text-sm font-bold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
                    >
                      ← Back
                    </button>
                  ) : <span />}
                  {regStep < 3 && (
                    <button
                      type="button"
                      onClick={goNextMtpStep}
                      disabled={checkingStep}
                      className="inline-flex items-center gap-2 btn-gold px-9 py-3.5 text-sm font-bold shadow-lg shadow-gold/25 cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-wait"
                    >
                      {checkingStep ? "Checking…" : ["Next: Address & Work", "Next: Appointment Letter", "Next: Upload Documents"][regStep]} →
                    </button>
                  )}
                </div>
              </form>
            </div>
        </div>
      </section>

      {/* MTP Frequently Asked Questions */}
      <section className="py-14 sm:py-20 bg-cream/35 border-t border-border/40 text-left">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-12">
          
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border border-slate-200 bg-white text-xs font-bold text-primary uppercase tracking-wider shadow-2xs">
              <HelpCircle className="h-3.5 w-3.5 text-gold" /> MTP Support &amp; FAQ
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-primary font-display">
              Frequently Asked Questions about MTP
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              Everything you need to know about joining, earning, and working as a Multi Tasking Professional.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 items-start">
            {[
              {
                q: "What does an MTP (Multi Tasking Professional) do?",
                a: "MTPs handle flexible local assistance tasks including: safely accompanying seniors or patients for hospital doctor visits & dropping, picking up urgent medicines/prescriptions, assisting elders with morning walks, and providing part-time mother/newborn home support."
              },
              {
                q: "Who is eligible to join as an MTP?",
                a: "Anyone aged 18+ with a valid Aadhaar card, clean background, and compassionate mindset. Students, gig workers, part-timers, drivers, attendants, and home helpers can all register."
              },
              {
                q: "Do I need a bike or car to join?",
                a: "Having a two-wheeler (bike/scooty) is a great plus for patient dropping and medicine delivery, but is not mandatory. You can also accept walking and home-attendant shifts in your immediate locality."
              },
              {
                q: "How and when do I get paid?",
                a: "Payouts are transferred directly to your bank account or UPI every week. Rates range from ₹300 for quick errand runs to ₹800–₹1,500+ for hospital escorts and half-day shifts."
              },
              {
                q: "Is there any registration or platform fee?",
                a: "No! Registration with Amma Seva is 100% free. We never charge any upfront fees or registration deposits from our care professionals."
              },
              {
                q: "How quickly can I start receiving gig alerts?",
                a: "Once you submit your form and KYC documents, our Hyderabad Care Coordination desk reviews and approves your profile within 4–12 hours. You will then receive nearby task alerts directly on WhatsApp or via phone."
              }
            ].map((faq, i) => (
              <details
                key={i}
                className="group rounded-2xl border border-slate-200/90 bg-white p-5 hover:border-gold/70 transition-all duration-300 open:border-gold/80 open:shadow-[0_10px_25px_-5px_rgba(201,162,76,0.15)] hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-primary group-open:text-gold transition-colors select-none outline-none">
                  <span className="pr-4">{faq.q}</span>
                  <ChevronRight className="h-4 w-4 text-gold/80 transition-transform group-open:rotate-90 shrink-0" />
                </summary>
                <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed pl-3.5 border-l-2 border-gold/40">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>

          {/* Full-width Help & Coordinator Banner */}
          <div className="mt-10 rounded-3xl bg-[#0b183b] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl border border-white/10">
            <div className="space-y-1.5 text-center sm:text-left">
              <div className="font-bold font-display text-lg sm:text-xl text-white flex items-center justify-center sm:justify-start gap-2">
                <Sparkles className="h-4 w-4 text-gold" />
                Have more questions about joining MTP?
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Call or WhatsApp our Hyderabad care coordination desk directly: <strong className="text-gold">{contact.PHONE}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
              <a
                href={`https://wa.me/${contact.WHATSAPP}?text=Hi%20Amma%20Seva%20Team,%20I%20have%20questions%20about%20the%20MTP%20Registration.`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-600 transition-all whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp Us
              </a>
              <a
                href={`tel:${contact.PHONE_TEL}`}
                className="inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#b08b3a] transition-all whitespace-nowrap"
              >
                <Phone className="h-4 w-4" /> Call Coordinator
              </a>
            </div>
          </div>

        </div>
      </section>

      {/* OTP Verification Modal for Registration */}
      {showOtpModal && pendingPayload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 sm:p-7 shadow-2xl border-2 border-gold/40 text-center animate-in zoom-in-95 duration-200 space-y-4 my-auto">
            
            {/* Close Button */}
            <button
              type="button"
              onClick={() => {
                if (!isVerifyingOtp) setShowOtpModal(false);
              }}
              className="absolute top-4 right-4 h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Lock / Key Icon */}
            <div className="space-y-1.5 pt-1">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-gradient-to-tr from-[#091438] via-[#1e2a5a] to-[#091438] text-gold flex items-center justify-center shadow-md border border-gold/30">
                <Lock className="h-6 w-6 text-gold" />
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-primary font-display tracking-tight">
                Verify OTP to Complete
              </h2>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                Enter the 6-digit verification code sent to your registered mobile and email.
              </p>
            </div>

            {/* Destination Badges */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700 text-left">
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-slate-500 shrink-0">📱 Mobile:</span>
                <span className="font-bold text-primary font-mono truncate">+91 {pendingPayload.phone}</span>
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-slate-500 shrink-0">✉️ Email:</span>
                <span className="font-bold text-primary truncate">{pendingPayload.email}</span>
              </div>
            </div>

            {/* OTP Input Form */}
            <form onSubmit={handleVerifyAndRegister} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1 text-left">
                  Enter 6-Digit OTP Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  maxLength={6}
                  value={registrationOtp}
                  onChange={(e) => setRegistrationOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="• • • • • •"
                  className="w-full h-12 rounded-xl border-2 border-gold/50 bg-slate-50 text-center text-2xl font-mono font-extrabold tracking-[8px] text-primary focus:border-gold focus:bg-white focus:ring-4 focus:ring-gold/15 outline-none transition-all placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:font-normal"
                />
              </div>

              {/* Resend Countdown */}
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Didn&apos;t receive the code?</span>
                {otpCountdown > 0 ? (
                  <span className="font-bold text-gold font-mono">
                    Resend in {otpCountdown}s
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isSendingOtp}
                    onClick={handleResendRegistrationOtp}
                    className="font-bold text-gold hover:text-[#9e7a2b] transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSendingOtp ? "animate-spin" : ""}`} />
                    Resend Code
                  </button>
                )}
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isVerifyingOtp || registrationOtp.length < 4}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-gold via-[#d8b458] to-gold text-[#091438] font-extrabold text-sm shadow-md hover:shadow-lg hover:brightness-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
              >
                {isVerifyingOtp ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" /> Verifying &amp; Registering...
                  </>
                ) : (
                  <>
                    Verify &amp; Submit Application <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <p className="text-[10px] text-slate-400">
              🔒 Safe &amp; verified via Amma Seva Care Network
            </p>
          </div>
        </div>
      )}

      {/* High-Converting Success / Congratulations Modal (Wider & Compact) */}
      {showSuccessModal && submittedData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="relative w-full max-w-4xl rounded-3xl bg-white p-5 sm:p-7 shadow-2xl border-2 border-gold/40 text-left animate-in zoom-in-95 duration-200 my-auto max-h-[92vh] overflow-y-auto space-y-4">
            
            {/* Close Button */}
            <button
              type="button"
              onClick={handleCloseModal}
              className="absolute top-4 right-4 h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer z-10"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Top Compact Celebration Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5 pr-8">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-emerald-600 to-emerald-400 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 tracking-wider uppercase">
                    <Sparkles className="h-3 w-3 text-emerald-600" /> Registration Confirmed
                  </div>
                  <h2 className="text-lg sm:text-2xl font-extrabold text-primary font-display tracking-tight leading-snug">
                    Congratulations, {submittedData.name}! 🎉
                  </h2>
                </div>
              </div>
              <div className="text-xs text-slate-500 sm:text-right hidden sm:block">
                <div className="font-semibold text-slate-700">Amma Seva Healthcare</div>
                <div className="text-[11px] text-slate-400">Hyderabad Care Network</div>
              </div>
            </div>

            {/* Main 2-Column Grid */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              
              {/* Left Column (5 Cols): ID Card & Next Steps */}
              <div className="md:col-span-5 flex flex-col justify-between gap-3">
                
                {/* Official Reference ID Card */}
                <div className="rounded-2xl bg-gradient-to-br from-[#091438] via-[#102050] to-[#091438] p-4 text-white shadow-md border border-gold/40 text-center relative overflow-hidden">
                  <div className="text-[10px] font-extrabold uppercase tracking-widest text-gold mb-0.5">
                    Official MTP Reference ID
                  </div>
                  <div className="text-3xl sm:text-4xl font-extrabold tracking-wider font-mono text-white py-0.5">
                    #{submittedData.id || "MTP-PENDING"}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    Save this ID for gig assignments &amp; payouts.
                  </div>
                </div>

                {/* What Happens Next Card */}
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 text-xs text-emerald-950 space-y-1.5 flex-1">
                  <div className="font-bold flex items-center gap-1.5 text-emerald-900 text-xs">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>What Happens Next?</span>
                  </div>
                  <ul className="space-y-1 text-[11px] text-emerald-800/90 leading-normal">
                    <li className="flex items-start gap-1.5">
                      <span className="font-bold text-emerald-700">1.</span>
                      <span>Admin verifies Aadhaar &amp; records (4–12 hours).</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="font-bold text-emerald-700">2.</span>
                      <span>Log in anytime with your registered Mobile + OTP.</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="font-bold text-emerald-700">3.</span>
                      <span>Once verified, your live companion gigs dashboard unlocks!</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Right Column (7 Cols): Application Summary Table */}
              <div className="md:col-span-7 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 text-xs space-y-2 text-slate-700 flex flex-col justify-between">
                <div className="font-bold uppercase tracking-wider text-slate-500 text-[10px] pb-1 border-b border-slate-200/80 flex justify-between items-center">
                  <span>Application Summary</span>
                  <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-full text-[10px]">
                    ⏳ Under Review (4–12h)
                  </span>
                </div>
                
                <div className="space-y-1.5 divide-y divide-slate-200/50">
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">Applicant:</span>
                    <span className="font-bold text-primary">{submittedData.name}</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">Registered Mobile:</span>
                    <span className="font-bold text-primary font-mono">{submittedData.phone}</span>
                  </div>
                  {submittedData.email && (
                    <div className="flex justify-between pt-1 items-center">
                      <span className="text-slate-500">Email Address:</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-slate-800 truncate max-w-[170px] sm:max-w-[220px]">{submittedData.email}</span>
                        <span className="rounded bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-800 shrink-0">
                          ✉️ Sent
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">State &amp; City:</span>
                    <span className="font-bold text-primary">
                      {submittedData.city ? `${submittedData.city}, ` : ""}{submittedData.state || "Telangana"}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">Preferred Zone:</span>
                    <span className="font-bold text-primary max-w-[200px] text-right truncate" title={submittedData.locality}>
                      {submittedData.locality}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">Assigned Tasks:</span>
                    <span className="font-bold text-emerald-700 max-w-[200px] text-right truncate">
                      {Array.isArray(submittedData.roles) ? submittedData.roles.join(', ') : submittedData.roles}
                    </span>
                  </div>
                </div>
              </div>

            </div>

            {/* Bottom Action Buttons Row */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="text-[11px] text-slate-400 hidden md:block">
                🔒 Safe &amp; verified via Amma Seva Care Network
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                <a
                  href={`https://wa.me/${contact.WHATSAPP}?text=Hi%20Amma%20Seva%20Team,%20I%20registered%20as%20an%20MTP%20(${encodeURIComponent(submittedData.name)}%20-%20${encodeURIComponent(submittedData.phone)}).%20My%20MTP%20Reference%20ID%20is%20%23${submittedData.id || "PENDING"}.%20Please%20verify%20my%20profile.`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-600 transition-all cursor-pointer"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Coordinator
                </a>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = "/login";
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-gold via-[#d8b458] to-gold text-[#091438] hover:brightness-105 px-4 py-2 text-xs font-extrabold shadow-sm transition-all cursor-pointer border border-gold/40"
                >
                  <Clock className="h-3.5 w-3.5" /> Go to Login →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleCloseModal();
                    window.location.href = "/dashboard";
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
                >
                  Done &amp; Close
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </SiteLayout>
  );
}
