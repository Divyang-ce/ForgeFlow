const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const {
  ProductionBatch,
  RawMaterial,
  QualityInspection,
  Rejection,
} = require('../models');

// @desc    Get Production Report (JSON)
// @route   GET /api/reports/production
// @access  Private
const getProductionReport = async (req, res, next) => {
  try {
    const { startDate, endDate, product, status } = req.query;
    const filter = {};

    if (status) filter.status = status.toUpperCase();
    if (product) filter.product = product;
    if (startDate || endDate) {
      filter.productionDate = {};
      if (startDate) filter.productionDate.$gte = new Date(startDate);
      if (endDate) filter.productionDate.$lte = new Date(endDate);
    }

    const batches = await ProductionBatch.find(filter)
      .populate('product', 'name productCode materialGrade')
      .populate('rawMaterial', 'materialName grade heatNumber')
      .populate('machine', 'machineName machineCode')
      .populate('operator', 'name')
      .sort({ productionDate: -1 });

    const totalInput = batches.reduce((acc, b) => acc + (b.inputQuantity || 0), 0);
    const totalGood = batches.reduce((acc, b) => acc + (b.goodQuantity || 0), 0);
    const totalRejected = batches.reduce((acc, b) => acc + (b.rejectedQuantity || 0), 0);
    const overallYield = totalInput > 0 ? parseFloat(((totalGood / totalInput) * 100).toFixed(2)) : 0;

    res.status(200).json({
      success: true,
      summary: {
        totalBatches: batches.length,
        totalInputQuantity: totalInput,
        totalGoodQuantity: totalGood,
        totalRejectedQuantity: totalRejected,
        overallYieldPercentage: overallYield,
      },
      data: batches,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Inventory Report (JSON)
// @route   GET /api/reports/inventory
// @access  Private
const getInventoryReport = async (req, res, next) => {
  try {
    const { grade, status, supplier } = req.query;
    const filter = {};

    if (grade) filter.grade = grade.toUpperCase();
    if (status) filter.status = status.toUpperCase();
    if (supplier) filter.supplier = supplier;

    const materials = await RawMaterial.find(filter)
      .populate('supplier', 'name contactPerson phone')
      .sort({ availableQuantity: -1 });

    const totalAvailable = materials.reduce((acc, m) => acc + (m.availableQuantity || 0), 0);
    const totalReceived = materials.reduce((acc, m) => acc + (m.receivedQuantity || 0), 0);

    res.status(200).json({
      success: true,
      summary: {
        totalItems: materials.length,
        totalAvailableStock: totalAvailable,
        totalReceivedStock: totalReceived,
      },
      data: materials,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Quality Report (JSON)
// @route   GET /api/reports/quality
// @access  Private
const getQualityReport = async (req, res, next) => {
  try {
    const { result, startDate, endDate } = req.query;
    const filter = {};

    if (result) filter.result = result.toUpperCase();
    if (startDate || endDate) {
      filter.inspectionDate = {};
      if (startDate) filter.inspectionDate.$gte = new Date(startDate);
      if (endDate) filter.inspectionDate.$lte = new Date(endDate);
    }

    const inspections = await QualityInspection.find(filter)
      .populate({
        path: 'batch',
        select: 'batchNumber heatNumber product inputQuantity goodQuantity rejectedQuantity',
        populate: { path: 'product', select: 'name productCode' },
      })
      .populate('inspector', 'name email role')
      .sort({ inspectionDate: -1 });

    const passCount = inspections.filter((i) => i.result === 'PASS').length;
    const conditionalPassCount = inspections.filter(
      (i) => i.result === 'CONDITIONAL_PASS'
    ).length;
    const failCount = inspections.filter((i) => i.result === 'FAIL').length;
    const holdCount = inspections.filter((i) => i.result === 'HOLD').length;

    res.status(200).json({
      success: true,
      summary: {
        totalInspections: inspections.length,
        passCount,
        conditionalPassCount,
        failCount,
        holdCount,
        passRate:
          inspections.length > 0
            ? parseFloat(
                (
                  ((passCount + conditionalPassCount) / inspections.length) *
                  100
                ).toFixed(2)
              )
            : 100,
      },
      data: inspections,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Export Reports to Excel (.xlsx)
// @route   GET /api/reports/export/excel
// @access  Private
const exportExcelReport = async (req, res, next) => {
  try {
    const { type, startDate, endDate, product, status, grade, supplier, result } = req.query; // 'production', 'inventory', 'quality'
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'ForgeFlow Management System';
    workbook.created = new Date();

    if (type === 'inventory') {
      const filter = {};
      if (grade) filter.grade = grade.toUpperCase();
      if (status) filter.status = status.toUpperCase();
      if (supplier) filter.supplier = supplier;

      const worksheet = workbook.addWorksheet('Inventory Report');
      worksheet.columns = [
        { header: 'Material Code', key: 'materialCode', width: 18 },
        { header: 'Material Name', key: 'materialName', width: 22 },
        { header: 'Grade', key: 'grade', width: 12 },
        { header: 'Heat Number', key: 'heatNumber', width: 18 },
        { header: 'Supplier', key: 'supplier', width: 25 },
        { header: 'Received Qty (KG)', key: 'receivedQuantity', width: 18 },
        { header: 'Available Qty (KG)', key: 'availableQuantity', width: 18 },
        { header: 'Status', key: 'status', width: 15 },
      ];

      const materials = await RawMaterial.find(filter).populate('supplier', 'name').sort({ createdAt: -1 });
      materials.forEach((m) => {
        worksheet.addRow({
          materialCode: m.materialCode,
          materialName: m.materialName,
          grade: m.grade,
          heatNumber: m.heatNumber,
          supplier: m.supplier?.name || 'N/A',
          receivedQuantity: m.receivedQuantity,
          availableQuantity: m.availableQuantity,
          status: m.status,
        });
      });

      // Style Header
      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E293B' },
      };

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=ForgeFlow_Inventory_Report.xlsx');
      await workbook.xlsx.write(res);
      return res.end();
    }

    if (type === 'quality') {
      const filter = {};
      if (result) filter.result = result.toUpperCase();
      if (startDate || endDate) {
        filter.inspectionDate = {};
        if (startDate) filter.inspectionDate.$gte = new Date(startDate);
        if (endDate) filter.inspectionDate.$lte = new Date(endDate);
      }

      const worksheet = workbook.addWorksheet('Quality Report');
      worksheet.columns = [
        { header: 'Inspection Date', key: 'date', width: 18 },
        { header: 'Batch Number', key: 'batchNumber', width: 18 },
        { header: 'Product', key: 'product', width: 22 },
        { header: 'Result', key: 'result', width: 14 },
        { header: 'Inspector', key: 'inspector', width: 20 },
        { header: 'Remarks', key: 'remarks', width: 30 },
      ];

      const inspections = await QualityInspection.find(filter)
        .populate({
          path: 'batch',
          populate: { path: 'product', select: 'name' },
        })
        .populate('inspector', 'name')
        .sort({ inspectionDate: -1 });

      inspections.forEach((i) => {
        worksheet.addRow({
          date: new Date(i.inspectionDate).toISOString().split('T')[0],
          batchNumber: i.batch?.batchNumber || 'N/A',
          product: i.batch?.product?.name || 'N/A',
          result: i.result,
          inspector: i.inspector?.name || 'N/A',
          remarks: i.remarks || '',
        });
      });

      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0F766E' },
      };

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=ForgeFlow_Quality_Report.xlsx');
      await workbook.xlsx.write(res);
      return res.end();
    }

    // Default: Production Report
    const worksheet = workbook.addWorksheet('Production Report');
    worksheet.columns = [
      { header: 'Batch Number', key: 'batchNumber', width: 18 },
      { header: 'Product', key: 'product', width: 22 },
      { header: 'Heat Number', key: 'heatNumber', width: 18 },
      { header: 'Input Qty (KG)', key: 'inputQuantity', width: 16 },
      { header: 'Good Qty (KG)', key: 'goodQuantity', width: 16 },
      { header: 'Rejected (KG)', key: 'rejectedQuantity', width: 16 },
      { header: 'Yield %', key: 'yieldPercentage', width: 12 },
      { header: 'Rejection %', key: 'rejectionPercentage', width: 14 },
      { header: 'Machine', key: 'machine', width: 18 },
      { header: 'Operator', key: 'operator', width: 18 },
      { header: 'Status', key: 'status', width: 14 },
    ];

    const prodFilter = {};
    if (status) prodFilter.status = status.toUpperCase();
    if (product) prodFilter.product = product;
    if (startDate || endDate) {
      prodFilter.productionDate = {};
      if (startDate) prodFilter.productionDate.$gte = new Date(startDate);
      if (endDate) prodFilter.productionDate.$lte = new Date(endDate);
    }

    const batches = await ProductionBatch.find(prodFilter)
      .populate('product', 'name productCode')
      .populate('machine', 'machineName machineCode')
      .populate('operator', 'name')
      .sort({ productionDate: -1 });

    batches.forEach((b) => {
      worksheet.addRow({
        batchNumber: b.batchNumber,
        product: b.product?.name || 'N/A',
        heatNumber: b.heatNumber,
        inputQuantity: b.inputQuantity,
        goodQuantity: b.goodQuantity,
        rejectedQuantity: b.rejectedQuantity,
        yieldPercentage: b.yieldPercentage,
        rejectionPercentage: b.rejectionPercentage,
        machine: b.machine?.machineName || 'N/A',
        operator: b.operator?.name || 'N/A',
        status: b.status,
      });
    });

    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' },
    };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=ForgeFlow_Production_Report.xlsx');
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};

// @desc    Export Batch Traceability Certificate to PDF
// @route   GET /api/reports/export/pdf/traceability/:batchNumber
// @access  Private
const exportPdfTraceabilityCertificate = async (req, res, next) => {
  try {
    const { batchNumber } = req.params;

    const batch = await ProductionBatch.findOne({ batchNumber: batchNumber.toUpperCase() })
      .populate('product')
      .populate({
        path: 'rawMaterial',
        populate: { path: 'supplier' },
      })
      .populate('machine')
      .populate('operator');

    if (!batch) {
      return res.status(404).json({ success: false, message: 'Production batch not found' });
    }

    const inspections = await QualityInspection.find({ batch: batch._id }).populate('inspector');
    const rejections = await Rejection.find({ batch: batch._id });

    const doc = new PDFDocument({ margin: 40 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=ForgeFlow_Certificate_${batch.batchNumber}.pdf`
    );

    doc.pipe(res);

    // Title / Header
    doc
      .fontSize(22)
      .fillColor('#0f172a')
      .text('ForgeFlow Manufacturing & Quality Certificate', { align: 'center' });
    doc
      .fontSize(10)
      .fillColor('#64748b')
      .text('Official Batch Traceability & Compliance Document', { align: 'center' })
      .moveDown(2);

    // Section 1: Batch Details
    doc.fontSize(14).fillColor('#0f766e').text('1. Production Batch Information').moveDown(0.5);
    doc.fontSize(10).fillColor('#1e293b');
    doc.text(`Batch Number: ${batch.batchNumber}`);
    doc.text(`Product Name: ${batch.product?.name || 'N/A'} (${batch.product?.productCode || 'N/A'})`);
    doc.text(`Material Grade: ${batch.product?.materialGrade || batch.rawMaterial?.grade || 'N/A'}`);
    doc.text(`Production Date: ${new Date(batch.productionDate).toLocaleDateString()}`);
    doc.text(`Input Quantity: ${batch.inputQuantity} KG`);
    doc.text(`Good Output: ${batch.goodQuantity} KG`);
    doc.text(`Rejected Quantity: ${batch.rejectedQuantity} KG`);
    doc.text(`Yield Rate: ${batch.yieldPercentage}% | Rejection Rate: ${batch.rejectionPercentage}%`);
    doc.moveDown(1.5);

    // Section 2: Raw Material & Origin
    doc.fontSize(14).fillColor('#0f766e').text('2. Raw Material & Heat Lineage').moveDown(0.5);
    doc.fontSize(10).fillColor('#1e293b');
    doc.text(`Heat Number: ${batch.heatNumber}`);
    doc.text(`Raw Material: ${batch.rawMaterial?.materialName || 'N/A'}`);
    doc.text(`Supplier: ${batch.rawMaterial?.supplier?.name || 'N/A'}`);
    doc.text(`Supplier GST: ${batch.rawMaterial?.supplier?.gstNumber || 'N/A'}`);
    doc.moveDown(1.5);

    // Section 3: Manufacturing Resources
    doc.fontSize(14).fillColor('#0f766e').text('3. Manufacturing Resources').moveDown(0.5);
    doc.fontSize(10).fillColor('#1e293b');
    doc.text(`Forging Machine: ${batch.machine?.machineName || 'N/A'} (${batch.machine?.machineCode || 'N/A'})`);
    doc.text(`Operator: ${batch.operator?.name || 'N/A'}`);
    doc.moveDown(1.5);

    // Section 4: Quality & Inspections
    doc.fontSize(14).fillColor('#0f766e').text('4. Quality Inspection Results').moveDown(0.5);
    doc.fontSize(10).fillColor('#1e293b');
    if (inspections.length === 0) {
      doc.text('No quality inspections recorded yet for this batch.');
    } else {
      inspections.forEach((insp, idx) => {
        doc.text(`Inspection #${idx + 1}: Result = ${insp.result} (By ${insp.inspector?.name || 'Quality Officer'})`);
        insp.parameters.forEach((param) => {
          doc.text(`   • ${param.name}: Specification = "${param.specification}", Actual = "${param.actualValue}" [${param.status}]`);
        });
      });
    }
    doc.moveDown(1.5);

    // Section 5: Rejections & Non-Conformances
    doc.fontSize(14).fillColor('#0f766e').text('5. Rejections & Non-Conformances').moveDown(0.5);
    doc.fontSize(10).fillColor('#1e293b');
    if (rejections.length === 0) {
      doc.text('No rejections recorded for this batch.');
    } else {
      rejections.forEach((rej, idx) => {
        doc.text(
          `Rejection #${idx + 1}: ${rej.quantity} KG | Stage: ${rej.stage} | Action: ${rej.action} | Reason: ${rej.reason}`
        );
        if (rej.remarks) {
          doc.text(`   • Remarks: ${rej.remarks}`);
        }
      });
    }
    doc.moveDown(2);

    // Signoff
    doc.fontSize(10).fillColor('#64748b');
    doc.text('Verified & Authenticated by ForgeFlow System', { align: 'right' });
    doc.text(`Generated on: ${new Date().toLocaleString()}`, { align: 'right' });

    doc.end();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProductionReport,
  getInventoryReport,
  getQualityReport,
  exportExcelReport,
  exportPdfTraceabilityCertificate,
};

