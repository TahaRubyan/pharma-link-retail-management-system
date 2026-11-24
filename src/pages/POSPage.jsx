import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Search, 
  ShoppingCart, 
  Trash2, 
  Plus, 
  Minus, 
  Printer, 
  UserCheck, 
  AlertCircle,
  FileCheck,
  CheckCircle,
  Edit2,
  Percent,
  DollarSign,
  RotateCcw,
  UserPlus,
  ShieldAlert,
  Layers,
  CreditCard,
  Send,
  Sparkles,
  HeartPulse,
  Save,
  Truck
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useCart } from '../context/CartContext';
import { useSales } from '../context/SalesContext';
import { useAuth } from '../context/AuthContext';
import { useCustomerDebt } from '../context/CustomerDebtContext';
import { usePatient } from '../context/PatientContext';
import A4InvoicePrintModal from '../components/modals/A4InvoicePrintModal';
import EditLineDiscountTaxModal from '../components/modals/EditLineDiscountTaxModal';
import ThermalPrintModal from '../components/modals/ThermalPrintModal';
import PatientRxDrawer from '../components/modals/PatientRxDrawer';
import RetailSalesReturnModal from '../components/modals/RetailSalesReturnModal';
import POSDebtCustomerModal from '../components/modals/POSDebtCustomerModal';
import WhatsAppCreditModal from '../components/modals/WhatsAppCreditModal';
import AppAlertModal from '../components/modals/AppAlertModal';

export const POSPage = ({ storeMode: propStoreMode }) => {
  const { medicines = [], batches = [], getEarliestValidBatch, deductStock, isExpiryGreaterThan6Months, isExpiryWithin6Months } = useInventory();
  const { cart, addToCart, updateQty, updateCartItem, updateUnitType, removeFromCart, clearCart, rxPatient, setRxPatient, openModal } = useCart();
  const { recordSale } = useSales();
  const { currentShop, user } = useAuth();
  const { recordCreditSale } = useCustomerDebt();
  const { patients = [], addPatient, activePatientForPOS, clearActivePatientForPOS } = usePatient();

  const isRetail = true;

  // Read Global Wholesale & Retail Tax Settings
  const taxSettings = useMemo(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${currentShop?.shopId || 'TEN-TESTING-SHOP'}_tax_settings`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
      if (currentShop?.taxSettings) return currentShop.taxSettings;
    } catch (e) {}
    return {
      enableSalesTax18: true,
      salesTaxRate: 18,
      enableAdvTax05: true,
      advTaxRate: 0.5,
    };
  }, [currentShop]);

  const isSalesTaxEnabled = taxSettings?.enableSalesTax18 !== false;
  const isAdvTaxEnabled = taxSettings?.enableAdvTax05 !== false;
  const salesTaxRateConfig = Number(taxSettings?.salesTaxRate) || 18;
  const advTaxRateConfig = Number(taxSettings?.advTaxRate) || 0.5;

  // Real-time live stock resolver across master catalog & batch registry
  const getLiveItemStock = (itemOrMed) => {
    if (!itemOrMed) return 0;
    const targetId = itemOrMed.medicineId || itemOrMed.id;
    const targetCode = itemOrMed.itemCode;
    const targetName = itemOrMed.name || itemOrMed.brandName;

    const med = medicines.find(
      (m) => (targetId && m.id === targetId) || (targetCode && m.itemCode === targetCode) || (targetName && (m.name === targetName || m.brandName === targetName))
    );

    if (!med) {
      return itemOrMed.availableStock !== undefined ? Number(itemOrMed.availableStock) : (Number(itemOrMed.boxStock) || 0);
    }

    const medBatches = batches.filter((b) => {
      const bMedId = String(b.medicineId || b.id || '').trim();
      const bCode = String(b.itemCode || '').trim().toLowerCase();
      const bName = String(b.medicineName || b.name || '').trim().toLowerCase();

      return (
        (med.id && bMedId === med.id) ||
        (med.itemCode && (bMedId.toLowerCase() === med.itemCode.toLowerCase() || bCode === med.itemCode.toLowerCase())) ||
        (med.name && (bMedId.toLowerCase() === med.name.toLowerCase() || bName === med.name.toLowerCase()))
      );
    });

    const inStockBatches = medBatches.filter(
      (b) => (b.totalTabletsAvailable !== undefined ? Number(b.totalTabletsAvailable) > 0 : Number(b.boxStock) > 0)
    );

    const boxStockNumber = Number(med.boxStock);
    const tabsPerBox = Number(med.tabletsPerBox || 200);
    const batchBoxes = inStockBatches.reduce((acc, b) => acc + ((Number(b.totalTabletsAvailable) || 0) / tabsPerBox), 0);
    return Math.max(!isNaN(boxStockNumber) ? boxStockNumber : 0, batchBoxes);
  };

  // Retail Restricted / Customer Record Toggle & Inline Form State
  const [isCustomerRecordEnabled, setIsCustomerRecordEnabled] = useState(false);
  const [customerRecordForm, setCustomerRecordForm] = useState({
    name: '',
    phone: '',
    cnic: '',
    doctorName: '',
    doctorRegNo: '',
  });
  const [showPatientSuggestions, setShowPatientSuggestions] = useState(false);

  useEffect(() => {
    if (activePatientForPOS) {
      const loaded = {
        name: activePatientForPOS.name || '',
        phone: activePatientForPOS.phone || '',
        cnic: activePatientForPOS.cnic || '',
        doctorName: activePatientForPOS.prescribingDoctor || activePatientForPOS.doctorName || '',
        doctorRegNo: activePatientForPOS.doctorRegNo || '',
      };
      setIsCustomerRecordEnabled(true);
      setCustomerRecordForm(loaded);
      setRxPatient({
        ...loaded,
        address: activePatientForPOS.address || '',
      });
    }
  }, [activePatientForPOS]);

  // Keep CartContext rxPatient synced when inline record form changes
  useEffect(() => {
    if (isCustomerRecordEnabled && (customerRecordForm.name.trim() || customerRecordForm.phone.trim())) {
      setRxPatient({ ...customerRecordForm });
    } else if (!isCustomerRecordEnabled) {
      setRxPatient(null);
    }
  }, [isCustomerRecordEnabled, customerRecordForm]);

  const matchingPatients = useMemo(() => {
    const q = (customerRecordForm.name || customerRecordForm.phone || '').trim().toLowerCase();
    if (!q) return [];
    return patients
      .filter(
        (p) =>
          (p.name && p.name.toLowerCase().includes(q)) ||
          (p.phone && p.phone.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [patients, customerRecordForm.name, customerRecordForm.phone]);

  // Search & Navigation
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedHighlightIndex, setSelectedHighlightIndex] = useState(0);

  // Retail Tendered Cash State
  const [cashTendered, setCashTendered] = useState('');

  // Wholesale Customer & Logistics Personnel State
  const [customerData, setCustomerData] = useState({
    customerName: isRetail ? 'Walk-in Retail Customer' : 'Walk-in / Cash Customer',
    shopName: isRetail ? '' : (currentShop?.shopName || 'Testing Shop'),
    region: currentShop?.city || 'Lahore',
    customerAddress: '',
    licenseNo: '',
    customerNtn: '',
    customerStrn: '',
    filerStatus: 'FILER',
    customerPhone: '',
    bookingPerson: '',
    bookingMan: '',
    bookingPersonPhone: '',
    refNo: '',
    salesPerson: user ? (user.name || user.username) : 'Testing Shop Admin',
    salesPersonRole: 'Counter Cashier',
    deliveryBoy: isRetail ? 'Counter Handover' : 'Express Delivery / Rider',
    deliveryMan: isRetail ? 'Counter Handover' : 'Express Delivery / Rider',
    deliveryBoyPhone: '',
    deliveryBoyVehicle: '',
  });

  // Wholesale Payment Terms: 'DUE' (Territory Delivery Due) | 'CASH' (Immediate Cash)
  const [wholesalePaymentTerms, setWholesalePaymentTerms] = useState('DUE');

  // Wholesale & Retail Discounts (% percentage)
  const [discountPercent, setDiscountPercent] = useState('0');
  const [includeSection23Warranty, setIncludeSection23Warranty] = useState(() => {
    if (currentShop?.warrantySettings?.enableSec23 !== undefined) return currentShop.warrantySettings.enableSec23;
    return true;
  });
  const [includeDrapWarranty, setIncludeDrapWarranty] = useState(() => {
    if (currentShop?.warrantySettings?.enableDrap !== undefined) return currentShop.warrantySettings.enableDrap;
    return true;
  });

  // Modals state
  const [isRetailReturnModalOpen, setIsRetailReturnModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [completedInvoice, setCompletedInvoice] = useState(null);
  const [completedThermalInvoice, setCompletedThermalInvoice] = useState(null);

  // Debt & WhatsApp Modals
  const [isPOSDebtModalOpen, setIsPOSDebtModalOpen] = useState(false);
  const [completedDebtSale, setCompletedDebtSale] = useState(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // Pre-defined Designed Alert Modal State
  const [alertConfig, setAlertConfig] = useState({
    isOpen: false,
    type: 'QUARANTINED',
    title: '',
    message: '',
    itemDetails: null,
    actionLabel: null,
    onAction: null,
  });

  const showAlert = ({ type = 'QUARANTINED', title = '', message = '', itemDetails = null, actionLabel = null, onAction = null }) => {
    setAlertConfig({
      isOpen: true,
      type,
      title,
      message,
      itemDetails,
      actionLabel,
      onAction,
    });
  };

  const closeAlert = () => {
    setAlertConfig((prev) => ({ ...prev, isOpen: false }));
  };

  const searchInputRef = useRef(null);
  const suggestionListRef = useRef(null);

  // Multi-field instant search with DISPLAY_LIMIT = 40 windowing for 60fps counter speed under pressure
  const DISPLAY_LIMIT = 40;
  const searchResults = useMemo(() => {
    if (!isSearchFocused && !searchQuery.trim()) return [];
    if (!searchQuery.trim()) return medicines.slice(0, DISPLAY_LIMIT);

    const q = searchQuery.toLowerCase().trim();

    // Fast O(1) scan for exact barcode or itemCode match
    const exactMatch = medicines.find(
      (m) => (m.barcode && m.barcode.toLowerCase() === q) || (m.itemCode && m.itemCode.toString().toLowerCase() === q)
    );
    if (exactMatch) {
      return [exactMatch];
    }

    const results = [];
    for (let i = 0; i < medicines.length; i++) {
      const m = medicines[i];
      const matches =
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.brandName && m.brandName.toLowerCase().includes(q)) ||
        (m.formula && m.formula.toLowerCase().includes(q)) ||
        (m.genericFormula && m.genericFormula.toLowerCase().includes(q)) ||
        (m.itemCode && m.itemCode.toString().toLowerCase().includes(q)) ||
        (m.barcode && m.barcode.toLowerCase().includes(q)) ||
        (m.rackLocation && m.rackLocation.toLowerCase().includes(q)) ||
        (m.location && m.location.toLowerCase().includes(q)) ||
        (m.category && m.category.toLowerCase().includes(q));

      if (matches) {
        results.push(m);
        if (results.length >= DISPLAY_LIMIT) break;
      }
    }
    return results;
  }, [medicines, searchQuery, isSearchFocused]);

  // Keep highlighted index in view when navigating with arrow keys
  useEffect(() => {
    if (isSearchFocused && searchResults.length > 0) {
      const itemEl = document.getElementById(`search-result-item-${selectedHighlightIndex}`);
      if (itemEl && suggestionListRef.current) {
        itemEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedHighlightIndex, searchResults]);

  // Full Keyboard Navigation (Hotkeys F1-F9, Arrow Keys, Enter, Escape)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F1') {
        e.preventDefault();
        clearCart();
      } else if (e.key === 'F2') {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
      } else if (e.key === 'F9' && isRetail && cart.length > 0) {
        e.preventDefault();
        handleRetailCheckoutPrint();
      }

      if (e.key === 'Enter') {
        if (document.activeElement === searchInputRef.current) {
          e.preventDefault();
          if (!isSearchFocused) {
            setIsSearchFocused(true);
            setSelectedHighlightIndex(0);
          } else if (searchResults.length > 0) {
            const match = searchResults[selectedHighlightIndex];
            if (match) {
              handleSelectMedicine(match);
            }
          }
        }
      } else if (e.key === 'ArrowDown' && isSearchFocused && searchResults.length > 0) {
        e.preventDefault();
        setSelectedHighlightIndex((prev) => (prev + 1) % searchResults.length);
      } else if (e.key === 'ArrowUp' && isSearchFocused && searchResults.length > 0) {
        e.preventDefault();
        setSelectedHighlightIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
      } else if (e.key === 'Escape') {
        setIsSearchFocused(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchResults, selectedHighlightIndex, isRetail, cart, isSearchFocused]);

  /**
   * Distinguish between:
   * 1. ACTIVE IN STOCK (tablets > 0, expiry valid)
   * 2. OUT OF STOCK (stock is 0 - cannot sell, but CAN make PO to restock!)
   * 3. QUARANTINED (explicit status 'Quarantined RTV' or DRAP recall - cannot sell & cannot PO)
   * 4. SHORT EXPIRY (wholesale expiry <= 6 months - routed to RTV)
   */
  const getMedicineStockStatus = (medicine) => {
    if (!medicine) return { status: 'OUT_OF_STOCK', reason: 'Item not found' };
    const medId = medicine.id || medicine.itemCode;
    const medCode = medicine.itemCode ? String(medicine.itemCode).trim().toLowerCase() : '';
    const medName = (medicine.name || medicine.brandName || '').trim().toLowerCase();

    // Batches linked to this medicine using flexible matching across ID, code, and name
    const medBatches = batches.filter((b) => {
      const bMedId = String(b.medicineId || b.id || '').trim();
      const bCode = String(b.itemCode || '').trim().toLowerCase();
      const bName = String(b.medicineName || b.name || '').trim().toLowerCase();

      return (
        (medId && bMedId === medId) ||
        (medCode && (bMedId.toLowerCase() === medCode || bCode === medCode)) ||
        (medName && (bMedId.toLowerCase() === medName || bName === medName))
      );
    });

    // Explicit quarantine flags
    const hasQuarantinedBatch = medBatches.some(
      (b) => b.status === 'Quarantined RTV' || (b.status && b.status.toLowerCase().includes('quarantine'))
    );
    const isExplicitlyQuarantined = Boolean(medicine.isQuarantined || medicine.status === 'Quarantined RTV');

    // In-stock batches (totalTabletsAvailable > 0)
    const inStockBatches = medBatches.filter(
      (b) => (b.totalTabletsAvailable !== undefined ? Number(b.totalTabletsAvailable) > 0 : (Number(b.boxStock) > 0))
    );

    // Calculate effective total stock in boxes from both medicine catalog and batch totals
    const boxStockNumber = Number(medicine.boxStock);
    const tabsPerBox = Number(medicine.tabletsPerBox || (Number(medicine.stripsPerBox || 10) * Number(medicine.tabletsPerStrip || 10)) || 200);
    const batchBoxes = inStockBatches.reduce((acc, b) => acc + ((Number(b.totalTabletsAvailable) || 0) / tabsPerBox), 0);
    const totalAvailableBoxes = Math.max(!isNaN(boxStockNumber) ? boxStockNumber : 0, batchBoxes);

    // If stock is truly depleted (0 boxes both in catalog and batches)
    if (totalAvailableBoxes <= 0 && inStockBatches.length === 0) {
      if (hasQuarantinedBatch || isExplicitlyQuarantined) {
        return { status: 'QUARANTINED', reason: 'Quarantined RTV / Regulatory Lock' };
      }
      return { status: 'OUT_OF_STOCK', reason: 'Stock Depleted (0 Boxes Available)' };
    }

    // If all remaining in-stock batches are quarantined
    const nonQuarantinedInStock = inStockBatches.filter((b) => b.status !== 'Quarantined RTV');
    if (inStockBatches.length > 0 && nonQuarantinedInStock.length === 0) {
      return { status: 'QUARANTINED', reason: 'Quarantined RTV / Regulatory Lock' };
    }

    // Resolve earliest valid batch (supports passing the medicine object)
    const resolvedBatch = getEarliestValidBatch(medicine, !isRetail);

    if (!resolvedBatch) {
      // In wholesale mode, check if item has stock but expires <= 6 months
      if (!isRetail && (inStockBatches.length > 0 || medicine.expiryDate)) {
        const candidateExpiry = inStockBatches[0]?.expiryDate || medicine.expiryDate;
        if (candidateExpiry && typeof isExpiryWithin6Months === 'function' && isExpiryWithin6Months(candidateExpiry)) {
          return { status: 'SHORT_EXPIRY', batch: inStockBatches[0], reason: `Expiry (${candidateExpiry}) is within 6 Months` };
        }
      }

      // If positive box stock exists, provision an active batch so sale is NEVER blocked
      if (totalAvailableBoxes > 0) {
        const boxCost = Number(medicine.purchaseCost !== undefined ? medicine.purchaseCost : (medicine.purchasePriceBox !== undefined ? medicine.purchasePriceBox : (medicine.boxCost || 0)));
        const sellingRate = Number(medicine.boxSellingPrice !== undefined ? medicine.boxSellingPrice : (medicine.boxPrice !== undefined ? medicine.boxPrice : (medicine.price || boxCost)));
        const activeProvisionedBatch = {
          id: `BATCH-${medicine.id || 'STOCK'}-ACTIVE`,
          batchNo: medicine.batchNo || `B26-${medicine.itemCode || 'STOCK'}`,
          batchNumber: medicine.batchNo || `B26-${medicine.itemCode || 'STOCK'}`,
          medicineId: medicine.id || medId,
          distributorName: medicine.manufacturer || 'Authorized Distributor',
          expiryDate: medicine.expiryDate || '2028-12-31',
          totalTabletsAvailable: totalAvailableBoxes * tabsPerBox,
          boxPrice: sellingRate,
          boxSellingPrice: sellingRate,
          purchasePriceBox: boxCost,
          purchaseRate: boxCost,
          purchaseCost: boxCost,
          pricePerTablet: Number(medicine.pricePerTablet || (tabsPerBox > 0 ? (sellingRate / tabsPerBox) : 0)),
          status: 'Active Stock',
          rackLocation: medicine.rackLocation || '',
        };
        return { status: 'AVAILABLE', batch: activeProvisionedBatch, availableBoxes: totalAvailableBoxes };
      }

      return { status: 'OUT_OF_STOCK', reason: 'Stock Depleted (0 Boxes Available)' };
    }

    return { status: 'AVAILABLE', batch: resolvedBatch, availableBoxes: totalAvailableBoxes };
  };

  const handleSelectMedicine = (medicine) => {
    const stockStatus = getMedicineStockStatus(medicine);

    if (stockStatus.status === 'QUARANTINED') {
      showAlert({
        type: 'QUARANTINED',
        title: 'Item Quarantined — Regulatory Restriction',
        message: `You cannot add "${medicine.brandName || medicine.name}" to cart or make a PO on it. This pharmaceutical product is currently placed under Quarantine (DRAP / Vendor RTV) and is legally restricted from counter sales and purchasing until cleared by the Pharmacist.`,
        itemDetails: {
          name: medicine.brandName || medicine.name,
          itemCode: medicine.itemCode || medicine.id,
          status: 'Quarantined RTV',
          expiryDate: medicine.expiryDate || 'N/A',
        }
      });
      return;
    }

    if (stockStatus.status === 'OUT_OF_STOCK') {
      showAlert({
        type: 'OUT_OF_STOCK',
        title: 'Stock Depleted (Zero Inventory)',
        message: `"${medicine.brandName || medicine.name}" currently has 0 available boxes in active inventory. You cannot add this item to cart. You can generate an Inward Purchase Order (PO) to replenish stock from authorized suppliers.`,
        itemDetails: {
          name: medicine.brandName || medicine.name,
          itemCode: medicine.itemCode || medicine.id,
          status: 'Out of Stock (0 Units Available)',
        }
      });
      return;
    }

    if (stockStatus.status === 'SHORT_EXPIRY') {
      showAlert({
        type: 'SHORT_EXPIRY',
        title: 'DRAP Wholesale Expiry Lock (≤ 6 Months)',
        message: `Cannot sell "${medicine.brandName || medicine.name}". The earliest available batch (${stockStatus.batch?.expiryDate || 'N/A'}) expires within 6 months. Under DRAP Wholesale Drug Rules (Form 20/21), near-expiry stock is locked from counter sales and routed to Vendor Returns (RTV).`,
        itemDetails: {
          name: medicine.brandName || medicine.name,
          itemCode: medicine.itemCode || medicine.id,
          batchNo: stockStatus.batch?.batchNo || stockStatus.batch?.batchNumber || 'N/A',
          expiryDate: stockStatus.batch?.expiryDate || 'N/A',
          status: '≤ 6M Near Expiry (RTV)',
        }
      });
      return;
    }

    // Available: Add to cart with live stock check
    const availableBoxes = stockStatus.availableBoxes !== undefined ? Number(stockStatus.availableBoxes) : getLiveItemStock(medicine);
    const medId = medicine.id || medicine.medicineId || medicine.itemCode;
    const existingCartItem = cart.find(
      (i) => (i.medicineId === medId || i.id === medId || (medicine.itemCode && i.itemCode === medicine.itemCode))
    );
    const currentInCart = existingCartItem ? Number(existingCartItem.qty || existingCartItem.quantity || 0) : 0;

    if (currentInCart >= availableBoxes) {
      showAlert({
        type: 'WARNING',
        title: 'Stock Limit Reached',
        message: `Cannot add more "${medicine.brandName || medicine.name}". You already have ${currentInCart} box(es) in the cart, which equals all available stock (${availableBoxes} boxes). Overselling is strictly blocked.`,
        itemDetails: {
          name: medicine.brandName || medicine.name,
          itemCode: medicine.itemCode || medicine.id,
          status: `${availableBoxes} Total in Stock (${currentInCart} in Cart)`,
        }
      });
      return;
    }

    if (!isRetail) {
      addToCart(medicine, stockStatus.batch, 'Box', availableBoxes);
    } else {
      addToCart(medicine, stockStatus.batch, 'Tablet', availableBoxes);
    }

    setSearchQuery('');
    setSelectedHighlightIndex(0);
    setIsSearchFocused(false);
    if (searchInputRef.current) searchInputRef.current.focus();
  };

  // Cart Calculations
  const hasControlledOrRx = cart.some(
    (i) => i.requiresPrescription || i.controlledType === 'Narcotic' || i.controlledType === 'Steroid'
  );

  // Auto-enable Customer / Rx Record toggle whenever a restricted / prescription drug enters the cart
  useEffect(() => {
    if (hasControlledOrRx) {
      setIsCustomerRecordEnabled(true);
    }
  }, [hasControlledOrRx]);

  const round2 = (num) => Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;

  const getItemRate = (item) => {
    if (item.boxPrice !== undefined && item.boxPrice !== null && !isNaN(Number(item.boxPrice))) return Number(item.boxPrice);
    if (item.price !== undefined && item.price !== null && !isNaN(Number(item.price))) return Number(item.price);
    if (item.unitPrice !== undefined && item.unitPrice !== null && !isNaN(Number(item.unitPrice))) return Number(item.unitPrice);
    if (item.boxSellingPrice !== undefined && item.boxSellingPrice !== null && !isNaN(Number(item.boxSellingPrice))) return Number(item.boxSellingPrice);
    if (item.purchaseCost !== undefined && item.purchaseCost !== null && !isNaN(Number(item.purchaseCost))) return Number(item.purchaseCost);
    if (item.purchasePriceBox !== undefined && item.purchasePriceBox !== null && !isNaN(Number(item.purchasePriceBox))) return Number(item.purchasePriceBox);
    return 0;
  };

  const grossSubtotal = round2(cart.reduce((sum, item) => {
    const q = Number(item.qty || item.quantity || 1);
    let unitPrice = getItemRate(item);

    if (isRetail) {
      if (item.unitSelection === 'Tablet') {
        unitPrice = Number(item.pricePerTablet || (unitPrice / (item.tabletsPerBox || 200)) || 0);
      } else if (item.unitSelection === 'Strip') {
        unitPrice = Number(item.stripPrice || (unitPrice / (item.stripsPerBox || 10)) || 0);
      }
    }

    return sum + unitPrice * q;
  }, 0));

  const totalLineDiscounts = round2(cart.reduce((sum, item) => {
    const q = Number(item.qty || item.quantity || 1);
    const rate = getItemRate(item);
    const gross = rate * q;
    const disc = item.discount !== undefined ? Number(item.discount) : (gross * (Number(item.discountPercent || 0) / 100));
    return sum + disc;
  }, 0));

  const totalSalesTax18 = !isSalesTaxEnabled ? 0 : round2(cart.reduce((sum, item) => {
    const q = Number(item.qty || item.quantity || 1);
    const rate = getItemRate(item);
    const gross = rate * q;
    const disc = item.discount !== undefined ? Number(item.discount) : (gross * (Number(item.discountPercent || 0) / 100));
    const taxable = Math.max(0, gross - disc);
    const tr = Number(item.saleTaxPercent !== undefined ? item.saleTaxPercent : salesTaxRateConfig);
    if (tr === 18 || tr === salesTaxRateConfig) {
      return sum + (item.salesTax18 !== undefined && item.salesTax18 !== null ? Number(item.salesTax18) : (taxable * (salesTaxRateConfig / 100)));
    }
    return sum;
  }, 0));

  const totalSalesTax19 = !isSalesTaxEnabled ? 0 : round2(cart.reduce((sum, item) => {
    const q = Number(item.qty || item.quantity || 1);
    const rate = getItemRate(item);
    const gross = rate * q;
    const disc = item.discount !== undefined ? Number(item.discount) : (gross * (Number(item.discountPercent || 0) / 100));
    const taxable = Math.max(0, gross - disc);
    const tr = Number(item.saleTaxPercent !== undefined ? item.saleTaxPercent : 18);
    if (tr === 19) {
      return sum + (item.salesTax18 !== undefined && item.salesTax18 !== null ? Number(item.salesTax18) : (taxable * 0.19));
    }
    return sum;
  }, 0));

  const totalOtherSalesTax = !isSalesTaxEnabled ? 0 : round2(cart.reduce((sum, item) => {
    const q = Number(item.qty || item.quantity || 1);
    const rate = getItemRate(item);
    const gross = rate * q;
    const disc = item.discount !== undefined ? Number(item.discount) : (gross * (Number(item.discountPercent || 0) / 100));
    const taxable = Math.max(0, gross - disc);
    const tr = Number(item.saleTaxPercent !== undefined ? item.saleTaxPercent : salesTaxRateConfig);
    if (tr !== 18 && tr !== 19 && tr !== salesTaxRateConfig && tr > 0) {
      return sum + (item.salesTax18 !== undefined && item.salesTax18 !== null ? Number(item.salesTax18) : (taxable * (tr / 100)));
    }
    return sum;
  }, 0));

  const totalSalesTaxAll = round2(totalSalesTax18 + totalSalesTax19 + totalOtherSalesTax);

  const totalAdvTax05 = !isAdvTaxEnabled ? 0 : round2(cart.reduce((sum, item) => {
    const q = Number(item.qty || item.quantity || 1);
    const rate = getItemRate(item);
    const gross = rate * q;
    const disc = item.discount !== undefined ? Number(item.discount) : (gross * (Number(item.discountPercent || 0) / 100));
    const taxable = Math.max(0, gross - disc);
    return sum + (item.advTax05 !== undefined && item.advTax05 !== null ? Number(item.advTax05) : (taxable * (advTaxRateConfig / 100)));
  }, 0));

  const totalTaxes = isRetail ? 0 : round2(totalSalesTaxAll + totalAdvTax05);
  const orderDiscountAmount = round2((grossSubtotal * (Number(discountPercent) || 0)) / 100);
  const finalBillAmount = Math.max(0, round2(grossSubtotal - totalLineDiscounts - orderDiscountAmount + totalTaxes));

  const tenderedNum = Number(cashTendered) || 0;
  const changeDue = Math.max(0, round2(tenderedNum - finalBillAmount));

  const handleRowDoubleClick = (item) => {
    if (!isRetail) {
      const liveStock = getLiveItemStock(item);
      setEditingItem({ ...item, availableStock: liveStock });
      setIsEditModalOpen(true);
    }
  };

  const handleUnitToggle = (item, newUnit) => {
    if (typeof updateUnitType === 'function') {
      updateUnitType(item.medicineId || item.id, item.batchNo || item.batchNumber, newUnit);
    }
  };

  const handleSaveItemUpdates = (updatedItem) => {
    if (typeof updateCartItem === 'function') {
      updateCartItem(updatedItem);
    } else {
      updateQty(updatedItem.medicineId || updatedItem.id, updatedItem.batchNo || updatedItem.batchNumber, updatedItem.qty);
    }
  };

  // Safe Increment Action respecting stock bounds
  const handleIncrementQty = (item) => {
    const available = getLiveItemStock(item);
    const currentQty = Number(item.qty || item.quantity || 1);
    if (currentQty >= available) {
      showAlert({
        type: 'WARNING',
        title: 'Stock Limit Reached',
        message: `Cannot increase quantity. "${item.name || item.brandName}" only has ${available} box(es) in available inventory. Overselling is strictly blocked.`,
        itemDetails: {
          name: item.name || item.brandName,
          itemCode: item.itemCode || item.medicineId || item.id,
          status: `Max ${available} Available in Stock`,
        }
      });
      return;
    }
    updateQty(item.medicineId || item.id, item.batchNo, currentQty + 1, available);
  };

  // Strict Pre-Checkout Stock Audit Guard
  const validateCartStock = () => {
    const violations = [];
    cart.forEach((item) => {
      const available = getLiveItemStock(item);
      const ordered = Number(item.qty || item.quantity || 1);
      if (ordered > available) {
        violations.push({
          name: item.name || item.brandName || 'Medicine',
          ordered,
          available,
        });
      }
    });
    return violations;
  };

  // Build Invoice Data Object
  const generateInvoiceData = (isPrint = false, paymentModeOverride = null) => {
    const isWholesaleCredit = !isRetail && (paymentModeOverride === 'CREDIT' || wholesalePaymentTerms === 'DUE');
    const isRetailCredit = isRetail && paymentModeOverride === 'CREDIT';
    const isCredit = isWholesaleCredit || isRetailCredit;
    const paymentMode = paymentModeOverride || (isCredit ? 'CREDIT' : 'Cash');
    const paymentStatus = isCredit ? 'NOT_PAID' : 'PAID';
    const remainingDebt = isCredit ? finalBillAmount : 0;

    const initialLogs = isCredit ? [] : [{
      id: `LOG-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      amountPaid: finalBillAmount,
      remainingDebt: 0,
      collectedBy: user ? user.name : 'Testing Shop Admin',
      method: 'Cash at Counter'
    }];

    const activeCustomerRecord = isCustomerRecordEnabled
      ? {
          name: customerRecordForm.name.trim(),
          phone: customerRecordForm.phone.trim(),
          cnic: customerRecordForm.cnic.trim(),
          doctorName: customerRecordForm.doctorName.trim(),
          doctorRegNo: customerRecordForm.doctorRegNo.trim(),
        }
      : rxPatient;

    return {
      invoiceNo: `INV-RET-${Date.now().toString().slice(-6)}`,
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      saleType: isCredit ? 'Retail Credit / Debt' : 'Retail Cash',
      customerName: activeCustomerRecord?.name || 'Walk-in Retail Customer',
      customerShopName: '',
      shopName: currentShop?.shopName || 'Retail Medical Store',
      customerPhone: activeCustomerRecord?.phone || '',
      customerCnic: activeCustomerRecord?.cnic || '',
      customerAddress: activeCustomerRecord?.address || '',
      region: currentShop?.city || '',
      deliveryBoy: 'Counter Handover',
      deliveryMan: 'Counter Handover',
      deliveryBoyPhone: '',
      deliveryBoyVehicle: '',
      bookingPerson: '',
      bookingMan: '',
      bookingPersonPhone: '',
      refNo: '',
      salesPerson: user ? (user.name || user.username) : 'Retail Store Admin',
      cashierName: user ? (user.name || user.username) : 'Retail Store Admin',
      salesPersonRole: user?.role || 'Counter Cashier',
      licenseNo: '',
      customerNtn: '',
      customerStrn: '',
      filerStatus: 'FILER',
      doctorName: activeCustomerRecord?.doctorName
        ? (activeCustomerRecord.doctorRegNo
            ? `${activeCustomerRecord.doctorName} (${activeCustomerRecord.doctorRegNo})`
            : activeCustomerRecord.doctorName)
        : '-',
      patient: activeCustomerRecord?.name ? activeCustomerRecord : null,
      rxPatient: activeCustomerRecord?.name ? activeCustomerRecord : null,
      items: [...cart],
      subtotal: grossSubtotal,
      grossTotal: grossSubtotal,
      discountPercent: Number(discountPercent) || 0,
      discount: round2(totalLineDiscounts + orderDiscountAmount),
      totalSalesTax18,
      totalSalesTax19,
      totalOtherSalesTax,
      totalSalesTaxAll,
      totalAdvTax05,
      totalTax: totalTaxes,
      netTotal: finalBillAmount,
      grandTotal: finalBillAmount,
      cashTendered: isCredit ? 0 : (tenderedNum > 0 ? tenderedNum : finalBillAmount),
      changeDue: isCredit ? 0 : (tenderedNum > 0 ? changeDue : 0),
      includeSection23Warranty,
      includeDrapWarranty,
      paymentMode,
      paymentStatus,
      remainingDebt,
      paymentLogs: initialLogs,
      taxSettings: {
        enableSalesTax18: isSalesTaxEnabled,
        salesTaxRate: salesTaxRateConfig,
        enableAdvTax05: isAdvTaxEnabled,
        advTaxRate: advTaxRateConfig,
      },
    };
  };

  // Validate Customer / Rx Details if toggle is ON or cart contains Controlled/Rx items
  const validateCustomerRecordIfRequired = () => {
    if (!isCustomerRecordEnabled && !hasControlledOrRx) return true;
    const name = customerRecordForm.name.trim();
    const phone = customerRecordForm.phone.trim();
    const doctor = customerRecordForm.doctorName.trim();

    if (!name || !phone) {
      setIsCustomerRecordEnabled(true);
      showAlert({
        type: 'WARNING',
        title: 'Customer / Rx Details Required',
        message: hasControlledOrRx
          ? 'This cart includes a Prescription / Controlled drug. Please enter Customer Name, Phone, and Prescribing Doctor Name before checkout.'
          : 'Customer Record toggle is enabled. Please enter at least Customer Name and Phone Number (or turn off the toggle for walk-in OTC sales).',
      });
      return false;
    }

    if (hasControlledOrRx && !doctor) {
      setIsCustomerRecordEnabled(true);
      showAlert({
        type: 'WARNING',
        title: 'Prescribing Doctor Required',
        message: 'Cart contains a Schedule-H or Controlled medicine. Please enter the Prescribing Doctor Name for the Narcotics / Rx register.',
      });
      return false;
    }

    return true;
  };

  // Save new customer/patient to Patients Registry & reset inline toggle form after sale
  const finalizeCustomerRecordAfterSale = (saleTotal = 0) => {
    if (isCustomerRecordEnabled && customerRecordForm.name.trim()) {
      const cleanName = customerRecordForm.name.trim().toLowerCase();
      const cleanPhone = customerRecordForm.phone.trim();
      const alreadyExists = patients.some(
        (p) =>
          (p.name || '').trim().toLowerCase() === cleanName &&
          (!cleanPhone || (p.phone || '').trim() === cleanPhone)
      );
      if (!alreadyExists && typeof addPatient === 'function') {
        addPatient({
          name: customerRecordForm.name.trim(),
          phone: cleanPhone,
          cnic: customerRecordForm.cnic.trim(),
          prescribingDoctor: customerRecordForm.doctorName.trim()
            ? (customerRecordForm.doctorRegNo.trim()
                ? `${customerRecordForm.doctorName.trim()} (${customerRecordForm.doctorRegNo.trim()})`
                : customerRecordForm.doctorName.trim())
            : '',
          doctorRegNo: customerRecordForm.doctorRegNo.trim(),
          totalSpend: saleTotal,
        });
      }
    }
    setCustomerRecordForm({ name: '', phone: '', cnic: '', doctorName: '', doctorRegNo: '' });
    setIsCustomerRecordEnabled(false);
    setShowPatientSuggestions(false);
    setRxPatient(null);
    if (typeof clearActivePatientForPOS === 'function') clearActivePatientForPOS();
  };

  // 1. Action: Print Receipt & Complete Cash Checkout
  const handleRetailCheckoutPrint = () => {
    if (cart.length === 0) {
      showAlert({
        type: 'WARNING',
        title: 'Billing Cart Empty',
        message: 'Your cart is empty. Please search and add medicines before printing receipt.',
      });
      return;
    }
    if (!validateCustomerRecordIfRequired()) return;
    const stockViolations = validateCartStock();
    if (stockViolations.length > 0) {
      showAlert({
        type: 'WARNING',
        title: 'Cannot Complete Sale — Stock Exceeded',
        message: `The following item(s) exceed available inventory:\n\n${stockViolations.map((v) => `• ${v.name}: In Stock = ${v.available}, In Cart = ${v.ordered}`).join('\n')}\n\nPlease adjust the quantities to match available inventory before billing.`,
      });
      return;
    }
    if (isCheckingOut) return;

    setIsCheckingOut(true);
    try {
      const invoiceData = generateInvoiceData(true, 'Cash');
      deductStock(cart);
      recordSale(invoiceData);
      setCompletedThermalInvoice(invoiceData);
      clearCart();
      setCashTendered('');
      finalizeCustomerRecordAfterSale(invoiceData.netTotal);
    } finally {
      setIsCheckingOut(false);
    }
  };

  // 2. Action: Save Order / Instant Cash Checkout
  const handleSaveOrderCash = () => {
    if (cart.length === 0) {
      showAlert({
        type: 'WARNING',
        title: 'Billing Cart Empty',
        message: 'Your cart is empty. Please search and add medicines to bill before saving order.',
      });
      return;
    }
    if (!validateCustomerRecordIfRequired()) return;
    const stockViolations = validateCartStock();
    if (stockViolations.length > 0) {
      showAlert({
        type: 'WARNING',
        title: 'Cannot Complete Sale — Stock Exceeded',
        message: `The following item(s) exceed available inventory:\n\n${stockViolations.map((v) => `• ${v.name}: In Stock = ${v.available}, In Cart = ${v.ordered}`).join('\n')}\n\nPlease adjust the quantities to match available inventory before billing.`,
      });
      return;
    }
    if (isCheckingOut) return;

    setIsCheckingOut(true);
    try {
      const invoiceData = generateInvoiceData(false, 'Cash');
      deductStock(cart);
      recordSale(invoiceData);
      clearCart();
      setCashTendered('');
      finalizeCustomerRecordAfterSale(invoiceData.netTotal);
      showAlert({
        type: 'INFO',
        title: 'Order Saved & Stock Deducted',
        message: `Invoice #${invoiceData.invoiceNo} for Rs. ${invoiceData.netTotal.toFixed(2)} completed successfully! Stock updated.`,
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  // 3. Action: Add to Customer Debt / Udhar (Khata)
  const handleInitiateDebtCheckout = () => {
    if (cart.length === 0) {
      showAlert({
        type: 'WARNING',
        title: 'Billing Cart Empty',
        message: 'Your cart is empty. Please search and add medicines before initiating Khata (credit) sale.',
      });
      return;
    }
    const stockViolations = validateCartStock();
    if (stockViolations.length > 0) {
      showAlert({
        type: 'WARNING',
        title: 'Cannot Initiate Debt Sale — Stock Exceeded',
        message: `The following item(s) exceed available inventory:\n\n${stockViolations.map((v) => `• ${v.name}: In Stock = ${v.available}, In Cart = ${v.ordered}`).join('\n')}\n\nPlease adjust the quantities to match available inventory before initiating credit sale.`,
      });
      return;
    }
    setIsPOSDebtModalOpen(true);
  };

  const handleConfirmCreditSale = (debtCustomer) => {
    const stockViolations = validateCartStock();
    if (stockViolations.length > 0) {
      showAlert({
        type: 'WARNING',
        title: 'Cannot Complete Sale — Stock Exceeded',
        message: `The following item(s) exceed available inventory:\n\n${stockViolations.map((v) => `• ${v.name}: In Stock = ${v.available}, In Cart = ${v.ordered}`).join('\n')}\n\nPlease adjust the quantities to match available inventory before billing.`,
      });
      return;
    }
    if (isCheckingOut) return;
    setIsCheckingOut(true);

    try {
      const invoiceData = generateInvoiceData(false, 'CREDIT');
      invoiceData.customerName = debtCustomer.name;
      invoiceData.customerPhone = debtCustomer.phone;
      invoiceData.customerAddress = debtCustomer.address;

      // Record to Customer Debt Ledger
      recordCreditSale(debtCustomer.id, invoiceData);

      // Record in global sales history
      recordSale(invoiceData);

      // Deduct stock from earliest expiry batch
      deductStock(cart);

      setIsPOSDebtModalOpen(false);
      clearCart();
      setCashTendered('');
      finalizeCustomerRecordAfterSale(invoiceData.netTotal);

      // Open WhatsApp Share prompt
      setCompletedDebtSale({
        customer: debtCustomer,
        saleData: invoiceData,
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  // Wholesale Checkout -> A4 Commercial Dual-Page Invoice
  const handleWholesaleCheckout = (forcedTerms = null) => {
    if (cart.length === 0) {
      showAlert({
        type: 'WARNING',
        title: 'Billing Cart Empty',
        message: 'Please add medicines to cart to generate commercial wholesale invoice.',
      });
      return;
    }
    const stockViolations = validateCartStock();
    if (stockViolations.length > 0) {
      showAlert({
        type: 'WARNING',
        title: 'Cannot Complete Sale — Stock Exceeded',
        message: `The following item(s) exceed available inventory:\n\n${stockViolations.map((v) => `• ${v.name}: In Stock = ${v.available}, In Cart = ${v.ordered}`).join('\n')}\n\nPlease adjust the quantities to match available inventory before billing.`,
      });
      return;
    }
    if (isCheckingOut) return;

    setIsCheckingOut(true);
    try {
      const activeTerms = forcedTerms || wholesalePaymentTerms;
      const invoiceData = generateInvoiceData(true, activeTerms === 'DUE' ? 'CREDIT' : 'Cash');
      deductStock(cart);
      recordSale(invoiceData);
      setCompletedInvoice(invoiceData);
      clearCart();
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontFamily: 'var(--font-sans)' }}>
      {/* CLEAN RETAIL POS TOP BAR: CUSTOMER / RX RECORD TOGGLE + UTILITY ACTIONS */}
      <div
        className="card"
        style={{
          padding: '0.65rem 1rem',
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          {/* Interactive Toggle Switch: Record Customer / Rx Details */}
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.6rem',
              cursor: hasControlledOrRx ? 'not-allowed' : 'pointer',
              userSelect: 'none',
              padding: '0.35rem 0.75rem',
              borderRadius: '10px',
              backgroundColor: isCustomerRecordEnabled ? '#fffbeb' : '#f8fafc',
              border: `1px solid ${isCustomerRecordEnabled ? '#fcd34d' : '#e2e8f0'}`,
              transition: 'all 0.15s ease',
            }}
            title="Enable when dispensing restricted / prescription items or when customer details must be recorded"
          >
            <input
              type="checkbox"
              checked={isCustomerRecordEnabled}
              disabled={hasControlledOrRx}
              onChange={(e) => {
                const next = e.target.checked;
                setIsCustomerRecordEnabled(next);
                if (!next) {
                  setCustomerRecordForm({ name: '', phone: '', cnic: '', doctorName: '', doctorRegNo: '' });
                  setShowPatientSuggestions(false);
                  setRxPatient(null);
                  if (typeof clearActivePatientForPOS === 'function') clearActivePatientForPOS();
                }
              }}
              style={{ width: '16px', height: '16px', accentColor: '#d97706', cursor: hasControlledOrRx ? 'not-allowed' : 'pointer' }}
            />
            <HeartPulse size={15} color={isCustomerRecordEnabled ? '#d97706' : '#64748b'} />
            <span style={{ fontSize: '12px', fontWeight: 700, color: isCustomerRecordEnabled ? '#92400e' : '#334155' }}>
              Record Customer / Rx Details
            </span>
            {hasControlledOrRx && (
              <span style={{ fontSize: '10px', fontWeight: 800, backgroundColor: '#fef3c7', color: '#b45309', padding: '0.1rem 0.4rem', borderRadius: '6px', border: '1px solid #fde68a' }}>
                Required (Rx / Controlled)
              </span>
            )}
          </label>

          {isCustomerRecordEnabled && customerRecordForm.name.trim() && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '11.5px', color: '#0369a1', backgroundColor: '#f0f9ff', padding: '0.3rem 0.65rem', borderRadius: '8px', border: '1px solid #bae6fd', fontWeight: 600 }}>
              <UserCheck size={14} color="#0284c7" />
              <span>{customerRecordForm.name}</span>
              {customerRecordForm.phone && <span style={{ color: '#64748b' }}>• {customerRecordForm.phone}</span>}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={clearCart}
            className="btn btn-outline"
            style={{ borderRadius: '8px', fontSize: '11px', padding: '0.4rem 0.65rem' }}
            title="Hotkey: F1"
          >
            Clear Cart (F1)
          </button>
          <button
            onClick={() => setIsRetailReturnModalOpen(true)}
            className="btn btn-outline"
            style={{ borderRadius: '8px', fontSize: '11px', padding: '0.4rem 0.65rem', color: '#dc2626', borderColor: '#fca5a5' }}
          >
            <RotateCcw size={13} /> Counter Return
          </button>
        </div>
      </div>

      {/* INLINE CUSTOMER / RX RECORD FORM (SHOWN ONLY WHEN TOGGLED ON OR RESTRICTED ITEM IN CART) */}
      {isCustomerRecordEnabled && (
        <div
          className="card"
          style={{
            padding: '0.85rem 1rem',
            backgroundColor: hasControlledOrRx ? '#fffbeb' : '#f8fafc',
            border: `1px solid ${hasControlledOrRx ? '#fcd34d' : '#bae6fd'}`,
            borderRadius: '12px',
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '12px', fontWeight: 800, color: hasControlledOrRx ? '#92400e' : '#0369a1' }}>
              <ShieldAlert size={16} color={hasControlledOrRx ? '#b45309' : '#0284c7'} />
              <span>
                {hasControlledOrRx
                  ? 'Mandatory Customer & Prescription Record (Controlled / Schedule-H Drug in Cart)'
                  : 'Customer & Prescription Record (Attached to Receipt & Patient Log)'}
              </span>
            </div>
            {!hasControlledOrRx && (
              <button
                type="button"
                onClick={() => {
                  setIsCustomerRecordEnabled(false);
                  setCustomerRecordForm({ name: '', phone: '', cnic: '', doctorName: '', doctorRegNo: '' });
                  setShowPatientSuggestions(false);
                }}
                style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '11px', fontWeight: 700 }}
              >
                ✕ Clear & Hide
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.6rem' }}>
            {/* Customer / Patient Name with Instant Existing-Patient Suggestions */}
            <div style={{ position: 'relative' }}>
              <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
                Customer / Patient Name *
              </label>
              <input
                type="text"
                placeholder="Full name (or search existing)"
                value={customerRecordForm.name}
                onChange={(e) => {
                  setCustomerRecordForm((prev) => ({ ...prev, name: e.target.value }));
                  setShowPatientSuggestions(true);
                }}
                onFocus={() => setShowPatientSuggestions(true)}
                onBlur={() => setTimeout(() => setShowPatientSuggestions(false), 180)}
                style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff', outline: 'none' }}
              />
              {showPatientSuggestions && matchingPatients.length > 0 && (
                <div style={{ position: 'absolute', left: 0, right: 0, top: '100%', marginTop: '0.2rem', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', boxShadow: '0 8px 20px rgba(0,0,0,0.12)', zIndex: 120, maxHeight: '160px', overflowY: 'auto' }}>
                  {matchingPatients.map((p) => (
                    <div
                      key={p.id}
                      onMouseDown={() => {
                        setCustomerRecordForm({
                          name: p.name || '',
                          phone: p.phone || '',
                          cnic: p.cnic || '',
                          doctorName: p.prescribingDoctor || p.doctorName || '',
                          doctorRegNo: p.doctorRegNo || '',
                        });
                        setShowPatientSuggestions(false);
                      }}
                      style={{ padding: '0.45rem 0.65rem', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', fontSize: '11px' }}
                    >
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{p.name}</div>
                      <div style={{ fontSize: '10px', color: '#64748b' }}>{p.phone || '-'} {p.prescribingDoctor ? `• ${p.prescribingDoctor}` : ''}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
                Phone Number *
              </label>
              <input
                type="text"
                placeholder="03XX-XXXXXXX"
                value={customerRecordForm.phone}
                onChange={(e) => setCustomerRecordForm((prev) => ({ ...prev, phone: e.target.value }))}
                style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff', outline: 'none' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
                CNIC (Optional / Controlled)
              </label>
              <input
                type="text"
                placeholder="34201-XXXXXXX-X"
                value={customerRecordForm.cnic}
                onChange={(e) => setCustomerRecordForm((prev) => ({ ...prev, cnic: e.target.value }))}
                style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff', outline: 'none' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
                Prescribing Doctor {hasControlledOrRx ? '*' : '(Optional)'}
              </label>
              <input
                type="text"
                placeholder="e.g. Dr. Aamir Khan"
                value={customerRecordForm.doctorName}
                onChange={(e) => setCustomerRecordForm((prev) => ({ ...prev, doctorName: e.target.value }))}
                style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff', outline: 'none' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.2rem' }}>
                PMC Reg # (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. PMC-45812"
                value={customerRecordForm.doctorRegNo}
                onChange={(e) => setCustomerRecordForm((prev) => ({ ...prev, doctorRegNo: e.target.value }))}
                style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff', outline: 'none' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 2-COLUMN MAIN POS LAYOUT */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: '1.25rem' }}>
        {/* LEFT COLUMN: SEARCH BAR & BILLING CART TABLE */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* SEARCH BAR (ENTER ACTIVATES SUGGESTIONS) */}
          <div className="card" style={{ padding: '0.85rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', position: 'relative' }}>
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#0284c7' }} />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search Medicine (Item Code, Brand Name, Formula, Shelf Rack, Barcode) — Press [Enter] to select..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchFocused(true);
                  setSelectedHighlightIndex(0);
                }}
                style={{ width: '100%', padding: '0.65rem 0.85rem 0.65rem 2.6rem', borderRadius: '12px', border: '2px solid #0284c7', fontSize: '13px', outline: 'none', fontWeight: 600 }}
                autoFocus
              />
            </div>

            {medicines.length === 0 && (
              <div style={{ marginTop: '0.65rem', padding: '0.55rem 0.85rem', backgroundColor: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '10px', fontSize: '11.5px', color: '#475569' }}>
                Stock catalog is currently empty. Add medicines via <strong>Stock &amp; Inventory</strong> or load sample data in <strong>Settings → Data &amp; System</strong>.
              </div>
            )}

            {/* SEARCH DROPDOWN (AUTO-SCROLL ON ARROW DOWN / UP) */}
            {searchResults.length > 0 && isSearchFocused && (
              <div 
                ref={suggestionListRef}
                style={{ 
                  position: 'absolute', 
                  left: 0, 
                  right: 0, 
                  top: '100%', 
                  marginTop: '0.35rem', 
                  backgroundColor: '#ffffff', 
                  border: '1px solid #cbd5e1', 
                  borderRadius: '14px', 
                  boxShadow: '0 12px 30px -5px rgba(0,0,0,0.18)', 
                  zIndex: 100, 
                  maxHeight: '340px', 
                  overflowY: 'auto' 
                }}
              >
                <div style={{ padding: '0.4rem 0.85rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: '11px', color: '#64748b', fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                  <span>Showing {searchResults.length} Medicines (Use ↑ ↓ arrow keys to scroll, Enter to add)</span>
                  <span>Esc to close</span>
                </div>

                {searchResults.map((m, idx) => {
                  const isSelected = idx === selectedHighlightIndex;
                  const cost = Number(m.purchaseCost !== undefined ? m.purchaseCost : (m.purchasePriceBox !== undefined ? m.purchasePriceBox : (m.boxCost || 0)));
                  const price = Number(m.boxSellingPrice !== undefined ? m.boxSellingPrice : (m.boxPrice !== undefined ? m.boxPrice : (m.price || cost)));
                  const tabs = Number(m.tabletsPerBox || 200);
                  const tabPrice = Number(m.pricePerTablet || (tabs > 0 ? (price / tabs) : 0));
                  const stockInfo = getMedicineStockStatus(m);
                  const isQuarantined = stockInfo.status === 'QUARANTINED';
                  const isOutOfStock = stockInfo.status === 'OUT_OF_STOCK';
                  const isShortExpiry = stockInfo.status === 'SHORT_EXPIRY';
                  const wholesaleBatch = stockInfo.batch || (!isRetail ? getEarliestValidBatch(m.id || m.itemCode, false) : null);

                  const highlightBg = isQuarantined ? '#dc2626' : (isShortExpiry ? '#ea580c' : (isOutOfStock ? '#d97706' : '#0284c7'));

                  return (
                    <div
                      id={`search-result-item-${idx}`}
                      key={m.id || idx}
                      onClick={() => handleSelectMedicine(m)}
                      style={{
                        padding: '0.75rem 1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: isSelected ? highlightBg : '#ffffff',
                        color: isSelected ? '#ffffff' : '#0f172a',
                        cursor: 'pointer',
                        borderBottom: '1px solid #f1f5f9'
                      }}
                      onMouseEnter={() => setSelectedHighlightIndex(idx)}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <span>{m.name || m.brandName}</span>
                          {isRetail && m.controlledType === 'Narcotic' && <span style={{ fontSize: '9px', backgroundColor: '#dc2626', color: '#fff', padding: '0.1rem 0.35rem', borderRadius: '4px', fontWeight: 800 }}>NARCOTIC</span>}
                          {isRetail && m.requiresPrescription && m.controlledType !== 'Narcotic' && <span style={{ fontSize: '9px', backgroundColor: '#d97706', color: '#fff', padding: '0.1rem 0.35rem', borderRadius: '4px', fontWeight: 800 }}>Rx</span>}
                          {isQuarantined && (
                            <span style={{ fontSize: '9px', backgroundColor: isSelected ? '#7f1d1d' : '#fee2e2', color: isSelected ? '#fecaca' : '#dc2626', border: '1px solid #f87171', padding: '0.1rem 0.35rem', borderRadius: '4px', fontWeight: 800 }}>
                              ⛔ QUARANTINED (RTV)
                            </span>
                          )}
                          {isShortExpiry && (
                            <span style={{ fontSize: '9px', backgroundColor: isSelected ? '#7c2d12' : '#ffedd5', color: isSelected ? '#ffedd5' : '#ea580c', border: '1px solid #fdba74', padding: '0.1rem 0.35rem', borderRadius: '4px', fontWeight: 800 }}>
                              ⏳ ≤6M EXPIRY (RTV)
                            </span>
                          )}
                          {isOutOfStock && (
                            <span style={{ fontSize: '9px', backgroundColor: isSelected ? '#78350f' : '#fef3c7', color: isSelected ? '#fef3c7' : '#d97706', border: '1px solid #fde68a', padding: '0.1rem 0.35rem', borderRadius: '4px', fontWeight: 800 }}>
                              ⚠️ OUT OF STOCK
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11px', color: isSelected ? '#e0f2fe' : '#64748b', marginTop: '0.15rem' }}>
                          Code: {m.itemCode || m.id} • Formula: {m.formula || m.genericFormula} • 📍 Shelf: {m.rackLocation || 'Rack A-01'}
                          {isRetail && <span style={{ marginLeft: '0.5rem', color: '#16a34a', fontWeight: 700 }}>• Exp: {m.expiryDate || '10/2026'}</span>}
                          {((wholesaleBatch && (wholesaleBatch.batchNo || wholesaleBatch.batchNumber)) || m.batchNo || m.batchNumber) && (
                            <span style={{ marginLeft: '0.5rem', color: isSelected ? '#ffffff' : '#0284c7', fontWeight: 700 }}>
                              • Batch: {(wholesaleBatch?.batchNumber || wholesaleBatch?.batchNo || m.batchNo || m.batchNumber)} ({wholesaleBatch?.expiryDate || m.expiryDate || '12-2028'})
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '13px', fontWeight: 800, color: isSelected ? '#ffffff' : (isQuarantined ? '#dc2626' : isShortExpiry ? '#ea580c' : isOutOfStock ? '#d97706' : '#16a34a') }}>
                          {isQuarantined 
                            ? '⛔ Quarantined' 
                            : isShortExpiry 
                            ? '⏳ ≤6M Expiry' 
                            : isOutOfStock 
                            ? '⚠️ Out of Stock' 
                            : (isRetail ? `Rs. ${tabPrice.toFixed(2)}/tab` : `Rs. ${price.toFixed(2)}/box (+ Taxes)`)}
                        </div>
                        <div style={{ fontSize: '10px', color: isSelected ? '#e0f2fe' : '#64748b' }}>
                          {isQuarantined 
                            ? 'Regulatory Lock' 
                            : isShortExpiry 
                            ? 'RTV Return Only' 
                            : isOutOfStock 
                            ? '0 Boxes Available' 
                            : `Stock: ${m.boxStock !== undefined ? m.boxStock : (stockInfo.availableBoxes || 0)} Boxes`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* BILLING CART TABLE */}
          <div className="card" style={{ padding: '1rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', minHeight: '380px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div className="flex-between" style={{ marginBottom: '0.65rem' }}>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <ShoppingCart size={16} color="#0284c7" /> {isRetail ? 'Retail Counter Billing' : 'Billing Cart Items'} ({cart.length} Items)
                </div>
                <span style={{ fontSize: '11px', color: '#0284c7', fontStyle: 'italic', fontWeight: 600 }}>
                  {isRetail ? '⚡ Fast unit toggles (Tablet / Strip / Box) for loose sales' : '💡 Tip: Double-click any item row to edit discounts & tax rates'}
                </span>
              </div>

              <div className="table-container" style={{ maxHeight: '420px', overflowY: 'auto' }}>
                <table className="table" style={{ fontSize: '11px' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '25px' }}>Sr.</th>
                      <th>Item Name</th>
                      <th>{isRetail ? 'Shelf Expiry' : 'Batch No'}</th>
                      {isRetail && <th>Unit Dispensing</th>}
                      <th style={{ textAlign: 'center' }}>Qty</th>
                      <th style={{ textAlign: 'right' }}>Rate</th>
                      <th style={{ textAlign: 'right' }}>Gross</th>
                      {!isRetail && <th style={{ textAlign: 'center' }}>Disc %</th>}
                      {!isRetail && <th style={{ textAlign: 'right' }}>Sale Tax {isSalesTaxEnabled ? `${salesTaxRateConfig}%` : '(0%)'}</th>}
                      {!isRetail && <th style={{ textAlign: 'right' }}>Adv Tax {isAdvTaxEnabled ? `${advTaxRateConfig}%` : '(0%)'}</th>}
                      <th style={{ textAlign: 'right' }}>Net Amount</th>
                      <th style={{ textAlign: 'center' }}>Del</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.length === 0 ? (
                      <tr>
                        <td colSpan={isRetail ? 8 : 12} style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#94a3b8' }}>
                          Cart is empty. Type in search bar above and press Enter to add medicines to bill.
                        </td>
                      </tr>
                    ) : (
                      cart.map((item, idx) => {
                        const itemQty = Number(item.qty || item.quantity || 1);
                        let itemRate = getItemRate(item);

                        if (isRetail) {
                          if (item.unitSelection === 'Tablet') {
                            itemRate = Number(item.pricePerTablet || (itemRate / (item.tabletsPerBox || 200)) || 0);
                          } else if (item.unitSelection === 'Strip') {
                            itemRate = Number(item.stripPrice || (itemRate / (item.stripsPerBox || 10)) || 0);
                          }
                        }

                        const itemGross = itemRate * itemQty;
                        const itemDisc = Number(item.discount || 0);
                        const itemST = !isSalesTaxEnabled ? 0 : (item.salesTax18 !== undefined ? Number(item.salesTax18) : itemGross * (salesTaxRateConfig / 100));
                        const itemAdv = !isAdvTaxEnabled ? 0 : (item.advTax05 !== undefined ? Number(item.advTax05) : itemGross * (advTaxRateConfig / 100));
                        const itemNet = isRetail ? itemGross : (itemGross - itemDisc + itemST + itemAdv);

                        return (
                          <tr
                            key={idx}
                            onDoubleClick={() => handleRowDoubleClick(item)}
                            style={{ backgroundColor: '#fafafa' }}
                          >
                            <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{idx + 1}</td>
                            <td style={{ fontWeight: 700 }}>
                              {item.name || item.brandName}
                              <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 400 }}>{item.formula || item.genericFormula}</div>
                            </td>
                            <td style={{ fontFamily: 'var(--font-mono)', color: isRetail ? '#16a34a' : '#0f172a', fontWeight: isRetail ? 700 : 400 }}>
                              {isRetail ? (
                                item.expiryDate ? `Exp: ${item.expiryDate}` : 'Exp: 10/2026'
                              ) : (
                                <div>
                                  <div style={{ fontWeight: 700, color: '#0284c7' }}>
                                    {item.batchNo || item.batchNumber || 'PO-BATCH'}
                                  </div>
                                  <div style={{ fontSize: '9.5px', color: '#64748b' }}>
                                    Exp: {item.expiryDate || '12-2028'}
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* RETAIL UNIT DISPENSING TOGGLE PILLS */}
                            {isRetail && (
                              <td>
                                <div style={{ display: 'flex', gap: '0.2rem' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleUnitToggle(item, 'Tablet')}
                                    style={{
                                      padding: '0.2rem 0.45rem',
                                      fontSize: '10px',
                                      borderRadius: '6px',
                                      border: '1px solid #cbd5e1',
                                      backgroundColor: item.unitSelection === 'Tablet' ? '#0284c7' : '#ffffff',
                                      color: item.unitSelection === 'Tablet' ? '#ffffff' : '#475569',
                                      fontWeight: 700,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    Tablet
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUnitToggle(item, 'Strip')}
                                    style={{
                                      padding: '0.2rem 0.45rem',
                                      fontSize: '10px',
                                      borderRadius: '6px',
                                      border: '1px solid #cbd5e1',
                                      backgroundColor: item.unitSelection === 'Strip' ? '#0284c7' : '#ffffff',
                                      color: item.unitSelection === 'Strip' ? '#ffffff' : '#475569',
                                      fontWeight: 700,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    Strip
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUnitToggle(item, 'Box')}
                                    style={{
                                      padding: '0.2rem 0.45rem',
                                      fontSize: '10px',
                                      borderRadius: '6px',
                                      border: '1px solid #cbd5e1',
                                      backgroundColor: item.unitSelection === 'Box' ? '#0284c7' : '#ffffff',
                                      color: item.unitSelection === 'Box' ? '#ffffff' : '#475569',
                                      fontWeight: 700,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    Box
                                  </button>
                                </div>
                              </td>
                            )}

                            <td style={{ textAlign: 'center', fontWeight: 700 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem' }}>
                                <button
                                  onClick={(e) => { e.stopPropagation(); updateQty(item.medicineId || item.id, item.batchNo, itemQty - 1); }}
                                  style={{ width: '18px', height: '18px', borderRadius: '4px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', cursor: 'pointer' }}
                                >-</button>
                                <span>{itemQty}</span>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleIncrementQty(item); }}
                                  style={{ width: '18px', height: '18px', borderRadius: '4px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', cursor: 'pointer' }}
                                  title="Increase Quantity"
                                >+</button>
                              </div>
                            </td>

                            <td style={{ textAlign: 'right' }}>{itemRate.toFixed(2)}</td>
                            <td style={{ textAlign: 'right', fontWeight: 600 }}>{itemGross.toFixed(2)}</td>

                            {!isRetail && <td style={{ textAlign: 'center', color: '#dc2626' }}>{itemDisc > 0 ? `${item.discountPercent || 0}%` : '-'}</td>}
                            {!isRetail && (
                              <td style={{ textAlign: 'right', color: isSalesTaxEnabled ? '#0284c7' : '#64748b', whiteSpace: 'nowrap' }}>
                                <span style={{
                                  fontSize: '9.5px',
                                  fontWeight: 800,
                                  backgroundColor: !isSalesTaxEnabled ? '#f1f5f9' : ((Number(item.saleTaxPercent) === 19) ? '#fef3c7' : '#e0f2fe'),
                                  color: !isSalesTaxEnabled ? '#64748b' : ((Number(item.saleTaxPercent) === 19) ? '#b45309' : '#0284c7'),
                                  padding: '0.1rem 0.3rem',
                                  borderRadius: '4px',
                                  marginRight: '4px'
                                }}>
                                  {!isSalesTaxEnabled ? '0%' : `${item.saleTaxPercent !== undefined ? item.saleTaxPercent : salesTaxRateConfig}%`}
                                </span>
                                {itemST.toFixed(2)}
                              </td>
                            )}
                            {!isRetail && <td style={{ textAlign: 'right', color: isAdvTaxEnabled ? '#16a34a' : '#64748b' }}>{itemAdv.toFixed(2)}</td>}

                            <td style={{ textAlign: 'right', fontWeight: 800 }}>{itemNet.toFixed(2)}</td>
                            <td style={{ textAlign: 'center' }}>
                              <button
                                onClick={(e) => { e.stopPropagation(); removeFromCart(item.medicineId || item.id, item.batchNo); }}
                                style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                                title="Remove Item"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: CASH COUNTER CARD */}
        <div className="card" style={{ padding: '1.25rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: 'fit-content' }}>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
              <DollarSign size={16} color="#0284c7" /> {isRetail ? 'Retail POS Counter Checkout' : 'Commercial Cash Counter'}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem', fontSize: '12px' }}>
              <div className="flex-between">
                <span className="subtext">Gross Subtotal:</span>
                <span style={{ fontWeight: 700 }}>Rs. {grossSubtotal.toFixed(2)}</span>
              </div>

              {!isRetail && (
                <>
                  <div className="flex-between" style={{ color: isSalesTaxEnabled ? '#0284c7' : '#64748b' }}>
                    <span className="subtext">Sales Tax ({isSalesTaxEnabled ? `${salesTaxRateConfig}% Standard` : 'Disabled / 0%'}):</span>
                    <span style={{ fontWeight: 700 }}>+ Rs. {totalSalesTax18.toFixed(2)}</span>
                  </div>

                  {totalSalesTax19 > 0 && isSalesTaxEnabled && (
                    <div className="flex-between" style={{ color: '#b45309' }}>
                      <span className="subtext">Sales Tax (19% Special):</span>
                      <span style={{ fontWeight: 700 }}>+ Rs. {totalSalesTax19.toFixed(2)}</span>
                    </div>
                  )}

                  {totalOtherSalesTax > 0 && isSalesTaxEnabled && (
                    <div className="flex-between" style={{ color: '#0284c7' }}>
                      <span className="subtext">Other Sales Tax:</span>
                      <span style={{ fontWeight: 700 }}>+ Rs. {totalOtherSalesTax.toFixed(2)}</span>
                    </div>
                  )}

                  <div className="flex-between" style={{ color: isAdvTaxEnabled ? '#16a34a' : '#64748b' }}>
                    <span className="subtext">Adv Tax ({isAdvTaxEnabled ? `${advTaxRateConfig}% (Sec 236G)` : 'Disabled / 0%'}):</span>
                    <span style={{ fontWeight: 700 }}>+ Rs. {totalAdvTax05.toFixed(2)}</span>
                  </div>

                  <div className="flex-between" style={{ borderTop: '1px dashed #cbd5e1', paddingTop: '0.35rem', fontWeight: 800 }}>
                    <span style={{ color: '#0f172a' }}>Total Taxes Added:</span>
                    <span style={{ color: isSalesTaxEnabled || isAdvTaxEnabled ? '#0284c7' : '#64748b' }}>+ Rs. {totalTaxes.toFixed(2)}</span>
                  </div>
                </>
              )}

              {/* Line Discounts if any */}
              {totalLineDiscounts > 0 && (
                <div className="flex-between" style={{ color: '#dc2626', fontSize: '11px' }}>
                  <span>Item Discounts:</span>
                  <span style={{ fontWeight: 700 }}>- Rs. {totalLineDiscounts.toFixed(2)}</span>
                </div>
              )}

              {/* DISCOUNT IN PERCENTAGE % */}
              <div className="flex-between">
                <span className="subtext" style={{ fontWeight: 600 }}>Discount (%):</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="0"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    style={{ width: '60px', padding: '0.25rem 0.45rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', textAlign: 'right', fontWeight: 800 }}
                  />
                  <span style={{ fontWeight: 700, color: '#64748b' }}>%</span>
                </div>
              </div>

              {Number(discountPercent) > 0 && (
                <div className="flex-between" style={{ color: '#dc2626', fontSize: '11px' }}>
                  <span>Discount Amount:</span>
                  <span style={{ fontWeight: 700 }}>- Rs. {orderDiscountAmount.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* LARGE BLUE FINAL BILL BOX */}
            <div style={{ backgroundColor: '#0284c7', color: '#ffffff', padding: '1rem', borderRadius: '14px', marginBottom: '1rem', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)' }}>
              <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', opacity: 0.9 }}>
                NET PAYABLE TOTAL:
              </div>
              <div style={{ fontSize: '24px', fontWeight: 900, marginTop: '0.2rem' }}>
                Rs. {finalBillAmount.toFixed(2)}
              </div>
            </div>

            {/* RETAIL COUNTER CASH CALCULATOR (TENDERED VS CHANGE DUE) */}
            {isRetail && (
              <div style={{ backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '1rem' }}>
                <div style={{ fontSize: '10px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                  💵 Counter Cash Calculator:
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', alignItems: 'center' }}>
                  <div>
                    <label className="subtext" style={{ fontSize: '10px', fontWeight: 600, display: 'block', marginBottom: '0.15rem' }}>Tendered Cash (Rs.):</label>
                    <input
                      type="number"
                      placeholder="e.g. 500"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: 800, outline: 'none' }}
                    />
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>CHANGE DUE:</div>
                    <div style={{ fontSize: '16px', fontWeight: 900, color: '#16a34a' }}>Rs. {changeDue.toFixed(2)}</div>
                  </div>
                </div>
              </div>
            )}

            {/* WHOLESALE LEGAL WARRANTIES */}
            {!isRetail && (
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '10px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                  Legal Warranty Inclusions for A4 Invoice:
                </div>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontSize: '11px', color: '#334155', cursor: 'pointer', marginBottom: '0.35rem' }}>
                  <input type="checkbox" checked={includeSection23Warranty} onChange={(e) => setIncludeSection23Warranty(e.target.checked)} style={{ marginTop: '0.15rem' }} />
                  <span>Include Section 23 Drug Act 1976 Warranty (Form 2A)</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontSize: '11px', color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={includeDrapWarranty} onChange={(e) => setIncludeDrapWarranty(e.target.checked)} style={{ marginTop: '0.15rem' }} />
                  <span>Include DRAP 2014 Alternative Medicines Warranty</span>
                </label>
              </div>
            )}
          </div>

          {/* CHECKOUT ACTION BUTTONS */}
          {isRetail ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <button
                onClick={handleRetailCheckoutPrint}
                disabled={isCheckingOut}
                className="btn btn-primary"
                style={{ width: '100%', borderRadius: '12px', padding: '0.65rem', backgroundColor: '#10b981', fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', opacity: isCheckingOut ? 0.7 : 1, cursor: isCheckingOut ? 'not-allowed' : 'pointer' }}
              >
                <Printer size={15} /> {isCheckingOut ? 'Processing Print...' : '[Print 80mm Receipt (F9)]'}
              </button>

              <button
                onClick={handleSaveOrderCash}
                disabled={isCheckingOut}
                className="btn btn-outline"
                style={{ width: '100%', borderRadius: '12px', padding: '0.6rem', backgroundColor: '#ffffff', color: '#0f172a', borderColor: '#cbd5e1', fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', opacity: isCheckingOut ? 0.7 : 1, cursor: isCheckingOut ? 'not-allowed' : 'pointer' }}
              >
                <Save size={15} color="#0284c7" /> {isCheckingOut ? 'Saving Order...' : 'Save Order & Cash Checkout'}
              </button>

              {/* DEDICATED BUTTON: ADD TO CUSTOMER DEBT (KHATA / UDHAR) */}
              <button
                onClick={handleInitiateDebtCheckout}
                disabled={isCheckingOut}
                className="btn btn-outline"
                style={{ width: '100%', borderRadius: '12px', padding: '0.65rem', backgroundColor: '#eff6ff', color: '#1d4ed8', borderColor: '#93c5fd', fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', opacity: isCheckingOut ? 0.7 : 1, cursor: isCheckingOut ? 'not-allowed' : 'pointer' }}
              >
                <CreditCard size={15} color="#1d4ed8" /> [📒 Add to Customer Debt / Khata]
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {/* WHOLESALE PAYMENT & DISPATCH TERMS */}
              <div style={{ backgroundColor: '#f0fdf4', padding: '0.75rem', borderRadius: '12px', border: '1px solid #bbf7d0' }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#166534', textTransform: 'uppercase', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Truck size={14} color="#16a34a" /> Payment & Dispatch Terms:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                  <button
                    type="button"
                    onClick={() => setWholesalePaymentTerms('DUE')}
                    style={{
                      padding: '0.45rem 0.25rem',
                      borderRadius: '8px',
                      border: wholesalePaymentTerms === 'DUE' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                      backgroundColor: wholesalePaymentTerms === 'DUE' ? '#e0f2fe' : '#ffffff',
                      color: wholesalePaymentTerms === 'DUE' ? '#0369a1' : '#475569',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    🚚 Delivery (Due)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWholesalePaymentTerms('CASH')}
                    style={{
                      padding: '0.45rem 0.25rem',
                      borderRadius: '8px',
                      border: wholesalePaymentTerms === 'CASH' ? '2px solid #16a34a' : '1px solid #cbd5e1',
                      backgroundColor: wholesalePaymentTerms === 'CASH' ? '#f0fdf4' : '#ffffff',
                      color: wholesalePaymentTerms === 'CASH' ? '#15803d' : '#475569',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    💵 Cash (Paid)
                  </button>
                </div>
                <div style={{ fontSize: '10px', color: '#64748b', marginTop: '0.35rem', lineHeight: '1.4' }}>
                  {wholesalePaymentTerms === 'DUE' 
                    ? '✓ Invoice will appear in Territory Ledger under Pending Deliveries for rider cash collection.'
                    : '✓ Invoice marked fully settled at counter.'}
                </div>
              </div>

              <button
                onClick={() => handleWholesaleCheckout()}
                disabled={isCheckingOut}
                className="btn btn-primary"
                style={{ width: '100%', borderRadius: '12px', padding: '0.75rem', backgroundColor: '#0284c7', fontSize: '13px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', opacity: isCheckingOut ? 0.7 : 1, cursor: isCheckingOut ? 'not-allowed' : 'pointer' }}
              >
                <CheckCircle size={16} /> 
                {isCheckingOut 
                  ? 'Generating Invoice...' 
                  : wholesalePaymentTerms === 'DUE' 
                    ? '[Generate A4 Invoice & Add to Territory Ledger]' 
                    : '[Generate Paid A4 Tax Invoice]'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* MODALS */}
      {isEditModalOpen && editingItem && (
        <EditLineDiscountTaxModal
          isOpen={isEditModalOpen}
          item={editingItem}
          availableStock={editingItem.availableStock}
          onClose={() => { setIsEditModalOpen(false); setEditingItem(null); }}
          onSave={handleSaveItemUpdates}
        />
      )}

      {isRetailReturnModalOpen && (
        <RetailSalesReturnModal
          isOpen={isRetailReturnModalOpen}
          onClose={() => setIsRetailReturnModalOpen(false)}
        />
      )}

      {completedInvoice && (
        <A4InvoicePrintModal
          invoice={completedInvoice}
          onClose={() => setCompletedInvoice(null)}
        />
      )}

      {completedThermalInvoice && (
        <ThermalPrintModal
          invoice={completedThermalInvoice}
          onClose={() => setCompletedThermalInvoice(null)}
        />
      )}

      {/* POS DEBT CUSTOMER SELECTOR MODAL */}
      {isPOSDebtModalOpen && (
        <POSDebtCustomerModal
          isOpen={isPOSDebtModalOpen}
          totalAmount={finalBillAmount}
          onClose={() => setIsPOSDebtModalOpen(false)}
          onConfirmCreditSale={handleConfirmCreditSale}
        />
      )}

      {/* WHATSAPP RECEIPT MODAL */}
      {completedDebtSale && (
        <WhatsAppCreditModal
          isOpen={Boolean(completedDebtSale)}
          customer={completedDebtSale.customer}
          saleData={completedDebtSale.saleData}
          shopName={currentShop?.shopName || 'Testing Shop'}
          onClose={() => setCompletedDebtSale(null)}
        />
      )}

      {/* PRE-DEFINED DESIGNED ALERT MODAL */}
      <AppAlertModal
        isOpen={alertConfig.isOpen}
        type={alertConfig.type}
        title={alertConfig.title}
        message={alertConfig.message}
        itemDetails={alertConfig.itemDetails}
        actionLabel={alertConfig.actionLabel}
        onAction={alertConfig.onAction}
        onClose={closeAlert}
      />

      <PatientRxDrawer />
    </div>
  );
};

export default POSPage;
