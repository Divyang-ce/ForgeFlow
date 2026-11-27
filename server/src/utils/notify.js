const mongoose = require('mongoose');
const Notification = require('../models/notification.model');
const User = require('../models/user.model');
const RawMaterial = require('../models/rawMaterial.model');

/**
 * Create a notification for every active user that has one of the given roles.
 * ADMIN users always receive it.
 *
 * Safe by design:
 *  - never throws (a notification problem must never break the real request)
 *  - does nothing when the database is not connected (e.g. in unit tests)
 *
 * Call it without `await` so the API response is not delayed:
 *   notifyRoles(['QUALITY_MANAGER'], { type, title, message, link });
 */
const notifyRoles = async (roles, payload, options = {}) => {
  try {
    if (mongoose.connection.readyState !== 1) return;

    const { type = 'GENERAL', title, message, link = '' } = payload;
    if (!title || !message) return;

    const roleList = [...new Set(['ADMIN', ...roles])];

    const users = await User.find({
      role: { $in: roleList },
      isActive: true,
    }).select('_id');

    const docs = [];

    for (const user of users) {
      // Optional: skip if the user already has the same unread alert
      if (options.dedupe) {
        const alreadyUnread = await Notification.exists({
          user: user._id,
          isRead: false,
          type,
          title,
        });

        if (alreadyUnread) continue;
      }

      docs.push({ user: user._id, type, title, message, link });
    }

    if (docs.length > 0) {
      await Notification.insertMany(docs);
    }
  } catch (error) {
    console.error('[Notify] Failed to create notification:', error.message);
  }
};

/**
 * Check one raw material and alert store/production managers when it is at or
 * below its minimum stock. Uses the same rule as GET /raw-materials/alerts/low-stock.
 */
const notifyLowStock = async (materialId) => {
  try {
    if (!materialId || mongoose.connection.readyState !== 1) return;

    const material = await RawMaterial.findById(materialId).select(
      'materialName materialCode availableQuantity minStock unit status'
    );

    if (!material) return;

    const isTracked = ['AVAILABLE', 'PARTIALLY_USED'].includes(material.status);

    if (!isTracked || material.availableQuantity > material.minStock) return;

    await notifyRoles(
      ['STORE_MANAGER', 'PRODUCTION_MANAGER'],
      {
        type: 'LOW_STOCK',
        title: `Low stock: ${material.materialName}`,
        message: `${material.materialCode} has ${material.availableQuantity} ${
          material.unit || ''
        } left (minimum ${material.minStock}).`.replace(/\s+/g, ' '),
        link: '/inventory/materials',
      },
      { dedupe: true }
    );
  } catch (error) {
    console.error('[Notify] Low stock check failed:', error.message);
  }
};

module.exports = { notifyRoles, notifyLowStock };