const jwt = require("jsonwebtoken");
const User = require("../models/user.model");


// ==========================================
// AUTHENTICATION MIDDLEWARE
// ==========================================
const authenticate = async (req, res, next) => {
    try {
        // --------------------------------------
        // 1. Get Authorization header
        // --------------------------------------
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                success: false,
                message: "Access denied. No token provided."
            });
        }


        // --------------------------------------
        // 2. Check Bearer format
        // --------------------------------------
        if (!authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Invalid authorization format. Use Bearer token."
            });
        }


        // --------------------------------------
        // 3. Extract token
        // --------------------------------------
        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is required"
            });
        }


        // --------------------------------------
        // 4. Verify JWT
        // --------------------------------------
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );


        // --------------------------------------
        // 5. Validate decoded token
        // --------------------------------------
        if (!decoded || !decoded.id) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token"
            });
        }


        // --------------------------------------
        // 6. Find user in database
        // --------------------------------------
        const mongoose = require('mongoose');
        let user;

        if (mongoose.connection && mongoose.connection.readyState === 1) {
            user = await User.findById(decoded.id);

            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "User associated with this token no longer exists"
                });
            }

            // --------------------------------------
            // 7. Check account status
            // --------------------------------------
            if (!user.isActive) {
                return res.status(403).json({
                    success: false,
                    message: "Your account is inactive. Please contact administrator."
                });
            }
        } else if (process.env.NODE_ENV === 'test') {
            // Test-only: automated tests run with mocked models and no DB.
            // Never trust the token alone outside of tests.
            user = {
                _id: decoded.id,
                role: decoded.role || 'OPERATOR',
                isActive: true,
            };
        } else {
            return res.status(503).json({
                success: false,
                message: "Service temporarily unavailable. Database is not connected."
            });
        }


        // --------------------------------------
        // 8. Attach user to request
        // --------------------------------------
        req.user = user;

        // Continue to controller
        next();

    } catch (error) {

        // --------------------------------------
        // JWT errors
        // --------------------------------------
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Authentication token has expired"
            });
        }

        if (error.name === "JsonWebTokenError") {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token"
            });
        }

        // Other errors
        next(error);
    }
};


module.exports = {
    authenticate
};