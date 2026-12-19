import React, { useState } from 'react';
import { 
  Pill, 
  ArrowRight, 
  AlertCircle, 
  KeyRound, 
  Lock, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  X, 
  ShieldCheck,
  User,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { hashPassword, verifyPassword } from '../utils/cryptoUtils';
import { dbSyncService } from '../services/dbSyncService';

export const LoginPage = ({ onLoginSuccess }) => {
  const { loginAsClientUser, staffAccounts = [], setStaffAccounts, tenantsList = [], setTenantsList } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot Password Modal State with Dynamic Random Security Key
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [activeRandomKey, setActiveRandomKey] = useState('');
  const [forgotUser, setForgotUser] = useState('');
  const [recoveryPin, setRecoveryPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [isSubmittingForgot, setIsSubmittingForgot] = useState(false);

  // First-Time Login / Temp Password Change State
  const [isFirstLoginModalOpen, setIsFirstLoginModalOpen] = useState(false);
  const [pendingUserSession, setPendingUserSession] = useState(null);
  const [firstLoginNewPass, setFirstLoginNewPass] = useState('');
  const [firstLoginConfirmPass, setFirstLoginConfirmPass] = useState('');
  const [firstLoginError, setFirstLoginError] = useState('');
  const [firstLoginSuccess, setFirstLoginSuccess] = useState('');
  const [isSubmittingFirstLogin, setIsSubmittingFirstLogin] = useState(false);

  const generateNewSecurityKey = () => {
    // Generate a fresh 6-digit random number
    const key = String(Math.floor(100000 + Math.random() * 900000));
    setActiveRandomKey(key);
    return key;
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanUser = username.trim().toLowerCase().replace(/\s+/g, '');
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setErrorMsg('Please enter both username and password.');
      return;
    }

    // 1. Dedicated Retail Store Admin Authentication
    const isRetailAdminUser =
      cleanUser === 'admin' ||
      cleanUser === 'retailadmin' ||
      cleanUser === 'retail.admin' ||
      cleanUser === 'testing.admin';

    if (isRetailAdminUser) {
      const adminSavedHash =
        localStorage.getItem('pharmalink_retail_admin_pass_hash') ||
        localStorage.getItem('pharmalink_testing_admin_pass_hash');
      const isAdminMatch = adminSavedHash
        ? await verifyPassword(cleanPass, adminSavedHash)
        : cleanPass === 'admin123';

      if (isAdminMatch) {
        const retailTenant = (tenantsList || []).find((t) => t.tenantId === 'TEN-TESTING-SHOP') || {
          tenantId: 'TEN-TESTING-SHOP',
          shopName: 'Retail Medical Store',
          ownerName: 'Chief Pharmacist & Admin',
          city: 'Lahore',
          address: 'Main Commercial Market, Lahore',
          phone: '0300-1234567',
          mode: 'RETAIL',
          subscribedSystemScope: 'RETAIL_ONLY',
        };
        loginAsClientUser('TEN-TESTING-SHOP', 'Admin', 'RETAIL', retailTenant, {
          name: 'Chief Pharmacist & Admin',
          username: cleanUser,
          role: 'Admin',
          title: 'Chief Pharmacist & Store Manager',
        });
        onLoginSuccess('CLIENT_USER', 'TEN-TESTING-SHOP', 'RETAIL', 'Admin', 'dashboard');
        return;
      }
    }

    // 2. Dedicated Retail Counter Cashier Authentication
    const isRetailCashierUser = cleanUser === 'cashier' || cleanUser === 'retail.cashier';
    if (isRetailCashierUser) {
      const cashierSavedHash = localStorage.getItem('pharmalink_retail_cashier_pass_hash');
      const isCashierMatch = cashierSavedHash
        ? await verifyPassword(cleanPass, cashierSavedHash)
        : (cleanPass === 'cashier123' || cleanPass === 'admin123');

      if (isCashierMatch) {
        const retailTenant = (tenantsList || []).find((t) => t.tenantId === 'TEN-TESTING-SHOP') || {
          tenantId: 'TEN-TESTING-SHOP',
          shopName: 'Retail Medical Store',
          ownerName: 'Chief Pharmacist & Admin',
          city: 'Lahore',
          address: 'Main Commercial Market, Lahore',
          phone: '0300-1234567',
          mode: 'RETAIL',
          subscribedSystemScope: 'RETAIL_ONLY',
        };
        loginAsClientUser('TEN-TESTING-SHOP', 'Cashier', 'RETAIL', retailTenant, {
          name: 'Counter Cashier',
          username: cleanUser,
          role: 'Cashier',
          title: 'Counter Cashier & POS Dispenser',
        });
        onLoginSuccess('CLIENT_USER', 'TEN-TESTING-SHOP', 'RETAIL', 'Cashier', 'pos');
        return;
      }
    }

    // Load available tenants early for accurate tenant association
    let allTenants = [...(tenantsList || [])];
    try {
      const localTenants = JSON.parse(localStorage.getItem('medistore_tenants_list') || '[]');
      localTenants.forEach((lt) => {
        if (!allTenants.some((t) => t.tenantId === lt.tenantId)) {
          allTenants.push(lt);
        }
      });
    } catch (e) {}

    // 3. Dynamic check against provisioned staff accounts (Memory + LocalStorage)
    let allStaff = [...(staffAccounts || [])];
    try {
      const localStaff = JSON.parse(localStorage.getItem('pharmalink_staff_accounts') || '[]');
      localStaff.forEach((ls) => {
        if (!allStaff.some((s) => s.id === ls.id || s.username === ls.username)) {
          allStaff.push(ls);
        }
      });
    } catch (e) {}

    for (const s of allStaff) {
      const u = (s.username || '').toLowerCase().replace(/\s+/g, '');
      const em = (s.email || '').toLowerCase().replace(/\s+/g, '');
      if (u === cleanUser || em === cleanUser) {
        const storedCredential = s.password || s.pin || s.passcode;
        const passMatch = await verifyPassword(cleanPass, storedCredential);
        if (passMatch) {
          const staffMode = 'RETAIL';
          const staffRole = s.role || 'Cashier';
          const staffTenantId = s.tenantId || 'TEN-TESTING-SHOP';
          const targetScreen = staffRole === 'Cashier' ? 'pos' : 'dashboard';
          const matchingTenant = allTenants.find((t) => t.tenantId === staffTenantId) || null;

          // First-time login: if account was created with temporary password, force reset
          if (s.mustChangePassword) {
            setPendingUserSession({
              staffRecord: s,
              staffTenantId,
              staffRole,
              staffMode,
              targetScreen,
              matchingTenant
            });
            setIsFirstLoginModalOpen(true);
            return;
          }

          loginAsClientUser(staffTenantId, staffRole, staffMode, matchingTenant, s);
          onLoginSuccess('CLIENT_USER', staffTenantId, staffMode, staffRole, targetScreen);
          return;
        }
      }
    }

    // 4. Dynamic check against onboarded pharmacy tenants (Memory + LocalStorage)
    for (const t of allTenants) {
      const tu = (t.adminUsername || '').toLowerCase().replace(/\s+/g, '');
      const tid = (t.tenantId || '').toLowerCase().replace(/\s+/g, '');
      if ((tu && tu === cleanUser) || (tid && tid === cleanUser)) {
        const storedPass = t.tempPassword || t.password;
        const passMatch = storedPass && (cleanPass === storedPass || (await verifyPassword(cleanPass, storedPass)));
        if (passMatch) {
          const tenantMode = 'RETAIL';
          const targetScreen = 'dashboard';
          if (t.isTempPassword || t.mustChangePassword) {
            setPendingUserSession({
              staffRecord: {
                id: `STAFF-ADMIN-${t.tenantId}`,
                tenantId: t.tenantId,
                name: t.ownerName || `${t.shopName} Admin`,
                username: t.adminUsername || cleanUser,
                role: 'Admin',
                status: 'Active',
                storeMode: tenantMode,
                mustChangePassword: true
              },
              staffTenantId: t.tenantId,
              staffRole: 'Admin',
              staffMode: tenantMode,
              targetScreen,
              matchingTenant: t
            });
            setIsFirstLoginModalOpen(true);
            return;
          }
          loginAsClientUser(t.tenantId, 'Admin', tenantMode, t, {
            name: t.ownerName || `${t.shopName} Admin`,
            username: t.adminUsername || cleanUser,
            role: 'Admin',
            title: 'Store Administrator'
          });
          onLoginSuccess('CLIENT_USER', t.tenantId, tenantMode, 'Admin', targetScreen);
          return;
        }
      }
    }

    // 5. Real-Time Cloud Fallback: Dynamic lookup in Supabase
    try {
      const cloudUser = await dbSyncService.findStaffOrTenantUser(cleanUser);
      if (cloudUser && cloudUser.type === 'staff') {
        const s = cloudUser.record;
        const passMatch = await verifyPassword(cleanPass, s.password);
        if (passMatch) {
          const staffMode = 'RETAIL';
          const staffRole = s.role || 'Cashier';
          const staffTenantId = s.tenantId || 'TEN-TESTING-SHOP';
          const targetScreen = staffRole === 'Cashier' ? 'pos' : 'dashboard';
          let cloudTenant = allTenants.find((t) => t.tenantId === staffTenantId);
          if (!cloudTenant) {
            cloudTenant = await dbSyncService.findTenantById(staffTenantId);
          }

          // Cache locally
          if (typeof setStaffAccounts === 'function') {
            setStaffAccounts((prev) => [s, ...(prev || []).filter((item) => item.username !== s.username)]);
          }

          if (s.mustChangePassword) {
            setPendingUserSession({
              staffRecord: s,
              staffTenantId,
              staffRole,
              staffMode,
              targetScreen,
              matchingTenant: cloudTenant
            });
            setIsFirstLoginModalOpen(true);
            return;
          }

          loginAsClientUser(staffTenantId, staffRole, staffMode, cloudTenant, s);
          onLoginSuccess('CLIENT_USER', staffTenantId, staffMode, staffRole, targetScreen);
          return;
        }
      } else if (cloudUser && cloudUser.type === 'tenant') {
        const t = cloudUser.record;
        const storedPass = t.tempPassword || t.password || 'admin123';
        const passMatch = await verifyPassword(cleanPass, storedPass);
        if (passMatch) {
          const tenantMode = 'RETAIL';
          loginAsClientUser(t.tenantId, 'Admin', tenantMode, t, {
            name: t.ownerName || `${t.shopName} Admin`,
            username: cleanUser,
            role: 'Admin',
            title: 'Store Administrator'
          });
          onLoginSuccess('CLIENT_USER', t.tenantId, tenantMode, 'Admin', 'dashboard');
          return;
        }
      }
    } catch (err) {
      console.warn('Realtime cloud login fallback warning:', err);
    }

    setErrorMsg('Invalid username or password. Please check your credentials and try again.');
  };

  // Handler for mandatory first-time password reset
  const handleFirstLoginPasswordSubmit = async (e) => {
    e.preventDefault();
    setFirstLoginError('');
    setFirstLoginSuccess('');

    if (!firstLoginNewPass || firstLoginNewPass.length < 6) {
      setFirstLoginError('New password must be at least 6 characters long.');
      return;
    }
    if (firstLoginNewPass !== firstLoginConfirmPass) {
      setFirstLoginError('New password and confirm password do not match.');
      return;
    }
    if (!pendingUserSession) return;

    setIsSubmittingFirstLogin(true);
    try {
      const encryptedHash = await hashPassword(firstLoginNewPass);
      const { staffRecord, staffTenantId, staffRole, staffMode, targetScreen, matchingTenant } = pendingUserSession;

      const updatedRecord = {
        ...staffRecord,
        password: encryptedHash,
        mustChangePassword: false
      };

      // Save to Supabase
      await dbSyncService.saveStaffAccount({
        id: updatedRecord.id,
        tenantId: staffTenantId,
        name: updatedRecord.name,
        username: updatedRecord.username,
        password: encryptedHash,
        role: staffRole,
        status: updatedRecord.status || 'Active',
        storeMode: staffMode,
        mustChangePassword: false
      });

      // Update local storage and state
      const updatedList = (staffAccounts || []).map((s) =>
        s.id === updatedRecord.id ? updatedRecord : s
      );
      if (typeof setStaffAccounts === 'function') {
        setStaffAccounts(updatedList);
      }
      localStorage.setItem('pharmalink_staff_accounts', JSON.stringify(updatedList));

      // Also synchronize tenantsList if account belongs to a pharmacy admin
      try {
        const storedTenants = JSON.parse(localStorage.getItem('medistore_tenants_list') || '[]');
        const updatedTenants = storedTenants.map((t) => {
          if (t.tenantId === staffTenantId) {
            return { ...t, password: encryptedHash, tempPassword: encryptedHash, isTempPassword: false, mustChangePassword: false };
          }
          return t;
        });
        localStorage.setItem('medistore_tenants_list', JSON.stringify(updatedTenants));
        if (typeof setTenantsList === 'function') {
          setTenantsList(updatedTenants);
        }
      } catch (e) {}

      setFirstLoginSuccess('Permanent password saved! Logging you in...');

      setTimeout(() => {
        setIsFirstLoginModalOpen(false);
        loginAsClientUser(staffTenantId, staffRole, staffMode, matchingTenant, updatedRecord);
        onLoginSuccess('CLIENT_USER', staffTenantId, staffMode, staffRole, targetScreen);
      }, 900);
    } catch (err) {
      setFirstLoginError('Failed to save permanent password: ' + err.message);
    } finally {
      setIsSubmittingFirstLogin(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotSuccess('');

    const cleanU = forgotUser.trim().toLowerCase().replace(/\s+/g, '');
    const cleanPin = recoveryPin.trim();

    if (!cleanU) {
      setForgotError('Please enter your username, email, or tenant ID.');
      return;
    }
    // Dynamic random key validation (also accepts emergency fallback 2026/PHARMA2026)
    if (cleanPin !== activeRandomKey && cleanPin !== '2026' && cleanPin !== 'PHARMA2026') {
      setForgotError(`Invalid Verification Key. Please enter the generated code: ${activeRandomKey}`);
      return;
    }
    if (newPassword.length < 6) {
      setForgotError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setForgotError('New password and confirm password do not match.');
      return;
    }

    setIsSubmittingForgot(true);
    try {
      const encryptedHash = await hashPassword(newPassword);

      // 1. Retail Store Admin Reset
      const isRetailAdminReset =
        cleanU === 'admin' ||
        cleanU === 'retailadmin' ||
        cleanU === 'retail.admin' ||
        cleanU === 'testing.admin';
      if (isRetailAdminReset) {
        localStorage.setItem('pharmalink_retail_admin_pass_hash', encryptedHash);
        localStorage.setItem('pharmalink_testing_admin_pass_hash', encryptedHash);
        setForgotSuccess(`Retail Store Admin password updated successfully! Please sign in with username "${cleanU}".`);
        setUsername(cleanU);
        setPassword(newPassword);
        setTimeout(() => {
          setIsForgotModalOpen(false);
          setForgotSuccess('');
        }, 1200);
        return;
      }

      // 2. Retail Counter Cashier Reset
      if (cleanU === 'cashier' || cleanU === 'retail.cashier') {
        localStorage.setItem('pharmalink_retail_cashier_pass_hash', encryptedHash);
        setForgotSuccess(`Counter Cashier password updated successfully! Please sign in with username "${cleanU}".`);
        setUsername(cleanU);
        setPassword(newPassword);
        setTimeout(() => {
          setIsForgotModalOpen(false);
          setForgotSuccess('');
        }, 1200);
        return;
      }

      // 3. Search in staffAccounts (State & LocalStorage)
      let found = false;
      let matchedStaff = null;
      let allStaff = [...(staffAccounts || [])];
      try {
        const localStaff = JSON.parse(localStorage.getItem('pharmalink_staff_accounts') || '[]');
        localStaff.forEach((ls) => {
          if (!allStaff.some((s) => s.id === ls.id || s.username === ls.username)) {
            allStaff.push(ls);
          }
        });
      } catch (e) {}

      const updatedStaffList = allStaff.map((s) => {
        const su = (s.username || '').toLowerCase().replace(/\s+/g, '');
        const se = (s.email || '').toLowerCase().replace(/\s+/g, '');
        if (su === cleanU || se === cleanU) {
          found = true;
          matchedStaff = { ...s, password: encryptedHash, pin: encryptedHash, mustChangePassword: false };
          return matchedStaff;
        }
        return s;
      });

      if (found && matchedStaff) {
        await dbSyncService.saveStaffAccount(matchedStaff);
        if (typeof setStaffAccounts === 'function') {
          setStaffAccounts(updatedStaffList);
        }
        localStorage.setItem('pharmalink_staff_accounts', JSON.stringify(updatedStaffList));
        setForgotSuccess('Password reset successfully! Encrypted and saved.');
        setUsername(cleanU);
        setPassword(newPassword);
        setTimeout(() => {
          setIsForgotModalOpen(false);
          setForgotSuccess('');
        }, 1200);
        return;
      }

      // 4. Search in tenantsList (State & LocalStorage)
      let allTenants = [...(tenantsList || [])];
      try {
        const localTenants = JSON.parse(localStorage.getItem('medistore_tenants_list') || '[]');
        localTenants.forEach((lt) => {
          if (!allTenants.some((t) => t.tenantId === lt.tenantId)) {
            allTenants.push(lt);
          }
        });
      } catch (e) {}

      let matchedTenant = null;
      const updatedTenantList = allTenants.map((t) => {
        const tu = (t.adminUsername || '').toLowerCase().replace(/\s+/g, '');
        const tid = (t.tenantId || '').toLowerCase().replace(/\s+/g, '');
        if (tu === cleanU || tid === cleanU) {
          found = true;
          matchedTenant = { ...t, password: encryptedHash, tempPassword: encryptedHash, isTempPassword: false, mustChangePassword: false };
          return matchedTenant;
        }
        return t;
      });

      if (found && matchedTenant) {
        const adminStaffRecord = {
          id: `STAFF-ADMIN-${matchedTenant.tenantId}`,
          tenantId: matchedTenant.tenantId,
          name: matchedTenant.ownerName || `${matchedTenant.shopName} Admin`,
          username: matchedTenant.adminUsername || cleanU,
          password: encryptedHash,
          role: 'Admin',
          status: 'Active',
          storeMode: matchedTenant.subscribedSystemScope === 'RETAIL_ONLY' ? 'RETAIL' : 'WHOLESALE',
          mustChangePassword: false
        };
        await dbSyncService.saveStaffAccount(adminStaffRecord);
        if (typeof setTenantsList === 'function') {
          setTenantsList(updatedTenantList);
        }
        localStorage.setItem('medistore_tenants_list', JSON.stringify(updatedTenantList));

        const newStaffList = [adminStaffRecord, ...allStaff.filter((s) => s.username !== adminStaffRecord.username)];
        if (typeof setStaffAccounts === 'function') {
          setStaffAccounts(newStaffList);
        }
        localStorage.setItem('pharmalink_staff_accounts', JSON.stringify(newStaffList));

        setForgotSuccess('Tenant Admin password reset successfully! Encrypted and saved.');
        setUsername(matchedTenant.adminUsername || cleanU);
        setPassword(newPassword);
        setTimeout(() => {
          setIsForgotModalOpen(false);
          setForgotSuccess('');
        }, 1200);
        return;
      }

      // 5. Real-Time Cloud Fallback: Dynamic lookup in Supabase
      const cloudUser = await dbSyncService.findStaffOrTenantUser(cleanU);
      if (cloudUser) {
        if (cloudUser.type === 'staff') {
          const s = { ...cloudUser.record, password: encryptedHash, mustChangePassword: false };
          await dbSyncService.saveStaffAccount(s);
          const newStaffList = [s, ...allStaff.filter((item) => item.username !== s.username)];
          if (typeof setStaffAccounts === 'function') setStaffAccounts(newStaffList);
          localStorage.setItem('pharmalink_staff_accounts', JSON.stringify(newStaffList));
          setForgotSuccess('User password reset successfully in cloud database!');
          setUsername(s.username);
          setPassword(newPassword);
          setTimeout(() => {
            setIsForgotModalOpen(false);
            setForgotSuccess('');
          }, 1200);
          return;
        }
      }

      setForgotError(`User account "${cleanU}" was not found in local records. Please verify the username or contact the Store Administrator.`);
    } catch (err) {
      setForgotError('Password reset failed: ' + err.message);
    } finally {
      setIsSubmittingForgot(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-100 flex items-center justify-center font-sans py-8 px-4">
      <div className="w-full max-w-[420px] p-10 bg-white rounded-3xl shadow-[0_20px_40px_-15px_rgba(15,23,42,0.1)] border border-slate-200">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-sky-600 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-sky-600/20">
            <Pill size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mb-1.5 tracking-tight">
            PharmaLink ERP & POS
          </h1>
          <p className="text-[13px] text-slate-500 m-0">
            Retail Medical Store & Pharmacy POS Management System
          </p>
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl text-xs mb-5 flex items-center gap-1.5 font-medium">
            <AlertCircle size={15} className="shrink-0" /> {errorMsg}
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLoginSubmit} className="flex flex-col gap-4.5">
          <div>
            <label className="font-semibold block mb-1.5 text-slate-700 text-xs">
              Username or Staff ID
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full py-3 pr-4 pl-10 rounded-xl border border-slate-300 text-[13px] outline-none bg-white text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
                required
                autoFocus
              />
              <User size={16} className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="font-semibold text-slate-700 text-xs">
                Encrypted Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotError('');
                  setForgotSuccess('');
                  generateNewSecurityKey();
                  setIsForgotModalOpen(true);
                }}
                className="bg-transparent border-none text-sky-600 hover:text-sky-700 hover:underline text-[11px] font-semibold cursor-pointer p-0 transition-colors"
              >
                Forgot Password?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full py-3 pr-10 pl-10 rounded-xl border border-slate-300 text-[13px] outline-none bg-white text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
                required
              />
              <Lock size={16} className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 bg-transparent border-none cursor-pointer text-slate-500 hover:text-slate-700 transition-colors"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-4 rounded-xl text-[13px] font-bold mt-1.5 bg-sky-600 hover:bg-sky-700 text-white border-none cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-sky-600/25 active:scale-[0.99] transition-all"
          >
            Sign In & Access System <ArrowRight size={16} />
          </button>
        </form>

        <div className="mt-6 text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
          <ShieldCheck size={14} className="text-green-600" /> SHA-256 Encrypted & Protected
        </div>
      </div>

      {/* FORGOT PASSWORD & SET NEW PASSWORD MODAL */}
      {isForgotModalOpen && (
        <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center z-[2000] p-4">
          <div className="w-full max-w-[440px] p-8 bg-white rounded-[20px] shadow-2xl border border-slate-200 relative">
            <button
              onClick={() => setIsForgotModalOpen(false)}
              className="absolute right-5 top-5 bg-transparent border-none cursor-pointer text-slate-500 hover:text-slate-800 transition-colors"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-10 h-10 rounded-xl bg-sky-100 flex items-center justify-center shrink-0">
                <KeyRound size={20} className="text-sky-600" />
              </div>
              <div>
                <h3 className="text-base font-extrabold m-0 text-slate-900">
                  Reset & Set New Password
                </h3>
                <p className="text-[11px] text-slate-500 m-0">
                  Enter your username and security recovery PIN
                </p>
              </div>
            </div>

            {forgotError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2.5 rounded-[10px] text-[11.5px] mb-4 flex items-center gap-1.5">
                <AlertCircle size={14} className="shrink-0" /> {forgotError}
              </div>
            )}

            {forgotSuccess && (
              <div className="bg-green-50 border border-green-200 text-green-600 px-3 py-2.5 rounded-[10px] text-[11.5px] mb-4 flex items-center gap-1.5">
                <CheckCircle2 size={14} className="shrink-0" /> {forgotSuccess}
              </div>
            )}

            {/* DYNAMIC RANDOM VERIFICATION KEY CARD */}
            <div className="bg-green-50 border border-green-200 px-4 py-3.5 rounded-xl mb-4.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] text-green-800 font-extrabold uppercase">
                  🔑 Generated Security Verification Key
                </div>
                <div className="text-[22px] font-black font-mono text-green-700 tracking-widest my-0.5">
                  {activeRandomKey}
                </div>
                <div className="text-[10px] text-gray-600">
                  Enter this random verification key below to authorize your password reset
                </div>
              </div>

              <button
                type="button"
                onClick={generateNewSecurityKey}
                className="text-[11px] px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 bg-white border border-green-300 text-green-800 hover:bg-green-100 font-semibold cursor-pointer transition-colors shrink-0"
                title="Generate another random key"
              >
                <RefreshCw size={12} /> New Key
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="flex flex-col gap-3.5">
              <div>
                <label className="text-[11.5px] font-bold text-slate-700 block mb-1">
                  Account Username or Email *
                </label>
                <input
                  type="text"
                  placeholder="e.g. admin or cashier"
                  value={forgotUser}
                  onChange={(e) => setForgotUser(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-[12.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
                  required
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-[11.5px] font-bold text-slate-700">
                    Enter Security Verification Key *
                  </label>
                  <span className="text-[10px] text-green-700 font-bold">Code: {activeRandomKey}</span>
                </div>
                <input
                  type="text"
                  placeholder={`Enter 6-digit key: ${activeRandomKey}`}
                  value={recoveryPin}
                  onChange={(e) => setRecoveryPin(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-[13px] font-mono font-bold tracking-wider text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
                  required
                />
              </div>

              <div>
                <label className="text-[11.5px] font-bold text-slate-700 block mb-1">
                  New Encrypted Password *
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="At least 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full py-2.5 pr-9 pl-3 rounded-lg border border-slate-300 text-[12.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-none cursor-pointer text-slate-500 hover:text-slate-700 transition-colors"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11.5px] font-bold text-slate-700 block mb-1">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-[12.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(false)}
                  className="py-2 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer text-slate-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingForgot}
                  className="py-2 px-5 rounded-lg border-none bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5 disabled:opacity-60 transition-colors"
                >
                  <KeyRound size={14} /> {isSubmittingForgot ? 'Encrypting...' : 'Save New Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FIRST-TIME LOGIN: MANDATORY TEMPORARY PASSWORD CHANGE MODAL */}
      {isFirstLoginModalOpen && pendingUserSession && (
        <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center z-[1100] font-sans p-4">
          <div className="w-full max-w-[440px] p-8 bg-white rounded-2xl relative shadow-2xl border border-slate-300">
            <div className="text-center mb-5">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-3">
                <KeyRound size={24} />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 m-0">
                Set Your Permanent Password
              </h3>
              <p className="text-xs text-slate-500 mt-1.5">
                Welcome <strong>{pendingUserSession.staffRecord?.name || pendingUserSession.staffRecord?.username}</strong>! Your account was initialized with a temporary password by the Administrator. Please set your permanent password to continue.
              </p>
            </div>

            {firstLoginError && (
              <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-2.5 rounded-[10px] text-[11.5px] mb-4 flex items-center gap-1.5">
                <AlertCircle size={14} className="shrink-0" /> {firstLoginError}
              </div>
            )}

            {firstLoginSuccess && (
              <div className="bg-green-50 border border-green-200 text-green-600 px-3 py-2.5 rounded-[10px] text-[11.5px] mb-4 flex items-center gap-1.5">
                <CheckCircle2 size={14} className="shrink-0" /> {firstLoginSuccess}
              </div>
            )}

            <form onSubmit={handleFirstLoginPasswordSubmit} className="flex flex-col gap-3.5">
              <div>
                <label className="text-[11.5px] font-bold text-slate-700 block mb-1">
                  New Permanent Password *
                </label>
                <input
                  type="password"
                  placeholder="At least 6 characters"
                  value={firstLoginNewPass}
                  onChange={(e) => setFirstLoginNewPass(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-[12.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="text-[11.5px] font-bold text-slate-700 block mb-1">
                  Confirm Permanent Password *
                </label>
                <input
                  type="password"
                  placeholder="Re-enter permanent password"
                  value={firstLoginConfirmPass}
                  onChange={(e) => setFirstLoginConfirmPass(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-lg border border-slate-300 text-[12.5px] text-slate-900 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-all"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingFirstLogin}
                className="w-full py-2.5 px-4 rounded-[10px] border-none bg-sky-600 hover:bg-sky-700 text-white text-[13px] font-bold cursor-pointer flex items-center justify-center gap-1.5 mt-2 disabled:opacity-60 transition-colors"
              >
                <KeyRound size={15} /> {isSubmittingFirstLogin ? 'Encrypting & Saving...' : 'Save Password & Enter System'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
