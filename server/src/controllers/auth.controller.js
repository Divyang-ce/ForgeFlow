const User = require("../models/user.model");

// ==========================================
// REGISTER
// ==========================================
const register = async (req, res, next) => {
    try {
        const { name, email, password, phone } = req.body;

        // Basic validation
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required"
            });
        }

        // Validate password length (matches change-password & admin user creation)
        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters long"
            });
        }

        // Normalize email
        const normalizedEmail = email.toLowerCase().trim();

        // Check existing user
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "User with this email already exists"
            });
        }

        /*
         * IMPORTANT SECURITY RULE:
         *
         * 1. Never accept role from req.body (always OPERATOR).
         * 2. Require ADMIN approval (isActive: false) before a publicly
         *    registered user can sign in and view company business data.
         */
        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password,
            phone,
            role: "OPERATOR",
            isActive: false
        });

        return res.status(201).json({
            success: true,
            message: "Account created successfully. An administrator must activate your account before you can sign in.",
            pendingApproval: true,
            data: {
                user: user.toJSON()
            }
        });

    } catch (error) {
        next(error);
    }
};


// ==========================================
// LOGIN
// ==========================================
const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        // Basic validation
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        /*
         * password has select:false in User model.
         * Therefore explicitly select it for login.
         */
        const user = await User.findOne({
            email: normalizedEmail
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Check whether account is active
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive. Please contact administrator."
            });
        }

        // Compare password
        const isPasswordCorrect = await user.comparePassword(password);

        if (!isPasswordCorrect) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Generate JWT
        const token = user.generateAuthToken();

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user: user.toJSON(),
                token
            }
        });

    } catch (error) {
        next(error);
    }
};


// ==========================================
// GET PROFILE
// ==========================================
const getProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                user
            }
        });

    } catch (error) {
        next(error);
    }
};


// ==========================================
// UPDATE PROFILE (name, email, phone)
// Role and password can NOT be changed here.
// ==========================================
const updateProfile = async (req, res, next) => {
    try {
        const { name, email, phone } = req.body;

        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        if (name !== undefined) {
            if (typeof name !== "string" || !name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Name is required"
                });
            }

            user.name = name.trim();
        }

        if (phone !== undefined) {
            user.phone = String(phone).trim();
        }

        if (email !== undefined) {
            const normalizedEmail = String(email).toLowerCase().trim();

            if (!normalizedEmail) {
                return res.status(400).json({
                    success: false,
                    message: "Email is required"
                });
            }

            if (normalizedEmail !== user.email) {
                const emailTaken = await User.findOne({
                    email: normalizedEmail,
                    _id: { $ne: user._id }
                });

                if (emailTaken) {
                    return res.status(409).json({
                        success: false,
                        message: "This email is already used by another account"
                    });
                }

                user.email = normalizedEmail;
            }
        }

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: {
                user
            }
        });

    } catch (error) {
        next(error);
    }
};


// ==========================================
// CHANGE PASSWORD
// ==========================================
const changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            !currentPassword ||
            !newPassword
        ) {
            return res.status(400).json({
                success: false,
                message: "Current password and new password are required"
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 8 characters long"
            });
        }

        if (newPassword === currentPassword) {
            return res.status(400).json({
                success: false,
                message: "New password must be different from the current password"
            });
        }

        // password has select:false in the model, so ask for it explicitly
        const user = await User.findById(req.user._id).select("+password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const isMatch = await user.comparePassword(currentPassword);

        // NOTE: 400, not 401 - the frontend logs the user out on any 401.
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: "Current password is incorrect"
            });
        }

        user.password = newPassword; // hashed by the model's pre-save hook
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Password changed successfully"
        });

    } catch (error) {
        next(error);
    }
};


// ==========================================
// UPDATE NOTIFICATION PREFERENCES (PER USER)
// ==========================================
const updateNotificationPreferences = async (req, res, next) => {
    try {
        const { lowStock, production, quality, dispatch } = req.body;
        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const current = user.notificationPrefs || {};
        user.notificationPrefs = {
            lowStock: typeof lowStock === "boolean" ? lowStock : (current.lowStock ?? true),
            production: typeof production === "boolean" ? production : (current.production ?? true),
            quality: typeof quality === "boolean" ? quality : (current.quality ?? true),
            dispatch: typeof dispatch === "boolean" ? dispatch : (current.dispatch ?? false),
        };

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Notification preferences saved",
            data: {
                user: user.toJSON(),
                notificationPrefs: user.notificationPrefs
            }
        });
    } catch (error) {
        next(error);
    }
};


// ==========================================
// ADMIN DASHBOARD
// ==========================================
const getAdminDashboard = async (req, res, next) => {
    try {
        return res.status(200).json({
            success: true,
            message: "Welcome to Admin Dashboard",
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                role: req.user.role
            }
        });

    } catch (error) {
        next(error);
    }
};


module.exports = {
    register,
    login,
    getProfile,
    updateProfile,
    changePassword,
    updateNotificationPreferences,
    getAdminDashboard
};