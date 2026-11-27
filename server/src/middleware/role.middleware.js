/**
 * Role-based Authorization Middleware
 * Restricts route access to specified user roles
 * @param  {...string} allowedRoles - List of allowed roles (e.g. 'admin', 'manager')
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before role authorization.',
      });
    }

    const userRole = req.user.role ? req.user.role.toUpperCase() : '';
    const normalizedRoles = allowedRoles.map((r) => r.toUpperCase());

    if (!normalizedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Role '${req.user.role}' is not authorized to access this resource.`,
      });
    }

    next();
  };
};

module.exports = {
  authorizeRoles,
};

