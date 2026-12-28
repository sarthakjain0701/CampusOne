/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - SYSTEM CONFIGURATION
   ========================================================================== */

window.PAMS_CONFIG = {
  INSTITUTE_NAME: "Poornima Group of College",
  APP_NAME: "CampusOne",
  APP_SHORT_NAME: "CampusOne",
  APP_FULL_NAME: "CampusOne — One Campus, One Platform",
  TAGLINE: "One Campus, One Platform",
  ACADEMIC_YEAR: "2025–26",

  ROLES: {
    ADMIN: "ADMIN",
    FACULTY: "FACULTY",
    LAB_ASSISTANT: "LAB_ASSISTANT",
    LIBRARIAN: "LIBRARIAN",
    STUDENT: "STUDENT"
  },

  ATTENDANCE_THRESHOLDS: {
    GOOD: 75,
    WARNING: 65
  },

  FCM_VAPID_PUBLIC_KEY: null,

  // Optional deployed Cloudflare Worker base URL for trusted quiz grading & server time.
  // Leave null on local Spark-only setup; rules enforce deadline & duplicate protection.
  QUIZ_WORKER_URL: null,

  FIREBASE_CONFIG: {
    apiKey: "AIzaSyCxbPjFbFhdczPtqigpiJi8NmZHnVuB-M8",
    authDomain: "poornima-attendance-syst-aa3f1.firebaseapp.com",
    projectId: "poornima-attendance-syst-aa3f1",
    storageBucket: "poornima-attendance-syst-aa3f1.firebasestorage.app",
    messagingSenderId: "917383939202",
    appId: "1:917383939202:web:7370db79b758fe2794a09b",
    measurementId: "G-WF4ZX8JR61"
  }
} satisfies CampusConfig;
