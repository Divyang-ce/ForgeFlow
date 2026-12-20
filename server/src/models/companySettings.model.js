const mongoose = require('mongoose');

const DEFAULT_COMPANY = {
  companyName: 'ForgeFlow Manufacturing',
  legalName: '',
  email: '',
  phone: '',
  address: '',
  city: 'Rajkot',
  state: 'Gujarat',
  gst: '',
};

const companySettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'company',
      unique: true,
      immutable: true,
    },
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [150, 'Company name cannot exceed 150 characters'],
      default: DEFAULT_COMPANY.companyName,
    },
    legalName: {
      type: String,
      trim: true,
      maxlength: [200, 'Legal business name cannot exceed 200 characters'],
      default: DEFAULT_COMPANY.legalName,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: DEFAULT_COMPANY.email,
    },
    phone: {
      type: String,
      trim: true,
      default: DEFAULT_COMPANY.phone,
    },
    address: {
      type: String,
      trim: true,
      maxlength: [500, 'Address cannot exceed 500 characters'],
      default: DEFAULT_COMPANY.address,
    },
    city: {
      type: String,
      trim: true,
      maxlength: [100, 'City cannot exceed 100 characters'],
      default: DEFAULT_COMPANY.city,
    },
    state: {
      type: String,
      trim: true,
      maxlength: [100, 'State cannot exceed 100 characters'],
      default: DEFAULT_COMPANY.state,
    },
    gst: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [20, 'GST number cannot exceed 20 characters'],
      default: DEFAULT_COMPANY.gst,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const CompanySettings = mongoose.model('CompanySettings', companySettingsSchema);

module.exports = CompanySettings;
module.exports.DEFAULT_COMPANY = DEFAULT_COMPANY;
