// js/register.js
import { auth, googleProvider } from "./firebaseConfig.js";
import {
  createUserWithEmailAndPassword,
  signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.7.2/firebase-auth.js";

const registerForm = document.getElementById("registerForm");
const googleRegisterBtn = document.getElementById("googleRegister");

// === EMAIL/PASSWORD REGISTER ===
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = document.getElementById("username").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    await createUserWithEmailAndPassword(auth, email, password);
    
    // Opsional: Simpan username ke Firestore
    // (Anda bisa tambahkan di sini jika perlu)

    window.location.href = "index.html";
  } catch (error) {
    alert("Registration failed: " + error.message);
  }
});

// === GOOGLE SSO (otomatis daftar jika baru) ===
googleRegisterBtn.addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, googleProvider);
    window.location.href = "index.html";
  } catch (error) {
    alert("Google registration failed: " + error.message);
  }
});