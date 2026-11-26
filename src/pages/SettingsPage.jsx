import React, { useState, useEffect, useRef } from 'react';
import { 
  Building, 
  Users, 
  Database, 
  CheckCircle, 
  Upload, 
  Trash2, 
  Download, 
  RefreshCw,
  ShieldCheck,
  Plus,
  Printer,
  Laptop,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  KeyRound,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePWA } from '../context/PWAContext';
import { useInventory, InventoryContext } from '../context/InventoryContext';
import { ThermalPrintModal } from '../components/modals/ThermalPrintModal';
import { StaffCredentialModal } from '../components/modals/StaffCredentialModal';
import { MOCK_STAFF_ACCOUNTS } from '../data/mockData';
import { loadRetailMockData, clearRetailMockData } from '../services/mockDataManager';
import { dbSyncService } from '../services/dbSyncService';
import { hashPassword } from '../utils/cryptoUtils';

const SETTINGS_NAV_GROUPS = [
  {
    id: 'STORE',
    label: 'Store & Receipt',
    icon: Building,
    items: [
      { id: 'STORE_DETAILS', label: 'Store Details & Drug License', desc: 'Name, phone, address, Form 20/21 & tax numbers' },
      { id: 'SIGNATURE', label: 'Pharmacist Signature & Stamp', desc: 'Authorized signatory name & PNG stamp preview' },
    ],
  },
  {
    id: 'HARDWARE',
    label: 'Printer & App',
    icon: Printer,
    items: [
      { id: 'PRINTER', label: '80mm Thermal Printer & Footer', desc: 'Paper size, auto-print spooler & receipt policy' },
      { id: 'PWA', label: 'Desktop PWA & Offline Engine', desc: 'Standalone app install & offline cache status' },
    ],
  },
  {
    id: 'STAFF',
    label: 'Staff & Roles',
    icon: Users,
    items: [
      { id: 'STAFF_ACCOUNTS', label: 'Cashier & Staff Directory', desc: 'Add staff accounts & manage login credentials' },
      { id: 'STAFF_SECURITY', label: 'Password & Role Security', desc: 'Change your password & review Admin/Cashier roles' },
    ],
  },
  {
    id: 'DATA',
    label: 'Data & System',
    icon: Database,
    items: [
      { id: 'BACKUP_RESTORE', label: 'Backup & Restore Snapshot', desc: 'Export or import complete store JSON backup' },
      { id: 'SAMPLE_DATA', label: 'Sample Data (Load / Clear)', desc: 'Populate or wipe retail testing sample data' },
      { id: 'DANGER_ZONE', label: 'Purge & Factory Reset', desc: 'Clear test transactions or reset to blank slate' },
    ],
  },
];

const SAMPLE_TEST_INVOICE = {
  invoiceNo: '00000137',
  date: '2026-09-06',
  time: '2:57 am',
  customerName: 'Customer Copy',
  cashierName: 'HASSAN SALEEM',
  shopName: 'RETAIL MEDICAL STORE',
  shopAddress: 'NEAR HBL BANK MAIN BAZAR JALAL PUR JATTAN,\nGUJRAT',
  shopPhone: '03126262942',
  shopEmail: 'Company@gmail.com',
  items: [
    { name: 'Myfol 400mcg tab 30s', qty: 10, unitSelection: 'Tablet', unitType: 'Tablet', price: 19, boxPrice: 19 },
    { name: 'QSNATE-D TAB', qty: 10, unitSelection: 'Strip', unitType: 'Strip', price: 20, boxPrice: 20 },
    { name: 'SG INDROP-D 200000IU AMP', qty: 2, unitSelection: 'Ampoule', unitType: 'Amp', price: 313, boxPrice: 313 },
  ],
  grossTotal: 1018.0,
  subtotal: 1018.0,
  discountPercent: 0,
  discount: 0,
  netTotal: 1018.0,
  cashTendered: 1018.0,
  changeDue: 0.0,
  fbrInvoiceNo: '19517326090625751354"',
  paymentMethod: 'Cash (POS)'
};

export const SettingsPage = ({ storeMode }) => {
  const { currentShop, updateStoreProfile, user } = useAuth();
  const isRetail = true;
  const tenantId = currentShop?.shopId || 'TEN-TESTING-SHOP';
  const [activeSection, setActiveSection] = useState('STORE_DETAILS');
  const [openDropdown, setOpenDropdown] = useState(null);
  const navbarRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (navbarRef.current && !navbarRef.current.contains(event.target)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const activeGroup =
    SETTINGS_NAV_GROUPS.find((g) => g.items.some((item) => item.id === activeSection)) ||
    SETTINGS_NAV_GROUPS[0];
  const activeSubItem =
    activeGroup.items.find((item) => item.id === activeSection) || activeGroup.items[0];

  // Tab: Printer & POS Hardware State
  const [printerType, setPrinterType] = useState(() => {
    return localStorage.getItem(`pharmalink_${tenantId}_printer_type`) 
      || localStorage.getItem('pharmalink_printer_type') 
      || currentShop?.printSettings?.printerType 
      || '80MM';
  });
  const [receiptFooterNote, setReceiptFooterNote] = useState(() => {
    return localStorage.getItem(`pharmalink_${tenantId}_receipt_footer`)
      || localStorage.getItem('pharmalink_receipt_footer')
      || currentShop?.printSettings?.receiptFooterNote
      || '* Medicines once sold can be returned/exchanged within 7 days with original receipt. *';
  });
  const [autoPrintOnCheckout, setAutoPrintOnCheckout] = useState(() => {
    const saved = localStorage.getItem(`pharmalink_${tenantId}_auto_print_80mm`);
    if (saved !== null) return saved === 'true';
    if (currentShop?.printSettings?.autoPrintOnCheckout !== undefined) return Boolean(currentShop.printSettings.autoPrintOnCheckout);
    return localStorage.getItem('pharmalink_auto_print_80mm') === 'true';
  });
  const [isTestReceiptOpen, setIsTestReceiptOpen] = useState(false);

  // Tab: PWA State & Hooks
  const { isInstallable, isInstalled, swRegistered, triggerInstall, updateCache } = usePWA();

  const inventoryContext = React.useContext(InventoryContext);
  const medicines = inventoryContext?.medicines || [];
  const batches = inventoryContext?.batches || [];
  const [cacheUpdating, setCacheUpdating] = useState(false);
  const [cacheMessage, setCacheMessage] = useState('');

  const handleSelectPrinter = (type) => {
    setPrinterType(type);
    try {
      localStorage.setItem(`pharmalink_${tenantId}_printer_type`, type);
      localStorage.setItem('pharmalink_printer_type', type);
    } catch (e) {}
    if (typeof updateStoreProfile === 'function') {
      updateStoreProfile({ printSettings: { printerType: type, receiptFooterNote, autoPrintOnCheckout } });
    }
  };

  const handleSaveFooterNote = () => {
    try {
      localStorage.setItem(`pharmalink_${tenantId}_receipt_footer`, receiptFooterNote.trim());
      localStorage.setItem('pharmalink_receipt_footer', receiptFooterNote.trim());
    } catch (e) {}
    if (typeof updateStoreProfile === 'function') {
      updateStoreProfile({ printSettings: { printerType, receiptFooterNote: receiptFooterNote.trim(), autoPrintOnCheckout } });
    }
    alert('✅ 80mm Receipt return policy footer note saved permanently!');
  };

  const handleToggleAutoPrint = (checked) => {
    setAutoPrintOnCheckout(checked);
    try {
      localStorage.setItem(`pharmalink_${tenantId}_auto_print_80mm`, checked ? 'true' : 'false');
      localStorage.setItem('pharmalink_auto_print_80mm', checked ? 'true' : 'false');
    } catch (e) {}
    if (typeof updateStoreProfile === 'function') {
      updateStoreProfile({ printSettings: { printerType, receiptFooterNote, autoPrintOnCheckout: checked } });
    }
  };

  // Tab 1: Profile State
  const [storeName, setStoreName] = useState(currentShop?.shopName || currentShop?.name || 'Testing Shop');
  const [storePhone, setStorePhone] = useState(currentShop?.phone || '');
  const [storeAddress, setStoreAddress] = useState(currentShop?.address || '');
  const [stnReg, setStnReg] = useState(currentShop?.gstin || '');
  const [ntnTax, setNtnTax] = useState(currentShop?.ntn || '');
  const [gstinTax, setGstinTax] = useState(currentShop?.gstin || '');
  const [dslForm20, setDslForm20] = useState(currentShop?.form20 || currentShop?.dlNumber || '');
  const [dslForm21, setDslForm21] = useState(currentShop?.form21 || currentShop?.dlNumber || '');

  // Digital Signature
  const [signatoryName, setSignatoryName] = useState(() => {
    return currentShop?.signatoryName 
      || localStorage.getItem(`pharmalink_${tenantId}_sig_name`)
      || (isRetail ? '' : 'Testing Administrator');
  });
  const [signatoryRole, setSignatoryRole] = useState(() => {
    return currentShop?.signatoryRole 
      || localStorage.getItem(`pharmalink_${tenantId}_sig_role`)
      || (isRetail ? '' : 'Managing Pharmacist & Owner');
  });
  const [signatureImage, setSignatureImage] = useState(() => {
    return currentShop?.signatureImage 
      || localStorage.getItem(`pharmalink_${tenantId}_sig_image`)
      || localStorage.getItem('pharmalink_sig_image') 
      || '';
  });

  // Tab 2: Global Taxes State
  const [enableSalesTax18, setEnableSalesTax18] = useState(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${tenantId}_tax_settings`);
      if (saved) return JSON.parse(saved).enableSalesTax18 ?? true;
      if (currentShop?.taxSettings?.enableSalesTax18 !== undefined) return currentShop.taxSettings.enableSalesTax18;
    } catch (e) {}
    return true;
  });
  const [salesTaxRate, setSalesTaxRate] = useState(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${tenantId}_tax_settings`);
      if (saved && JSON.parse(saved).salesTaxRate !== undefined) return String(JSON.parse(saved).salesTaxRate);
      if (currentShop?.taxSettings?.salesTaxRate !== undefined) return String(currentShop.taxSettings.salesTaxRate);
    } catch (e) {}
    return '18';
  });
  const [enableAdvTax05, setEnableAdvTax05] = useState(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${tenantId}_tax_settings`);
      if (saved) return JSON.parse(saved).enableAdvTax05 ?? true;
      if (currentShop?.taxSettings?.enableAdvTax05 !== undefined) return currentShop.taxSettings.enableAdvTax05;
    } catch (e) {}
    return true;
  });
  const [advTaxRate, setAdvTaxRate] = useState(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${tenantId}_tax_settings`);
      if (saved && JSON.parse(saved).advTaxRate !== undefined) return String(JSON.parse(saved).advTaxRate);
      if (currentShop?.taxSettings?.advTaxRate !== undefined) return String(currentShop.taxSettings.advTaxRate);
    } catch (e) {}
    return '0.5';
  });

  // Tab 3: Warranty Notes State
  const [enableSec23, setEnableSec23] = useState(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${tenantId}_warranty_settings`);
      if (saved) return JSON.parse(saved).enableSec23 ?? true;
      if (currentShop?.warrantySettings?.enableSec23 !== undefined) return currentShop.warrantySettings.enableSec23;
    } catch (e) {}
    return true;
  });
  const [sec23Text, setSec23Text] = useState(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${tenantId}_warranty_settings`);
      if (saved && JSON.parse(saved).sec23Text) return JSON.parse(saved).sec23Text;
      if (currentShop?.warrantySettings?.sec23Text) return currentShop.warrantySettings.sec23Text;
    } catch (e) {}
    return (
      'I, being a person resident in Pakistan carrying on business under the authorized distributor license, do hereby give this warranty that the drugs here above described as sold by me and contained in this invoice prescribing the goods referred to herein do not contravene in any way the provisions of Section 23 of the Drugs Act, 1976.'
    );
  });
  const [enableDrap, setEnableDrap] = useState(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${tenantId}_warranty_settings`);
      if (saved) return JSON.parse(saved).enableDrap ?? true;
      if (currentShop?.warrantySettings?.enableDrap !== undefined) return currentShop.warrantySettings.enableDrap;
    } catch (e) {}
    return true;
  });
  const [drapText, setDrapText] = useState(() => {
    try {
      const saved = localStorage.getItem(`pharmalink_${tenantId}_warranty_settings`);
      if (saved && JSON.parse(saved).drapText) return JSON.parse(saved).drapText;
      if (currentShop?.warrantySettings?.drapText) return currentShop.warrantySettings.drapText;
    } catch (e) {}
    return (
      'Warranty under Alternative Medicines and Health Products (Enlistment) Rules 2014 [See Rules 10(3) and (5)]: We, as the authorized distributors/agents and on behalf of the principals/manufacturers/importers hereby give warranty that the supplied alternative medicines and health products mentioned herein do not contravene any provision of the prevailing DRAP Act 2012 and rules framed thereunder.'
    );
  });

  // Synchronize inputs whenever active shop updates
  useEffect(() => {
    if (currentShop) {
      setStoreName(currentShop.shopName || currentShop.name || 'Testing Shop');
      setStorePhone(currentShop.phone || '');
      setStoreAddress(currentShop.address || '');
      setNtnTax(currentShop.ntn || '');
      setGstinTax(currentShop.gstin || '');
      setDslForm20(currentShop.form20 || currentShop.dlNumber || '');
      setDslForm21(currentShop.form21 || currentShop.dlNumber || '');
      setSignatoryName(currentShop.signatoryName || (isRetail ? '' : 'Testing Administrator'));
      setSignatoryRole(currentShop.signatoryRole || (isRetail ? '' : 'Managing Pharmacist & Owner'));
      if (currentShop.signatureImage) setSignatureImage(currentShop.signatureImage);

      if (currentShop.taxSettings) {
        if (currentShop.taxSettings.enableSalesTax18 !== undefined) setEnableSalesTax18(currentShop.taxSettings.enableSalesTax18);
        if (currentShop.taxSettings.salesTaxRate !== undefined) setSalesTaxRate(String(currentShop.taxSettings.salesTaxRate));
        if (currentShop.taxSettings.enableAdvTax05 !== undefined) setEnableAdvTax05(currentShop.taxSettings.enableAdvTax05);
        if (currentShop.taxSettings.advTaxRate !== undefined) setAdvTaxRate(String(currentShop.taxSettings.advTaxRate));
      }

      if (currentShop.warrantySettings) {
        if (currentShop.warrantySettings.enableSec23 !== undefined) setEnableSec23(currentShop.warrantySettings.enableSec23);
        if (currentShop.warrantySettings.sec23Text !== undefined) setSec23Text(currentShop.warrantySettings.sec23Text);
        if (currentShop.warrantySettings.enableDrap !== undefined) setEnableDrap(currentShop.warrantySettings.enableDrap);
        if (currentShop.warrantySettings.drapText !== undefined) setDrapText(currentShop.warrantySettings.drapText);
      }
    }
  }, [currentShop, isRetail]);

  // Tab 4: Staff Accounts
  const [staffAccounts, setStaffAccounts] = useState(() => {
    const saved = localStorage.getItem('pharmalink_staff_list');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return MOCK_STAFF_ACCOUNTS;
  });
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('Cashier (POS & Invoicing)');
  const [newStaffPhone, setNewStaffPhone] = useState('');

  useEffect(() => {
    localStorage.setItem('pharmalink_staff_list', JSON.stringify(staffAccounts));
  }, [staffAccounts]);

  useEffect(() => {
    const tenantId = currentShop?.shopId || 'TEN-TESTING-SHOP';
    dbSyncService.fetchStaffAccounts(tenantId).then((cloudStaff) => {
      if (cloudStaff && cloudStaff.length > 0) {
        setStaffAccounts((prev) => {
          const map = new Map();
          prev.forEach((s) => map.set(s.id, s));
          cloudStaff.forEach((s) => map.set(s.id, { ...(map.get(s.id) || {}), ...s }));
          return Array.from(map.values());
        });
      }
    }).catch(() => {});
  }, [currentShop?.shopId, isRetail]);

  // Change Password state for currently logged-in user
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });
  const [isUpdatingPwd, setIsUpdatingPwd] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [isCredentialModalOpen, setIsCredentialModalOpen] = useState(false);

  const handleOpenStaffCredentials = (staffMember) => {
    setEditingStaff(staffMember);
    setIsCredentialModalOpen(true);
  };

  const handleSaveStaffCredentials = (updatedStaff) => {
    setStaffAccounts((prev) => {
      const next = prev.map((s) => (s.id === updatedStaff.id ? updatedStaff : s));
      try {
        localStorage.setItem('pharmalink_staff_list', JSON.stringify(next));
        localStorage.setItem('pharmalink_staff_accounts', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    try {
      dbSyncService.saveStaffAccount({
        id: updatedStaff.id,
        tenantId: currentShop?.shopId || 'TEN-TESTING-SHOP',
        name: updatedStaff.name,
        username: updatedStaff.username,
        password: updatedStaff.password,
        role: updatedStaff.role,
        status: updatedStaff.status,
        storeMode: updatedStaff.storeMode || (isRetail ? 'RETAIL' : 'WHOLESALE')
      });
    } catch (e) {}
  };

  const handleChangeMyPassword = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });

    if (!newPasswordInput || newPasswordInput.length < 6) {
      setPwdMsg({ type: 'error', text: 'New password must be at least 6 characters long.' });
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setPwdMsg({ type: 'error', text: 'New password and confirm password do not match.' });
      return;
    }

    setIsUpdatingPwd(true);
    try {
      const encryptedHash = await hashPassword(newPasswordInput);
      const activeUsername = (user?.username || 'testing.admin').toLowerCase().replace(/\s+/g, '');

      const nextStaff = staffAccounts.map((s) => {
        if ((s.username || '').toLowerCase().replace(/\s+/g, '') === activeUsername) {
          return { ...s, password: encryptedHash, pin: encryptedHash };
        }
        return s;
      });
      setStaffAccounts(nextStaff);
      localStorage.setItem('pharmalink_staff_list', JSON.stringify(nextStaff));
      localStorage.setItem('pharmalink_staff_accounts', JSON.stringify(nextStaff));

      await dbSyncService.saveStaffAccount({
        id: user?.staffId || `EMP-${Date.now().toString().slice(-3)}`,
        tenantId: currentShop?.shopId || 'TEN-TESTING-SHOP',
        name: user?.name || 'Store Admin',
        username: activeUsername,
        password: encryptedHash,
        role: user?.role || 'Admin',
        status: 'Active',
        storeMode: isRetail ? 'RETAIL' : 'WHOLESALE'
      });

      setPwdMsg({ type: 'success', text: 'Password successfully encrypted and updated!' });
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
    } catch (err) {
      setPwdMsg({ type: 'error', text: 'Failed to encrypt and update password.' });
    } finally {
      setIsUpdatingPwd(false);
    }
  };

  const handlePurgeMockDataCleanSlate = async () => {
    const confirmWipe = window.confirm(
      '⚠️ PURGE ALL TEST DATA & RESET TO CLEAN SLATE?\n\n' +
      'This will remove all cached sample medicines, batches, invoices, suppliers, customer debts, and purchase orders from both local storage AND Supabase cloud database.\n\n' +
      'Your store profile and staff login credentials will be preserved.\n\n' +
      'Proceed with clean slate initialization?'
    );
    if (!confirmWipe) return;

    try {
      await dbSyncService.factoryResetSystemData();
    } catch (err) {
      console.warn('Cloud sync wipe warning:', err);
    }

    const keysToRemove = [
      'pharmalink_medicines',
      'pharmalink_pk_medicines',
      'pharmalink_batches',
      'pharmalink_pk_batches',
      'pharmalink_invoices',
      'pharmalink_pk_invoices',
      'pharmalink_suppliers',
      'pharmalink_pk_suppliers',
      'pharmalink_purchase_orders',
      'pharmalink_pk_purchase_orders',
      'pharmalink_returns',
      'pharmalink_pk_returns',
      'pharmalink_pk_vendor_returns',
      'pharmalink_debt_customers',
      'pharmalink_retail_medicines',
      'pharmalink_retail_batches',
      'pharmalink_retail_invoices',
      'pharmalink_retail_suppliers',
      'pharmalink_retail_purchase_orders',
      'pharmalink_retail_returns',
      'pharmalink_retail_debt_customers',
      'pharmalink_retail_patients',
      'pharmalink_retail_cleared',
      'pharmalink_wholesale_cleared'
    ];
    keysToRemove.forEach((k) => {
      try {
        localStorage.removeItem(k);
        localStorage.setItem(k, JSON.stringify([]));
      } catch (e) {}
    });
    localStorage.setItem('pharmalink_retail_cleared', 'true');
    localStorage.setItem('pharmalink_wholesale_cleared', 'true');

    alert('✅ All mock data has been purged from local storage and Supabase cloud! The system will now reload with clean empty tables ready for production data.');
    window.location.reload();
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target.result;
        setSignatureImage(base64);
        localStorage.setItem('pharmalink_sig_image', base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleResetSignature = () => {
    setSignatureImage('');
    localStorage.removeItem('pharmalink_sig_image');
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const updated = {
      shopName: storeName.trim(),
      phone: storePhone.trim(),
      address: storeAddress.trim(),
      dlNumber: (dslForm20.trim() && dslForm21.trim() && dslForm20.trim() !== dslForm21.trim())
        ? `${dslForm20.trim()} & ${dslForm21.trim()}`
        : (dslForm20.trim() || dslForm21.trim() || currentShop?.dlNumber || ''),
      form20: dslForm20.trim(),
      form21: dslForm21.trim(),
      ntn: ntnTax.trim(),
      gstin: gstinTax.trim(),
      signatoryName: signatoryName.trim(),
      signatoryRole: signatoryRole.trim(),
      signatureImage: signatureImage || '',
    };
    try {
      localStorage.setItem(`pharmalink_${tenantId}_profile`, JSON.stringify(updated));
      localStorage.setItem(`pharmalink_${tenantId}_sig_name`, signatoryName.trim());
      localStorage.setItem(`pharmalink_${tenantId}_sig_role`, signatoryRole.trim());
      if (signatureImage) {
        localStorage.setItem(`pharmalink_${tenantId}_sig_image`, signatureImage);
      }
      localStorage.setItem('pharmalink_sig_name', signatoryName.trim());
      localStorage.setItem('pharmalink_sig_role', signatoryRole.trim());
      if (signatureImage) localStorage.setItem('pharmalink_sig_image', signatureImage);
    } catch (e) {}

    if (typeof updateStoreProfile === 'function') {
      updateStoreProfile(updated);
    }
    if (typeof document !== 'undefined') {
      document.title = `${storeName.trim()} | PharmaLink ERP & POS`;
    }
    alert(`✅ Store Profile & Digital Signature saved permanently! Shop name "${storeName}" and Signatory "${signatoryName}" will remain active across the system.`);
  };

  const handleSaveTaxes = () => {
    const taxPayload = {
      enableSalesTax18,
      salesTaxRate: Number(salesTaxRate) || 18,
      enableAdvTax05,
      advTaxRate: Number(advTaxRate) || 0.5,
    };
    try {
      localStorage.setItem(`pharmalink_${tenantId}_tax_settings`, JSON.stringify(taxPayload));
      localStorage.setItem('pharmalink_tax_settings', JSON.stringify(taxPayload));
    } catch (e) {}
    if (typeof updateStoreProfile === 'function') {
      updateStoreProfile({ taxSettings: taxPayload });
    }
    alert('✅ Global Wholesale B2B Tax Rates saved permanently! These settings will remain as configured until you change them.');
  };

  const handleSaveWarranty = () => {
    const warrantyPayload = {
      enableSec23,
      sec23Text: sec23Text.trim(),
      enableDrap,
      drapText: drapText.trim(),
    };
    try {
      localStorage.setItem(`pharmalink_${tenantId}_warranty_settings`, JSON.stringify(warrantyPayload));
      localStorage.setItem('pharmalink_warranty_settings', JSON.stringify(warrantyPayload));
    } catch (e) {}
    if (typeof updateStoreProfile === 'function') {
      updateStoreProfile({ warrantySettings: warrantyPayload });
    }
    alert('✅ Legal Warranty configurations saved permanently! These warranties will appear on all commercial A4 invoices.');
  };

  const handleAddStaff = (e) => {
    e.preventDefault();
    if (!newStaffName.trim()) return;

    const generatedUser = newStaffName.toLowerCase().replace(/[^a-z0-9]/g, '') + Math.floor(10 + Math.random() * 90);
    const newStaff = {
      id: `EMP-${Date.now().toString().slice(-3)}`,
      name: newStaffName,
      username: generatedUser,
      password: 'cashier123',
      role: newStaffRole.includes('Admin') ? 'Admin' : newStaffRole.includes('Delivery') ? 'Delivery Staff' : 'Cashier',
      phone: newStaffPhone || '+92 300 1234567',
      status: 'Active',
      storeMode: isRetail ? 'RETAIL' : 'WHOLESALE',
    };

    setStaffAccounts((prev) => [...prev, newStaff]);
    try {
      dbSyncService.saveStaffAccount({
        id: newStaff.id,
        tenantId: currentShop?.shopId || 'TEN-TESTING-SHOP',
        name: newStaff.name,
        username: newStaff.username,
        password: newStaff.password,
        role: newStaff.role,
        status: newStaff.status,
        storeMode: newStaff.storeMode,
      });
    } catch (e) {}

    setNewStaffName('');
    setNewStaffPhone('');
    alert(`New staff member ${newStaff.name} created!`);
  };

  const handleDeleteStaff = (id) => {
    if (window.confirm('Delete this staff account?')) {
      setStaffAccounts((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const handleExportBackup = () => {
    const medKey = isRetail ? 'pharmalink_retail_medicines' : 'pharmalink_pk_medicines';
    const batchKey = isRetail ? 'pharmalink_retail_batches' : 'pharmalink_pk_batches';
    const invKey = isRetail ? 'pharmalink_retail_invoices' : 'pharmalink_pk_invoices';
    const debtKey = isRetail ? 'pharmalink_retail_debt_customers' : 'pharmalink_debt_customers';
    const supKey = isRetail ? 'pharmalink_retail_suppliers' : 'pharmalink_pk_suppliers';
    const poKey = isRetail ? 'pharmalink_retail_purchase_orders' : 'pharmalink_pk_purchase_orders';
    const patKey = isRetail ? 'pharmalink_retail_patients' : 'pharmalink_pk_patients';
    const vRetKey = isRetail ? 'pharmalink_retail_vendor_returns' : 'pharmalink_pk_vendor_returns';

    const backupData = {
      version: '2.5.0',
      systemMode: isRetail ? 'RETAIL' : 'WHOLESALE',
      exportedAt: new Date().toISOString(),
      storeProfile: { storeName, storePhone, storeAddress, ntnTax, gstinTax, dslForm20, dslForm21, signatoryName, signatoryRole, signatureImage },
      staffAccounts,
      medicines: JSON.parse(localStorage.getItem(medKey) || '[]'),
      batches: JSON.parse(localStorage.getItem(batchKey) || '[]'),
      invoices: JSON.parse(localStorage.getItem(invKey) || '[]'),
      debtCustomers: JSON.parse(localStorage.getItem(debtKey) || '[]'),
      suppliers: JSON.parse(localStorage.getItem(supKey) || '[]'),
      purchaseOrders: JSON.parse(localStorage.getItem(poKey) || '[]'),
      patients: JSON.parse(localStorage.getItem(patKey) || '[]'),
      vendorReturns: JSON.parse(localStorage.getItem(vRetKey) || '[]'),
      expenses: JSON.parse(localStorage.getItem('pharmalink_retail_expenses') || '[]'),
      activeShift: JSON.parse(localStorage.getItem('pharmalink_retail_active_shift') || 'null'),
      shiftHistory: JSON.parse(localStorage.getItem('pharmalink_retail_shift_history') || '[]'),
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeStoreName = (storeName || 'pharmalink').toLowerCase().replace(/[^a-z0-9]/g, '_');
    const dateStr = new Date().toISOString().split('T')[0];
    a.href = url;
    a.download = `pharmalink_${isRetail ? 'retail' : 'wholesale'}_backup_${safeStoreName}_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target.result);
        if (!imported) throw new Error('File is empty.');

        const medKey = isRetail ? 'pharmalink_retail_medicines' : 'pharmalink_pk_medicines';
        const batchKey = isRetail ? 'pharmalink_retail_batches' : 'pharmalink_pk_batches';
        const invKey = isRetail ? 'pharmalink_retail_invoices' : 'pharmalink_pk_invoices';
        const debtKey = isRetail ? 'pharmalink_retail_debt_customers' : 'pharmalink_debt_customers';
        const supKey = isRetail ? 'pharmalink_retail_suppliers' : 'pharmalink_pk_suppliers';
        const poKey = isRetail ? 'pharmalink_retail_purchase_orders' : 'pharmalink_pk_purchase_orders';
        const patKey = isRetail ? 'pharmalink_retail_patients' : 'pharmalink_pk_patients';
        const vRetKey = isRetail ? 'pharmalink_retail_vendor_returns' : 'pharmalink_pk_vendor_returns';

        if (Array.isArray(imported.medicines)) localStorage.setItem(medKey, JSON.stringify(imported.medicines));
        if (Array.isArray(imported.batches)) localStorage.setItem(batchKey, JSON.stringify(imported.batches));
        if (Array.isArray(imported.invoices)) localStorage.setItem(invKey, JSON.stringify(imported.invoices));
        if (Array.isArray(imported.debtCustomers)) localStorage.setItem(debtKey, JSON.stringify(imported.debtCustomers));
        if (Array.isArray(imported.suppliers)) localStorage.setItem(supKey, JSON.stringify(imported.suppliers));
        if (Array.isArray(imported.purchaseOrders)) localStorage.setItem(poKey, JSON.stringify(imported.purchaseOrders));
        if (Array.isArray(imported.patients)) localStorage.setItem(patKey, JSON.stringify(imported.patients));
        if (Array.isArray(imported.vendorReturns)) localStorage.setItem(vRetKey, JSON.stringify(imported.vendorReturns));
        if (Array.isArray(imported.expenses)) localStorage.setItem('pharmalink_retail_expenses', JSON.stringify(imported.expenses));
        if (imported.activeShift && typeof imported.activeShift === 'object') {
          localStorage.setItem('pharmalink_retail_active_shift', JSON.stringify(imported.activeShift));
        } else if (imported.activeShift === null) {
          localStorage.removeItem('pharmalink_retail_active_shift');
        }
        if (Array.isArray(imported.shiftHistory)) localStorage.setItem('pharmalink_retail_shift_history', JSON.stringify(imported.shiftHistory));
        if (Array.isArray(imported.staffAccounts)) localStorage.setItem('pharmalink_staff_list', JSON.stringify(imported.staffAccounts));
        
        if (imported.storeProfile) {
          const sp = imported.storeProfile;
          if (sp.signatureImage) localStorage.setItem('pharmalink_sig_image', sp.signatureImage);
          if (sp.signatoryName) localStorage.setItem('pharmalink_sig_name', sp.signatoryName);
          if (sp.signatoryRole) localStorage.setItem('pharmalink_sig_role', sp.signatoryRole);
          if (typeof updateStoreProfile === 'function') {
            updateStoreProfile(sp);
          }
        }

        alert('System Backup successfully verified and restored! The application will now reload to apply all restored data.');
        window.location.reload();
      } catch (err) {
        alert('Failed to restore backup: ' + err.message);
      }
      e.target.value = null;
    };
    reader.readAsText(file);
  };

  const handlePurgeTransactionsOnly = () => {
    const invKey = isRetail ? 'pharmalink_retail_invoices' : 'pharmalink_pk_invoices';
    const debtKey = isRetail ? 'pharmalink_retail_debt_customers' : 'pharmalink_debt_customers';
    const patKey = isRetail ? 'pharmalink_retail_patients' : 'pharmalink_pk_patients';

    if (window.confirm('⚠️ PURGE TEST TRANSACTIONS:\\n\\nThis will clear all test invoices, test customer khata debts, and sample patient files, but KEEP your medicine inventory intact.\\n\\nReady to begin fresh production sales?')) {
      localStorage.setItem(invKey, JSON.stringify([]));
      localStorage.setItem(debtKey, JSON.stringify([]));
      localStorage.setItem(patKey, JSON.stringify([]));
      localStorage.setItem('pharmalink_retail_expenses', JSON.stringify([]));
      localStorage.removeItem('pharmalink_retail_active_shift');
      localStorage.setItem('pharmalink_retail_shift_history', JSON.stringify([]));
      alert('Test transactions, debts, expenses, shift logs, and patient files purged! System is ready for Day 1 production sales.');
      window.location.reload();
    }
  };

  const handleFactoryReset = async () => {
    if (window.confirm('⚠️ FULL FACTORY RESET:\n\nThis will completely wipe all local data and Supabase cloud operational records (medicines, batches, invoices, debts) back to an absolute clean slate.\n\nAre you sure you want to proceed?')) {
      try {
        await dbSyncService.factoryResetSystemData();
      } catch (err) {
        console.warn('Cloud sync wipe warning:', err);
      }
      localStorage.clear();
      alert('All system data cleared. System reset to factory clean slate.');
      window.location.reload();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', fontFamily: 'var(--font-sans)' }}>
      {/* REDESIGNED HORIZONTAL MULTI-OPTION SETTINGS NAVBAR WITH DROPDOWN MENUS */}
      <div
        ref={navbarRef}
        className="card"
        style={{
          padding: '0.6rem 0.85rem',
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.65rem',
          position: 'relative',
          zIndex: 40,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          {SETTINGS_NAV_GROUPS.map((group) => {
            const GroupIcon = group.icon;
            const isGroupActive = activeGroup.id === group.id;
            const isDropdownOpen = openDropdown === group.id;

            return (
              <div key={group.id} style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setOpenDropdown(isDropdownOpen ? null : group.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.5rem 0.9rem',
                    borderRadius: '10px',
                    border: isGroupActive ? '1px solid #0284c7' : '1px solid #e2e8f0',
                    backgroundColor: isGroupActive ? '#0284c7' : isDropdownOpen ? '#f0f9ff' : '#f8fafc',
                    color: isGroupActive ? '#ffffff' : '#334155',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <GroupIcon size={14} color={isGroupActive ? '#ffffff' : '#0284c7'} />
                  <span>{group.label}</span>
                  <ChevronDown
                    size={14}
                    style={{
                      transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.15s ease',
                      opacity: 0.85,
                    }}
                  />
                </button>

                {isDropdownOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 0.4rem)',
                      left: 0,
                      minWidth: '255px',
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      borderRadius: '12px',
                      boxShadow: '0 14px 30px -8px rgba(15, 23, 42, 0.18)',
                      padding: '0.4rem',
                      zIndex: 60,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.2rem',
                    }}
                  >
                    {group.items.map((item) => {
                      const isItemActive = activeSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveSection(item.id);
                            setOpenDropdown(null);
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '0.55rem 0.7rem',
                            borderRadius: '8px',
                            border: 'none',
                            backgroundColor: isItemActive ? '#e0f2fe' : 'transparent',
                            color: isItemActive ? '#0369a1' : '#0f172a',
                            cursor: 'pointer',
                            transition: 'background-color 0.12s ease',
                          }}
                          onMouseEnter={(e) => {
                            if (!isItemActive) e.currentTarget.style.backgroundColor = '#f8fafc';
                          }}
                          onMouseLeave={(e) => {
                            if (!isItemActive) e.currentTarget.style.backgroundColor = 'transparent';
                          }}
                        >
                          <div style={{ fontSize: '12px', fontWeight: isItemActive ? 800 : 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span>{item.label}</span>
                            {isItemActive && <span style={{ fontSize: '10px', color: '#0284c7' }}>●</span>}
                          </div>
                          <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '0.1rem' }}>
                            {item.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Active Breadcrumb Indicator */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.35rem 0.75rem',
            borderRadius: '999px',
            backgroundColor: '#f0f9ff',
            border: '1px solid #bae6fd',
            fontSize: '11px',
            fontWeight: 700,
            color: '#0369a1',
          }}
        >
          <span>{activeGroup.label}</span>
          <ChevronRight size={12} />
          <span style={{ color: '#0f172a' }}>{activeSubItem.label}</span>
        </div>
      </div>

      {/* SECTION 1A: STORE DETAILS & DRUG LICENSE */}
      {activeSection === 'STORE_DETAILS' && (
        <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
          <div style={{ marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
            <h3 className="section-title" style={{ fontSize: '16px', color: '#0284c7', margin: 0 }}>
              Retail Pharmacy Store Profile &amp; Drug License
            </h3>
            <p className="subtext" style={{ marginTop: '0.2rem' }}>
              Configure store name, contact number, address, tax numbers &amp; Drug License Form 20/21 printed on POS receipts
            </p>
          </div>

          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>Store / Pharmacy Trade Name *:</label>
                <input type="text" value={storeName} onChange={(e) => setStoreName(e.target.value)} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} required />
              </div>

              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>Contact Phone Number(s) *:</label>
                <input type="text" value={storePhone} onChange={(e) => setStorePhone(e.target.value)} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} required />
              </div>
            </div>

            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>Full Business &amp; Store Address *:</label>
              <input type="text" value={storeAddress} onChange={(e) => setStoreAddress(e.target.value)} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} required />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>STN Registration # (Optional):</label>
                <input type="text" value={stnReg} onChange={(e) => setStnReg(e.target.value)} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} />
              </div>

              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>NTN Tax Number (Optional):</label>
                <input type="text" value={ntnTax} onChange={(e) => setNtnTax(e.target.value)} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} />
              </div>

              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>GSTIN / Tax Reg # (Optional):</label>
                <input type="text" value={gstinTax} onChange={(e) => setGstinTax(e.target.value)} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>Drug License (Form 20):</label>
                <input type="text" value={dslForm20} onChange={(e) => setDslForm20(e.target.value)} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} />
              </div>

              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>Drug License (Form 21):</label>
                <input type="text" value={dslForm21} onChange={(e) => setDslForm21(e.target.value)} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.35rem' }}>
              <button type="submit" className="btn btn-primary" style={{ borderRadius: '10px', backgroundColor: '#0284c7', padding: '0.6rem 1.25rem' }}>
                <CheckCircle size={15} /> Save Store Profile
              </button>
              <button type="button" onClick={() => setActiveSection('SIGNATURE')} className="btn btn-outline" style={{ borderRadius: '10px' }}>
                Manage Signature &amp; Stamp →
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 1B: PHARMACIST SIGNATURE & STAMP */}
      {activeSection === 'SIGNATURE' && (
        <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
          <div style={{ marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
            <h3 className="section-title" style={{ fontSize: '16px', color: '#0284c7', margin: 0 }}>
              Pharmacist Digital Signature &amp; Official Stamp
            </h3>
            <p className="subtext" style={{ marginTop: '0.2rem' }}>
              Upload a PNG signature image or configure authorized signatory details printed on statements and PDF reports
            </p>
          </div>

          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div>
                  <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>Authorized Signatory Name:</label>
                  <input type="text" value={signatoryName} onChange={(e) => setSignatoryName(e.target.value)} style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} />
                </div>

                <div>
                  <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>Authorized Designation / Role:</label>
                  <input type="text" value={signatoryRole} onChange={(e) => setSignatoryRole(e.target.value)} style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none' }} />
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>Upload New PNG Signature Image:</label>
                  <input type="file" accept="image/png, image/jpeg" onChange={handleImageUpload} style={{ fontSize: '11px' }} />
                </div>

                <button type="button" onClick={handleResetSignature} className="btn btn-outline" style={{ fontSize: '11px', padding: '0.3rem 0.65rem' }}>
                  Reset Default PNG
                </button>
              </div>

              {/* SIGNATURE PREVIEW */}
              <div style={{ marginTop: '0.85rem', border: '1px dashed #cbd5e1', padding: '0.75rem', borderRadius: '8px', backgroundColor: '#ffffff', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '0.25rem' }}>Signature Preview:</div>
                {signatureImage ? (
                  <img src={signatureImage} alt="Signature Preview" style={{ height: '48px', objectFit: 'contain' }} />
                ) : (
                  <div style={{ fontFamily: 'cursive', fontSize: '1.4rem', color: '#0f172a', fontWeight: 'bold' }}>{signatoryName}</div>
                )}
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#16a34a', marginTop: '0.25rem' }}>
                  ✔ Automatically rendered on Printable PDF Reports, Stock Exports, and Customer Khata Statements.
                </div>
              </div>
            </div>

            <div>
              <button type="submit" className="btn btn-primary" style={{ borderRadius: '10px', backgroundColor: '#0284c7', padding: '0.6rem 1.25rem' }}>
                <CheckCircle size={15} /> Save Signature &amp; Signatory
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 2A: 80MM THERMAL PRINTER & FOOTER */}
      {activeSection === 'PRINTER' && (
        <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
          <div style={{ marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Printer size={18} color="#0284c7" />
                <h3 className="section-title" style={{ fontSize: '16px', color: '#0284c7', margin: 0 }}>
                  80mm Thermal Receipt Printer &amp; POS Hardware Selection
                </h3>
              </div>
              <p className="subtext" style={{ marginTop: '0.25rem' }}>
                Select your counter receipt printer, test print alignment on 80mm thermal paper, and customize return policy footer notes.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsTestReceiptOpen(true)}
              className="btn btn-primary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: '#10b981',
                borderColor: '#10b981',
                fontSize: '12px',
                fontWeight: 700,
                borderRadius: '8px',
                padding: '0.5rem 0.9rem'
              }}
            >
              <Printer size={15} />
              <span>Test Print 80mm Receipt</span>
            </button>
          </div>

          <div style={{ marginBottom: '1.25rem' }}>
            <label className="subtext" style={{ fontWeight: 700, display: 'block', marginBottom: '0.5rem', color: '#334155' }}>
              Select Active Receipt Printer Type:
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem' }}>
              <div
                onClick={() => handleSelectPrinter('80MM')}
                style={{
                  border: printerType === '80MM' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  backgroundColor: printerType === '80MM' ? '#f0f9ff' : '#ffffff',
                  borderRadius: '12px',
                  padding: '1rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: printerType === '80MM' ? '0 2px 8px rgba(2, 132, 199, 0.15)' : 'none'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: 800, fontSize: '13px', color: printerType === '80MM' ? '#0284c7' : '#1e293b' }}>
                    🖨️ 80mm Thermal Receipt Printer
                  </span>
                  {printerType === '80MM' && (
                    <span style={{ backgroundColor: '#0284c7', color: '#ffffff', fontSize: '10px', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '6px' }}>
                      SELECTED
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '0.5rem', lineHeight: 1.4 }}>
                  Standard thermal roll (3-inch). Ideal for high-speed pharmacy POS counter billing &amp; itemized slips.
                </div>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <span className="badge badge-success" style={{ fontSize: '10px' }}>Default / Recommended</span>
                  <span style={{ fontSize: '10px', color: '#0284c7', fontWeight: 600 }}>Hotkey F9</span>
                </div>
              </div>

              <div
                onClick={() => handleSelectPrinter('58MM')}
                style={{
                  border: printerType === '58MM' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  backgroundColor: printerType === '58MM' ? '#f0f9ff' : '#ffffff',
                  borderRadius: '12px',
                  padding: '1rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: printerType === '58MM' ? '0 2px 8px rgba(2, 132, 199, 0.15)' : 'none'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: 800, fontSize: '13px', color: printerType === '58MM' ? '#0284c7' : '#1e293b' }}>
                    🧾 58mm Compact Receipt Printer
                  </span>
                  {printerType === '58MM' && (
                    <span style={{ backgroundColor: '#0284c7', color: '#ffffff', fontSize: '10px', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '6px' }}>
                      SELECTED
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '0.5rem', lineHeight: 1.4 }}>
                  Compact 2-inch mini thermal roll. Suitable for small Bluetooth POS terminals and kiosks.
                </div>
                <div>
                  <span className="badge badge-otc" style={{ fontSize: '10px' }}>Compact 2-Inch</span>
                </div>
              </div>

              <div
                onClick={() => handleSelectPrinter('A4')}
                style={{
                  border: printerType === 'A4' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  backgroundColor: printerType === 'A4' ? '#f0f9ff' : '#ffffff',
                  borderRadius: '12px',
                  padding: '1rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: printerType === 'A4' ? '0 2px 8px rgba(2, 132, 199, 0.15)' : 'none'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: 800, fontSize: '13px', color: printerType === 'A4' ? '#0284c7' : '#1e293b' }}>
                    📄 A4 Laser / Inkjet Invoice
                  </span>
                  {printerType === 'A4' && (
                    <span style={{ backgroundColor: '#0284c7', color: '#ffffff', fontSize: '10px', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '6px' }}>
                      SELECTED
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '0.5rem', lineHeight: 1.4 }}>
                  Full-page A4 invoice &amp; stock report print format with store details and authorized signature.
                </div>
                <div>
                  <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569', fontSize: '10px' }}>A4 Format / Hotkey F10</span>
                </div>
              </div>
            </div>
          </div>

          <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, color: '#334155' }}>
              ⚙️ 80mm POS Print Settings &amp; Store Return Policy
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: '#1e293b' }}>
              <input
                type="checkbox"
                checked={autoPrintOnCheckout}
                onChange={(e) => handleToggleAutoPrint(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: '#0284c7' }}
              />
              <span>Automatically trigger 80mm print spooler on Cash POS checkout</span>
            </label>

            <div>
              <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.25rem' }}>
                Custom 80mm Receipt Footer Note (Returns &amp; Exchanges):
              </label>
              <textarea
                value={receiptFooterNote}
                onChange={(e) => setReceiptFooterNote(e.target.value)}
                rows={2}
                placeholder="e.g. * Medicines once sold can be returned/exchanged within 7 days with original receipt. *"
                style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '11px', outline: 'none' }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.35rem' }}>
                <button
                  type="button"
                  onClick={handleSaveFooterNote}
                  className="btn btn-outline"
                  style={{ fontSize: '11px', padding: '0.25rem 0.65rem', borderRadius: '6px' }}
                >
                  Save Footer Note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2B: PWA & OFFLINE DESKTOP ENGINE */}
      {activeSection === 'PWA' && (
        <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
          <div style={{ marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Laptop size={18} color="#0284c7" />
              <h3 className="section-title" style={{ fontSize: '16px', color: '#0284c7', margin: 0 }}>
                Progressive Web App (PWA) &amp; Offline Desktop Engine
              </h3>
            </div>
            <p className="subtext" style={{ marginTop: '0.25rem' }}>
              Install the Retail Medical Store POS onto Windows, macOS, or Android as a standalone desktop app that works offline.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem' }}>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.85rem', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600 }}>APPLICATION RUNTIME</div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: isInstalled ? '#16a34a' : '#0284c7', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                {isInstalled ? (
                  <>
                    <CheckCircle2 size={15} color="#16a34a" />
                    <span>Standalone Desktop App</span>
                  </>
                ) : (
                  <>
                    <Laptop size={15} color="#0284c7" />
                    <span>Web Browser Window</span>
                  </>
                )}
              </div>
              <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '0.2rem' }}>
                {isInstalled ? 'Running natively without browser URL bar' : 'Installable via Chrome/Edge address bar'}
              </div>
            </div>

            <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.85rem', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600 }}>OFFLINE SERVICE WORKER CACHE</div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: swRegistered ? '#16a34a' : '#d97706', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <CheckCircle2 size={15} color={swRegistered ? '#16a34a' : '#d97706'} />
                <span>{swRegistered ? 'Active & Ready for Offline POS' : 'Registering Service Worker...'}</span>
              </div>
              <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '0.2rem' }}>
                Caches app shell, fonts, and assets for zero-delay counter checkout
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
            <button
              type="button"
              onClick={async () => {
                const res = await triggerInstall();
                if (res === 'manual_instructions') {
                  alert(
                    '💡 How to Install Retail POS PWA:\n\n' +
                    '1. In Google Chrome or Microsoft Edge, look at the right end of the address bar.\n' +
                    '2. Click the Install icon (⊕ or computer screen symbol).\n' +
                    '3. Click "Install" to create a desktop shortcut automatically!'
                  );
                }
              }}
              className="btn btn-primary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: '#0284c7',
                borderRadius: '8px',
                padding: '0.6rem 1.15rem',
                fontSize: '12px',
                fontWeight: 700
              }}
            >
              <Download size={15} />
              <span>{isInstalled ? 'App Already Installed (Reinstall / Update)' : 'Install Desktop / Mobile App'}</span>
            </button>

            <button
              type="button"
              disabled={cacheUpdating}
              onClick={async () => {
                setCacheUpdating(true);
                setCacheMessage('Updating offline cache...');
                try {
                  await updateCache();
                  setCacheMessage('Offline cache verified and refreshed! App is up-to-date.');
                } catch (err) {
                  setCacheMessage('Cache update checked.');
                } finally {
                  setTimeout(() => setCacheUpdating(false), 800);
                }
              }}
              className="btn btn-outline"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                borderRadius: '8px',
                padding: '0.6rem 1.15rem',
                fontSize: '12px',
                fontWeight: 700
              }}
            >
              <RefreshCw size={15} className={cacheUpdating ? 'spin' : ''} />
              <span>{cacheUpdating ? 'Verifying...' : 'Verify & Refresh Offline Cache'}</span>
            </button>
          </div>

          {cacheMessage && (
            <div style={{ fontSize: '11px', color: '#16a34a', fontWeight: 600, marginBottom: '1rem' }}>
              ✔ {cacheMessage}
            </div>
          )}

          <div style={{ border: '1px solid #bfdbfe', backgroundColor: '#eff6ff', borderRadius: '10px', padding: '0.85rem' }}>
            <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#1e40af', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <HelpCircle size={14} color="#1e40af" />
              <span>PWA Quick Setup Tips for Retail Counters:</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '11px', color: '#1e3a8a', lineHeight: 1.5 }}>
              <li><strong>Windows / Edge / Chrome:</strong> Install for a dedicated full-screen POS window without browser toolbars.</li>
              <li><strong>Offline Counter Resilience:</strong> Counter billing, catalog search, and 80mm receipts continue working if internet drops.</li>
            </ul>
          </div>
        </div>
      )}

      {/* SECTION 3A: CASHIER & STAFF DIRECTORY */}
      {activeSection === 'STAFF_ACCOUNTS' && (
        <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
          <div style={{ marginBottom: '1.15rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
            <h3 className="section-title" style={{ fontSize: '16px', color: '#0284c7', margin: 0 }}>
              Cashier &amp; Staff Accounts Directory
            </h3>
            <p className="subtext" style={{ marginTop: '0.2rem' }}>
              Create cashier or staff logins and manage individual access credentials
            </p>
          </div>

          <div style={{ border: '1px solid #cbd5e1', padding: '1rem', borderRadius: '12px', backgroundColor: '#f8fafc', marginBottom: '1.25rem' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, color: '#0284c7', marginBottom: '0.2rem' }}>
              + Create New Cashier or Employee Account
            </div>
            <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '0.65rem' }}>
              Security Policy: Admins can create Counter Cashiers or Store Staff accounts with encrypted login credentials.
            </div>

            <form onSubmit={handleAddStaff} style={{ display: 'grid', gridTemplateColumns: '1.5fr 1.2fr 1fr auto', gap: '0.65rem', alignItems: 'flex-end' }}>
              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.15rem' }}>Staff Name *:</label>
                <input type="text" placeholder="Enter Full Name (e.g. Bilal Ahmed)" value={newStaffName} onChange={(e) => setNewStaffName(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '11px', outline: 'none' }} required />
              </div>

              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.15rem' }}>Role *:</label>
                <select value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '11px', outline: 'none' }}>
                  <option value="Cashier (POS & Invoicing)">Cashier (POS &amp; Invoicing)</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>

              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.15rem' }}>Phone #:</label>
                <input type="text" placeholder="+92 300 1234567" value={newStaffPhone} onChange={(e) => setNewStaffPhone(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '11px', outline: 'none' }} />
              </div>

              <button type="submit" className="btn btn-primary" style={{ borderRadius: '8px', backgroundColor: '#0284c7', fontSize: '11px', padding: '0.45rem 0.85rem' }}>
                <Plus size={13} /> Add Staff
              </button>
            </form>
          </div>

          <div>
            <div style={{ fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '0.45rem' }}>
              Registered Staff Accounts ({staffAccounts.length})
            </div>

            <div className="table-container">
              <table className="table" style={{ fontSize: '11px' }}>
                <thead>
                  <tr>
                    <th>Employee ID</th>
                    <th>Staff Name</th>
                    <th>Username</th>
                    <th>Phone</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {staffAccounts.map((s, idx) => (
                    <tr key={s.id || idx}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{s.id}</td>
                      <td style={{ fontWeight: 700 }}>{s.name}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: '#0284c7' }}>{s.username || '-'}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{s.phone || '-'}</td>
                      <td><span className="badge badge-otc">{s.role}</span></td>
                      <td><span className="badge badge-success">{s.status || 'Active'}</span></td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <button
                            onClick={() => handleOpenStaffCredentials(s)}
                            title="Manage Credentials & Reset Password"
                            style={{ background: 'none', border: 'none', color: '#0284c7', cursor: 'pointer', padding: '0.2rem' }}
                          >
                            <KeyRound size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteStaff(s.id)}
                            title="Delete Staff Account"
                            style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '0.2rem' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3B: PASSWORD & ROLE SECURITY */}
      {activeSection === 'STAFF_SECURITY' && (
        <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
            <h3 className="section-title" style={{ fontSize: '16px', color: '#0284c7', margin: 0 }}>
              Account Password &amp; Role Access Policy
            </h3>
            <p className="subtext" style={{ marginTop: '0.2rem' }}>
              Update your login password and review role-based permission boundaries across the retail pharmacy
            </p>
          </div>

          <div style={{ border: '1.5px solid #bfdbfe', padding: '1.15rem', borderRadius: '12px', backgroundColor: '#eff6ff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.25rem' }}>
              <KeyRound size={16} color="#0284c7" />
              <span style={{ fontSize: '13px', fontWeight: 800, color: '#0369a1' }}>
                Change My Account Password (SHA-256 Encrypted)
              </span>
            </div>
            <div style={{ fontSize: '11px', color: '#475569', marginBottom: '0.75rem' }}>
              Logged in as: <strong>{user?.name || 'Retail Store Admin'}</strong> ({user?.role || 'Admin'}) • Enter a new password to encrypt and update your credentials.
            </div>

            {pwdMsg.text && (
              <div style={{
                padding: '0.5rem 0.75rem',
                borderRadius: '8px',
                fontSize: '11.5px',
                fontWeight: 600,
                marginBottom: '0.75rem',
                backgroundColor: pwdMsg.type === 'success' ? '#dcfce7' : '#fee2e2',
                color: pwdMsg.type === 'success' ? '#166534' : '#991b1b',
                border: `1px solid ${pwdMsg.type === 'success' ? '#86efac' : '#fca5a5'}`
              }}>
                {pwdMsg.text}
              </div>
            )}

            <form onSubmit={handleChangeMyPassword} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.75rem', alignItems: 'flex-end' }}>
              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>New Password (min 6 chars) *:</label>
                <input
                  type="password"
                  placeholder="Enter new password"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none', backgroundColor: '#ffffff' }}
                  required
                />
              </div>

              <div>
                <label className="subtext" style={{ fontWeight: 600, display: 'block', marginBottom: '0.2rem' }}>Confirm New Password *:</label>
                <input
                  type="password"
                  placeholder="Re-enter new password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', outline: 'none', backgroundColor: '#ffffff' }}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isUpdatingPwd}
                className="btn btn-primary"
                style={{ borderRadius: '8px', backgroundColor: '#0284c7', fontSize: '11.5px', padding: '0.55rem 1rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}
              >
                <CheckCircle size={14} /> {isUpdatingPwd ? 'Encrypting...' : 'Update & Encrypt Password'}
              </button>
            </form>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem' }}>
            <div style={{ border: '1px solid #bbf7d0', backgroundColor: '#f0fdf4', borderRadius: '12px', padding: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '12.5px', fontWeight: 800, color: '#166534', marginBottom: '0.35rem' }}>
                <ShieldCheck size={16} color="#16a34a" /> Retail Admin / Pharmacist
              </div>
              <p style={{ fontSize: '11px', color: '#15803d', margin: 0, lineHeight: 1.5 }}>
                Full access to Dashboard, POS Counter, Stock &amp; Inventory, Customer Khata, Patients &amp; Rx Logs, Narcotics Register, Analytics, Expiry Radar, Suppliers &amp; System Settings.
              </p>
            </div>
            <div style={{ border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', borderRadius: '12px', padding: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '12.5px', fontWeight: 800, color: '#334155', marginBottom: '0.35rem' }}>
                <Users size={16} color="#0284c7" /> Counter Cashier
              </div>
              <p style={{ fontSize: '11px', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                Restricted to operational counter workflows: Dashboard, POS Billing, Stock Lookup, Suppliers, Sales Analytics, and Expiry Radar. Settings &amp; staff controls are locked.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4A: BACKUP & RESTORE SNAPSHOT */}
      {activeSection === 'BACKUP_RESTORE' && (
        <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
          <div style={{ marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
            <h3 className="section-title" style={{ fontSize: '16px', color: '#0284c7', margin: 0 }}>
              System Data Backup &amp; Restore Utility
            </h3>
            <p className="subtext" style={{ marginTop: '0.2rem' }}>
              Export a complete JSON snapshot of your retail pharmacy inventory, invoices, Khata ledgers, and store profile
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            <div style={{ border: '1px solid #cbd5e1', padding: '1.25rem', borderRadius: '12px', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
                <Download size={15} color="#0284c7" /> Export Complete System Backup (JSON)
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '0.85rem' }}>
                Exports all medicines, batches, sales invoices, customer debt khata, suppliers, patients, staff, and store profile into a secure JSON backup file.
              </div>
              <button onClick={handleExportBackup} className="btn btn-primary" style={{ fontSize: '11px', borderRadius: '8px', backgroundColor: '#0284c7', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Download size={13} /> Export Backup (.json)
              </button>
            </div>

            <div style={{ border: '1px solid #cbd5e1', padding: '1.25rem', borderRadius: '12px', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
                <Upload size={15} color="#16a34a" /> Restore Complete System Backup
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '0.85rem' }}>
                Restores a previously exported backup file to recover all store records, inventory, and customer ledgers safely.
              </div>
              <input type="file" accept=".json" onChange={handleRestoreFile} style={{ fontSize: '11px' }} />
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4B: SAMPLE DATA (LOAD / CLEAR) */}
      {activeSection === 'SAMPLE_DATA' && (
        <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
          <div style={{ marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
            <h3 className="section-title" style={{ fontSize: '16px', color: '#0284c7', margin: 0 }}>
              Retail Testing &amp; Sample Data Controls
            </h3>
            <p className="subtext" style={{ marginTop: '0.2rem' }}>
              Load realistic Pakistani retail pharmacy sample data for demonstrations or wipe it cleanly back to an empty store
            </p>
          </div>

          <div style={{ border: '1.5px solid #38bdf8', backgroundColor: '#f0f9ff', borderRadius: '14px', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0369a1', display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.35rem' }}>
                  <Sparkles size={16} color="#0284c7" /> One-Click Sample Dataset Manager
                </div>
                <p style={{ fontSize: '12px', color: '#0c4a6e', margin: '0 0 0.5rem 0', maxWidth: '620px', lineHeight: 1.5 }}>
                  Populates realistic Pakistani retail medicines (Panadol, Augmentin, Risek, Brufen, Xanax, etc.), active &amp; near-expiry batches, customer Khata accounts, patients, and 7-day sales invoices.
                </p>
                <div style={{ fontSize: '11px', fontWeight: 600, color: '#0284c7', display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.4rem' }}>
                  <span>Catalog Status: <strong>{medicines.length} Medicines</strong></span>
                  <span>•</span>
                  <span>Batches: <strong>{batches.length} Lots</strong></span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  onClick={() => {
                    if (window.confirm('📥 LOAD RETAIL SAMPLE DATA:\n\nThis will populate your retail store with sample medicines, batches, customer credit khata, and sample sales.\n\nProceed to load sample data?')) {
                      loadRetailMockData(true);
                    }
                  }}
                  className="btn btn-primary"
                  style={{ backgroundColor: '#0284c7', fontSize: '12px', borderRadius: '9px', padding: '0.55rem 1rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}
                >
                  <Sparkles size={14} /> Load Mock Data
                </button>

                <button
                  onClick={() => {
                    if (window.confirm('🧹 CLEAR ALL MOCK DATA:\n\nThis will wipe all retail medicines, batches, sales invoices, and customer khata, returning your store to a clean slate.\n\nProceed?')) {
                      clearRetailMockData(true);
                    }
                  }}
                  className="btn btn-outline"
                  style={{ backgroundColor: '#ffffff', color: '#dc2626', border: '1px solid #fca5a5', fontSize: '12px', borderRadius: '9px', padding: '0.55rem 1rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}
                >
                  <Trash2 size={14} /> Clear Mock Data
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4C: PURGE & FACTORY RESET */}
      {activeSection === 'DANGER_ZONE' && (
        <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
          <div style={{ marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.65rem' }}>
            <h3 className="section-title" style={{ fontSize: '16px', color: '#dc2626', margin: 0 }}>
              Purge Transactions &amp; Factory Reset
            </h3>
            <p className="subtext" style={{ marginTop: '0.2rem' }}>
              Safely clear test sales while preserving your stock catalog, or wipe all local storage to start fresh
            </p>
          </div>

          <div style={{ border: '1px solid #fecaca', backgroundColor: '#fff5f5', borderRadius: '14px', padding: '1.25rem' }}>
            <div style={{ fontSize: '13px', fontWeight: 800, color: '#991b1b', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.35rem' }}>
              <RefreshCw size={15} color="#dc2626" /> Production Clean-Slate Tools
            </div>
            <p style={{ fontSize: '11.5px', color: '#7f1d1d', margin: '0 0 1rem 0' }}>
              Use these controls when transitioning from testing into live store operation. Actions below cannot be undone unless you have exported a JSON backup first.
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handlePurgeMockDataCleanSlate}
                className="btn btn-outline"
                style={{ backgroundColor: '#dc2626', color: '#ffffff', border: 'none', fontSize: '11.5px', borderRadius: '8px', padding: '0.55rem 1rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Trash2 size={14} /> Purge All Mock Data &amp; Clean Store
              </button>

              <button
                onClick={handlePurgeTransactionsOnly}
                className="btn btn-outline"
                style={{ backgroundColor: '#ffffff', color: '#b91c1c', border: '1px solid #f87171', fontSize: '11px', borderRadius: '8px', padding: '0.45rem 0.85rem', fontWeight: 700 }}
              >
                Purge Test Transactions (Keep Inventory)
              </button>

              <button
                onClick={handleFactoryReset}
                className="btn btn-outline"
                style={{ backgroundColor: '#ffffff', color: '#64748b', border: '1px solid #cbd5e1', fontSize: '11px', borderRadius: '8px', padding: '0.45rem 0.85rem', fontWeight: 700 }}
              >
                Factory Reset (Blank Slate)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAFF CREDENTIAL & PASSWORD MANAGEMENT MODAL */}
      {isCredentialModalOpen && (
        <StaffCredentialModal
          isOpen={isCredentialModalOpen}
          staff={editingStaff}
          onSave={handleSaveStaffCredentials}
          onClose={() => setIsCredentialModalOpen(false)}
        />
      )}

      {/* 80MM THERMAL RECEIPT TEST MODAL */}
      {isTestReceiptOpen && (
        <ThermalPrintModal
          invoice={SAMPLE_TEST_INVOICE}
          onClose={() => setIsTestReceiptOpen(false)}
        />
      )}
    </div>
  );
};

export default SettingsPage;
