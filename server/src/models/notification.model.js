const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required for notification'],
    },
    type: {
      type: String,
      enum: {
        values: [
          'LOW_STOCK',
          'QUALITY_ALERT',
          'MAINTENANCE_ALERT',
          'PRODUCTION_ALERT',
          'DISPATCH_ALERT',
          'GENERAL',
        ],
        message: '{VALUE} is not a valid notification type',
      },
      default: 'GENERAL',
      uppercase: true,
    },
    title: {
      type: String,
      required: [true, 'Please provide notification title'],
      trim: true,
    },
    message: {
      type: String,
      required: [true, 'Please provide notification message'],
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    link: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ user: 1, isRead: 1 });
notificationSchema.index({ createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;

