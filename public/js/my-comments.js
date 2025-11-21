import { auth, db } from "./firebaseConfig.js";
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  updateDoc,
  deleteDoc,
} from "https://www.gstatic.com/firebasejs/10.7.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.2/firebase-auth.js";

// DOM
const commentsContainer = document.getElementById("commentsContainer");
const editModal = document.getElementById("editModal");
const editCommentText = document.getElementById("editCommentText");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const saveEditBtn = document.getElementById("saveEditBtn");

let currentEditComment = null;

// Format tanggal
function formatDate(timestamp) {
  if (!timestamp) return "Just now";
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

// Escape HTML
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Toast (diperbaiki posisi & gaya)
function showToast(message) {
  let toast = document.getElementById("custom-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "custom-toast";
    toast.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: white;
      color: #333;
      padding: 12px 20px;
      border-radius: 10px;
      font-family: 'Arial', sans-serif;
      font-size: 0.95rem;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 9999;
      opacity: 0;
      transform: translateY(20px);
      transition: opacity 0.3s, transform 0.3s;
      max-width: 320px;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = "0";
  toast.style.transform = "translateY(20px)";
  setTimeout(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
  }, 10);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(20px)";
    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 300);
  }, 2500);
}

// Render komentar
async function renderComments(userId) {
  const container = document.getElementById("commentsContainer");
  container.innerHTML = `
    <div class="loading">
      <div class="spinner"></div>
      <p>Loading your comments...</p>
    </div>
  `;

  try {
    const destinationsRef = collection(db, "destinations");
    const destinationsSnapshot = await getDocs(destinationsRef);
    const allComments = [];

    for (const destDoc of destinationsSnapshot.docs) {
      const commentsRef = collection(db, "destinations", destDoc.id, "comments");
      const q = query(commentsRef, where("userId", "==", userId));
      const commentsSnapshot = await getDocs(q);

      for (const commentDoc of commentsSnapshot.docs) {
        const data = commentDoc.data();
        allComments.push({
          id: commentDoc.id,
          ref: doc(db, "destinations", destDoc.id, "comments", commentDoc.id),
          comment: data.comment || "",
          timestamp: data.timestamp,
          destinationName: destDoc.data().name || "Unknown Destination",
        });
      }
    }

    allComments.sort((a, b) => {
      const dateA = a.timestamp?.toDate?.() || new Date(a.timestamp);
      const dateB = b.timestamp?.toDate?.() || new Date(b.timestamp);
      return dateB - dateA;
    });

    if (allComments.length === 0) {
      container.innerHTML = `
        <div class="no-comments">
          <p>You haven’t posted any comments yet.</p>
        </div>
      `;
      return;
    }

    let html = `<div class="comments-list">`;
    allComments.forEach(comment => {
      const dateStr = formatDate(comment.timestamp);
      const safeComment = escapeHtml(comment.comment).replace(/\n/g, "<br>");
      html += `
        <div class="comment-card">
          <div class="comment-header">
            <span class="destination-title">${escapeHtml(comment.destinationName)}</span>
            <span class="comment-date">${dateStr}</span>
          </div>
          <p class="comment-text">${safeComment}</p>
          <div class="comment-actions">
            <button class="btn btn-edit" data-id="${comment.id}">Edit</button>
            <button class="btn btn-delete" data-id="${comment.id}">Delete</button>
          </div>
        </div>
      `;
    });
    html += `</div>`;
    container.innerHTML = html;

    // Pasang listener
    document.querySelectorAll(".btn-edit").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        const comment = allComments.find(c => c.id === id);
        if (comment) {
          currentEditComment = comment;
          editCommentText.value = comment.comment;
          editModal.classList.add("active");
        }
      });
    });

    document.querySelectorAll(".btn-delete").forEach(btn => {
      btn.addEventListener("click", async () => {
        if (!confirm("Delete this comment? This action cannot be undone.")) return;
        const id = btn.dataset.id;
        const comment = allComments.find(c => c.id === id);
        if (!comment) return;

        try {
          await deleteDoc(comment.ref);
          showToast("Comment deleted.");
          renderComments(userId);
        } catch (err) {
          console.error("Delete error:", err);
          showToast("Failed to delete comment.");
        }
      });
    });

  } catch (error) {
    console.error("Load comments error:", error);
    container.innerHTML = `
      <div class="no-comments">
        <p>Failed to load comments. Please try again later.</p>
      </div>
    `;
    showToast("Unable to load comments.");
  }
}

// Modal
cancelEditBtn?.addEventListener("click", () => {
  editModal.classList.remove("active");
  currentEditComment = null;
});

saveEditBtn?.addEventListener("click", async () => {
  if (!currentEditComment) return;
  const text = editCommentText.value.trim();
  if (!text) {
    showToast("Comment cannot be empty.");
    return;
  }

  try {
    await updateDoc(currentEditComment.ref, { comment: text, edited: true });
    showToast("Comment updated.");
    editModal.classList.remove("active");
    const user = auth.currentUser;
    if (user) renderComments(user.uid);
  } catch (err) {
    console.error("Update error:", err);
    showToast("Failed to update comment.");
  }
});

// Auth
onAuthStateChanged(auth, (user) => {
  if (!user) {
    showToast("You must be logged in.");
    setTimeout(() => window.location.href = "index.html", 1500);
    return;
  }
  renderComments(user.uid);
});