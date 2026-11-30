const PaddyProcurement = require('../models/PaddyProcurement');
const PaddyInventory = require('../models/PaddyInventory');
const PaddyStockMovement = require('../models/PaddyStockMovement');
const Farmer = require('../models/Farmer');
const FarmerAdvance = require('../models/FarmerAdvance');
const Party = require('../models/Party');
const { generateVoucherNumber } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

// Helper to generate sequential Farmer ID (e.g. FARM-1001)
const generateFarmerId = async () => {
  const count = await Farmer.countDocuments();
  return `FARM-${String(count + 1001)}`;
};

/**
 * Record a new Paddy Procurement from a village farmer (supports Existing, Inline New, or Walk-in)
 */
const recordPaddyProcurement = async (req, res, next) => {
  try {
    const {
      farmerSelectionType = 'EXISTING',
      farmerId,
      name,
      farmerName,
      mobileNumber,
      farmerMobile,
      village,
      address,
      reference,
      procurementDate,
      variety = 'General Paddy',
      qualityGrade = 'STANDARD',
      moisturePercentage = 0,
      inputUnit = 'QUINTAL',
      grossWeight,
      deductionWeight = 0,
      deductionReason,
      ratePerUnit,
      transportCost = 0,
      loadingUnloadingCost = 0,
      otherExpenses = 0,
      autoAdjustAdvance = true,
      requestedAdvanceAdjustment,
      instantPaidAmount = 0,
      paymentMethod = 'CASH',
      transactionRef,
      storageLocation = 'Main Godown',
      bagCount = 0,
      vehicleNumber,
      notes
    } = req.body;

    let farmer = null;
    let finalFarmerName = '';
    let finalVillage = '';
    let finalMobile = '';
    let isWalkIn = false;

    if (farmerSelectionType === 'EXISTING' || (farmerId && !farmerSelectionType)) {
      if (!farmerId) {
        return res.status(400).json({
          success: false,
          message: 'Please select an existing farmer from the list.',
          error: 'FARMER_ID_REQUIRED'
        });
      }
      farmer = await Farmer.findById(farmerId);
      if (!farmer) {
        return res.status(404).json({
          success: false,
          message: 'Selected farmer not found.',
          error: 'FARMER_NOT_FOUND'
        });
      }
      finalFarmerName = farmer.name;
      finalVillage = farmer.village || '';
      finalMobile = farmer.mobileNumber || '';
    } else if (farmerSelectionType === 'NEW') {
      const cleanName = (farmerName || name || '').trim();
      const cleanMobile = (farmerMobile || mobileNumber || '').trim();
      const cleanVillage = (village || '').trim();

      if (!cleanName) {
        return res.status(400).json({
          success: false,
          message: 'Farmer name is required.',
          error: 'NAME_REQUIRED'
        });
      }

      // Check if farmer already exists by mobile
      if (cleanMobile) {
        farmer = await Farmer.findOne({ mobileNumber: cleanMobile });
      }

      if (!farmer) {
        const newFarmerId = await generateFarmerId();
        let party = null;
        if (cleanMobile) {
          party = await Party.findOne({ primaryMobile: cleanMobile });
          if (!party) {
            const partyCount = await Party.countDocuments();
            party = await Party.create({
              partyId: `PTY-${String(partyCount + 1001)}`,
              name: cleanName,
              primaryMobile: cleanMobile,
              village: cleanVillage,
              address: (address || '').trim(),
              referenceInfo: (reference || '').trim(),
              notes: 'Created via Paddy Procurement (Inline New Farmer)'
            });
          }
        }

        farmer = await Farmer.create({
          farmerId: newFarmerId,
          partyId: party?._id || null,
          name: cleanName,
          mobileNumber: cleanMobile || '0000000000',
          village: cleanVillage,
          address: (address || '').trim(),
          reference: (reference || '').trim(),
          status: 'ACTIVE'
        });

        if (party) {
          party.linkedAccounts.riceFarmerId = farmer._id;
          await party.save();
        }
      }

      finalFarmerName = farmer.name;
      finalVillage = farmer.village || cleanVillage;
      finalMobile = farmer.mobileNumber || cleanMobile;
    } else if (farmerSelectionType === 'WALKIN') {
      isWalkIn = true;
      finalFarmerName = (farmerName || name || '').trim() || 'সাধারণ কৃষক (Walk-in)';
      finalVillage = (village || '').trim();
      finalMobile = (farmerMobile || mobileNumber || '').trim();

      if (finalMobile) {
        farmer = await Farmer.findOne({ mobileNumber: finalMobile });
      }
    }

    const gross = Number(grossWeight);
    const deduction = Number(deductionWeight) || 0;
    const rate = Number(ratePerUnit);

    if (!gross || gross <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Gross weight must be greater than zero.',
        error: 'INVALID_GROSS_WEIGHT'
      });
    }

    if (deduction < 0 || deduction >= gross) {
      return res.status(400).json({
        success: false,
        message: 'Deduction weight cannot be negative and must be less than gross weight.',
        error: 'INVALID_DEDUCTION_WEIGHT'
      });
    }

    if (!rate || rate <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Purchase rate must be greater than zero.',
        error: 'INVALID_RATE'
      });
    }

    // Weight Normalization
    const netWeight = Number((gross - deduction).toFixed(2));
    let netWeightKg = 0;
    let ratePerKg = 0;

    if (inputUnit === 'QUINTAL') {
      netWeightKg = Number((netWeight * 100).toFixed(2));
      ratePerKg = Number((rate / 100).toFixed(4));
    } else if (inputUnit === 'TON') {
      netWeightKg = Number((netWeight * 1000).toFixed(2));
      ratePerKg = Number((rate / 1000).toFixed(4));
    } else {
      // KG
      netWeightKg = netWeight;
      ratePerKg = rate;
    }

    const netWeightQuintals = Number((netWeightKg / 100).toFixed(2));
    const grossPurchaseValue = Number((netWeight * rate).toFixed(2));

    const directExpenses = Number((Number(transportCost || 0) + Number(loadingUnloadingCost || 0) + Number(otherExpenses || 0)).toFixed(2));
    const totalProcurementCost = Number((grossPurchaseValue + directExpenses).toFixed(2));

    // Handle Advance Adjustment against this Farmer's Active Advances (if farmer exists)
    let advanceToAdjust = 0;
    const adjustedVouchers = [];

    const availableAdvanceBalance = farmer ? Number(farmer.currentAdvanceBalance || 0) : 0;

    if (farmer && (autoAdjustAdvance || requestedAdvanceAdjustment !== undefined)) {
      const maxPossibleAdjustment = Math.min(availableAdvanceBalance, grossPurchaseValue);
      let targetAdjustment = requestedAdvanceAdjustment !== undefined
        ? Number(requestedAdvanceAdjustment)
        : maxPossibleAdjustment;

      if (targetAdjustment > maxPossibleAdjustment) {
        targetAdjustment = maxPossibleAdjustment;
      }

      if (targetAdjustment > 0) {
        // Find active advances FIFO
        const activeAdvances = await FarmerAdvance.find({
          farmerId: farmer._id,
          status: { $in: ['ACTIVE', 'PARTIALLY_ADJUSTED'] },
          remainingUnadjusted: { $gt: 0 }
        }).sort({ advanceDate: 1, createdAt: 1 });

        let remainingToAdjust = targetAdjustment;

        for (const adv of activeAdvances) {
          if (remainingToAdjust <= 0) break;

          const adjustFromThis = Math.min(adv.remainingUnadjusted, remainingToAdjust);
          adv.adjustedAmount = Number(((adv.adjustedAmount || 0) + adjustFromThis).toFixed(2));
          adv.remainingUnadjusted = Number((adv.remainingUnadjusted - adjustFromThis).toFixed(2));
          adv.status = adv.remainingUnadjusted <= 0 ? 'FULLY_ADJUSTED' : 'PARTIALLY_ADJUSTED';

          await adv.save();

          adjustedVouchers.push({
            advanceId: adv._id,
            advanceNumber: adv.advanceNumber,
            amountAdjusted: adjustFromThis
          });

          remainingToAdjust = Number((remainingToAdjust - adjustFromThis).toFixed(2));
          advanceToAdjust = Number((advanceToAdjust + adjustFromThis).toFixed(2));
        }
      }
    }

    // Instant Cash/Online Payment
    const instantPaid = Number(instantPaidAmount) || 0;
    const totalSettled = Number((advanceToAdjust + instantPaid).toFixed(2));
    const remainingPayableDue = Math.max(0, Number((grossPurchaseValue - totalSettled).toFixed(2)));

    let paymentStatus = 'UNPAID';
    if (remainingPayableDue <= 0) {
      paymentStatus = 'PAID';
    } else if (totalSettled > 0) {
      paymentStatus = 'PARTIALLY_PAID';
    }

    const procurementNumber = await generateVoucherNumber('PADDY', PaddyProcurement);

    // Create Paddy Procurement Record
    const procurement = await PaddyProcurement.create({
      procurementNumber,
      procurementDate: procurementDate ? new Date(procurementDate) : new Date(),
      farmerId: farmer?._id || null,
      farmerName: finalFarmerName,
      farmerMobile: finalMobile,
      village: finalVillage,
      isWalkIn,
      variety: variety.trim(),
      qualityGrade,
      moisturePercentage: Number(moisturePercentage) || 0,
      inputUnit,
      grossWeight: gross,
      deductionWeight: deduction,
      deductionReason: (deductionReason || '').trim(),
      netWeight,
      netWeightKg,
      netWeightQuintals,
      ratePerUnit: rate,
      ratePerKg,
      grossPurchaseValue,
      transportCost: Number(transportCost) || 0,
      loadingUnloadingCost: Number(loadingUnloadingCost) || 0,
      otherExpenses: Number(otherExpenses) || 0,
      totalProcurementCost,
      advanceAdjusted: advanceToAdjust,
      adjustedAdvanceVouchers: adjustedVouchers,
      instantPaidAmount: instantPaid,
      paymentMethod,
      transactionRef: (transactionRef || '').trim(),
      totalSettledAmount: totalSettled,
      remainingPayableDue,
      paymentStatus,
      storageLocation: storageLocation.trim(),
      bagCount: Number(bagCount) || 0,
      vehicleNumber: (vehicleNumber || '').trim(),
      notes: (notes || '').trim(),
      recordedBy: req.user._id
    });

    // Update Farmer Account if linked
    if (farmer) {
      farmer.totalPaddySuppliedKg = Number(((farmer.totalPaddySuppliedKg || 0) + netWeightKg).toFixed(2));
      farmer.totalProcurementValue = Number(((farmer.totalProcurementValue || 0) + grossPurchaseValue).toFixed(2));
      farmer.totalAdvanceAdjusted = Number(((farmer.totalAdvanceAdjusted || 0) + advanceToAdjust).toFixed(2));
      farmer.currentAdvanceBalance = Math.max(0, Number(((farmer.currentAdvanceBalance || 0) - advanceToAdjust).toFixed(2)));
      farmer.totalPaymentsReceived = Number(((farmer.totalPaymentsReceived || 0) + instantPaid).toFixed(2));
      farmer.outstandingPayableBalance = Number(((farmer.outstandingPayableBalance || 0) + remainingPayableDue).toFixed(2));
      farmer.lastProcurementDate = procurement.procurementDate;
      farmer.lastTransactionDate = procurement.procurementDate;
      await farmer.save();
    }

    // Update Paddy Inventory with Weighted Average Cost (WAC)
    let inventory = await PaddyInventory.findOne({ variety: variety.trim() });
    if (!inventory) {
      inventory = new PaddyInventory({
        variety: variety.trim(),
        qualityGrade,
        currentStockKg: 0,
        currentStockQuintals: 0,
        currentStockTons: 0,
        averageCostPerKg: 0,
        averageCostPerQuintal: 0,
        totalValuation: 0,
        totalPurchasedKg: 0,
        totalProcurementExpenditure: 0
      });
    }

    const prevStockKg = Number(inventory.currentStockKg || 0);
    const prevValuation = Number(inventory.totalValuation || 0);

    const newStockKg = Number((prevStockKg + netWeightKg).toFixed(2));
    const newValuation = Number((prevValuation + grossPurchaseValue).toFixed(2));
    const newAvgCostKg = newStockKg > 0 ? Number((newValuation / newStockKg).toFixed(4)) : 0;
    const newAvgCostQuintal = Number((newAvgCostKg * 100).toFixed(2));

    inventory.currentStockKg = newStockKg;
    inventory.currentStockQuintals = Number((newStockKg / 100).toFixed(2));
    inventory.currentStockTons = Number((newStockKg / 1000).toFixed(3));
    inventory.averageCostPerKg = newAvgCostKg;
    inventory.averageCostPerQuintal = newAvgCostQuintal;
    inventory.totalValuation = newValuation;
    inventory.totalPurchasedKg = Number(((inventory.totalPurchasedKg || 0) + netWeightKg).toFixed(2));
    inventory.totalProcurementExpenditure = Number(((inventory.totalProcurementExpenditure || 0) + grossPurchaseValue).toFixed(2));
    inventory.lastProcurementDate = procurement.procurementDate;
    await inventory.save();

    // Record Stock Movement Ledger
    await PaddyStockMovement.create({
      movementDate: procurement.procurementDate,
      variety: inventory.variety,
      movementType: 'PROCUREMENT',
      referenceModel: 'PaddyProcurement',
      referenceId: procurement._id,
      referenceNumber: procurementNumber,
      quantityChangedKg: netWeightKg,
      quantityChangedQuintals: netWeightQuintals,
      previousStockKg: prevStockKg,
      newStockKg,
      costRatePerKg: ratePerKg,
      costRatePerQuintal: Number((ratePerKg * 100).toFixed(2)),
      totalTransactionValue: grossPurchaseValue,
      notes: `Paddy procurement from ${farmer.name} (${netWeight} ${inputUnit})`,
      recordedBy: req.user._id
    });

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'PADDY_PROCURED',
      entityType: 'PaddyProcurement',
      entityId: procurement._id,
      details: {
        procurementNumber,
        farmer: farmer.name,
        netWeightKg,
        grossPurchaseValue,
        advanceAdjusted: advanceToAdjust,
        remainingPayableDue,
        newStockKg
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: `Paddy procurement ${procurementNumber} recorded successfully.`,
      data: {
        procurement,
        inventorySummary: {
          currentStockKg: inventory.currentStockKg,
          currentStockQuintals: inventory.currentStockQuintals,
          currentStockTons: inventory.currentStockTons,
          totalValuation: inventory.totalValuation
        },
        farmerSummary: {
          remainingAdvanceBalance: farmer ? farmer.currentAdvanceBalance : 0,
          outstandingPayableDue: farmer ? farmer.outstandingPayableBalance : remainingPayableDue
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get paginated Paddy Procurements list with filters
 */
const getPaddyProcurements = async (req, res, next) => {
  try {
    const {
      farmerId,
      variety,
      paymentStatus,
      startDate,
      endDate,
      search,
      page = 1,
      limit = 25
    } = req.query || {};

    const query = {};
    if (farmerId) query.farmerId = farmerId;
    if (variety) query.variety = variety;
    if (paymentStatus) query.paymentStatus = paymentStatus;

    if (startDate || endDate) {
      query.procurementDate = {};
      if (startDate) query.procurementDate.$gte = new Date(startDate);
      if (endDate) query.procurementDate.$lte = new Date(new Date(endDate).setHours(23, 59, 59, 999));
    }

    if (search) {
      query.$or = [
        { procurementNumber: { $regex: search, $options: 'i' } },
        { farmerName: { $regex: search, $options: 'i' } },
        { village: { $regex: search, $options: 'i' } },
        { variety: { $regex: search, $options: 'i' } }
      ];
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [procurements, totalCount, totals] = await Promise.all([
      PaddyProcurement.find(query)
        .populate('farmerId', 'farmerId name village mobileNumber currentAdvanceBalance outstandingPayableBalance')
        .populate('recordedBy', 'name')
        .sort({ procurementDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      PaddyProcurement.countDocuments(query),
      PaddyProcurement.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalGrossValue: { $sum: '$grossPurchaseValue' },
            totalAdvanceAdjusted: { $sum: '$advanceAdjusted' },
            totalInstantPaid: { $sum: '$instantPaidAmount' },
            totalRemainingDue: { $sum: '$remainingPayableDue' },
            totalNetWeightKg: { $sum: '$netWeightKg' }
          }
        }
      ])
    ]);

    const aggregateTotals = totals[0] || {
      totalGrossValue: 0,
      totalAdvanceAdjusted: 0,
      totalInstantPaid: 0,
      totalRemainingDue: 0,
      totalNetWeightKg: 0
    };

    res.status(200).json({
      success: true,
      data: {
        procurements,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalCount / limitNum) || 1
        },
        summary: {
          totalGrossValue: Number(aggregateTotals.totalGrossValue.toFixed(2)),
          totalAdvanceAdjusted: Number(aggregateTotals.totalAdvanceAdjusted.toFixed(2)),
          totalInstantPaid: Number(aggregateTotals.totalInstantPaid.toFixed(2)),
          totalRemainingDue: Number(aggregateTotals.totalRemainingDue.toFixed(2)),
          totalNetWeightKg: Number(aggregateTotals.totalNetWeightKg.toFixed(2)),
          totalNetWeightQuintals: Number((aggregateTotals.totalNetWeightKg / 100).toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single Paddy Procurement by ID with full details
 */
const getPaddyProcurementById = async (req, res, next) => {
  try {
    const procurement = await PaddyProcurement.findById(req.params.id)
      .populate('farmerId')
      .populate('recordedBy', 'name email');

    if (!procurement) {
      return res.status(404).json({
        success: false,
        message: 'Paddy procurement record not found.',
        error: 'NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { procurement }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Settle remaining due payment on a Paddy Procurement
 */
const payProcurementDue = async (req, res, next) => {
  try {
    const { amount, paymentMethod = 'CASH', transactionRef, paymentDate, notes } = req.body;
    const procurement = await PaddyProcurement.findById(req.params.id);

    if (!procurement) {
      return res.status(404).json({
        success: false,
        message: 'Procurement not found.',
        error: 'NOT_FOUND'
      });
    }

    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Payment amount must be greater than zero.',
        error: 'INVALID_AMOUNT'
      });
    }

    if (payAmount > procurement.remainingPayableDue) {
      return res.status(400).json({
        success: false,
        message: `Payment amount (₹${payAmount}) exceeds remaining due (₹${procurement.remainingPayableDue}).`,
        error: 'EXCEEDS_DUE'
      });
    }

    procurement.instantPaidAmount = Number((procurement.instantPaidAmount + payAmount).toFixed(2));
    procurement.totalSettledAmount = Number((procurement.totalSettledAmount + payAmount).toFixed(2));
    procurement.remainingPayableDue = Math.max(0, Number((procurement.remainingPayableDue - payAmount).toFixed(2)));
    procurement.paymentStatus = procurement.remainingPayableDue <= 0 ? 'PAID' : 'PARTIALLY_PAID';

    await procurement.save();

    // Update Farmer
    const farmer = await Farmer.findById(procurement.farmerId);
    if (farmer) {
      farmer.totalPaymentsReceived = Number(((farmer.totalPaymentsReceived || 0) + payAmount).toFixed(2));
      farmer.outstandingPayableBalance = Math.max(0, Number(((farmer.outstandingPayableBalance || 0) - payAmount).toFixed(2)));
      farmer.lastTransactionDate = paymentDate ? new Date(paymentDate) : new Date();
      await farmer.save();
    }

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'PADDY_PAYMENT_SETTLED',
      entityType: 'PaddyProcurement',
      entityId: procurement._id,
      details: {
        procurementNumber: procurement.procurementNumber,
        paid: payAmount,
        method: paymentMethod,
        remainingDue: procurement.remainingPayableDue
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: `Payment of ₹${payAmount.toLocaleString('en-IN')} recorded successfully.`,
      data: { procurement }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get current Paddy Inventory balance and movements
 */
const getPaddyInventory = async (req, res, next) => {
  try {
    const inventories = await PaddyInventory.find().sort({ variety: 1 });
    const movements = await PaddyStockMovement.find()
      .populate('recordedBy', 'name')
      .sort({ movementDate: -1, createdAt: -1 })
      .limit(50);

    const aggregate = inventories.reduce(
      (acc, inv) => {
        acc.totalStockKg += inv.currentStockKg;
        acc.totalValuation += inv.totalValuation;
        acc.totalPurchasedKg += inv.totalPurchasedKg;
        acc.totalSoldKg += inv.totalSoldKg;
        return acc;
      },
      { totalStockKg: 0, totalValuation: 0, totalPurchasedKg: 0, totalSoldKg: 0 }
    );

    res.status(200).json({
      success: true,
      data: {
        inventories,
        movements,
        summary: {
          totalStockKg: Number(aggregate.totalStockKg.toFixed(2)),
          totalStockQuintals: Number((aggregate.totalStockKg / 100).toFixed(2)),
          totalStockTons: Number((aggregate.totalStockKg / 1000).toFixed(3)),
          totalValuation: Number(aggregate.totalValuation.toFixed(2)),
          totalPurchasedKg: Number(aggregate.totalPurchasedKg.toFixed(2)),
          totalPurchasedQuintals: Number((aggregate.totalPurchasedKg / 100).toFixed(2)),
          totalSoldKg: Number(aggregate.totalSoldKg.toFixed(2)),
          totalSoldQuintals: Number((aggregate.totalSoldKg / 100).toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Manual Paddy Stock Adjustment (Loss, Spillage, Physical Count Correction)
 */
const adjustPaddyStock = async (req, res, next) => {
  try {
    const { variety = 'General Paddy', quantityKgChanged, reason, notes } = req.body;

    const changeKg = Number(quantityKgChanged);
    if (!changeKg || changeKg === 0) {
      return res.status(400).json({
        success: false,
        message: 'Quantity changed must be a non-zero number.',
        error: 'INVALID_QUANTITY'
      });
    }

    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Reason for stock adjustment is required.',
        error: 'REASON_REQUIRED'
      });
    }

    let inventory = await PaddyInventory.findOne({ variety: variety.trim() });
    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: 'Paddy inventory record for this variety not found.',
        error: 'INVENTORY_NOT_FOUND'
      });
    }

    const prevStockKg = Number(inventory.currentStockKg || 0);
    const newStockKg = Number((prevStockKg + changeKg).toFixed(2));

    if (newStockKg < 0) {
      return res.status(400).json({
        success: false,
        message: `Adjustment would cause negative stock. Current: ${prevStockKg} KG, Adjustment: ${changeKg} KG.`,
        error: 'NEGATIVE_STOCK_NOT_ALLOWED'
      });
    }

    const costRatePerKg = inventory.averageCostPerKg || 0;
    const newValuation = Number((newStockKg * costRatePerKg).toFixed(2));

    inventory.currentStockKg = newStockKg;
    inventory.currentStockQuintals = Number((newStockKg / 100).toFixed(2));
    inventory.currentStockTons = Number((newStockKg / 1000).toFixed(3));
    inventory.totalValuation = newValuation;
    await inventory.save();

    const voucherNum = await generateVoucherNumber('PADJ', PaddyStockMovement);

    const movement = await PaddyStockMovement.create({
      movementDate: new Date(),
      variety: inventory.variety,
      movementType: changeKg < 0 ? 'TRANSIT_LOSS' : 'STOCK_ADJUSTMENT',
      referenceModel: 'PaddyAdjustment',
      referenceId: inventory._id,
      referenceNumber: voucherNum,
      quantityChangedKg: changeKg,
      quantityChangedQuintals: Number((changeKg / 100).toFixed(2)),
      previousStockKg: prevStockKg,
      newStockKg,
      costRatePerKg,
      costRatePerQuintal: Number((costRatePerKg * 100).toFixed(2)),
      totalTransactionValue: Math.abs(Number((changeKg * costRatePerKg).toFixed(2))),
      notes: `${reason.trim()}${notes ? ' - ' + notes.trim() : ''}`,
      recordedBy: req.user._id
    });

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'PADDY_STOCK_ADJUSTED',
      entityType: 'PaddyInventory',
      entityId: inventory._id,
      details: {
        variety: inventory.variety,
        quantityKgChanged: changeKg,
        prevStockKg,
        newStockKg,
        reason
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: 'Paddy stock adjusted successfully.',
      data: {
        inventory,
        movement
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  recordPaddyProcurement,
  getPaddyProcurements,
  getPaddyProcurementById,
  payProcurementDue,
  getPaddyInventory,
  adjustPaddyStock
};
