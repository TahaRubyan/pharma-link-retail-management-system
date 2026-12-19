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
  const { addAuditLog } = useInventory();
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
    if (typeof addAuditLog === 'function') {
      addAuditLog(
        'Staff Account Created',
        `${newStaff.name} (${newStaff.username})`,
        `Created ${newStaff.role} staff account for retail portal.`,
        'SECURITY',
        user?.name || user?.username || 'Store Admin'
      );
    }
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
    const target = staffAccounts.find((s) => s.id === id);
    if (window.confirm('Delete this staff account?')) {
      setStaffAccounts((prev) => prev.filter((s) => s.id !== id));
      if (typeof addAuditLog === 'function') {
        addAuditLog(
          'Staff Account Deleted',
          target ? `${target.name} (${target.username})` : id,
          `Removed ${target?.role || 'Staff'} login account from system.`,
          'SECURITY',
          user?.name || user?.username || 'Store Admin'
        );
      }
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
      salesReturns: JSON.parse(localStorage.getItem('pharmalink_retail_returns') || '[]'),
      auditLogs: JSON.parse(localStorage.getItem('pharmalink_retail_audit_logs') || '[]'),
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
        if (Array.isArray(imported.salesReturns)) localStorage.setItem('pharmalink_retail_returns', JSON.stringify(imported.salesReturns));
        if (Array.isArray(imported.auditLogs)) localStorage.setItem('pharmalink_retail_audit_logs', JSON.stringify(imported.auditLogs));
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
      localStorage.setItem('pharmalink_retail_returns', JSON.stringify([]));
      localStorage.removeItem('pharmalink_retail_active_shift');
      localStorage.setItem('pharmalink_retail_shift_history', JSON.stringify([]));
      if (typeof addAuditLog === 'function') {
        addAuditLog(
          'Test Transactions Purged',
          'System Production Reset',
          'Cleared test invoices, returns, Khata debts, patient logs, and shift history while preserving stock.',
          'SECURITY',
          user?.name || user?.username || 'Store Admin'
        );
      }
      alert('Test transactions, returns, debts, shift logs, and patient files purged! System is ready for Day 1 production sales.');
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
    <div className="flex flex-col gap-5 font-sans">
      {/* REDESIGNED HORIZONTAL MULTI-OPTION SETTINGS NAVBAR WITH DROPDOWN MENUS */}
      <div
        ref={navbarRef}
        className="relative z-40 bg-white border border-slate-200 rounded-[14px] px-3.5 py-2.5 shadow-xs flex items-center justify-between flex-wrap gap-2.5"
      >
        <div className="flex items-center gap-2 flex-wrap">
          {SETTINGS_NAV_GROUPS.map((group) => {
            const GroupIcon = group.icon;
            const isGroupActive = activeGroup.id === group.id;
            const isDropdownOpen = openDropdown === group.id;

            return (
              <div key={group.id} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDropdown(isDropdownOpen ? null : group.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] border text-xs font-bold cursor-pointer transition-all duration-150 ${
                    isGroupActive
                      ? 'border-sky-600 bg-sky-600 text-white shadow-xs'
                      : isDropdownOpen
                      ? 'border-slate-200 bg-sky-50 text-slate-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-sky-50 hover:border-sky-200'
                  }`}
                >
                  <GroupIcon size={14} className={isGroupActive ? 'text-white' : 'text-sky-600'} />
                  <span>{group.label}</span>
                  <ChevronDown
                    size={14}
                    className={`opacity-85 transition-transform duration-150 ${isDropdownOpen ? 'rotate-180' : 'rotate-0'}`}
                  />
                </button>

                {isDropdownOpen && (
                  <div className="absolute top-[calc(100%+0.4rem)] left-0 min-w-[255px] bg-white border border-slate-300 rounded-xl shadow-xl p-1.5 z-[60] flex flex-col gap-1">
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
                          className={`w-full text-left px-3 py-2 rounded-lg border-0 cursor-pointer transition-colors duration-150 ${
                            isItemActive
                              ? 'bg-sky-100 text-sky-700'
                              : 'bg-transparent text-slate-900 hover:bg-slate-50'
                          }`}
                        >
                          <div className={`text-xs flex items-center justify-between ${isItemActive ? 'font-extrabold' : 'font-bold'}`}>
                            <span>{item.label}</span>
                            {isItemActive && <span className="text-[10px] text-sky-600">●</span>}
                          </div>
                          <div className="text-[10.5px] text-slate-500 mt-0.5">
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
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-700">
          <span>{activeGroup.label}</span>
          <ChevronRight size={12} />
          <span className="text-slate-900">{activeSubItem.label}</span>
        </div>
      </div>

      {/* SECTION 1A: STORE DETAILS & DRUG LICENSE */}
      {activeSection === 'STORE_DETAILS' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="mb-5 border-b border-slate-100 pb-2.5">
            <h3 className="text-base font-extrabold text-sky-600 m-0">
              Retail Pharmacy Store Profile &amp; Drug License
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Configure store name, contact number, address, tax numbers &amp; Drug License Form 20/21 printed on POS receipts
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Store / Pharmacy Trade Name *:</label>
                <input type="text" value={storeName} onChange={(e) => setStoreName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" required />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Contact Phone Number(s) *:</label>
                <input type="text" value={storePhone} onChange={(e) => setStorePhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" required />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Full Business &amp; Store Address *:</label>
              <input type="text" value={storeAddress} onChange={(e) => setStoreAddress(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" required />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">STN Registration # (Optional):</label>
                <input type="text" value={stnReg} onChange={(e) => setStnReg(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">NTN Tax Number (Optional):</label>
                <input type="text" value={ntnTax} onChange={(e) => setNtnTax(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">GSTIN / Tax Reg # (Optional):</label>
                <input type="text" value={gstinTax} onChange={(e) => setGstinTax(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Drug License (Form 20):</label>
                <input type="text" value={dslForm20} onChange={(e) => setDslForm20(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Drug License (Form 21):</label>
                <input type="text" value={dslForm21} onChange={(e) => setDslForm21(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" />
              </div>
            </div>

            <div className="flex items-center gap-3 mt-1.5 flex-wrap">
              <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-brand hover:bg-brand-hover text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer select-none">
                <CheckCircle size={15} /> Save Store Profile
              </button>
              <button type="button" onClick={() => setActiveSection('SIGNATURE')} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer select-none">
                Manage Signature &amp; Stamp →
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 1B: PHARMACIST SIGNATURE & STAMP */}
      {activeSection === 'SIGNATURE' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="mb-5 border-b border-slate-100 pb-2.5">
            <h3 className="text-base font-extrabold text-sky-600 m-0">
              Pharmacist Digital Signature &amp; Official Stamp
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Upload a PNG signature image or configure authorized signatory details printed on statements and PDF reports
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Authorized Signatory Name:</label>
                  <input type="text" value={signatoryName} onChange={(e) => setSignatoryName(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Authorized Designation / Role:</label>
                  <input type="text" value={signatoryRole} onChange={(e) => setSignatoryRole(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors" />
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Upload New PNG Signature Image:</label>
                  <input type="file" accept="image/png, image/jpeg" onChange={handleImageUpload} className="text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border file:border-slate-300 file:text-[11px] file:font-semibold file:bg-white file:text-slate-700 hover:file:bg-slate-100" />
                </div>

                <button type="button" onClick={handleResetSignature} className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 text-[11px] font-semibold transition-colors cursor-pointer select-none">
                  Reset Default PNG
                </button>
              </div>

              {/* SIGNATURE PREVIEW */}
              <div className="mt-3.5 border border-dashed border-slate-300 p-3 rounded-lg bg-white text-center">
                <div className="text-[10px] text-slate-500 mb-1">Signature Preview:</div>
                {signatureImage ? (
                  <img src={signatureImage} alt="Signature Preview" className="h-12 object-contain mx-auto" />
                ) : (
                  <div className="font-[cursive] text-[1.4rem] text-slate-900 font-bold">{signatoryName}</div>
                )}
                <div className="text-[10px] font-bold text-green-600 mt-1">
                  ✔ Automatically rendered on Printable PDF Reports, Stock Exports, and Customer Khata Statements.
                </div>
              </div>
            </div>

            <div>
              <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-brand hover:bg-brand-hover text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer select-none">
                <CheckCircle size={15} /> Save Signature &amp; Signatory
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 2A: 80MM THERMAL PRINTER & FOOTER */}
      {activeSection === 'PRINTER' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="mb-5 border-b border-slate-100 pb-3 flex justify-between items-start flex-wrap gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Printer size={18} className="text-sky-600" />
                <h3 className="text-base font-extrabold text-sky-600 m-0">
                  80mm Thermal Receipt Printer &amp; POS Hardware Selection
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Select your counter receipt printer, test print alignment on 80mm thermal paper, and customize return policy footer notes.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsTestReceiptOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white border border-emerald-500 text-xs font-bold rounded-lg px-3.5 py-2 shadow-xs transition-colors cursor-pointer select-none"
            >
              <Printer size={15} />
              <span>Test Print 80mm Receipt</span>
            </button>
          </div>

          <div className="mb-5">
            <label className="text-xs font-bold block mb-2 text-slate-700">
              Select Active Receipt Printer Type:
            </label>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3.5">
              <div
                onClick={() => handleSelectPrinter('80MM')}
                className={`rounded-xl p-4 cursor-pointer transition-all duration-150 ${
                  printerType === '80MM'
                    ? 'border-2 border-sky-600 bg-sky-50 shadow-sm shadow-sky-600/15'
                    : 'border border-slate-300 bg-white hover:border-sky-300'
                }`}
              >
                <div className="flex justify-between items-center mb-1.5">
                  <span className={`font-extrabold text-[13px] ${printerType === '80MM' ? 'text-sky-600' : 'text-slate-800'}`}>
                    🖨️ 80mm Thermal Receipt Printer
                  </span>
                  {printerType === '80MM' && (
                    <span className="bg-sky-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                      SELECTED
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 mb-2 leading-snug">
                  Standard thermal roll (3-inch). Ideal for high-speed pharmacy POS counter billing &amp; itemized slips.
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700">Default / Recommended</span>
                  <span className="text-[10px] text-sky-600 font-semibold">Hotkey F9</span>
                </div>
              </div>

              <div
                onClick={() => handleSelectPrinter('58MM')}
                className={`rounded-xl p-4 cursor-pointer transition-all duration-150 ${
                  printerType === '58MM'
                    ? 'border-2 border-sky-600 bg-sky-50 shadow-sm shadow-sky-600/15'
                    : 'border border-slate-300 bg-white hover:border-sky-300'
                }`}
              >
                <div className="flex justify-between items-center mb-1.5">
                  <span className={`font-extrabold text-[13px] ${printerType === '58MM' ? 'text-sky-600' : 'text-slate-800'}`}>
                    🧾 58mm Compact Receipt Printer
                  </span>
                  {printerType === '58MM' && (
                    <span className="bg-sky-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                      SELECTED
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 mb-2 leading-snug">
                  Compact 2-inch mini thermal roll. Suitable for small Bluetooth POS terminals and kiosks.
                </div>
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">Compact 2-Inch</span>
                </div>
              </div>

              <div
                onClick={() => handleSelectPrinter('A4')}
                className={`rounded-xl p-4 cursor-pointer transition-all duration-150 ${
                  printerType === 'A4'
                    ? 'border-2 border-sky-600 bg-sky-50 shadow-sm shadow-sky-600/15'
                    : 'border border-slate-300 bg-white hover:border-sky-300'
                }`}
              >
                <div className="flex justify-between items-center mb-1.5">
                  <span className={`font-extrabold text-[13px] ${printerType === 'A4' ? 'text-sky-600' : 'text-slate-800'}`}>
                    📄 A4 Laser / Inkjet Invoice
                  </span>
                  {printerType === 'A4' && (
                    <span className="bg-sky-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                      SELECTED
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 mb-2 leading-snug">
                  Full-page A4 invoice &amp; stock report print format with store details and authorized signature.
                </div>
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600">A4 Format / Hotkey F10</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col gap-3.5">
            <div className="text-xs font-extrabold text-slate-700">
              ⚙️ 80mm POS Print Settings &amp; Store Return Policy
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={autoPrintOnCheckout}
                onChange={(e) => handleToggleAutoPrint(e.target.checked)}
                className="w-4 h-4 accent-sky-600 cursor-pointer"
              />
              <span>Automatically trigger 80mm print spooler on Cash POS checkout</span>
            </label>

            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">
                Custom 80mm Receipt Footer Note (Returns &amp; Exchanges):
              </label>
              <textarea
                value={receiptFooterNote}
                onChange={(e) => setReceiptFooterNote(e.target.value)}
                rows={2}
                placeholder="e.g. * Medicines once sold can be returned/exchanged within 7 days with original receipt. *"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-[11px] text-slate-900 focus:border-sky-600 focus:outline-none transition-colors"
              />
              <div className="flex justify-end mt-1.5">
                <button
                  type="button"
                  onClick={handleSaveFooterNote}
                  className="inline-flex items-center justify-center px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 text-slate-900 border border-slate-200 text-[11px] font-semibold transition-colors cursor-pointer select-none"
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
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="mb-5 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Laptop size={18} className="text-sky-600" />
              <h3 className="text-base font-extrabold text-sky-600 m-0">
                Progressive Web App (PWA) &amp; Offline Desktop Engine
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Install the Retail Medical Store POS onto Windows, macOS, or Android as a standalone desktop app that works offline.
            </p>
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3.5 mb-5">
            <div className="border border-slate-200 rounded-[10px] p-3.5 bg-slate-50">
              <div className="text-[10.5px] text-slate-500 font-semibold">APPLICATION RUNTIME</div>
              <div className={`text-[13px] font-extrabold mt-1 flex items-center gap-1.5 ${isInstalled ? 'text-green-600' : 'text-sky-600'}`}>
                {isInstalled ? (
                  <>
                    <CheckCircle2 size={15} className="text-green-600" />
                    <span>Standalone Desktop App</span>
                  </>
                ) : (
                  <>
                    <Laptop size={15} className="text-sky-600" />
                    <span>Web Browser Window</span>
                  </>
                )}
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                {isInstalled ? 'Running natively without browser URL bar' : 'Installable via Chrome/Edge address bar'}
              </div>
            </div>

            <div className="border border-slate-200 rounded-[10px] p-3.5 bg-slate-50">
              <div className="text-[10.5px] text-slate-500 font-semibold">OFFLINE SERVICE WORKER CACHE</div>
              <div className={`text-[13px] font-extrabold mt-1 flex items-center gap-1.5 ${swRegistered ? 'text-green-600' : 'text-amber-600'}`}>
                <CheckCircle2 size={15} className={swRegistered ? 'text-green-600' : 'text-amber-600'} />
                <span>{swRegistered ? 'Active & Ready for Offline POS' : 'Registering Service Worker...'}</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                Caches app shell, fonts, and assets for zero-delay counter checkout
              </div>
            </div>
          </div>

          <div className="flex gap-3 flex-wrap mb-5">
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
              className="inline-flex items-center justify-center gap-1.5 bg-brand hover:bg-brand-hover text-white rounded-lg px-4.5 py-2.5 text-xs font-bold shadow-xs transition-colors cursor-pointer select-none"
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
              className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 rounded-lg px-4.5 py-2.5 text-xs font-bold transition-colors cursor-pointer select-none disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <RefreshCw size={15} className={cacheUpdating ? 'animate-spin' : ''} />
              <span>{cacheUpdating ? 'Verifying...' : 'Verify & Refresh Offline Cache'}</span>
            </button>
          </div>

          {cacheMessage && (
            <div className="text-[11px] text-green-600 font-semibold mb-4">
              ✔ {cacheMessage}
            </div>
          )}

          <div className="border border-blue-200 bg-blue-50 rounded-[10px] p-3.5">
            <div className="text-[11.5px] font-extrabold text-blue-800 mb-1.5 flex items-center gap-1.5">
              <HelpCircle size={14} className="text-blue-800" />
              <span>PWA Quick Setup Tips for Retail Counters:</span>
            </div>
            <ul className="m-0 pl-5 list-disc text-[11px] text-blue-900 leading-relaxed space-y-0.5">
              <li><strong>Windows / Edge / Chrome:</strong> Install for a dedicated full-screen POS window without browser toolbars.</li>
              <li><strong>Offline Counter Resilience:</strong> Counter billing, catalog search, and 80mm receipts continue working if internet drops.</li>
            </ul>
          </div>
        </div>
      )}

      {/* SECTION 3A: CASHIER & STAFF DIRECTORY */}
      {activeSection === 'STAFF_ACCOUNTS' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="mb-4 border-b border-slate-100 pb-2.5">
            <h3 className="text-base font-extrabold text-sky-600 m-0">
              Cashier &amp; Staff Accounts Directory
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Create cashier or staff logins and manage individual access credentials
            </p>
          </div>

          <div className="border border-slate-300 p-4 rounded-xl bg-slate-50 mb-5">
            <div className="text-xs font-extrabold text-sky-600 mb-1">
              + Create New Cashier or Employee Account
            </div>
            <div className="text-[10px] text-slate-500 mb-2.5">
              Security Policy: Admins can create Counter Cashiers or Store Staff accounts with encrypted login credentials.
            </div>

            <form onSubmit={handleAddStaff} className="grid grid-cols-1 md:grid-cols-[1.5fr_1.2fr_1fr_auto] gap-2.5 items-end">
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-0.5">Staff Name *:</label>
                <input type="text" placeholder="Enter Full Name (e.g. Bilal Ahmed)" value={newStaffName} onChange={(e) => setNewStaffName(e.target.value)} className="w-full p-2 rounded-lg border border-slate-300 bg-white text-[11px] text-slate-900 focus:border-sky-600 focus:outline-none transition-colors" required />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-0.5">Role *:</label>
                <select value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value)} className="w-full p-2 rounded-lg border border-slate-300 bg-white text-[11px] text-slate-900 focus:border-sky-600 focus:outline-none transition-colors">
                  <option value="Cashier (POS & Invoicing)">Cashier (POS &amp; Invoicing)</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-0.5">Phone #:</label>
                <input type="text" placeholder="+92 300 1234567" value={newStaffPhone} onChange={(e) => setNewStaffPhone(e.target.value)} className="w-full p-2 rounded-lg border border-slate-300 bg-white text-[11px] text-slate-900 focus:border-sky-600 focus:outline-none transition-colors" />
              </div>

              <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-[11px] font-semibold px-3.5 py-2 shadow-xs transition-colors cursor-pointer select-none">
                <Plus size={13} /> Add Staff
              </button>
            </form>
          </div>

          <div>
            <div className="text-xs font-extrabold text-slate-700 mb-2">
              Registered Staff Accounts ({staffAccounts.length})
            </div>

            <div className="w-full overflow-x-auto border border-slate-200 rounded-2xl bg-white">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr>
                    <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Employee ID</th>
                    <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Staff Name</th>
                    <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Username</th>
                    <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Phone</th>
                    <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Role</th>
                    <th className="bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Status</th>
                    <th className="text-center bg-slate-50 text-slate-600 font-bold px-4 py-3 border-b border-slate-200 text-[11px] uppercase tracking-wider">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {staffAccounts.map((s, idx) => (
                    <tr key={s.id || idx} className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3.5 text-slate-900 font-mono font-bold">{s.id}</td>
                      <td className="px-4 py-3.5 text-slate-900 font-bold">{s.name}</td>
                      <td className="px-4 py-3.5 font-mono text-sky-600">{s.username || '-'}</td>
                      <td className="px-4 py-3.5 text-slate-900 font-mono">{s.phone || '-'}</td>
                      <td className="px-4 py-3.5"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">{s.role}</span></td>
                      <td className="px-4 py-3.5"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700">{s.status || 'Active'}</span></td>
                      <td className="px-4 py-3.5 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenStaffCredentials(s)}
                            title="Manage Credentials & Reset Password"
                            className="bg-transparent border-0 text-sky-600 hover:bg-sky-50 hover:text-sky-700 cursor-pointer p-1 rounded-md transition-colors"
                          >
                            <KeyRound size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteStaff(s.id)}
                            title="Delete Staff Account"
                            className="bg-transparent border-0 text-red-600 hover:bg-red-50 hover:text-red-700 cursor-pointer p-1 rounded-md transition-colors"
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
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col gap-5">
          <div className="border-b border-slate-100 pb-2.5">
            <h3 className="text-base font-extrabold text-sky-600 m-0">
              Account Password &amp; Role Access Policy
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Update your login password and review role-based permission boundaries across the retail pharmacy
            </p>
          </div>

          <div className="border-[1.5px] border-blue-200 p-[1.15rem] rounded-xl bg-blue-50">
            <div className="flex items-center gap-1.5 mb-1">
              <KeyRound size={16} className="text-sky-600" />
              <span className="text-[13px] font-extrabold text-sky-700">
                Change My Account Password (SHA-256 Encrypted)
              </span>
            </div>
            <div className="text-[11px] text-slate-600 mb-3">
              Logged in as: <strong>{user?.name || 'Retail Store Admin'}</strong> ({user?.role || 'Admin'}) • Enter a new password to encrypt and update your credentials.
            </div>

            {pwdMsg.text && (
              <div
                className={`px-3 py-2 rounded-lg text-[11.5px] font-semibold mb-3 border ${
                  pwdMsg.type === 'success'
                    ? 'bg-green-100 text-green-800 border-green-300'
                    : 'bg-red-100 text-red-800 border-red-300'
                }`}
              >
                {pwdMsg.text}
              </div>
            )}

            <form onSubmit={handleChangeMyPassword} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">New Password (min 6 chars) *:</label>
                <input
                  type="password"
                  placeholder="Enter new password"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Confirm New Password *:</label>
                <input
                  type="password"
                  placeholder="Re-enter new password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-sky-600 focus:outline-none transition-colors"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isUpdatingPwd}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-[11.5px] px-4 py-2 font-bold shadow-xs transition-colors cursor-pointer select-none disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <CheckCircle size={14} /> {isUpdatingPwd ? 'Encrypting...' : 'Update & Encrypt Password'}
              </button>
            </form>
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3.5">
            <div className="border border-green-200 bg-green-50 rounded-xl p-4">
              <div className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-green-800 mb-1.5">
                <ShieldCheck size={16} className="text-green-600" /> Retail Admin / Pharmacist
              </div>
              <p className="text-[11px] text-green-700 m-0 leading-relaxed">
                Full access to Dashboard, POS Counter, Stock &amp; Inventory, Customer Khata, Patients &amp; Rx Logs, Narcotics Register, Analytics, Expiry Radar, Suppliers &amp; System Settings.
              </p>
            </div>
            <div className="border border-slate-300 bg-slate-50 rounded-xl p-4">
              <div className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-slate-700 mb-1.5">
                <Users size={16} className="text-sky-600" /> Counter Cashier
              </div>
              <p className="text-[11px] text-slate-600 m-0 leading-relaxed">
                Restricted to operational counter workflows: Dashboard, POS Billing, Stock Lookup, Suppliers, Sales Analytics, and Expiry Radar. Settings &amp; staff controls are locked.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4A: BACKUP & RESTORE SNAPSHOT */}
      {activeSection === 'BACKUP_RESTORE' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="mb-5 border-b border-slate-100 pb-2.5">
            <h3 className="text-base font-extrabold text-sky-600 m-0">
              System Data Backup &amp; Restore Utility
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Export a complete JSON snapshot of your retail pharmacy inventory, invoices, Khata ledgers, and store profile
            </p>
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
            <div className="border border-slate-300 p-5 rounded-xl bg-slate-50">
              <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 mb-1.5">
                <Download size={15} className="text-sky-600" /> Export Complete System Backup (JSON)
              </div>
              <div className="text-[11px] text-slate-500 mb-3.5">
                Exports all medicines, batches, sales invoices, customer debt khata, suppliers, patients, staff, and store profile into a secure JSON backup file.
              </div>
              <button onClick={handleExportBackup} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-[11px] font-semibold rounded-lg bg-brand hover:bg-brand-hover text-white shadow-xs transition-colors cursor-pointer select-none">
                <Download size={13} /> Export Backup (.json)
              </button>
            </div>

            <div className="border border-slate-300 p-5 rounded-xl bg-slate-50">
              <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 mb-1.5">
                <Upload size={15} className="text-green-600" /> Restore Complete System Backup
              </div>
              <div className="text-[11px] text-slate-500 mb-3.5">
                Restores a previously exported backup file to recover all store records, inventory, and customer ledgers safely.
              </div>
              <input type="file" accept=".json" onChange={handleRestoreFile} className="text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border file:border-slate-300 file:text-[11px] file:font-semibold file:bg-white file:text-slate-700 hover:file:bg-slate-100" />
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4B: SAMPLE DATA (LOAD / CLEAR) */}
      {activeSection === 'SAMPLE_DATA' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="mb-5 border-b border-slate-100 pb-2.5">
            <h3 className="text-base font-extrabold text-sky-600 m-0">
              Retail Testing &amp; Sample Data Controls
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Load realistic Pakistani retail pharmacy sample data for demonstrations or wipe it cleanly back to an empty store
            </p>
          </div>

          <div className="border-[1.5px] border-sky-400 bg-sky-50 rounded-[14px] p-5">
            <div className="flex justify-between items-start flex-wrap gap-4">
              <div>
                <div className="text-[13.5px] font-extrabold text-sky-700 flex items-center gap-2 mb-1.5">
                  <Sparkles size={16} className="text-sky-600" /> One-Click Sample Dataset Manager
                </div>
                <p className="text-xs text-sky-900 m-0 mb-2 max-w-[620px] leading-relaxed">
                  Populates realistic Pakistani retail medicines (Panadol, Augmentin, Risek, Brufen, Xanax, etc.), active &amp; near-expiry batches, customer Khata accounts, patients, and 7-day sales invoices.
                </p>
                <div className="text-[11px] font-semibold text-sky-600 flex items-center gap-3 mt-1.5">
                  <span>Catalog Status: <strong>{medicines.length} Medicines</strong></span>
                  <span>•</span>
                  <span>Batches: <strong>{batches.length} Lots</strong></span>
                </div>
              </div>

              <div className="flex gap-2.5 flex-wrap items-center">
                <button
                  onClick={() => {
                    if (window.confirm('📥 LOAD RETAIL SAMPLE DATA:\n\nThis will populate your retail store with sample medicines, batches, customer credit khata, and sample sales.\n\nProceed to load sample data?')) {
                      loadRetailMockData(true);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 bg-brand hover:bg-brand-hover text-white text-xs rounded-[9px] px-4 py-2 font-bold shadow-xs transition-colors cursor-pointer select-none"
                >
                  <Sparkles size={14} /> Load Mock Data
                </button>

                <button
                  onClick={() => {
                    if (window.confirm('🧹 CLEAR ALL MOCK DATA:\n\nThis will wipe all retail medicines, batches, sales invoices, and customer khata, returning your store to a clean slate.\n\nProceed?')) {
                      clearRetailMockData(true);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-red-50 text-red-600 border border-red-300 text-xs rounded-[9px] px-4 py-2 font-bold transition-colors cursor-pointer select-none"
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
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="mb-5 border-b border-slate-100 pb-2.5">
            <h3 className="text-base font-extrabold text-red-600 m-0">
              Purge Transactions &amp; Factory Reset
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Safely clear test sales while preserving your stock catalog, or wipe all local storage to start fresh
            </p>
          </div>

          <div className="border border-red-200 bg-red-50/70 rounded-[14px] p-5">
            <div className="text-[13px] font-extrabold text-red-800 flex items-center gap-1.5 mb-1.5">
              <RefreshCw size={15} className="text-red-600" /> Production Clean-Slate Tools
            </div>
            <p className="text-[11.5px] text-red-900 m-0 mb-4">
              Use these controls when transitioning from testing into live store operation. Actions below cannot be undone unless you have exported a JSON backup first.
            </p>

            <div className="flex gap-3 flex-wrap">
              <button
                type="button"
                onClick={handlePurgeMockDataCleanSlate}
                className="inline-flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-700 text-white border-0 text-[11.5px] rounded-lg px-4 py-2 font-extrabold shadow-xs transition-colors cursor-pointer select-none"
              >
                <Trash2 size={14} /> Purge All Mock Data &amp; Clean Store
              </button>

              <button
                onClick={handlePurgeTransactionsOnly}
                className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-red-50 text-red-700 border border-red-400 text-[11px] rounded-lg px-3.5 py-2 font-bold transition-colors cursor-pointer select-none"
              >
                Purge Test Transactions (Keep Inventory)
              </button>

              <button
                onClick={handleFactoryReset}
                className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-100 text-slate-500 border border-slate-300 text-[11px] rounded-lg px-3.5 py-2 font-bold transition-colors cursor-pointer select-none"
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
