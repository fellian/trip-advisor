// js/firebaseConfig.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.2/firebase-firestore.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/10.7.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyABPDtvVPxL-u3iHGT6upNTPwsH94R7hSw",
  authDomain: "trip-advisor-1011.firebaseapp.com",
  projectId: "trip-advisor-1011",
  storageBucket: "trip-advisor-1011.firebasestorage.app",
  messagingSenderId: "1052679046191",
  appId: "1:1052679046191:web:7af87dec937fd25764f2da"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider(); // ✅ Sekarang GoogleAuthProvider sudah dikenali
export const db = getFirestore(app);