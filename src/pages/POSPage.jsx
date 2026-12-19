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
  const cashTenderedInputRef = useRef(null);
  const [activeCartIndex, setActiveCartIndex] = useState(0);

  // Clamp active cart index safely when cart items change
  useEffect(() => {
    if (cart.length === 0) {
      setActiveCartIndex(0);
    } else if (activeCartIndex >= cart.length) {
      setActiveCartIndex(cart.length - 1);
    }
  }, [cart.length, activeCartIndex]);

  // Listen to global Alt+S search focus command
  useEffect(() => {
    const onFocusSearch = () => {
      if (searchInputRef.current) searchInputRef.current.focus();
    };
    window.addEventListener('pharmalink:focus-search', onFocusSearch);
    return () => window.removeEventListener('pharmalink:focus-search', onFocusSearch);
  }, []);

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

  // Full Zero-Mouse Keyboard Navigation (F1-F9, Ctrl+Arrows, Alt+U/R/P/C/D/X, Search Arrows, Enter, Esc)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const lowerKey = String(e.key || '').toLowerCase();

      if (e.key === 'F1') {
        e.preventDefault();
        clearCart();
        return;
      } else if (e.key === 'F2') {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
        return;
      } else if (e.key === 'F9' && isRetail && cart.length > 0) {
        e.preventDefault();
        handleRetailCheckoutPrint();
        return;
      }

      // Ctrl + Arrow keys: navigate cart rows & adjust quantities directly without mouse
      if (e.ctrlKey && !e.altKey && !e.metaKey && cart.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveCartIndex((prev) => (prev + 1) % cart.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveCartIndex((prev) => (prev - 1 + cart.length) % cart.length);
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const targetItem = cart[activeCartIndex] || cart[0];
          if (targetItem) handleIncrementQty(targetItem);
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const targetItem = cart[activeCartIndex] || cart[0];
          if (targetItem) {
            const curQ = Number(targetItem.qty || targetItem.quantity || 1);
            if (curQ > 1) {
              updateQty(targetItem.medicineId || targetItem.id, targetItem.batchNo, curQ - 1);
            }
          }
          return;
        }
      }

      // Alt + Action keys for zero-mouse POS billing
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if (lowerKey === 'u' && isRetail && cart.length > 0) {
          e.preventDefault();
          const targetItem = cart[activeCartIndex] || cart[0];
          if (targetItem) {
            const unitCycle = ['Tablet', 'Strip', 'Box'];
            const currentUnit = targetItem.unitSelection || 'Tablet';
            const nextUnit = unitCycle[(unitCycle.indexOf(currentUnit) + 1) % unitCycle.length];
            handleUnitToggle(targetItem, nextUnit);
          }
          return;
        }
        if (lowerKey === 'r') {
          e.preventDefault();
          if (!hasControlledOrRx) {
            setIsCustomerRecordEnabled((prev) => !prev);
          }
          return;
        }
        if (lowerKey === 'p') {
          e.preventDefault();
          if (cashTenderedInputRef.current) {
            cashTenderedInputRef.current.focus();
            cashTenderedInputRef.current.select();
          }
          return;
        }
        if (lowerKey === 'c' && isRetail && cart.length > 0) {
          e.preventDefault();
          handleRetailCheckoutPrint();
          return;
        }
        if (lowerKey === 'd' && cart.length > 0) {
          e.preventDefault();
          handleInitiateDebtCheckout();
          return;
        }
        if (lowerKey === 'x' && cart.length > 0) {
          e.preventDefault();
          clearCart();
          return;
        }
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
  }, [searchResults, selectedHighlightIndex, isRetail, cart, activeCartIndex, isSearchFocused, hasControlledOrRx]);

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
    <div className="flex flex-col gap-4 font-sans">
      {/* CLEAN RETAIL POS TOP BAR: CUSTOMER / RX RECORD TOGGLE + UTILITY ACTIONS */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-xs flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3.5 flex-wrap">
          {/* Interactive Toggle Switch: Record Customer / Rx Details */}
          <label
            className={`inline-flex items-center gap-2.5 select-none px-3 py-1.5 rounded-[10px] border transition-all duration-150 ${
              hasControlledOrRx ? 'cursor-not-allowed' : 'cursor-pointer'
            } ${
              isCustomerRecordEnabled
                ? 'bg-amber-50 border-amber-300'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
            }`}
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
              className={`w-4 h-4 accent-amber-600 ${hasControlledOrRx ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            />
            <HeartPulse size={15} className={isCustomerRecordEnabled ? 'text-amber-600' : 'text-slate-500'} />
              <span className={`text-xs font-bold ${isCustomerRecordEnabled ? 'text-amber-800' : 'text-slate-700'}`}>
                Record Customer / Rx Details <kbd className="ml-1 rounded border border-slate-300 bg-white px-1 py-0.2 font-mono text-[9.5px] text-slate-500">Alt+R</kbd>
              </span>
            {hasControlledOrRx && (
              <span className="text-[10px] font-extrabold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-md border border-amber-200">
                Required (Rx / Controlled)
              </span>
            )}
          </label>

          {isCustomerRecordEnabled && customerRecordForm.name.trim() && (
            <div className="inline-flex items-center gap-1.5 text-[11.5px] text-sky-700 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-200 font-semibold">
              <UserCheck size={14} className="text-sky-600" />
              <span>{customerRecordForm.name}</span>
              {customerRecordForm.phone && <span className="text-slate-500">• {customerRecordForm.phone}</span>}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={clearCart}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 font-semibold text-[11px] rounded-lg border border-slate-200 bg-white text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            title="Hotkey: F1"
          >
            Clear Cart (F1)
          </button>
          <button
            onClick={() => setIsRetailReturnModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 font-semibold text-[11px] rounded-lg border border-red-300 bg-white text-red-600 hover:bg-red-50 transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
          >
            <RotateCcw size={13} /> Counter Return
          </button>
        </div>
      </div>

      {/* INLINE CUSTOMER / RX RECORD FORM (SHOWN ONLY WHEN TOGGLED ON OR RESTRICTED ITEM IN CART) */}
      {isCustomerRecordEnabled && (
        <div
          className={`relative rounded-xl px-4 py-3.5 border shadow-xs ${
            hasControlledOrRx
              ? 'bg-amber-50 border-amber-300'
              : 'bg-slate-50 border-sky-200'
          }`}
        >
          <div className="flex items-center justify-between mb-2.5 flex-wrap gap-2">
            <div className={`flex items-center gap-2 text-xs font-extrabold ${hasControlledOrRx ? 'text-amber-800' : 'text-sky-700'}`}>
              <ShieldAlert size={16} className={hasControlledOrRx ? 'text-amber-700' : 'text-sky-600'} />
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
                className="bg-transparent border-0 text-slate-500 hover:text-slate-700 cursor-pointer text-[11px] font-bold transition-colors"
              >
                ✕ Clear & Hide
              </button>
            )}
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2.5">
            {/* Customer / Patient Name with Instant Existing-Patient Suggestions */}
            <div className="relative">
              <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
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
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:border-sky-600 focus:outline-none transition-colors"
              />
              {showPatientSuggestions && matchingPatients.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl z-[120] max-h-40 overflow-y-auto">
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
                      className="px-2.5 py-2 border-b border-slate-100 last:border-b-0 cursor-pointer text-[11px] hover:bg-sky-50 transition-colors"
                    >
                      <div className="font-bold text-slate-900">{p.name}</div>
                      <div className="text-[10px] text-slate-500">{p.phone || '-'} {p.prescribingDoctor ? `• ${p.prescribingDoctor}` : ''}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                Phone Number *
              </label>
              <input
                type="text"
                placeholder="03XX-XXXXXXX"
                value={customerRecordForm.phone}
                onChange={(e) => setCustomerRecordForm((prev) => ({ ...prev, phone: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:border-sky-600 focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                CNIC (Optional / Controlled)
              </label>
              <input
                type="text"
                placeholder="34201-XXXXXXX-X"
                value={customerRecordForm.cnic}
                onChange={(e) => setCustomerRecordForm((prev) => ({ ...prev, cnic: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:border-sky-600 focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                Prescribing Doctor {hasControlledOrRx ? '*' : '(Optional)'}
              </label>
              <input
                type="text"
                placeholder="e.g. Dr. Aamir Khan"
                value={customerRecordForm.doctorName}
                onChange={(e) => setCustomerRecordForm((prev) => ({ ...prev, doctorName: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:border-sky-600 focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold text-slate-700 block mb-1">
                PMC Reg # (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. PMC-45812"
                value={customerRecordForm.doctorRegNo}
                onChange={(e) => setCustomerRecordForm((prev) => ({ ...prev, doctorRegNo: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:border-sky-600 focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>
      )}

      {/* 2-COLUMN MAIN POS LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_380px] gap-5">
        {/* LEFT COLUMN: SEARCH BAR & BILLING CART TABLE */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* SEARCH BAR (ENTER ACTIVATES SUGGESTIONS) */}
          <div className="relative bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs">
            <div className="relative">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sky-600 pointer-events-none" />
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
                className="w-full py-2.5 pr-3.5 pl-10 rounded-xl border-2 border-sky-600 text-[13px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-200 transition-all"
                autoFocus
              />
            </div>

            {medicines.length === 0 && (
              <div className="mt-2.5 px-3.5 py-2 bg-slate-50 border border-dashed border-slate-300 rounded-[10px] text-[11.5px] text-slate-600">
                Stock catalog is currently empty. Add medicines via <strong>Stock &amp; Inventory</strong> or load sample data in <strong>Settings → Data &amp; System</strong>.
              </div>
            )}

            {/* SEARCH DROPDOWN (AUTO-SCROLL ON ARROW DOWN / UP) */}
            {searchResults.length > 0 && isSearchFocused && (
              <div
                ref={suggestionListRef}
                className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-300 rounded-[14px] shadow-2xl z-[100] max-h-[340px] overflow-y-auto"
              >
                <div className="px-3.5 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 font-bold flex items-center justify-between gap-2">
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

                  const selectedRowClass = isQuarantined
                    ? 'bg-red-600 text-white'
                    : isShortExpiry
                    ? 'bg-orange-600 text-white'
                    : isOutOfStock
                    ? 'bg-amber-600 text-white'
                    : 'bg-sky-600 text-white';

                  const priceTextClass = isSelected
                    ? 'text-white'
                    : isQuarantined
                    ? 'text-red-600'
                    : isShortExpiry
                    ? 'text-orange-600'
                    : isOutOfStock
                    ? 'text-amber-600'
                    : 'text-green-600';

                  return (
                    <div
                      id={`search-result-item-${idx}`}
                      key={m.id || idx}
                      onClick={() => handleSelectMedicine(m)}
                      className={`px-4 py-3 flex items-center justify-between gap-3 cursor-pointer border-b border-slate-100 last:border-b-0 transition-colors ${
                        isSelected ? selectedRowClass : 'bg-white text-slate-900 hover:bg-sky-50/50'
                      }`}
                      onMouseEnter={() => setSelectedHighlightIndex(idx)}
                    >
                      <div>
                        <div className="font-bold text-[13px] flex items-center gap-1.5 flex-wrap">
                          <span>{m.name || m.brandName}</span>
                          {isRetail && m.controlledType === 'Narcotic' && (
                            <span className="text-[9px] bg-red-600 text-white px-1.5 py-0.5 rounded font-extrabold">NARCOTIC</span>
                          )}
                          {isRetail && m.requiresPrescription && m.controlledType !== 'Narcotic' && (
                            <span className="text-[9px] bg-amber-600 text-white px-1.5 py-0.5 rounded font-extrabold">Rx</span>
                          )}
                          {isQuarantined && (
                            <span className={`text-[9px] border border-red-400 px-1.5 py-0.5 rounded font-extrabold ${isSelected ? 'bg-red-900 text-red-200' : 'bg-red-100 text-red-600'}`}>
                              ⛔ QUARANTINED (RTV)
                            </span>
                          )}
                          {isShortExpiry && (
                            <span className={`text-[9px] border border-orange-300 px-1.5 py-0.5 rounded font-extrabold ${isSelected ? 'bg-orange-900 text-orange-100' : 'bg-orange-100 text-orange-600'}`}>
                              ⏳ ≤6M EXPIRY (RTV)
                            </span>
                          )}
                          {isOutOfStock && (
                            <span className={`text-[9px] border border-amber-200 px-1.5 py-0.5 rounded font-extrabold ${isSelected ? 'bg-amber-900 text-amber-100' : 'bg-amber-100 text-amber-600'}`}>
                              ⚠️ OUT OF STOCK
                            </span>
                          )}
                        </div>
                        <div className={`text-[11px] mt-0.5 ${isSelected ? 'text-sky-100' : 'text-slate-500'}`}>
                          Code: {m.itemCode || m.id} • Formula: {m.formula || m.genericFormula} • 📍 Shelf: {m.rackLocation || 'Rack A-01'}
                          {isRetail && (
                            <span className={`ml-2 font-bold ${isSelected ? 'text-emerald-200' : 'text-green-600'}`}>
                              • Exp: {m.expiryDate || '10/2026'}
                            </span>
                          )}
                          {((wholesaleBatch && (wholesaleBatch.batchNo || wholesaleBatch.batchNumber)) || m.batchNo || m.batchNumber) && (
                            <span className={`ml-2 font-bold ${isSelected ? 'text-white' : 'text-sky-600'}`}>
                              • Batch: {(wholesaleBatch?.batchNumber || wholesaleBatch?.batchNo || m.batchNo || m.batchNumber)} ({wholesaleBatch?.expiryDate || m.expiryDate || '12-2028'})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className={`text-[13px] font-extrabold ${priceTextClass}`}>
                          {isQuarantined
                            ? '⛔ Quarantined'
                            : isShortExpiry
                            ? '⏳ ≤6M Expiry'
                            : isOutOfStock
                            ? '⚠️ Out of Stock'
                            : (isRetail ? `Rs. ${tabPrice.toFixed(2)}/tab` : `Rs. ${price.toFixed(2)}/box (+ Taxes)`)}
                        </div>
                        <div className={`text-[10px] ${isSelected ? 'text-sky-100' : 'text-slate-500'}`}>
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
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs min-h-[380px] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
                <div className="text-[13px] font-extrabold text-slate-900 flex items-center gap-1.5">
                  <ShoppingCart size={16} className="text-sky-600" /> {isRetail ? 'Retail Counter Billing' : 'Billing Cart Items'} ({cart.length} Items)
                </div>
                <span className="text-[11px] text-sky-600 italic font-semibold">
                  {isRetail ? '⚡ Fast unit toggles (Tablet / Strip / Box) for loose sales' : '💡 Tip: Double-click any item row to edit discounts & tax rates'}
                </span>
              </div>

              <div className="w-full overflow-x-auto max-h-[420px] overflow-y-auto border border-slate-200 rounded-2xl bg-white">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr>
                      <th className="sticky top-0 z-10 w-7 bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Sr.</th>
                      <th className="sticky top-0 z-10 bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Item Name</th>
                      <th className="sticky top-0 z-10 bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">{isRetail ? 'Shelf Expiry' : 'Batch No'}</th>
                      {isRetail && (
                        <th className="sticky top-0 z-10 bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Unit Dispensing</th>
                      )}
                      <th className="sticky top-0 z-10 text-center bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Qty</th>
                      <th className="sticky top-0 z-10 text-right bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Rate</th>
                      <th className="sticky top-0 z-10 text-right bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Gross</th>
                      {!isRetail && (
                        <th className="sticky top-0 z-10 text-center bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Disc %</th>
                      )}
                      {!isRetail && (
                        <th className="sticky top-0 z-10 text-right bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Sale Tax {isSalesTaxEnabled ? `${salesTaxRateConfig}%` : '(0%)'}</th>
                      )}
                      {!isRetail && (
                        <th className="sticky top-0 z-10 text-right bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Adv Tax {isAdvTaxEnabled ? `${advTaxRateConfig}%` : '(0%)'}</th>
                      )}
                      <th className="sticky top-0 z-10 text-right bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Net Amount</th>
                      <th className="sticky top-0 z-10 text-center bg-slate-50 text-slate-600 font-bold px-3 py-2.5 border-b border-slate-200 text-[10.5px] uppercase tracking-wider">Del</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.length === 0 ? (
                      <tr>
                        <td colSpan={isRetail ? 8 : 12} className="text-center py-14 px-4 text-slate-400">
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
                            onClick={() => setActiveCartIndex(idx)}
                            onDoubleClick={() => handleRowDoubleClick(item)}
                            className={`transition-colors border-b border-slate-200 last:border-b-0 ${
                              idx === activeCartIndex
                                ? 'bg-sky-50/90 ring-2 ring-inset ring-sky-500'
                                : 'bg-neutral-50 hover:bg-sky-50/40'
                            }`}
                          >
                            <td className="px-3 py-3 text-slate-900 font-bold font-mono">{idx + 1}</td>
                            <td className="px-3 py-3 text-slate-900 font-bold">
                              {item.name || item.brandName}
                              <div className="text-[10px] text-slate-500 font-normal">{item.formula || item.genericFormula}</div>
                            </td>
                            <td className={`px-3 py-3 font-mono ${isRetail ? 'text-green-600 font-bold' : 'text-slate-900 font-normal'}`}>
                              {isRetail ? (
                                item.expiryDate ? `Exp: ${item.expiryDate}` : 'Exp: 10/2026'
                              ) : (
                                <div>
                                  <div className="font-bold text-sky-600">
                                    {item.batchNo || item.batchNumber || 'PO-BATCH'}
                                  </div>
                                  <div className="text-[9.5px] text-slate-500">
                                    Exp: {item.expiryDate || '12-2028'}
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* RETAIL UNIT DISPENSING TOGGLE PILLS */}
                            {isRetail && (
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleUnitToggle(item, 'Tablet')}
                                    className={`px-2 py-0.5 text-[10px] rounded-md border font-bold cursor-pointer transition-colors ${
                                      item.unitSelection === 'Tablet'
                                        ? 'bg-sky-600 text-white border-sky-600'
                                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                    }`}
                                  >
                                    Tablet
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUnitToggle(item, 'Strip')}
                                    className={`px-2 py-0.5 text-[10px] rounded-md border font-bold cursor-pointer transition-colors ${
                                      item.unitSelection === 'Strip'
                                        ? 'bg-sky-600 text-white border-sky-600'
                                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                    }`}
                                  >
                                    Strip
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUnitToggle(item, 'Box')}
                                    className={`px-2 py-0.5 text-[10px] rounded-md border font-bold cursor-pointer transition-colors ${
                                      item.unitSelection === 'Box'
                                        ? 'bg-sky-600 text-white border-sky-600'
                                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                    }`}
                                  >
                                    Box
                                  </button>
                                </div>
                              </td>
                            )}

                            <td className="px-3 py-3 text-center font-bold text-slate-900">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={(e) => { e.stopPropagation(); updateQty(item.medicineId || item.id, item.batchNo, itemQty - 1); }}
                                  className="w-[18px] h-[18px] inline-flex items-center justify-center rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer transition-colors"
                                >-</button>
                                <span>{itemQty}</span>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleIncrementQty(item); }}
                                  className="w-[18px] h-[18px] inline-flex items-center justify-center rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer transition-colors"
                                  title="Increase Quantity"
                                >+</button>
                              </div>
                            </td>

                            <td className="px-3 py-3 text-right text-slate-900">{itemRate.toFixed(2)}</td>
                            <td className="px-3 py-3 text-right text-slate-900 font-semibold">{itemGross.toFixed(2)}</td>

                            {!isRetail && (
                              <td className="px-3 py-3 text-center text-red-600">
                                {itemDisc > 0 ? `${item.discountPercent || 0}%` : '-'}
                              </td>
                            )}
                            {!isRetail && (
                              <td className={`px-3 py-3 text-right whitespace-nowrap ${isSalesTaxEnabled ? 'text-sky-600' : 'text-slate-500'}`}>
                                <span
                                  className={`text-[9.5px] font-extrabold px-1 py-0.5 rounded mr-1 ${
                                    !isSalesTaxEnabled
                                      ? 'bg-slate-100 text-slate-500'
                                      : Number(item.saleTaxPercent) === 19
                                      ? 'bg-amber-100 text-amber-700'
                                      : 'bg-sky-100 text-sky-600'
                                  }`}
                                >
                                  {!isSalesTaxEnabled ? '0%' : `${item.saleTaxPercent !== undefined ? item.saleTaxPercent : salesTaxRateConfig}%`}
                                </span>
                                {itemST.toFixed(2)}
                              </td>
                            )}
                            {!isRetail && (
                              <td className={`px-3 py-3 text-right ${isAdvTaxEnabled ? 'text-green-600' : 'text-slate-500'}`}>
                                {itemAdv.toFixed(2)}
                              </td>
                            )}

                            <td className="px-3 py-3 text-right font-extrabold text-slate-900">{itemNet.toFixed(2)}</td>
                            <td className="px-3 py-3 text-center">
                              <button
                                onClick={(e) => { e.stopPropagation(); removeFromCart(item.medicineId || item.id, item.batchNo); }}
                                className="bg-transparent border-0 text-red-500 hover:text-red-700 hover:bg-red-50 p-1 rounded cursor-pointer transition-colors"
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
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between h-fit">
          <div>
            <div className="text-[13px] font-extrabold text-slate-900 mb-3.5 flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <DollarSign size={16} className="text-sky-600" /> {isRetail ? 'Retail POS Counter Checkout' : 'Commercial Cash Counter'}
            </div>

            <div className="flex flex-col gap-2 mb-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Gross Subtotal:</span>
                <span className="font-bold text-slate-900">Rs. {grossSubtotal.toFixed(2)}</span>
              </div>

              {!isRetail && (
                <>
                  <div className={`flex items-center justify-between ${isSalesTaxEnabled ? 'text-sky-600' : 'text-slate-500'}`}>
                    <span className="text-slate-500">Sales Tax ({isSalesTaxEnabled ? `${salesTaxRateConfig}% Standard` : 'Disabled / 0%'}):</span>
                    <span className="font-bold">+ Rs. {totalSalesTax18.toFixed(2)}</span>
                  </div>

                  {totalSalesTax19 > 0 && isSalesTaxEnabled && (
                    <div className="flex items-center justify-between text-amber-700">
                      <span className="text-slate-500">Sales Tax (19% Special):</span>
                      <span className="font-bold">+ Rs. {totalSalesTax19.toFixed(2)}</span>
                    </div>
                  )}

                  {totalOtherSalesTax > 0 && isSalesTaxEnabled && (
                    <div className="flex items-center justify-between text-sky-600">
                      <span className="text-slate-500">Other Sales Tax:</span>
                      <span className="font-bold">+ Rs. {totalOtherSalesTax.toFixed(2)}</span>
                    </div>
                  )}

                  <div className={`flex items-center justify-between ${isAdvTaxEnabled ? 'text-green-600' : 'text-slate-500'}`}>
                    <span className="text-slate-500">Adv Tax ({isAdvTaxEnabled ? `${advTaxRateConfig}% (Sec 236G)` : 'Disabled / 0%'}):</span>
                    <span className="font-bold">+ Rs. {totalAdvTax05.toFixed(2)}</span>
                  </div>

                  <div className="flex items-center justify-between border-t border-dashed border-slate-300 pt-1.5 font-extrabold">
                    <span className="text-slate-900">Total Taxes Added:</span>
                    <span className={isSalesTaxEnabled || isAdvTaxEnabled ? 'text-sky-600' : 'text-slate-500'}>+ Rs. {totalTaxes.toFixed(2)}</span>
                  </div>
                </>
              )}

              {/* Line Discounts if any */}
              {totalLineDiscounts > 0 && (
                <div className="flex items-center justify-between text-red-600 text-[11px]">
                  <span>Item Discounts:</span>
                  <span className="font-bold">- Rs. {totalLineDiscounts.toFixed(2)}</span>
                </div>
              )}

              {/* DISCOUNT IN PERCENTAGE % */}
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Discount (%):</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="0"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    className="w-[60px] px-2 py-1 rounded-md border border-slate-300 text-xs text-right font-extrabold text-slate-900 focus:border-sky-600 focus:outline-none transition-colors"
                  />
                  <span className="font-bold text-slate-500">%</span>
                </div>
              </div>

              {Number(discountPercent) > 0 && (
                <div className="flex items-center justify-between text-red-600 text-[11px]">
                  <span>Discount Amount:</span>
                  <span className="font-bold">- Rs. {orderDiscountAmount.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* LARGE BLUE FINAL BILL BOX */}
            <div className="bg-brand text-white p-4 rounded-[14px] mb-4 shadow-md shadow-sky-600/25">
              <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-90">
                NET PAYABLE TOTAL:
              </div>
              <div className="text-2xl font-black mt-0.5">
                Rs. {finalBillAmount.toFixed(2)}
              </div>
            </div>

            {/* RETAIL COUNTER CASH CALCULATOR (TENDERED VS CHANGE DUE) */}
            {isRetail && (
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 mb-4">
                <div className="text-[10px] font-extrabold text-slate-600 uppercase mb-1.5">
                  💵 Counter Cash Calculator:
                </div>

                <div className="grid grid-cols-2 gap-2 items-center">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                      Tendered Cash (Rs.): <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-[9px]">Alt+P</kbd>
                    </label>
                    <input
                      ref={cashTenderedInputRef}
                      type="number"
                      placeholder="e.g. 500"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="w-full p-2 rounded-lg border border-slate-300 bg-white text-[13px] font-extrabold text-slate-900 focus:border-sky-600 focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] text-slate-500 font-semibold">CHANGE DUE:</div>
                    <div className="text-base font-black text-green-600">Rs. {changeDue.toFixed(2)}</div>
                  </div>
                </div>
              </div>
            )}

            {/* WHOLESALE LEGAL WARRANTIES */}
            {!isRetail && (
              <div className="bg-slate-50 p-3 rounded-[10px] border border-slate-200 mb-5">
                <div className="text-[10px] font-extrabold text-slate-600 uppercase mb-1.5">
                  Legal Warranty Inclusions for A4 Invoice:
                </div>

                <label className="flex items-start gap-1.5 text-[11px] text-slate-700 cursor-pointer mb-1.5">
                  <input type="checkbox" checked={includeSection23Warranty} onChange={(e) => setIncludeSection23Warranty(e.target.checked)} className="mt-0.5 accent-sky-600" />
                  <span>Include Section 23 Drug Act 1976 Warranty (Form 2A)</span>
                </label>

                <label className="flex items-start gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={includeDrapWarranty} onChange={(e) => setIncludeDrapWarranty(e.target.checked)} className="mt-0.5 accent-sky-600" />
                  <span>Include DRAP 2014 Alternative Medicines Warranty</span>
                </label>
              </div>
            )}
          </div>

          {/* CHECKOUT ACTION BUTTONS */}
          {isRetail ? (
            <div className="flex flex-col gap-2">
              <button
                onClick={handleRetailCheckoutPrint}
                disabled={isCheckingOut}
                className={`w-full rounded-xl py-2.5 px-4 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs transition-colors select-none ${
                  isCheckingOut ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <Printer size={15} /> {isCheckingOut ? 'Processing Print...' : '[Print 80mm Receipt (F9 / Alt+C)]'}
              </button>

              <button
                onClick={handleSaveOrderCash}
                disabled={isCheckingOut}
                className={`w-full rounded-xl py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors select-none ${
                  isCheckingOut ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <Save size={15} className="text-sky-600" /> {isCheckingOut ? 'Saving Order...' : 'Save Order & Cash Checkout'}
              </button>

              {/* DEDICATED BUTTON: ADD TO CUSTOMER DEBT (KHATA / UDHAR) */}
              <button
                onClick={handleInitiateDebtCheckout}
                disabled={isCheckingOut}
                className={`w-full rounded-xl py-2.5 px-4 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-300 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors select-none ${
                  isCheckingOut ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <CreditCard size={15} className="text-blue-700" /> [📒 Add to Customer Debt / Khata (Alt+D)]
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {/* WHOLESALE PAYMENT & DISPATCH TERMS */}
              <div className="bg-green-50 p-3 rounded-xl border border-green-200">
                <div className="text-[11px] font-extrabold text-green-800 uppercase mb-2 flex items-center gap-1.5">
                  <Truck size={14} className="text-green-600" /> Payment & Dispatch Terms:
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWholesalePaymentTerms('DUE')}
                    className={`py-2 px-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                      wholesalePaymentTerms === 'DUE'
                        ? 'border-2 border-sky-600 bg-sky-100 text-sky-700'
                        : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    🚚 Delivery (Due)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWholesalePaymentTerms('CASH')}
                    className={`py-2 px-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                      wholesalePaymentTerms === 'CASH'
                        ? 'border-2 border-green-600 bg-green-50 text-green-700'
                        : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    💵 Cash (Paid)
                  </button>
                </div>
                <div className="text-[10px] text-slate-500 mt-1.5 leading-snug">
                  {wholesalePaymentTerms === 'DUE'
                    ? '✓ Invoice will appear in Territory Ledger under Pending Deliveries for rider cash collection.'
                    : '✓ Invoice marked fully settled at counter.'}
                </div>
              </div>

              <button
                onClick={() => handleWholesaleCheckout()}
                disabled={isCheckingOut}
                className={`w-full rounded-xl p-3 bg-brand hover:bg-brand-hover text-white text-[13px] font-extrabold flex items-center justify-center gap-1.5 shadow-xs transition-colors select-none ${
                  isCheckingOut ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                }`}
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
