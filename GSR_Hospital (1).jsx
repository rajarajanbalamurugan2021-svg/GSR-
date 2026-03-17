import { useState, useEffect, useReducer, useRef, useCallback } from "react";

/* ═══════════════════════════════════════════════════════════════
   REAL-TIME MULTI-DEVICE SYNC  ──  Firebase Realtime Database
   Every action is pushed to Firebase and all connected devices
   (phones, tablets, PCs) receive the update within ~100 ms.

   HOW TO ENABLE REAL CROSS-DEVICE SYNC:
   1. Create a free Firebase project at https://console.firebase.google.com
   2. Add a Realtime Database, set rules to:
        { "rules": { ".read": true, ".write": true } }
   3. Replace the FIREBASE_CONFIG values below with your project's config
   4. Deploy / serve the app — all devices on any network will sync live.

   The app runs fully offline with localStorage if Firebase is unreachable.
═══════════════════════════════════════════════════════════════ */
const FIREBASE_CONFIG = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT.firebaseapp.com",
  databaseURL:       "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId:         "YOUR_PROJECT",
};
const DB_KEY      = "gsr_hospital_db_v1";
const FB_PATH     = "gsr_hospital_state";
const USE_FIREBASE = FIREBASE_CONFIG.apiKey !== "YOUR_API_KEY";

/* ── localStorage fallback ── */
function saveLocal(state) { try { localStorage.setItem(DB_KEY, JSON.stringify(state)); } catch {} }
function loadLocal()      { try { const r = localStorage.getItem(DB_KEY); return r ? JSON.parse(r) : null; } catch { return null; } }

/* ── BroadcastChannel (same-browser tab sync, always active) ── */
let syncChannel = null;
try { syncChannel = new BroadcastChannel("gsr_hospital_sync"); } catch {}
function broadcastLocal(state) { try { syncChannel?.postMessage({ type: "STATE_SYNC", state }); } catch {} }

/* ── Firebase SDK (loaded dynamically so the app works without it) ── */
let fbApp = null, fbDb = null, fbRef = null, fbSet = null, fbOnValue = null, fbOff = null;

async function initFirebase() {
  if (!USE_FIREBASE) return false;
  try {
    const { initializeApp }       = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
    const { getDatabase, ref, set, onValue, off } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js");
    fbApp = initializeApp(FIREBASE_CONFIG);
    fbDb  = getDatabase(fbApp);
    fbRef = ref(fbDb, FB_PATH);
    fbSet = set; fbOnValue = onValue; fbOff = off;
    return true;
  } catch { return false; }
}

async function pushToFirebase(state) {
  if (!fbRef || !fbSet) return;
  try { await fbSet(fbRef, state); } catch {}
}



/* ═══════════════════════════════════════════════════════════════
   THEME ENGINE
═══════════════════════════════════════════════════════════════ */
const T = {
  dark: {
    bg: "#080d18",
    surface: "#0e1626",
    card: "#131f33",
    cardHover: "#172540",
    border: "#1d2e48",
    borderLight: "#243659",
    accent: "#3b9eff",
    accentDark: "#1a7de0",
    green: "#22d3a0",
    red: "#f4476b",
    amber: "#f59e0b",
    purple: "#a78bfa",
    orange: "#fb923c",
    text: "#e2eaf8",
    textSub: "#8aa4c8",
    textMuted: "#4d6a8a",
    sidebar: "#0a1120",
    sidebarBorder: "#162035",
    input: "#0c1828",
    inputBorder: "#1d2e48",
    tabActive: "#3b9eff",
    shadow: "0 8px 32px #00000088",
    glow: "0 0 24px #3b9eff2a",
    overlay: "#000000cc",
    scrollbar: "#1d2e48",
    badge: {
      blue: ["#3b9eff22", "#3b9eff"],
      green: ["#22d3a022", "#22d3a0"],
      red: ["#f4476b22", "#f4476b"],
      amber: ["#f59e0b22", "#f59e0b"],
      purple: ["#a78bfa22", "#a78bfa"],
      orange: ["#fb923c22", "#fb923c"],
    },
  },
  light: {
    bg: "#eef2fb",
    surface: "#ffffff",
    card: "#ffffff",
    cardHover: "#f5f8ff",
    border: "#dde5f5",
    borderLight: "#e8eef9",
    accent: "#2563eb",
    accentDark: "#1d4ed8",
    green: "#059669",
    red: "#dc2626",
    amber: "#d97706",
    purple: "#7c3aed",
    orange: "#ea580c",
    text: "#0f1c32",
    textSub: "#3d5a80",
    textMuted: "#7b93b8",
    sidebar: "#ffffff",
    sidebarBorder: "#dde5f5",
    input: "#f5f8ff",
    inputBorder: "#dde5f5",
    tabActive: "#2563eb",
    shadow: "0 4px 24px #0000000e",
    glow: "0 0 20px #2563eb1a",
    overlay: "#0000007a",
    scrollbar: "#dde5f5",
    badge: {
      blue: ["#dbeafe", "#2563eb"],
      green: ["#d1fae5", "#059669"],
      red: ["#fee2e2", "#dc2626"],
      amber: ["#fef3c7", "#d97706"],
      purple: ["#ede9fe", "#7c3aed"],
      orange: ["#ffedd5", "#ea580c"],
    },
  },
};

/* ═══════════════════════════════════════════════════════════════
   SEED DATA  (mirrors C++ seedData())
═══════════════════════════════════════════════════════════════ */
const SEED = {
  doctors: [
    { id: 301, name: "Dr. Aisha Patel",   spec: "Cardiology",       phone: "9000000001", schedule: "Mon-Fri 09-17", available: true, pass: "doc301" },
    { id: 302, name: "Dr. Rajan Mehta",   spec: "Neurology",        phone: "9000000002", schedule: "Mon-Sat 08-14", available: true, pass: "doc302" },
    { id: 303, name: "Dr. Sara Ali",      spec: "Orthopedics",      phone: "9000000003", schedule: "Tue-Sat 10-18", available: true, pass: "doc303" },
    { id: 304, name: "Dr. Kevin Thomas",  spec: "General Medicine",  phone: "9000000004", schedule: "Mon-Fri 07-15", available: true, pass: "doc304" },
    { id: 305, name: "Dr. Priya Sharma",  spec: "Pediatrics",       phone: "9000000005", schedule: "Mon-Thu 09-16", available: true, pass: "doc305" },
  ],
  patients: [
    { id: 1001, name: "Ramesh Kumar", gender: "Male",   phone: "9100000001", address: "Chennai",     blood: "A+", reg: "2025-01-10", age: 45 },
    { id: 1002, name: "Lakshmi Devi", gender: "Female", phone: "9100000002", address: "Madurai",     blood: "B+", reg: "2025-01-15", age: 32 },
    { id: 1003, name: "Arjun Nair",   gender: "Male",   phone: "9100000003", address: "Coimbatore",  blood: "O-", reg: "2025-02-01", age: 28 },
  ],
  staff: [
    { id: 2001, name: "Nurse Kavitha",    role: "Nurse",       dept: "ICU",       phone: "9200000001", shift: "Morning", pass: "staff123" },
    { id: 2002, name: "Raj Technician",   role: "Lab Tech",    dept: "Pathology", phone: "9200000002", shift: "Evening", pass: "staff456" },
    { id: 2003, name: "Meena Sharma",     role: "Pharmacist",  dept: "Pharmacy",  phone: "9200000003", shift: "Morning", pass: "staff789" },
  ],
  ambulances: [
    { id: 7001, vehicleNo: "TN01 AMB 001", driver: "Murugan",     dPhone: "9300000001", location: "Anna Nagar, Chennai", status: "Available" },
    { id: 7002, vehicleNo: "TN01 AMB 002", driver: "Suresh",      dPhone: "9300000002", location: "T. Nagar, Chennai",   status: "Available" },
    { id: 7003, vehicleNo: "TN01 AMB 003", driver: "Balachander", dPhone: "9300000003", location: "Adyar, Chennai",      status: "On-Duty"   },
  ],
  ambBookings: [
    { id: 7101, ambulanceId: 7003, requestedBy: "PATIENT-1001", pickup: "ECR, Chennai", dest: "GSR Hospital", time: "2026-02-19 09:32", status: "Confirmed" },
  ],
  foodMenu: [
    { id: 1, name: "Idli Sambar",  cat: "Breakfast", price: 40 },
    { id: 2, name: "Veg Thali",    cat: "Lunch",     price: 80 },
    { id: 3, name: "Chapathi",     cat: "Dinner",    price: 60 },
    { id: 4, name: "Fruit Bowl",   cat: "Snack",     price: 50 },
    { id: 5, name: "Rice & Dal",   cat: "Lunch",     price: 70 },
    { id: 6, name: "Upma",         cat: "Breakfast", price: 35 },
  ],
  foodOrders: [],
  medicines: [
    { id: 1, name: "Paracetamol 500mg",  cat: "Analgesic",   price: 5,  stock: 200 },
    { id: 2, name: "Amoxicillin 250mg",  cat: "Antibiotic",  price: 12, stock: 150 },
    { id: 3, name: "Amlodipine 5mg",     cat: "Cardiac",     price: 18, stock: 100 },
    { id: 4, name: "ORS Sachet",         cat: "Electrolyte", price: 8,  stock: 300 },
    { id: 5, name: "Cetirizine 10mg",    cat: "Antiallergic",price: 6,  stock: 180 },
  ],
  medicineOrders: [],
  appointments: [
    { id: 4001, patientId: 1001, doctorId: 301, date: "2026-02-20", time: "10:00", reason: "Chest pain checkup", status: "Confirmed", priority: "Urgent" },
    { id: 4002, patientId: 1002, doctorId: 305, date: "2026-02-21", time: "11:00", reason: "Child vaccination",  status: "Pending", priority: "Normal" },
  ],
  records: [
    { id: 5001, patientId: 1001, doctorId: 301, date: "2026-01-15", diagnosis: "Hypertension Stage 1", prescription: "Amlodipine 5mg once daily", notes: "Reduce salt, exercise daily" },
  ],
  bills: [
    { id: 6001, patientId: 1001, date: "2026-01-15", status: "Paid", consult: 500, medicine: 300, test: 200, room: 0, total: 1000 },
  ],
  bloodDonors: [
    { id: 10001, name: "Senthil Kumar", blood: "A+", phone: "9400000001", address: "Tambaram",  lastDonation: "2025-11-10", available: true,  regBy: "ADMIN" },
    { id: 10002, name: "Preethi Raj",   blood: "O+", phone: "9400000002", address: "Porur",     lastDonation: "2025-09-20", available: true,  regBy: "ADMIN" },
  ],
  organDonors: [
    { id: 11001, name: "Vijay Anand", phone: "9500000001", blood: "B+", organs: "Kidney,Cornea", regDate: "2026-01-05", regBy: "ADMIN", consent: true },
  ],
};

function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }
const now = () => new Date().toISOString().slice(0, 16).replace("T", " ");
const today = () => new Date().toISOString().slice(0, 10);

/* ═══════════════════════════════════════════════════════════════
   STATE REDUCER
═══════════════════════════════════════════════════════════════ */
const initialState = {
  ...deepClone(SEED),
  nextPatientId: 1004,
  nextStaffId: 2004,
  nextDoctorId: 306,
  nextApptId: 4003,
  nextRecordId: 5002,
  nextBillId: 6002,
  nextAmbId: 7004,
  nextAmbBookId: 7102,
  nextFoodOrderId: 8001,
  nextMedOrderId: 9001,
  nextBloodId: 10003,
  nextOrganId: 11002,
};

function reducer(state, action) {
  const s = { ...state };
  switch (action.type) {
    case "ADD_PATIENT":
      return { ...s, patients: [...s.patients, { ...action.p, reg: today() }], nextPatientId: s.nextPatientId + 1 };
    case "DEL_PATIENT":
      return { ...s, patients: s.patients.filter(p => p.id !== action.id) };
    case "UPD_PATIENT":
      return { ...s, patients: s.patients.map(p => p.id === action.id ? { ...p, ...action.upd } : p) };
    case "ADD_STAFF":
      return { ...s, staff: [...s.staff, { ...action.p, id: s.nextStaffId }], nextStaffId: s.nextStaffId + 1 };
    case "DEL_STAFF":
      return { ...s, staff: s.staff.filter(s2 => s2.id !== action.id) };
    case "ADD_DOCTOR":
      return { ...s, doctors: [...s.doctors, { ...action.p, available: true }], nextDoctorId: s.nextDoctorId + 1 };
    case "UPD_DOCTOR":
      return { ...s, doctors: s.doctors.map(d => d.id === action.id ? { ...d, ...action.upd } : d) };
    case "TOGGLE_DOCTOR":
      return { ...s, doctors: s.doctors.map(d => d.id === action.id ? { ...d, available: !d.available } : d) };
    case "ADD_APPT":
      return { ...s, appointments: [...s.appointments, { ...action.p, id: s.nextApptId, status: "Pending" }], nextApptId: s.nextApptId + 1 };
    case "UPD_APPT":
      return { ...s, appointments: s.appointments.map(a => a.id === action.id ? { ...a, status: action.status } : a) };
    case "DEL_APPT":
      return { ...s, appointments: s.appointments.filter(a => a.id !== action.id) };
    case "ADD_RECORD":
      return { ...s, records: [...s.records, { ...action.p, id: s.nextRecordId, date: today() }], nextRecordId: s.nextRecordId + 1 };
    case "DEL_RECORD":
      return { ...s, records: s.records.filter(r => r.id !== action.id) };
    case "ADD_BILL":
      return { ...s, bills: [...s.bills, { ...action.p, id: s.nextBillId, date: today(), status: "Unpaid" }], nextBillId: s.nextBillId + 1 };
    case "PAY_BILL":
      return { ...s, bills: s.bills.map(b => b.id === action.id ? { ...b, status: "Paid" } : b) };
    case "ADD_AMB":
      return { ...s, ambulances: [...s.ambulances, { ...action.p, id: s.nextAmbId, status: "Available" }], nextAmbId: s.nextAmbId + 1 };
    case "UPD_AMB":
      return { ...s, ambulances: s.ambulances.map(a => a.id === action.id ? { ...a, ...action.upd } : a) };
    case "BOOK_AMB": {
      const amb = s.ambulances.find(a => a.id === action.p.ambulanceId);
      if (!amb || amb.status !== "Available") return s;
      return {
        ...s,
        ambBookings: [...s.ambBookings, { ...action.p, id: s.nextAmbBookId, time: now(), status: "Confirmed" }],
        nextAmbBookId: s.nextAmbBookId + 1,
        ambulances: s.ambulances.map(a => a.id === action.p.ambulanceId ? { ...a, status: "On-Duty" } : a),
      };
    }
    case "ORDER_FOOD":
      return { ...s, foodOrders: [...s.foodOrders, { ...action.p, id: s.nextFoodOrderId, date: now(), status: "Pending" }], nextFoodOrderId: s.nextFoodOrderId + 1 };
    case "DELIVER_FOOD":
      return { ...s, foodOrders: s.foodOrders.map(o => o.id === action.id ? { ...o, status: "Delivered" } : o) };
    case "ADD_FOOD_ITEM":
      return { ...s, foodMenu: [...s.foodMenu, action.p] };
    case "ORDER_MED": {
      const med = s.medicines.find(m => m.id === action.p.medicineId);
      if (!med || med.stock < action.p.qty) return s;
      return {
        ...s,
        medicineOrders: [...s.medicineOrders, { ...action.p, id: s.nextMedOrderId, date: now(), status: "Pending" }],
        nextMedOrderId: s.nextMedOrderId + 1,
        medicines: s.medicines.map(m => m.id === action.p.medicineId ? { ...m, stock: m.stock - action.p.qty } : m),
      };
    }
    case "DISPENSE_MED":
      return { ...s, medicineOrders: s.medicineOrders.map(o => o.id === action.id ? { ...o, status: "Dispensed" } : o) };
    case "ADD_MEDICINE":
      return { ...s, medicines: [...s.medicines, action.p] };
    case "ADD_BLOOD_DONOR":
      return { ...s, bloodDonors: [...s.bloodDonors, { ...action.p, id: s.nextBloodId, available: true }], nextBloodId: s.nextBloodId + 1 };
    case "TOGGLE_BLOOD":
      return { ...s, bloodDonors: s.bloodDonors.map(d => d.id === action.id ? { ...d, available: !d.available } : d) };
    case "ADD_ORGAN_DONOR":
      return { ...s, organDonors: [...s.organDonors, { ...action.p, id: s.nextOrganId, regDate: today(), consent: true }], nextOrganId: s.nextOrganId + 1 };
    case "DEL_ORGAN_DONOR":
      return { ...s, organDonors: s.organDonors.filter(d => d.id !== action.id) };
    default: return s;
  }
}

/* ═══════════════════════════════════════════════════════════════
   MICRO COMPONENTS
═══════════════════════════════════════════════════════════════ */

// SVG Icon library
const PATHS = {
  home: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  users: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
  stethoscope: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01",
  calendar: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
  file: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  bill: "M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z",
  ambulance: "M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10l3 2 3-2 3 2 3-2 0-5m1 5v-5m3-1h.01M14 10V8m0 4v-2m0 2h-3m3 0H14",
  food: "M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z",
  pill: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
  heart: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
  organ: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z",
  sun: "M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z",
  moon: "M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z",
  logout: "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
  plus: "M12 4v16m8-8H4",
  search: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
  x: "M6 18L18 6M6 6l12 12",
  check: "M5 13l4 4L19 7",
  chevron: "M9 5l7 7-7 7",
  menu: "M4 6h16M4 12h16M4 18h16",
  bell: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9",
  chart: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  loc: "M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z",
  edit: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
  trash: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
  shield: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
};
const Icon = ({ name, size = 18, color, style: extra }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke={color || "currentColor"} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
    style={extra}>
    <path d={PATHS[name] || ""} />
  </svg>
);

const Badge = ({ label, type = "blue", t }) => {
  const [bg, fg] = t.badge[type] || t.badge.blue;
  return (
    <span style={{ background: bg, color: fg, fontSize: 11, fontWeight: 700, padding: "2px 9px", borderRadius: 20, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>
      {label}
    </span>
  );
};

const Pill = ({ label, color }) => (
  <span style={{ background: color + "22", color, border: `1px solid ${color}44`, fontSize: 11, fontWeight: 700, padding: "2px 9px", borderRadius: 20 }}>{label}</span>
);

/* ═══ RESPONSIVE INPUT ═══ */
const Field = ({ label, type = "text", value, onChange, options, required, t, placeholder }) => {
  const base = {
    width: "100%", background: t.input, border: `1.5px solid ${t.inputBorder}`,
    borderRadius: 10, padding: "10px 14px", color: t.text, fontSize: 14,
    fontFamily: "inherit", outline: "none", boxSizing: "border-box",
    transition: "border-color .2s",
  };
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={{ display: "block", color: t.textSub, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 5 }}>{label}{required && <span style={{ color: t.red }}> *</span>}</label>
      {options ? (
        <select value={value} onChange={e => onChange(e.target.value)} style={{ ...base, cursor: "pointer" }}>
          <option value="">— Select —</option>
          {options.map(o => <option key={o.v ?? o} value={o.v ?? o}>{o.l ?? o}</option>)}
        </select>
      ) : (
        <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} style={base} required={required} />
      )}
    </div>
  );
};

/* ═══ MODAL ═══ */
const Modal = ({ open, onClose, title, children, t, wide }) => {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: t.overlay, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 18, width: "100%", maxWidth: wide ? 640 : 500, maxHeight: "90dvh", overflowY: "auto", boxShadow: t.shadow }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 22px 14px", borderBottom: `1px solid ${t.border}`, position: "sticky", top: 0, background: t.card, zIndex: 1 }}>
          <span style={{ color: t.text, fontWeight: 800, fontSize: 16 }}>{title}</span>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: t.textMuted, padding: 4, borderRadius: 8 }}><Icon name="x" size={20} /></button>
        </div>
        <div style={{ padding: "18px 22px" }}>{children}</div>
      </div>
    </div>
  );
};

/* ═══ TABLE ═══ */
const Table = ({ cols, rows, t }) => (
  <div style={{ overflowX: "auto", borderRadius: 12, border: `1px solid ${t.border}` }}>
    <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 500 }}>
      <thead>
        <tr style={{ background: t.bg }}>
          {cols.map((c, i) => (
            <th key={i} style={{ padding: "11px 14px", textAlign: "left", color: t.textMuted, fontSize: 11, fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", whiteSpace: "nowrap", borderBottom: `1px solid ${t.border}` }}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr><td colSpan={cols.length} style={{ padding: 28, textAlign: "center", color: t.textMuted, fontSize: 14 }}>No records found</td></tr>
        ) : rows.map((row, ri) => (
          <tr key={ri} style={{ borderBottom: ri < rows.length - 1 ? `1px solid ${t.border}` : "none" }}>
            {row.map((cell, ci) => (
              <td key={ci} style={{ padding: "11px 14px", color: t.textSub, fontSize: 13, verticalAlign: "middle" }}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/* ═══ STAT CARD ═══ */
const Stat = ({ label, value, icon, color, t }) => (
  <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 14, padding: "16px 18px", display: "flex", alignItems: "center", gap: 14, boxShadow: t.shadow }}>
    <div style={{ width: 46, height: 46, borderRadius: 12, background: color + "1e", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Icon name={icon} size={22} color={color} />
    </div>
    <div>
      <div style={{ color: t.text, fontWeight: 800, fontSize: 22, lineHeight: 1 }}>{value}</div>
      <div style={{ color: t.textMuted, fontSize: 12, marginTop: 3 }}>{label}</div>
    </div>
  </div>
);

/* ═══ SECTION HEADER ═══ */
const SectionHead = ({ title, sub, action, t }) => (
  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
    <div>
      <h2 style={{ margin: 0, color: t.text, fontWeight: 800, fontSize: 20 }}>{title}</h2>
      {sub && <p style={{ margin: "3px 0 0", color: t.textMuted, fontSize: 13 }}>{sub}</p>}
    </div>
    {action}
  </div>
);

const Btn = ({ onClick, children, color, ghost, size = "md", t, icon, disabled }) => {
  const c = color || t.accent;
  const pad = size === "sm" ? "7px 14px" : "10px 18px";
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ display: "inline-flex", alignItems: "center", gap: 7, background: ghost ? "transparent" : c, color: ghost ? c : "#fff", border: `1.5px solid ${c}`, borderRadius: 10, padding: pad, cursor: disabled ? "not-allowed" : "pointer", fontWeight: 700, fontSize: size === "sm" ? 12 : 14, opacity: disabled ? 0.5 : 1, fontFamily: "inherit", transition: "opacity .15s, filter .15s", whiteSpace: "nowrap" }}>
      {icon && <Icon name={icon} size={size === "sm" ? 14 : 16} />}{children}
    </button>
  );
};

/* ═══════════════════════════════════════════════════════════════
   MODULE PAGES
═══════════════════════════════════════════════════════════════ */

/* ── DASHBOARD ── */
function Dashboard({ state, role, t }) {
  const stats = [
    { label: "Patients", value: state.patients.length, icon: "users", color: t.accent },
    { label: "Doctors", value: state.doctors.length, icon: "stethoscope", color: t.green },
    { label: "Appointments", value: state.appointments.length, icon: "calendar", color: t.purple },
    { label: "Ambulances", value: state.ambulances.length, icon: "ambulance", color: t.red },
    { label: "Blood Donors", value: state.bloodDonors.length, icon: "heart", color: "#e11d48" },
    { label: "Organ Donors", value: state.organDonors.length, icon: "organ", color: t.orange },
    { label: "Medicines", value: state.medicines.length, icon: "pill", color: t.amber },
    { label: "Bills", value: state.bills.length, icon: "bill", color: t.textSub },
  ];
  const recentAppts = state.appointments.slice(-5).reverse();
  const availAmb = state.ambulances.filter(a => a.status === "Available").length;
  return (
    <div>
      <SectionHead title={`Welcome back, ${role} 👋`} sub={`GSR Hospital Management — ${new Date().toDateString()}`} t={t} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 12, marginBottom: 24 }}>
        {stats.map(s => <Stat key={s.label} {...s} t={t} />)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 14, padding: 18 }}>
          <h3 style={{ margin: "0 0 14px", color: t.text, fontSize: 15, fontWeight: 700 }}>Recent Appointments</h3>
          {recentAppts.map(a => {
            const p = state.patients.find(x => x.id === a.patientId);
            const d = state.doctors.find(x => x.id === a.doctorId);
            return (
              <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: `1px solid ${t.border}` }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: t.accent + "1e", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icon name="user" size={18} color={t.accent} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: t.text, fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p?.name || "Unknown"}</div>
                  <div style={{ color: t.textMuted, fontSize: 11 }}>{d?.name || "—"} · {a.date}</div>
                </div>
                <Badge label={a.status} type={a.status === "Confirmed" ? "green" : a.status === "Pending" ? "amber" : "red"} t={t} />
              </div>
            );
          })}
        </div>
        <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 14, padding: 18 }}>
          <h3 style={{ margin: "0 0 14px", color: t.text, fontSize: 15, fontWeight: 700 }}>Ambulance Fleet</h3>
          {state.ambulances.map(a => (
            <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: `1px solid ${t.border}` }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: (a.status === "Available" ? t.green : a.status === "On-Duty" ? t.amber : t.red) + "1e", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Icon name="ambulance" size={18} color={a.status === "Available" ? t.green : a.status === "On-Duty" ? t.amber : t.red} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ color: t.text, fontSize: 13, fontWeight: 600 }}>{a.vehicleNo}</div>
                <div style={{ color: t.textMuted, fontSize: 11 }}>{a.location}</div>
              </div>
              <Badge label={a.status} type={a.status === "Available" ? "green" : a.status === "On-Duty" ? "amber" : "red"} t={t} />
            </div>
          ))}
          <div style={{ marginTop: 12, padding: "10px 14px", background: t.green + "12", borderRadius: 10, color: t.green, fontWeight: 700, fontSize: 14 }}>
            {availAmb} / {state.ambulances.length} Available
          </div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
        {[
          { label: "Blood: O+ Units", val: "62", color: "#e11d48" },
          { label: "Blood: A+ Units", val: "44", color: "#e11d48" },
          { label: "Unpaid Bills", val: state.bills.filter(b => b.status === "Unpaid").length, color: t.amber },
          { label: "Pending Food Orders", val: state.foodOrders.filter(o => o.status === "Pending").length, color: t.orange },
        ].map(c => (
          <div key={c.label} style={{ background: t.card, border: `1px solid ${c.color}33`, borderRadius: 12, padding: "14px 16px" }}>
            <div style={{ color: c.color, fontWeight: 800, fontSize: 26 }}>{c.val}</div>
            <div style={{ color: t.textMuted, fontSize: 12, marginTop: 2 }}>{c.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── PATIENTS ── */
function Patients({ state, dispatch, role, t }) {
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [editModal, setEditModal] = useState(null);   // holds patient object to edit
  const [credsModal, setCredsModal] = useState(null); // shows credentials after register
  const [idError, setIdError] = useState("");

  const INIT_F = { id: "", name: "", age: "", gender: "Male", phone: "", address: "", blood: "A+", pass: "" };
  const [f, setF] = useState(INIT_F);
  const [ef, setEf] = useState({ pass: "", confirmPass: "" }); // edit: only change password

  const list = state.patients.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) || String(p.id).includes(search)
  );

  const validateId = (id) => {
    if (!id) return "Patient ID is required.";
    if (!/^\d+$/.test(id)) return "ID must be numeric.";
    if (state.patients.find(p => p.id === +id)) return `ID ${id} is already taken.`;
    return "";
  };

  const submit = () => {
    const err = validateId(f.id);
    if (err) { setIdError(err); return; }
    if (!f.name || !f.phone) return;
    if (!f.pass) { setIdError("Password is required."); return; }
    const newPatient = { ...f, id: +f.id, age: +f.age };
    dispatch({ type: "ADD_PATIENT", p: newPatient });
    setModal(false);
    setCredsModal(newPatient); // show credential card
    setF(INIT_F); setIdError("");
  };

  const saveEdit = () => {
    if (!ef.pass) return;
    if (ef.pass !== ef.confirmPass) { return; }
    dispatch({ type: "UPD_PATIENT", id: editModal.id, upd: { pass: ef.pass } });
    setEditModal(null); setEf({ pass: "", confirmPass: "" });
  };

  return (
    <div>
      <SectionHead title="Patient Management" sub={`${list.length} patients`} t={t}
        action={role !== "Patient" && <Btn onClick={() => { setModal(true); setIdError(""); }} icon="plus" t={t}>Add Patient</Btn>} />

      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, background: t.input, border: `1.5px solid ${t.inputBorder}`, borderRadius: 10, padding: "8px 14px" }}>
          <Icon name="search" size={16} color={t.textMuted} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or ID…"
            style={{ background: "none", border: "none", outline: "none", color: t.text, fontSize: 14, flex: 1, fontFamily: "inherit" }} />
        </div>
      </div>

      <Table t={t}
        cols={["ID", "Name", "Age", "Gender", "Blood", "Phone", "Address", "Registered",
          ...(role === "Admin" ? ["Actions"] : [])]}
        rows={list.map(p => [
          <span style={{ color: t.accent, fontWeight: 700 }}>#{p.id}</span>,
          <span style={{ color: t.text, fontWeight: 600 }}>{p.name}</span>,
          p.age, p.gender,
          <Badge label={p.blood} type="red" t={t} />,
          p.phone, p.address, p.reg,
          ...(role === "Admin" ? [
            <div style={{ display: "flex", gap: 4 }}>
              <Btn size="sm" ghost color={t.purple} t={t} icon="shield" onClick={() => setCredsModal(p)}>ID</Btn>
              <Btn size="sm" ghost color={t.accent} t={t} icon="edit" onClick={() => { setEditModal(p); setEf({ pass: "", confirmPass: "" }); }}>Edit</Btn>
              <Btn size="sm" ghost color={t.red} t={t} icon="trash" onClick={() => dispatch({ type: "DEL_PATIENT", id: p.id })} />
            </div>
          ] : []),
        ])}
      />

      {/* ── Register Patient Modal ── */}
      <Modal open={modal} onClose={() => { setModal(false); setIdError(""); }} title="Register New Patient" t={t}>
        {/* ID + Password row — custom */}
        <div style={{ background: t.accent + "0e", border: `1px solid ${t.accent}33`, borderRadius: 10, padding: "12px 14px", marginBottom: 14 }}>
          <div style={{ color: t.accent, fontSize: 12, fontWeight: 700, marginBottom: 10 }}>🔐 Login Credentials (set by admin)</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div>
              <Field label="Patient Login ID" value={f.id} onChange={v => { setF({ ...f, id: v }); setIdError(""); }} required t={t} placeholder="e.g. 2050" />
              {idError && <div style={{ color: t.red, fontSize: 11, marginTop: -8, marginBottom: 8 }}>{idError}</div>}
            </div>
            <Field label="Password" type="password" value={f.pass} onChange={v => setF({ ...f, pass: v })} required t={t} placeholder="Set a password" />
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <div style={{ gridColumn: "1 / -1" }}><Field label="Full Name" value={f.name} onChange={v => setF({ ...f, name: v })} required t={t} /></div>
          <Field label="Age" type="number" value={f.age} onChange={v => setF({ ...f, age: v })} t={t} />
          <Field label="Gender" value={f.gender} onChange={v => setF({ ...f, gender: v })} options={["Male", "Female", "Other"]} t={t} />
          <Field label="Phone" value={f.phone} onChange={v => setF({ ...f, phone: v })} required t={t} />
          <Field label="Blood Group" value={f.blood} onChange={v => setF({ ...f, blood: v })} options={["A+","A-","B+","B-","O+","O-","AB+","AB-"]} t={t} />
          <div style={{ gridColumn: "1 / -1" }}><Field label="Address" value={f.address} onChange={v => setF({ ...f, address: v })} t={t} /></div>
        </div>
        <Btn onClick={submit} t={t} icon="check">Register Patient</Btn>
      </Modal>

      {/* ── Credentials Card Modal ── */}
      <Modal open={!!credsModal} onClose={() => setCredsModal(null)} title="Patient Credentials" t={t}>
        {credsModal && (
          <div>
            <div style={{ background: `linear-gradient(135deg, ${t.purple}12, ${t.accent}0a)`, border: `1px solid ${t.purple}33`, borderRadius: 12, padding: 18, marginBottom: 14 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
                <div style={{ width: 52, height: 52, borderRadius: 14, background: `linear-gradient(135deg, ${t.accent}, ${t.purple})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="user" size={26} color="#fff" />
                </div>
                <div>
                  <div style={{ color: t.text, fontWeight: 800, fontSize: 17 }}>{credsModal.name}</div>
                  <div style={{ color: t.textMuted, fontSize: 12 }}>Age {credsModal.age} · {credsModal.blood} · {credsModal.gender}</div>
                </div>
              </div>
              {[
                ["Login ID (Patient ID)", String(credsModal.id), t.accent],
                ["Password", credsModal.pass || "—", t.purple],
                ["Phone", credsModal.phone, t.textSub],
                ["Address", credsModal.address, t.textSub],
              ].map(([label, val, color]) => (
                <div key={label} style={{ background: t.bg, borderRadius: 8, padding: "10px 14px", border: `1px solid ${t.border}`, marginBottom: 8 }}>
                  <div style={{ color: t.textMuted, fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 3 }}>{label}</div>
                  <div style={{ color, fontSize: 15, fontWeight: 700, fontFamily: "monospace" }}>{val}</div>
                </div>
              ))}
            </div>
            <div style={{ background: t.amber + "15", border: `1px solid ${t.amber}33`, borderRadius: 8, padding: "10px 14px", color: t.amber, fontSize: 12, fontWeight: 600 }}>
              ⚠️ Share these credentials with the patient securely. Password is stored as-is.
            </div>
          </div>
        )}
      </Modal>

      {/* ── Edit Patient Modal (change password) ── */}
      <Modal open={!!editModal} onClose={() => setEditModal(null)} title={`Edit Patient — #${editModal?.id}`} t={t}>
        {editModal && (
          <div>
            <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 10, padding: "12px 14px", marginBottom: 14 }}>
              <div style={{ color: t.text, fontWeight: 700, fontSize: 15 }}>{editModal.name}</div>
              <div style={{ color: t.textMuted, fontSize: 12 }}>ID: #{editModal.id} · {editModal.phone}</div>
            </div>
            <div style={{ color: t.textSub, fontSize: 12, marginBottom: 12 }}>Change login password for this patient:</div>
            <Field label="New Password" type="password" value={ef.pass} onChange={v => setEf({ ...ef, pass: v })} required t={t} />
            <Field label="Confirm Password" type="password" value={ef.confirmPass} onChange={v => setEf({ ...ef, confirmPass: v })} required t={t} />
            {ef.pass && ef.confirmPass && ef.pass !== ef.confirmPass && (
              <div style={{ color: t.red, fontSize: 12, marginBottom: 10 }}>Passwords do not match.</div>
            )}
            <Btn onClick={saveEdit} t={t} icon="check" disabled={!ef.pass || ef.pass !== ef.confirmPass}>Save Password</Btn>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ── STAFF ── */
function StaffPage({ state, dispatch, t }) {
  const [modal, setModal] = useState(false);
  const [f, setF] = useState({ name: "", role: "Nurse", dept: "", phone: "", shift: "Morning", pass: "" });
  const submit = () => {
    if (!f.name || !f.phone) return;
    dispatch({ type: "ADD_STAFF", p: f });
    setModal(false); setF({ name: "", role: "Nurse", dept: "", phone: "", shift: "Morning", pass: "" });
  };
  return (
    <div>
      <SectionHead title="Staff Management" sub={`${state.staff.length} staff members`} t={t}
        action={<Btn onClick={() => setModal(true)} icon="plus" t={t}>Add Staff</Btn>} />
      <Table t={t} cols={["ID", "Name", "Role", "Department", "Phone", "Shift", "Action"]}
        rows={state.staff.map(s => [
          <span style={{ color: t.accent, fontWeight: 700 }}>#{s.id}</span>,
          <span style={{ color: t.text, fontWeight: 600 }}>{s.name}</span>,
          <Badge label={s.role} type="purple" t={t} />, s.dept, s.phone,
          <Badge label={s.shift} type="blue" t={t} />,
          <Btn size="sm" ghost color={t.red} t={t} icon="trash" onClick={() => dispatch({ type: "DEL_STAFF", id: s.id })}>Del</Btn>,
        ])}
      />
      <Modal open={modal} onClose={() => setModal(false)} title="Add Staff Member" t={t}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <div style={{ gridColumn: "1/-1" }}><Field label="Full Name" value={f.name} onChange={v => setF({ ...f, name: v })} required t={t} /></div>
          <Field label="Role" value={f.role} onChange={v => setF({ ...f, role: v })} options={["Doctor","Nurse","Lab Tech","Pharmacist","Admin Staff","Support"]} t={t} />
          <Field label="Department" value={f.dept} onChange={v => setF({ ...f, dept: v })} t={t} />
          <Field label="Phone" value={f.phone} onChange={v => setF({ ...f, phone: v })} required t={t} />
          <Field label="Shift" value={f.shift} onChange={v => setF({ ...f, shift: v })} options={["Morning","Evening","Night"]} t={t} />
          <div style={{ gridColumn: "1/-1" }}><Field label="Password" type="password" value={f.pass} onChange={v => setF({ ...f, pass: v })} required t={t} /></div>
        </div>
        <Btn onClick={submit} t={t} icon="check">Add Staff</Btn>
      </Modal>
    </div>
  );
}

/* ── DOCTORS ── */
function Doctors({ state, dispatch, role, doctorId, t }) {
  const [modal, setModal] = useState(false);
  const [showCreds, setShowCreds] = useState(null);
  const [editModal, setEditModal] = useState(null);
  const [idError, setIdError] = useState("");

  const INIT_F = { id: "", name: "", spec: "", phone: "", schedule: "", pass: "" };
  const [f, setF] = useState(INIT_F);
  const [ef, setEf] = useState({ pass: "", confirmPass: "" });

  const validateId = (id) => {
    if (!id) return "Doctor ID is required.";
    if (!/^\d+$/.test(id)) return "ID must be numeric.";
    if (state.doctors.find(d => d.id === +id)) return `ID ${id} is already taken.`;
    return "";
  };

  const submit = () => {
    const err = validateId(f.id);
    if (err) { setIdError(err); return; }
    if (!f.name) { setIdError("Name is required."); return; }
    if (!f.pass) { setIdError("Password is required."); return; }
    dispatch({ type: "ADD_DOCTOR", p: { ...f, id: +f.id } });
    setModal(false); setF(INIT_F); setIdError("");
    setShowCreds({ ...f, id: +f.id });
  };

  const saveEdit = () => {
    if (!ef.pass || ef.pass !== ef.confirmPass) return;
    dispatch({ type: "UPD_DOCTOR", id: editModal.id, upd: { pass: ef.pass } });
    setEditModal(null); setEf({ pass: "", confirmPass: "" });
  };

  return (
    <div>
      <SectionHead title="Doctors" sub={`${state.doctors.length} doctors`} t={t}
        action={role === "Admin" && <Btn onClick={() => { setModal(true); setIdError(""); }} icon="plus" t={t}>Add Doctor</Btn>} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))", gap: 14 }}>
        {state.doctors.map(d => (
          <div key={d.id} style={{ background: t.card, border: `1px solid ${d.available ? t.green + "44" : t.border}`, borderRadius: 14, padding: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: t.green + "1e", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="stethoscope" size={22} color={t.green} />
              </div>
              <Badge label={d.available ? "Available" : "Unavailable"} type={d.available ? "green" : "red"} t={t} />
            </div>
            <div style={{ color: t.text, fontWeight: 700, fontSize: 15, marginBottom: 2 }}>{d.name}</div>
            <div style={{ color: t.accent, fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{d.spec}</div>
            <div style={{ color: t.textMuted, fontSize: 12, marginBottom: 2 }}>📞 {d.phone}</div>
            <div style={{ color: t.textMuted, fontSize: 12, marginBottom: 10 }}>🕐 {d.schedule}</div>
            <div style={{ background: t.accent + "12", border: `1px solid ${t.accent}33`, borderRadius: 8, padding: "5px 10px", marginBottom: 12, display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Icon name="shield" size={12} color={t.accent} />
              <span style={{ color: t.accent, fontSize: 11, fontWeight: 700 }}>Doctor ID: #{d.id}</span>
            </div>
            {role === "Admin" && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <Btn size="sm" ghost color={d.available ? t.red : t.green} t={t}
                  onClick={() => dispatch({ type: "TOGGLE_DOCTOR", id: d.id })}>
                  {d.available ? "Unavailable" : "Available"}
                </Btn>
                <Btn size="sm" ghost color={t.purple} t={t} icon="shield" onClick={() => setShowCreds(d)}>Creds</Btn>
                <Btn size="sm" ghost color={t.accent} t={t} icon="edit" onClick={() => { setEditModal(d); setEf({ pass: "", confirmPass: "" }); }}>Edit</Btn>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ── Add Doctor Modal ── */}
      <Modal open={modal} onClose={() => { setModal(false); setIdError(""); }} title="Add Doctor" t={t}>
        <div style={{ background: t.green + "0e", border: `1px solid ${t.green}33`, borderRadius: 10, padding: "12px 14px", marginBottom: 14 }}>
          <div style={{ color: t.green, fontSize: 12, fontWeight: 700, marginBottom: 10 }}>🔐 Login Credentials (set by admin)</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div>
              <Field label="Doctor ID" value={f.id} onChange={v => { setF({ ...f, id: v }); setIdError(""); }} required t={t} placeholder="e.g. 401" />
              {idError && <div style={{ color: t.red, fontSize: 11, marginTop: -8, marginBottom: 8 }}>{idError}</div>}
            </div>
            <Field label="Password" type="password" value={f.pass} onChange={v => setF({ ...f, pass: v })} required t={t} placeholder="Set a password" />
          </div>
        </div>
        <Field label="Full Name" value={f.name} onChange={v => setF({ ...f, name: v })} required t={t} />
        <Field label="Specialization" value={f.spec} onChange={v => setF({ ...f, spec: v })} t={t} />
        <Field label="Phone" value={f.phone} onChange={v => setF({ ...f, phone: v })} t={t} />
        <Field label="Schedule (e.g. Mon-Fri 09-17)" value={f.schedule} onChange={v => setF({ ...f, schedule: v })} t={t} />
        <Btn onClick={submit} t={t} icon="check">Add Doctor</Btn>
      </Modal>

      {/* ── Credentials Card Modal ── */}
      <Modal open={!!showCreds} onClose={() => setShowCreds(null)} title="Doctor Login Credentials" t={t}>
        {showCreds && (
          <div>
            <div style={{ background: `linear-gradient(135deg, ${t.green}12, ${t.accent}0a)`, border: `1px solid ${t.green}33`, borderRadius: 12, padding: 18, marginBottom: 14 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
                <div style={{ width: 52, height: 52, borderRadius: 14, background: `linear-gradient(135deg, ${t.green}, ${t.accent})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="stethoscope" size={26} color="#fff" />
                </div>
                <div>
                  <div style={{ color: t.text, fontWeight: 800, fontSize: 17 }}>{showCreds.name}</div>
                  <div style={{ color: t.green, fontSize: 13, fontWeight: 600 }}>{showCreds.spec}</div>
                </div>
              </div>
              {[
                ["Doctor ID (Login Username)", String(showCreds.id), t.accent],
                ["Login Password", showCreds.pass || "—", t.purple],
                ["Phone", showCreds.phone, t.textSub],
                ["Schedule", showCreds.schedule, t.textSub],
              ].map(([label, val, color]) => (
                <div key={label} style={{ background: t.bg, borderRadius: 8, padding: "10px 14px", border: `1px solid ${t.border}`, marginBottom: 8 }}>
                  <div style={{ color: t.textMuted, fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 3 }}>{label}</div>
                  <div style={{ color, fontSize: 15, fontWeight: 700, fontFamily: "monospace" }}>{val}</div>
                </div>
              ))}
            </div>
            <div style={{ background: t.amber + "15", border: `1px solid ${t.amber}33`, borderRadius: 8, padding: "10px 14px", color: t.amber, fontSize: 12, fontWeight: 600 }}>
              ⚠️ Share these credentials with the doctor securely.
            </div>
          </div>
        )}
      </Modal>

      {/* ── Edit Doctor Password Modal ── */}
      <Modal open={!!editModal} onClose={() => setEditModal(null)} title={`Edit Doctor — #${editModal?.id}`} t={t}>
        {editModal && (
          <div>
            <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 10, padding: "12px 14px", marginBottom: 14 }}>
              <div style={{ color: t.text, fontWeight: 700, fontSize: 15 }}>{editModal.name}</div>
              <div style={{ color: t.textMuted, fontSize: 12 }}>ID: #{editModal.id} · {editModal.spec}</div>
            </div>
            <div style={{ color: t.textSub, fontSize: 12, marginBottom: 12 }}>Change login password for this doctor:</div>
            <Field label="New Password" type="password" value={ef.pass} onChange={v => setEf({ ...ef, pass: v })} required t={t} />
            <Field label="Confirm Password" type="password" value={ef.confirmPass} onChange={v => setEf({ ...ef, confirmPass: v })} required t={t} />
            {ef.pass && ef.confirmPass && ef.pass !== ef.confirmPass && (
              <div style={{ color: t.red, fontSize: 12, marginBottom: 10 }}>Passwords do not match.</div>
            )}
            <Btn onClick={saveEdit} t={t} icon="check" disabled={!ef.pass || ef.pass !== ef.confirmPass}>Save Password</Btn>
          </div>
        )}
      </Modal>
    </div>
  );
}
/* ── APPOINTMENTS ── */
function Appointments({ state, dispatch, role, loggedId, doctorId, t }) {
  const [modal, setModal] = useState(false);
  const [f, setF] = useState({ patientId: "", doctorId: "", date: today(), time: "09:00", reason: "", priority: "Normal" });
  const [filterPriority, setFilterPriority] = useState("All");
  const [now_, setNow_] = useState(new Date());

  // Tick every 30s — drives countdown labels + auto-escalation
  useEffect(() => {
    const id = setInterval(() => setNow_(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const PRIORITIES = ["Emergency", "Urgent", "Normal", "Routine"];
  const PRIORITY_COLORS = { Emergency: "red", Urgent: "amber", Normal: "blue", Routine: "green" };
  const PRIORITY_ICONS  = { Emergency: "🚨", Urgent: "⚠️", Normal: "📅", Routine: "✅" };
  const PRIORITY_ORDER  = { Emergency: 0, Urgent: 1, Normal: 2, Routine: 3 };

  const apptDate = a => { try { return new Date(`${a.date}T${a.time || "00:00"}`); } catch { return null; } };
  const minsUntil = a => { const d = apptDate(a); if (!d) return null; return Math.round((d - now_) / 60000); };

  // Auto-escalate: if appointment is overdue → Emergency; <15 min → bump one level
  const effectivePriority = a => {
    if (a.status === "Completed" || a.status === "Cancelled") return a.priority || "Normal";
    const mins = minsUntil(a);
    if (mins === null) return a.priority || "Normal";
    const base = a.priority || "Normal";
    if (mins <= 0)  return "Emergency";
    if (mins <= 15) {
      if (base === "Routine") return "Normal";
      if (base === "Normal")  return "Urgent";
      return base;
    }
    return base;
  };

  const countdownLabel = a => {
    if (a.status === "Completed") return <span style={{ color: t.green, fontSize: 11, fontWeight: 700 }}>✓ Done</span>;
    if (a.status === "Cancelled") return <span style={{ color: t.textMuted, fontSize: 11 }}>—</span>;
    const mins = minsUntil(a);
    if (mins === null) return null;
    if (mins < 0)  return <span style={{ color: t.red,   fontSize: 11, fontWeight: 800 }}>⏰ {Math.abs(mins)}m overdue</span>;
    if (mins === 0) return <span style={{ color: t.red,   fontSize: 11, fontWeight: 800 }}>🔴 NOW</span>;
    if (mins < 60)  return <span style={{ color: t.amber, fontSize: 11, fontWeight: 700 }}>⏳ {mins}m</span>;
    const hrs = Math.floor(mins / 60), rem = mins % 60;
    if (hrs < 24)   return <span style={{ color: t.textSub, fontSize: 11 }}>🕐 {hrs}h {rem}m</span>;
    return <span style={{ color: t.textMuted, fontSize: 11 }}>📆 {Math.floor(hrs / 24)}d</span>;
  };

  const list = role === "Patient"
    ? state.appointments.filter(a => a.patientId === loggedId)
    : role === "Doctor"
    ? state.appointments.filter(a => a.doctorId === doctorId)
    : state.appointments;

  const filtered = filterPriority === "All" ? list : list.filter(a => effectivePriority(a) === filterPriority);

  const sorted = [...filtered].sort((a, b) => {
    const aActive = a.status !== "Completed" && a.status !== "Cancelled";
    const bActive = b.status !== "Completed" && b.status !== "Cancelled";
    if (aActive !== bActive) return aActive ? -1 : 1;
    const pDiff = (PRIORITY_ORDER[effectivePriority(a)] ?? 2) - (PRIORITY_ORDER[effectivePriority(b)] ?? 2);
    if (pDiff !== 0) return pDiff;
    return (apptDate(a)?.getTime() ?? 0) - (apptDate(b)?.getTime() ?? 0);
  });

  const active = list.filter(a => a.status !== "Completed" && a.status !== "Cancelled");
  const emergencyCount = active.filter(a => effectivePriority(a) === "Emergency").length;
  const overdueCount   = active.filter(a => { const m = minsUntil(a); return m !== null && m < 0; }).length;
  const upcomingCount  = active.filter(a => { const m = minsUntil(a); return m !== null && m >= 0 && m <= 60; }).length;

  const submit = () => {
    const pid = role === "Patient" ? loggedId : +f.patientId;
    if (!pid || !f.doctorId) return;
    dispatch({ type: "ADD_APPT", p: { patientId: pid, doctorId: +f.doctorId, date: f.date, time: f.time, reason: f.reason, priority: f.priority } });
    setModal(false); setF({ patientId: "", doctorId: "", date: today(), time: "09:00", reason: "", priority: "Normal" });
  };
  const statColor = s => s === "Confirmed" ? "green" : s === "Completed" ? "blue" : s === "Cancelled" ? "red" : "amber";
  const canDelete = role === "Admin" || role === "Doctor";
  const canChangeStatus = role === "Admin" || role === "Doctor";

  return (
    <div>
      <SectionHead title="Appointments" sub="Real-time priority queue" t={t}
        action={<Btn onClick={() => setModal(true)} icon="plus" t={t}>Book Appointment</Btn>} />

      {/* Live stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(148px, 1fr))", gap: 10, marginBottom: 16 }}>
        {[
          { label: "🚨 Emergency",    val: emergencyCount,   color: t.red,   glow: emergencyCount > 0 },
          { label: "⏰ Overdue",       val: overdueCount,     color: t.red,   glow: overdueCount > 0 },
          { label: "⏳ Next 60 min",  val: upcomingCount,    color: t.amber, glow: upcomingCount > 0 },
          { label: "📋 Active",        val: active.length,    color: t.accent,glow: false },
        ].map(s => (
          <div key={s.label} style={{ background: s.glow ? s.color + "18" : t.card, border: `1px solid ${s.glow ? s.color + "66" : t.border}`, borderRadius: 12, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, boxShadow: s.glow ? `0 0 12px ${s.color}22` : "none" }}>
            <div style={{ color: s.color, fontWeight: 900, fontSize: 24, lineHeight: 1 }}>{s.val}</div>
            <div style={{ color: s.glow ? s.color : t.textMuted, fontSize: 11, fontWeight: 600, lineHeight: 1.3 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Live clock indicator */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: t.green, boxShadow: `0 0 8px ${t.green}99` }} />
        <span style={{ color: t.textMuted, fontSize: 12 }}>Live · {now_.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })} · auto-escalates overdue &amp; &lt;15 min appointments</span>
      </div>

      {/* Priority filter */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {["All", ...PRIORITIES].map(p => (
          <button key={p} onClick={() => setFilterPriority(p)}
            style={{ background: filterPriority === p ? t.accent : t.card, color: filterPriority === p ? "#fff" : t.textMuted, border: `1.5px solid ${filterPriority === p ? t.accent : t.border}`, borderRadius: 20, padding: "5px 14px", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit", display: "flex", alignItems: "center", gap: 5 }}>
            {p !== "All" && PRIORITY_ICONS[p]} {p}
            {p !== "All" && <span style={{ background: filterPriority === p ? "#ffffff30" : t.bg, borderRadius: 10, padding: "1px 6px", fontSize: 10 }}>{list.filter(a => effectivePriority(a) === p).length}</span>}
          </button>
        ))}
      </div>

      <div style={{ overflowX: "auto", borderRadius: 12, border: `1px solid ${t.border}` }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}>
          <thead>
            <tr style={{ background: t.bg }}>
              {["Priority", "ID", "Patient", "Doctor", "Date & Time", "Countdown", "Reason", "Status", "Actions"].map((c, i) => (
                <th key={i} style={{ padding: "11px 14px", textAlign: "left", color: t.textMuted, fontSize: 11, fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", whiteSpace: "nowrap", borderBottom: `1px solid ${t.border}` }}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr><td colSpan={9} style={{ padding: 28, textAlign: "center", color: t.textMuted, fontSize: 14 }}>No appointments found</td></tr>
            ) : sorted.map((a, ri) => {
              const pat = state.patients.find(x => x.id === a.patientId);
              const doc = state.doctors.find(x => x.id === a.doctorId);
              const ep  = effectivePriority(a);
              const escalated = ep !== (a.priority || "Normal") && a.status !== "Completed" && a.status !== "Cancelled";
              const isOverdue = (() => { const m = minsUntil(a); return m !== null && m < 0; })();
              const rowBg = ep === "Emergency" && a.status !== "Completed" && a.status !== "Cancelled"
                ? t.red + "0a" : isOverdue ? t.amber + "06" : "transparent";
              return (
                <tr key={a.id} style={{ borderBottom: ri < sorted.length - 1 ? `1px solid ${t.border}` : "none", background: rowBg }}>
                  <td style={{ padding: "11px 14px", verticalAlign: "middle" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <span style={{ fontSize: 15 }}>{PRIORITY_ICONS[ep]}</span>
                      <Badge label={ep} type={PRIORITY_COLORS[ep]} t={t} />
                      {escalated && <span style={{ color: t.amber, fontSize: 9, fontWeight: 800, background: t.amber + "22", border: `1px solid ${t.amber}44`, borderRadius: 5, padding: "1px 4px" }}>AUTO↑</span>}
                    </div>
                  </td>
                  <td style={{ padding: "11px 14px", color: t.accent, fontWeight: 700, fontSize: 13 }}>#{a.id}</td>
                  <td style={{ padding: "11px 14px", color: t.text, fontWeight: 600, fontSize: 13, whiteSpace: "nowrap" }}>{pat?.name || `#${a.patientId}`}</td>
                  <td style={{ padding: "11px 14px", color: t.textSub, fontSize: 13, whiteSpace: "nowrap" }}>{doc?.name || `#${a.doctorId}`}</td>
                  <td style={{ padding: "11px 14px", fontSize: 13, whiteSpace: "nowrap" }}>
                    <span style={{ color: t.text, fontWeight: 600 }}>{a.date}</span>
                    <span style={{ color: t.textMuted, marginLeft: 5 }}>{a.time}</span>
                  </td>
                  <td style={{ padding: "11px 14px", whiteSpace: "nowrap" }}>{countdownLabel(a)}</td>
                  <td style={{ padding: "11px 14px", color: t.textSub, fontSize: 13, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.reason}</td>
                  <td style={{ padding: "11px 14px" }}><Badge label={a.status} type={statColor(a.status)} t={t} /></td>
                  <td style={{ padding: "11px 14px" }}>
                    <div style={{ display: "flex", gap: 4, flexWrap: "nowrap" }}>
                      {canChangeStatus && ["Confirmed","Completed","Cancelled"].map(s => (
                        <Btn key={s} size="sm" ghost color={s === "Confirmed" ? t.green : s === "Completed" ? t.accent : t.red} t={t}
                          onClick={() => dispatch({ type: "UPD_APPT", id: a.id, status: s })}>
                          {s[0]}
                        </Btn>
                      ))}
                      {canDelete && <Btn size="sm" ghost color={t.red} t={t} icon="trash" onClick={() => dispatch({ type: "DEL_APPT", id: a.id })} />}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title="Book Appointment" t={t}>
        <div style={{ marginBottom: 14 }}>
          <label style={{ display: "block", color: t.textSub, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Priority Level <span style={{ color: t.red }}>*</span></label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {PRIORITIES.map(p => (
              <button key={p} onClick={() => setF({ ...f, priority: p })}
                style={{ background: f.priority === p ? t.badge[PRIORITY_COLORS[p]][0] : t.input, color: f.priority === p ? t.badge[PRIORITY_COLORS[p]][1] : t.textMuted, border: `1.5px solid ${f.priority === p ? t.badge[PRIORITY_COLORS[p]][1] : t.inputBorder}`, borderRadius: 10, padding: "10px 8px", cursor: "pointer", fontWeight: 700, fontSize: 13, fontFamily: "inherit", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                {PRIORITY_ICONS[p]} {p}
              </button>
            ))}
          </div>
        </div>
        {role !== "Patient" && (
          <Field label="Patient" value={f.patientId} onChange={v => setF({ ...f, patientId: v })}
            options={state.patients.map(p => ({ v: p.id, l: `#${p.id} — ${p.name}` }))} required t={t} />
        )}
        <Field label="Doctor" value={f.doctorId} onChange={v => setF({ ...f, doctorId: v })}
          options={state.doctors.filter(d => d.available).map(d => ({ v: d.id, l: `${d.name} (${d.spec})` }))} required t={t} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Field label="Date" type="date" value={f.date} onChange={v => setF({ ...f, date: v })} t={t} />
          <Field label="Time" type="time" value={f.time} onChange={v => setF({ ...f, time: v })} t={t} />
        </div>
        <Field label="Reason" value={f.reason} onChange={v => setF({ ...f, reason: v })} t={t} />
        <Btn onClick={submit} t={t} icon="check">Book</Btn>
      </Modal>
    </div>
  );
}


/* ── MEDICAL RECORDS ── */
function MedRecords({ state, dispatch, role, loggedId, doctorId, t }) {
  const [modal, setModal] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);
  const [filter, setFilter] = useState("");
  const [f, setF] = useState({ patientId: "", doctorId: "", diagnosis: "", prescription: "", notes: "" });

  const list = role === "Patient"
    ? state.records.filter(r => r.patientId === loggedId)
    : role === "Doctor"
    ? state.records.filter(r => r.doctorId === doctorId)
    : state.records.filter(r => !filter || String(r.patientId).includes(filter) || (state.patients.find(p => p.id === r.patientId)?.name || "").toLowerCase().includes(filter.toLowerCase()));

  const canAdd = role === "Admin" || role === "Doctor" || role === "Staff";
  const canDelete = role === "Admin";

  const submit = () => {
    if (!f.patientId || !f.diagnosis) return;
    const docId = role === "Doctor" ? doctorId : +f.doctorId;
    dispatch({ type: "ADD_RECORD", p: { patientId: +f.patientId, doctorId: docId, diagnosis: f.diagnosis, prescription: f.prescription, notes: f.notes } });
    setModal(false); setF({ patientId: "", doctorId: "", diagnosis: "", prescription: "", notes: "" });
  };

  return (
    <div>
      <SectionHead title="Medical Records" sub={`${list.length} records`} t={t}
        action={canAdd && <Btn onClick={() => setModal(true)} icon="plus" t={t}>Add Record</Btn>} />

      {role !== "Patient" && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: t.input, border: `1.5px solid ${t.inputBorder}`, borderRadius: 10, padding: "8px 14px", marginBottom: 16 }}>
          <Icon name="search" size={16} color={t.textMuted} />
          <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Filter by Patient ID or Name…" style={{ background: "none", border: "none", outline: "none", color: t.text, fontSize: 14, flex: 1, fontFamily: "inherit" }} />
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {list.map(r => {
          const p = state.patients.find(x => x.id === r.patientId);
          const d = state.doctors.find(x => x.id === r.doctorId);
          return (
            <div key={r.id} style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 14, padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                <div>
                  <span style={{ color: t.text, fontWeight: 700, fontSize: 15 }}>{p?.name || `Patient #${r.patientId}`}</span>
                  <span style={{ color: t.textMuted, fontSize: 12, marginLeft: 10 }}>Record #{r.id} · {r.date}</span>
                  {p && <span style={{ color: t.textMuted, fontSize: 11, marginLeft: 8 }}>· Age {p.age} · {p.blood} · {p.gender}</span>}
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <Badge label={d?.name || `Dr. #${r.doctorId}`} type="green" t={t} />
                  <Btn size="sm" ghost color={t.accent} t={t} icon="file" onClick={() => setViewRecord(r)}>View</Btn>
                  {canDelete && <Btn size="sm" ghost color={t.red} t={t} icon="trash" onClick={() => dispatch({ type: "DEL_RECORD", id: r.id })} />}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
                {[["Diagnosis", r.diagnosis, t.red], ["Prescription", r.prescription, t.green], ["Notes", r.notes, t.textMuted]].map(([l, v, c]) => (
                  <div key={l}>
                    <div style={{ color: t.textMuted, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>{l}</div>
                    <div style={{ color: c, fontSize: 13, marginTop: 3 }}>{v || "—"}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {list.length === 0 && <div style={{ textAlign: "center", color: t.textMuted, padding: 32, fontSize: 14 }}>No records found</div>}
      </div>

      {/* Patient Record Full View Modal */}
      <Modal open={!!viewRecord} onClose={() => setViewRecord(null)} title="Patient Medical Record" t={t} wide>
        {viewRecord && (() => {
          const p = state.patients.find(x => x.id === viewRecord.patientId);
          const d = state.doctors.find(x => x.id === viewRecord.doctorId);
          const allPatientRecords = state.records.filter(r => r.patientId === viewRecord.patientId);
          const allPatientAppts = state.appointments.filter(a => a.patientId === viewRecord.patientId);
          return (
            <div>
              {/* Patient Profile Header */}
              <div style={{ background: `linear-gradient(135deg, ${t.accent}18, ${t.purple}10)`, border: `1px solid ${t.accent}33`, borderRadius: 12, padding: 18, marginBottom: 16 }}>
                <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
                  <div style={{ width: 56, height: 56, borderRadius: 14, background: `linear-gradient(135deg, ${t.accent}, ${t.purple})`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Icon name="user" size={26} color="#fff" />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: t.text, fontWeight: 800, fontSize: 18 }}>{p?.name || `Patient #${viewRecord.patientId}`}</div>
                    <div style={{ color: t.textMuted, fontSize: 12, marginTop: 3 }}>
                      ID: #{p?.id} · Age: {p?.age} · {p?.gender} · Blood: <span style={{ color: t.red, fontWeight: 700 }}>{p?.blood}</span>
                    </div>
                    <div style={{ color: t.textMuted, fontSize: 12 }}>📞 {p?.phone} · 📍 {p?.address}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ color: t.textMuted, fontSize: 11 }}>Registered</div>
                    <div style={{ color: t.text, fontWeight: 700, fontSize: 13 }}>{p?.reg}</div>
                  </div>
                </div>
              </div>

              {/* Current Record */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ color: t.textMuted, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 10 }}>Current Record — {viewRecord.date}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  {[["🩺 Diagnosis", viewRecord.diagnosis, t.red], ["💊 Prescription", viewRecord.prescription, t.green]].map(([l, v, c]) => (
                    <div key={l} style={{ background: t.bg, borderRadius: 10, padding: "12px 14px", border: `1px solid ${t.border}` }}>
                      <div style={{ color: t.textMuted, fontSize: 11, fontWeight: 700, marginBottom: 4 }}>{l}</div>
                      <div style={{ color: c, fontSize: 14, fontWeight: 600 }}>{v || "—"}</div>
                    </div>
                  ))}
                </div>
                {viewRecord.notes && (
                  <div style={{ background: t.bg, borderRadius: 10, padding: "12px 14px", border: `1px solid ${t.border}`, marginTop: 10 }}>
                    <div style={{ color: t.textMuted, fontSize: 11, fontWeight: 700, marginBottom: 4 }}>📝 Notes</div>
                    <div style={{ color: t.textSub, fontSize: 13 }}>{viewRecord.notes}</div>
                  </div>
                )}
                <div style={{ marginTop: 10, color: t.textMuted, fontSize: 12 }}>Attending: <span style={{ color: t.green, fontWeight: 700 }}>{d?.name || `Dr. #${viewRecord.doctorId}`}</span> · {d?.spec}</div>
              </div>

              {/* Record History */}
              {allPatientRecords.length > 1 && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ color: t.textMuted, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Visit History ({allPatientRecords.length} visits)</div>
                  {allPatientRecords.map(r => {
                    const dr = state.doctors.find(x => x.id === r.doctorId);
                    return (
                      <div key={r.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 0", borderBottom: `1px solid ${t.border}` }}>
                        <div style={{ width: 8, height: 8, borderRadius: "50%", background: r.id === viewRecord.id ? t.accent : t.border, marginTop: 5, flexShrink: 0 }} />
                        <div style={{ flex: 1 }}>
                          <div style={{ color: t.text, fontSize: 13, fontWeight: 600 }}>{r.diagnosis}</div>
                          <div style={{ color: t.textMuted, fontSize: 11 }}>{r.date} · {dr?.name}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Appointments summary */}
              {allPatientAppts.length > 0 && (
                <div>
                  <div style={{ color: t.textMuted, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Appointments ({allPatientAppts.length})</div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {allPatientAppts.map(a => {
                      const dr = state.doctors.find(x => x.id === a.doctorId);
                      return (
                        <div key={a.id} style={{ background: t.bg, borderRadius: 8, padding: "8px 12px", border: `1px solid ${t.border}`, fontSize: 12 }}>
                          <div style={{ color: t.text, fontWeight: 600 }}>{a.date} {a.time}</div>
                          <div style={{ color: t.textMuted }}>{dr?.name}</div>
                          <Badge label={a.status} type={a.status === "Confirmed" ? "green" : a.status === "Completed" ? "blue" : "amber"} t={t} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      <Modal open={modal} onClose={() => setModal(false)} title="Add Medical Record" t={t}>
        <Field label="Patient" value={f.patientId} onChange={v => setF({ ...f, patientId: v })}
          options={state.patients.map(p => ({ v: p.id, l: `#${p.id} — ${p.name}` }))} required t={t} />
        {role !== "Doctor" && (
          <Field label="Doctor" value={f.doctorId} onChange={v => setF({ ...f, doctorId: v })}
            options={state.doctors.map(d => ({ v: d.id, l: d.name }))} t={t} />
        )}
        <Field label="Diagnosis" value={f.diagnosis} onChange={v => setF({ ...f, diagnosis: v })} required t={t} />
        <Field label="Prescription" value={f.prescription} onChange={v => setF({ ...f, prescription: v })} t={t} />
        <Field label="Notes" value={f.notes} onChange={v => setF({ ...f, notes: v })} t={t} />
        <Btn onClick={submit} t={t} icon="check">Save Record</Btn>
      </Modal>
    </div>
  );
}

/* ── BILLING ── */
function Billing({ state, dispatch, role, loggedId, t }) {
  const [modal, setModal] = useState(false);
  const [f, setF] = useState({ patientId: "", consult: "", medicine: "", test: "", room: "" });
  const list = role === "Patient" ? state.bills.filter(b => b.patientId === loggedId) : state.bills;
  const submit = () => {
    if (!f.patientId) return;
    const consult = +f.consult || 0, medicine = +f.medicine || 0, test = +f.test || 0, room = +f.room || 0;
    dispatch({ type: "ADD_BILL", p: { patientId: +f.patientId, consult, medicine, test, room, total: consult + medicine + test + room } });
    setModal(false); setF({ patientId: "", consult: "", medicine: "", test: "", room: "" });
  };
  const totalRevenue = state.bills.filter(b => b.status === "Paid").reduce((a, b) => a + b.total, 0);
  return (
    <div>
      <SectionHead title="Billing" sub={`₹${totalRevenue.toLocaleString()} revenue collected`} t={t}
        action={role === "Admin" && <Btn onClick={() => setModal(true)} icon="plus" t={t}>Generate Bill</Btn>} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20 }}>
        {[
          { l: "Total Bills", v: list.length, c: t.accent },
          { l: "Paid", v: list.filter(b => b.status === "Paid").length, c: t.green },
          { l: "Unpaid", v: list.filter(b => b.status === "Unpaid").length, c: t.red },
        ].map(c => (
          <div key={c.l} style={{ background: t.card, border: `1px solid ${c.c}33`, borderRadius: 12, padding: "14px 16px", textAlign: "center" }}>
            <div style={{ color: c.c, fontWeight: 800, fontSize: 26 }}>{c.v}</div>
            <div style={{ color: t.textMuted, fontSize: 12, marginTop: 2 }}>{c.l}</div>
          </div>
        ))}
      </div>
      <Table t={t} cols={["Bill ID", "Patient", "Date", "Consult", "Medicine", "Test", "Room", "Total", "Status", ...(role === "Admin" ? ["Action"] : [])]}
        rows={list.map(b => {
          const p = state.patients.find(x => x.id === b.patientId);
          return [
            <span style={{ color: t.accent, fontWeight: 700 }}>#{b.id}</span>,
            p?.name || `#${b.patientId}`,
            b.date,
            `₹${b.consult}`, `₹${b.medicine}`, `₹${b.test}`, `₹${b.room}`,
            <span style={{ color: t.text, fontWeight: 700 }}>₹{b.total}</span>,
            <Badge label={b.status} type={b.status === "Paid" ? "green" : "amber"} t={t} />,
            ...(role === "Admin" && b.status !== "Paid" ? [<Btn size="sm" color={t.green} t={t} onClick={() => dispatch({ type: "PAY_BILL", id: b.id })}>Mark Paid</Btn>] : [role === "Admin" ? ["—"] : []]),
          ];
        })}
      />
      <Modal open={modal} onClose={() => setModal(false)} title="Generate Bill" t={t}>
        <Field label="Patient" value={f.patientId} onChange={v => setF({ ...f, patientId: v })}
          options={state.patients.map(p => ({ v: p.id, l: `#${p.id} — ${p.name}` }))} required t={t} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Field label="Consultation (₹)" type="number" value={f.consult} onChange={v => setF({ ...f, consult: v })} t={t} />
          <Field label="Medicine (₹)" type="number" value={f.medicine} onChange={v => setF({ ...f, medicine: v })} t={t} />
          <Field label="Tests (₹)" type="number" value={f.test} onChange={v => setF({ ...f, test: v })} t={t} />
          <Field label="Room Charge (₹)" type="number" value={f.room} onChange={v => setF({ ...f, room: v })} t={t} />
        </div>
        <div style={{ background: t.accent + "12", borderRadius: 10, padding: "10px 14px", color: t.accent, fontWeight: 700, marginBottom: 12 }}>
          Total: ₹{(+f.consult || 0) + (+f.medicine || 0) + (+f.test || 0) + (+f.room || 0)}
        </div>
        <Btn onClick={submit} t={t} icon="check">Generate Bill</Btn>
      </Modal>
    </div>
  );
}

/* ── AMBULANCE MAP CANVAS ── */
function AmbMap({ ambulances, t }) {
  const ref = useRef();
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const resize = () => {
      c.width = c.offsetWidth; c.height = 260;
      draw(c.getContext("2d"), c.width, c.height);
    };
    const draw = (ctx, W, H) => {
      ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
      // Grid
      ctx.strokeStyle = t.border; ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      // Roads
      ctx.strokeStyle = t.borderLight + "cc"; ctx.lineWidth = 3;
      [[0.25, 0, 0.25, 1], [0.5, 0, 0.5, 1], [0.75, 0, 0.75, 1],
       [0, 0.33, 1, 0.33], [0, 0.66, 1, 0.66]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(W * x1, H * y1); ctx.lineTo(W * x2, H * y2); ctx.stroke();
      });
      // Hospital marker
      const hx = W * 0.5, hy = H * 0.5;
      ctx.fillStyle = t.accent + "25"; ctx.strokeStyle = t.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(hx - 26, hy - 26, 52, 52, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = t.accent; ctx.font = "bold 22px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("H", hx, hy);
      ctx.fillStyle = t.textMuted; ctx.font = "10px sans-serif"; ctx.fillText("GSR HOSPITAL", hx, hy + 34);
      // Ambulances
      const cols = { "Available": t.green, "On-Duty": t.amber, "Maintenance": t.red };
      const pos = [[0.15, 0.2], [0.72, 0.28], [0.35, 0.75], [0.82, 0.68], [0.1, 0.65]];
      ambulances.forEach((a, i) => {
        if (i >= pos.length) return;
        const [px, py] = pos[i]; const ax = W * px, ay = H * py;
        const color = cols[a.status] || t.textMuted;
        if (a.status === "On-Duty") {
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy);
          ctx.strokeStyle = color + "55"; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.beginPath(); ctx.arc(ax, ay, 16, 0, Math.PI * 2);
        ctx.fillStyle = color + "30"; ctx.fill();
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = color; ctx.font = "bold 9px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(a.vehicleNo.slice(-3), ax, ay);
        ctx.fillStyle = t.textSub; ctx.font = "9px sans-serif";
        ctx.fillText(a.status, ax, ay + 22);
      });
      // Legend
      Object.entries(cols).forEach(([label, color], i) => {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(16 + i * 100, H - 14, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = t.textMuted; ctx.font = "10px sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
        ctx.fillText(label, 26 + i * 100, H - 14);
      });
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    return () => ro.disconnect();
  }, [ambulances, t]);
  return <canvas ref={ref} style={{ width: "100%", height: 260, borderRadius: 12, display: "block" }} />;
}

/* ── AMBULANCE ── */
function Ambulance({ state, dispatch, role, loggedId, requester, t }) {
  const [bookModal, setBookModal] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [bf, setBf] = useState({ ambulanceId: "", pickup: "", dest: "" });
  const [af, setAf] = useState({ vehicleNo: "", driver: "", dPhone: "", location: "" });
  const myBookings = state.ambBookings.filter(b => b.requestedBy === requester);
  const availAmb = state.ambulances.filter(a => a.status === "Available");
  const book = () => {
    if (!bf.ambulanceId || !bf.pickup) return;
    dispatch({ type: "BOOK_AMB", p: { ambulanceId: +bf.ambulanceId, requestedBy: requester, pickup: bf.pickup, dest: bf.dest } });
    setBookModal(false); setBf({ ambulanceId: "", pickup: "", dest: "" });
  };
  const addAmb = () => {
    if (!af.vehicleNo || !af.driver) return;
    dispatch({ type: "ADD_AMB", p: af });
    setAddModal(false); setAf({ vehicleNo: "", driver: "", dPhone: "", location: "" });
  };
  return (
    <div>
      <SectionHead title="Ambulance Management" sub="Live fleet tracking & booking" t={t}
        action={
          <div style={{ display: "flex", gap: 8 }}>
            <Btn onClick={() => setBookModal(true)} color={t.red} t={t} icon="ambulance">Book Ambulance</Btn>
            {role === "Admin" && <Btn onClick={() => setAddModal(true)} ghost t={t} icon="plus">Add</Btn>}
          </div>
        }
      />
      <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 14, padding: 18, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Icon name="loc" size={16} color={t.accent} />
          <span style={{ color: t.text, fontWeight: 700, fontSize: 15 }}>Live Map — Chennai Fleet</span>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: t.green, marginLeft: 8 }} />
          <span style={{ color: t.green, fontSize: 11, fontWeight: 700 }}>LIVE</span>
        </div>
        <AmbMap ambulances={state.ambulances} t={t} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14, marginBottom: 20 }}>
        {state.ambulances.map(a => {
          const color = a.status === "Available" ? t.green : a.status === "On-Duty" ? t.amber : t.red;
          return (
            <div key={a.id} style={{ background: t.card, border: `1px solid ${color}33`, borderRadius: 14, padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <span style={{ color: t.accent, fontWeight: 800 }}>{a.vehicleNo}</span>
                <Badge label={a.status} type={a.status === "Available" ? "green" : a.status === "On-Duty" ? "amber" : "red"} t={t} />
              </div>
              <div style={{ color: t.text, fontWeight: 600, fontSize: 14, marginBottom: 3 }}>🧑‍✈️ {a.driver}</div>
              <div style={{ color: t.textMuted, fontSize: 12, marginBottom: 3 }}>📞 {a.dPhone}</div>
              <div style={{ color: t.textMuted, fontSize: 12 }}>📍 {a.location}</div>
              {role === "Admin" && (
                <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                  {["Available", "On-Duty", "Maintenance"].map(s => (
                    <Btn key={s} size="sm" ghost color={s === "Available" ? t.green : s === "On-Duty" ? t.amber : t.red} t={t}
                      onClick={() => dispatch({ type: "UPD_AMB", id: a.id, upd: { status: s } })}>{s[0]}</Btn>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {myBookings.length > 0 && (
        <div>
          <h3 style={{ color: t.text, fontWeight: 700, marginBottom: 12 }}>My Bookings</h3>
          <Table t={t} cols={["ID", "Ambulance", "Pickup", "Destination", "Time", "Status"]}
            rows={myBookings.map(b => {
              const a = state.ambulances.find(x => x.id === b.ambulanceId);
              return [
                <span style={{ color: t.accent, fontWeight: 700 }}>#{b.id}</span>,
                a?.vehicleNo || `#${b.ambulanceId}`,
                b.pickup, b.dest, b.time,
                <Badge label={b.status} type="green" t={t} />,
              ];
            })}
          />
        </div>
      )}
      <Modal open={bookModal} onClose={() => setBookModal(false)} title="🚑 Book an Ambulance" t={t}>
        {availAmb.length === 0 ? (
          <div style={{ color: t.red, textAlign: "center", padding: 20, fontWeight: 600 }}>No ambulances currently available.</div>
        ) : (
          <>
            <Field label="Select Ambulance" value={bf.ambulanceId} onChange={v => setBf({ ...bf, ambulanceId: v })}
              options={availAmb.map(a => ({ v: a.id, l: `${a.vehicleNo} — ${a.driver} (${a.location})` }))} required t={t} />
            <Field label="Pickup Location" value={bf.pickup} onChange={v => setBf({ ...bf, pickup: v })} required t={t} placeholder="Enter full address" />
            <Field label="Destination" value={bf.dest} onChange={v => setBf({ ...bf, dest: v })} t={t} placeholder="Hospital / destination" />
            <Btn onClick={book} color={t.red} t={t} icon="ambulance">Confirm Booking</Btn>
          </>
        )}
      </Modal>
      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add Ambulance" t={t}>
        <Field label="Vehicle Number" value={af.vehicleNo} onChange={v => setAf({ ...af, vehicleNo: v })} required t={t} />
        <Field label="Driver Name" value={af.driver} onChange={v => setAf({ ...af, driver: v })} required t={t} />
        <Field label="Driver Phone" value={af.dPhone} onChange={v => setAf({ ...af, dPhone: v })} t={t} />
        <Field label="Current Location" value={af.location} onChange={v => setAf({ ...af, location: v })} t={t} />
        <Btn onClick={addAmb} t={t} icon="check">Add Ambulance</Btn>
      </Modal>
    </div>
  );
}

/* ── FOOD ── */
function Food({ state, dispatch, role, requester, t }) {
  const [orderModal, setOrderModal] = useState(false);
  const [addItemModal, setAddItemModal] = useState(false);
  const [of_, setOf] = useState({ menuItemId: "", deliveryLocation: "" });
  const [nf, setNf] = useState({ name: "", cat: "Breakfast", price: "" });
  const myOrders = state.foodOrders.filter(o => o.orderedBy === requester);
  const allOrders = state.foodOrders;

  const submit = () => {
    if (!of_.menuItemId) return;
    dispatch({ type: "ORDER_FOOD", p: { orderedBy: requester, menuItemId: +of_.menuItemId, deliveryLocation: of_.deliveryLocation } });
    setOrderModal(false); setOf({ menuItemId: "", deliveryLocation: "" });
  };

  const addItem = () => {
    if (!nf.name || !nf.price) return;
    const newId = Math.max(0, ...state.foodMenu.map(m => m.id)) + 1;
    dispatch({ type: "ADD_FOOD_ITEM", p: { id: newId, name: nf.name, cat: nf.cat, price: +nf.price } });
    setAddItemModal(false); setNf({ name: "", cat: "Breakfast", price: "" });
  };

  return (
    <div>
      <SectionHead title="Food Management" sub="Menu & orders" t={t}
        action={
          <div style={{ display: "flex", gap: 8 }}>
            {role === "Admin" && <Btn onClick={() => setAddItemModal(true)} ghost icon="plus" t={t}>Add Food Item</Btn>}
            <Btn onClick={() => setOrderModal(true)} icon="food" t={t}>Order Food</Btn>
          </div>
        } />
      <h3 style={{ color: t.text, fontWeight: 700, marginBottom: 12 }}>Menu</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12, marginBottom: 24 }}>
        {state.foodMenu.map(m => (
          <div key={m.id} style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 12, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <Badge label={m.cat} type={m.cat === "Breakfast" ? "amber" : m.cat === "Lunch" ? "green" : m.cat === "Dinner" ? "purple" : "blue"} t={t} />
              <span style={{ color: t.green, fontWeight: 800, fontSize: 15 }}>₹{m.price}</span>
            </div>
            <div style={{ color: t.text, fontWeight: 600, fontSize: 14 }}>{m.name}</div>
          </div>
        ))}
      </div>
      {role === "Admin" && allOrders.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <h3 style={{ color: t.text, fontWeight: 700, marginBottom: 12 }}>All Food Orders</h3>
          <Table t={t} cols={["ID", "Ordered By", "Item", "Delivery To", "Date", "Status", "Action"]}
            rows={allOrders.map(o => {
              const item = state.foodMenu.find(m => m.id === o.menuItemId);
              return [
                <span style={{ color: t.accent, fontWeight: 700 }}>#{o.id}</span>,
                o.orderedBy, item?.name || "?", o.deliveryLocation, o.date,
                <Badge label={o.status} type={o.status === "Delivered" ? "green" : "amber"} t={t} />,
                o.status !== "Delivered" && <Btn size="sm" color={t.green} t={t} onClick={() => dispatch({ type: "DELIVER_FOOD", id: o.id })}>Deliver</Btn>,
              ];
            })}
          />
        </div>
      )}
      {myOrders.length > 0 && (
        <div>
          <h3 style={{ color: t.text, fontWeight: 700, marginBottom: 12 }}>My Orders</h3>
          <Table t={t} cols={["ID", "Item", "Delivery To", "Date", "Status"]}
            rows={myOrders.map(o => {
              const item = state.foodMenu.find(m => m.id === o.menuItemId);
              return [
                <span style={{ color: t.accent, fontWeight: 700 }}>#{o.id}</span>,
                item?.name || "?", o.deliveryLocation, o.date,
                <Badge label={o.status} type={o.status === "Delivered" ? "green" : "amber"} t={t} />,
              ];
            })}
          />
        </div>
      )}
      <Modal open={orderModal} onClose={() => setOrderModal(false)} title="Order Food" t={t}>
        <Field label="Menu Item" value={of_.menuItemId} onChange={v => setOf({ ...of_, menuItemId: v })}
          options={state.foodMenu.map(m => ({ v: m.id, l: `${m.name} (${m.cat}) — ₹${m.price}` }))} required t={t} />
        <Field label="Delivery Location" value={of_.deliveryLocation} onChange={v => setOf({ ...of_, deliveryLocation: v })} t={t} placeholder="Ward / Room No." />
        <Btn onClick={submit} t={t} icon="check">Place Order</Btn>
      </Modal>
      <Modal open={addItemModal} onClose={() => setAddItemModal(false)} title="Add Food Item to Menu" t={t}>
        <Field label="Item Name" value={nf.name} onChange={v => setNf({ ...nf, name: v })} required t={t} placeholder="e.g. Masala Dosa" />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Field label="Category" value={nf.cat} onChange={v => setNf({ ...nf, cat: v })} options={["Breakfast", "Lunch", "Dinner", "Snack", "Juice", "Soup"]} t={t} />
          <Field label="Price (₹)" type="number" value={nf.price} onChange={v => setNf({ ...nf, price: v })} required t={t} />
        </div>
        <Btn onClick={addItem} t={t} icon="check">Add to Menu</Btn>
      </Modal>
    </div>
  );
}

/* ── MEDICINE ── */
function Medicine({ state, dispatch, role, requester, t }) {
  const [orderModal, setOrderModal] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [of_, setOf] = useState({ medicineId: "", qty: 1 });
  const [af, setAf] = useState({ id: Date.now(), name: "", cat: "", price: "", stock: "" });
  const myOrders = state.medicineOrders.filter(o => o.orderedBy === requester);
  const allOrders = state.medicineOrders;
  const submit = () => {
    if (!of_.medicineId) return;
    dispatch({ type: "ORDER_MED", p: { orderedBy: requester, medicineId: +of_.medicineId, qty: +of_.qty } });
    setOrderModal(false); setOf({ medicineId: "", qty: 1 });
  };
  const addMed = () => {
    if (!af.name) return;
    dispatch({ type: "ADD_MEDICINE", p: { ...af, id: Date.now(), price: +af.price, stock: +af.stock } });
    setAddModal(false);
  };
  return (
    <div>
      <SectionHead title="Pharmacy & Medicine" sub="Stock management & orders" t={t}
        action={
          <div style={{ display: "flex", gap: 8 }}>
            <Btn onClick={() => setOrderModal(true)} icon="pill" t={t}>Order Medicine</Btn>
            {role === "Admin" && <Btn onClick={() => setAddModal(true)} ghost t={t} icon="plus">Add</Btn>}
          </div>
        }
      />
      <div style={{ marginBottom: 20 }}>
        <h3 style={{ color: t.text, fontWeight: 700, marginBottom: 12 }}>Medicine Inventory</h3>
        <Table t={t} cols={["ID", "Name", "Category", "Price", "Stock", "Status"]}
          rows={state.medicines.map(m => [
            <span style={{ color: t.accent, fontWeight: 700 }}>#{m.id}</span>,
            <span style={{ color: t.text, fontWeight: 600 }}>{m.name}</span>,
            <Badge label={m.cat} type="purple" t={t} />,
            `₹${m.price}`,
            <span style={{ color: m.stock < 50 ? t.red : m.stock < 100 ? t.amber : t.green, fontWeight: 700 }}>{m.stock}</span>,
            <Badge label={m.stock === 0 ? "Out of Stock" : m.stock < 50 ? "Low Stock" : "In Stock"} type={m.stock === 0 ? "red" : m.stock < 50 ? "amber" : "green"} t={t} />,
          ])}
        />
      </div>
      {role === "Admin" && allOrders.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <h3 style={{ color: t.text, fontWeight: 700, marginBottom: 12 }}>All Medicine Orders</h3>
          <Table t={t} cols={["ID", "Ordered By", "Medicine", "Qty", "Date", "Status", "Action"]}
            rows={allOrders.map(o => {
              const m = state.medicines.find(x => x.id === o.medicineId);
              return [
                <span style={{ color: t.accent, fontWeight: 700 }}>#{o.id}</span>,
                o.orderedBy, m?.name || "?", o.qty, o.date,
                <Badge label={o.status} type={o.status === "Dispensed" ? "green" : "amber"} t={t} />,
                o.status !== "Dispensed" && <Btn size="sm" color={t.green} t={t} onClick={() => dispatch({ type: "DISPENSE_MED", id: o.id })}>Dispense</Btn>,
              ];
            })}
          />
        </div>
      )}
      {myOrders.length > 0 && (
        <div>
          <h3 style={{ color: t.text, fontWeight: 700, marginBottom: 12 }}>My Orders</h3>
          <Table t={t} cols={["ID", "Medicine", "Qty", "Date", "Status"]}
            rows={myOrders.map(o => {
              const m = state.medicines.find(x => x.id === o.medicineId);
              return [
                <span style={{ color: t.accent, fontWeight: 700 }}>#{o.id}</span>,
                m?.name || "?", o.qty, o.date,
                <Badge label={o.status} type={o.status === "Dispensed" ? "green" : "amber"} t={t} />,
              ];
            })}
          />
        </div>
      )}
      <Modal open={orderModal} onClose={() => setOrderModal(false)} title="Order Medicine" t={t}>
        <Field label="Medicine" value={of_.medicineId} onChange={v => setOf({ ...of_, medicineId: v })}
          options={state.medicines.filter(m => m.stock > 0).map(m => ({ v: m.id, l: `${m.name} — ₹${m.price} (${m.stock} left)` }))} required t={t} />
        <Field label="Quantity" type="number" value={of_.qty} onChange={v => setOf({ ...of_, qty: v })} t={t} />
        <Btn onClick={submit} t={t} icon="check">Place Order</Btn>
      </Modal>
      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add Medicine" t={t}>
        <Field label="Name" value={af.name} onChange={v => setAf({ ...af, name: v })} required t={t} />
        <Field label="Category" value={af.cat} onChange={v => setAf({ ...af, cat: v })} options={["Analgesic","Antibiotic","Cardiac","Electrolyte","Antiallergic","Antacid","Vitamin","Other"]} t={t} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Field label="Price (₹)" type="number" value={af.price} onChange={v => setAf({ ...af, price: v })} t={t} />
          <Field label="Stock" type="number" value={af.stock} onChange={v => setAf({ ...af, stock: v })} t={t} />
        </div>
        <Btn onClick={addMed} t={t} icon="check">Add Medicine</Btn>
      </Modal>
    </div>
  );
}

/* ── BLOOD DONORS ── */
function BloodDonors({ state, dispatch, role, requester, t }) {
  const [modal, setModal] = useState(false);
  const [filter, setFilter] = useState("All");
  const [f, setF] = useState({ name: "", blood: "A+", phone: "", address: "", lastDonation: "" });
  const groups = ["All", "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
  const list = state.bloodDonors.filter(d => filter === "All" || d.blood === filter);
  const submit = () => {
    if (!f.name || !f.phone) return;
    dispatch({ type: "ADD_BLOOD_DONOR", p: { ...f, regBy: requester } });
    setModal(false); setF({ name: "", blood: "A+", phone: "", address: "", lastDonation: "" });
  };
  const bloodStats = ["O+", "A+", "B+", "AB-"].map(g => ({ g, count: state.bloodDonors.filter(d => d.blood === g).length }));
  return (
    <div>
      <SectionHead title="Blood Donors" sub={`${list.length} registered donors`} t={t}
        action={<Btn onClick={() => setModal(true)} icon="heart" color={t.red} t={t}>Register Donor</Btn>} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 20 }}>
        {bloodStats.map(s => (
          <div key={s.g} style={{ background: t.card, border: "1px solid #e11d4833", borderRadius: 12, padding: "12px 14px", textAlign: "center" }}>
            <div style={{ color: "#e11d48", fontWeight: 900, fontSize: 22 }}>{s.g}</div>
            <div style={{ color: t.text, fontWeight: 700, fontSize: 18 }}>{s.count}</div>
            <div style={{ color: t.textMuted, fontSize: 11 }}>donors</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {groups.map(g => (
          <button key={g} onClick={() => setFilter(g)}
            style={{ background: filter === g ? "#e11d48" : t.card, color: filter === g ? "#fff" : t.textMuted, border: `1px solid ${filter === g ? "#e11d48" : t.border}`, borderRadius: 20, padding: "5px 13px", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
            {g}
          </button>
        ))}
      </div>
      <Table t={t} cols={["ID", "Name", "Blood", "Phone", "Address", "Last Donation", "Available", ...(role === "Admin" ? ["Toggle"] : [])]}
        rows={list.map(d => [
          <span style={{ color: t.accent, fontWeight: 700 }}>#{d.id}</span>,
          <span style={{ color: t.text, fontWeight: 600 }}>{d.name}</span>,
          <Badge label={d.blood} type="red" t={t} />,
          d.phone, d.address, d.lastDonation || "—",
          <Badge label={d.available ? "Yes" : "No"} type={d.available ? "green" : "red"} t={t} />,
          ...(role === "Admin" ? [
            <Btn size="sm" ghost color={d.available ? t.red : t.green} t={t}
              onClick={() => dispatch({ type: "TOGGLE_BLOOD", id: d.id })}>
              {d.available ? "Pause" : "Activate"}
            </Btn>
          ] : []),
        ])}
      />
      <Modal open={modal} onClose={() => setModal(false)} title="Register Blood Donor" t={t}>
        <Field label="Full Name" value={f.name} onChange={v => setF({ ...f, name: v })} required t={t} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Field label="Blood Group" value={f.blood} onChange={v => setF({ ...f, blood: v })} options={["A+","A-","B+","B-","O+","O-","AB+","AB-"]} t={t} />
          <Field label="Phone" value={f.phone} onChange={v => setF({ ...f, phone: v })} required t={t} />
        </div>
        <Field label="Address" value={f.address} onChange={v => setF({ ...f, address: v })} t={t} />
        <Field label="Last Donation Date" type="date" value={f.lastDonation} onChange={v => setF({ ...f, lastDonation: v })} t={t} />
        <Btn onClick={submit} color={t.red} t={t} icon="check">Register Donor</Btn>
      </Modal>
    </div>
  );
}

/* ── ORGAN DONORS ── */
function OrganDonors({ state, dispatch, role, requester, t }) {
  const [modal, setModal] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", blood: "A+", organs: "", consent: true });
  const submit = () => {
    if (!f.name || !f.organs) return;
    dispatch({ type: "ADD_ORGAN_DONOR", p: { ...f, regBy: requester } });
    setModal(false); setF({ name: "", phone: "", blood: "A+", organs: "" });
  };
  const organTypes = ["Kidney", "Liver", "Heart", "Cornea", "Lungs", "Pancreas"];
  const organCounts = organTypes.map(o => ({ o, c: state.organDonors.filter(d => d.organs.includes(o)).length }));
  return (
    <div>
      <SectionHead title="Organ Donors" sub={`${state.organDonors.length} registered`} t={t}
        action={<Btn onClick={() => setModal(true)} icon="organ" color={t.purple} t={t}>Register Donor</Btn>} />
      <div style={{ background: t.card, border: `1px solid ${t.purple}33`, borderRadius: 14, padding: 18, marginBottom: 20 }}>
        <h3 style={{ color: t.text, margin: "0 0 14px", fontSize: 14, fontWeight: 700 }}>Organ Registry Summary</h3>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {organCounts.map(({ o, c }) => (
            <div key={o} style={{ textAlign: "center" }}>
              <div style={{ color: t.purple, fontWeight: 800, fontSize: 20 }}>{c}</div>
              <div style={{ color: t.textMuted, fontSize: 11 }}>{o}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
        {state.organDonors.map(d => (
          <div key={d.id} style={{ background: t.card, border: `1px solid ${t.purple}33`, borderRadius: 14, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <span style={{ color: t.text, fontWeight: 700 }}>{d.name}</span>
              <Badge label={d.consent ? "Consented" : "Pending"} type={d.consent ? "green" : "amber"} t={t} />
            </div>
            <div style={{ color: t.textMuted, fontSize: 12, marginBottom: 4 }}>📞 {d.phone} · {d.blood}</div>
            <div style={{ color: t.textMuted, fontSize: 12, marginBottom: 10 }}>Registered: {d.regDate}</div>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {d.organs.split(",").map(o => <Pill key={o} label={o.trim()} color={t.purple} />)}
            </div>
            {role === "Admin" && (
              <button onClick={() => dispatch({ type: "DEL_ORGAN_DONOR", id: d.id })}
                style={{ marginTop: 10, background: "none", border: `1px solid ${t.red}`, color: t.red, borderRadius: 8, padding: "4px 10px", cursor: "pointer", fontSize: 11, fontWeight: 700 }}>
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
      <Modal open={modal} onClose={() => setModal(false)} title="Register Organ Donor" t={t}>
        <Field label="Full Name" value={f.name} onChange={v => setF({ ...f, name: v })} required t={t} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Field label="Phone" value={f.phone} onChange={v => setF({ ...f, phone: v })} t={t} />
          <Field label="Blood Group" value={f.blood} onChange={v => setF({ ...f, blood: v })} options={["A+","A-","B+","B-","O+","O-","AB+","AB-"]} t={t} />
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={{ display: "block", color: t.textSub, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Organs to Donate</label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {organTypes.map(o => {
              const sel = f.organs.includes(o);
              return (
                <button key={o} onClick={() => {
                  const arr = f.organs ? f.organs.split(",").map(x => x.trim()).filter(Boolean) : [];
                  const next = sel ? arr.filter(x => x !== o) : [...arr, o];
                  setF({ ...f, organs: next.join(",") });
                }} style={{ background: sel ? t.purple + "22" : t.input, color: sel ? t.purple : t.textMuted, border: `1.5px solid ${sel ? t.purple : t.inputBorder}`, borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
                  {o}
                </button>
              );
            })}
          </div>
        </div>
        <Btn onClick={submit} color={t.purple} t={t} icon="check">Register</Btn>
      </Modal>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LOGIN SCREEN
═══════════════════════════════════════════════════════════════ */
function Login({ onLogin, theme, setTheme, t, liveState }) {
  const [role, setRole] = useState("Admin");
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");

  const tryLogin = () => {
    setErr("");
    if (role === "Admin") {
      if (user === "admin" && pass === "admin123") { onLogin("Admin", -1, -1, -1); }
      else setErr("Invalid admin credentials.");
    } else if (role === "Staff") {
      // Check live state first, then SEED fallback
      const db = liveState?.staff || SEED.staff;
      const found = db.find(s => String(s.id) === user && s.pass === pass);
      if (found) onLogin("Staff", -1, found.id, -1);
      else setErr("Invalid staff ID or password.");
    } else if (role === "Doctor") {
      // Check live state (supports newly-added doctors)
      const db = liveState?.doctors || SEED.doctors;
      const found = db.find(d => String(d.id) === user && d.pass === pass);
      if (found) onLogin("Doctor", -1, -1, found.id);
      else setErr("Invalid doctor ID or password.");
    } else {
      // Patients use custom ID + password from live state
      const db = liveState?.patients || SEED.patients;
      const found = db.find(p => String(p.id) === user && p.pass === pass);
      if (found) onLogin("Patient", found.id, -1, -1);
      else setErr("Invalid patient ID or password.");
    }
  };

  const roles = [{ r: "Admin", icon: "shield", color: t.accent }, { r: "Doctor", icon: "stethoscope", color: t.green }, { r: "Staff", icon: "users", color: t.orange }, { r: "Patient", icon: "user", color: t.purple }];

  return (
    <div style={{ minHeight: "100dvh", background: t.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "'DM Sans', system-ui, sans-serif", position: "relative" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 5px; } ::-webkit-scrollbar-thumb { background: ${t.scrollbar}; border-radius: 5px; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulse { 0%,100%{opacity:1}50%{opacity:.4} }
      `}</style>

      {/* BG blobs */}
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: "-25%", right: "-15%", width: 700, height: 700, borderRadius: "50%", background: `radial-gradient(circle, ${t.accent}0c, transparent 65%)` }} />
        <div style={{ position: "absolute", bottom: "-20%", left: "-10%", width: 500, height: 500, borderRadius: "50%", background: `radial-gradient(circle, ${t.purple}0a, transparent 65%)` }} />
      </div>

      {/* Theme toggle */}
      <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        style={{ position: "fixed", top: 18, right: 18, background: t.card, border: `1px solid ${t.border}`, borderRadius: 10, padding: "8px 14px", cursor: "pointer", color: t.text, display: "flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 600, fontFamily: "inherit", zIndex: 10 }}>
        <Icon name={theme === "dark" ? "sun" : "moon"} size={16} color={t.amber} />{theme === "dark" ? "Light" : "Dark"}
      </button>

      <div style={{ width: "100%", maxWidth: 440, animation: "fadeUp .5s ease" }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 30 }}>
          <div style={{ display: "inline-flex", width: 76, height: 76, borderRadius: 22, background: `linear-gradient(135deg, ${t.accent}, ${t.purple})`, alignItems: "center", justifyContent: "center", marginBottom: 14, boxShadow: t.glow }}>
            <span style={{ fontSize: 36 }}>🏥</span>
          </div>
          <h1 style={{ color: t.text, fontWeight: 900, fontSize: 28, letterSpacing: "-0.02em" }}>GSR HOSPITAL</h1>
          <p style={{ color: t.textMuted, fontSize: 13, marginTop: 4 }}>Smart Hospital Management System</p>
        </div>

        <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 20, padding: 28, boxShadow: t.shadow }}>
          {/* Role selector */}
          <div style={{ marginBottom: 20 }}>
            <p style={{ color: t.textMuted, fontSize: 11, fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", marginBottom: 8 }}>Login As</p>
            <div style={{ display: "flex", gap: 8 }}>
              {roles.map(({ r, icon, color }) => (
                <button key={r} onClick={() => { setRole(r); setErr(""); }}
                  style={{ flex: 1, padding: "10px 8px", background: role === r ? color + "18" : t.input, color: role === r ? color : t.textMuted, border: `1.5px solid ${role === r ? color : t.inputBorder}`, borderRadius: 10, cursor: "pointer", fontWeight: 700, fontSize: 13, fontFamily: "inherit", transition: "all .2s", display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                  <Icon name={icon} size={20} color={role === r ? color : t.textMuted} />{r}
                </button>
              ))}
            </div>
          </div>

          <Field label={role === "Patient" ? "Patient ID" : "Username / ID"} value={user} onChange={setUser} t={t} placeholder={role === "Admin" ? "admin" : role === "Staff" ? "2001" : role === "Doctor" ? "301" : "1001"} />
          <Field label="Password" type="password" value={pass} onChange={setPass} t={t} placeholder="••••••••" />

          {err && (
            <div style={{ background: t.red + "15", border: `1px solid ${t.red}33`, borderRadius: 8, padding: "8px 12px", color: t.red, fontSize: 12, marginBottom: 12 }}>
              {err}
            </div>
          )}

          <button onClick={tryLogin}
            style={{ width: "100%", background: `linear-gradient(135deg, ${t.accent}, ${t.purple})`, color: "#fff", border: "none", borderRadius: 11, padding: "13px", cursor: "pointer", fontWeight: 800, fontSize: 15, fontFamily: "inherit", boxShadow: t.glow, letterSpacing: "0.01em" }}>
            Sign In →
          </button>


        </div>

        <p style={{ textAlign: "center", color: t.textMuted, fontSize: 11, marginTop: 16 }}>
          GSR Hospital, Cuddalore, Tamil Nadu · Emergency: 104
        </p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   NAV CONFIG
═══════════════════════════════════════════════════════════════ */
const NAV_ADMIN = [
  { id: "dashboard",   label: "Dashboard",     icon: "home"        },
  { id: "patients",    label: "Patients",       icon: "users"       },
  { id: "staff",       label: "Staff",          icon: "shield"      },
  { id: "doctors",     label: "Doctors",        icon: "stethoscope" },
  { id: "appointments",label: "Appointments",   icon: "calendar"    },
  { id: "records",     label: "Med Records",    icon: "file"        },
  { id: "billing",     label: "Billing",        icon: "bill"        },
  { id: "ambulance",   label: "Ambulance",      icon: "ambulance"   },
  { id: "food",        label: "Food",           icon: "food"        },
  { id: "medicine",    label: "Medicine",       icon: "pill"        },
  { id: "blood",       label: "Blood Donors",   icon: "heart"       },
  { id: "organ",       label: "Organ Donors",   icon: "organ"       },
];
const NAV_STAFF = [
  { id: "dashboard",   label: "Dashboard",    icon: "home"        },
  { id: "patients",    label: "Patients",     icon: "users"       },
  { id: "records",     label: "Med Records",  icon: "file"        },
  { id: "ambulance",   label: "Ambulance",    icon: "ambulance"   },
  { id: "food",        label: "Food",         icon: "food"        },
  { id: "medicine",    label: "Medicine",     icon: "pill"        },
  { id: "blood",       label: "Blood Donors", icon: "heart"       },
  { id: "organ",       label: "Organ Donors", icon: "organ"       },
];
const NAV_PATIENT = [
  { id: "dashboard",   label: "Dashboard",    icon: "home"        },
  { id: "doctors",     label: "Doctors",      icon: "stethoscope" },
  { id: "appointments",label: "Appointments", icon: "calendar"    },
  { id: "records",     label: "My Records",   icon: "file"        },
  { id: "billing",     label: "My Bills",     icon: "bill"        },
  { id: "ambulance",   label: "Ambulance",    icon: "ambulance"   },
  { id: "food",        label: "Food",         icon: "food"        },
  { id: "medicine",    label: "Medicine",     icon: "pill"        },
  { id: "blood",       label: "Blood Donors", icon: "heart"       },
  { id: "organ",       label: "Organ Donors", icon: "organ"       },
];
const NAV_DOCTOR = [
  { id: "dashboard",   label: "Dashboard",    icon: "home"        },
  { id: "patients",    label: "Patients",     icon: "users"       },
  { id: "appointments",label: "Appointments", icon: "calendar"    },
  { id: "records",     label: "Med Records",  icon: "file"        },
  { id: "medicine",    label: "Medicine",     icon: "pill"        },
  { id: "blood",       label: "Blood Donors", icon: "heart"       },
  { id: "organ",       label: "Organ Donors", icon: "organ"       },
];

/* ═══════════════════════════════════════════════════════════════
   MAIN APP SHELL
═══════════════════════════════════════════════════════════════ */
export default function App() {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem("gsr_theme") || "dark"; } catch { return "dark"; } });
  const t = T[theme];
  const [fbReady, setFbReady]     = useState(false);
  const [syncStatus, setSyncStatus] = useState("local"); // "local" | "connecting" | "live" | "error"
  const fbListenerRef = useRef(null);

  // Syncing reducer — persists every action locally + pushes to Firebase
  const syncReducer = useCallback((state, action) => {
    if (action.type === "__REPLACE__") return action.state;
    const next = reducer(state, action);
    saveLocal(next);
    broadcastLocal(next);
    if (fbReady) pushToFirebase(next);
    return next;
  }, [fbReady]);

  const [state, dispatch] = useReducer(syncReducer, null, () => loadLocal() || initialState);
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;

  // Init Firebase once on mount
  useEffect(() => {
    setSyncStatus("connecting");
    initFirebase().then(ok => {
      if (!ok) { setSyncStatus("local"); return; }
      setFbReady(true);
      setSyncStatus("live");
      // Subscribe to remote changes
      const unsub = fbOnValue(fbRef, snapshot => {
        const data = snapshot.val();
        if (data) dispatchRef.current({ type: "__REPLACE__", state: data });
      });
      fbListenerRef.current = unsub;
    }).catch(() => setSyncStatus("error"));
    return () => { if (fbListenerRef.current) fbOff?.(fbRef); };
  }, []);

  // BroadcastChannel — same-browser tab sync (always active)
  useEffect(() => {
    if (!syncChannel) return;
    const handler = e => {
      if (e.data?.type === "STATE_SYNC") dispatchRef.current({ type: "__REPLACE__", state: e.data.state });
    };
    syncChannel.addEventListener("message", handler);
    return () => syncChannel.removeEventListener("message", handler);
  }, []);

  // Persist theme
  useEffect(() => { try { localStorage.setItem("gsr_theme", theme); } catch {} }, [theme]);
  const [loggedIn, setLoggedIn] = useState(false);
  const [role, setRole] = useState("Admin");
  const [patientId, setPatientId] = useState(-1);
  const [staffId, setStaffId] = useState(-1);
  const [doctorId, setDoctorId] = useState(-1);
  const [page, setPage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Responsive breakpoint detection
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [isTablet, setIsTablet] = useState(window.innerWidth >= 768 && window.innerWidth < 1024);
  useEffect(() => {
    const handler = () => {
      const w = window.innerWidth;
      setIsMobile(w < 768);
      setIsTablet(w >= 768 && w < 1024);
      if (w >= 1024) setMobileNavOpen(false);
    };
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  const nav = role === "Admin" ? NAV_ADMIN : role === "Doctor" ? NAV_DOCTOR : role === "Staff" ? NAV_STAFF : NAV_PATIENT;
  const requester = role === "Patient" ? `PATIENT-${patientId}` : role === "Staff" ? `STAFF-${staffId}` : role === "Doctor" ? `DOCTOR-${doctorId}` : "ADMIN";

  const handleLogin = (r, pid, sid, did) => {
    setRole(r); setPatientId(pid); setStaffId(sid); setDoctorId(did);
    setLoggedIn(true); setPage("dashboard");
  };

  if (!loggedIn) return <Login onLogin={handleLogin} theme={theme} setTheme={setTheme} t={t} liveState={state} />;

  const pageProps = { state, dispatch, role, loggedId: patientId > 0 ? patientId : staffId, doctorId, requester, t };

  const renderPage = () => {
    switch (page) {
      case "dashboard":    return <Dashboard {...pageProps} />;
      case "patients":     return <Patients {...pageProps} />;
      case "staff":        return <StaffPage {...pageProps} />;
      case "doctors":      return <Doctors {...pageProps} />;
      case "appointments": return <Appointments {...pageProps} />;
      case "records":      return <MedRecords {...pageProps} />;
      case "billing":      return <Billing {...pageProps} />;
      case "ambulance":    return <Ambulance {...pageProps} />;
      case "food":         return <Food {...pageProps} />;
      case "medicine":     return <Medicine {...pageProps} />;
      case "blood":        return <BloodDonors {...pageProps} />;
      case "organ":        return <OrganDonors {...pageProps} />;
      default: return null;
    }
  };

  const SidebarContent = ({ compact }) => (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Logo */}
      <div style={{ padding: compact ? "18px 14px 14px" : "20px 18px 16px", borderBottom: `1px solid ${t.sidebarBorder}`, display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 38, height: 38, borderRadius: 11, background: `linear-gradient(135deg, ${t.accent}, ${t.purple})`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 20 }}>🏥</div>
        {!compact && (
          <div>
            <div style={{ color: t.text, fontWeight: 800, fontSize: 14, letterSpacing: "0.02em" }}>GSR HOSPITAL</div>
            <div style={{ color: t.textMuted, fontSize: 10, marginTop: 1 }}>{role} Panel</div>
          </div>
        )}
      </div>

      {/* Nav items */}
      <nav style={{ flex: 1, overflowY: "auto", padding: "10px 8px" }}>
        {nav.map(n => {
          const active = page === n.id;
          return (
            <button key={n.id} onClick={() => { setPage(n.id); setMobileNavOpen(false); }}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: compact ? "10px 10px" : "10px 12px", borderRadius: 10, border: "none", cursor: "pointer", background: active ? t.accent + "18" : "none", color: active ? t.accent : t.textMuted, fontWeight: active ? 700 : 500, fontSize: 13, marginBottom: 2, fontFamily: "inherit", transition: "all .15s", textAlign: "left", whiteSpace: "nowrap", overflow: "hidden" }}>
              <Icon name={n.icon} size={18} color={active ? t.accent : t.textMuted} style={{ flexShrink: 0 }} />
              {!compact && <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{n.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Bottom actions */}
      <div style={{ padding: "10px 8px", borderTop: `1px solid ${t.sidebarBorder}` }}>
        {/* Sync status pill in sidebar */}
        {!compact && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 8, marginBottom: 6,
            background: syncStatus === "live" ? t.green+"12" : syncStatus === "connecting" ? t.accent+"12" : syncStatus === "error" ? t.red+"12" : t.amber+"12",
            border: `1px solid ${syncStatus === "live" ? t.green+"33" : syncStatus === "connecting" ? t.accent+"33" : syncStatus === "error" ? t.red+"33" : t.amber+"33"}` }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", flexShrink: 0,
              background: syncStatus === "live" ? t.green : syncStatus === "connecting" ? t.accent : syncStatus === "error" ? t.red : t.amber,
              animation: syncStatus === "connecting" ? "pulse 1s infinite" : syncStatus === "live" ? "syncPulse 2s infinite" : "none" }} />
            <span style={{ fontSize: 10, fontWeight: 700,
              color: syncStatus === "live" ? t.green : syncStatus === "connecting" ? t.accent : syncStatus === "error" ? t.red : t.amber }}>
              {syncStatus === "live" ? "🔥 Firebase Live" : syncStatus === "connecting" ? "Connecting…" : syncStatus === "error" ? "Sync Error" : "Local Storage"}
            </span>
          </div>
        )}
        <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: compact ? "9px 10px" : "9px 12px", borderRadius: 10, border: "none", cursor: "pointer", background: "none", color: t.textMuted, fontSize: 13, fontFamily: "inherit", marginBottom: 4 }}>
          <Icon name={theme === "dark" ? "sun" : "moon"} size={18} color={t.amber} />
          {!compact && (theme === "dark" ? "Light Mode" : "Dark Mode")}
        </button>
        <button onClick={() => setLoggedIn(false)}
          style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: compact ? "9px 10px" : "9px 12px", borderRadius: 10, border: "none", cursor: "pointer", background: "none", color: t.red, fontSize: 13, fontFamily: "inherit" }}>
          <Icon name="logout" size={18} color={t.red} />
          {!compact && "Logout"}
        </button>
      </div>
    </div>
  );

  const sidebarW = isMobile ? 0 : isTablet ? (sidebarOpen ? 220 : 60) : (sidebarOpen ? 230 : 64);

  return (
    <div style={{ display: "flex", height: "100dvh", background: t.bg, fontFamily: "'DM Sans', system-ui, sans-serif", overflow: "hidden", color: t.text }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 5px; height: 5px; } ::-webkit-scrollbar-thumb { background: ${t.scrollbar}; border-radius: 5px; }
        button:hover { filter: brightness(1.08); }
        @keyframes slideIn { from { transform: translateX(-100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes pulse { 0%,100%{opacity:1}50%{opacity:.35} }
        @keyframes syncPulse { 0%,100%{box-shadow:0 0 6px #22d3a088}50%{box-shadow:0 0 14px #22d3a0cc} }
      `}</style>

      {/* DESKTOP / TABLET SIDEBAR */}
      {!isMobile && (
        <div style={{ width: sidebarW, background: t.sidebar, borderRight: `1px solid ${t.sidebarBorder}`, flexShrink: 0, transition: "width .25s cubic-bezier(.4,0,.2,1)", overflow: "hidden" }}>
          <SidebarContent compact={!sidebarOpen} />
        </div>
      )}

      {/* MOBILE DRAWER */}
      {isMobile && mobileNavOpen && (
        <>
          <div onClick={() => setMobileNavOpen(false)} style={{ position: "fixed", inset: 0, background: t.overlay, zIndex: 100, animation: "fadeIn .2s" }} />
          <div style={{ position: "fixed", top: 0, left: 0, bottom: 0, width: 240, background: t.sidebar, borderRight: `1px solid ${t.sidebarBorder}`, zIndex: 101, animation: "slideIn .25s ease" }}>
            <SidebarContent compact={false} />
          </div>
        </>
      )}

      {/* MAIN COLUMN */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>

        {/* TOPBAR */}
        <div style={{ height: 58, background: t.surface, borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px 0 12px", flexShrink: 0, gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => isMobile ? setMobileNavOpen(!mobileNavOpen) : setSidebarOpen(!sidebarOpen)}
              style={{ background: "none", border: "none", cursor: "pointer", color: t.textMuted, padding: 6, borderRadius: 8, display: "flex" }}>
              <Icon name="menu" size={22} />
            </button>
            <div style={{ color: t.text, fontWeight: 700, fontSize: 15, whiteSpace: "nowrap" }}>
              {nav.find(n => n.id === page)?.label || "Dashboard"}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {!isMobile && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: t.input, border: `1.5px solid ${t.inputBorder}`, borderRadius: 10, padding: "7px 13px" }}>
                <Icon name="search" size={14} color={t.textMuted} />
                <input placeholder="Search…" style={{ background: "none", border: "none", outline: "none", color: t.text, fontSize: 13, width: 140, fontFamily: "inherit" }} />
              </div>
            )}
            {/* Sync indicator */}
            {!isMobile && (() => {
              const cfg = {
                live:       { dot: t.green,  bg: t.green + "14",  border: t.green + "33",  label: "Live Sync",    anim: "syncPulse 2s infinite" },
                local:      { dot: t.amber,  bg: t.amber + "14",  border: t.amber + "33",  label: "Local Only",   anim: "none" },
                connecting: { dot: t.accent, bg: t.accent + "14", border: t.accent + "33", label: "Connecting…",  anim: "pulse 1s infinite" },
                error:      { dot: t.red,    bg: t.red   + "14",  border: t.red   + "33",  label: "Sync Error",   anim: "none" },
              }[syncStatus] || {};
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 5, background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 8, padding: "5px 10px" }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", background: cfg.dot, boxShadow: `0 0 6px ${cfg.dot}99`, animation: cfg.anim }} />
                  <span style={{ color: cfg.dot, fontSize: 11, fontWeight: 700 }}>{cfg.label}</span>
                </div>
              );
            })()}
            <button style={{ background: "none", border: "none", cursor: "pointer", color: t.textMuted, position: "relative", padding: 4 }}>
              <Icon name="bell" size={20} />
              <div style={{ position: "absolute", top: 2, right: 2, width: 7, height: 7, borderRadius: "50%", background: t.red }} />
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: `linear-gradient(135deg, ${t.accent}, ${t.purple})`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Icon name={role === "Admin" ? "shield" : role === "Doctor" ? "stethoscope" : role === "Staff" ? "users" : "user"} size={16} color="#fff" />
              </div>
              {!isMobile && (
                <div>
                  <div style={{ color: t.text, fontSize: 12, fontWeight: 700, lineHeight: 1.2 }}>
                    {role === "Admin" ? "Administrator" : role === "Doctor" ? `Dr. #${doctorId}` : role === "Staff" ? `Staff #${staffId}` : `Patient #${patientId}`}
                  </div>
                  <div style={{ color: t.textMuted, fontSize: 10 }}>{role}</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* PAGE CONTENT */}
        <div style={{ flex: 1, overflowY: "auto", padding: isMobile ? "14px 12px" : "20px 22px" }}>
          {renderPage()}
        </div>

        {/* MOBILE BOTTOM NAV (iOS/Android style) */}
        {isMobile && (
          <div style={{ height: 64, background: t.surface, borderTop: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "space-around", padding: "0 4px", flexShrink: 0 }}>
            {nav.slice(0, 5).map(n => {
              const active = page === n.id;
              return (
                <button key={n.id} onClick={() => setPage(n.id)}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, background: "none", border: "none", cursor: "pointer", color: active ? t.accent : t.textMuted, flex: 1, padding: "6px 2px" }}>
                  <Icon name={n.icon} size={20} color={active ? t.accent : t.textMuted} />
                  <span style={{ fontSize: 9, fontWeight: active ? 700 : 500, fontFamily: "inherit" }}>{n.label.split(" ")[0]}</span>
                </button>
              );
            })}
            <button onClick={() => setMobileNavOpen(true)}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, background: "none", border: "none", cursor: "pointer", color: t.textMuted, flex: 1, padding: "6px 2px" }}>
              <Icon name="menu" size={20} color={t.textMuted} />
              <span style={{ fontSize: 9, fontWeight: 500, fontFamily: "inherit" }}>More</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
