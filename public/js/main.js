import { db, auth } from "./firebaseConfig.js";
import {
  collection,
  getDocs,
  addDoc,
  query,
  where,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/10.7.2/firebase-firestore.js  ";

import {
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.7.2/firebase-auth.js  ";

// DOM Elements
const destContainer = document.getElementById("destinations");
const favoritesList = document.getElementById("favoritesList");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const popup = document.getElementById("popup");
const popupDetail = document.getElementById("popupDetail");
const closePopup = document.getElementById("closePopup");
const filtersContainerPlaceholder = document.getElementById("countryFilters");
const navItems = document.querySelectorAll(".nav-item");
const pageTitle = document.getElementById("pageTitle");
const noFavorites = document.getElementById("noFavorites");

// Pages
const homePage = document.getElementById("homePage");
const favoritesPage = document.getElementById("favoritesPage");

// Sidebar & Hamburger
const sidebar = document.getElementById("sidebar");
const hamburgerBtn = document.getElementById("hamburger");
const overlay = document.getElementById("overlay");

// Auth UI
const signInBtn = document.getElementById("signInBtn");
const profileMenu = document.getElementById("profileMenu");
const profileIcon = document.getElementById("profileIcon");
const dropdownMenu = document.getElementById("dropdownMenu");
const signOutBtn = document.getElementById("signOutBtn");
const settingsBtn = document.querySelector(
  "#dropdownMenu .menu-item:nth-child(2)"
);

// State
let allDestinations = [];
let currentUser = null;
let activeCountry = "All";
let currentPage = "home";

// 🔹 Fungsi Toast Notifikasi
function showToast(message) {
  let toast = document.getElementById("custom-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "custom-toast";
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.remove("show");
  void toast.offsetWidth;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }, 3000);
}

// 🔹 Cek apakah user sudah login
function requireAuth() {
  if (!currentUser) {
    showToast("Please sign in first to add favorites or comments.");
    return false;
  }
  return true;
}

// 🔹 Render daftar favorit dari Firestore
async function renderFavorites() {
  if (!currentUser) {
    favoritesList.innerHTML = "";
    noFavorites.style.display = "block";
    noFavorites.textContent = "Sign in to see your favorites.";
    return;
  }

  try {
    const favsRef = collection(db, "users", currentUser.uid, "favorites");
    const snapshot = await getDocs(favsRef);
    const favorites = snapshot.docs.map((doc) => doc.data());

    if (favorites.length === 0) {
      noFavorites.style.display = "block";
      favoritesList.innerHTML = "";
      return;
    }

    noFavorites.style.display = "none";
    favoritesList.innerHTML = "";
    favorites.forEach((fav) => {
      const place = allDestinations.find((d) => d.id === fav.id);
      if (!place) return;

      const card = document.createElement("div");
      card.className = "favorite-card";
      card.dataset.id = fav.id;
      card.innerHTML = `
        <img src="${place.imageUrl}" alt="${place.name}">
        <h3>${place.name}</h3>
        <button class="remove-fav">🗑️</button>
      `;
      card.addEventListener("click", () => showPopup(place));
      card.querySelector(".remove-fav").addEventListener("click", (e) => {
        e.stopPropagation();
        showConfirmPopup(place.name, () => toggleFavorite(place));
      });
      favoritesList.appendChild(card);
    });
  } catch (error) {
    console.error("Error loading favorites:", error);
    noFavorites.textContent = "Failed to load favorites.";
    noFavorites.style.display = "block";
  }
}

// 🔹 Toggle favorite di Firestore
async function toggleFavorite(place) {
  if (!requireAuth()) return;

  const userId = currentUser.uid;
  const favRef = doc(db, "users", userId, "favorites", place.id);

  try {
    const favDoc = await getDoc(favRef);
    if (favDoc.exists()) {
      await deleteDoc(favRef);
      showToast(`Removed "${place.name}" from Favorites`);
    } else {
      await setDoc(favRef, {
        id: place.id,
        name: place.name,
        addedAt: new Date(),
      });
      showToast(`Added "${place.name}" to Favorites`);
    }
    if (currentPage === "favorites") renderFavorites();
    updateAllFavoriteButtons(place.id);
  } catch (error) {
    console.error("Error updating favorite:", error);
    showToast("Failed to update favorite.");
  }
}

// 🔹 Perbarui status tombol favorit di UI
async function updateAllFavoriteButtons(destinationId) {
  let isFav = false;
  if (currentUser) {
    const favRef = doc(
      db,
      "users",
      currentUser.uid,
      "favorites",
      destinationId
    );
    const favDoc = await getDoc(favRef);
    isFav = favDoc.exists();
  }

  document.querySelectorAll(`.card`).forEach((card) => {
    const favBtn = card.querySelector(".fav-btn");
    if (favBtn && favBtn.dataset.id === destinationId) {
      favBtn.classList.toggle("liked", isFav);
      favBtn.textContent = isFav ? "❤" : "♡";
    }
  });

  const popupToggleBtn = popupDetail.querySelector(".toggle-fav-btn");
  if (popupToggleBtn && popupToggleBtn.dataset.id === destinationId) {
    popupToggleBtn.textContent = isFav
      ? "❤ Remove from Favorites"
      : "♡ Add to Favorites";
  }

  const popupFavBtn = popupDetail.querySelector(".fav-btn");
  if (popupFavBtn && popupFavBtn.dataset.id === destinationId) {
    popupFavBtn.classList.toggle("liked", isFav);
    popupFavBtn.textContent = isFav ? "❤" : "♡";
  }
}

// 🔹 Render destinasi dengan status favorit
async function renderDestinations(data) {
  destContainer.innerHTML = "";
  if (data.length === 0) {
    destContainer.innerHTML =
      '<p class="no-results">No destinations found.</p>';
    return;
  }

  const userFavIds = new Set();
  if (currentUser) {
    try {
      const favsRef = collection(db, "users", currentUser.uid, "favorites");
      const snapshot = await getDocs(favsRef);
      snapshot.docs.forEach((doc) => userFavIds.add(doc.id));
    } catch (error) {
      console.warn("Could not load favorites for cards:", error);
    }
  }

  data.forEach((d) => {
    const isFav = userFavIds.has(d.id);
    const card = document.createElement("div");
    card.className = "card";
    card.dataset.id = d.id;
    card.innerHTML = `
      <img src="${d.imageUrl}" alt="${d.name}" />
      <h3>${d.name}</h3>
      <p>${d.country}</p>
      <p>⭐ ${d.rating}</p>
      <button class="fav-btn ${isFav ? "liked" : ""}" data-id="${d.id}">${
      isFav ? "❤" : "♡"
    }</button>
    `;
    card.style.position = "relative";

    card.addEventListener("click", (e) => {
      if (!e.target.classList.contains("fav-btn")) {
        e.stopPropagation(); // ✅ Penting!
        showPopup(d);
      }
    });

    const favBtn = card.querySelector(".fav-btn");
    favBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(d);
    });

    destContainer.appendChild(card);
  });
}

// 🔹 Popup detail destinasi
function showPopup(place) {
  let isFav = false;
  if (currentUser) {
    const favRef = doc(db, "users", currentUser.uid, "favorites", place.id);
    getDoc(favRef).then((doc) => {
      isFav = doc.exists();
      const btn = popupDetail.querySelector(".toggle-fav-btn");
      if (btn) {
        btn.textContent = isFav
          ? "❤ Remove from Favorites"
          : "♡ Add to Favorites";
      }
    });
  }

  const similarPlaces = allDestinations.filter(
    (d) =>
      d.id !== place.id &&
      ((d.tags &&
        place.tags &&
        d.tags.some((tag) => place.tags.includes(tag))) ||
        (place.similar && place.similar.includes(d.name)))
  );

  popupDetail.innerHTML = `
    <div class="popup-content">
      <img src="${place.imageUrl}" alt="${place.name}" />
      <div class="popup-detail-content">
        <h2 data-id="${place.id}">${place.name}</h2>
        <p>${place.description}</p>
        <a href="${
          place.locationUrl
        }" target="_blank" class="location-link">📍 View Location</a>

        <button class="toggle-fav-btn" data-id="${place.id}">
          ${isFav ? "❤ Remove from Favorites" : "♡ Add to Favorites"}
        </button>

        <div class="section-container">
          <h3 class="section-title">Things to do:</h3>
          <ul class="section-list">
            ${
              place.thingsToDo?.map((item) => `<li>${item}</li>`).join("") ||
              "<li>No data</li>"
            }
          </ul>
        </div>

        <div class="section-container">
          <h3 class="section-title">Similar Locations:</h3>
          <div class="similar-container">
            ${
              similarPlaces.length > 0
                ? similarPlaces
                    .map(
                      (s) => `
                  <div class="similar-card" data-id="${s.id}">
                    <img src="${s.imageUrl}" alt="${s.name}">
                    <h4>${s.name}</h4>
                    <p>⭐ ${s.rating}</p>
                  </div>
                `
                    )
                    .join("")
                : "<p>There are no similar locations</p>"
            }
          </div>
        </div>

        <div class="section-container">
          <h3 class="section-title">User Comments:</h3>
          <div id="commentsList" class="comments-list-horizontal"></div>
          <div class="comment-form">
            <textarea id="userComment" placeholder="Write your comment here..."></textarea>
            <button id="submitComment">Submit Comment</button>
          </div>
        </div>
      </div>
    </div>
  `;

  popup.classList.remove("hidden");

  renderComments(place.id);

  const submitCommentBtn = popupDetail.querySelector("#submitComment");
  const userCommentInput = popupDetail.querySelector("#userComment");

  if (submitCommentBtn) {
    submitCommentBtn.addEventListener("click", async () => {
      const userComment = userCommentInput.value.trim();
      if (!userComment) {
        alert("Please write a comment.");
        return;
      }
      if (!requireAuth()) return;

      try {
        const commentsRef = collection(
          db,
          "destinations",
          place.id,
          "comments"
        );
        await addDoc(commentsRef, {
          userId: currentUser.uid,
          userName:
            currentUser.displayName ||
            (currentUser.email ? currentUser.email.split("@")[0] : "Traveler"),
          comment: userComment,
          date: new Date().toISOString(),
        });
        await renderComments(place.id);
        userCommentInput.value = "";
        showToast("Comment added!");
      } catch (error) {
        console.error("Error saving comment:", error);
        showToast("Failed to post comment.");
      }
    });
  }

  const closeBtn = document.createElement("span");
  closeBtn.id = "closePopup";
  closeBtn.textContent = "×";
  popupDetail.appendChild(closeBtn);
  closeBtn.addEventListener("click", () => {
    popup.classList.add("hidden");
    closeBtn.remove();
  });

  const toggleBtn = popupDetail.querySelector(".toggle-fav-btn");
  if (toggleBtn) {
    toggleBtn.onclick = () => toggleFavorite(place);
  }

  popupDetail.querySelectorAll(".similar-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      e.stopPropagation(); // ✅ Penting!
      const id = card.dataset.id;
      const similarPlace = allDestinations.find((d) => d.id === id);
      if (similarPlace) showPopup(similarPlace);
    });
  });
}

// 🔹 Render komentar — DENGAN IKON MODERN & NAMA ASLI
async function renderComments(destinationId) {
  const commentsList = document.getElementById("commentsList");
  if (!commentsList) return;

  commentsList.innerHTML = "<p>Loading comments...</p>";
  try {
    const commentsRef = collection(
      db,
      "destinations",
      destinationId,
      "comments"
    );
    const q = query(commentsRef);
    const snapshot = await getDocs(q);
    const comments = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    if (comments.length === 0) {
      commentsList.innerHTML =
        "<p>No comments yet. Be the first to comment!</p>";
      return;
    }

    commentsList.innerHTML = "";
    comments.forEach((comment) => {
      const isOwner = currentUser && currentUser.uid === comment.userId;

      const div = document.createElement("div");
      div.className = "comment-item-horizontal";
      div.dataset.commentId = comment.id;
      div.dataset.destinationId = destinationId;

      // Tentukan kelas untuk styling berbeda antara komentar user sendiri dan orang lain
      const isCurrentUserComment =
        currentUser && currentUser.uid === comment.userId;
      const commentClass = isCurrentUserComment
        ? "my-comment"
        : "other-comment";

      // Format tanggal: MM/DD/YYYY, HH:MM AM/PM
      const date = new Date(comment.date);
      const formattedDate = date.toLocaleString("en-US", {
        month: "numeric",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });

      // ✅ Tampilkan nama asli — TANPA UPPERCASE
      const displayName = comment.userName;

      // Ikon Edit Modern
      const editIcon = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="#D4AF37" viewBox="0 0 24 24">
          <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
        </svg>
      `;

      // Ikon Delete Modern
      const deleteIcon = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="#e74c3c" viewBox="0 0 24 24">
          <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
        </svg>
      `;

      div.innerHTML = `
        <div class="comment-header-horizontal ${commentClass}">
          <span class="comment-user-horizontal">${displayName}</span>
          <span class="comment-date-horizontal">${formattedDate}</span>
        </div>
        <p class="comment-text-horizontal">${comment.comment}</p>
        ${
          isOwner
            ? `
          <div class="comment-actions">
            <button class="edit-comment-btn" data-id="${comment.id}" title="Edit comment">${editIcon}</button>
            <button class="delete-comment-btn" data-id="${comment.id}" title="Delete comment">${deleteIcon}</button>
          </div>
        `
            : ""
        }
      `;
      commentsList.appendChild(div);

      // Event listener untuk edit & hapus (hanya untuk pemilik)
      if (isOwner) {
        const editBtn = div.querySelector(".edit-comment-btn");
        const deleteBtn = div.querySelector(".delete-comment-btn");

        editBtn.addEventListener("click", () => {
          enterEditMode(div, comment.comment);
        });

        deleteBtn.addEventListener("click", () => {
          showDeleteModal(destinationId, comment.id, comment.userName);
        });
      }
    });
  } catch (error) {
    console.error("Error loading comments:", error);
    commentsList.innerHTML = "<p>Failed to load comments.</p>";
  }
}

// 🔹 Masuk Mode Edit — Ganti teks jadi textarea
function enterEditMode(commentElement, currentText) {
  const textElement = commentElement.querySelector(".comment-text-horizontal");
  const actionsElement = commentElement.querySelector(".comment-actions");

  const destinationId = commentElement.dataset.destinationId;
  const commentId = commentElement.dataset.commentId;

  textElement.innerHTML = `
    <textarea class="edit-comment-textarea">${currentText}</textarea>
    <div class="edit-comment-controls">
      <button class="btn btn-primary save-edit-btn">Save</button>
      <button class="btn btn-secondary cancel-edit-btn">Cancel</button>
    </div>
  `;

  actionsElement.style.display = "none";

  const saveBtn = textElement.querySelector(".save-edit-btn");
  const cancelBtn = textElement.querySelector(".cancel-edit-btn");
  const textarea = textElement.querySelector(".edit-comment-textarea");

  saveBtn.addEventListener("click", async () => {
    const newText = textarea.value.trim();
    if (!newText || newText === currentText) {
      exitEditMode(commentElement, currentText, actionsElement);
      return;
    }

    try {
      const commentRef = doc(
        db,
        "destinations",
        destinationId,
        "comments",
        commentId
      );
      const commentDoc = await getDoc(commentRef);

      if (
        !commentDoc.exists() ||
        commentDoc.data().userId !== currentUser.uid
      ) {
        showToast("You can only edit your own comments.");
        exitEditMode(commentElement, currentText, actionsElement);
        return;
      }

      await setDoc(commentRef, {
        ...commentDoc.data(),
        comment: newText,
        edited: true,
      });

      showToast("Comment updated!");
      renderComments(destinationId);
    } catch (error) {
      console.error("Error saving edit:", error);
      showToast("Failed to update comment.");
      exitEditMode(commentElement, currentText, actionsElement);
    }
  });

  cancelBtn.addEventListener("click", () => {
    exitEditMode(commentElement, currentText, actionsElement);
  });
}

// 🔹 Keluar Mode Edit — Kembali ke tampilan normal
function exitEditMode(commentElement, originalText, actionsElement) {
  const textElement = commentElement.querySelector(".comment-text-horizontal");
  textElement.textContent = originalText;
  actionsElement.style.display = "flex";
}

// 🔹 Hapus Komentar — LANGSUNG HAPUS DARI FIRESTORE
async function deleteComment(destinationId, commentId, userName) {
  if (!requireAuth()) return;

  try {
    const commentRef = doc(
      db,
      "destinations",
      destinationId,
      "comments",
      commentId
    );
    const commentDoc = await getDoc(commentRef);

    if (!commentDoc.exists()) {
      showToast("Comment not found.");
      return;
    }

    if (commentDoc.data().userId !== currentUser.uid) {
      showToast("You can only delete your own comments.");
      return;
    }

    await deleteDoc(commentRef);
    showToast("Comment deleted.");
    renderComments(destinationId);
  } catch (error) {
    console.error("Error deleting comment:", error);
    showToast("Failed to delete comment.");
  }
}

// 🔹 Show Delete Modal
function showDeleteModal(destinationId, commentId, userName) {
  const modal = document.createElement("div");
  modal.className = "comment-modal";
  modal.innerHTML = `
    <div class="modal-content">
      <h3>🗑️ Delete Comment</h3>
      <p>Are you sure you want to delete your comment?</p>
      <div class="btn-group">
        <button class="btn btn-secondary" id="cancelDeleteBtn">Cancel</button>
        <button class="btn btn-primary" id="confirmDeleteBtn">Delete</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const confirmBtn = modal.querySelector("#confirmDeleteBtn");
  const cancelBtn = modal.querySelector("#cancelDeleteBtn");

  confirmBtn.addEventListener("click", () => {
    deleteComment(destinationId, commentId, userName);
    modal.remove();
  });

  cancelBtn.addEventListener("click", () => {
    modal.remove();
  });

  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.remove();
  });
}

// 🔹 Popup konfirmasi (tidak berubah)
function showConfirmPopup(message, onConfirm, onCancel = () => {}) {
  const confirmPopup = document.createElement("div");
  confirmPopup.id = "confirmPopup";
  confirmPopup.className = "popup";
  confirmPopup.innerHTML = `
    <div class="popup-content" style="
      background: white;
      border-radius: 20px;
      padding: 24px;
      max-width: 500px;
      width: 90%;
      box-shadow: 0 4px 20px rgba(0,0,0,0.1);
      position: relative;
      font-family: 'Poppins', Arial, sans-serif;
      display: flex;
      flex-direction: column;
      gap: 20px;
    ">

      <div style="
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        margin-bottom: 10px;
        position: relative;
      ">
        <span style="font-size: 20px; color: #D4AF37;">⚠️</span>
        <h3 style="
          margin: 0;
          font-size: 1.1rem;
          font-weight: 600;
          color: #1A1A1A;
        ">Confirmation</h3>
        <span id="closeConfirm" style="
          position: absolute;
          top: 0;
          right: 0;
          font-size: 20px;
          cursor: pointer;
          color: #888;
          background: #F0F0F0;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background 0.2s, color 0.2s;
        ">&times;</span>
      </div>

      <p style="
        margin: 0;
        color: #666;
        font-size: 0.95rem;
        line-height: 1.5;
        text-align: center;
      ">
        Are you sure you want to remove "${message}" from Favorites?
      </p>

      <div style="
        display: flex;
        gap: 12px;
        justify-content: space-between;
      ">
        <button id="confirmBtn" style="
          flex: 1;
          padding: 12px 20px;
          background: #D4AF37;
          color: white;
          border: none;
          border-radius: 12px;
          cursor: pointer;
          font-weight: 600;
          font-size: 0.95rem;
          transition: background 0.2s;
        ">Delete</button>
        <button id="cancelBtn" style="
          flex: 1;
          padding: 12px 20px;
          background: #F0F0F0;
          color: #1A1A1A;
          border: none;
          border-radius: 12px;
          cursor: pointer;
          font-weight: 600;
          font-size: 0.95rem;
          transition: background 0.2s;
        ">Cancel</button>
      </div>

    </div>
  `;

  document.body.appendChild(confirmPopup);

  const closeBtn = confirmPopup.querySelector("#closeConfirm");
  closeBtn.addEventListener("click", () => {
    document.body.removeChild(confirmPopup);
    onCancel();
  });

  const confirmBtn = confirmPopup.querySelector("#confirmBtn");
  confirmBtn.addEventListener("click", () => {
    document.body.removeChild(confirmPopup);
    onConfirm();
  });

  const cancelBtn = confirmPopup.querySelector("#cancelBtn");
  cancelBtn.addEventListener("click", () => {
    document.body.removeChild(confirmPopup);
    onCancel();
  });

  confirmPopup.addEventListener("click", (e) => {
    if (e.target === confirmPopup) {
      document.body.removeChild(confirmPopup);
      onCancel();
    }
  });
}

// 🔹 Load destinations — DIPERBAIKI (URUTAN TETAP)
async function loadDestinations() {
  try {
    const snapshot = await getDocs(collection(db, "destinations"));
    allDestinations = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })).sort((a, b) => a.name.localeCompare(b.name)); // ✅ Urutkan berdasarkan nama

    renderFilters(allDestinations);
    renderDestinations(allDestinations); // ✅ Selalu gunakan data yang sudah diurutkan
  } catch (error) {
    console.error("❌ Failed to load destinations:", error);
    destContainer.innerHTML = "<p>Failed to load destination data.</p>";
  }
}

// 🔹 Render filters
function renderFilters(data) {
  const parent = filtersContainerPlaceholder.parentElement;
  const wrapper = document.createElement("div");
  wrapper.className = "filters-wrapper";
  const scrollLeft = document.createElement("button");
  scrollLeft.id = "scrollLeft";
  scrollLeft.className = "scroll-btn hidden";
  scrollLeft.textContent = "‹";
  const filtersContainer = document.createElement("div");
  filtersContainer.id = "countryFilters";
  filtersContainer.className = "filters";
  const scrollRight = document.createElement("button");
  scrollRight.id = "scrollRight";
  scrollRight.className = "scroll-btn";
  scrollRight.textContent = "›";
  wrapper.append(scrollLeft, filtersContainer, scrollRight);
  parent.replaceChild(wrapper, filtersContainerPlaceholder);

  const countries = [...new Set(data.map((d) => d.country))].sort();
  const allBtn = document.createElement("button");
  allBtn.textContent = "All Countries";
  allBtn.dataset.country = "All";
  allBtn.classList.add("active");
  filtersContainer.appendChild(allBtn);

  countries.forEach((country) => {
    const btn = document.createElement("button");
    btn.textContent = country;
    btn.dataset.country = country;
    filtersContainer.appendChild(btn);
  });

  filtersContainer.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      filtersContainer.querySelector(".active")?.classList.remove("active");
      btn.classList.add("active");
      activeCountry = btn.dataset.country;
      const filtered =
        activeCountry === "All"
          ? allDestinations
          : allDestinations.filter((d) => d.country === activeCountry);
      renderDestinations(filtered);
    });
  });

  function updateScrollButtons() {
    const {
      scrollLeft: currentScroll,
      scrollWidth,
      clientWidth,
    } = filtersContainer;
    scrollLeft.classList.toggle("hidden", currentScroll <= 0);
    scrollRight.classList.toggle(
      "hidden",
      currentScroll + clientWidth >= scrollWidth - 2
    );
  }

  scrollLeft.addEventListener("click", () =>
    filtersContainer.scrollBy({ left: -150, behavior: "smooth" })
  );
  scrollRight.addEventListener("click", () =>
    filtersContainer.scrollBy({ left: 150, behavior: "smooth" })
  );
  filtersContainer.addEventListener("scroll", updateScrollButtons);
  setTimeout(updateScrollButtons, 50);
}

function performSearch() {
  const term = searchInput.value.toLowerCase().trim();

  if (currentPage === "home") {
    let filteredByCountry = allDestinations;

    // Terapkan filter negara aktif
    if (activeCountry !== "All") {
      filteredByCountry = allDestinations.filter(
        (d) => d.country === activeCountry
      );
    }

    // Jika tidak ada kata kunci, tampilkan semua berdasarkan filter negara
    if (!term) {
      renderDestinations(filteredByCountry);
      return;
    }

    // Filter berdasarkan nama atau negara
    const finalFiltered = filteredByCountry.filter(
      (d) =>
        d.name.toLowerCase().includes(term) ||
        d.country.toLowerCase().includes(term)
    ).sort((a, b) => a.name.localeCompare(b.name));

    renderDestinations(finalFiltered);
  } else if (currentPage === "favorites") {
    searchFavorites(term);
  }
}

// 🔹 Cari di daftar favorit — DIPERBAIKI (URUTAN TETAP)
async function searchFavorites(term) {
  if (!currentUser) {
    noFavorites.style.display = "block";
    noFavorites.textContent = "Sign in to see your favorites.";
    favoritesList.innerHTML = "";
    return;
  }

  try {
    const favsRef = collection(db, "users", currentUser.uid, "favorites");
    const snapshot = await getDocs(favsRef);
    const favorites = snapshot.docs.map((doc) => doc.data());

    if (favorites.length === 0) {
      noFavorites.style.display = "block";
      favoritesList.innerHTML = "";
      return;
    }

    // Cari destinasi yang sesuai dengan term
    const matchingFavorites = favorites.filter((fav) => {
      const place = allDestinations.find((d) => d.id === fav.id);
      if (!place) return false;
      return (
        place.name.toLowerCase().includes(term) ||
        place.country.toLowerCase().includes(term)
      );
    }).sort((a, b) => {
      const placeA = allDestinations.find(d => d.id === a.id);
      const placeB = allDestinations.find(d => d.id === b.id);
      return placeA?.name.localeCompare(placeB?.name) || 0;
    });

    if (matchingFavorites.length === 0) {
      noFavorites.style.display = "block";
      noFavorites.textContent = term
        ? "No favorites match your search."
        : "No favorites found.";
      favoritesList.innerHTML = "";
      return;
    }

    // Render hasil
    noFavorites.style.display = "none";
    favoritesList.innerHTML = "";
    matchingFavorites.forEach((fav) => {
      const place = allDestinations.find((d) => d.id === fav.id);
      if (!place) return;

      const card = document.createElement("div");
      card.className = "favorite-card";
      card.dataset.id = fav.id;
      card.innerHTML = `
        <img src="${place.imageUrl}" alt="${place.name}">
        <h3>${place.name}</h3>
        <button class="remove-fav">🗑️</button>
      `;
      card.addEventListener("click", () => showPopup(place));
      card.querySelector(".remove-fav").addEventListener("click", (e) => {
        e.stopPropagation();
        showConfirmPopup(place.name, () => toggleFavorite(place));
      });
      favoritesList.appendChild(card);
    });
  } catch (error) {
    console.error("Error searching favorites:", error);
    noFavorites.textContent = "Failed to search favorites.";
    noFavorites.style.display = "block";
  }
}

searchBtn.addEventListener("click", performSearch);
searchInput.addEventListener("keyup", (e) => {
  if (e.key === "Enter") performSearch();
});
searchInput.addEventListener("input", performSearch);

// Navigation
navItems.forEach((item) => {
  item.addEventListener("click", () => {
    navItems.forEach((i) => i.classList.remove("active"));
    item.classList.add("active");
    homePage.classList.remove("active");
    favoritesPage.classList.remove("active");
    const page = item.dataset.page;
    if (page === "home") {
      homePage.classList.add("active");
      pageTitle.textContent = "Home";
      currentPage = "home";
    } else if (page === "favorites") {
      favoritesPage.classList.add("active");
      pageTitle.textContent = "Favorite";
      currentPage = "favorites";
      renderFavorites();
    }
    if (page === "home") {
      searchInput.placeholder = "Search...";
    } else if (page === "favorites") {
      searchInput.placeholder = "Search your favorites...";
    }
    if (window.innerWidth <= 900) toggleSidebar(false);
  });
});

// Sidebar
function toggleSidebar(open = null) {
  const isOpen = sidebar.classList.contains("open");
  open = open ?? !isOpen;
  if (open) {
    sidebar.classList.add("open");
    overlay.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  } else {
    sidebar.classList.remove("open");
    overlay.classList.add("hidden");
    document.body.style.overflow = "";
  }
}

hamburgerBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleSidebar(true);
});

// ✅ Tutup sidebar saat klik overlay
overlay.addEventListener("click", () => {
  toggleSidebar(false);
});

// ✅ Tutup popup saat klik di luar konten
popup.addEventListener("click", (e) => {
  if (e.target === popup) {
    popup.classList.add("hidden");
    // Hapus tombol close jika dibuat dinamis
    const closeBtn = popupDetail.querySelector("#closePopup");
    if (closeBtn) closeBtn.remove();
  }
});

// Tutup popup dengan tombol close (jika ada)
if (closePopup) {
  closePopup.addEventListener("click", () => {
    popup.classList.add("hidden");
    const closeBtn = popupDetail.querySelector("#closePopup");
    if (closeBtn) closeBtn.remove();
  });
}

window.addEventListener("resize", () => {
  if (window.innerWidth > 900) {
    sidebar.classList.remove("open");
    overlay.classList.add("hidden");
    document.body.style.overflow = "";
  }
});

// 🔹 AUTH STATE HANDLER
onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (user) {
    signInBtn.classList.add("hidden");
    profileMenu.classList.remove("hidden");

    const userNameEl = document.getElementById("dropdownUserName");
    if (userNameEl) {
      userNameEl.textContent =
        user.displayName || (user.email ? user.email.split("@")[0] : "User");
    }

    const avatarImg = document.getElementById("profileAvatar");
    if (avatarImg) {
      if (user.photoURL) {
        avatarImg.src = user.photoURL;
        avatarImg.alt = user.displayName || "User";
      } else {
        avatarImg.src =
          "https://ui-avatars.com/api/?name=" +
          encodeURIComponent(user.displayName || "User") +
          "&background=D4AF37&color=fff&size=40";
        avatarImg.alt = "Default Avatar";
      }
    }
  } else {
    signInBtn.classList.remove("hidden");
    profileMenu.classList.add("hidden");
  }
  if (currentPage === "favorites") {
    renderFavorites();
  }
});

// 🔹 Auth UI Events
signInBtn.addEventListener("click", () => {
  window.location.href = "login.html";
});

profileIcon.addEventListener("click", () => {
  dropdownMenu.classList.toggle("hidden");
});

if (settingsBtn) {
  settingsBtn.addEventListener("click", () => {
    window.location.href = "settings.html";
  });
}

signOutBtn.addEventListener("click", async () => {
  try {
    await signOut(auth);
    showToast("You have been signed out successfully.");
    setTimeout(() => {
      window.location.href = "index.html";
    }, 1500);
  } catch (error) {
    console.error("Error signing out:", error);
    showToast("Failed to sign out.");
  }
});

// 🔹 Init
loadDestinations(); 