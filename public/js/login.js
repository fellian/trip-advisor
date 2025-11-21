// js/login.js
import { auth, googleProvider } from "./firebaseConfig.js";
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  sendSignInLinkToEmail
} from "https://www.gstatic.com/firebasejs/10.7.2/firebase-auth.js";

const loginForm = document.getElementById("loginForm");
const googleLoginBtn = document.getElementById("googleLogin");

// === EMAIL/PASSWORD LOGIN ===
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    window.location.href = "index.html";
  } catch (error) {
    alert("Login failed: " + error.message);
  }
});

// === GOOGLE SSO ===
googleLoginBtn.addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, googleProvider);
    window.location.href = "index.html";
  } catch (error) {
    alert("Google login failed: " + error.message);
  }
});

// === OPSI TAMBAHAN: PASSWORDLESS (Magic Link) ===
// Tambahkan tombol jika diinginkan, atau gunakan link "Forgot Password?"
document.querySelector(".forgot-password").addEventListener("click", (e) => {
  e.preventDefault();
  const email = prompt("Enter your email for a magic sign-in link:");
  if (email) {
    const actionCodeSettings = {
      url: window.location.origin + "/index.html", // Ganti sesuai domain Anda
      handleCodeInApp: true
    };
    sendSignInLinkToEmail(auth, email, actionCodeSettings)
      .then(() => {
        alert("Magic link sent! Check your email inbox (and spam folder).");
        localStorage.setItem("emailForSignIn", email);
      })
      .catch((error) => {
        alert("Failed to send link: " + error.message);
      });
  }
});