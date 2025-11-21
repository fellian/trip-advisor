import { auth, db } from "./firebaseConfig.js";
import {
  updateProfile,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from "https://www.gstatic.com/firebasejs/10.7.2/firebase-auth.js";
import {
  doc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.7.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.2/firebase-auth.js";

// DOM Elements
const logoutBtn = document.getElementById("logoutBtn");
const deleteAccountBtn = document.getElementById("deleteAccountBtn");
const editProfileBtn = document.getElementById("editProfileBtn");
const overlay = document.getElementById("overlay");
const editModal = document.getElementById("editModal");
const closeBtn = document.querySelector(".close");
const saveProfileBtn = document.getElementById("saveProfileBtn");
const editName = document.getElementById("editName");
const editPhoto = document.getElementById("editPhoto");

// 🔹 Fungsi Toast Notifikasi (sama seperti di main.js)
function showToast(message) {
  let toast = document.getElementById("custom-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "custom-toast";
    toast.className = "toast";
    toast.style.cssText = `
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: #333;
      color: white;
      padding: 12px 24px;
      border-radius: 8px;
      font-family: 'Poppins', sans-serif;
      font-size: 0.95rem;
      z-index: 10001;
      opacity: 0;
      transition: opacity 0.3s, transform 0.3s;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = "0";
  toast.style.transform = "translateX(-50%) translateY(10px)";
  setTimeout(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateX(-50%) translateY(0)";
  }, 10);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(10px)";
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }, 3000);
}

// 🔹 Fungsi: Tampilkan alert custom
function showAlert(
  title,
  message,
  type = "info",
  onOk = null,
  onCancel = null
) {
  const existingAlert = document.getElementById("customAlert");
  if (existingAlert) existingAlert.remove();

  const overlayEl = document.createElement("div");
  overlayEl.id = "alertOverlay";
  overlayEl.className = "overlay-alert";

  const alertEl = document.createElement("div");
  alertEl.id = "customAlert";
  alertEl.className = "custom-alert";

  let iconSvg = "";
  if (type === "success") {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="#2ECC71" viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>`;
  } else if (type === "error") {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="#e74c3c" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v4z"/></svg>`;
  } else {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="#95a5a6" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v4z"/></svg>`;
  }

  alertEl.innerHTML = `
    <div class="alert-header">
      ${iconSvg}
      <h3>${title}</h3>
    </div>
    <p>${message}</p>
    <div class="alert-btn-group">
      <button class="btn btn-secondary" id="alertCancelBtn">Cancel</button>
      <button class="btn btn-danger" id="alertOkBtn">OK</button>
    </div>
  `;

  document.body.appendChild(overlayEl);
  document.body.appendChild(alertEl);

  overlayEl.classList.add("active");

  const okBtn = document.getElementById("alertOkBtn");
  const cancelBtn = document.getElementById("alertCancelBtn");

  okBtn.addEventListener("click", () => {
    overlayEl.remove();
    alertEl.remove();
    if (onOk) onOk();
  });

  cancelBtn.addEventListener("click", () => {
    overlayEl.remove();
    alertEl.remove();
    if (onCancel) onCancel();
  });
}

// 🔹 Fungsi: Tampilkan loading spinner
function showLoading(message = "Processing...") {
  if (document.getElementById("custom-loading")) {
    return;
  }

  const overlayEl = document.createElement("div");
  overlayEl.id = "loading-overlay";
  overlayEl.style.cssText = `
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 10000;
  `;

  const loadingElement = document.createElement("div");
  loadingElement.id = "custom-loading";
  loadingElement.style.cssText = `
    background: white;
    padding: 20px 30px;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.2);
  `;

  loadingElement.innerHTML = `
    <div class="spinner" style="
      width: 24px;
      height: 24px;
      border: 3px solid #f3f3f3;
      border-top: 3px solid #D4AF37;
      border-radius: 50%;
      animation: spin 1s linear infinite;
    "></div>
    <p style="margin: 0; font-family: 'Poppins', sans-serif; color: #1A1A1A;">${message}</p>
  `;

  document.body.appendChild(overlayEl);
  document.body.appendChild(loadingElement);

  if (!document.getElementById("loading-styles")) {
    const style = document.createElement("style");
    style.id = "loading-styles";
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
  }
}

// 🔹 Fungsi: Sembunyikan loading
function hideLoading() {
  const overlay = document.getElementById("loading-overlay");
  const loading = document.getElementById("custom-loading");
  if (overlay) overlay.remove();
  if (loading) loading.remove();
}

// 🔹 Fungsi: Hitung total komentar pengguna
async function countUserComments(userId) {
  let totalComments = 0;
  try {
    const destinationsRef = collection(db, "destinations");
    const destinationsSnapshot = await getDocs(destinationsRef);

    for (const destDoc of destinationsSnapshot.docs) {
      const commentsRef = collection(
        db,
        "destinations",
        destDoc.id,
        "comments"
      );
      const commentsSnapshot = await getDocs(commentsRef);
      const userComments = commentsSnapshot.docs.filter(
        (doc) => doc.data().userId === userId
      );
      totalComments += userComments.length;
    }
  } catch (error) {
    console.warn("Could not load comment count:", error);
  }
  return totalComments;
}

// Logout
logoutBtn.addEventListener("click", async () => {
  try {
    await auth.signOut();
    window.location.href = "index.html";
  } catch (error) {
    showAlert("Logout Failed", error.message, "error");
  }
});

// Load user data
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }

  document.getElementById("settingsName").textContent =
    user.displayName || "User";
  document.getElementById("settingsEmail").textContent = user.email;

  const avatarUrl =
    user.photoURL ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      user.displayName || "User"
    )}&background=D4AF37&color=fff`;
  document.getElementById("settingsAvatar").src = avatarUrl;

  const verifiedEl = document.getElementById("emailVerified");
  const verifiedStatus = document.getElementById("verifiedStatus");
  if (user.emailVerified) {
    verifiedEl.textContent = "Verified";
    verifiedEl.className = "badge verified";
    verifiedStatus.textContent = "Yes";
  } else {
    verifiedEl.textContent = "Not Verified";
    verifiedEl.className = "badge not-verified";
    verifiedStatus.textContent = "No";
  }

  const provider = user.providerData[0]?.providerId || "password";
  const providerEl = document.getElementById("provider");
  const loginProviderEl = document.getElementById("loginProvider");

  if (provider.includes("google")) {
    providerEl.textContent = "Google";
    providerEl.className = "badge google";
    loginProviderEl.textContent = "Google";
  } else if (provider.includes("facebook")) {
    providerEl.textContent = "Facebook";
    providerEl.className = "badge facebook";
    loginProviderEl.textContent = "Facebook";
  } else {
    providerEl.textContent = "Email";
    providerEl.className = "badge email";
    loginProviderEl.textContent = "Email/Password";
  }

  const favsRef = collection(db, "users", user.uid, "favorites");
  const favs = await getDocs(favsRef);
  document.getElementById("favoritesCount").textContent = favs.size;

  const commentCount = await countUserComments(user.uid);
  document.getElementById("commentsCount").textContent = commentCount;
});

// Edit Profile
editProfileBtn.addEventListener("click", () => {
  const user = auth.currentUser;
  if (user) {
    editName.value = user.displayName || "";
    editPhoto.value = user.photoURL || "";
    editModal.classList.remove("hidden");
    overlay.classList.remove("hidden");
  }
});

closeBtn.addEventListener("click", () => {
  editModal.classList.add("hidden");
  overlay.classList.add("hidden");
});

overlay.addEventListener("click", () => {
  editModal.classList.add("hidden");
  overlay.classList.add("hidden");
});

saveProfileBtn.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) return;

  try {
    await updateProfile(user, {
      displayName: editName.value.trim() || null,
      photoURL: editPhoto.value.trim() || null,
    });
    location.reload();
  } catch (error) {
    showAlert("Update Failed", error.message, "error");
  }
});

// 🔹 HAPUS AKUN — DENGAN LOADING & TOAST
deleteAccountBtn.addEventListener("click", () => {
  showAlert(
    "Confirm Delete",
    "Are you sure you want to delete your account? This action cannot be undone.",
    "error",
    () => {
      showAlert(
        "Final Confirmation",
        "All your favorites and comments will be permanently deleted. Are you absolutely sure?",
        "error",
        async () => {
          const user = auth.currentUser;
          if (!user) return;

          // Re-authenticate untuk email/password
          if (
            user.email &&
            user.providerData.some((p) => p.providerId === "password")
          ) {
            const password = prompt("To verify, please enter your password:");
            if (!password) return;

            try {
              const credential = EmailAuthProvider.credential(
                user.email,
                password
              );
              await reauthenticateWithCredential(user, credential);
            } catch (error) {
              showAlert(
                "Authentication Failed",
                "Incorrect password.",
                "error"
              );
              return;
            }
          }

          showLoading("Deleting your account and all data...");

          try {
            // 1. Hapus semua favorit
            const favoritesRef = collection(db, "users", user.uid, "favorites");
            const favoritesSnapshot = await getDocs(favoritesRef);
            const deleteFavorites = favoritesSnapshot.docs.map((doc) =>
              deleteDoc(doc.ref)
            );
            await Promise.all(deleteFavorites);

            // 2. Hapus semua komentar dari semua destinasi
            const destinationsRef = collection(db, "destinations");
            const destinationsSnapshot = await getDocs(destinationsRef);

            const deleteCommentsPromises = [];
            for (const destDoc of destinationsSnapshot.docs) {
              const commentsRef = collection(
                db,
                "destinations",
                destDoc.id,
                "comments"
              );
              const q = query(commentsRef, where("userId", "==", user.uid));
              const commentsSnapshot = await getDocs(q);

              commentsSnapshot.docs.forEach((doc) => {
                deleteCommentsPromises.push(deleteDoc(doc.ref));
              });
            }
            await Promise.all(deleteCommentsPromises);

            // 3. Hapus akun Auth
            await deleteUser(user);

            // ✅ SEMBUNYIKAN LOADING
            hideLoading();

            // ✅ REDIRECT DENGAN PARAMETER
            window.location.href = "index.html?deleted=true";
            
          } catch (error) {
            hideLoading();

            if (error.code === "auth/requires-recent-login") {
              showAlert(
                "Security Notice",
                "Please log out and log back in before deleting your account.",
                "error"
              );
            } else {
              showAlert("Delete Failed", error.message, "error");
            }
          }
        },
        () => {}
      );
    },
    () => {}
  );
});