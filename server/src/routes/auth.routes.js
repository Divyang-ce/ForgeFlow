const express = require("express");

const {
    register,
    login,
    forgotPassword,
    resetPassword,
    getProfile,
    updateProfile,
    changePassword,
    updateNotificationPreferences,
    getAdminDashboard
} = require("../controllers/auth.controller");

const {
    authenticate
} = require("../middleware/auth.middleware");

const {
    authorizeRoles
} = require("../middleware/role.middleware");

const router = express.Router();


// ==========================================
// PUBLIC ROUTES
// ==========================================

// Register new user
// Public registration always creates OPERATOR
router.post("/register", register);

// Login
router.post("/login", login);

// Forgot password (generates 15-min reset token)
router.post("/forgot-password", forgotPassword);

// Reset password using token
router.post("/reset-password/:token", resetPassword);


// ==========================================
// PROTECTED ROUTES
// ==========================================

// Get logged-in user's profile
router.get(
    "/profile",
    authenticate,
    getProfile
);


// Update logged-in user's profile (name, email, phone)
router.put(
    "/profile",
    authenticate,
    updateProfile
);

// Change logged-in user's password
router.put(
    "/change-password",
    authenticate,
    changePassword
);

// Update logged-in user's notification preferences
router.put(
    "/notification-preferences",
    authenticate,
    updateNotificationPreferences
);


// Admin dashboard
router.get(
    "/admin-dashboard",
    authenticate,
    authorizeRoles("ADMIN"),
    getAdminDashboard
);


module.exports = router;