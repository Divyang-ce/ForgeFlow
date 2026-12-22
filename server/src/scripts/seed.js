const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config();

const {
  User,
  Supplier,
  Customer,
  Product,
  RawMaterial,
  Machine,
  ProductionBatch,
  QualityInspection,
  Rejection,
  InventoryTransaction,
  Dispatch,
  Notification,
} = require('../models');
const CompanySettings = require('../models/companySettings.model');

const allowProd = process.argv.includes('--allow-prod');
if (process.env.NODE_ENV === 'production' && !allowProd) {
  console.error(
    '[Seed] Refusing to run in production. Pass --allow-prod only if you are sure.'
  );
  process.exit(1);
}

const DEMO_PASSWORD = process.env.SEED_PASSWORD || 'ForgeFlow@2026';

async function upsertBy(Model, filter, defaults) {
  const existing = await Model.findOne(filter);
  if (existing) return { doc: existing, created: false };
  const doc = await Model.create({ ...filter, ...defaults });
  return { doc, created: true };
}

async function seed() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing in server/.env');
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('[Seed] Connected to MongoDB');

  // 1. Company Settings
  await CompanySettings.findOneAndUpdate(
    { key: 'company' },
    {
      $setOnInsert: {
        key: 'company',
        companyName: 'ForgeFlow Manufacturing Pvt. Ltd.',
        legalName: 'ForgeFlow Precision Forgings Pvt. Ltd.',
        email: 'info@forgeflow.local',
        phone: '+91 98250 12345',
        city: 'Rajkot',
        state: 'Gujarat',
        gst: '24AAACF1234F1Z5',
        address: 'Plot 42, GIDC Metoda Industrial Estate, Rajkot, Gujarat',
      },
    },
    { upsert: true, new: true }
  );

  // 2. Demo Users (one per role)
  const demoUsers = [
    { name: 'Admin User', email: 'admin@forgeflow.local', role: 'ADMIN', phone: '9825000001' },
    { name: 'Raj Patel', email: 'production@forgeflow.local', role: 'PRODUCTION_MANAGER', phone: '9825000002' },
    { name: 'Priya Shah', email: 'quality@forgeflow.local', role: 'QUALITY_MANAGER', phone: '9825000003' },
    { name: 'Amit Desai', email: 'store@forgeflow.local', role: 'STORE_MANAGER', phone: '9825000004' },
    { name: 'Karan Joshi', email: 'operator@forgeflow.local', role: 'OPERATOR', phone: '9825000005' },
  ];

  const usersByRole = {};
  for (const u of demoUsers) {
    const { doc } = await upsertBy(
      User,
      { email: u.email },
      { name: u.name, role: u.role, phone: u.phone, password: DEMO_PASSWORD, isActive: true }
    );
    usersByRole[u.role] = doc;
  }

  // 3. Suppliers
  const { doc: supplier1 } = await upsertBy(
    Supplier,
    { code: 'SUP-DEMO-01' },
    {
      name: 'Bharat Special Steels Ltd.',
      contactPerson: 'Suresh Mehta',
      phone: '9879100001',
      email: 'sales@bharatsteels.example',
      city: 'Ahmedabad',
      state: 'Gujarat',
      gstNumber: '24AABCB1234C1Z2',
      materials: ['EN8', 'EN19', '20MnCr5'],
      paymentTerms: '30 Days',
    }
  );

  const { doc: supplier2 } = await upsertBy(
    Supplier,
    { code: 'SUP-DEMO-02' },
    {
      name: 'Saurashtra Alloy Foundry',
      contactPerson: 'Nitin Gohil',
      phone: '9879100002',
      email: 'dispatch@saurashtraalloy.example',
      city: 'Rajkot',
      state: 'Gujarat',
      gstNumber: '24AADCS5678D1Z8',
      materials: ['EN24', 'SS304'],
      paymentTerms: '45 Days',
    }
  );

  // 4. Customers
  const { doc: customer1 } = await upsertBy(
    Customer,
    { name: 'Apex Automotive Components' },
    {
      contactPerson: 'Vikram Rao',
      phone: '9898100001',
      email: 'procurement@apexauto.example',
      address: 'MIDC Chakan, Pune, Maharashtra',
      gstNumber: '27AAACA1111B1Z1',
    }
  );

  await upsertBy(
    Customer,
    { name: 'Shakti Tractors & Gears' },
    {
      contactPerson: 'Mahesh Jadeja',
      phone: '9898100002',
      email: 'orders@shaktitractors.example',
      address: 'GIDC Lodhika, Rajkot, Gujarat',
      gstNumber: '24AABCS2222K1Z4',
    }
  );

  // 5. Products
  const { doc: shaft } = await upsertBy(
    Product,
    { productCode: 'FG-SHAFT-01' },
    {
      name: 'Forged Drive Shaft',
      description: 'Precision forged EN8 drive shaft for automotive assembly',
      category: 'Shafts',
      price: 420,
      materialGrade: 'EN8',
      weight: 4.5,
      unit: 'KG',
      minimumStock: 200,
    }
  );

  const { doc: flange } = await upsertBy(
    Product,
    { productCode: 'FG-FLANGE-02' },
    {
      name: 'Forged Coupling Flange',
      description: 'Heavy-duty EN19 coupling flange',
      category: 'Flanges',
      price: 680,
      materialGrade: 'EN19',
      weight: 6.2,
      unit: 'KG',
      minimumStock: 150,
    }
  );

  // 6. Machines
  const { doc: press1 } = await upsertBy(
    Machine,
    { machineCode: 'FP-01' },
    {
      machineName: 'Hydraulic Forging Press 01',
      machineType: 'Hydraulic Press',
      capacity: '1000 Ton',
      location: 'Bay A - Line 1',
      status: 'ACTIVE',
    }
  );

  const { doc: hammer1 } = await upsertBy(
    Machine,
    { machineCode: 'FH-02' },
    {
      machineName: 'Pneumatic Forging Hammer 02',
      machineType: 'Hammer',
      capacity: '2 Ton',
      location: 'Bay B - Line 2',
      status: 'ACTIVE',
    }
  );

  // 7. Raw Materials (with Heat Numbers)
  const { doc: matEn8 } = await upsertBy(
    RawMaterial,
    { materialCode: 'RM-EN8-001', heatNumber: 'HN-DEMO-2026-001' },
    {
      materialName: 'EN8 Carbon Steel Round Bar',
      grade: 'EN8',
      supplier: supplier1._id,
      receivedQuantity: 5000,
      availableQuantity: 4000,
      minStock: 500,
      location: 'Rack A1',
      unit: 'KG',
      receivedDate: new Date('2026-12-01'),
      status: 'PARTIALLY_USED',
    }
  );

  const { doc: matEn19 } = await upsertBy(
    RawMaterial,
    { materialCode: 'RM-EN19-002', heatNumber: 'HN-DEMO-2026-002' },
    {
      materialName: 'EN19 Alloy Steel Billet',
      grade: 'EN19',
      supplier: supplier2._id,
      receivedQuantity: 1200,
      availableQuantity: 400, // Intentionally below minStock (500) to demo low-stock alert
      minStock: 500,
      location: 'Rack B2',
      unit: 'KG',
      receivedDate: new Date('2026-12-05'),
      status: 'PARTIALLY_USED',
    }
  );

  // 8. Production Batches
  const { doc: batch1, created: b1Created } = await upsertBy(
    ProductionBatch,
    { batchNumber: 'BATCH-DEMO-001' },
    {
      product: shaft._id,
      rawMaterial: matEn8._id,
      heatNumber: matEn8.heatNumber,
      machine: press1._id,
      operator: usersByRole.OPERATOR._id,
      inputQuantity: 1000,
      goodQuantity: 920,
      rejectedQuantity: 80,
      productionDate: new Date('2026-12-10'),
      status: 'COMPLETED',
    }
  );

  if (b1Created) {
    await InventoryTransaction.create({
      material: matEn8._id,
      transactionType: 'ISSUE',
      quantity: 1000,
      referenceType: 'PRODUCTION_BATCH',
      referenceId: batch1._id,
      performedBy: usersByRole.PRODUCTION_MANAGER._id,
      date: new Date('2026-12-10'),
      remarks: 'Issued for demo batch BATCH-DEMO-001',
    });
  }

  const { doc: batch2, created: b2Created } = await upsertBy(
    ProductionBatch,
    { batchNumber: 'BATCH-DEMO-002' },
    {
      product: flange._id,
      rawMaterial: matEn19._id,
      heatNumber: matEn19.heatNumber,
      machine: hammer1._id,
      operator: usersByRole.OPERATOR._id,
      inputQuantity: 800,
      goodQuantity: 700,
      rejectedQuantity: 100,
      productionDate: new Date('2026-12-12'),
      status: 'COMPLETED',
    }
  );

  if (b2Created) {
    await InventoryTransaction.create({
      material: matEn19._id,
      transactionType: 'ISSUE',
      quantity: 800,
      referenceType: 'PRODUCTION_BATCH',
      referenceId: batch2._id,
      performedBy: usersByRole.PRODUCTION_MANAGER._id,
      date: new Date('2026-12-12'),
      remarks: 'Issued for demo batch BATCH-DEMO-002',
    });
  }

  // 9. Quality Inspections (Batch 1 PASS, Batch 2 FAIL to demo QC dispatch gate)
  await upsertBy(
    QualityInspection,
    { batch: batch1._id, result: 'PASS' },
    {
      inspector: usersByRole.QUALITY_MANAGER._id,
      inspectionDate: new Date('2026-12-11'),
      parameters: [
        { name: 'Diameter', specification: '50 ± 0.05 mm', actualValue: '49.98 mm', status: 'PASS' },
        { name: 'Hardness', specification: '180–200 HB', actualValue: '186 HB', status: 'PASS' },
      ],
      remarks: 'All dimensional and hardness parameters within tolerance.',
    }
  );

  await upsertBy(
    QualityInspection,
    { batch: batch2._id, result: 'FAIL' },
    {
      inspector: usersByRole.QUALITY_MANAGER._id,
      inspectionDate: new Date('2026-12-13'),
      parameters: [
        { name: 'Outer Diameter', specification: '120 ± 0.1 mm', actualValue: '120.42 mm', status: 'FAIL' },
        { name: 'Surface Check', specification: 'No cracks', actualValue: 'Minor flash crack', status: 'FAIL' },
      ],
      remarks: 'Hold for rework/disposition — dispatch blocked until re-inspection passes.',
    }
  );

  // 10. Rejections
  await upsertBy(
    Rejection,
    { batch: batch1._id, reason: 'Flash Excess on Forging Die' },
    {
      quantity: 80,
      stage: 'TRIMMING',
      action: 'SCRAP',
      remarks: 'Minor trim defect during high-speed press run',
      reportedBy: usersByRole.QUALITY_MANAGER._id,
    }
  );

  await upsertBy(
    Rejection,
    { batch: batch2._id, reason: 'Dimension Out of Range' },
    {
      quantity: 100,
      stage: 'FORGING',
      action: 'REWORK',
      remarks: 'Outer diameter oversize; scheduled for re-machining',
      reportedBy: usersByRole.QUALITY_MANAGER._id,
    }
  );

  // 11. Dispatch (only for QC-PASSED Batch 1)
  await upsertBy(
    Dispatch,
    { dispatchNumber: 'DSP-DEMO-2026-001' },
    {
      customer: customer1._id,
      batch: batch1._id,
      product: shaft._id,
      quantity: 500,
      dispatchDate: new Date('2026-12-14'),
      status: 'DELIVERED',
      transportDetails: {
        vehicleNumber: 'GJ03BT4521',
        driverName: 'Ramesh Solanki',
        driverPhone: '9825099999',
        lrNumber: 'LR-DEMO-1001',
        transporterName: 'Gujarat Express Cargo',
      },
    }
  );

  // 12. Low-stock demo notification
  await upsertBy(
    Notification,
    { user: usersByRole.ADMIN._id, title: 'Low stock: EN19 Alloy Steel Billet' },
    {
      type: 'LOW_STOCK',
      message: 'RM-EN19-002 has 400 KG left (minimum 500).',
      link: '/inventory/materials',
      isRead: false,
    }
  );

  console.log('\n[Seed] Demo dataset ready! (Safe to re-run — no duplicates created)');
  console.log(`[Seed] Default password for all demo users: ${DEMO_PASSWORD}`);
  console.log('  • ADMIN:              admin@forgeflow.local');
  console.log('  • PRODUCTION_MANAGER: production@forgeflow.local');
  console.log('  • QUALITY_MANAGER:    quality@forgeflow.local');
  console.log('  • STORE_MANAGER:      store@forgeflow.local');
  console.log('  • OPERATOR:           operator@forgeflow.local\n');
}

seed()
  .catch((err) => {
    console.error('[Seed] Failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
