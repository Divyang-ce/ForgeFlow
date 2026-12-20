const CompanySettings = require('../models/companySettings.model');
const { DEFAULT_COMPANY } = require('../models/companySettings.model');

const formatCompany = (doc) => ({
  companyName: doc?.companyName ?? DEFAULT_COMPANY.companyName,
  legalName: doc?.legalName ?? DEFAULT_COMPANY.legalName,
  email: doc?.email ?? DEFAULT_COMPANY.email,
  phone: doc?.phone ?? DEFAULT_COMPANY.phone,
  address: doc?.address ?? DEFAULT_COMPANY.address,
  city: doc?.city ?? DEFAULT_COMPANY.city,
  state: doc?.state ?? DEFAULT_COMPANY.state,
  gst: doc?.gst ?? DEFAULT_COMPANY.gst,
  updatedAt: doc?.updatedAt || null,
});

// GET /api/settings/company (any authenticated user)
const getCompanySettings = async (req, res, next) => {
  try {
    const doc = await CompanySettings.findOne({ key: 'company' }).lean();

    return res.status(200).json({
      success: true,
      data: {
        company: formatCompany(doc),
      },
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/settings/company (ADMIN only)
const updateCompanySettings = async (req, res, next) => {
  try {
    const {
      companyName,
      legalName,
      email,
      phone,
      address,
      city,
      state,
      gst,
    } = req.body;

    if (typeof companyName !== 'string' || !companyName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Company name is required.',
      });
    }

    const trimmedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid business email address.',
      });
    }

    const updates = {
      companyName: companyName.trim(),
      legalName: typeof legalName === 'string' ? legalName.trim() : '',
      email: trimmedEmail,
      phone: typeof phone === 'string' ? phone.trim() : '',
      address: typeof address === 'string' ? address.trim() : '',
      city: typeof city === 'string' ? city.trim() : '',
      state: typeof state === 'string' ? state.trim() : '',
      gst: typeof gst === 'string' ? gst.trim().toUpperCase() : '',
      updatedBy: req.user._id,
    };

    const doc = await CompanySettings.findOneAndUpdate(
      { key: 'company' },
      { $set: updates, $setOnInsert: { key: 'company' } },
      { new: true, upsert: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Company information updated successfully.',
      data: {
        company: formatCompany(doc),
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/settings/company/reset (ADMIN only)
const resetCompanySettings = async (req, res, next) => {
  try {
    const doc = await CompanySettings.findOneAndUpdate(
      { key: 'company' },
      {
        $set: {
          ...DEFAULT_COMPANY,
          updatedBy: req.user._id,
        },
        $setOnInsert: { key: 'company' },
      },
      { new: true, upsert: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Company information reset to default values.',
      data: {
        company: formatCompany(doc),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCompanySettings,
  updateCompanySettings,
  resetCompanySettings,
};
