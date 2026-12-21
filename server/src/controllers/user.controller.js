const {
  User,
  ProductionBatch,
  QualityInspection,
  Rejection,
  InventoryTransaction,
  Notification,
} = require('../models');

// Passwords set by an administrator must be at least this long
const MIN_PASSWORD_LENGTH = 8;

// True when this user is the only active administrator left.
// Used to stop the system from being locked out.
const isLastActiveAdmin = async (user) => {
  const otherAdmins = await User.countDocuments({
    role: 'ADMIN',
    isActive: true,
    _id: { $ne: user._id },
  });

  return otherAdmins === 0;
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Get all users
// @route   GET /api/users
// @access  Private (ADMIN, PRODUCTION_MANAGER, STORE_MANAGER, QUALITY_MANAGER)
const getUsers = async (req, res, next) => {
  try {
    const { role, isActive, search } = req.query;
    const query = {};

    if (role) query.role = role.toUpperCase();
    if (isActive !== undefined) query.isActive = isActive === 'true';
    if (search) {
      const safeSearch = escapeRegex(String(search).trim());
      query.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const users = await User.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: users.length, data: users });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single user
// @route   GET /api/users/:id
// @access  Private
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new user (Admin)
// @route   POST /api/users
// @access  Private (ADMIN)
const createUser = async (req, res, next) => {
  try {
    const { name, email, password, role, phone, isActive } = req.body;

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Name is required' });
    }

    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`,
      });
    }

    if (role !== undefined && typeof role !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    if (isActive !== undefined && typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isActive must be true or false',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'User already exists with this email' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      // Least privilege by default when no role is given
      role: role ? role.toUpperCase() : 'OPERATOR',
      phone,
      isActive: isActive !== undefined ? isActive : true,
    });

    res.status(201).json({ success: true, message: 'User created successfully', data: user });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private (ADMIN)
const updateUser = async (req, res, next) => {
  try {
    const { name, role, phone, isActive, password } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (isActive !== undefined && typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isActive must be true or false',
      });
    }

    if (
      password !== undefined &&
      password !== '' &&
      (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH)
    ) {
      return res.status(400).json({
        success: false,
        message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`,
      });
    }

    const isSelf = String(req.user._id) === String(user._id);
    const newRole = role ? String(role).toUpperCase() : user.role;
    const newIsActive = isActive !== undefined ? isActive : user.isActive;

    // An admin must not be able to lock themselves out
    if (isSelf && newRole !== user.role) {
      return res.status(400).json({
        success: false,
        message: 'You cannot change your own role.',
      });
    }

    if (isSelf && newIsActive === false) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own account.',
      });
    }

    // Never remove the last active administrator
    const losesAdminAccess =
      user.role === 'ADMIN' &&
      user.isActive &&
      (newRole !== 'ADMIN' || newIsActive === false);

    if (losesAdminAccess && (await isLastActiveAdmin(user))) {
      return res.status(400).json({
        success: false,
        message: 'At least one active administrator is required.',
      });
    }

    if (name) user.name = String(name).trim();
    if (role) user.role = newRole;
    if (phone !== undefined) user.phone = phone;
    if (isActive !== undefined) user.isActive = isActive;
    if (password) user.password = password;

    await user.save();

    res.status(200).json({ success: true, message: 'User updated successfully', data: user });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private (ADMIN)
const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // An admin must not delete their own account
    if (String(req.user._id) === String(user._id)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account.',
      });
    }

    // Never delete the last active administrator
    if (user.role === 'ADMIN' && user.isActive && (await isLastActiveAdmin(user))) {
      return res.status(400).json({
        success: false,
        message: 'At least one active administrator is required.',
      });
    }

    // Check production history
    const productionBatch = await ProductionBatch.findOne({
      operator: user._id,
    });

    if (productionBatch) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete user because production history exists',
      });
    }

    // Check quality inspection history
    const qualityInspection = await QualityInspection.findOne({
      inspector: user._id,
    });

    if (qualityInspection) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete user because quality inspection history exists',
      });
    }

    // Check rejection history
    const rejection = await Rejection.findOne({
      reportedBy: user._id,
    });

    if (rejection) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete user because rejection history exists',
      });
    }

    // Check inventory transaction history
    const inventoryTransaction = await InventoryTransaction.findOne({
      performedBy: user._id,
    });

    if (inventoryTransaction) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete user because inventory transaction history exists',
      });
    }

    // Remove this user's own notifications so none are left orphaned
    await Notification.deleteMany({ user: user._id });

    await user.deleteOne();

    res.status(200).json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};