import mysql from 'mysql2/promise'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import bcrypt from 'bcryptjs'
import os from 'os'
import { AsyncLocalStorage } from 'async_hooks'
 
 // Resolve dirname
 const __filename = fileURLToPath(import.meta.url)
 const __dirname = path.dirname(__filename)
 
 const PERSISTENT_DB_PATH = process.env.DB_PATH || path.join(os.homedir(), '.ammaseva_db.json')
 const LEGACY_DB_PATH = path.join(__dirname, 'db.json')
 
 // Automatic migration of existing data on first startup
 if (!fs.existsSync(PERSISTENT_DB_PATH) && fs.existsSync(LEGACY_DB_PATH)) {
   try {
     fs.copyFileSync(LEGACY_DB_PATH, PERSISTENT_DB_PATH)
     console.log(`[Database Migration] Success: Migrated database to persistent location: ${PERSISTENT_DB_PATH}`)
   } catch (err) {
     console.error(`[Database Migration] Error: Failed to migrate database:`, err)
   }
 }
 
 const JSON_DB_PATH = PERSISTENT_DB_PATH

let pool = null
let useMySQL = false

// Initial default data structure
const DEFAULT_MOCK_DATA = {
  users: [],
  volunteers: [],
  donations: [],
  enquiries: [],
  bookings: [],
  caregivers: [],
  referrals: [],
  mtps: [],
  employees: [],
  mtpPrices: [
    {
      id: 1,
      hours: 2,
      label: "2 Hours",
      price: 300,
      advancePercentage: 20,
      gstRate: 18,
      description: "Short clinical visit, pharmacy run & patient escort",
      active: true
    },
    {
      id: 2,
      hours: 4,
      label: "4 Hours",
      price: 600,
      advancePercentage: 20,
      gstRate: 18,
      description: "Hospital OPD appointment, consultations & return trip",
      active: true
    },
    {
      id: 3,
      hours: 6,
      label: "6 Hours",
      price: 800,
      advancePercentage: 20,
      gstRate: 18,
      description: "Diagnostics, scan sessions, minor daycare & waiting",
      active: true
    },
    {
      id: 4,
      hours: 8,
      label: "8 Hours",
      price: 1000,
      advancePercentage: 20,
      gstRate: 18,
      description: "Full shift hospital supervision, chemotherapy / dialysis escort",
      active: true
    }
  ],
  mtpTasks: [
    {
      id: 1,
      icon: "🚗",
      title: "Patient Hospital Dropping & Escort",
      description: "Accompany patients/seniors safely to doctors, diagnostics & therapy",
      shiftType: "Part-time / On-Demand",
      earningEstimate: "₹300 - ₹1,500 / task",
      active: true
    },
    {
      id: 2,
      icon: "💊",
      title: "Medicine Delivery & Urgent Errands",
      description: "Doorstep delivery of prescriptions, pharmacy runs & emergency supplies",
      shiftType: "Part-time / On-Demand",
      earningEstimate: "₹300 - ₹1,500 / task",
      active: true
    },
    {
      id: 3,
      icon: "👴",
      title: "Senior Walking & Companionship",
      description: "Morning/evening walks, conversations, reading & mobility support",
      shiftType: "Part-time / On-Demand",
      earningEstimate: "₹300 - ₹1,500 / task",
      active: true
    },
    {
      id: 4,
      icon: "🍼",
      title: "Mother & Baby Support Helper",
      description: "Part-time help for new moms with nursery, baby care & household tasks",
      shiftType: "Part-time / On-Demand",
      earningEstimate: "₹300 - ₹1,500 / task",
      active: true
    },
    {
      id: 5,
      icon: "🩺",
      title: "Bedside & Post-Surgery Attendant",
      description: "Hourly shift-based patient recovery & home assistance",
      shiftType: "Part-time / On-Demand",
      earningEstimate: "₹300 - ₹1,500 / task",
      active: true
    },
    {
      id: 6,
      icon: "⚡",
      title: "Emergency On-Demand Task Force",
      description: "Immediate 2-4 hour assistance calls in your local neighborhood",
      shiftType: "Part-time / On-Demand",
      earningEstimate: "₹300 - ₹1,500 / task",
      active: true
    }
  ],
  gallery: [
    {
      id: 1,
      imageUrl: "/assets/service-elderly.jpg",
      title: "Compassionate Elderly Companionship & Care",
      category: "Elderly Care",
      location: "Banjara Hills, Hyderabad",
      description: "Dedicated caregiver providing emotional warmth, daily living assistance, and medication adherence monitoring for a 76-year-old grandfather in the comfort of his home.",
      createdAt: "2026-08-15T10:00:00.000Z",
      badge: "Verified Care"
    },
    {
      id: 2,
      imageUrl: "/assets/service-nursing.jpg",
      title: "Hospital-Grade Home Nursing & Blood Pressure Monitoring",
      category: "Clinical Nursing",
      location: "Jubilee Hills, Hyderabad",
      description: "Registered GNM nurse recording digital vitals, blood pressure, and blood glucose levels during a scheduled morning clinical visit.",
      createdAt: "2026-08-18T14:30:00.000Z",
      badge: "Clinical Standard"
    },
    {
      id: 3,
      imageUrl: "/assets/service-mother-baby.jpg",
      title: "Mother & Newborn Postnatal Care Session",
      category: "Mother & Baby",
      location: "Gachibowli, Hyderabad",
      description: "Certified postnatal care attendant assisting a new mother with baby massage, feeding posture, and post-delivery maternal recovery routines.",
      createdAt: "2026-08-20T09:15:00.000Z",
      badge: "Postnatal Specialist"
    },
    {
      id: 4,
      imageUrl: "/assets/service-doctor.jpg",
      title: "Experienced Doctor Home Consultation & Health Review",
      category: "Doctor Visits",
      location: "Madhapur, Hyderabad",
      description: "Senior general physician conducting an in-depth home health review, reviewing chronic conditions, and answering family queries with patience.",
      createdAt: "2026-08-22T11:45:00.000Z",
      badge: "Doctor Visit"
    },
    {
      id: 5,
      imageUrl: "/assets/gallery-walk.jpg",
      title: "Gentle Assisted Walking & Mobility in Garden",
      category: "Elderly Care",
      location: "Secunderabad, Hyderabad",
      description: "Caregiver gently assisting a senior citizen during their morning fresh-air stroll in the community garden to promote cardiovascular health.",
      createdAt: "2026-08-25T16:00:00.000Z",
      badge: "Mobility Support"
    },
    {
      id: 6,
      imageUrl: "/assets/service-physiotherapy.jpg",
      title: "Physiotherapy & Neuro-Rehabilitation Exercise",
      category: "Physiotherapy",
      location: "Kondapur, Hyderabad",
      description: "Licensed physiotherapist guiding an elderly patient through guided range-of-motion and joint strengthening exercises following surgery.",
      createdAt: "2026-08-28T10:30:00.000Z",
      badge: "Certified PT"
    },
    {
      id: 7,
      imageUrl: "/assets/service-icu-recovery.jpg",
      title: "ICU Home Recovery & Vital Signs Tracking",
      category: "ICU Recovery",
      location: "Hitec City, Hyderabad",
      description: "Critical-care trained home nurse managing oxygen saturation, pulse oximetry, and sterile cannula care in a home step-down setting.",
      createdAt: "2026-09-01T08:00:00.000Z",
      badge: "Critical Care"
    },
    {
      id: 8,
      imageUrl: "/assets/service-bedside-attendant.jpg",
      title: "Bedside Attendant Assisting Senior Patient with Warmth",
      category: "Bedside Assistance",
      location: "Begumpet, Hyderabad",
      description: "Dedicated attendant assisting a recovering patient with nutritious meals, hydration, and gentle position changes to prevent bedsores.",
      createdAt: "2026-09-02T13:20:00.000Z",
      badge: "24/7 Attendant"
    },
    {
      id: 9,
      imageUrl: "/assets/service-mtp.jpg",
      title: "Multi Tasking Professional (MTP) Safe Patient Escort",
      category: "Multi Tasking Professional",
      location: "Kukatpally, Hyderabad",
      description: "Trained MTP escort safely assisting an elderly wheelchair patient from their doorstep to an outpatient hospital consultation.",
      createdAt: "2026-09-04T15:10:00.000Z",
      badge: "Transit Escort"
    },
    {
      id: 10,
      imageUrl: "/assets/service-nursing.jpg",
      title: "Post-Surgical Wound Dressing & Aseptic Care",
      category: "Clinical Nursing",
      location: "Attapur, Hyderabad",
      description: "Qualified nurse performing sterile suture line inspection and antiseptic dressing change for a patient recovering from orthopaedic surgery.",
      createdAt: "2026-09-05T11:00:00.000Z",
      badge: "Wound Care"
    },
    {
      id: 11,
      imageUrl: "/assets/service-mother-baby.jpg",
      title: "Prenatal Wellness & Vitals Check for Expectant Mother",
      category: "Mother & Baby",
      location: "Manikonda, Hyderabad",
      description: "Maternal healthcare nurse conducting prenatal blood pressure, weight, and wellness checks in the comfort of home.",
      createdAt: "2026-09-05T16:30:00.000Z",
      badge: "Antenatal Care"
    },
    {
      id: 12,
      imageUrl: "/assets/service-doctor.jpg",
      title: "Senior Citizen Health Screening & Care Coordination",
      category: "Doctor Visits",
      location: "Somajiguda, Hyderabad",
      description: "Physician and care coordinator reviewing medication reconciliation and preventive geriatric care plan with family.",
      createdAt: "2026-09-06T09:00:00.000Z",
      badge: "Preventive Check"
    }
  ],
  services: [
    {
      id: 1,
      slug: "elderly-care",
      title: "Elderly Care at Home",
      short: "Compassionate, respectful care for seniors in the comfort of home.",
      description: "Trained caregivers assist your elderly loved ones with daily activities, mobility, medication reminders, meals, and companionship — always with dignity and warmth.",
      benefits: ["Personal hygiene & grooming", "Medication reminders & vitals check", "Nutritious meal preparation", "Mobility & assisted walking support", "Emotional companionship & conversation"],
      duration: "Hourly, Daily, or Live-in",
      price: "Starting ₹500 / visit",
      category: "Elderly Care",
      comingSoon: false,
      image: "/assets/service-elderly.jpg",
      about: "Our specialized Elderly Care program is designed to deliver warm, professional, and reliable home care. Under the guidance of geriatric clinical advisors, our dedicated caregivers assist with daily living, medicine routines, mobility, and companionship, ensuring maximum peace of mind in the comfort of your own home.",
      highlights: [
        "100% Background-checked & police-verified caregivers",
        "Daily digital health & activity logs for family members",
        "Personalized daily care routine tailored to senior needs",
        "Assisted morning & evening walks with mobility support",
        "Dedicated 24/7 care helpline and doctor coordinator"
      ],
      images: ["/assets/service-elderly.jpg", "/assets/gallery-walk.jpg", "/assets/service-bedside-attendant.jpg"]
    },
    {
      id: 2,
      slug: "mother-baby-care",
      title: "Mother & Baby Care",
      short: "Postnatal support for new mothers and their newborns.",
      description: "Experienced maternity attendants and nurses help new mothers with recovery, feeding guidance, baby bathing, and round-the-clock newborn care.",
      benefits: ["Postnatal recovery & comfort care", "Lactation & breastfeeding guidance", "Gentle baby bathing & oil massage", "Newborn sleep routine scheduling", "Mother's emotional wellness support"],
      duration: "Daily, Weekly, or Monthly",
      price: "Starting ₹18,000 / month",
      category: "Maternal",
      comingSoon: false,
      image: "/assets/service-mother-baby.jpg",
      about: "Our Mother & Baby Care service provides experienced maternity attendants and pediatric nurses who guide new mothers through post-delivery recovery, gentle newborn handling, bathing, massage, and round-the-clock peace of mind.",
      highlights: [
        "Certified newborn care specialists and postnatal attendants",
        "Safe traditional baby bathing & soothing oil massage routines",
        "Guidance on breastfeeding, burping, and infant sleep cycles",
        "Post-cesarean / normal delivery recovery assistance for mother",
        "Digital milestone and vaccination reminders"
      ],
      images: ["/assets/service-mother-baby.jpg", "/assets/service-nursing.jpg", "/assets/service-bedside-attendant.jpg"]
    },
    {
      id: 3,
      slug: "pregnancy-care",
      title: "Pregnancy Care",
      short: "Attentive prenatal support for expectant mothers at home.",
      description: "Qualified nurses provide antenatal check-ins, wellness monitoring, and comforting care throughout pregnancy — so you can rest, recover and prepare in peace.",
      benefits: ["Vitals & fetal heartbeat monitoring", "Prenatal diet & nutrition guidance", "Comfort checks & posture guidance", "Mobility & breathing exercise support", "Direct obstetrician coordination"],
      duration: "Hourly, Daily, or Monthly",
      price: "Starting ₹700 / visit",
      category: "Prenatal",
      comingSoon: false,
      image: "/assets/service-nursing.jpg",
      about: "Attentive prenatal care delivered at home by trained maternal nurses to ensure health, comfort, and peace of mind during every trimester of pregnancy.",
      highlights: [
        "Routine blood pressure, pulse, and glucose checks at home",
        "Nutrition planning tailored to trimester requirements",
        "Relaxation, breathing, and safe mobility assistance",
        "Emergency preparedness and hospital bag checklist assistance",
        "Seamless coordination with your consulting gynaecologist"
      ],
      images: ["/assets/service-nursing.jpg", "/assets/service-mother-baby.jpg", "/assets/service-doctor.jpg"]
    },
    {
      id: 4,
      slug: "newborn-baby-care",
      title: "Newborn Baby Care",
      short: "Specialist care for babies in their most delicate first weeks.",
      description: "Trained newborn caregivers handle feeding, sleep routines, bathing, and gentle massages so parents can rest while their little one is in expert hands.",
      benefits: ["Sterile feeding bottle & burping support", "Gentle Ayurvedic oil massage & warm bath", "Umbilical cord hygiene & skin care", "Vaccination schedule tracking", "Overnight watchful nursery care"],
      duration: "Daily, Weekly, or Monthly",
      price: "Starting ₹20,000 / month",
      category: "Pediatric",
      comingSoon: false,
      image: "/assets/service-mother-baby.jpg",
      about: "Our specialized newborn caregivers give your newborn infant 24/7 dedicated attention, hygiene, and soothing care during the vital first 90 days of life.",
      highlights: [
        "Dedicated infant attendants with background clearance",
        "Hygienic diaper change, skin fold care, and rash prevention",
        "Gentle burping and colic relief massage techniques",
        "Structured sleep schedules for restful newborn nights",
        "Support with breastmilk storage and bottle sterilization"
      ],
      images: ["/assets/service-mother-baby.jpg", "/assets/service-nursing.jpg", "/assets/service-bedside-attendant.jpg"]
    },
    {
      id: 5,
      slug: "home-nursing",
      title: "Home Nursing Services",
      short: "Qualified nurses delivering hospital-grade care at home.",
      description: "Registered nurses provide wound care, IV therapy, catheter care, tracheostomy care, and general nursing tailored to your medical needs.",
      benefits: ["Sterile wound dressing & suture care", "IV infusion & injection therapy", "Catheter, Ryle's tube & stoma care", "24/7 Vital signs tracking & digital charts", "Direct doctor coordination"],
      duration: "Hourly, 12-hour, or 24-hour",
      price: "Starting ₹800 / visit",
      category: "Clinical",
      comingSoon: false,
      image: "/assets/service-nursing.jpg",
      about: "Hospital-standard clinical nursing delivered at home by licensed GNM and B.Sc nurses under strict medical protocols and sterile hygiene standards.",
      highlights: [
        "State Nursing Council registered nurses",
        "Expertise in post-surgical dressings, bedsores, and IV fluids",
        "Catheterization, nebulization, and oxygen administration",
        "Real-time vitals transmission to family and consulting doctor",
        "Flexible 12-hour day/night or 24-hour continuous shifts"
      ],
      images: ["/assets/service-nursing.jpg", "/assets/service-icu-recovery.jpg", "/assets/service-doctor.jpg"]
    },
    {
      id: 6,
      slug: "injection-services",
      title: "Injection Services",
      short: "Safe, sterile injections administered by trained nurses at home.",
      description: "On-demand injection service for insulin, antibiotics, vitamin shots, and prescribed medication — quick, hygienic, and pain-conscious.",
      benefits: ["100% Sterile disposable equipment", "Administered by certified nurses only", "Same-day & scheduled on-demand visits", "Bio-hazard sharps safe disposal", "Prescription verified prior to administration"],
      duration: "Per visit",
      price: "Starting ₹299 / visit",
      category: "Clinical",
      comingSoon: false,
      image: "/assets/service-nursing.jpg",
      about: "Avoid exhausting clinic trips for routine injections. Our licensed nurses arrive at your doorstep for sterile, hygienic, and gentle medicine administration.",
      highlights: [
        "Intramuscular (IM), Intravenous (IV), and Subcutaneous (SC) injections",
        "Insulin administration and blood glucose monitoring",
        "Doctor prescription verification before every procedure",
        "Emergency anaphylaxis protocols and sterile disposal kits",
        "Immediate booking with doorstep arrival within 60 minutes"
      ],
      images: ["/assets/service-nursing.jpg", "/assets/service-doctor.jpg", "/assets/service-icu-recovery.jpg"]
    },
    {
      id: 7,
      slug: "post-surgery-care",
      title: "Post-Surgery Care",
      short: "Guided recovery care after hospital discharge.",
      description: "Nurses and attendants support post-operative healing with wound care, medication schedules, mobility help, and gentle physical support.",
      benefits: ["Wound & surgical suture inspection", "Pain management & timely medication", "Assisted mobility & deep breathing exercises", "Post-op dietary supervision", "Daily recovery progress tracking"],
      duration: "Daily or 24-hour",
      price: "Starting ₹1,500 / day",
      category: "Recovery",
      comingSoon: false,
      image: "/assets/service-icu-recovery.jpg",
      about: "Recover safely and comfortably at home following surgery. Our clinical nurses and bedside attendants prevent hospital readmissions through attentive post-operative care.",
      highlights: [
        "Specialized care for orthopaedic, cardiac, and abdominal surgeries",
        "Sterile dressing changes to prevent surgical site infections (SSI)",
        "Assistance with transfer from bed to chair and gentle walking",
        "Drain tube management and input/output fluid charting",
        "Coordinated follow-ups with your operating surgeon"
      ],
      images: ["/assets/service-icu-recovery.jpg", "/assets/service-physiotherapy.jpg", "/assets/service-nursing.jpg"]
    },
    {
      id: 8,
      slug: "patient-care-attendant",
      title: "Patient Care Attendant",
      short: "Dedicated attendants for personal and daily patient needs.",
      description: "Trained attendants assist with feeding, hygiene, positioning and companionship so families can focus on being together.",
      benefits: ["Assisted feeding & hydration", "Sponge bath & personal hygiene", "Patient turning & bed positioning", "Medicine timekeeping & reminders", "Empathetic bedside companionship"],
      duration: "12-hour or 24-hour",
      price: "Starting ₹900 / day",
      category: "Assistance",
      comingSoon: false,
      image: "/assets/service-bedside-attendant.jpg",
      about: "Compassionate and physically capable patient care attendants who support bedridden or semi-mobile family members with daily living activities.",
      highlights: [
        "Trained in patient transfer and ergonomic lifting techniques",
        "Assistance with oral hygiene, sponge bathing, and clothing change",
        "Nutritious meal and water intake monitoring",
        "Support with walker, wheelchair, and restroom assistance",
        "Reliable day and night shift options across Hyderabad"
      ],
      images: ["/assets/service-bedside-attendant.jpg", "/assets/service-elderly.jpg", "/assets/gallery-walk.jpg"]
    },
    {
      id: 9,
      slug: "bedridden-patient-care",
      title: "Bedridden Patient Care",
      short: "Specialist care for patients confined to bed.",
      description: "Attendants and nurses trained in bedsore prevention, position changes, sponge baths, catheter care, and full daily support for bedridden patients.",
      benefits: ["2-hourly turning & bedsore prevention", "Bed bath, skin care & linen change", "Adult diaper & hygiene management", "Catheter & Ryle's tube feeding care", "Passive range-of-motion limb movement"],
      duration: "12-hour or 24-hour",
      price: "Starting ₹1,200 / day",
      category: "Specialized",
      comingSoon: false,
      image: "/assets/service-bedside-attendant.jpg",
      about: "Dedicated, respectful care for chronically ill, stroke, or palliative patients confined to bed, focusing on skin integrity, nutrition, and dignity.",
      highlights: [
        "Air mattress maintenance and pressure ulcer prevention routines",
        "Tube feeding (Ryle's tube / PEG) management by trained attendants",
        "Gentle daily sponge bathing and antiseptic skin hygiene",
        "Frequent position changes to prevent stiffness and lung congestion",
        "Supportive palliative companionship and family reassurance"
      ],
      images: ["/assets/service-bedside-attendant.jpg", "/assets/service-icu-recovery.jpg", "/assets/service-nursing.jpg"]
    },
    {
      id: 10,
      slug: "icu-home-recovery",
      title: "ICU / Home Recovery Support",
      short: "ICU-level home support for critical recovery.",
      description: "Critical-care trained nurses handle ventilator monitoring, tracheostomy care, and intensive recovery routines under doctor guidance.",
      benefits: ["Critical-care ICU certified nurses", "Tracheostomy care & sterile suctioning", "Ventilator / BiPAP / CPAP monitoring", "Continuous 24/7 vitals & SpO2 tracking", "Daily consultant physician reporting"],
      duration: "24-hour",
      price: "Starting ₹2,500 / day",
      category: "Intensive",
      comingSoon: false,
      image: "/assets/service-icu-recovery.jpg",
      about: "Step down from the hospital ICU to the comfort and safety of home. Our critical care team provides advanced monitoring, ventilator support, and nursing care.",
      highlights: [
        "Trained in handling ICU equipment: suction machines, oxygen, monitors",
        "Tracheostomy cleaning, cannula dressing, and emergency management",
        "Strict infection control and aseptic technique maintenance",
        "Direct emergency escalation protocols with tertiary hospitals",
        "24-hour bedside nursing coverage with experienced staff"
      ],
      images: ["/assets/service-icu-recovery.jpg", "/assets/service-nursing.jpg", "/assets/service-doctor.jpg"]
    },
    {
      id: 11,
      slug: "physiotherapy",
      title: "Physiotherapy at Home",
      short: "Home physiotherapy sessions for recovery and mobility.",
      description: "Professional physiotherapists visit your home for orthopaedic, neurological and post-surgery rehabilitation programs.",
      benefits: ["Customized physical rehabilitation plans", "Orthopaedic & joint replacement rehab", "Neurological & stroke mobility recovery", "Post-surgery strengthening exercises", "Pain management with TENS & ultrasound"],
      duration: "Per session",
      price: "Starting ₹799 / session",
      category: "Therapy",
      comingSoon: false,
      image: "/assets/service-physiotherapy.jpg",
      about: "Reclaim mobility and strength with qualified physiotherapists who bring therapeutic equipment and guided exercises directly to your home.",
      highlights: [
        "Certified BPT / MPT licensed physiotherapists",
        "Custom rehab for knee replacement, hip surgery, and fractures",
        "Neuro-rehabilitation for stroke, Parkinson's, and paralysis patients",
        "Balance and gait training to prevent falls in elderly individuals",
        "Weekly functional improvement scoring and reporting"
      ],
      images: ["/assets/service-physiotherapy.jpg", "/assets/gallery-walk.jpg", "/assets/service-elderly.jpg"]
    },
    {
      id: 12,
      slug: "doctor-consultation",
      title: "Doctor Consultation at Home",
      short: "Home visit and online consultations with trusted doctors.",
      description: "Consult experienced general physicians and specialists from the comfort of your home — with follow-ups and prescriptions.",
      benefits: ["Comprehensive home physical examination", "Digital & printed e-Prescriptions", "Chronic condition management (Diabetes, BP)", "Specialist referral & lab test coordination", "Convenient tele-consultation follow-ups"],
      duration: "Per consultation",
      price: "Starting ₹999 / visit",
      category: "Medical",
      comingSoon: false,
      image: "/assets/service-doctor.jpg",
      about: "Compassionate, thorough medical consultations conducted in your home by verified physicians, ideal for seniors, bedridden patients, and convalescing individuals.",
      highlights: [
        "Detailed medical history review and systemic physical examination",
        "Medicine reconciliation and reduction of polypharmacy risks",
        "Doorstep diagnostic lab sample collection coordination",
        "Digital health record creation on the Amma Seva portal",
        "Direct emergency helpline access for registered patients"
      ],
      images: ["/assets/service-doctor.jpg", "/assets/service-nursing.jpg", "/assets/service-elderly.jpg"]
    }
  ],
  notifications: [],
  reviews: [],
  announcements: [],
  blogs: [
    {
      id: 1,
      slug: "essential-guide-elderly-care-hyderabad",
      title: "The Essential Guide to Quality Elderly Care at Home in Telangana",
      description: "Discover clinical protocols, psychological support frameworks, and practical routines that preserve senior dignity and safety in the comfort of home.",
      category: "Geriatric Care",
      author: "Dr. Ramesh V., MD (Geriatric Medicine) & Advisory Board",
      date: "2026-08-20",
      readTime: "6 min read",
      image: "/assets/service-elderly.jpg",
      badge: "Clinical Standard",
      keyTakeaways: [
        "Home-based geriatric care reduces cognitive disorientation and hospital delirium by over 55%.",
        "Fall prevention audits in living spaces eliminate up to 70% of senior orthopaedic fractures.",
        "Strict medication reconciliation prevents life-threatening polypharmacy and drug-drug interactions.",
        "Alignment with the National Programme for Health Care of the Elderly (NPHCE) standards."
      ],
      content: `## 1. The Demographic Need for Home Geriatric Support\n\nAs our beloved parents and grandparents age, their physical, physiological, and emotional healthcare requirements evolve rapidly. In urban hubs like Hyderabad and Secunderabad, busy family work schedules often create a care gap. While institutional nursing homes were once the default option, modern home healthcare allows seniors to receive hospital-standard clinical supervision within the comforting familiarity of their own homes.\n\nResearch conducted under geriatric welfare frameworks demonstrates that seniors recovering in familiar surroundings experience significantly lower rates of anxiety, cognitive decline, and hospital-acquired delirium compared to institutionalized patients.\n\n---\n\n## 2. Core Pillars of Comprehensive Elderly Care\n\nA clinical home care program is structured around four essential pillars:\n\n### A. Fall Risk Prevention & Environmental Safety\nFalls represent the single largest cause of debilitating hip fractures and intracranial trauma in seniors above 65 years. Our trained caregivers conduct a systematic room-by-room safety audit to eliminate hazards:\n- Securing loose carpets and installing anti-slip rubber mats in bathrooms.\n- Ensuring adequate 500-lux ambient lighting along hallways and bedroom pathways.\n- Assisting with gait stabilization, walker usage, and ergonomic bed-to-chair transfers.\n\n### B. Medication Adherence & Polypharmacy Monitoring\nElderly patients frequently manage multiple chronic conditions (Hypertension, Type 2 Diabetes, Arthritis). Amma Seva caregivers maintain digital medication logs, ensuring every pill is administered at the exact prescribed hour with water and meals.\n\n### C. Assisted Mobility & Cognitive Engagement\nStructured daily routines including morning 15-minute garden walks for natural Vitamin D synthesis and cognitive engagement exercises.\n\n### D. Continuous Vital Signs Tracking\nDaily recording of Blood Pressure, Blood Glucose, Pulse Rate, and Pulse Oximetry (SpO2) provides families and attending physicians with an unshakeable digital record.\n\n---\n\n## 3. Public Health Alignment & Senior Dignity\n\nAmma Seva adheres to the clinical benchmarks outlined by the Ministry of Health and Family Welfare's National Programme for Health Care of the Elderly (NPHCE). Every elder in our care is treated with profound respect, empathy, and dignity.`
    },
    {
      id: 2,
      slug: "postnatal-recovery-guide-new-mothers",
      title: "Postnatal & Newborn Care: Clinical Best Practices for the 4th Trimester",
      description: "A comprehensive guide on postpartum recovery, lactation support, neonatal jaundice monitoring, and the vital first 90 days of infant life.",
      category: "Maternal & Newborn",
      author: "Sister Sunitha M., B.Sc Nursing & Lactation Specialist",
      date: "2026-08-25",
      readTime: "7 min read",
      image: "/assets/service-mother-baby.jpg",
      badge: "Maternity Care",
      keyTakeaways: [
        "The 'Fourth Trimester' requires equal clinical attention for mother's physical healing and infant development.",
        "Early recognition of neonatal jaundice using Kramer's cephalocaudal rule prevents kernicterus.",
        "Proper latching and feeding ergonomics prevent nipple trauma and promote sustained breastmilk supply.",
        "Routine screening for Postpartum Depression (PPD) using the Edinburgh Postnatal Depression Scale."
      ],
      content: `## 1. Understanding the Fourth Trimester\n\nThe delivery of a baby is one of life's greatest blessings, yet the immediate 12 weeks following childbirth represents a period of profound hormonal, physical, and psychological transition for new mothers.\n\n---\n\n## 2. Key Protocols in Postnatal Maternal Recovery\n\n### Post-Cesarean & Normal Delivery Wound Care\nDaily monitoring of surgical suture lines for erythema and exudate to prevent surgical site infections (SSI), paired with high-protein nutrition to promote tissue healing.\n\n### Lactation Guidance & Feeding Mechanics\nCertified nurses provide ergonomic positioning guidance (Cradle, Football hold) and asymmetrical latching assistance to prevent nipple trauma and sustain milk supply.\n\n---\n\n## 3. Essential Newborn Care Protocols\n\n### Neonatal Jaundice Monitoring\nVisual assessment of bilirubin progression using Kramer's rule and immediate non-invasive testing when indicated.\n\n### Traditional Bathing & Safe Infant Oil Massage\nStimulates peripheral circulation and calms the infant nervous system using lukewarm water and gentle sterile techniques.`
    },
    {
      id: 3,
      slug: "prevent-bedsores-bedridden-patients",
      title: "Preventing Bedsores (Decubitus Ulcers) in Bedbound Patients: Clinical Protocol",
      description: "Evidence-based nursing guidelines on Braden Scale risk assessment, 2-hour positional turning schedules, and advanced skin integrity management.",
      category: "Clinical Nursing",
      author: "Amma Seva Clinical Nursing Board",
      date: "2026-08-28",
      readTime: "8 min read",
      image: "/assets/service-bedside-attendant.jpg",
      badge: "Wound Care",
      keyTakeaways: [
        "Pressure ulcers can form within 2 hours of unalleviated mechanical compression on bony prominences.",
        "A strict 2-hour turning schedule (Lateral-Supine-Lateral) restores capillary blood flow to ischemic tissue.",
        "Moisture management using barrier zinc-oxide ointments prevents skin maceration.",
        "High-protein nutrition (1.2 - 1.5 g/kg/day) provides essential amino acids for tissue repair."
      ],
      content: `## 1. The Critical Danger of Pressure Ulcers\n\nFor individuals recovering from severe stroke, trauma, or terminal illness, prolonged immobilization creates sustained mechanical pressure over bony prominences. When external pressure exceeds capillary arteriolar pressure (32 mmHg), rapid tissue ischemia occurs within 2 to 4 hours.\n\n---\n\n## 2. The Amma Seva Bedsore Prevention Protocol\n\n### A. The 2-Hour Positional Turning Schedule\nOur bedside attendants maintain a continuous, documented turning clock alternating between lateral tilt and supine positions.\n\n### B. Microclimate & Moisture Management\nUtilizing pH-balanced perineal cleansers, breathable zinc-oxide barrier creams, and immediate moisture-wicking underpad changes.\n\n### C. Alternating Pressure Ripple Mattresses\nMotorized cyclic inflation and deflation of air cells ensures no single anatomical zone sustains constant pressure.\n\n### D. Clinical High-Protein Nutrition\nEnsuring 1.2 to 1.5 grams of protein per kilogram of body weight daily for rapid cellular collagen repair.`
    },
    {
      id: 4,
      slug: "home-icu-step-down-protocols",
      title: "Hospital-to-Home ICU Step-Down: Safe Recovery Protocols for Critical Patients",
      description: "Why transitioning critical patients to hospital-standard home ICU setups reduces infection risks, accelerates mental healing, and saves up to 65% in costs.",
      category: "Critical Care",
      author: "Dr. Ramesh V. & ICU Critical Care Team",
      date: "2026-09-01",
      readTime: "9 min read",
      image: "/assets/service-icu-recovery.jpg",
      badge: "Critical Care",
      keyTakeaways: [
        "Home ICU step-downs reduce hospital-acquired bacterial infections (Nosocomial Pneumonia, UTI) by over 60%.",
        "Continuous 24/7 vitals telemetry (SpO2, ECG, NIBP) provides real-time alerts to supervising physicians.",
        "Tracheostomy suctioning and BiPAP ventilation administered by ICU-trained GNM nurses.",
        "Cost savings of 60% to 70% compared to private hospital intensive care unit bed charges."
      ],
      content: `## 1. Why Transition Critical Patients Home?\n\nProlonged hospital ICU admissions place patients at grave risk of multi-drug resistant superbug infections, sleep deprivation, and acute delirium. A customized Home ICU setup bridges this gap by deploying hospital-grade medical equipment and specialized critical care nurses right into the patient's bedroom.\n\n---\n\n## 2. Essential Equipment for Home Intensive Care\n\n- **Oxygen Concentrators & Cylinders**: Guaranteed uninterrupted high-flow oxygen supply with battery backup.\n- **BiPAP / CPAP Machines**: Non-invasive respiratory support for COPD and post-extubation patients.\n- **Multi-Para Monitors**: Continuous digital tracking of ECG, Heart Rate, SpO2, and Non-Invasive Blood Pressure.\n- **Sterile Suction Apparatus**: Essential for tracheostomy care and airway clearance.\n\n---\n\n## 3. Dedicated Clinical Supervision\n\nOur GNM critical care nurses follow strict sterile barrier protocols, manage arterial lines, deliver IV infusions, and provide hourly digital telemetry logs directly to the family's consulting intensivist.`
    },
    {
      id: 5,
      slug: "physiotherapy-stroke-rehab-home",
      title: "Neuro-Rehabilitation & Mobility Restoration: Physiotherapy at Home",
      description: "How early in-home physiotherapy accelerates neurological neuroplasticity, restores limb function, and rebuilds independent living.",
      category: "Therapy & Rehab",
      author: "Dr. Ananya P., Master of Physiotherapy (Neuro)",
      date: "2026-09-03",
      readTime: "6 min read",
      image: "/assets/service-physiotherapy.jpg",
      badge: "Neuro Rehab",
      keyTakeaways: [
        "Early physical rehabilitation within the first 14 days post-stroke significantly boosts motor function recovery.",
        "Task-oriented training in the patient's own home environment leads to faster transfer to daily activities.",
        "Passive and active-assisted range of motion exercises prevent painful contractures and joint stiffness.",
        "Balance and proprioception training eliminates secondary fall trauma."
      ],
      content: `## 1. The Neuroplasticity Window\n\nFollowing an ischemic stroke or orthopaedic surgery, the brain and muscular system possess an innate capacity for rewiring known as **neuroplasticity**. The first 90 days post-event represent the golden period for physical rehabilitation.\n\n---\n\n## 2. Key Modalities in Home Physiotherapy\n\n### Motor Function Re-education\nTargeted proprioceptive neuromuscular facilitation (PNF) techniques that re-educate muscle groups to perform coordinated functional tasks.\n\n### Gait & Balance Training\nGradual progression from parallel bar stabilization to walker-assisted standing, dynamic weight-shifting, and stair climbing in the patient's home.\n\n### Pain & Spasticity Management\nTherapeutic heat, cryotherapy, and electrical muscle stimulation (TENS/EMS) to alleviate spasticity and restore joint mobility.`
    },
    {
      id: 6,
      slug: "mtp-transport-medical-escort-hyderabad",
      title: "Multi Tasking Professionals (MTP): Safe Non-Emergency Hospital Escorts",
      description: "Solving the medical mobility crisis with trained paramedical escorts, wheelchair assistance, and zero-surge door-to-hospital transport in Hyderabad.",
      category: "Multi Tasking Professional",
      author: "Amma Seva Emergency & Mobility Operations",
      date: "2026-09-05",
      readTime: "5 min read",
      image: "/assets/service-mtp.jpg",
      badge: "Mobility Partner",
      keyTakeaways: [
        "Standard ride-hailing cabs cannot safely accommodate bedbound or wheelchair-dependent patients.",
        "MTP attendants are trained in ergonomic lifting, stretcher handling, and wheelchair security.",
        "Dedicated hospital escort assists with OPD registration, diagnostic queues, and pharmacy runs.",
        "Zero-surge, guaranteed punctual dispatch across all zones of Hyderabad."
      ],
      content: `## 1. The Medical Transit Challenge\n\nTaking an ailing parent, dialysis patient, or post-surgery relative to a hospital for routine checkups is often an overwhelming physical hurdle. Commercial auto-rickshaws and cabs lack medical suspension, wheelchair ramps, and compassionate assistance.\n\n---\n\n## 2. The Amma Seva MTP Solution\n\nOur **Multi-Tasking Professionals (MTP)** are specialized medical escort partners who handle the entire journey from your living room into the doctor's consultation chamber:\n\n- **Doorstep Assistance**: Safe bed-to-wheelchair transfers and vehicle boarding.\n- **Hospital Navigation**: Fast-tracking OPD registration, wheelchair navigation across hospital corridors, and queue management.\n- **Safe Return**: Ensuring the patient is safely escorted back home and settled comfortably into bed.`
    }
  ],
  faqs: [
    { id: 1, question: "Are your caregivers and nurses verified?", answer: "Yes. Every professional undergoes ID verification, background checks, and skill assessments before joining." },
    { id: 2, question: "How quickly can care be arranged?", answer: "In most cities, we can arrange care within 4–12 hours depending on the service and shift." },
    { id: 3, question: "Can I choose the shift duration?", answer: "Absolutely. We offer hourly visits, 12-hour and 24-hour shifts, plus weekly and monthly plans." },
    { id: 4, question: "How do payments work?", answer: "You can pay online via Razorpay. Shift booking is confirmed immediately after secure payment." },
    { id: 5, question: "What if I need to reschedule or cancel?", answer: "You can reschedule anytime via your dashboard panel. Cancellations follow our refund policy." }
  ]
}

// Terms & Conditions every Nurse / Caregiver / MTP accepts when registering (editable by the admin)
const DEFAULT_STAFF_TERMS = [
  'All information and documents submitted by you are true, accurate, and valid.',
  'Amma Seva reserves the right to verify your identity, qualifications, experience, and other supporting documents.',
  'You are registered as an independent service provider and not as an employee of Amma Seva.',
  'You shall provide services professionally, ethically, and with respect for every client.',
  "You shall provide nursing or caregiving services only within your qualifications and as per the treating doctor's prescription and instructions.",
  'You shall maintain the confidentiality and privacy of all client information.',
  'You shall report on time for assigned bookings and promptly inform Amma Seva in case of any delay or inability to attend.',
  'You shall not demand or accept additional payments directly from clients unless authorized by Amma Seva.',
  'You shall not directly engage with or continue providing services to Amma Seva clients outside the platform without prior written permission.',
  'Any misconduct, negligence, abuse, harassment, fraud, submission of false documents, repeated cancellations, or violation of these Terms may result in suspension or permanent termination of your registration.',
  'Payments will be processed by Amma Seva as per the applicable payment policy after successful completion of eligible services.',
  'Amma Seva reserves the right to modify these Terms & Conditions at any time. Continued use of the platform constitutes acceptance of the revised Terms.',
  'Any disputes shall be subject to the jurisdiction of the competent courts where Amma Seva is registered.',
  'By clicking "Register", you confirm that you have read, understood, and agreed to these Terms & Conditions.'
]

// Initialize JSON database with default template
let jsonDbInitialized = false
const initJSONDb = () => {
  // Run the schema check once per process (it used to run before EVERY read)
  if (jsonDbInitialized) return
  if (!fs.existsSync(JSON_DB_PATH)) {
    fs.writeFileSync(JSON_DB_PATH, JSON.stringify(DEFAULT_MOCK_DATA, null, 2))
  } else {
    try {
      const data = JSON.parse(fs.readFileSync(JSON_DB_PATH, 'utf-8'))
      let modified = false
      if (!data.users) { data.users = DEFAULT_MOCK_DATA.users; modified = true }
      if (!data.enquiries) { data.enquiries = DEFAULT_MOCK_DATA.enquiries; modified = true }
      if (!data.bookings) { data.bookings = DEFAULT_MOCK_DATA.bookings; modified = true }
      if (!data.caregivers) { data.caregivers = DEFAULT_MOCK_DATA.caregivers; modified = true }
      if (!data.services || data.services.length === 0) { data.services = DEFAULT_MOCK_DATA.services; modified = true }
      if (data.services) {
        data.services.forEach(s => {
          if (s.advance === undefined || s.advance === null || s.advance === 0) {
            const priceVal = Number(String(s.price).replace(/[^0-9]/g, '')) || 1200
            s.advance = Math.round(priceVal * 0.25)
            modified = true
          }
        })
      }
      if (data.bookings) {
        data.bookings.forEach(b => {
          if (b.isMtp === undefined) {
            const s = String(b.service || '').toLowerCase()
            b.isMtp = (s.includes('mtp') || s.includes('escort') || s.includes('errand') || s.includes('companion') || s.includes('walking') || s.includes('dropping')) ? 1 : 0
            modified = true
          }
        })
      }
      if (!data.notifications) { data.notifications = DEFAULT_MOCK_DATA.notifications; modified = true }
      if (!data.reviews) { data.reviews = []; modified = true }
      if (!data.announcements) { data.announcements = []; modified = true }
      if (!data.mtps) { data.mtps = []; modified = true }
      if (!data.mtpTasks || data.mtpTasks.length === 0) { data.mtpTasks = DEFAULT_MOCK_DATA.mtpTasks; modified = true }
      if (!data.blogs || data.blogs.length === 0) {
        data.blogs = DEFAULT_MOCK_DATA.blogs;
        modified = true;
      }
      if (!data.gallery || data.gallery.length === 0) {
        data.gallery = DEFAULT_MOCK_DATA.gallery;
        modified = true;
      }
      if (!data.faqs || data.faqs.length === 0) { data.faqs = DEFAULT_MOCK_DATA.faqs; modified = true }
      if (!Array.isArray(data.staffTerms)) {
        const now = new Date().toISOString()
        data.staffTerms = DEFAULT_STAFF_TERMS.map((body, i) => ({ id: i + 1, body, position: i + 1, createdAt: now, updatedAt: now }))
        modified = true
      }
      if (!data.employees || !Array.isArray(data.employees) || data.employees.length === 0) {
        data.employees = JSON.parse(JSON.stringify(DEFAULT_MOCK_DATA.employees));
        modified = true;
      }
      if (!data.mtpPrices || !Array.isArray(data.mtpPrices) || data.mtpPrices.length === 0) {
        data.mtpPrices = DEFAULT_MOCK_DATA.mtpPrices;
        modified = true;
      }
      if (modified) {
        writeJSONDbSync(data)
      }
    } catch (e) {
      // NEVER overwrite real data with defaults: a read/parse error must not wipe the database
      console.error(`[Database] CRITICAL: Could not read ${JSON_DB_PATH}: ${e.message}. The file was NOT modified. Restore from ${JSON_DB_PATH}.bak if needed.`)
      throw e
    }
  }
  jsonDbInitialized = true
}

// Atomic write: write to a temp file, then rename over the original.
// Readers never see a half-written file, and a crash mid-write cannot corrupt the database.
const JSON_DB_TMP_PATH = `${JSON_DB_PATH}.tmp`
let lastJsonBackupAt = 0
const backupJSONDbIfDue = () => {
  const now = Date.now()
  if (now - lastJsonBackupAt < 60 * 60 * 1000 || !fs.existsSync(JSON_DB_PATH)) return
  try {
    fs.copyFileSync(JSON_DB_PATH, `${JSON_DB_PATH}.bak`) // hourly rolling backup
    const day = new Date().toISOString().slice(0, 10)
    const daily = `${JSON_DB_PATH}.${day}.bak`
    if (!fs.existsSync(daily)) fs.copyFileSync(JSON_DB_PATH, daily) // one backup per day
    // keep only the last 14 daily backups
    const dir = path.dirname(JSON_DB_PATH)
    const base = path.basename(JSON_DB_PATH)
    const dailies = fs.readdirSync(dir).filter(f => f.startsWith(`${base}.`) && /\d{4}-\d{2}-\d{2}\.bak$/.test(f)).sort()
    dailies.slice(0, Math.max(0, dailies.length - 14)).forEach(f => fs.unlinkSync(path.join(dir, f)))
    lastJsonBackupAt = now
  } catch (err) {
    console.error('[Database] Backup failed:', err.message)
  }
}
const writeJSONDbSync = (data) => {
  backupJSONDbIfDue()
  fs.writeFileSync(JSON_DB_TMP_PATH, JSON.stringify(data, null, 2), 'utf-8')
  fs.renameSync(JSON_DB_TMP_PATH, JSON_DB_PATH)
}

// Centralized booking payment normalization function to prevent dual/contradictory payment states
const normalizeBooking = (b) => {
  if (!b) return b
  const amount = Number(b.amount) || 0
  const isPaid = String(b.paymentStatus || '').trim().toLowerCase() === 'paid'
  const rawAdv = b.advancePaid !== undefined && b.advancePaid !== null ? Number(b.advancePaid) : null
  const rawBal = b.balanceAmount !== undefined && b.balanceAmount !== null ? Number(b.balanceAmount) : null
  const staffReminderSent = b.staffReminderSent ? 1 : 0
  const staffReminderSentAt = b.staffReminderSentAt || null

  // If status is Paid, or if balance is <= 0 for non-zero shift, or if advance >= amount:
  if (isPaid || (rawBal !== null && rawBal <= 0 && amount > 0) || (rawAdv !== null && rawAdv >= amount && amount > 0)) {
    return {
      ...b,
      paymentStatus: 'Paid',
      advancePaid: amount,
      balanceAmount: 0,
      staffReminderSent,
      staffReminderSentAt
    }
  }

  const advance = rawAdv !== null && rawAdv >= 0 ? rawAdv : 0
  const balance = rawBal !== null && rawBal >= 0 ? rawBal : Math.max(0, amount - advance)
  return {
    ...b,
    advancePaid: advance,
    balanceAmount: balance,
    paymentStatus: balance <= 0 && amount > 0 ? 'Paid' : (advance > 0 ? 'Advance Paid' : (b.paymentStatus || 'Unpaid')),
    staffReminderSent,
    staffReminderSentAt
  }
}

// Read JSON database file
const readJSONDb = async () => {
  initJSONDb()
  const raw = await fs.promises.readFile(JSON_DB_PATH, 'utf-8')
  const data = JSON.parse(raw)
  let dbChanged = false

  // Auto-heal contradictory booking payment records in JSON DB on read
  if (Array.isArray(data.bookings)) {
    data.bookings.forEach(b => {
      const norm = normalizeBooking(b)
      if (b.paymentStatus !== norm.paymentStatus || Number(b.balanceAmount) !== Number(norm.balanceAmount) || Number(b.advancePaid) !== Number(norm.advancePaid)) {
        b.paymentStatus = norm.paymentStatus
        b.balanceAmount = norm.balanceAmount
        b.advancePaid = norm.advancePaid
        dbChanged = true
      }
    })
  }

  if (!data.mtpPrices || !Array.isArray(data.mtpPrices) || data.mtpPrices.length === 0) {
    data.mtpPrices = [...DEFAULT_MOCK_DATA.mtpPrices]
    dbChanged = true
  }
  if (!data.referrals) {
    data.referrals = []
    dbChanged = true
  }

  // Ensure employees array is initialized
  if (!data.employees || !Array.isArray(data.employees) || data.employees.length === 0) {
    data.employees = JSON.parse(JSON.stringify(DEFAULT_MOCK_DATA.employees || []))
    dbChanged = true
  }

  // Convert any old-format staff IDs (AS - NUR - 26-002) to the new format (AS/NS/2026/00002)
  if (migrateLegacyStaffIds(data)) dbChanged = true

  // Auto-backfill staffCategory, designation, and persistent sequential employeeId for Caregivers & Nurses
  if (Array.isArray(data.caregivers)) {
    const nurIds = []
    const cgvIds = []

    // Pass 1: Gather existing employeeIds
    data.caregivers.forEach(c => {
      if (c.employeeId) {
        if (/NUR|\/NS\//.test(c.employeeId)) nurIds.push(c.employeeId)
        else if (/CGV|\/CG\//.test(c.employeeId)) cgvIds.push(c.employeeId)
      }
    })

    let nurCount = 1
    let cgvCount = 1

    // Pass 2: Fill missing attributes & IDs
    data.caregivers.forEach(c => {
      // 1. Staff Category
      if (!c.staffCategory) {
        const spec = String(c.specialty || '').toLowerCase()
        const nm = String(c.name || '').toLowerCase()
        if (
          spec.includes('nurse') || spec.includes('nursing') || spec.includes('icu') || 
          spec.includes('gnm') || spec.includes('clinical') || nm.includes('sister') || 
          nm.includes('nurse') || nm.includes('dr.')
        ) {
          c.staffCategory = 'NUR'
        } else {
          c.staffCategory = 'CGV'
        }
        dbChanged = true
      }

      // 2. Designation
      if (!c.designation) {
        if (c.staffCategory === 'NUR') {
          const spec = String(c.specialty || '').toLowerCase()
          if (spec.includes('icu')) c.designation = 'Critical Care ICU Nurse'
          else if (spec.includes('gnm')) c.designation = 'Registered GNM Staff Nurse'
          else if (spec.includes('doctor') || spec.includes('physician')) c.designation = 'Consulting Physician & Clinical Lead'
          else c.designation = 'Registered Staff Nurse'
        } else {
          const spec = String(c.specialty || '').toLowerCase()
          if (spec.includes('elderly')) c.designation = 'Elderly Care Specialist'
          else if (spec.includes('baby') || spec.includes('mother')) c.designation = 'Mother & Newborn Care Attendant'
          else if (spec.includes('bedside')) c.designation = 'Bedside & Patient Attendant'
          else c.designation = 'Certified Senior Caregiver'
        }
        dbChanged = true
      }

      // 3. Employee ID: issued only once the admin has approved the staff member
      if (!c.employeeId && isApprovedStaffStatus(c.status)) {
        c.employeeId = generateNextStaffEmployeeId(c.staffCategory === 'NUR' ? 'NUR' : 'CGV', data.caregivers.map(x => x.employeeId).filter(Boolean))
        dbChanged = true
      }
    })
  }

  // Auto-backfill staffCategory, designation, and persistent sequential employeeId for MTPs
  if (Array.isArray(data.mtps)) {
    const mtpIds = data.mtps.map(m => m.employeeId).filter(Boolean)
    let mtpCount = 1

    data.mtps.forEach(m => {
      if (!m.staffCategory) {
        m.staffCategory = 'MTP'
        dbChanged = true
      }
      if (!m.designation || m.designation === 'Multi Tasking Professional & Escort' || m.designation === 'Multi Tasking Professional & Escort Partner') {
        m.designation = 'MTP'
        dbChanged = true
      }
      if (!m.employeeId && isApprovedStaffStatus(m.status)) {
        m.employeeId = generateNextStaffEmployeeId('MTP', data.mtps.map(x => x.employeeId).filter(Boolean))
        dbChanged = true
      }
    })
  }

  // Auto-backfill staffCategory & designation for Caregivers & Nurses
  if (Array.isArray(data.caregivers)) {
    data.caregivers.forEach(c => {
      const isNurse = (c.staffCategory === 'NUR') || 
                      (c.employeeId && /NUR|\/NS\//.test(c.employeeId)) || 
                      String(c.specialty || '').toLowerCase().includes('nurse')
      if (isNurse) {
        if (c.staffCategory !== 'NUR') { c.staffCategory = 'NUR'; dbChanged = true; }
        if (!c.designation || c.designation === 'Registered Staff Nurse') { c.designation = 'Nurse'; dbChanged = true; }
      } else {
        if (!c.staffCategory) { c.staffCategory = 'CGV'; dbChanged = true; }
        if (!c.designation || c.designation === 'Certified Caregiver' || c.designation === 'Elderly Care Specialist') { c.designation = 'Caregiver'; dbChanged = true; }
      }
    })
  }

  // Auto-sync any registered caregivers who joined via referral code into referrals table
  if (Array.isArray(data.caregivers)) {
    let synced = false
    data.caregivers.forEach(c => {
      const refCode = (c.referredBy || '').trim().toUpperCase()
      if (refCode && !data.referrals.some(r => r.candidateId === c.id || (r.candidatePhone === c.phone && r.referrerCode === refCode))) {
        const referrer = data.caregivers.find(reg => {
          const cCode = (reg.referCode || reg.uniqueId || db.generateCaregiverReferralCode(reg)).toUpperCase()
          return cCode === refCode
        })
        const newRef = {
          id: data.referrals.length > 0 ? Math.max(...data.referrals.map(r => r.id || 0)) + 1 : 1,
          referrerId: referrer ? referrer.id : null,
          referrerCode: refCode,
          referrerName: referrer ? referrer.name : `Staff Partner (${refCode})`,
          referrerPhone: referrer ? referrer.phone : 'N/A',
          referrerEmail: referrer ? referrer.email : 'N/A',
          referrerSpecialty: referrer ? referrer.specialty : '',
          candidateId: c.id,
          candidateName: c.name,
          candidatePhone: c.phone,
          candidateEmail: c.email,
          candidateSpecialty: c.specialty,
          candidateExperience: c.experience,
          city: c.city || 'Hyderabad',
          state: c.state || 'Telangana',
          googleMapLocation: c.googleMapLocation || '',
          status: c.status || 'Pending',
          joinedAt: c.joinedAt || new Date().toISOString(),
          aadhaar: c.aadhaar || '',
          pan: c.pan || '',
          certificates: c.certificates || '',
          profilePhoto: c.profilePhoto || '',
          experienceCertificate: c.experienceCertificate || '',
          policeVerification: c.policeVerification || '',
          additionalCertificates: c.additionalCertificates || '',
          notes: ''
        }
        data.referrals.push(newRef)
        synced = true
      }
    })
    if (synced) dbChanged = true
  }

  if (dbChanged) {
    try {
      await fs.promises.writeFile(JSON_DB_PATH, JSON.stringify(data, null, 2), 'utf-8')
    } catch (e) {}
  }
  return data
}

// Write JSON database file
const writeJSONDb = async (data) => {
  if (!data.referrals) data.referrals = []
  backupJSONDbIfDue()
  await fs.promises.writeFile(JSON_DB_TMP_PATH, JSON.stringify(data, null, 2), 'utf-8')
  // Windows can briefly lock the target (antivirus / indexer): retry the rename a few times
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.promises.rename(JSON_DB_TMP_PATH, JSON_DB_PATH)
      return
    } catch (err) {
      if (attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err
      await new Promise(r => setTimeout(r, 50 * (attempt + 1)))
    }
  }
}

// Helper to identify MTP / On-Demand Companion tasks
export const isMTPService = (service, isMtpFlag) => {
  if (isMtpFlag === true || isMtpFlag === 1 || isMtpFlag === '1') return true
  if (!service) return false
  const s = String(service).toLowerCase()
  return s.includes('mtp') || 
         s.includes('escort') || 
         s.includes('errand') || 
         s.includes('companion') || 
         s.includes('hospital dropping') ||
         s.includes('medicine delivery') ||
         s.includes('walking') ||
         s.includes('task helper') ||
         s.includes('task force')
}

// An Employee ID / ID card exists only for staff the admin has approved
export const isApprovedStaffStatus = (status) =>
  ['verified', 'approved', 'active'].includes(String(status || '').trim().toLowerCase())

// Staff ID format: AS/CG/2026/00001 (CG = Caregiver, NS = Nurse, MTP = MTP, EMP = Office staff)
const STAFF_ID_CODE = { NUR: 'NS', CGV: 'CG', MTP: 'MTP', EMP: 'EMP' }
const STAFF_ID_KEY = { NS: 'NUR', CG: 'CGV', MTP: 'MTP', EMP: 'EMP' }

// Reads both the new "AS/NS/2026/00002" and the old "AS - NUR - 26-002" format
export const parseStaffEmployeeId = (id) => {
  const raw = String(id || '').trim()
  let m = raw.match(/^AS\s*\/\s*(NS|CG|MTP|EMP)\s*\/\s*(\d{4})\s*\/\s*(\d+)$/i)
  if (m) return { key: STAFF_ID_KEY[m[1].toUpperCase()], year: m[2], n: parseInt(m[3], 10) }
  m = raw.match(/^AS\s*-\s*(NUR|CGV|MTP|EMP)\s*-\s*(\d{2,4})\s*-\s*(\d+)$/i)
  if (m) return { key: m[1].toUpperCase(), year: m[2].length === 2 ? `20${m[2]}` : m[2], n: parseInt(m[3], 10) }
  return null
}

export const formatStaffEmployeeId = (key, year, n) =>
  `AS/${STAFF_ID_CODE[key] || key}/${year}/${String(n).padStart(5, '0')}`

// Converts an old-format ID to the new format (anything else is returned unchanged)
export const toNewStaffEmployeeId = (id) => {
  const p = parseStaffEmployeeId(id)
  return p ? formatStaffEmployeeId(p.key, p.year, p.n) : id
}

const migrateLegacyStaffIds = (data) => {
  let changed = false
  for (const list of [data.caregivers, data.mtps, data.employees]) {
    if (!Array.isArray(list)) continue
    for (const r of list) {
      if (!r || !r.employeeId) continue
      const next = toNewStaffEmployeeId(r.employeeId)
      if (next !== r.employeeId) {
        r.employeeId = next
        changed = true
      }
    }
  }
  return changed
}

// The reference number printed on the appointment letter becomes the Employee ID (when it is still free)
const pickStaffEmployeeId = (row, category, usedIds, reservedRefs) => {
  const ref = String(row.referenceNo || '').trim()
  const p = parseStaffEmployeeId(ref)
  const key = String(category || '').toUpperCase()
  if (p && p.key === key && !(usedIds || []).includes(ref)) return ref
  return generateNextStaffEmployeeId(category, [...(usedIds || []), ...(reservedRefs || [])])
}

// Helper to generate next sequential Employee ID: AS/[CODE]/[YEAR]/[00001]
export const generateNextStaffEmployeeId = (category = 'CGV', existingIds = []) => {
  const raw = String(category || 'CGV').toUpperCase().trim()
  const key = STAFF_ID_KEY[raw] || raw
  const year = String(new Date().getFullYear())

  const numbers = (existingIds || [])
    .map(parseStaffEmployeeId)
    .filter(p => p && p.key === key && p.year === year)
    .map(p => p.n)

  const nextNum = numbers.length > 0 ? Math.max(...numbers) + 1 : 1
  return formatStaffEmployeeId(key, year, nextNum)
}

const toBookingView = (b) => {
  const norm = normalizeBooking(b)
  return {
    ...norm,
    name: norm?.name || norm?.patientName || 'Customer',
    phone: norm?.phone || '',
    service: norm?.service || 'Home Healthcare Support',
    date: norm?.date || (norm?.createdAt ? norm.createdAt.split('T')[0] : '2026-10-19'),
    time: norm?.time || '10:00 AM',
    duration: norm?.duration || 'Standard Shift',
    address: norm?.address || '',
    status: norm?.status || 'Pending',
    paymentStatus: norm?.paymentStatus || 'Unpaid',
    amount: Number(norm?.amount) || 0,
    baseAmount: Number(norm?.baseAmount) || (Number(norm?.amount) ? Math.round(Number(norm.amount) / 1.18) : 0),
    gstAmount: Number(norm?.gstAmount) || (Number(norm?.amount) ? Math.round(Number(norm.amount) - (Number(norm?.baseAmount) || Math.round(Number(norm.amount) / 1.18))) : 0),
    assignedStaff: norm?.assignedStaff || null
  }
}

let lastGigExpiryAt = 0

export const db = {
  // Initialize Database
  init: async () => {
    const host = process.env.DB_HOST
    const user = process.env.DB_USER
    const password = process.env.DB_PASSWORD
    const database = process.env.DB_NAME

    if (host && user && database) {
      console.log(`🔌 Detected MySQL environment variables. Initializing MySQL pool connection...`)
      try {
        pool = mysql.createPool({
          host,
          user,
          password,
          database,
          port: process.env.DB_PORT || 3306,
          waitForConnections: true,
          connectionLimit: 10,
          queueLimit: 0
        })

        // Verify connection & create tables
        const connection = await pool.getConnection()
        console.log(`✅ MySQL connected. Ensuring tables exist...`)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS volunteers (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            email VARCHAR(255) NOT NULL,
            registeredAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS donations (
            id INT AUTO_INCREMENT PRIMARY KEY,
            amount DECIMAL(10,2) NOT NULL,
            donatedAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS enquiries (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            phone VARCHAR(50) NOT NULL,
            email VARCHAR(255),
            service VARCHAR(255),
            city VARCHAR(255),
            message TEXT,
            submittedAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS bookings (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            phone VARCHAR(50) NOT NULL,
            service VARCHAR(255) NOT NULL,
            date VARCHAR(50) NOT NULL,
            time VARCHAR(50) NOT NULL,
            duration VARCHAR(50) NOT NULL,
            address TEXT NOT NULL,
            status VARCHAR(50) DEFAULT 'Pending',
            assignedStaff VARCHAR(255),
            amount DECIMAL(10,2) DEFAULT 0,
            paymentStatus VARCHAR(50) DEFAULT 'Unpaid',
            paymentMethod VARCHAR(100),
            transactionId VARCHAR(255),
            paymentDate VARCHAR(100),
            patientName LONGTEXT,
            patientAge VARCHAR(50),
            patientNeeds LONGTEXT,
            prescription LONGTEXT,
            googleMapLocation TEXT,
            advancePaid DECIMAL(10,2) DEFAULT 0,
            balanceAmount DECIMAL(10,2) DEFAULT 0,
            createdAt VARCHAR(255) NOT NULL
          )
        `)

        try {
          await connection.query('ALTER TABLE bookings ADD COLUMN vitals TEXT')
          console.log('[MySQL] Added column vitals to bookings table.')
        } catch (err) {
          // Column probably already exists, ignore
        }
        try {
          await connection.query('ALTER TABLE bookings ADD COLUMN careLogs TEXT')
          console.log('[MySQL] Added column careLogs to bookings table.')
        } catch (err) {
          // Column probably already exists, ignore
        }

        // (Removed: a startup 'auto-heal' rewrote booking payment status on every restart.)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS caregivers (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            phone VARCHAR(50) NOT NULL,
            email VARCHAR(255),
            specialty VARCHAR(255) NOT NULL,
            experience INT DEFAULT 0,
            status VARCHAR(50) DEFAULT 'Pending',
            aadhaar LONGTEXT,
            pan LONGTEXT,
            certificates LONGTEXT,
            profilePhoto LONGTEXT,
            experienceDetails TEXT,
            workingLocations TEXT,
            availableTimings TEXT,
            state VARCHAR(100),
            city VARCHAR(100),
            googleMapLocation TEXT,
            experienceCertificate LONGTEXT,
            policeVerification LONGTEXT,
            additionalCertificates LONGTEXT,
            joinedAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            email VARCHAR(255) NOT NULL UNIQUE,
            phone VARCHAR(50) NOT NULL,
            password VARCHAR(255) NOT NULL,
            createdAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS services (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            slug VARCHAR(255) NOT NULL UNIQUE,
            short TEXT,
            description TEXT,
            benefits TEXT,
            duration VARCHAR(100),
            price VARCHAR(50) NOT NULL,
            category VARCHAR(50),
            comingSoon TINYINT DEFAULT 0,
            advance INT DEFAULT 0,
            image LONGTEXT,
            about TEXT,
            highlights TEXT,
            images TEXT
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS notifications (
            id INT AUTO_INCREMENT PRIMARY KEY,
            recipient VARCHAR(255) NOT NULL,
            message TEXT NOT NULL,
            type VARCHAR(50) NOT NULL,
            sentAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS otp_verifications (
            email VARCHAR(255) PRIMARY KEY,
            otp VARCHAR(10) NOT NULL,
            role VARCHAR(50) NOT NULL,
            expiresAt BIGINT NOT NULL
          )
        `)

        // New, separate table (additive only): every Razorpay payment id may be used exactly once
        try {
          await connection.query(`
            CREATE TABLE IF NOT EXISTS used_payments (
              paymentId VARCHAR(255) PRIMARY KEY,
              purpose VARCHAR(100),
              usedAt VARCHAR(100)
            )
          `)
        } catch (e) {
          console.warn('[MySQL] Could not create used_payments table:', e.message)
        }

        await connection.query(`
          CREATE TABLE IF NOT EXISTS reviews (
            id INT AUTO_INCREMENT PRIMARY KEY,
            bookingId INT UNIQUE,
            caregiverName VARCHAR(255) NOT NULL,
            rating INT NOT NULL,
            comment TEXT,
            createdAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS announcements (
            id INT AUTO_INCREMENT PRIMARY KEY,
            message TEXT NOT NULL,
            target VARCHAR(50) NOT NULL,
            createdAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS gallery (
            id INT AUTO_INCREMENT PRIMARY KEY,
            imageUrl LONGTEXT NOT NULL,
            title VARCHAR(255) NOT NULL,
            createdAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS blogs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            slug VARCHAR(255) NOT NULL,
            description TEXT NOT NULL,
            content LONGTEXT NOT NULL,
            image TEXT,
            category VARCHAR(255),
            author VARCHAR(255),
            date VARCHAR(255)
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS faqs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            question TEXT NOT NULL,
            answer TEXT NOT NULL,
            createdAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS staff_references (
            id INT AUTO_INCREMENT PRIMARY KEY,
            category VARCHAR(10) NOT NULL,
            referenceNo VARCHAR(60) NOT NULL UNIQUE,
            phone VARCHAR(20) NOT NULL,
            email VARCHAR(255) DEFAULT '',
            createdAt VARCHAR(255) NOT NULL
          )
        `)
        const [staffTermsExists] = await connection.query("SHOW TABLES LIKE 'staff_terms'")
        await connection.query(`
          CREATE TABLE IF NOT EXISTS staff_terms (
            id INT AUTO_INCREMENT PRIMARY KEY,
            body TEXT NOT NULL,
            position INT NOT NULL DEFAULT 0,
            createdAt VARCHAR(255) NOT NULL,
            updatedAt VARCHAR(255) NOT NULL
          )
        `)
        if (staffTermsExists.length === 0) {
          // first run only: seed the standard clauses (an admin who later deletes them all is not re-seeded)
          const seedAt = new Date().toISOString()
          for (let i = 0; i < DEFAULT_STAFF_TERMS.length; i++) {
            await connection.query(
              'INSERT INTO staff_terms (body, position, createdAt, updatedAt) VALUES (?, ?, ?, ?)',
              [DEFAULT_STAFF_TERMS[i], i + 1, seedAt, seedAt]
            )
          }
        }

        await connection.query(`
          CREATE TABLE IF NOT EXISTS mtps (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            phone VARCHAR(50) NOT NULL,
            email VARCHAR(255),
            gender VARCHAR(50),
            age VARCHAR(50),
            state VARCHAR(100) DEFAULT 'Telangana',
            city VARCHAR(100) DEFAULT 'Hyderabad',
            locality VARCHAR(255),
            roles TEXT,
            availability VARCHAR(100),
            vehicle VARCHAR(100),
            drivingLicense VARCHAR(50),
            experience VARCHAR(100),
            skillsSummary TEXT,
            aadhaar VARCHAR(100),
            emergencyContact VARCHAR(255),
            profilePhoto LONGTEXT,
            aadhaarDoc LONGTEXT,
            panDoc LONGTEXT,
            drivingLicenseDoc LONGTEXT,
            tenthCertificateDoc LONGTEXT,
            policeVerificationDoc LONGTEXT,
            status VARCHAR(50) DEFAULT 'Pending',
            adminNotes TEXT,
            staffCategory VARCHAR(50) DEFAULT 'MTP',
            designation VARCHAR(255) DEFAULT 'Multi Tasking Professional & Escort',
            employeeId VARCHAR(100),
            createdAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS mtp_tasks (
            id INT AUTO_INCREMENT PRIMARY KEY,
            icon VARCHAR(50) DEFAULT '🚗',
            title VARCHAR(255) NOT NULL,
            description TEXT NOT NULL,
            active TINYINT DEFAULT 1,
            createdAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS mtp_prices (
            id INT AUTO_INCREMENT PRIMARY KEY,
            hours INT NOT NULL,
            label VARCHAR(100) NOT NULL,
            price INT NOT NULL,
            advancePercentage INT DEFAULT 20,
            gstRate INT DEFAULT 18,
            description VARCHAR(255) NULL,
            active TINYINT DEFAULT 1,
            createdAt VARCHAR(255) NOT NULL
          )
        `)

        await connection.query(`
          CREATE TABLE IF NOT EXISTS referrals (
            id INT AUTO_INCREMENT PRIMARY KEY,
            referrer_id INT NULL,
            referrer_code VARCHAR(100) NOT NULL,
            referrer_name VARCHAR(255) NULL,
            referrer_phone VARCHAR(50) NULL,
            candidate_id INT NULL,
            candidate_name VARCHAR(255) NOT NULL,
            candidate_phone VARCHAR(50) NOT NULL,
            candidate_email VARCHAR(255) NULL,
            candidate_specialty VARCHAR(255) NULL,
            candidate_experience VARCHAR(50) NULL,
            city VARCHAR(100) NULL,
            state VARCHAR(100) NULL,
            status VARCHAR(50) DEFAULT 'Pending',
            joined_at VARCHAR(255) NOT NULL,
            aadhaar LONGTEXT NULL,
            pan LONGTEXT NULL,
            certificates LONGTEXT NULL,
            profile_photo LONGTEXT NULL,
            experience_certificate LONGTEXT NULL,
            police_verification LONGTEXT NULL,
            additional_certificates LONGTEXT NULL,
            notes TEXT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `)

        // Add columns to existing tables if missing
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN password VARCHAR(255)`)
        } catch (e) {
          // ignore column already exists error
        }
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN aadhaar LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN pan LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN referenceNo VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN appointmentLetter LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN referenceNo VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN appointmentLetter LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN certificates LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN profilePhoto LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN experienceDetails TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN workingLocations TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN availableTimings TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN state VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN city VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN googleMapLocation TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN experienceCertificate LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN policeVerification LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN additionalCertificates LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN state VARCHAR(100) DEFAULT 'Telangana'`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN profilePhoto LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN staffCategory VARCHAR(50) DEFAULT 'MTP'`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN designation VARCHAR(255) DEFAULT 'Multi Tasking Professional & Escort'`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN employeeId VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN aadhaarDoc LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN panDoc LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN drivingLicenseDoc LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN tenthCertificateDoc LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN policeVerificationDoc LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN userId INT`)
        } catch (e) {
          // ignore column already exists error
        }
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN paymentMethod VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN transactionId VARCHAR(255)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN paymentDate VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN patientName LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN patientAge VARCHAR(50)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN patientNeeds LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN prescription LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN googleMapLocation TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN advance INT DEFAULT 0`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN advancePaid DECIMAL(10,2) DEFAULT 0`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN balanceAmount DECIMAL(10,2) DEFAULT 0`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN assignedStaffId INT NULL`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN assignedStaffRole VARCHAR(50) NULL`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN assignedStaffPhone VARCHAR(50) NULL`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN caretakerPayout DECIMAL(10,2) DEFAULT 0`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN caretakerPayoutStatus VARCHAR(50) DEFAULT 'Unpaid'`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN caretakerPayoutMethod VARCHAR(100) DEFAULT ''`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN caretakerPayoutRef VARCHAR(255) DEFAULT ''`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN isMtp TINYINT DEFAULT 0`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN mtpAcceptedAt VARCHAR(100) NULL`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN mtpAcceptedBy VARCHAR(255) NULL`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN mtpAcceptedById INT NULL`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN mtpAcceptedPhone VARCHAR(50) NULL`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN staffReminderSent TINYINT DEFAULT 0`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE bookings ADD COLUMN staffReminderSentAt VARCHAR(100) NULL`)
        } catch (e) {}

        // Migration queries for services table
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN slug VARCHAR(255)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN short TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN benefits TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN duration VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN comingSoon TINYINT DEFAULT 0`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN image LONGTEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN about TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN highlights TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE services ADD COLUMN images TEXT`)
        } catch (e) {}

        // Insert initial values if MySQL database is fresh/empty
        const [bookingsRows] = await connection.query('SELECT count(*) as count FROM bookings')
        if (bookingsRows[0].count === 0) {
          console.log('Inserting initial mock bookings into MySQL...')
          for (const b of DEFAULT_MOCK_DATA.bookings) {
            await connection.query(
              'INSERT INTO bookings (name, phone, service, date, time, duration, address, status, assignedStaff, amount, paymentStatus, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [b.name, b.phone, b.service, b.date, b.time, b.duration, b.address, b.status, b.assignedStaff, b.amount, b.paymentStatus, b.createdAt]
            )
          }
        }

        const [caregiverRows] = await connection.query('SELECT count(*) as count FROM caregivers')
        if (caregiverRows[0].count === 0) {
          console.log('Inserting initial mock caregivers into MySQL...')
          for (const c of DEFAULT_MOCK_DATA.caregivers) {
            await connection.query(
              'INSERT INTO caregivers (name, phone, email, specialty, experience, status, joinedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [c.name, c.phone, c.email, c.specialty, c.experience, c.status, c.joinedAt]
            )
          }
        }

        const [enquiryRows] = await connection.query('SELECT count(*) as count FROM enquiries')
        if (enquiryRows[0].count === 0) {
          console.log('Inserting initial mock enquiries into MySQL...')
          for (const e of DEFAULT_MOCK_DATA.enquiries) {
            await connection.query(
              'INSERT INTO enquiries (name, phone, email, service, city, message, submittedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [e.name, e.phone, e.email, e.service, e.city, e.message, e.submittedAt]
            )
          }
        }

        // (Removed: a startup cleanup here deleted live services such as 'elderly-care' on every restart.)

        const [servicesRows] = await connection.query('SELECT count(*) as count FROM services')
        if (servicesRows[0].count === 0) {
          console.log('Inserting initial mock services into MySQL...')
          for (const s of DEFAULT_MOCK_DATA.services) {
            const priceVal = Number(String(s.price).replace(/[^0-9]/g, '')) || 500
            const advanceVal = s.advance || Math.round(priceVal * 0.2)
            await connection.query(
              'INSERT INTO services (title, slug, short, description, benefits, duration, price, category, comingSoon, advance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [s.title, s.slug, s.short, s.description, JSON.stringify(s.benefits), s.duration, s.price, s.category, s.comingSoon ? 1 : 0, advanceVal]
            )
          }
        }

        // Auto migration for gallery and blogs
        try {
          await connection.query(`ALTER TABLE gallery ADD COLUMN category VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE gallery ADD COLUMN location VARCHAR(255)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE gallery ADD COLUMN description TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE gallery ADD COLUMN badge VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE blogs ADD COLUMN readTime VARCHAR(50)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE blogs ADD COLUMN badge VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE blogs ADD COLUMN keyTakeaways TEXT`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE blogs ADD COLUMN createdAt VARCHAR(255)`)
        } catch (e) {}

        // Auto migration for employees table and ID Card columns
        try {
          await connection.query(`
            CREATE TABLE IF NOT EXISTS employees (
              id INT AUTO_INCREMENT PRIMARY KEY,
              name VARCHAR(255) NOT NULL,
              phone VARCHAR(50) DEFAULT '',
              email VARCHAR(255) DEFAULT '',
              designation VARCHAR(255) NOT NULL,
              employeeId VARCHAR(100) NOT NULL UNIQUE,
              profilePhoto LONGTEXT,
              status VARCHAR(50) DEFAULT 'Active',
              joinedAt VARCHAR(255) NOT NULL
            )
          `)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN staffCategory VARCHAR(50) DEFAULT 'CGV'`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN designation VARCHAR(255) DEFAULT 'Elderly Care Specialist'`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN employeeId VARCHAR(100)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN staffCategory VARCHAR(50) DEFAULT 'MTP'`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN designation VARCHAR(255) DEFAULT 'Multi Tasking Professional & Escort'`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN employeeId VARCHAR(100)`)
        } catch (e) {}

        try {
          await connection.query(`ALTER TABLE caregivers ADD COLUMN approvedAt VARCHAR(40)`)
        } catch (e) {}
        try {
          await connection.query(`ALTER TABLE mtps ADD COLUMN approvedAt VARCHAR(40)`)
        } catch (e) {}

        for (const idTable of ['caregivers', 'mtps', 'employees']) {
          try {
            const [idRows] = await connection.query(`SELECT id, employeeId FROM ${idTable} WHERE employeeId LIKE 'AS - %'`)
            for (const r of idRows) {
              const next = toNewStaffEmployeeId(r.employeeId)
              if (next !== r.employeeId) await connection.query(`UPDATE ${idTable} SET employeeId = ? WHERE id = ?`, [next, r.id])
            }
          } catch (e) {}
        }

        // Clean up dummy test data in MySQL
        try {
          await connection.query(`DELETE FROM blogs WHERE title = 'Testing' OR slug = 'testing'`)
        } catch (e) {}
        try {
          await connection.query(`DELETE FROM gallery WHERE title LIKE '%Honey%' OR imageUrl LIKE '%Honey%' OR title = 'Testing'`)
        } catch (e) {}

        // Seed gallery if empty or single dummy
        const [galleryRows] = await connection.query('SELECT count(*) as count FROM gallery')
        if (galleryRows[0].count === 0) {
          console.log('Inserting initial full gallery items into MySQL...')
          for (const g of DEFAULT_MOCK_DATA.gallery) {
            await connection.query(
              'INSERT INTO gallery (id, imageUrl, title, category, location, description, badge, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
              [g.id, g.imageUrl, g.title, g.category || 'General', g.location || 'Hyderabad', g.description || '', g.badge || 'Verified Care', g.createdAt || new Date().toISOString()]
            )
          }
        }

        // Seed blogs if empty or single dummy
        const [blogsRows] = await connection.query('SELECT count(*) as count FROM blogs')
        if (blogsRows[0].count === 0) {
          console.log('Inserting initial full clinical blogs into MySQL...')
          for (const b of DEFAULT_MOCK_DATA.blogs) {
            await connection.query(
              'INSERT INTO blogs (id, title, slug, description, content, image, category, author, date, readTime, badge, keyTakeaways, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [b.id, b.title, b.slug, b.description, b.content, b.image, b.category, b.author, b.date, b.readTime || '5 min read', b.badge || 'Clinical Standard', JSON.stringify(b.keyTakeaways || []), new Date().toISOString()]
            )
          }
        }

        const [faqsRows] = await connection.query('SELECT count(*) as count FROM faqs')
        if (faqsRows[0].count === 0) {
          console.log('Inserting initial mock FAQs into MySQL...')
          for (const f of DEFAULT_MOCK_DATA.faqs) {
            await connection.query(
              'INSERT INTO faqs (question, answer, createdAt) VALUES (?, ?, ?)',
              [f.question, f.answer, new Date().toISOString()]
            )
          }
        }

        const [notificationsRows] = await connection.query('SELECT count(*) as count FROM notifications')
        if (notificationsRows[0].count === 0) {
          console.log('Inserting initial mock notifications into MySQL...')
          for (const n of DEFAULT_MOCK_DATA.notifications) {
            await connection.query(
              'INSERT INTO notifications (recipient, message, type, sentAt) VALUES (?, ?, ?, ?)',
              [n.recipient, n.message, n.type, n.sentAt]
            )
          }
        }

        const [mtpTasksRows] = await connection.query('SELECT count(*) as count FROM mtp_tasks')
        if (mtpTasksRows[0].count === 0) {
          console.log('Inserting initial MTP tasks into MySQL...')
          for (const t of DEFAULT_MOCK_DATA.mtpTasks) {
            await connection.query(
              'INSERT INTO mtp_tasks (icon, title, description, shiftType, earningEstimate, active, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [t.icon, t.title, t.description, t.shiftType, t.earningEstimate, t.active ? 1 : 0, new Date().toISOString()]
            )
          }
        }

        // Indexes for the most frequent lookups (safe to run on every start)
        const indexes = [
          ['bookings', 'userId'], ['bookings', 'phone'], ['bookings', 'assignedStaffId'], ['bookings', 'status'],
          ['users', 'phone'], ['caregivers', 'phone'], ['caregivers', 'name'], ['mtps', 'phone']
        ]
        for (const [table, column] of indexes) {
          try {
            await connection.query(`ALTER TABLE ${table} ADD INDEX idx_${table}_${column} (${column})`)
          } catch (e) {
            if (e.code !== 'ER_DUP_KEYNAME') console.warn(`[MySQL] Index ${table}.${column} skipped:`, e.message)
          }
        }

        connection.release()
        useMySQL = true
        console.log(`✅ MySQL Tables verified and seeded successfully!`)
      } catch (err) {
        // MySQL is configured (live site): do NOT fall back to the local JSON file, that would show
        // old/demo data and save new bookings in the wrong place. Fail so the host restarts the app.
        console.error(`❌ Failed to connect to MySQL database:`, err.message)
        useMySQL = false
        throw err
      }
    } else {
      console.warn(`⚠️ Warning: MySQL environment variables (DB_HOST, DB_USER, DB_NAME) are not defined. Falling back to JSON database.`)
      useMySQL = false
    }
  },

  // Enquiries Operations
  getEnquiries: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM enquiries ORDER BY id DESC')
      return rows
    } else {
      const data = await readJSONDb()
      return [...data.enquiries].reverse()
    }
  },

  addEnquiry: async (enquiryData) => {
    const { name, phone, email = '', service = '', city = '', message = '' } = enquiryData
    const submittedAt = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO enquiries (name, phone, email, service, city, message, submittedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [name, phone, email, service, city, message, submittedAt]
      )
      return { id: result.insertId, name, phone, email, service, city, message, submittedAt }
    } else {
      const data = await readJSONDb()
      const newEnquiry = {
        id: data.enquiries.length > 0 ? Math.max(...data.enquiries.map(e => e.id)) + 1 : 1,
        name,
        phone,
        email,
        service,
        city,
        message,
        submittedAt
      }
      data.enquiries.push(newEnquiry)
      await writeJSONDb(data)
      return newEnquiry
    }
  },

  deleteEnquiry: async (id) => {
    if (useMySQL) {
      await pool.query('DELETE FROM enquiries WHERE id = ?', [id])
      return true
    } else {
      const data = await readJSONDb()
      const initialLength = data.enquiries.length
      data.enquiries = data.enquiries.filter(e => e.id !== Number(id))
      await writeJSONDb(data)
      return data.enquiries.length < initialLength
    }
  },

  // Bookings Operations
  getBookings: async () => {
    let list = []
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM bookings ORDER BY id DESC')
      list = rows || []
    } else {
      const data = await readJSONDb()
      list = [...(data.bookings || [])].reverse()
    }
    return list.map(toBookingView)
  },

  // Only the bookings the shift-reminder job cares about (it runs every 5 minutes)
  getReminderCandidates: async () => {
    const wanted = (b) => ['confirmed', 'active'].includes(String(b.status || '').toLowerCase()) && !!b.assignedStaff
    if (useMySQL) {
      const [rows] = await pool.query("SELECT * FROM bookings WHERE status IN ('Confirmed', 'Active') AND assignedStaff IS NOT NULL AND assignedStaff <> ''")
      return (rows || []).map(toBookingView)
    }
    const data = await readJSONDb()
    return (data.bookings || []).filter(wanted).map(toBookingView)
  },

  // All reviews for a set of bookings in one query
  getReviewsByBookingIds: async (bookingIds) => {
    const ids = (bookingIds || []).map(Number).filter(Boolean)
    if (ids.length === 0) return []
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM reviews WHERE bookingId IN (?)', [ids])
      return rows
    }
    const data = await readJSONDb()
    const set = new Set(ids)
    return (data.reviews || []).filter(r => set.has(Number(r.bookingId)))
  },

  // Customer deletes their own account: personal details are removed, but the booking
  // rows (date, service, amounts) stay because the accounts / GST records need them.
  anonymizeUser: async (id) => {
    const blank = ['phone', 'address', 'patientName', 'patientAge', 'patientNeeds', 'prescription', 'googleMapLocation', 'vitals', 'careLogs']
    if (useMySQL) {
      const connection = await pool.getConnection()
      try {
        await connection.beginTransaction()
        const [users] = await connection.query('SELECT * FROM users WHERE id = ?', [id])
        const user = users[0]
        if (!user) {
          await connection.rollback()
          return false
        }
        const phone = String(user.phone || '').replace(/\D/g, '').slice(-10)
        const owned = phone ? 'userId = ? OR (phone = ? AND (userId IS NULL OR userId = 0))' : 'userId = ?'
        await connection.query(
          `UPDATE bookings SET name = 'Deleted User', ${blank.map(c => `${c} = ''`).join(', ')}, userId = NULL WHERE ${owned}`,
          phone ? [id, phone] : [id]
        )
        const contacts = [user.email, user.phone].filter(Boolean)
        if (contacts.length) {
          await connection.query('DELETE FROM notifications WHERE recipient IN (?)', [contacts])
          await connection.query('DELETE FROM otp_verifications WHERE email IN (?)', [contacts])
        }
        await connection.query('DELETE FROM users WHERE id = ?', [id])
        await connection.commit()
        return true
      } catch (err) {
        await connection.rollback()
        throw err
      } finally {
        connection.release()
      }
    }
    const data = await readJSONDb()
    const user = (data.users || []).find(u => u.id === Number(id))
    if (!user) return false
    const phone = String(user.phone || '').replace(/\D/g, '').slice(-10)
    for (const b of data.bookings || []) {
      const hasOwner = Number(b.userId) > 0
      const mine = Number(b.userId) === Number(id) || (!hasOwner && phone && String(b.phone || '').replace(/\D/g, '').slice(-10) === phone)
      if (!mine) continue
      b.name = 'Deleted User'
      for (const c of blank) b[c] = ''
      if (b.email) b.email = ''
      b.userId = null
    }
    const contacts = [user.email, user.phone].filter(Boolean)
    data.notifications = (data.notifications || []).filter(n => !contacts.includes(n.recipient))
    data.otps = (data.otps || []).filter(o => !contacts.includes(o.email))
    data.users = data.users.filter(u => u.id !== Number(id))
    await writeJSONDb(data)
    return true
  },

  addBooking: async (bookingData) => {
    const norm = normalizeBooking(bookingData)
    const { 
      name, phone, service, date, time, duration, address, 
      status = 'Pending', assignedStaff = null, assignedStaffId = null, assignedStaffRole = null, assignedStaffPhone = null,
      amount = 1200, paymentStatus = 'Unpaid', paymentMethod = '', transactionId = '', paymentDate = '', 
      prescription = '', googleMapLocation = '', caretakerPayout = 0, caretakerPayoutStatus = 'Unpaid', caretakerPayoutMethod = '', caretakerPayoutRef = '', advancePaid = 0, balanceAmount = 0,
      patientName = '', patientAge = '', patientNeeds = '',
      isMtp = null, mtpAcceptedAt = null, mtpAcceptedBy = null, mtpAcceptedById = null, mtpAcceptedPhone = null
    } = norm
    const createdAt = new Date().toISOString()
    const isMtpVal = isMTPService(service, isMtp) ? 1 : 0
    const calcBase = norm.baseAmount !== undefined ? Number(norm.baseAmount) : (Number(amount) ? Math.round(Number(amount) / 1.18) : 0)
    const calcGst = norm.gstAmount !== undefined ? Number(norm.gstAmount) : (Number(amount) ? Math.round(Number(amount) - calcBase) : 0)
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO bookings (name, phone, service, date, time, duration, address, status, assignedStaff, assignedStaffId, assignedStaffRole, assignedStaffPhone, amount, paymentStatus, paymentMethod, transactionId, paymentDate, prescription, googleMapLocation, advancePaid, balanceAmount, patientName, patientAge, patientNeeds, caretakerPayout, caretakerPayoutStatus, caretakerPayoutMethod, caretakerPayoutRef, isMtp, mtpAcceptedAt, mtpAcceptedBy, mtpAcceptedById, mtpAcceptedPhone, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [name, phone, service, date, time, duration, address, status, assignedStaff, assignedStaffId, assignedStaffRole, assignedStaffPhone, amount, paymentStatus, paymentMethod, transactionId, paymentDate, prescription, googleMapLocation, advancePaid, balanceAmount, patientName, patientAge, patientNeeds, Number(caretakerPayout) || 0, caretakerPayoutStatus, caretakerPayoutMethod, caretakerPayoutRef, isMtpVal, mtpAcceptedAt, mtpAcceptedBy, mtpAcceptedById, mtpAcceptedPhone, createdAt]
      )
      return { id: result.insertId, name, phone, service, date, time, duration, address, status, assignedStaff, assignedStaffId, assignedStaffRole, assignedStaffPhone, amount, baseAmount: calcBase, gstAmount: calcGst, paymentStatus, paymentMethod, transactionId, paymentDate, prescription, googleMapLocation, advancePaid, balanceAmount, patientName, patientAge, patientNeeds, caretakerPayout: Number(caretakerPayout) || 0, caretakerPayoutStatus, caretakerPayoutMethod, caretakerPayoutRef, isMtp: isMtpVal, mtpAcceptedAt, mtpAcceptedBy, mtpAcceptedById, mtpAcceptedPhone, createdAt }
    } else {
      const data = await readJSONDb()
      const newBooking = {
        id: data.bookings.length > 0 ? Math.max(...data.bookings.map(b => b.id)) + 1 : 1,
        name,
        phone,
        service,
        date,
        time,
        duration,
        address,
        status,
        assignedStaff,
        assignedStaffId,
        assignedStaffRole,
        assignedStaffPhone,
        amount,
        baseAmount: calcBase,
        gstAmount: calcGst,
        caretakerPayout: Number(caretakerPayout) || 0,
        caretakerPayoutStatus,
        caretakerPayoutMethod,
        caretakerPayoutRef,
        paymentStatus,
        paymentMethod,
        transactionId,
        paymentDate,
        prescription,
        googleMapLocation,
        advancePaid: Number(advancePaid) || 0,
        balanceAmount: Number(balanceAmount) || 0,
        patientName,
        patientAge,
        patientNeeds,
        isMtp: isMtpVal,
        mtpAcceptedAt,
        mtpAcceptedBy,
        mtpAcceptedById,
        mtpAcceptedPhone,
        createdAt
      }
      data.bookings.push(newBooking)
      await writeJSONDb(data)
      return newBooking
    }
  },

  updateBooking: async (id, status, assignedStaff, paymentStatus, staffId = null, staffRole = null, staffPhone = null) => {
    const isPaid = String(paymentStatus || '').trim().toLowerCase() === 'paid'
    if (useMySQL) {
      const [result] = await pool.query(
        `UPDATE bookings SET 
          status = ?, 
          assignedStaff = ?, 
          paymentStatus = ?, 
          assignedStaffId = COALESCE(?, assignedStaffId), 
          assignedStaffRole = COALESCE(?, assignedStaffRole), 
          assignedStaffPhone = COALESCE(?, assignedStaffPhone),
          advancePaid = CASE WHEN ? THEN amount ELSE advancePaid END,
          balanceAmount = CASE WHEN ? THEN 0 ELSE balanceAmount END
        WHERE id = ?`,
        [status, assignedStaff, isPaid ? 'Paid' : paymentStatus, staffId, staffRole, staffPhone, isPaid, isPaid, id]
      )
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const bookingIdx = data.bookings.findIndex(b => b.id === Number(id))
      if (bookingIdx > -1) {
        const oldBooking = data.bookings[bookingIdx]
        const now = new Date().toISOString()
        
        let confirmedAt = oldBooking.confirmedAt
        if ((status === 'Confirmed' || status === 'Active' || status === 'Completed') && !confirmedAt) {
          confirmedAt = now
        }
        
        let assignedAt = oldBooking.assignedAt
        if (assignedStaff && assignedStaff !== oldBooking.assignedStaff && !assignedAt) {
          assignedAt = now
        }
        
        let completedAt = oldBooking.completedAt
        if (status === 'Completed' && !completedAt) {
          completedAt = now
        }

        let cancelledAt = oldBooking.cancelledAt
        if (status === 'Cancelled' && !cancelledAt) {
          cancelledAt = now
        }

        data.bookings[bookingIdx] = {
          ...oldBooking,
          status,
          assignedStaff,
          assignedStaffId: staffId !== null && staffId !== undefined ? staffId : oldBooking.assignedStaffId,
          assignedStaffRole: staffRole || oldBooking.assignedStaffRole,
          assignedStaffPhone: staffPhone || oldBooking.assignedStaffPhone,
          paymentStatus: isPaid ? 'Paid' : (paymentStatus || oldBooking.paymentStatus),
          advancePaid: isPaid ? Number(oldBooking.amount) : oldBooking.advancePaid,
          balanceAmount: isPaid ? 0 : oldBooking.balanceAmount,
          confirmedAt,
          assignedAt,
          completedAt,
          cancelledAt
        }
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  payBookingBalance: async (id, paymentMethod, transactionId) => {
    const paymentDate = new Date().toISOString()
    if (useMySQL) {
      const [rows] = await pool.query('SELECT amount, advancePaid, paymentStatus, balanceAmount, status FROM bookings WHERE id = ?', [id])
      if (rows[0]) {
        if (rows[0].paymentStatus === 'Paid' && (Number(rows[0].balanceAmount) === 0 || rows[0].balanceAmount === null)) {
          return { alreadyPaid: true }
        }
        await pool.query(
          'UPDATE bookings SET paymentStatus = "Paid", advancePaid = amount, balanceAmount = 0, paymentMethod = ?, transactionId = ?, paymentDate = ?, status = CASE WHEN status = "Pending" THEN "Confirmed" ELSE status END WHERE id = ?',
          [paymentMethod, transactionId, paymentDate, id]
        )
        return true
      }
      return false
    } else {
      const data = await readJSONDb()
      const idx = data.bookings.findIndex(b => b.id === Number(id))
      if (idx > -1) {
        const b = data.bookings[idx]
        if (b.paymentStatus === "Paid" && Number(b.balanceAmount) === 0) {
          return { alreadyPaid: true }
        }
        data.bookings[idx] = {
          ...b,
          paymentStatus: "Paid",
          advancePaid: b.amount,
          balanceAmount: 0,
          paymentMethod,
          transactionId,
          paymentDate,
          status: b.status === "Pending" ? "Confirmed" : b.status
        }
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  updateBookingDetails: async (id, details) => {
    const { patientName, patientAge, patientNeeds, address, googleMapLocation } = details
    if (useMySQL) {
      await pool.query(
        'UPDATE bookings SET patientName = ?, patientAge = ?, patientNeeds = ?, address = ?, googleMapLocation = ? WHERE id = ?',
        [patientName, patientAge, patientNeeds, address, googleMapLocation, id]
      )
      return true
    } else {
      const data = await readJSONDb()
      const idx = data.bookings.findIndex(b => b.id === Number(id))
      if (idx > -1) {
        data.bookings[idx] = {
          ...data.bookings[idx],
          patientName,
          patientAge,
          patientNeeds,
          address,
          googleMapLocation
        }
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  // Helper to generate Unique Referral Code for Caregivers (FIRSTNAME + LAST 4 DIGITS OF PHONE)
  generateCaregiverReferralCode: (caregiver) => {
    if (!caregiver) return 'STAFF0000'
    const rawName = (caregiver.name || 'STAFF').trim()
    const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
    const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
    const cleanPhone = (caregiver.phone || '').replace(/[^0-9]/g, '')
    const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
    return `${firstName}${last4}`
  },

  // Caregivers Operations
  getCaregivers: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM caregivers ORDER BY id DESC')
      return rows.map(r => {
        const rawName = (r.name || 'STAFF').trim()
        const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
        const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
        const cleanPhone = (r.phone || '').replace(/[^0-9]/g, '')
        const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
        const code = `${firstName}${last4}`
        return {
          ...r,
          referCode: code,
          referralCode: code,
          uniqueId: code
        }
      })
    } else {
      const data = await readJSONDb()
      return [...data.caregivers].reverse().map(r => {
        const rawName = (r.name || 'STAFF').trim()
        const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
        const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
        const cleanPhone = (r.phone || '').replace(/[^0-9]/g, '')
        const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
        const code = `${firstName}${last4}`
        return {
          ...r,
          referCode: code,
          referralCode: code,
          uniqueId: code
        }
      })
    }
  },

  addCaregiver: async (caregiverData) => {
    const { name, phone, email, specialty, experience, referredBy = '' } = caregiverData
    const joinedAt = new Date().toISOString()
    const rawName = (name || 'STAFF').trim()
    const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
    const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
    const cleanPhone = (phone || '').replace(/[^0-9]/g, '')
    const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
    const code = `${firstName}${last4}`
    const cleanReferredBy = (referredBy || '').trim().toUpperCase()

    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO caregivers (name, phone, email, specialty, experience, joinedAt) VALUES (?, ?, ?, ?, ?, ?)',
        [name, phone, email, specialty, experience, joinedAt]
      )
      return { 
        id: result.insertId, 
        name, 
        phone, 
        email, 
        specialty, 
        experience, 
        status: 'Pending', 
        joinedAt,
        uniqueId: code,
        referCode: code,
        referralCode: code,
        referredBy: cleanReferredBy
      }
    } else {
      const data = await readJSONDb()
      const newCaregiver = {
        id: data.caregivers.length > 0 ? Math.max(...data.caregivers.map(c => c.id)) + 1 : 1,
        name,
        phone,
        email,
        specialty,
        experience,
        status: 'Pending',
        joinedAt,
        uniqueId: code,
        referCode: code,
        referralCode: code,
        referredBy: cleanReferredBy
      }
      data.caregivers.push(newCaregiver)
      await writeJSONDb(data)
      return newCaregiver
    }
  },

  updateCaregiverStatus: async (id, status) => {
    if (useMySQL) {
      const [result] = await pool.query(
        'UPDATE caregivers SET status = ? WHERE id = ?',
        [status, id]
      )
      try {
        await pool.query('UPDATE referrals SET status = ? WHERE candidate_id = ?', [status, id])
      } catch (e) {}
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const caregiverIdx = data.caregivers.findIndex(c => c.id === Number(id))
      if (caregiverIdx > -1) {
        data.caregivers[caregiverIdx].status = status
        if (data.referrals) {
          data.referrals.filter(r => r.candidateId === Number(id)).forEach(r => {
            r.status = status
          })
        }
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  // Users Auth & Management
  addUser: async (userData) => {
    const { name, email, phone, password } = userData
    const createdAt = new Date().toISOString()
    const hashedPassword = await bcrypt.hash(password, 10)
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO users (name, email, phone, password, createdAt) VALUES (?, ?, ?, ?, ?)',
        [name, email.toLowerCase().trim(), phone, hashedPassword, createdAt]
      )
      return { id: result.insertId, name, email, phone, createdAt }
    } else {
      const data = await readJSONDb()
      if (!data.users) data.users = []
      const newUser = {
        id: data.users.length > 0 ? Math.max(...data.users.map(u => u.id)) + 1 : 1,
        name,
        email: email.toLowerCase().trim(),
        phone,
        password: hashedPassword,
        createdAt
      }
      data.users.push(newUser)
      await writeJSONDb(data)
      return newUser
    }
  },

  getUserById: async (id) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [id])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.users) data.users = []
      return data.users.find(u => u.id === Number(id)) || null
    }
  },

  getUserByEmail: async (email) => {
    const normalized = email.toLowerCase().trim()
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [normalized])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.users) data.users = []
      return data.users.find(u => u.email === normalized) || null
    }
  },

  getUserByPhone: async (phone) => {
    const clean = (phone || '').replace(/[^0-9]/g, '')
    const last10 = clean.slice(-10)
    if (!last10) return null
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM users WHERE phone = ? OR phone = ? OR phone LIKE ?', [phone, clean, `%${last10}`])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.users) data.users = []
      return data.users.find(u => u.phone && u.phone.replace(/[^0-9]/g, '').slice(-10) === last10) || null
    }
  },

  getUserByIdentifier: async (identifier) => {
    if (!identifier) return null
    const str = String(identifier).trim()
    if (str.includes('@')) {
      return await db.getUserByEmail(str)
    }
    return await db.getUserByPhone(str)
  },

  getCaregiverByEmail: async (email) => {
    const normalized = email.toLowerCase().trim()
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM caregivers WHERE email = ?', [normalized])
      if (!rows[0]) return null
      const rawName = (rows[0].name || 'STAFF').trim()
      const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
      const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
      const cleanPhone = (rows[0].phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...rows[0], referCode: code, referralCode: code, uniqueId: code }
    } else {
      const data = await readJSONDb()
      const c = data.caregivers.find(c => c.email && c.email.toLowerCase().trim() === normalized) || null
      if (!c) return null
      const rawName = (c.name || 'STAFF').trim()
      const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
      const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
      const cleanPhone = (c.phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...c, referCode: code, referralCode: code, uniqueId: code }
    }
  },

  getCaregiverByPhone: async (phone) => {
    const clean = (phone || '').replace(/[^0-9]/g, '')
    const last10 = clean.slice(-10)
    if (!last10) return null
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM caregivers WHERE phone = ? OR phone = ? OR phone LIKE ?', [phone, clean, `%${last10}`])
      if (!rows[0]) return null
      const rawName = (rows[0].name || 'STAFF').trim()
      const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
      const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
      const cleanPhone = (rows[0].phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...rows[0], referCode: code, referralCode: code, uniqueId: code }
    } else {
      const data = await readJSONDb()
      if (!data.caregivers) data.caregivers = []
      const c = data.caregivers.find(c => c.phone && c.phone.replace(/[^0-9]/g, '').slice(-10) === last10) || null
      if (!c) return null
      const rawName = (c.name || 'STAFF').trim()
      const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
      const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
      const cleanPhone = (c.phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...c, referCode: code, referralCode: code, uniqueId: code }
    }
  },

  getCaregiverByIdentifier: async (identifier) => {
    if (!identifier) return null
    const str = String(identifier).trim()
    if (str.includes('@')) {
      return await db.getCaregiverByEmail(str)
    }
    return await db.getCaregiverByPhone(str)
  },

  getCaregiverById: async (id) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM caregivers WHERE id = ?', [id])
      if (!rows[0]) return null
      const rawName = (rows[0].name || 'STAFF').trim()
      const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
      const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
      const cleanPhone = (rows[0].phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...rows[0], referCode: code, referralCode: code, uniqueId: code }
    } else {
      const data = await readJSONDb()
      const c = data.caregivers.find(c => c.id === Number(id))
      if (!c) return null
      const rawName = (c.name || 'STAFF').trim()
      const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
      const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
      const cleanPhone = (c.phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...c, referCode: code, referralCode: code, uniqueId: code }
    }
  },

  getCaregiverByName: async (name) => {
    const trimmed = name.trim()
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM caregivers WHERE name = ?', [trimmed])
      if (!rows[0]) return null
      const rawName = (rows[0].name || 'STAFF').trim()
      const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
      const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
      const cleanPhone = (rows[0].phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...rows[0], referCode: code, referralCode: code, uniqueId: code }
    } else {
      const data = await readJSONDb()
      const c = data.caregivers.find(c => c.name && c.name.trim() === trimmed) || null
      if (!c) return null
      const rawName = (c.name || 'STAFF').trim()
      const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
      const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
      const cleanPhone = (c.phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...c, referCode: code, referralCode: code, uniqueId: code }
    }
  },

  updateCaregiverProfile: async (id, profileData) => {
    const { 
      name, phone, specialty, experience, 
      aadhaar, pan, certificates, profilePhoto, 
      experienceDetails, workingLocations, availableTimings,
      state, city, googleMapLocation,
      experienceCertificate, policeVerification, additionalCertificates
    } = profileData
    if (useMySQL) {
      const [result] = await pool.query(
        `UPDATE caregivers SET 
          name = COALESCE(?, name), 
          phone = COALESCE(?, phone), 
          specialty = COALESCE(?, specialty), 
          experience = COALESCE(?, experience), 
          aadhaar = COALESCE(?, aadhaar), 
          pan = COALESCE(?, pan), 
          certificates = COALESCE(?, certificates), 
          profilePhoto = COALESCE(?, profilePhoto), 
          experienceDetails = COALESCE(?, experienceDetails), 
          workingLocations = COALESCE(?, workingLocations), 
          availableTimings = COALESCE(?, availableTimings),
          state = COALESCE(?, state),
          city = COALESCE(?, city),
          googleMapLocation = COALESCE(?, googleMapLocation),
          experienceCertificate = COALESCE(?, experienceCertificate),
          policeVerification = COALESCE(?, policeVerification),
          additionalCertificates = COALESCE(?, additionalCertificates)
        WHERE id = ?`,
        [
          name !== undefined ? name : null, 
          phone !== undefined ? phone : null, 
          specialty !== undefined ? specialty : null, 
          experience !== undefined ? Number(experience) : null, 
          aadhaar !== undefined ? aadhaar : null, 
          pan !== undefined ? pan : null, 
          certificates !== undefined ? certificates : null, 
          profilePhoto !== undefined ? profilePhoto : null, 
          experienceDetails !== undefined ? experienceDetails : null, 
          workingLocations !== undefined ? workingLocations : null, 
          availableTimings !== undefined ? availableTimings : null, 
          state !== undefined ? state : null,
          city !== undefined ? city : null,
          googleMapLocation !== undefined ? googleMapLocation : null,
          experienceCertificate !== undefined ? experienceCertificate : null,
          policeVerification !== undefined ? policeVerification : null,
          additionalCertificates !== undefined ? additionalCertificates : null,
          id
        ]
      )
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const idx = data.caregivers.findIndex(c => c.id === Number(id))
      if (idx > -1) {
        data.caregivers[idx] = {
          ...data.caregivers[idx],
          name: name !== undefined ? name : data.caregivers[idx].name,
          phone: phone !== undefined ? phone : data.caregivers[idx].phone,
          specialty: specialty !== undefined ? specialty : data.caregivers[idx].specialty,
          experience: experience !== undefined ? Number(experience) : data.caregivers[idx].experience,
          aadhaar: aadhaar !== undefined ? aadhaar : data.caregivers[idx].aadhaar,
          pan: pan !== undefined ? pan : data.caregivers[idx].pan,
          certificates: certificates !== undefined ? certificates : data.caregivers[idx].certificates,
          profilePhoto: profilePhoto !== undefined ? profilePhoto : data.caregivers[idx].profilePhoto,
          experienceDetails: experienceDetails !== undefined ? experienceDetails : data.caregivers[idx].experienceDetails,
          workingLocations: workingLocations !== undefined ? workingLocations : data.caregivers[idx].workingLocations,
          availableTimings: availableTimings !== undefined ? availableTimings : data.caregivers[idx].availableTimings,
          state: state !== undefined ? state : data.caregivers[idx].state,
          city: city !== undefined ? city : data.caregivers[idx].city,
          googleMapLocation: googleMapLocation !== undefined ? googleMapLocation : data.caregivers[idx].googleMapLocation,
          experienceCertificate: experienceCertificate !== undefined ? experienceCertificate : data.caregivers[idx].experienceCertificate,
          policeVerification: policeVerification !== undefined ? policeVerification : data.caregivers[idx].policeVerification,
          additionalCertificates: additionalCertificates !== undefined ? additionalCertificates : data.caregivers[idx].additionalCertificates
        }
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  updateUserPassword: async (id, hashedPassword) => {
    if (useMySQL) {
      await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, id])
    } else {
      const data = await readJSONDb()
      const idx = data.users.findIndex(u => u.id === Number(id))
      if (idx > -1) {
        data.users[idx].password = hashedPassword
        await writeJSONDb(data)
      }
    }
  },

  updateCaregiverPassword: async (id, hashedPassword) => {
    if (useMySQL) {
      await pool.query('UPDATE caregivers SET password = ? WHERE id = ?', [hashedPassword, id])
    } else {
      const data = await readJSONDb()
      const idx = data.caregivers.findIndex(c => c.id === Number(id))
      if (idx > -1) {
        data.caregivers[idx].password = hashedPassword
        await writeJSONDb(data)
      }
    }
  },

  addCaregiverWithPassword: async (caregiverData) => {
    const { 
      name, phone, email, specialty, experience, 
      staffCategory: inputCategory, designation: inputDesignation, employeeId: inputEmployeeId,
      aadhaar = '', pan = '', certificates = '', profilePhoto = '', 
      experienceDetails = '', workingLocations = '', availableTimings = '',
      state = '', city = '', googleMapLocation = '',
      experienceCertificate = '', policeVerification = '', additionalCertificates = '',
      referredBy = '',
      status: inputStatus
    } = caregiverData
    // Public forms never pass a status; only the admin "Issue ID Card" screen does
    const status = inputStatus || 'Pending'

    // Infer staffCategory if not explicitly specified
    let staffCategory = inputCategory === 'NUR' || inputCategory === 'CGV' ? inputCategory : null
    if (!staffCategory) {
      const spec = String(specialty || '').toLowerCase()
      const nm = String(name || '').toLowerCase()
      if (
        spec.includes('nurse') || spec.includes('nursing') || spec.includes('icu') || 
        spec.includes('gnm') || spec.includes('clinical') || nm.includes('sister') || 
        nm.includes('nurse') || nm.includes('dr.')
      ) {
        staffCategory = 'NUR'
      } else {
        staffCategory = 'CGV'
      }
    }

    // Infer designation if not explicitly specified
    let designation = (inputDesignation || '').trim()
    if (!designation) {
      if (staffCategory === 'NUR') {
        const spec = String(specialty || '').toLowerCase()
        if (spec.includes('icu')) designation = 'Critical Care ICU Nurse'
        else if (spec.includes('gnm')) designation = 'Registered GNM Staff Nurse'
        else if (spec.includes('doctor') || spec.includes('physician')) designation = 'Consulting Physician & Clinical Lead'
        else designation = 'Registered Staff Nurse'
      } else {
        const spec = String(specialty || '').toLowerCase()
        if (spec.includes('elderly')) designation = 'Elderly Care Specialist'
        else if (spec.includes('baby') || spec.includes('mother')) designation = 'Mother & Newborn Care Attendant'
        else if (spec.includes('bedside')) designation = 'Bedside & Patient Attendant'
        else designation = 'Certified Senior Caregiver'
      }
    }

    const joinedAt = new Date().toISOString()
    const dummyPassword = ''
    const rawName = (name || 'STAFF').trim()
    const nameWithoutTitle = rawName.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?|sister|nurse)\s+/i, '').trim()
    const firstName = (nameWithoutTitle.split(/\s+/)[0] || 'STAFF').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'STAFF'
    const cleanPhone = (phone || '').replace(/[^0-9]/g, '')
    const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
    const code = `${firstName}${last4}`
    const cleanReferredBy = (referredBy || '').trim().toUpperCase()

    if (useMySQL) {
      const [idRows] = await pool.query('SELECT employeeId FROM caregivers WHERE employeeId IS NOT NULL')
      const existingIds = (idRows || []).map(r => r.employeeId)
      const employeeId = isApprovedStaffStatus(status) ? (inputEmployeeId || generateNextStaffEmployeeId(staffCategory, existingIds)) : null

      const [result] = await pool.query(
        'INSERT INTO caregivers (name, phone, email, specialty, experience, password, joinedAt, aadhaar, pan, certificates, profilePhoto, experienceDetails, workingLocations, availableTimings, state, city, googleMapLocation, experienceCertificate, policeVerification, additionalCertificates, staffCategory, designation, employeeId, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [name, phone, email, specialty, experience, dummyPassword, joinedAt, aadhaar, pan, certificates, profilePhoto, experienceDetails, workingLocations, availableTimings, state, city, googleMapLocation, experienceCertificate, policeVerification, additionalCertificates, staffCategory, designation, employeeId, status]
      )
      const candidateId = result.insertId
      if (cleanReferredBy) {
        try {
          const [refRows] = await pool.query('SELECT * FROM caregivers WHERE id = ? OR name LIKE ?', [cleanReferredBy, `%${cleanReferredBy}%`])
          const referrer = refRows && refRows.length > 0 ? refRows[0] : null
          await pool.query(
            'INSERT INTO referrals (referrer_id, referrer_code, referrer_name, referrer_phone, candidate_id, candidate_name, candidate_phone, candidate_email, candidate_specialty, candidate_experience, city, state, status, joined_at, aadhaar, pan, certificates, profile_photo, experience_certificate, police_verification, additional_certificates, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              referrer ? referrer.id : null,
              cleanReferredBy,
              referrer ? referrer.name : `Staff Partner (${cleanReferredBy})`,
              referrer ? referrer.phone : 'N/A',
              candidateId,
              name,
              phone,
              email,
              specialty,
              experience,
              city || 'Hyderabad',
              state || 'Telangana',
              'Pending',
              joinedAt,
              aadhaar,
              pan,
              certificates,
              profilePhoto,
              experienceCertificate,
              policeVerification,
              additionalCertificates,
              ''
            ]
          )
        } catch (err) {
          console.error('Failed to insert MySQL referral row:', err)
        }
      }
      return { id: candidateId, name, phone, email, specialty, experience, status, joinedAt, state, city, googleMapLocation, experienceCertificate, policeVerification, additionalCertificates, uniqueId: code, referCode: code, referralCode: code, referredBy: cleanReferredBy, staffCategory, designation, employeeId }
    } else {
      const data = await readJSONDb()
      const existingIds = (data.caregivers || []).map(c => c.employeeId).filter(Boolean)
      const employeeId = isApprovedStaffStatus(status) ? (inputEmployeeId || generateNextStaffEmployeeId(staffCategory, existingIds)) : null

      const newCaregiver = {
        id: data.caregivers.length > 0 ? Math.max(...data.caregivers.map(c => c.id)) + 1 : 1,
        name,
        phone,
        email,
        specialty,
        experience,
        staffCategory,
        designation,
        employeeId,
        password: dummyPassword,
        status,
        joinedAt,
        aadhaar,
        pan,
        certificates,
        profilePhoto,
        experienceDetails,
        workingLocations,
        availableTimings,
        state,
        city,
        googleMapLocation,
        experienceCertificate,
        policeVerification,
        additionalCertificates,
        uniqueId: code,
        referCode: code,
        referralCode: code,
        referredBy: cleanReferredBy
      }
      data.caregivers.push(newCaregiver)

      // Insert full candidate details into dedicated referrals table
      if (cleanReferredBy) {
        if (!data.referrals) data.referrals = []
        const referrer = data.caregivers.find(c => {
          const cCode = (c.referCode || c.uniqueId || db.generateCaregiverReferralCode(c)).toUpperCase()
          return cCode === cleanReferredBy
        })
        const newReferralRecord = {
          id: data.referrals.length > 0 ? Math.max(...data.referrals.map(r => r.id || 0)) + 1 : 1,
          referrerId: referrer ? referrer.id : null,
          referrerCode: cleanReferredBy,
          referrerName: referrer ? referrer.name : `Staff Partner (${cleanReferredBy})`,
          referrerPhone: referrer ? referrer.phone : 'N/A',
          referrerEmail: referrer ? referrer.email : 'N/A',
          referrerSpecialty: referrer ? referrer.specialty : '',
          candidateId: newCaregiver.id,
          candidateName: newCaregiver.name,
          candidatePhone: newCaregiver.phone,
          candidateEmail: newCaregiver.email,
          candidateSpecialty: newCaregiver.specialty,
          candidateExperience: newCaregiver.experience,
          city: newCaregiver.city || 'Hyderabad',
          state: newCaregiver.state || 'Telangana',
          googleMapLocation: newCaregiver.googleMapLocation || '',
          status: newCaregiver.status || 'Pending',
          joinedAt: newCaregiver.joinedAt,
          aadhaar: newCaregiver.aadhaar || '',
          pan: newCaregiver.pan || '',
          certificates: newCaregiver.certificates || '',
          profilePhoto: newCaregiver.profilePhoto || '',
          experienceCertificate: newCaregiver.experienceCertificate || '',
          policeVerification: newCaregiver.policeVerification || '',
          additionalCertificates: newCaregiver.additionalCertificates || '',
          notes: ''
        }
        data.referrals.push(newReferralRecord)
      }

      await writeJSONDb(data)
      return newCaregiver
    }
  },

  // User Bookings Operations
  addBookingForUser: async (bookingData) => {
    const norm = normalizeBooking(bookingData)
    const { 
      name, phone, service, date, time, duration, address, amount = 1200, 
      baseAmount: providedBase, gstAmount: providedGst,
      userId = null, patientName = '', patientAge = '', patientNeeds = '', 
      prescription = '', googleMapLocation = '', paymentStatus = 'Unpaid', 
      paymentMethod = '', transactionId = '', paymentDate = '', 
      advancePaid = 0, balanceAmount = 0,
      isMtp = null
    } = norm

    const finalAmount = Number(amount) || 1200
    const finalBase = providedBase !== undefined && providedBase !== null ? Number(providedBase) : Math.round(finalAmount / 1.18)
    const finalGst = providedGst !== undefined && providedGst !== null ? Number(providedGst) : (finalAmount - finalBase)
    const isMtpVal = isMTPService(service, isMtp) ? 1 : 0

    const createdAt = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO bookings (name, phone, service, date, time, duration, address, amount, userId, createdAt, patientName, patientAge, patientNeeds, prescription, googleMapLocation, paymentStatus, paymentMethod, transactionId, paymentDate, advancePaid, balanceAmount, isMtp, mtpAcceptedAt, mtpAcceptedBy, mtpAcceptedById, mtpAcceptedPhone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL)',
        [name, phone, service, date, time, duration, address, finalAmount, userId, createdAt, patientName, patientAge, patientNeeds, prescription, googleMapLocation, paymentStatus, paymentMethod, transactionId, paymentDate, advancePaid, balanceAmount, isMtpVal]
      )
      return { id: result.insertId, name, phone, service, date, time, duration, address, status: 'Pending', assignedStaff: null, amount: finalAmount, baseAmount: finalBase, gstAmount: finalGst, paymentStatus, userId, createdAt, patientName, patientAge, patientNeeds, prescription, googleMapLocation, paymentMethod, transactionId, paymentDate, advancePaid, balanceAmount, isMtp: isMtpVal, mtpAcceptedAt: null, mtpAcceptedBy: null, mtpAcceptedById: null, mtpAcceptedPhone: null }
    } else {
      const data = await readJSONDb()
      const newBooking = {
        id: data.bookings.length > 0 ? Math.max(...data.bookings.map(b => b.id)) + 1 : 1,
        name,
        phone,
        service,
        date,
        time,
        duration,
        address,
        status: 'Pending',
        assignedStaff: null,
        amount: finalAmount,
        baseAmount: finalBase,
        gstAmount: finalGst,
        paymentStatus,
        paymentMethod,
        transactionId,
        paymentDate,
        userId: userId ? Number(userId) : null,
        patientName,
        patientAge,
        patientNeeds,
        prescription,
        googleMapLocation,
        advancePaid: Number(advancePaid) || 0,
        balanceAmount: Number(balanceAmount) || 0,
        isMtp: isMtpVal,
        mtpAcceptedAt: null,
        mtpAcceptedBy: null,
        mtpAcceptedById: null,
        mtpAcceptedPhone: null,
        createdAt
      }
      data.bookings.push(newBooking)
      await writeJSONDb(data)
      return newBooking
    }
  },

  getBookingById: async (id) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM bookings WHERE id = ?', [id])
      return rows[0] ? normalizeBooking(rows[0]) : null
    } else {
      const data = await readJSONDb()
      const b = data.bookings.find(b => b.id === Number(id))
      return b ? normalizeBooking(b) : null
    }
  },

  getBookingsByUserId: async (userId, userPhone = null) => {
    const cleanPhone = userPhone ? String(userPhone).replace(/\D/g, '').slice(-10) : null
    if (useMySQL) {
      if (cleanPhone) {
        // Phone matching only picks up bookings that are not owned by another account (e.g. admin-created walk-in bookings)
        const [rows] = await pool.query('SELECT * FROM bookings WHERE userId = ? OR (phone = ? AND (userId IS NULL OR userId = 0)) ORDER BY id DESC', [userId, cleanPhone])
        return (rows || []).map(normalizeBooking)
      }
      const [rows] = await pool.query('SELECT * FROM bookings WHERE userId = ? ORDER BY id DESC', [userId])
      return (rows || []).map(normalizeBooking)
    } else {
      const data = await readJSONDb()
      if (!data.bookings) return []
      return data.bookings.filter(b => {
        if (userId && Number(b.userId) === Number(userId)) return true
        const hasOwner = b.userId !== undefined && b.userId !== null && b.userId !== '' && Number(b.userId) !== 0
        if (!hasOwner && cleanPhone && b.phone && String(b.phone).replace(/\D/g, '').slice(-10) === cleanPhone) return true
        return false
      }).reverse().map(normalizeBooking)
    }
  },

  getBookingsByAssignedStaff: async (staffName, staffId = null) => {
    const trimmed = (staffName || '').trim().toLowerCase()
    const numericId = staffId ? Number(staffId) : null
    if (useMySQL) {
      if (numericId && trimmed) {
        const [rows] = await pool.query(
          'SELECT * FROM bookings WHERE assignedStaffId = ? OR LOWER(TRIM(assignedStaff)) = ? ORDER BY id DESC',
          [numericId, trimmed]
        )
        return (rows || []).map(normalizeBooking)
      } else if (numericId) {
        const [rows] = await pool.query('SELECT * FROM bookings WHERE assignedStaffId = ? ORDER BY id DESC', [numericId])
        return (rows || []).map(normalizeBooking)
      } else if (trimmed) {
        const [rows] = await pool.query('SELECT * FROM bookings WHERE LOWER(TRIM(assignedStaff)) = ? ORDER BY id DESC', [trimmed])
        return (rows || []).map(normalizeBooking)
      }
      return []
    } else {
      const data = await readJSONDb()
      if (!data.bookings) return []
      return data.bookings.filter(b => {
        if (numericId && Number(b.assignedStaffId) === numericId) return true
        if (trimmed && b.assignedStaff && b.assignedStaff.trim().toLowerCase() === trimmed) return true
        return false
      }).reverse().map(normalizeBooking)
    }
  },

  rescheduleBooking: async (id, date, time) => {
    if (useMySQL) {
      const [result] = await pool.query('UPDATE bookings SET date = ?, time = ?, staffReminderSent = 0, staffReminderSentAt = NULL WHERE id = ?', [date, time, id])
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const idx = data.bookings.findIndex(b => b.id === Number(id))
      if (idx > -1) {
        data.bookings[idx].date = date
        data.bookings[idx].time = time
        data.bookings[idx].staffReminderSent = 0
        data.bookings[idx].staffReminderSentAt = null
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  markStaffReminderSent: async (id, interval = '1 hour') => {
    const timestamp = new Date().toISOString()
    if (useMySQL) {
      try {
        const [result] = await pool.query('UPDATE bookings SET staffReminderSent = 1, staffReminderSentAt = ?, staffReminderInterval = ? WHERE id = ?', [timestamp, interval, id])
        return result.affectedRows > 0
      } catch (e) {
        const [result] = await pool.query('UPDATE bookings SET staffReminderSent = 1, staffReminderSentAt = ? WHERE id = ?', [timestamp, id])
        return result.affectedRows > 0
      }
    } else {
      const data = await readJSONDb()
      const idx = data.bookings.findIndex(b => b.id === Number(id))
      if (idx > -1) {
        data.bookings[idx].staffReminderSent = 1
        data.bookings[idx].staffReminderSentAt = timestamp
        data.bookings[idx].staffReminderInterval = interval
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  cancelBooking: async (id) => {
    if (useMySQL) {
      const [result] = await pool.query("UPDATE bookings SET status = 'Cancelled' WHERE id = ?", [id])
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const idx = data.bookings.findIndex(b => b.id === Number(id))
      if (idx > -1) {
        data.bookings[idx].status = 'Cancelled'
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  // Admin CRUD operations: Users
  getUsers: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT id, name, email, phone, createdAt FROM users ORDER BY id DESC')
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.users) data.users = []
      return data.users.map(({ password, ...u }) => u).reverse()
    }
  },

  // Admin "delete customer": same rule as self-delete, booking / billing rows are never removed
  deleteUser: async (id) => db.anonymizeUser(id),

  // Admin CRUD operations: Bookings (Full Edit & Delete)
  adminUpdateBooking: async (id, bookingData) => {
    const { 
      name, phone, service, date, time, duration, address, status, 
      assignedStaff, assignedStaffId, assignedStaffRole, assignedStaffPhone,
      amount, paymentStatus, paymentMethod = '', 
      transactionId = '', paymentDate = '', caretakerPayout, 
      caretakerPayoutStatus, caretakerPayoutMethod, caretakerPayoutRef,
      advancePaid, balanceAmount, patientName, patientAge, patientNeeds, googleMapLocation,
      isMtp, mtpAcceptedAt, mtpAcceptedBy, mtpAcceptedById, mtpAcceptedPhone
    } = bookingData

    const parsedAmount = Number(amount) || 0
    const isPaid = String(paymentStatus || '').trim().toLowerCase() === 'paid' || 
                   (balanceAmount !== undefined && Number(balanceAmount) <= 0 && parsedAmount > 0) ||
                   (advancePaid !== undefined && Number(advancePaid) >= parsedAmount && parsedAmount > 0)

    const finalPaymentStatus = isPaid ? 'Paid' : (paymentStatus || 'Unpaid')
    const finalAdvancePaid = isPaid ? parsedAmount : (advancePaid !== undefined ? Number(advancePaid) : null)
    const finalBalanceAmount = isPaid ? 0 : (balanceAmount !== undefined ? Number(balanceAmount) : null)

    if (useMySQL) {
      const [result] = await pool.query(
        'UPDATE bookings SET name = ?, phone = ?, service = ?, date = ?, time = ?, duration = ?, address = ?, status = ?, assignedStaff = ?, assignedStaffId = COALESCE(?, assignedStaffId), assignedStaffRole = COALESCE(?, assignedStaffRole), assignedStaffPhone = COALESCE(?, assignedStaffPhone), amount = ?, paymentStatus = ?, paymentMethod = ?, transactionId = ?, paymentDate = ?, advancePaid = COALESCE(?, advancePaid), balanceAmount = COALESCE(?, balanceAmount), patientName = COALESCE(?, patientName), patientAge = COALESCE(?, patientAge), patientNeeds = COALESCE(?, patientNeeds), googleMapLocation = COALESCE(?, googleMapLocation), caretakerPayout = COALESCE(?, caretakerPayout), caretakerPayoutStatus = COALESCE(?, caretakerPayoutStatus), caretakerPayoutMethod = COALESCE(?, caretakerPayoutMethod), caretakerPayoutRef = COALESCE(?, caretakerPayoutRef), isMtp = COALESCE(?, isMtp), mtpAcceptedAt = COALESCE(?, mtpAcceptedAt), mtpAcceptedBy = COALESCE(?, mtpAcceptedBy), mtpAcceptedById = COALESCE(?, mtpAcceptedById), mtpAcceptedPhone = COALESCE(?, mtpAcceptedPhone) WHERE id = ?',
        [name, phone, service, date, time, duration, address, status, assignedStaff || null, assignedStaffId !== undefined ? assignedStaffId : null, assignedStaffRole || null, assignedStaffPhone || null, parsedAmount, finalPaymentStatus, paymentMethod, transactionId, paymentDate || (isPaid ? new Date().toISOString() : ''), finalAdvancePaid, finalBalanceAmount, patientName !== undefined ? patientName : null, patientAge !== undefined ? patientAge : null, patientNeeds !== undefined ? patientNeeds : null, googleMapLocation !== undefined ? googleMapLocation : null, caretakerPayout !== undefined ? Number(caretakerPayout) : null, caretakerPayoutStatus || null, caretakerPayoutMethod || null, caretakerPayoutRef || null, isMtp !== undefined ? (isMtp ? 1 : 0) : null, mtpAcceptedAt !== undefined ? mtpAcceptedAt : null, mtpAcceptedBy !== undefined ? mtpAcceptedBy : null, mtpAcceptedById !== undefined ? mtpAcceptedById : null, mtpAcceptedPhone !== undefined ? mtpAcceptedPhone : null, id]
      )
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const idx = data.bookings.findIndex(b => b.id === Number(id))
      if (idx > -1) {
        const currentAdv = isPaid ? parsedAmount : (advancePaid !== undefined ? Number(advancePaid) : (data.bookings[idx].advancePaid || 0))
        const calculatedBal = isPaid ? 0 : (balanceAmount !== undefined ? Number(balanceAmount) : Math.max(0, parsedAmount - currentAdv))

        data.bookings[idx] = {
          ...data.bookings[idx],
          name,
          phone,
          service,
          date,
          time,
          duration,
          address,
          status,
          assignedStaff: assignedStaff || null,
          assignedStaffId: assignedStaffId !== undefined ? assignedStaffId : data.bookings[idx].assignedStaffId,
          assignedStaffRole: assignedStaffRole !== undefined ? assignedStaffRole : data.bookings[idx].assignedStaffRole,
          assignedStaffPhone: assignedStaffPhone !== undefined ? assignedStaffPhone : data.bookings[idx].assignedStaffPhone,
          amount: parsedAmount,
          baseAmount: bookingData.baseAmount !== undefined ? Number(bookingData.baseAmount) : (data.bookings[idx].baseAmount || (parsedAmount ? Math.round(parsedAmount / 1.18) : 0)),
          gstAmount: bookingData.gstAmount !== undefined ? Number(bookingData.gstAmount) : (data.bookings[idx].gstAmount || (parsedAmount ? Math.round(parsedAmount - (Number(bookingData.baseAmount) || Math.round(parsedAmount / 1.18))) : 0)),
          advancePaid: currentAdv,
          balanceAmount: calculatedBal,
          patientName: patientName !== undefined ? patientName : data.bookings[idx].patientName,
          patientAge: patientAge !== undefined ? patientAge : data.bookings[idx].patientAge,
          patientNeeds: patientNeeds !== undefined ? patientNeeds : data.bookings[idx].patientNeeds,
          googleMapLocation: googleMapLocation !== undefined ? googleMapLocation : data.bookings[idx].googleMapLocation,
          caretakerPayout: caretakerPayout !== undefined ? Number(caretakerPayout) : (data.bookings[idx].caretakerPayout || 0),
          caretakerPayoutStatus: caretakerPayoutStatus !== undefined ? caretakerPayoutStatus : (data.bookings[idx].caretakerPayoutStatus || 'Unpaid'),
          caretakerPayoutMethod: caretakerPayoutMethod !== undefined ? caretakerPayoutMethod : (data.bookings[idx].caretakerPayoutMethod || ''),
          caretakerPayoutRef: caretakerPayoutRef !== undefined ? caretakerPayoutRef : (data.bookings[idx].caretakerPayoutRef || ''),
          paymentStatus: finalPaymentStatus,
          paymentMethod,
          transactionId,
          paymentDate: paymentDate || (isPaid ? new Date().toISOString() : data.bookings[idx].paymentDate),
          isMtp: isMtp !== undefined ? (isMtp ? 1 : 0) : (data.bookings[idx].isMtp !== undefined ? data.bookings[idx].isMtp : (isMTPService(service) ? 1 : 0)),
          mtpAcceptedAt: mtpAcceptedAt !== undefined ? mtpAcceptedAt : data.bookings[idx].mtpAcceptedAt,
          mtpAcceptedBy: mtpAcceptedBy !== undefined ? mtpAcceptedBy : data.bookings[idx].mtpAcceptedBy,
          mtpAcceptedById: mtpAcceptedById !== undefined ? mtpAcceptedById : data.bookings[idx].mtpAcceptedById,
          mtpAcceptedPhone: mtpAcceptedPhone !== undefined ? mtpAcceptedPhone : data.bookings[idx].mtpAcceptedPhone
        }
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  deleteBooking: async (id) => {
    if (useMySQL) {
      const [result] = await pool.query('DELETE FROM bookings WHERE id = ?', [id])
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const initialLength = data.bookings.length
      data.bookings = data.bookings.filter(b => String(b.id) !== String(id) && b.id !== Number(id))
      await writeJSONDb(data)
      return data.bookings.length < initialLength
    }
  },

  // Admin CRUD operations: Caregivers (Full Edit & Delete)
  adminUpdateCaregiver: async (id, caregiverData) => {
    const { 
      name, phone, email, specialty, experience, status, 
      aadhaar, pan, certificates, profilePhoto, 
      experienceDetails, workingLocations, availableTimings,
      state, city, googleMapLocation,
      experienceCertificate, policeVerification, additionalCertificates,
      referredBy
    } = caregiverData
    if (useMySQL) {
      const [result] = await pool.query(
        'UPDATE caregivers SET name = ?, phone = ?, email = ?, specialty = ?, experience = ?, status = ?, aadhaar = COALESCE(?, aadhaar), pan = COALESCE(?, pan), certificates = COALESCE(?, certificates), profilePhoto = COALESCE(?, profilePhoto), experienceDetails = COALESCE(?, experienceDetails), workingLocations = COALESCE(?, workingLocations), availableTimings = COALESCE(?, availableTimings), state = COALESCE(?, state), city = COALESCE(?, city), googleMapLocation = COALESCE(?, googleMapLocation), experienceCertificate = COALESCE(?, experienceCertificate), policeVerification = COALESCE(?, policeVerification), additionalCertificates = COALESCE(?, additionalCertificates) WHERE id = ?',
        [name, phone, email, specialty, experience, status, aadhaar, pan, certificates, profilePhoto, experienceDetails, workingLocations, availableTimings, state !== undefined ? state : null, city !== undefined ? city : null, googleMapLocation !== undefined ? googleMapLocation : null, experienceCertificate !== undefined ? experienceCertificate : null, policeVerification !== undefined ? policeVerification : null, additionalCertificates !== undefined ? additionalCertificates : null, id]
      )
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const idx = data.caregivers.findIndex(c => c.id === Number(id))
      if (idx > -1) {
        data.caregivers[idx] = {
          ...data.caregivers[idx],
          name,
          phone,
          email,
          specialty,
          experience: Number(experience),
          status,
          aadhaar: aadhaar !== undefined ? aadhaar : data.caregivers[idx].aadhaar,
          pan: pan !== undefined ? pan : data.caregivers[idx].pan,
          certificates: certificates !== undefined ? certificates : data.caregivers[idx].certificates,
          profilePhoto: profilePhoto !== undefined ? profilePhoto : data.caregivers[idx].profilePhoto,
          experienceDetails: experienceDetails !== undefined ? experienceDetails : data.caregivers[idx].experienceDetails,
          workingLocations: workingLocations !== undefined ? workingLocations : data.caregivers[idx].workingLocations,
          availableTimings: availableTimings !== undefined ? availableTimings : data.caregivers[idx].availableTimings,
          state: state !== undefined ? state : data.caregivers[idx].state,
          city: city !== undefined ? city : data.caregivers[idx].city,
          googleMapLocation: googleMapLocation !== undefined ? googleMapLocation : data.caregivers[idx].googleMapLocation,
          experienceCertificate: experienceCertificate !== undefined ? experienceCertificate : data.caregivers[idx].experienceCertificate,
          policeVerification: policeVerification !== undefined ? policeVerification : data.caregivers[idx].policeVerification,
          additionalCertificates: additionalCertificates !== undefined ? additionalCertificates : data.caregivers[idx].additionalCertificates,
          referredBy: referredBy !== undefined ? (referredBy || '').trim().toUpperCase() : (data.caregivers[idx].referredBy || '')
        }
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  updateCaregiverStatus: async (id, status) => {
    if (useMySQL) {
      const [result] = await pool.query('UPDATE caregivers SET status = ? WHERE id = ?', [status, id])
      await db.issueEmployeeId('caregivers', id, { statusChanged: true })
      try {
        await pool.query('UPDATE referrals SET status = ? WHERE candidate_id = ?', [status, id])
      } catch (e) {
        console.error('Error syncing referral status in MySQL:', e)
      }
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      let updated = false
      if (data.caregivers) {
        const idx = data.caregivers.findIndex(c => c.id === Number(id))
        if (idx > -1) {
          data.caregivers[idx].status = status
          updated = true
        }
      }
      if (data.referrals) {
        data.referrals.filter(r => r.candidateId === Number(id)).forEach(r => {
          r.status = status
          updated = true
        })
      }
      if (updated) {
        await writeJSONDb(data)
        await db.issueEmployeeId('caregivers', id, { statusChanged: true })
        return true
      }
      return false
    }
  },

  // Returns the staff member's Employee ID, creating it if needed. '' until the admin approves.
  issueEmployeeId: async (source, id, opts = {}) => {
    const table = source === 'mtps' ? 'mtps' : 'caregivers'
    const categoryOf = (row) => {
      if (table === 'mtps') return 'MTP'
      if (row.staffCategory === 'NUR' || row.staffCategory === 'CGV') return row.staffCategory
      return String(row.specialty || '').toLowerCase().includes('nurse') ? 'NUR' : 'CGV'
    }
    if (useMySQL) {
      const [rows] = await pool.query(`SELECT * FROM ${table} WHERE id = ?`, [Number(id)])
      const row = rows[0]
      if (!row) return ''
      if (!isApprovedStaffStatus(row.status)) {
        if (row.approvedAt) await pool.query(`UPDATE ${table} SET approvedAt = NULL WHERE id = ?`, [Number(id)])
        return ''
      }
      if (!row.approvedAt) { // also fills it in for staff approved before the date was recorded
        await pool.query(`UPDATE ${table} SET approvedAt = ? WHERE id = ?`, [new Date().toISOString(), Number(id)])
      }
      if (row.employeeId) return row.employeeId
      const [idRows] = await pool.query(`SELECT employeeId FROM ${table} WHERE employeeId IS NOT NULL`)
      const [refA] = await pool.query('SELECT referenceNo FROM caregivers WHERE referenceNo IS NOT NULL AND id <> ?', [table === 'caregivers' ? Number(id) : 0])
      const [refB] = await pool.query('SELECT referenceNo FROM mtps WHERE referenceNo IS NOT NULL AND id <> ?', [table === 'mtps' ? Number(id) : 0])
      const [refC] = await pool.query('SELECT referenceNo FROM staff_references')
      const reserved = [...refA, ...refB, ...refC].map(r => r.referenceNo).filter(Boolean)
      const employeeId = pickStaffEmployeeId(row, categoryOf(row), idRows.map(r => r.employeeId), reserved)
      await pool.query(`UPDATE ${table} SET employeeId = ? WHERE id = ?`, [employeeId, Number(id)])
      return employeeId
    }
    const data = await readJSONDb()
    const list = data[table] || []
    const row = list.find(r => r.id === Number(id))
    if (!row) return ''
    if (!isApprovedStaffStatus(row.status)) {
      if (row.approvedAt) {
        delete row.approvedAt
        await writeJSONDb(data)
      }
      return ''
    }
    let changed = false
    if (!row.approvedAt) { // also fills it in for staff approved before the date was recorded
      row.approvedAt = new Date().toISOString()
      changed = true
    }
    if (!row.employeeId) {
      const reserved = [...(data.caregivers || []), ...(data.mtps || [])]
        .filter(r => r !== row)
        .map(r => r.referenceNo)
        .concat((data.staffReferences || []).map(r => r.referenceNo))
        .filter(Boolean)
      row.employeeId = pickStaffEmployeeId(row, categoryOf(row), list.map(r => r.employeeId).filter(Boolean), reserved)
      changed = true
    }
    if (changed) await writeJSONDb(data)
    return row.employeeId
  },

  deleteCaregiver: async (id) => {
    if (useMySQL) {
      try {
        const [cgRows] = await pool.query('SELECT * FROM caregivers WHERE id = ?', [id])
        const cg = cgRows[0] || null
        if (cg) {
          await pool.query('DELETE FROM referrals WHERE candidate_id = ? OR referrer_id = ?', [id, id])
          if (cg.email) await pool.query('DELETE FROM otp_verifications WHERE email = ?', [cg.email])
          if (cg.phone) await pool.query('DELETE FROM otp_verifications WHERE email = ?', [cg.phone])
        }
        const [result] = await pool.query('DELETE FROM caregivers WHERE id = ?', [id])
        return result.affectedRows > 0
      } catch (err) {
        console.error('[MySQL deleteCaregiver Error]:', err)
        return false
      }
    } else {
      const data = await readJSONDb()
      if (!data.caregivers) data.caregivers = []
      const initialLength = data.caregivers.length
      const cg = data.caregivers.find(c => c.id === Number(id))
      data.caregivers = data.caregivers.filter(c => c.id !== Number(id))
      if (data.referrals) {
        data.referrals = data.referrals.filter(r => r.candidateId !== Number(id) && r.referrerId !== Number(id))
      }
      if (cg && data.otps) {
        data.otps = data.otps.filter(o => o.email !== cg.email && o.email !== cg.phone)
      }
      await writeJSONDb(data)
      return data.caregivers.length < initialLength
    }
  },

  // Persistent OTP methods
  // Atomically reserve a Razorpay payment id. Returns false if it was already used.
  claimPaymentId: async (paymentId, purpose = '') => {
    const id = String(paymentId || '').trim()
    if (!id) return false
    const usedAt = new Date().toISOString()
    if (useMySQL) {
      try {
        const [result] = await pool.query('INSERT IGNORE INTO used_payments (paymentId, purpose, usedAt) VALUES (?, ?, ?)', [id, purpose, usedAt])
        return result.affectedRows === 1
      } catch (err) {
        // Table unavailable: do not block live payments (the bookings.transactionId check still applies)
        console.error('[Payments] used_payments claim failed:', err.message)
        return true
      }
    } else {
      const data = await readJSONDb()
      if (!Array.isArray(data.usedPayments)) data.usedPayments = []
      if (data.usedPayments.some(p => p.paymentId === id)) return false
      data.usedPayments.push({ paymentId: id, purpose, usedAt })
      await writeJSONDb(data)
      return true
    }
  },

  // Undo a reservation when the booking / balance update could not be saved
  releasePaymentId: async (paymentId) => {
    const id = String(paymentId || '').trim()
    if (!id) return
    if (useMySQL) {
      try {
        await pool.query('DELETE FROM used_payments WHERE paymentId = ?', [id])
      } catch (err) {
        console.error('[Payments] used_payments release failed:', err.message)
      }
    } else {
      const data = await readJSONDb()
      if (Array.isArray(data.usedPayments)) {
        data.usedPayments = data.usedPayments.filter(p => p.paymentId !== id)
        await writeJSONDb(data)
      }
    }
  },

  saveOTP: async (email, otp, role, expiresAt) => {
    if (useMySQL) {
      await pool.query(
        'INSERT INTO otp_verifications (email, otp, role, expiresAt) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE otp = ?, role = ?, expiresAt = ?',
        [email, otp, role, expiresAt, otp, role, expiresAt]
      )
    } else {
      const data = await readJSONDb()
      if (!data.otps) data.otps = []
      const idx = data.otps.findIndex(o => o.email === email)
      const otpObj = { email, otp, role, expiresAt }
      if (idx > -1) {
        data.otps[idx] = otpObj
      } else {
        data.otps.push(otpObj)
      }
      await writeJSONDb(data)
    }
  },

  getOTP: async (email) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM otp_verifications WHERE email = ?', [email])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.otps) return null
      return data.otps.find(o => o.email === email) || null
    }
  },

  deleteOTP: async (email) => {
    if (useMySQL) {
      await pool.query('DELETE FROM otp_verifications WHERE email = ?', [email])
    } else {
      const data = await readJSONDb()
      if (data.otps) {
        data.otps = data.otps.filter(o => o.email !== email)
        await writeJSONDb(data)
      }
    }
  },

  // Admin CRUD operations: Services
  getServices: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM services ORDER BY id DESC')
      return rows.map(row => ({
        ...row,
        benefits: row.benefits ? JSON.parse(row.benefits) : [],
        highlights: row.highlights ? JSON.parse(row.highlights) : [],
        images: row.images ? JSON.parse(row.images) : [],
        comingSoon: !!row.comingSoon
      }))
    } else {
      const data = await readJSONDb()
      if (!data.services) data.services = []
      return [...data.services].reverse()
    }
  },

  addService: async (serviceData) => {
    const { 
      title, slug, short, description, benefits, duration, price, category, 
      comingSoon = false, image = '', about = '', highlights = [], images = [],
      advance = 0
    } = serviceData
    const benefitsStr = Array.isArray(benefits) ? JSON.stringify(benefits) : JSON.stringify([])
    const highlightsStr = Array.isArray(highlights) ? JSON.stringify(highlights) : JSON.stringify([])
    const imagesStr = Array.isArray(images) ? JSON.stringify(images) : JSON.stringify([])
    const comingSoonVal = comingSoon ? 1 : 0
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO services (title, slug, short, description, benefits, duration, price, category, comingSoon, image, about, highlights, images, advance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [title, slug, short, description, benefitsStr, duration, price, category, comingSoonVal, image, about, highlightsStr, imagesStr, advance]
      )
      return { id: result.insertId, title, slug, short, description, benefits, duration, price, category, comingSoon, image, about, highlights, images, advance }
    } else {
      const data = await readJSONDb()
      if (!data.services) data.services = []
      const newService = {
        id: data.services.length > 0 ? Math.max(...data.services.map(s => s.id)) + 1 : 1,
        title,
        slug,
        short,
        description,
        benefits: Array.isArray(benefits) ? benefits : [],
        duration,
        price,
        category,
        comingSoon: !!comingSoon,
        advance: Number(advance) || 0,
        image,
        about,
        highlights: Array.isArray(highlights) ? highlights : [],
        images: Array.isArray(images) ? images : []
      }
      data.services.push(newService)
      await writeJSONDb(data)
      return newService
    }
  },

  updateService: async (id, serviceData) => {
    const { 
      title, slug, short, description, benefits, duration, price, category, 
      comingSoon = false, image, about, highlights, images, advance 
    } = serviceData
    const benefitsStr = Array.isArray(benefits) ? JSON.stringify(benefits) : JSON.stringify([])
    const highlightsStr = Array.isArray(highlights) ? JSON.stringify(highlights) : JSON.stringify([])
    const imagesStr = Array.isArray(images) ? JSON.stringify(images) : JSON.stringify([])
    const comingSoonVal = comingSoon ? 1 : 0
    if (useMySQL) {
      const [result] = await pool.query(
        'UPDATE services SET title = ?, slug = ?, short = ?, description = ?, benefits = ?, duration = ?, price = ?, category = ?, comingSoon = ?, image = COALESCE(?, image), about = ?, highlights = ?, images = ?, advance = COALESCE(?, advance) WHERE id = ?',
        [title, slug, short, description, benefitsStr, duration, price, category, comingSoonVal, image !== undefined ? image : null, about, highlightsStr, imagesStr, advance !== undefined ? Number(advance) : null, id]
      )
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const idx = data.services.findIndex(s => s.id === Number(id))
      if (idx > -1) {
        data.services[idx] = {
          ...data.services[idx],
          title,
          slug,
          short,
          description,
          benefits: Array.isArray(benefits) ? benefits : [],
          duration,
          price,
          category,
          comingSoon: !!comingSoon,
          advance: advance !== undefined ? Number(advance) : data.services[idx].advance,
          image: image !== undefined ? image : data.services[idx].image,
          about: about !== undefined ? about : (data.services[idx].about || ''),
          highlights: Array.isArray(highlights) ? highlights : (data.services[idx].highlights || []),
          images: Array.isArray(images) ? images : (data.services[idx].images || [])
        }
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  deleteService: async (id) => {
    if (useMySQL) {
      const [result] = await pool.query('DELETE FROM services WHERE id = ?', [id])
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const initialLength = data.services.length
      data.services = data.services.filter(s => s.id !== Number(id))
      await writeJSONDb(data)
      return data.services.length < initialLength
    }
  },

  // Admin CRUD operations: Notifications
  getNotifications: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM notifications ORDER BY id DESC')
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.notifications) data.notifications = []
      return [...data.notifications].reverse()
    }
  },

  addNotification: async (notificationData) => {
    const { recipient, message, type } = notificationData
    const sentAt = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO notifications (recipient, message, type, sentAt) VALUES (?, ?, ?, ?)',
        [recipient, message, type, sentAt]
      )
      return { id: result.insertId, recipient, message, type, sentAt }
    } else {
      const data = await readJSONDb()
      if (!data.notifications) data.notifications = []
      const newNotification = {
        id: data.notifications.length > 0 ? Math.max(...data.notifications.map(n => n.id)) + 1 : 1,
        recipient,
        message,
        type,
        sentAt
      }
      data.notifications.push(newNotification)
      await writeJSONDb(data)
      return newNotification
    }
  },

  updateBookingStatus: async (id, status) => {
    if (useMySQL) {
      const [result] = await pool.query('UPDATE bookings SET status = ? WHERE id = ?', [status, id])
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const idx = data.bookings.findIndex(b => b.id === Number(id))
      if (idx > -1) {
        const oldBooking = data.bookings[idx]
        const now = new Date().toISOString()
        
        let confirmedAt = oldBooking.confirmedAt
        if ((status === 'Confirmed' || status === 'Active' || status === 'Completed') && !confirmedAt) {
          confirmedAt = now
        }
        
        let completedAt = oldBooking.completedAt
        if (status === 'Completed' && !completedAt) {
          completedAt = now
        }

        let cancelledAt = oldBooking.cancelledAt
        if (status === 'Cancelled' && !cancelledAt) {
          cancelledAt = now
        }

        data.bookings[idx] = {
          ...oldBooking,
          status,
          confirmedAt,
          completedAt,
          cancelledAt
        }
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  updateBookingVitalsAndLogs: async (id, vitals, careLogs) => {
    const vitalsStr = typeof vitals === 'object' ? JSON.stringify(vitals) : vitals
    const careLogsStr = typeof careLogs === 'object' ? JSON.stringify(careLogs) : careLogs
    if (useMySQL) {
      const [result] = await pool.query(
        'UPDATE bookings SET vitals = ?, careLogs = ? WHERE id = ?',
        [vitalsStr, careLogsStr, id]
      )
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      const idx = data.bookings.findIndex(b => b.id === Number(id))
      if (idx > -1) {
        data.bookings[idx].vitals = vitalsStr
        data.bookings[idx].careLogs = careLogsStr
        await writeJSONDb(data)
        return true
      }
      return false
    }
  },

  addReview: async (reviewData) => {
    const { bookingId, caregiverName, rating, comment } = reviewData
    const createdAt = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO reviews (bookingId, caregiverName, rating, comment, createdAt) VALUES (?, ?, ?, ?, ?)',
        [bookingId, caregiverName, rating, comment, createdAt]
      )
      return { id: result.insertId, bookingId, caregiverName, rating, comment, createdAt }
    } else {
      const data = await readJSONDb()
      if (!data.reviews) data.reviews = []
      data.reviews = data.reviews.filter(r => r.bookingId !== Number(bookingId))
      const newReview = {
        id: data.reviews.length > 0 ? Math.max(...data.reviews.map(r => r.id)) + 1 : 1,
        bookingId: Number(bookingId),
        caregiverName,
        rating: Number(rating),
        comment,
        createdAt
      }
      data.reviews.push(newReview)
      await writeJSONDb(data)
      return newReview
    }
  },

  getReviewsForCaregiver: async (caregiverName) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM reviews WHERE caregiverName = ? ORDER BY id DESC', [caregiverName])
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.reviews) data.reviews = []
      return data.reviews.filter(r => r.caregiverName === caregiverName).reverse()
    }
  },

  getReviewByBookingId: async (bookingId) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM reviews WHERE bookingId = ?', [bookingId])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.reviews) data.reviews = []
      return data.reviews.find(r => r.bookingId === Number(bookingId)) || null
    }
  },

  getAnnouncements: async (target) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM announcements WHERE target = ? OR target = "All" ORDER BY id DESC', [target])
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.announcements) data.announcements = []
      return data.announcements.filter(a => a.target === target || a.target === 'All').reverse()
    }
  },

  addAnnouncement: async (message, target) => {
    const createdAt = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO announcements (message, target, createdAt) VALUES (?, ?, ?)',
        [message, target, createdAt]
      )
      return { id: result.insertId, message, target, createdAt }
    } else {
      const data = await readJSONDb()
      if (!data.announcements) data.announcements = []
      const newAnn = {
        id: data.announcements.length > 0 ? Math.max(...data.announcements.map(a => a.id)) + 1 : 1,
        message,
        target,
        createdAt
      }
      data.announcements.push(newAnn)
      await writeJSONDb(data)
      return newAnn
    }
  },

  getBlogs: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM blogs ORDER BY id DESC')
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.blogs) data.blogs = []
      return data.blogs.slice().reverse()
    }
  },

  addBlog: async (blog) => {
    const date = blog.date || new Date().toISOString().split('T')[0]
    const author = blog.author || 'Amma Seva Care Team'
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO blogs (title, slug, description, content, image, category, author, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [blog.title, blog.slug, blog.description, blog.content, blog.image, blog.category, author, date]
      )
      return { id: result.insertId, ...blog, author, date }
    } else {
      const data = await readJSONDb()
      if (!data.blogs) data.blogs = []
      const newBlog = {
        id: data.blogs.length > 0 ? Math.max(...data.blogs.map(b => b.id)) + 1 : 1,
        ...blog,
        author,
        date
      }
      data.blogs.push(newBlog)
      await writeJSONDb(data)
      return newBlog
    }
  },

  updateBlog: async (id, blog) => {
    const date = blog.date || new Date().toISOString().split('T')[0]
    if (useMySQL) {
      await pool.query(
        'UPDATE blogs SET title = ?, slug = ?, description = ?, content = ?, image = ?, category = ?, author = ?, date = ? WHERE id = ?',
        [blog.title, blog.slug, blog.description, blog.content, blog.image, blog.category, blog.author, date, Number(id)]
      )
      return { id: Number(id), ...blog, date }
    } else {
      const data = await readJSONDb()
      if (!data.blogs) data.blogs = []
      const idx = data.blogs.findIndex(b => b.id === Number(id))
      if (idx !== -1) {
        data.blogs[idx] = { ...data.blogs[idx], ...blog, date }
        await writeJSONDb(data)
        return data.blogs[idx]
      }
      return null
    }
  },

  deleteBlog: async (id) => {
    if (useMySQL) {
      await pool.query('DELETE FROM blogs WHERE id = ?', [Number(id)])
      return true
    } else {
      const data = await readJSONDb()
      if (!data.blogs) data.blogs = []
      const filtered = data.blogs.filter(b => b.id !== Number(id))
      data.blogs = filtered
      await writeJSONDb(data)
      return true
    }
  },

  getFaqs: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM faqs ORDER BY id DESC')
      return rows
    } else {
      const data = await readJSONDb()
      return data.faqs || []
    }
  },

  addFaq: async (faq) => {
    const createdAt = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO faqs (question, answer, createdAt) VALUES (?, ?, ?)',
        [faq.question, faq.answer, createdAt]
      )
      return { id: result.insertId, ...faq, createdAt }
    } else {
      const data = await readJSONDb()
      if (!data.faqs) data.faqs = []
      const newFaq = {
        id: data.faqs.length > 0 ? Math.max(...data.faqs.map(f => f.id)) + 1 : 1,
        ...faq,
        createdAt
      }
      data.faqs.push(newFaq)
      await writeJSONDb(data)
      return newFaq
    }
  },

  updateFaq: async (id, faq) => {
    if (useMySQL) {
      await pool.query(
        'UPDATE faqs SET question = ?, answer = ? WHERE id = ?',
        [faq.question, faq.answer, Number(id)]
      )
      return { id: Number(id), ...faq }
    } else {
      const data = await readJSONDb()
      if (!data.faqs) data.faqs = []
      const idx = data.faqs.findIndex(f => f.id === Number(id))
      if (idx !== -1) {
        data.faqs[idx] = { ...data.faqs[idx], ...faq }
        await writeJSONDb(data)
        return data.faqs[idx]
      }
      return null
    }
  },

  // ---- Appointment-letter reference numbers (reference no. = the future Employee ID) ----
  // Reserves AS/CG|NS|MTP/year/number for a person who is still registering (same phone -> same number)
  reserveStaffReference: async (category, phone, email = '') => {
    const cat = ['CGV', 'NUR', 'MTP'].includes(category) ? category : 'CGV'
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10)
    const now = new Date().toISOString()
    const cutoff = Date.now() - 90 * 24 * 3600 * 1000
    if (useMySQL) {
      await pool.query('DELETE FROM staff_references WHERE createdAt < ?', [new Date(cutoff).toISOString()])
      const [mine] = await pool.query('SELECT * FROM staff_references WHERE phone = ?', [cleanPhone])
      if (mine[0]) {
        const p = parseStaffEmployeeId(mine[0].referenceNo)
        if (p && p.key === cat && p.year === String(new Date().getFullYear())) return mine[0].referenceNo
        await pool.query('DELETE FROM staff_references WHERE phone = ?', [cleanPhone])
      }
      const [a] = await pool.query('SELECT employeeId, referenceNo FROM caregivers')
      const [b] = await pool.query('SELECT employeeId, referenceNo FROM mtps')
      const [c] = await pool.query('SELECT referenceNo FROM staff_references')
      const taken = [...a, ...b, ...c].flatMap(r => [r.employeeId, r.referenceNo]).filter(Boolean)
      const referenceNo = generateNextStaffEmployeeId(cat, taken)
      await pool.query('INSERT INTO staff_references (category, referenceNo, phone, email, createdAt) VALUES (?, ?, ?, ?, ?)', [cat, referenceNo, cleanPhone, email, now])
      return referenceNo
    }
    const data = await readJSONDb()
    data.staffReferences = (data.staffReferences || []).filter(r => Date.parse(r.createdAt) >= cutoff)
    const mine = data.staffReferences.find(r => r.phone === cleanPhone)
    if (mine) {
      const p = parseStaffEmployeeId(mine.referenceNo)
      if (p && p.key === cat && p.year === String(new Date().getFullYear())) {
        await writeJSONDb(data)
        return mine.referenceNo
      }
      data.staffReferences = data.staffReferences.filter(r => r.phone !== cleanPhone)
    }
    const taken = [...(data.caregivers || []), ...(data.mtps || [])].flatMap(r => [r.employeeId, r.referenceNo])
      .concat(data.staffReferences.map(r => r.referenceNo)).filter(Boolean)
    const referenceNo = generateNextStaffEmployeeId(cat, taken)
    data.staffReferences.push({ category: cat, referenceNo, phone: cleanPhone, email, createdAt: now })
    await writeJSONDb(data)
    return referenceNo
  },

  // Returns the reference number when it was reserved for this phone and matches one of the allowed categories
  claimStaffReference: async (referenceNo, phone, allowedCategories) => {
    const ref = String(referenceNo || '').trim()
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10)
    if (!ref) return ''
    let row
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM staff_references WHERE referenceNo = ?', [ref])
      row = rows[0]
    } else {
      const data = await readJSONDb()
      row = (data.staffReferences || []).find(r => r.referenceNo === ref)
    }
    if (!row || row.phone !== cleanPhone || !allowedCategories.includes(row.category)) return ''
    return ref
  },

  // Stores the reference number and the signed appointment letter on the new staff record
  attachStaffRegistration: async (source, id, { referenceNo = '', appointmentLetter = '' }) => {
    const table = source === 'mtps' ? 'mtps' : 'caregivers'
    if (useMySQL) {
      await pool.query(`UPDATE ${table} SET referenceNo = ?, appointmentLetter = ? WHERE id = ?`, [referenceNo || null, appointmentLetter || null, Number(id)])
      if (referenceNo) await pool.query('DELETE FROM staff_references WHERE referenceNo = ?', [referenceNo])
      return true
    }
    const data = await readJSONDb()
    const row = (data[table] || []).find(r => r.id === Number(id))
    if (!row) return false
    if (referenceNo) row.referenceNo = referenceNo
    if (appointmentLetter) row.appointmentLetter = appointmentLetter
    if (referenceNo) data.staffReferences = (data.staffReferences || []).filter(r => r.referenceNo !== referenceNo)
    await writeJSONDb(data)
    return true
  },

  // ---- Staff (Nurse / Caregiver / MTP) Terms & Conditions ----
  getStaffTerms: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM staff_terms ORDER BY position ASC, id ASC')
      return rows
    }
    const data = await readJSONDb()
    return (data.staffTerms || []).slice().sort((a, b) => (a.position - b.position) || (a.id - b.id))
  },

  addStaffTerm: async (body) => {
    const now = new Date().toISOString()
    if (useMySQL) {
      const [[m]] = await pool.query('SELECT COALESCE(MAX(position), 0) AS maxPos FROM staff_terms')
      const position = Number(m.maxPos) + 1
      const [result] = await pool.query(
        'INSERT INTO staff_terms (body, position, createdAt, updatedAt) VALUES (?, ?, ?, ?)',
        [body, position, now, now]
      )
      return { id: result.insertId, body, position, createdAt: now, updatedAt: now }
    }
    const data = await readJSONDb()
    if (!Array.isArray(data.staffTerms)) data.staffTerms = []
    const item = {
      id: data.staffTerms.length ? Math.max(...data.staffTerms.map(t => t.id)) + 1 : 1,
      body,
      position: data.staffTerms.length ? Math.max(...data.staffTerms.map(t => t.position || 0)) + 1 : 1,
      createdAt: now,
      updatedAt: now
    }
    data.staffTerms.push(item)
    await writeJSONDb(data)
    return item
  },

  updateStaffTerm: async (id, body) => {
    const now = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query('UPDATE staff_terms SET body = ?, updatedAt = ? WHERE id = ?', [body, now, Number(id)])
      if (!result.affectedRows) return null
      const [rows] = await pool.query('SELECT * FROM staff_terms WHERE id = ?', [Number(id)])
      return rows[0] || null
    }
    const data = await readJSONDb()
    const item = (data.staffTerms || []).find(t => t.id === Number(id))
    if (!item) return null
    item.body = body
    item.updatedAt = now
    await writeJSONDb(data)
    return item
  },

  deleteStaffTerm: async (id) => {
    if (useMySQL) {
      const [result] = await pool.query('DELETE FROM staff_terms WHERE id = ?', [Number(id)])
      return result.affectedRows > 0
    }
    const data = await readJSONDb()
    const before = (data.staffTerms || []).length
    data.staffTerms = (data.staffTerms || []).filter(t => t.id !== Number(id))
    if (data.staffTerms.length === before) return false
    await writeJSONDb(data)
    return true
  },

  // ids = every clause id in the new display order
  reorderStaffTerms: async (ids) => {
    if (useMySQL) {
      for (let i = 0; i < ids.length; i++) {
        await pool.query('UPDATE staff_terms SET position = ? WHERE id = ?', [i + 1, Number(ids[i])])
      }
      return true
    }
    const data = await readJSONDb()
    ids.forEach((id, i) => {
      const item = (data.staffTerms || []).find(t => t.id === Number(id))
      if (item) item.position = i + 1
    })
    await writeJSONDb(data)
    return true
  },

  deleteFaq: async (id) => {
    if (useMySQL) {
      await pool.query('DELETE FROM faqs WHERE id = ?', [Number(id)])
      return true
    } else {
      const data = await readJSONDb()
      if (!data.faqs) data.faqs = []
      const filtered = data.faqs.filter(f => f.id !== Number(id))
      data.faqs = filtered
      await writeJSONDb(data)
      return true
    }
  },

  getGallery: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM gallery ORDER BY id DESC')
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.gallery) data.gallery = []
      return data.gallery.slice().reverse()
    }
  },

  addGallery: async (item) => {
    const createdAt = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO gallery (imageUrl, title, createdAt) VALUES (?, ?, ?)',
        [item.imageUrl, item.title, createdAt]
      )
      return { id: result.insertId, ...item, createdAt }
    } else {
      const data = await readJSONDb()
      if (!data.gallery) data.gallery = []
      const newItem = {
        id: data.gallery.length > 0 ? Math.max(...data.gallery.map(g => g.id)) + 1 : 1,
        ...item,
        createdAt
      }
      data.gallery.push(newItem)
      await writeJSONDb(data)
      return newItem
    }
  },

  deleteGallery: async (id) => {
    if (useMySQL) {
      await pool.query('DELETE FROM gallery WHERE id = ?', [Number(id)])
      return true
    } else {
      const data = await readJSONDb()
      if (!data.gallery) data.gallery = []
      data.gallery = data.gallery.filter(g => g.id !== Number(id))
      await writeJSONDb(data)
      return true
    }
  },

  // MTP (Multi Tasking Professionals) Operations
  getMTPs: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM mtps ORDER BY id DESC')
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.mtps) data.mtps = []
      return [...data.mtps].reverse()
    }
  },

  getMTPById: async (id) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM mtps WHERE id = ?', [Number(id)])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.mtps) data.mtps = []
      return data.mtps.find(m => m.id === Number(id)) || null
    }
  },

  getMTPByPhone: async (phone) => {
    const cleanPhone = String(phone).replace(/\D/g, '').slice(-10)
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM mtps WHERE phone = ? OR phone LIKE ?', [phone, `%${cleanPhone}%`])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.mtps) data.mtps = []
      return data.mtps.find(m => {
        const p = String(m.phone || '').replace(/\D/g, '').slice(-10)
        return p === cleanPhone || m.phone === phone
      }) || null
    }
  },

  getMTPByEmail: async (email) => {
    const cleanEmail = (email || '').trim().toLowerCase()
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM mtps WHERE LOWER(email) = ?', [cleanEmail])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.mtps) data.mtps = []
      return data.mtps.find(m => (m.email || '').trim().toLowerCase() === cleanEmail) || null
    }
  },

  getMTPByName: async (name) => {
    if (!name) return null
    const trimmed = name.trim().toLowerCase()
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM mtps WHERE LOWER(TRIM(name)) = ?', [trimmed])
      if (!rows[0]) return null
      const rawName = (rows[0].name || 'MTP').trim()
      const firstName = (rawName.split(/\s+/)[0] || 'MTP').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'MTP'
      const cleanPhone = (rows[0].phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...rows[0], referCode: code, referralCode: code, uniqueId: code }
    } else {
      const data = await readJSONDb()
      if (!data.mtps) data.mtps = []
      const m = data.mtps.find(m => m.name && m.name.trim().toLowerCase() === trimmed) || null
      if (!m) return null
      const rawName = (m.name || 'MTP').trim()
      const firstName = (rawName.split(/\s+/)[0] || 'MTP').replace(/[^a-zA-Z]/g, '').toUpperCase() || 'MTP'
      const cleanPhone = (m.phone || '').replace(/[^0-9]/g, '')
      const last4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : (cleanPhone.padEnd(4, '0') || '0000')
      const code = `${firstName}${last4}`
      return { ...m, referCode: code, referralCode: code, uniqueId: code }
    }
  },

  getMTPByIdentifier: async (identifier) => {
    if (!identifier) return null
    const raw = String(identifier).trim()
    if (raw.includes('@')) {
      const byEmail = await db.getMTPByEmail(raw)
      if (byEmail) return byEmail
    }
    const cleanDigits = raw.replace(/\D/g, '').slice(-10)
    if (cleanDigits.length === 10) {
      const byPhone = await db.getMTPByPhone(cleanDigits)
      if (byPhone) return byPhone
    }
    return (await db.getMTPByEmail(raw)) || (await db.getMTPByPhone(raw))
  },

  createMTP: async (mtpData) => {
    const createdAt = new Date().toISOString()
    const {
      name,
      phone,
      email = '',
      gender = '',
      age = '',
      state = 'Telangana',
      city = 'Hyderabad',
      locality = '',
      roles = [],
      availability = 'Part-time',
      vehicle = 'No Vehicle',
      drivingLicense = 'No',
      experience = 'Fresher',
      skillsSummary = '',
      aadhaar = '',
      emergencyContact = '',
      profilePhoto = '',
      aadhaarDoc = '',
      panDoc = '',
      drivingLicenseDoc = '',
      tenthCertificateDoc = '',
      policeVerificationDoc = '',
      status = 'Pending',
      adminNotes = ''
    } = mtpData

    const rolesString = Array.isArray(roles) ? roles.join(', ') : (roles || '')

    const staffCategory = 'MTP'
    const designation = (mtpData.designation && mtpData.designation !== 'Multi Tasking Professional & Escort' && mtpData.designation !== 'Multi Tasking Professional & Escort Partner' ? mtpData.designation : 'MTP').trim()

    if (useMySQL) {
      // Ensure all required columns exist in MySQL table
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN state VARCHAR(100) DEFAULT 'Telangana'`) } catch (e) {}
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN profilePhoto LONGTEXT`) } catch (e) {}
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN staffCategory VARCHAR(50) DEFAULT 'MTP'`) } catch (e) {}
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN designation VARCHAR(255) DEFAULT 'MTP'`) } catch (e) {}
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN employeeId VARCHAR(100)`) } catch (e) {}
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN aadhaarDoc LONGTEXT`) } catch (e) {}
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN panDoc LONGTEXT`) } catch (e) {}
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN drivingLicenseDoc LONGTEXT`) } catch (e) {}
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN tenthCertificateDoc LONGTEXT`) } catch (e) {}
      try { await pool.query(`ALTER TABLE mtps ADD COLUMN policeVerificationDoc LONGTEXT`) } catch (e) {}

      let existingIds = []
      try {
        const [idRows] = await pool.query('SELECT employeeId FROM mtps WHERE employeeId IS NOT NULL')
        existingIds = (idRows || []).map(r => r.employeeId)
      } catch (err) {
        console.warn('[MTP ID generation fallback]:', err.message)
      }
      const employeeId = isApprovedStaffStatus(status) ? (mtpData.employeeId || generateNextStaffEmployeeId('MTP', existingIds)) : null

      const [result] = await pool.query(
        `INSERT INTO mtps (name, phone, email, gender, age, state, city, locality, roles, availability, vehicle, drivingLicense, experience, skillsSummary, aadhaar, emergencyContact, profilePhoto, aadhaarDoc, panDoc, drivingLicenseDoc, tenthCertificateDoc, policeVerificationDoc, status, adminNotes, staffCategory, designation, employeeId, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, phone, email, gender, age, state, city, locality, rolesString, availability, vehicle, drivingLicense, experience, skillsSummary, aadhaar, emergencyContact, profilePhoto, aadhaarDoc, panDoc, drivingLicenseDoc, tenthCertificateDoc, policeVerificationDoc, status, adminNotes, staffCategory, designation, employeeId, createdAt]
      )
      return { id: result.insertId, ...mtpData, state, roles: rolesString, createdAt, status, staffCategory, designation, employeeId, profilePhoto }
    } else {
      const data = await readJSONDb()
      if (!data.mtps) data.mtps = []
      const existingIds = data.mtps.map(m => m.employeeId).filter(Boolean)
      const employeeId = isApprovedStaffStatus(status) ? (mtpData.employeeId || generateNextStaffEmployeeId('MTP', existingIds)) : null

      const newMTP = {
        id: data.mtps.length > 0 ? Math.max(...data.mtps.map(m => m.id)) + 1 : 1,
        name,
        phone,
        email,
        gender,
        age,
        state,
        city,
        locality,
        roles: rolesString,
        availability,
        vehicle,
        drivingLicense,
        experience,
        skillsSummary,
        aadhaar,
        emergencyContact,
        profilePhoto,
        aadhaarDoc,
        panDoc,
        drivingLicenseDoc,
        tenthCertificateDoc,
        policeVerificationDoc,
        status,
        adminNotes,
        staffCategory,
        designation,
        employeeId,
        createdAt
      }
      data.mtps.push(newMTP)
      await writeJSONDb(data)
      return newMTP
    }
  },

  updateMTPStatus: async (id, status, adminNotes = null) => {
    if (useMySQL) {
      if (adminNotes !== null) {
        await pool.query('UPDATE mtps SET status = ?, adminNotes = ? WHERE id = ?', [status, adminNotes, Number(id)])
      } else {
        await pool.query('UPDATE mtps SET status = ? WHERE id = ?', [status, Number(id)])
      }
      await db.issueEmployeeId('mtps', id, { statusChanged: true })
      const [rows] = await pool.query('SELECT * FROM mtps WHERE id = ?', [Number(id)])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.mtps) data.mtps = []
      const index = data.mtps.findIndex(m => m.id === Number(id))
      if (index === -1) return null
      data.mtps[index].status = status
      if (adminNotes !== null) {
        data.mtps[index].adminNotes = adminNotes
      }
      await writeJSONDb(data)
      const issuedId = await db.issueEmployeeId('mtps', id, { statusChanged: true })
      if (issuedId) data.mtps[index].employeeId = issuedId
      return data.mtps[index]
    }
  },

  updateMTPDocs: async (id, docs = {}) => {
    if (useMySQL) {
      const allowed = ['profilePhoto', 'aadhaarDoc', 'panDoc', 'drivingLicenseDoc', 'tenthCertificateDoc', 'policeVerificationDoc']
      const setClauses = []
      const values = []
      for (const key of allowed) {
        if (docs[key] !== undefined && docs[key] !== null) {
          setClauses.push(`${key} = ?`)
          values.push(docs[key])
        }
      }
      if (setClauses.length > 0) {
        values.push(Number(id))
        await pool.query(`UPDATE mtps SET ${setClauses.join(', ')} WHERE id = ?`, values)
      }
      const [rows] = await pool.query('SELECT * FROM mtps WHERE id = ?', [Number(id)])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.mtps) return null
      const idx = data.mtps.findIndex(m => m.id === Number(id))
      if (idx === -1) return null
      Object.assign(data.mtps[idx], docs)
      await writeJSONDb(data)
      return data.mtps[idx]
    }
  },

  deleteMTP: async (id) => {
    if (useMySQL) {
      try {
        const [mtpRows] = await pool.query('SELECT * FROM mtps WHERE id = ?', [Number(id)])
        const mtp = mtpRows[0] || null
        if (mtp) {
          if (mtp.email) await pool.query('DELETE FROM otp_verifications WHERE email = ?', [mtp.email])
          if (mtp.phone) await pool.query('DELETE FROM otp_verifications WHERE email = ?', [mtp.phone])
        }
        await pool.query('DELETE FROM mtps WHERE id = ?', [Number(id)])
        return true
      } catch (err) {
        console.error('[MySQL deleteMTP Error]:', err)
        return false
      }
    } else {
      const data = await readJSONDb()
      if (!data.mtps) data.mtps = []
      const mtp = data.mtps.find(m => m.id === Number(id))
      data.mtps = data.mtps.filter(m => m.id !== Number(id))
      if (mtp && data.otps) {
        data.otps = data.otps.filter(o => o.email !== mtp.email && o.email !== mtp.phone)
      }
      await writeJSONDb(data)
      return true
    }
  },

  // Rapido-Style MTP On-Demand Gig Operations
  getAvailableMTPGigs: async () => {
    const today = new Date().toISOString().split('T')[0]
    if (useMySQL) {
      try {
        // Auto-expire unassigned MTP bookings from past dates.
        // At most once in 10 minutes: this function is polled by every online MTP.
        if (Date.now() - lastGigExpiryAt > 10 * 60 * 1000) {
          lastGigExpiryAt = Date.now()
          await pool.query(
          `UPDATE bookings 
           SET status = 'Expired' 
           WHERE (isMtp = 1 OR LOWER(service) LIKE '%mtp%' OR LOWER(service) LIKE '%escort%' OR LOWER(service) LIKE '%errand%' OR LOWER(service) LIKE '%walking%' OR LOWER(service) LIKE '%companion%') 
             AND status = 'Pending' 
             AND (assignedStaffId IS NULL OR assignedStaffId = 0) 
             AND (assignedStaff IS NULL OR TRIM(assignedStaff) = '') 
             AND date IS NOT NULL 
             AND TRIM(date) != '' 
             AND (
               (date REGEXP '^[0-9]{4}-[0-9]{2}-[0-9]{2}' AND SUBSTRING(date, 1, 10) < DATE_FORMAT(NOW(), '%Y-%m-%d'))
               OR (STR_TO_DATE(date, '%Y-%m-%d') < CURDATE())
             )`
        )
        }
      } catch (expErr) {
        console.warn('[MySQL Auto-Expire Warning]:', expErr.message)
      }

      const [rows] = await pool.query(
        `SELECT * FROM bookings 
         WHERE (isMtp = 1 OR LOWER(service) LIKE '%mtp%' OR LOWER(service) LIKE '%escort%' OR LOWER(service) LIKE '%errand%' OR LOWER(service) LIKE '%walking%' OR LOWER(service) LIKE '%companion%') 
           AND status NOT IN ('Cancelled', 'Completed', 'Expired', 'Rejected') 
           AND (assignedStaffId IS NULL OR assignedStaffId = 0) 
           AND (assignedStaff IS NULL OR TRIM(assignedStaff) = '') 
           AND (
             (date REGEXP '^[0-9]{4}-[0-9]{2}-[0-9]{2}' AND SUBSTRING(date, 1, 10) >= DATE_FORMAT(NOW(), '%Y-%m-%d'))
             OR (date IS NULL OR TRIM(date) = '')
           )
         ORDER BY id DESC`
      )

      // Strict secondary JS filter to guarantee no past dates ever slip through
      return rows.filter(b => {
        if (!b.date) return true
        const d = String(b.date).trim().slice(0, 10)
        return d >= today
      })
    } else {
      const data = await readJSONDb()
      if (!data.bookings) return []
      let hasMod = false
      data.bookings.forEach(b => {
        const isMtpTask = b.isMtp === 1 || b.isMtp === true || isMTPService(b.service, b.isMtp)
        const hasStaff = (b.assignedStaffId && Number(b.assignedStaffId) > 0) || (b.assignedStaff && b.assignedStaff.trim() !== '')
        const bDate = String(b.date || '').trim().slice(0, 10)
        if (isMtpTask && !hasStaff && b.status === 'Pending' && bDate && bDate < today) {
          b.status = 'Expired'
          hasMod = true
        }
      })
      if (hasMod) {
        await writeJSONDb(data)
      }

      return data.bookings.filter(b => {
        const isMtpTask = b.isMtp === 1 || b.isMtp === true || isMTPService(b.service, b.isMtp)
        const isClosed = ['Cancelled', 'Completed', 'Expired', 'Rejected'].includes(b.status)
        const hasStaff = (b.assignedStaffId && Number(b.assignedStaffId) > 0) || (b.assignedStaff && b.assignedStaff.trim() !== '')
        const bDate = String(b.date || '').trim().slice(0, 10)
        const isFutureOrToday = !bDate || bDate >= today
        return isMtpTask && !isClosed && !hasStaff && isFutureOrToday
      }).reverse()
    }
  },

  claimMTPGig: async (bookingId, mtp) => {
    const id = Number(bookingId)
    const now = new Date().toISOString()
    const today = now.split('T')[0]
    const mtpId = Number(mtp.id)
    const mtpName = String(mtp.name || 'MTP Companion').trim()
    const mtpPhone = String(mtp.phone || '').trim()

    if (useMySQL) {
      // 1. Verify booking existence & status before updating
      const [check] = await pool.query('SELECT * FROM bookings WHERE id = ?', [id])
      if (!check[0]) return { success: false, reason: 'not_found', message: 'Gig booking not found.' }
      const b = check[0]
      if (b.status === 'Cancelled') return { success: false, reason: 'cancelled', message: 'This booking has been cancelled.' }
      if (b.status === 'Completed') return { success: false, reason: 'completed', message: 'This booking has already been completed.' }
      if (b.status === 'Expired') return { success: false, reason: 'expired', message: 'This gig has expired as the scheduled date has passed.' }

      const bDate = String(b.date || '').trim().slice(0, 10)
      if (bDate && bDate < today) {
        await pool.query('UPDATE bookings SET status = "Expired" WHERE id = ?', [id])
        return { success: false, reason: 'expired', message: 'This gig has expired as the scheduled date has passed.' }
      }

      if ((b.assignedStaffId && Number(b.assignedStaffId) > 0) || (b.assignedStaff && b.assignedStaff.trim() !== '')) {
        return { success: false, reason: 'already_claimed', message: 'This task was already accepted by another companion.', claimedBy: b.assignedStaff }
      }

      const [result] = await pool.query(
        `UPDATE bookings 
         SET assignedStaff = ?, assignedStaffId = ?, assignedStaffRole = 'mtp', assignedStaffPhone = ?,
             status = 'Confirmed', isMtp = 1, mtpAcceptedAt = ?, mtpAcceptedBy = ?, mtpAcceptedById = ?, mtpAcceptedPhone = ?
         WHERE id = ? 
           AND status NOT IN ('Cancelled', 'Completed', 'Expired', 'Rejected') 
           AND (assignedStaffId IS NULL OR assignedStaffId = 0) 
           AND (assignedStaff IS NULL OR TRIM(assignedStaff) = '')`,
        [mtpName, mtpId, mtpPhone, now, mtpName, mtpId, mtpPhone, id]
      )
      if (result.affectedRows > 0) {
        const [rows] = await pool.query('SELECT * FROM bookings WHERE id = ?', [id])
        return { success: true, booking: rows[0] }
      } else {
        return { success: false, reason: 'already_claimed', message: 'This task was already accepted by another companion.' }
      }
    } else {
      const data = await readJSONDb()
      if (!data.bookings) return { success: false, reason: 'not_found', message: 'No bookings found.' }
      const idx = data.bookings.findIndex(b => b.id === id)
      if (idx === -1) return { success: false, reason: 'not_found', message: 'Gig booking not found.' }
      const b = data.bookings[idx]
      if (b.status === 'Cancelled') return { success: false, reason: 'cancelled', message: 'This booking has been cancelled.' }
      if (b.status === 'Completed') return { success: false, reason: 'completed', message: 'This booking has already been completed.' }
      if (b.status === 'Expired') return { success: false, reason: 'expired', message: 'This gig has expired as the scheduled date has passed.' }
      const bDate = String(b.date || '').trim().slice(0, 10)
      if (bDate && bDate < today) {
        b.status = 'Expired'
        await writeJSONDb(data)
        return { success: false, reason: 'expired', message: 'This gig has expired as the scheduled date has passed.' }
      }
      if ((b.assignedStaffId && Number(b.assignedStaffId) > 0) || (b.assignedStaff && b.assignedStaff.trim() !== '')) {
        return { success: false, reason: 'already_claimed', message: 'This task was already accepted by another companion.', claimedBy: b.assignedStaff }
      }
      b.assignedStaff = mtpName
      b.assignedStaffId = mtpId
      b.assignedStaffRole = 'mtp'
      b.assignedStaffPhone = mtpPhone
      b.status = 'Confirmed'
      b.isMtp = 1
      b.mtpAcceptedAt = now
      b.mtpAcceptedBy = mtpName
      b.mtpAcceptedById = mtpId
      b.mtpAcceptedPhone = mtpPhone
      await writeJSONDb(data)
      return { success: true, booking: b }
    }
  },

  releaseMTPGig: async (bookingId) => {
    const id = Number(bookingId)
    if (useMySQL) {
      const [result] = await pool.query(
        `UPDATE bookings 
         SET assignedStaff = NULL, assignedStaffId = NULL, assignedStaffRole = NULL, assignedStaffPhone = NULL,
             status = 'Pending', mtpAcceptedAt = NULL, mtpAcceptedBy = NULL, mtpAcceptedById = NULL, mtpAcceptedPhone = NULL, isMtp = 1
         WHERE id = ?`,
        [id]
      )
      if (result.affectedRows > 0) {
        const [rows] = await pool.query('SELECT * FROM bookings WHERE id = ?', [id])
        return { success: true, booking: rows[0] }
      }
      return { success: false, message: 'Booking not found.' }
    } else {
      const data = await readJSONDb()
      if (!data.bookings) return { success: false, message: 'No bookings found.' }
      const idx = data.bookings.findIndex(b => b.id === id)
      if (idx === -1) return { success: false, message: 'Booking not found.' }
      data.bookings[idx].assignedStaff = null
      data.bookings[idx].assignedStaffId = null
      data.bookings[idx].assignedStaffRole = null
      data.bookings[idx].assignedStaffPhone = null
      data.bookings[idx].status = 'Pending'
      data.bookings[idx].mtpAcceptedAt = null
      data.bookings[idx].mtpAcceptedBy = null
      data.bookings[idx].mtpAcceptedById = null
      data.bookings[idx].mtpAcceptedPhone = null
      data.bookings[idx].isMtp = 1
      await writeJSONDb(data)
      return { success: true, booking: data.bookings[idx] }
    }
  },

  // MTP Tasks (Dynamic Task Categories / Roles)
  getMTPTasks: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM mtp_tasks ORDER BY id ASC')
      if (rows.length === 0 && DEFAULT_MOCK_DATA.mtpTasks && DEFAULT_MOCK_DATA.mtpTasks.length > 0) {
        for (const t of DEFAULT_MOCK_DATA.mtpTasks) {
          await pool.query(
            'INSERT INTO mtp_tasks (icon, title, description, shiftType, earningEstimate, active, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [t.icon, t.title, t.description, t.shiftType, t.earningEstimate, t.active ? 1 : 0, new Date().toISOString()]
          )
        }
        const [seededRows] = await pool.query('SELECT * FROM mtp_tasks ORDER BY id ASC')
        return seededRows
      }
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.mtpTasks || data.mtpTasks.length === 0) {
        data.mtpTasks = [...DEFAULT_MOCK_DATA.mtpTasks]
        await writeJSONDb(data)
      }
      return data.mtpTasks
    }
  },

  getMTPTaskById: async (id) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM mtp_tasks WHERE id = ?', [Number(id)])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.mtpTasks) data.mtpTasks = DEFAULT_MOCK_DATA.mtpTasks
      return data.mtpTasks.find(t => t.id === Number(id)) || null
    }
  },

  createMTPTask: async (taskData) => {
    const createdAt = new Date().toISOString()
    const {
      icon = '🚗',
      title,
      description,
      shiftType = 'Part-time / On-Demand',
      earningEstimate = '₹300 - ₹1,500 / task',
      active = true
    } = taskData

    if (useMySQL) {
      const [result] = await pool.query(
        `INSERT INTO mtp_tasks (icon, title, description, shiftType, earningEstimate, active, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [icon, title, description, shiftType, earningEstimate, active ? 1 : 0, createdAt]
      )
      return { id: result.insertId, ...taskData, createdAt }
    } else {
      const data = await readJSONDb()
      if (!data.mtpTasks) data.mtpTasks = [...DEFAULT_MOCK_DATA.mtpTasks]
      const newTask = {
        id: data.mtpTasks.length > 0 ? Math.max(...data.mtpTasks.map(t => t.id)) + 1 : 1,
        icon,
        title,
        description,
        shiftType,
        earningEstimate,
        active: Boolean(active),
        createdAt
      }
      data.mtpTasks.push(newTask)
      await writeJSONDb(data)
      return newTask
    }
  },

  updateMTPTask: async (id, taskData) => {
    const { icon, title, description, shiftType, earningEstimate, active } = taskData
    if (useMySQL) {
      await pool.query(
        `UPDATE mtp_tasks 
         SET icon = COALESCE(?, icon),
             title = COALESCE(?, title),
             description = COALESCE(?, description),
             shiftType = COALESCE(?, shiftType),
             earningEstimate = COALESCE(?, earningEstimate),
             active = COALESCE(?, active)
         WHERE id = ?`,
        [icon || null, title || null, description || null, shiftType || null, earningEstimate || null, active !== undefined ? (active ? 1 : 0) : null, Number(id)]
      )
      const [rows] = await pool.query('SELECT * FROM mtp_tasks WHERE id = ?', [Number(id)])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.mtpTasks) data.mtpTasks = [...DEFAULT_MOCK_DATA.mtpTasks]
      const index = data.mtpTasks.findIndex(t => t.id === Number(id))
      if (index === -1) return null
      data.mtpTasks[index] = {
        ...data.mtpTasks[index],
        ...taskData,
        id: Number(id)
      }
      await writeJSONDb(data)
      return data.mtpTasks[index]
    }
  },

  deleteMTPTask: async (id) => {
    if (useMySQL) {
      await pool.query('DELETE FROM mtp_tasks WHERE id = ?', [Number(id)])
      return true
    } else {
      const data = await readJSONDb()
      if (!data.mtpTasks) data.mtpTasks = [...DEFAULT_MOCK_DATA.mtpTasks]
      data.mtpTasks = data.mtpTasks.filter(t => t.id !== Number(id))
      await writeJSONDb(data)
      return true
    }
  },

  // ==========================================
  // MTP PRICING OPERATIONS (MySQL + JSON DB)
  // ==========================================
  getMTPPrices: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM mtp_prices ORDER BY hours ASC')
      if (rows.length === 0 && DEFAULT_MOCK_DATA.mtpPrices) {
        for (const p of DEFAULT_MOCK_DATA.mtpPrices) {
          await pool.query(
            'INSERT INTO mtp_prices (hours, label, price, advancePercentage, gstRate, description, active, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [p.hours, p.label, p.price, p.advancePercentage || 20, p.gstRate || 18, p.description || '', p.active ? 1 : 0, new Date().toISOString()]
          )
        }
        const [seeded] = await pool.query('SELECT * FROM mtp_prices ORDER BY hours ASC')
        return seeded
      }
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.mtpPrices || !Array.isArray(data.mtpPrices) || data.mtpPrices.length === 0) {
        data.mtpPrices = [...DEFAULT_MOCK_DATA.mtpPrices]
        await writeJSONDb(data)
      }
      return data.mtpPrices.slice().sort((a, b) => (Number(a.hours) || 0) - (Number(b.hours) || 0))
    }
  },

  getMTPPriceById: async (id) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM mtp_prices WHERE id = ?', [Number(id)])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.mtpPrices) data.mtpPrices = [...DEFAULT_MOCK_DATA.mtpPrices]
      return data.mtpPrices.find(p => p.id === Number(id)) || null
    }
  },

  createMTPPrice: async (priceData) => {
    const createdAt = new Date().toISOString()
    const {
      hours,
      label,
      price,
      advancePercentage = 20,
      gstRate = 18,
      description = '',
      active = true
    } = priceData

    const cleanHours = Number(hours) || 2
    const cleanPrice = Number(price) || 300
    const cleanAdv = advancePercentage !== undefined ? Number(advancePercentage) : 20
    const cleanLabel = (label || `${cleanHours} Hours`).trim()

    if (useMySQL) {
      const [result] = await pool.query(
        `INSERT INTO mtp_prices (hours, label, price, advancePercentage, gstRate, description, active, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [cleanHours, cleanLabel, cleanPrice, cleanAdv, Number(gstRate) || 18, description, active ? 1 : 0, createdAt]
      )
      return { id: result.insertId, hours: cleanHours, label: cleanLabel, price: cleanPrice, advancePercentage: cleanAdv, gstRate: Number(gstRate) || 18, description, active: Boolean(active), createdAt }
    } else {
      const data = await readJSONDb()
      if (!data.mtpPrices) data.mtpPrices = [...DEFAULT_MOCK_DATA.mtpPrices]
      const newPrice = {
        id: data.mtpPrices.length > 0 ? Math.max(...data.mtpPrices.map(p => p.id)) + 1 : 1,
        hours: cleanHours,
        label: cleanLabel,
        price: cleanPrice,
        advancePercentage: cleanAdv,
        gstRate: Number(gstRate) || 18,
        description: description || '',
        active: Boolean(active),
        createdAt
      }
      data.mtpPrices.push(newPrice)
      await writeJSONDb(data)
      return newPrice
    }
  },

  updateMTPPrice: async (id, priceData) => {
    const { hours, label, price, advancePercentage, gstRate, description, active } = priceData
    if (useMySQL) {
      await pool.query(
        `UPDATE mtp_prices 
         SET hours = COALESCE(?, hours),
             label = COALESCE(?, label),
             price = COALESCE(?, price),
             advancePercentage = COALESCE(?, advancePercentage),
             gstRate = COALESCE(?, gstRate),
             description = COALESCE(?, description),
             active = COALESCE(?, active)
         WHERE id = ?`,
        [
          hours !== undefined ? Number(hours) : null,
          label !== undefined ? label : null,
          price !== undefined ? Number(price) : null,
          advancePercentage !== undefined ? Number(advancePercentage) : null,
          gstRate !== undefined ? Number(gstRate) : null,
          description !== undefined ? description : null,
          active !== undefined ? (active ? 1 : 0) : null,
          Number(id)
        ]
      )
      const [rows] = await pool.query('SELECT * FROM mtp_prices WHERE id = ?', [Number(id)])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.mtpPrices) data.mtpPrices = [...DEFAULT_MOCK_DATA.mtpPrices]
      const index = data.mtpPrices.findIndex(p => p.id === Number(id))
      if (index === -1) return null
      data.mtpPrices[index] = {
        ...data.mtpPrices[index],
        ...(hours !== undefined ? { hours: Number(hours) } : {}),
        ...(label !== undefined ? { label } : {}),
        ...(price !== undefined ? { price: Number(price) } : {}),
        ...(advancePercentage !== undefined ? { advancePercentage: Number(advancePercentage) } : {}),
        ...(gstRate !== undefined ? { gstRate: Number(gstRate) } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(active !== undefined ? { active: Boolean(active) } : {}),
        id: Number(id)
      }
      await writeJSONDb(data)
      return data.mtpPrices[index]
    }
  },

  deleteMTPPrice: async (id) => {
    if (useMySQL) {
      await pool.query('DELETE FROM mtp_prices WHERE id = ?', [Number(id)])
      return true
    } else {
      const data = await readJSONDb()
      if (!data.mtpPrices) data.mtpPrices = [...DEFAULT_MOCK_DATA.mtpPrices]
      data.mtpPrices = data.mtpPrices.filter(p => p.id !== Number(id))
      await writeJSONDb(data)
      return true
    }
  },

  // ==========================================
  // GALLERY OPERATIONS (MySQL + JSON DB)
  // ==========================================
  getGallery: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM gallery ORDER BY id ASC')
      if (rows.length === 0 && DEFAULT_MOCK_DATA.gallery && DEFAULT_MOCK_DATA.gallery.length > 0) {
        for (const g of DEFAULT_MOCK_DATA.gallery) {
          await pool.query(
            'INSERT INTO gallery (id, imageUrl, title, category, location, description, badge, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [g.id, g.imageUrl, g.title, g.category || 'General', g.location || 'Hyderabad', g.description || '', g.badge || 'Verified Care', g.createdAt || new Date().toISOString()]
          )
        }
        const [seededRows] = await pool.query('SELECT * FROM gallery ORDER BY id ASC')
        return seededRows
      }
      return rows
    } else {
      const data = await readJSONDb()
      if (!data.gallery || data.gallery.length === 0) {
        data.gallery = [...DEFAULT_MOCK_DATA.gallery]
        await writeJSONDb(data)
      }
      return data.gallery
    }
  },

  getGalleryItemById: async (id) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM gallery WHERE id = ?', [Number(id)])
      return rows[0] || null
    } else {
      const data = await readJSONDb()
      if (!data.gallery) data.gallery = [...DEFAULT_MOCK_DATA.gallery]
      return data.gallery.find(g => g.id === Number(id)) || null
    }
  },

  addGallery: async (itemData) => {
    const {
      imageUrl,
      title,
      category = 'Elderly Care',
      location = 'Hyderabad',
      description = '',
      badge = 'Verified Care'
    } = itemData
    const createdAt = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO gallery (imageUrl, title, category, location, description, badge, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [imageUrl, title, category, location, description, badge, createdAt]
      )
      return { id: result.insertId, imageUrl, title, category, location, description, badge, createdAt }
    } else {
      const data = await readJSONDb()
      if (!data.gallery) data.gallery = [...DEFAULT_MOCK_DATA.gallery]
      const newItem = {
        id: data.gallery.length > 0 ? Math.max(...data.gallery.map(g => g.id || 0)) + 1 : 1,
        imageUrl,
        title,
        category,
        location,
        description,
        badge,
        createdAt
      }
      data.gallery.unshift(newItem)
      await writeJSONDb(data)
      return newItem
    }
  },

  deleteGallery: async (id) => {
    if (useMySQL) {
      const [result] = await pool.query('DELETE FROM gallery WHERE id = ?', [Number(id)])
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      if (!data.gallery) data.gallery = []
      const prevLength = data.gallery.length
      data.gallery = data.gallery.filter(g => g.id !== Number(id))
      await writeJSONDb(data)
      return data.gallery.length < prevLength
    }
  },

  // ==========================================
  // BLOG OPERATIONS (MySQL + JSON DB)
  // ==========================================
  getBlogs: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM blogs ORDER BY id ASC')
      if (rows.length === 0 && DEFAULT_MOCK_DATA.blogs && DEFAULT_MOCK_DATA.blogs.length > 0) {
        for (const b of DEFAULT_MOCK_DATA.blogs) {
          await pool.query(
            'INSERT INTO blogs (id, title, slug, description, content, image, category, author, date, readTime, badge, keyTakeaways, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [b.id, b.title, b.slug, b.description, b.content, b.image, b.category, b.author, b.date, b.readTime || '5 min read', b.badge || 'Clinical Standard', JSON.stringify(b.keyTakeaways || []), new Date().toISOString()]
          )
        }
        const [seededRows] = await pool.query('SELECT * FROM blogs ORDER BY id ASC')
        return seededRows.map(r => ({
          ...r,
          keyTakeaways: typeof r.keyTakeaways === 'string' ? (() => { try { return JSON.parse(r.keyTakeaways) } catch { return [] } })() : (r.keyTakeaways || [])
        }))
      }
      return rows.map(r => ({
        ...r,
        keyTakeaways: typeof r.keyTakeaways === 'string' ? (() => { try { return JSON.parse(r.keyTakeaways) } catch { return [] } })() : (r.keyTakeaways || [])
      }))
    } else {
      const data = await readJSONDb()
      if (!data.blogs || data.blogs.length === 0) {
        data.blogs = [...DEFAULT_MOCK_DATA.blogs]
        await writeJSONDb(data)
      }
      return data.blogs
    }
  },

  getBlogById: async (id) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM blogs WHERE id = ?', [Number(id)])
      if (rows.length === 0) return null
      const r = rows[0]
      return {
        ...r,
        keyTakeaways: typeof r.keyTakeaways === 'string' ? (() => { try { return JSON.parse(r.keyTakeaways) } catch { return [] } })() : (r.keyTakeaways || [])
      }
    } else {
      const data = await readJSONDb()
      if (!data.blogs) data.blogs = [...DEFAULT_MOCK_DATA.blogs]
      return data.blogs.find(b => b.id === Number(id)) || null
    }
  },

  getBlogBySlug: async (slug) => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM blogs WHERE slug = ?', [slug])
      if (rows.length === 0) return null
      const r = rows[0]
      return {
        ...r,
        keyTakeaways: typeof r.keyTakeaways === 'string' ? (() => { try { return JSON.parse(r.keyTakeaways) } catch { return [] } })() : (r.keyTakeaways || [])
      }
    } else {
      const data = await readJSONDb()
      if (!data.blogs) data.blogs = [...DEFAULT_MOCK_DATA.blogs]
      return data.blogs.find(b => b.slug === slug) || null
    }
  },

  addBlog: async (blogData) => {
    const {
      title,
      slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
      description = '',
      content,
      image = '/assets/service-elderly.jpg',
      category = 'Healthcare',
      author = 'Amma Seva Care Team',
      date = new Date().toISOString().split('T')[0],
      readTime = '5 min read',
      badge = 'Clinical Standard',
      keyTakeaways = []
    } = blogData
    const createdAt = new Date().toISOString()
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO blogs (title, slug, description, content, image, category, author, date, readTime, badge, keyTakeaways, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [title, slug, description, content, image, category, author, date, readTime, badge, JSON.stringify(keyTakeaways), createdAt]
      )
      return { id: result.insertId, title, slug, description, content, image, category, author, date, readTime, badge, keyTakeaways, createdAt }
    } else {
      const data = await readJSONDb()
      if (!data.blogs) data.blogs = [...DEFAULT_MOCK_DATA.blogs]
      const newBlog = {
        id: data.blogs.length > 0 ? Math.max(...data.blogs.map(b => b.id || 0)) + 1 : 1,
        title,
        slug,
        description,
        content,
        image,
        category,
        author,
        date,
        readTime,
        badge,
        keyTakeaways,
        createdAt
      }
      data.blogs.unshift(newBlog)
      await writeJSONDb(data)
      return newBlog
    }
  },

  updateBlog: async (id, blogData) => {
    const {
      title,
      slug,
      description,
      content,
      image,
      category,
      author,
      date,
      readTime,
      badge,
      keyTakeaways
    } = blogData

    if (useMySQL) {
      await pool.query(
        `UPDATE blogs 
         SET title = COALESCE(?, title),
             slug = COALESCE(?, slug),
             description = COALESCE(?, description),
             content = COALESCE(?, content),
             image = COALESCE(?, image),
             category = COALESCE(?, category),
             author = COALESCE(?, author),
             date = COALESCE(?, date),
             readTime = COALESCE(?, readTime),
             badge = COALESCE(?, badge),
             keyTakeaways = COALESCE(?, keyTakeaways)
         WHERE id = ?`,
        [
          title || null,
          slug || null,
          description || null,
          content || null,
          image || null,
          category || null,
          author || null,
          date || null,
          readTime || null,
          badge || null,
          keyTakeaways ? JSON.stringify(keyTakeaways) : null,
          Number(id)
        ]
      )
      const [rows] = await pool.query('SELECT * FROM blogs WHERE id = ?', [Number(id)])
      if (rows.length === 0) return null
      const r = rows[0]
      return {
        ...r,
        keyTakeaways: typeof r.keyTakeaways === 'string' ? (() => { try { return JSON.parse(r.keyTakeaways) } catch { return [] } })() : (r.keyTakeaways || [])
      }
    } else {
      const data = await readJSONDb()
      if (!data.blogs) data.blogs = [...DEFAULT_MOCK_DATA.blogs]
      const index = data.blogs.findIndex(b => b.id === Number(id))
      if (index === -1) return null
      data.blogs[index] = {
        ...data.blogs[index],
        ...blogData,
        id: Number(id)
      }
      await writeJSONDb(data)
      return data.blogs[index]
    }
  },

  deleteBlog: async (id) => {
    if (useMySQL) {
      const [result] = await pool.query('DELETE FROM blogs WHERE id = ?', [Number(id)])
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      if (!data.blogs) data.blogs = []
      const prevLength = data.blogs.length
      data.blogs = data.blogs.filter(b => b.id !== Number(id))
      await writeJSONDb(data)
      return data.blogs.length < prevLength
    }
  },

  // Referral Network DB Operations
  getReferrals: async () => {
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM referrals ORDER BY id DESC')
      return rows.map(r => ({
        id: r.id,
        referrerId: r.referrer_id,
        referrerCode: r.referrer_code,
        referrerName: r.referrer_name,
        referrerPhone: r.referrer_phone,
        candidateId: r.candidate_id,
        candidateName: r.candidate_name,
        candidatePhone: r.candidate_phone,
        candidateEmail: r.candidate_email,
        candidateSpecialty: r.candidate_specialty,
        candidateExperience: r.candidate_experience,
        city: r.city,
        state: r.state,
        status: r.status,
        joinedAt: r.joined_at,
        aadhaar: r.aadhaar,
        pan: r.pan,
        certificates: r.certificates,
        profilePhoto: r.profile_photo,
        experienceCertificate: r.experience_certificate,
        policeVerification: r.police_verification,
        additionalCertificates: r.additional_certificates,
        notes: r.notes
      }))
    } else {
      const data = await readJSONDb()
      return data.referrals || []
    }
  },

  getReferralsByReferrer: async (code) => {
    const cleanCode = (code || '').trim().toUpperCase()
    if (useMySQL) {
      const [rows] = await pool.query('SELECT * FROM referrals WHERE UPPER(referrer_code) = ? ORDER BY id DESC', [cleanCode])
      return rows
    } else {
      const data = await readJSONDb()
      return (data.referrals || []).filter(r => (r.referrerCode || '').toUpperCase() === cleanCode)
    }
  },

  addReferral: async (refData) => {
    if (useMySQL) {
      const [result] = await pool.query(
        'INSERT INTO referrals (referrer_id, referrer_code, referrer_name, referrer_phone, candidate_id, candidate_name, candidate_phone, candidate_email, candidate_specialty, candidate_experience, city, state, status, joined_at, aadhaar, pan, certificates, profile_photo, experience_certificate, police_verification, additional_certificates, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          refData.referrerId || null,
          (refData.referrerCode || '').toUpperCase(),
          refData.referrerName || '',
          refData.referrerPhone || '',
          refData.candidateId || null,
          refData.candidateName,
          refData.candidatePhone,
          refData.candidateEmail || '',
          refData.candidateSpecialty || '',
          refData.candidateExperience || '',
          refData.city || 'Hyderabad',
          refData.state || 'Telangana',
          refData.status || 'Pending',
          refData.joinedAt || new Date().toISOString(),
          refData.aadhaar || '',
          refData.pan || '',
          refData.certificates || '',
          refData.profilePhoto || '',
          refData.experienceCertificate || '',
          refData.policeVerification || '',
          refData.additionalCertificates || '',
          refData.notes || ''
        ]
      )
      return { ...refData, id: result.insertId }
    } else {
      const data = await readJSONDb()
      if (!data.referrals) data.referrals = []
      const newRef = {
        ...refData,
        id: data.referrals.length > 0 ? Math.max(...data.referrals.map(r => r.id || 0)) + 1 : 1,
        joinedAt: refData.joinedAt || new Date().toISOString()
      }
      data.referrals.push(newRef)
      await writeJSONDb(data)
      return newRef
    }
  },

  updateReferralStatus: async (candidateId, status) => {
    if (useMySQL) {
      const [result] = await pool.query('UPDATE referrals SET status = ? WHERE candidate_id = ?', [status, candidateId])
      return result.affectedRows > 0
    } else {
      const data = await readJSONDb()
      if (data.referrals) {
        let changed = false
        data.referrals.filter(r => r.candidateId === Number(candidateId)).forEach(r => {
          r.status = status
          changed = true
        })
        if (changed) {
          await writeJSONDb(data)
          return true
        }
      }
      return false
    }
  },

  // Enquiry operations
  getEnquiries: async () => {
    if (useMySQL) {
      try {
        const [rows] = await pool.query('SELECT * FROM enquiries ORDER BY id DESC')
        return rows
      } catch (e) {
        return []
      }
    } else {
      const data = await readJSONDb()
      return (data.enquiries || []).slice().reverse()
    }
  },

  addEnquiry: async (enquiryData) => {
    const data = await readJSONDb()
    if (!data.enquiries) data.enquiries = []
    const newEnquiry = {
      ...enquiryData,
      id: data.enquiries.length > 0 ? Math.max(...data.enquiries.map(e => e.id || 0)) + 1 : 1,
      status: enquiryData.status || 'New',
      createdAt: enquiryData.createdAt || new Date().toISOString()
    }
    data.enquiries.push(newEnquiry)
    await writeJSONDb(data)
    return newEnquiry
  },

  updateEnquiryStatus: async (id, status) => {
    const data = await readJSONDb()
    if (data.enquiries) {
      const item = data.enquiries.find(e => e.id === Number(id))
      if (item) {
        item.status = status
        await writeJSONDb(data)
        return true
      }
    }
    return false
  },

  deleteEnquiry: async (id) => {
    const data = await readJSONDb()
    if (data.enquiries) {
      const prevLength = data.enquiries.length
      data.enquiries = data.enquiries.filter(e => e.id !== Number(id))
      if (data.enquiries.length < prevLength) {
        await writeJSONDb(data)
        return true
      }
    }
    return false
  },

  // ==========================================
  // STAFF ID CARDS OPERATIONS (EMP, MTP, NUR, CGV)
  // ==========================================
  getAllStaffIdCards: async () => {
    const all = []

    if (useMySQL) {
      try {
        // Ensure employees table exists
        try {
          await pool.query(`
            CREATE TABLE IF NOT EXISTS employees (
              id INT AUTO_INCREMENT PRIMARY KEY,
              name VARCHAR(255) NOT NULL,
              phone VARCHAR(50) DEFAULT '',
              email VARCHAR(255) DEFAULT '',
              designation VARCHAR(255) NOT NULL,
              employeeId VARCHAR(100) NOT NULL UNIQUE,
              profilePhoto LONGTEXT,
              status VARCHAR(50) DEFAULT 'Active',
              joinedAt VARCHAR(255) NOT NULL
            )
          `)
        } catch (e) {}

        // 1. Employees directly from MySQL database
        const [empRows] = await pool.query('SELECT * FROM employees ORDER BY id ASC')
        const employeesList = empRows || []

        employeesList.forEach(e => {
          all.push({
            id: `emp_${e.id}`,
            originalId: e.id,
            type: 'employee',
            source: 'employees',
            staffCategory: 'EMP',
            categoryLabel: 'Office Staff',
            employeeId: e.employeeId || `AS/EMP/2026/${String(e.id).padStart(5, '0')}`,
            name: e.name,
            phone: e.phone || '',
            email: e.email || '',
            designation: 'Employee',
            specialty: e.designation || 'Operations Staff',
            profilePhoto: e.profilePhoto || '',
            status: e.status || 'Active',
            joinedAt: e.joinedAt || '2026-01-01T00:00:00.000Z'
          })
        })

        // 2. MTPs from MySQL
        const [mtpRows] = await pool.query('SELECT * FROM mtps ORDER BY id ASC')
        const existingMtpIds = (mtpRows || []).map(m => m.employeeId).filter(Boolean)

        for (const m of (mtpRows || []).filter(r => isApprovedStaffStatus(r.status))) {
          let assignedEmpId = m.employeeId
          if (!assignedEmpId) {
            assignedEmpId = generateNextStaffEmployeeId('MTP', existingMtpIds)
            existingMtpIds.push(assignedEmpId)
            try {
              await pool.query('UPDATE mtps SET employeeId = ?, staffCategory = "MTP" WHERE id = ?', [assignedEmpId, m.id])
            } catch (err) {}
          }

          all.push({
            id: `mtp_${m.id}`,
            originalId: m.id,
            type: 'mtp',
            source: 'mtps',
            staffCategory: 'MTP',
            categoryLabel: 'MTP Partner',
            employeeId: assignedEmpId,
            name: m.name,
            phone: m.phone || '',
            email: m.email || '',
            designation: 'MTP',
            specialty: m.roles || 'Multi Tasking Professional & Companion Partner',
            profilePhoto: m.profilePhoto || '',
            status: m.status || 'Pending',
            joinedAt: m.createdAt || m.joinedAt || '2026-01-01T00:00:00.000Z',
            state: m.state || 'Telangana',
            city: m.city || 'Hyderabad'
          })
        }

        // 3. Caregivers & Registered Nurses from MySQL
        const [cgvRows] = await pool.query('SELECT * FROM caregivers ORDER BY id ASC')
        const existingCgvIds = (cgvRows || []).map(c => c.employeeId).filter(Boolean)

        for (const c of (cgvRows || []).filter(r => isApprovedStaffStatus(r.status))) {
          const isNurse = (c.staffCategory === 'NUR') || 
                          (c.employeeId && /NUR|\/NS\//.test(c.employeeId)) || 
                          /nurse|nursing|icu|gnm|clinical|sister|dr\./i.test(c.specialty || '') ||
                          /nurse|sister|dr\./i.test(c.name || '') ||
                          /nurse/i.test(c.designation || '')

          const cat = isNurse ? 'NUR' : 'CGV'
          const catLabel = isNurse ? 'Registered Nurse' : 'Caregiver'
          const desig = isNurse ? 'Nurse' : 'Caregiver'

          let assignedEmpId = c.employeeId
          if (!assignedEmpId) {
            assignedEmpId = generateNextStaffEmployeeId(cat, existingCgvIds)
            existingCgvIds.push(assignedEmpId)
            try {
              await pool.query('UPDATE caregivers SET employeeId = ?, staffCategory = ? WHERE id = ?', [assignedEmpId, cat, c.id])
            } catch (err) {}
          }

          all.push({
            id: `cgv_${c.id}`,
            originalId: c.id,
            type: 'caregiver',
            source: 'caregivers',
            staffCategory: cat,
            categoryLabel: catLabel,
            employeeId: assignedEmpId,
            name: c.name,
            phone: c.phone || '',
            email: c.email || '',
            designation: desig,
            specialty: c.specialty || (isNurse ? 'Clinical Care & Vitals' : 'Bedside & Elderly Care'),
            profilePhoto: c.profilePhoto || '',
            status: c.status || 'Pending',
            joinedAt: c.joinedAt || '2026-01-01T00:00:00.000Z',
            state: c.state || 'Telangana',
            city: c.city || 'Hyderabad'
          })
        }

        return all
      } catch (mysqlErr) {
        console.error('[getAllStaffIdCards MySQL error, falling back to JSON]:', mysqlErr)
      }
    }

    // JSON DB Fallback (when MySQL is not enabled or on error)
    const data = await readJSONDb()

    // 1. Employees
    const emps = Array.isArray(data.employees) && data.employees.length > 0 
      ? data.employees 
      : (Array.isArray(DEFAULT_MOCK_DATA.employees) ? DEFAULT_MOCK_DATA.employees : [])

    emps.forEach(e => {
      all.push({
        id: `emp_${e.id}`,
        originalId: e.id,
        type: 'employee',
        source: 'employees',
        staffCategory: 'EMP',
        categoryLabel: 'Office Staff',
        employeeId: e.employeeId || `AS/EMP/2026/${String(e.id).padStart(5, '0')}`,
        name: e.name,
        phone: e.phone || '',
        email: e.email || '',
        designation: 'Employee',
        specialty: e.designation || 'Operations Staff',
        profilePhoto: e.profilePhoto || '',
        status: e.status || 'Active',
        joinedAt: e.joinedAt || '2026-01-01T00:00:00.000Z'
      })
    })

    // 2. MTPs
    if (Array.isArray(data.mtps)) {
      const existingMtpIds = data.mtps.map(m => m.employeeId).filter(Boolean)
      data.mtps.filter(r => isApprovedStaffStatus(r.status)).forEach(m => {
        let assignedEmpId = m.employeeId
        if (!assignedEmpId) {
          assignedEmpId = generateNextStaffEmployeeId('MTP', existingMtpIds)
          existingMtpIds.push(assignedEmpId)
          m.employeeId = assignedEmpId
        }
        all.push({
          id: `mtp_${m.id}`,
          originalId: m.id,
          type: 'mtp',
          source: 'mtps',
          staffCategory: 'MTP',
          categoryLabel: 'MTP Partner',
          employeeId: assignedEmpId,
          name: m.name,
          phone: m.phone || '',
          email: m.email || '',
          designation: 'MTP',
          specialty: m.roles || 'Multi Tasking Professional & Companion Partner',
          profilePhoto: m.profilePhoto || '',
          status: m.status || 'Pending',
          joinedAt: m.createdAt || m.joinedAt || '2026-01-01T00:00:00.000Z',
          state: m.state || 'Telangana',
          city: m.city || 'Hyderabad'
        })
      })
    }

    // 3. Caregivers & Registered Nurses
    if (Array.isArray(data.caregivers)) {
      const existingCgvIds = data.caregivers.map(c => c.employeeId).filter(Boolean)
      data.caregivers.filter(r => isApprovedStaffStatus(r.status)).forEach(c => {
        const isNurse = (c.staffCategory === 'NUR') || 
                        (c.employeeId && /NUR|\/NS\//.test(c.employeeId)) || 
                        /nurse|nursing|icu|gnm|clinical|sister|dr\./i.test(c.specialty || '') ||
                        /nurse|sister|dr\./i.test(c.name || '') ||
                        /nurse/i.test(c.designation || '')

        const cat = isNurse ? 'NUR' : 'CGV'
        const catLabel = isNurse ? 'Registered Nurse' : 'Caregiver'
        const desig = isNurse ? 'Nurse' : 'Caregiver'

        let assignedEmpId = c.employeeId
        if (!assignedEmpId) {
          assignedEmpId = generateNextStaffEmployeeId(cat, existingCgvIds)
          existingCgvIds.push(assignedEmpId)
          c.employeeId = assignedEmpId
        }

        all.push({
          id: `cgv_${c.id}`,
          originalId: c.id,
          type: 'caregiver',
          source: 'caregivers',
          staffCategory: cat,
          categoryLabel: catLabel,
          employeeId: assignedEmpId,
          name: c.name,
          phone: c.phone || '',
          email: c.email || '',
          designation: desig,
          specialty: c.specialty || (isNurse ? 'Clinical Care & Vitals' : 'Bedside & Elderly Care'),
          profilePhoto: c.profilePhoto || '',
          status: c.status || 'Pending',
          joinedAt: c.joinedAt || '2026-01-01T00:00:00.000Z',
          state: c.state || 'Telangana',
          city: c.city || 'Hyderabad'
        })
      })
    }

    return all
  },

  createEmployee: async (empData) => {
    let newEmp = null
    const joinedAt = empData.joinedAt || new Date().toISOString()
    const name = (empData.name || '').trim()
    const phone = (empData.phone || '').trim()
    const email = (empData.email || '').trim().toLowerCase()
    const designation = (empData.designation || 'Operations Coordinator').trim()
    const profilePhoto = empData.profilePhoto || ''
    const status = empData.status || 'Active'

    if (useMySQL) {
      try {
        const [idRows] = await pool.query('SELECT employeeId FROM employees WHERE employeeId IS NOT NULL')
        const existingEmpIds = (idRows || []).map(e => e.employeeId).filter(Boolean)
        const employeeId = empData.employeeId || generateNextStaffEmployeeId('EMP', existingEmpIds)

        const [res] = await pool.query(
          'INSERT INTO employees (name, phone, email, designation, employeeId, profilePhoto, status, joinedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [name, phone, email, designation, employeeId, profilePhoto, status, joinedAt]
        )
        newEmp = {
          id: res.insertId,
          name,
          phone,
          email,
          designation,
          staffCategory: 'EMP',
          employeeId,
          profilePhoto,
          status,
          joinedAt
        }
      } catch (err) {
        console.error('[createEmployee MySQL error]:', err)
      }
    }

    // Also update JSON db
    try {
      const data = await readJSONDb()
      if (!data.employees) data.employees = []
      const existingEmpIds = data.employees.map(e => e.employeeId).filter(Boolean)
      const employeeId = newEmp ? newEmp.employeeId : (empData.employeeId || generateNextStaffEmployeeId('EMP', existingEmpIds))
      if (!newEmp) {
        newEmp = {
          id: data.employees.length > 0 ? Math.max(...data.employees.map(e => e.id)) + 1 : 1,
          name,
          phone,
          email,
          designation,
          staffCategory: 'EMP',
          employeeId,
          profilePhoto,
          status,
          joinedAt
        }
      }
      data.employees.push(newEmp)
      await writeJSONDb(data)
    } catch (e) {}

    return newEmp
  },

  updateStaffIdCard: async (source, id, updateData) => {
    const numId = Number(id)
    const src = String(source).toLowerCase()
    let updatedRecord = null

    if (useMySQL) {
      try {
        if (src === 'employees' || src === 'employee' || src === 'emp') {
          const sets = []
          const vals = []
          if (updateData.name !== undefined) { sets.push('name = ?'); vals.push(updateData.name); }
          if (updateData.phone !== undefined) { sets.push('phone = ?'); vals.push(updateData.phone); }
          if (updateData.email !== undefined) { sets.push('email = ?'); vals.push(updateData.email); }
          if (updateData.designation !== undefined) { sets.push('designation = ?'); vals.push(updateData.designation); }
          if (updateData.profilePhoto !== undefined) { sets.push('profilePhoto = ?'); vals.push(updateData.profilePhoto); }
          if (updateData.status !== undefined) { sets.push('status = ?'); vals.push(updateData.status); }
          if (updateData.employeeId !== undefined) { sets.push('employeeId = ?'); vals.push(updateData.employeeId); }
          if (sets.length > 0) {
            vals.push(numId)
            await pool.query(`UPDATE employees SET ${sets.join(', ')} WHERE id = ?`, vals)
            const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [numId])
            if (rows && rows.length > 0) updatedRecord = rows[0]
          }
        } else if (src === 'caregivers' || src === 'caregiver' || src === 'nur' || src === 'cgv') {
          const sets = []
          const vals = []
          if (updateData.name !== undefined) { sets.push('name = ?'); vals.push(updateData.name); }
          if (updateData.phone !== undefined) { sets.push('phone = ?'); vals.push(updateData.phone); }
          if (updateData.email !== undefined) { sets.push('email = ?'); vals.push(updateData.email); }
          if (updateData.designation !== undefined) { sets.push('designation = ?'); vals.push(updateData.designation); }
          if (updateData.staffCategory !== undefined) { sets.push('staffCategory = ?'); vals.push(updateData.staffCategory); }
          if (updateData.profilePhoto !== undefined) { sets.push('profilePhoto = ?'); vals.push(updateData.profilePhoto); }
          if (updateData.status !== undefined) { sets.push('status = ?'); vals.push(updateData.status); }
          if (updateData.employeeId !== undefined) { sets.push('employeeId = ?'); vals.push(updateData.employeeId); }
          if (sets.length > 0) {
            vals.push(numId)
            await pool.query(`UPDATE caregivers SET ${sets.join(', ')} WHERE id = ?`, vals)
            const [rows] = await pool.query('SELECT * FROM caregivers WHERE id = ?', [numId])
            if (rows && rows.length > 0) updatedRecord = rows[0]
          }
        } else if (src === 'mtps' || src === 'mtp') {
          const sets = []
          const vals = []
          if (updateData.name !== undefined) { sets.push('name = ?'); vals.push(updateData.name); }
          if (updateData.phone !== undefined) { sets.push('phone = ?'); vals.push(updateData.phone); }
          if (updateData.email !== undefined) { sets.push('email = ?'); vals.push(updateData.email); }
          if (updateData.designation !== undefined) { sets.push('designation = ?'); vals.push(updateData.designation); }
          if (updateData.staffCategory !== undefined) { sets.push('staffCategory = ?'); vals.push(updateData.staffCategory); }
          if (updateData.profilePhoto !== undefined) { sets.push('profilePhoto = ?'); vals.push(updateData.profilePhoto); }
          if (updateData.status !== undefined) { sets.push('status = ?'); vals.push(updateData.status); }
          if (updateData.employeeId !== undefined) { sets.push('employeeId = ?'); vals.push(updateData.employeeId); }
          if (sets.length > 0) {
            vals.push(numId)
            await pool.query(`UPDATE mtps SET ${sets.join(', ')} WHERE id = ?`, vals)
            const [rows] = await pool.query('SELECT * FROM mtps WHERE id = ?', [numId])
            if (rows && rows.length > 0) updatedRecord = rows[0]
          }
        }
      } catch (err) {
        console.error('[updateStaffIdCard MySQL error]:', err)
      }
    }

    // Sync in JSON db
    try {
      const data = await readJSONDb()
      if (src === 'employees' || src === 'employee' || src === 'emp') {
        if (!data.employees) data.employees = []
        const idx = data.employees.findIndex(e => e.id === numId)
        if (idx !== -1) {
          data.employees[idx] = { ...data.employees[idx], ...updateData, id: numId }
          await writeJSONDb(data)
          if (!updatedRecord) updatedRecord = data.employees[idx]
        }
      } else if (src === 'caregivers' || src === 'caregiver' || src === 'nur' || src === 'cgv') {
        if (!data.caregivers) data.caregivers = []
        const idx = data.caregivers.findIndex(c => c.id === numId)
        if (idx !== -1) {
          data.caregivers[idx] = { ...data.caregivers[idx], ...updateData, id: numId }
          await writeJSONDb(data)
          if (!updatedRecord) updatedRecord = data.caregivers[idx]
        }
      } else if (src === 'mtps' || src === 'mtp') {
        if (!data.mtps) data.mtps = []
        const idx = data.mtps.findIndex(m => m.id === numId)
        if (idx !== -1) {
          data.mtps[idx] = { ...data.mtps[idx], ...updateData, id: numId }
          await writeJSONDb(data)
          if (!updatedRecord) updatedRecord = data.mtps[idx]
        }
      }
    } catch (e) {}

    if (updateData.status !== undefined && !src.startsWith('emp')) {
      await db.issueEmployeeId(src.startsWith('mtp') ? 'mtps' : 'caregivers', numId, { statusChanged: true })
    }

    return updatedRecord || updateData
  },

  deleteEmployee: async (id) => {
    let deleted = false
    const numId = Number(id)
    if (useMySQL) {
      try {
        const [res] = await pool.query('DELETE FROM employees WHERE id = ?', [numId])
        if (res.affectedRows > 0) deleted = true
      } catch (err) {
        console.error('[deleteEmployee MySQL error]:', err)
      }
    }
    try {
      const data = await readJSONDb()
      if (data.employees) {
        const prevLen = data.employees.length
        data.employees = data.employees.filter(e => e.id !== numId)
        if (data.employees.length < prevLen) {
          await writeJSONDb(data)
          deleted = true
        }
      }
    } catch (e) {}
    return deleted
  }
}

// ---- JSON database concurrency guard ----
// In JSON-file mode every db operation does read -> modify -> write on the whole file.
// Two overlapping requests used to read a half-written file (500 errors) or overwrite each
// other's changes (lost bookings / registrations). All async db operations now run one at a
// time in JSON mode. The lock is re-entrant, so db methods that call other db methods still work.
// MySQL mode is unaffected.
const jsonLockContext = new AsyncLocalStorage()
let jsonLockTail = Promise.resolve()
const withJsonLock = (fn) => {
  if (jsonLockContext.getStore()) return fn()
  const run = jsonLockTail.then(() => jsonLockContext.run(true, fn))
  jsonLockTail = run.catch(() => {})
  return run
}
for (const [name, fn] of Object.entries(db)) {
  if (typeof fn === 'function' && fn.constructor.name === 'AsyncFunction' && name !== 'init') {
    db[name] = (...args) => (useMySQL ? fn.apply(db, args) : withJsonLock(() => fn.apply(db, args)))
  }
}
