import React, { createContext, useContext, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeModule, setActiveModule] = useState(
    localStorage.getItem('maity_sonas_active_module') || 'BUSINESS'
  );
  const { i18n } = useTranslation();

  // Load active session on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await authService.getMe();
        if (response.success && response.data?.user) {
          const authenticatedUser = response.data.user;
          setUser(authenticatedUser);

          // If fishery employee, force active module to FISHERY
          if (authenticatedUser.role === 'FISHERY_EMPLOYEE') {
            setActiveModule('FISHERY');
            localStorage.setItem('maity_sonas_active_module', 'FISHERY');
          } else if (authenticatedUser.role === 'MEMBER') {
            const allowed = authenticatedUser.allowedModules || ['BUSINESS'];
            const savedMod = localStorage.getItem('maity_sonas_active_module') || 'BUSINESS';
            if (allowed.includes(savedMod)) {
              setActiveModule(savedMod);
            } else {
              const defaultMod = allowed[0] || 'BUSINESS';
              setActiveModule(defaultMod);
              localStorage.setItem('maity_sonas_active_module', defaultMod);
            }
          }

          // Sync user's saved language preference if present
          if (authenticatedUser.preferredLanguage && authenticatedUser.preferredLanguage !== i18n.language) {
            i18n.changeLanguage(authenticatedUser.preferredLanguage);
            localStorage.setItem('maity_sonas_lang', authenticatedUser.preferredLanguage);
          }
        }
      } catch (error) {
        // Not authenticated or session expired
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [i18n]);

  const login = async (mobileNumber, password) => {
    const response = await authService.login(mobileNumber, password);
    if (response.success && response.data?.user) {
      const loggedInUser = response.data.user;
      setUser(loggedInUser);

      if (loggedInUser.role === 'FISHERY_EMPLOYEE') {
        setActiveModule('FISHERY');
        localStorage.setItem('maity_sonas_active_module', 'FISHERY');
      } else if (loggedInUser.role === 'ADMIN') {
        const savedMod = localStorage.getItem('maity_sonas_active_module') || 'BUSINESS';
        setActiveModule(savedMod);
      } else {
        const allowed = loggedInUser.allowedModules || ['BUSINESS'];
        const defaultMod = allowed[0] || 'BUSINESS';
        setActiveModule(defaultMod);
        localStorage.setItem('maity_sonas_active_module', defaultMod);
      }

      if (loggedInUser.preferredLanguage) {
        i18n.changeLanguage(loggedInUser.preferredLanguage);
        localStorage.setItem('maity_sonas_lang', loggedInUser.preferredLanguage);
      }
    }
    return response;
  };

  const switchModule = (newModule) => {
    if (user?.role === 'FISHERY_EMPLOYEE' && newModule !== 'FISHERY') return;
    if (user?.role === 'MEMBER' && !user.allowedModules?.includes(newModule)) return;

    setActiveModule(newModule);
    localStorage.setItem('maity_sonas_active_module', newModule);
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (err) {
      console.warn('Logout API call finished with error, continuing local cleanup:', err);
    } finally {
      setUser(null);
    }
  };

  const changeLanguage = async (newLang) => {
    i18n.changeLanguage(newLang);
    localStorage.setItem('maity_sonas_lang', newLang);

    if (user) {
      try {
        await authService.updatePreferences(newLang);
        setUser((prev) => (prev ? { ...prev, preferredLanguage: newLang } : prev));
      } catch (err) {
        console.error('Failed to persist language preference:', err);
      }
    }
  };

  const hasRole = (role) => {
    return user?.role === role;
  };

  const hasPermission = (permissionKey) => {
    if (!user) return false;
    if (user.role === 'ADMIN') return true;
    return Boolean(user.permissions && user.permissions[permissionKey]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        activeModule,
        switchModule,
        login,
        logout,
        changeLanguage,
        currentLanguage: i18n.language,
        hasRole,
        hasPermission,
        isAdmin: user?.role === 'ADMIN',
        isFisheryEmployee: user?.role === 'FISHERY_EMPLOYEE',
        isBuildingMaterials: activeModule === 'BUSINESS',
        isFishery: activeModule === 'FISHERY',
        isRiceTrading: activeModule === 'RICE_TRADING',
        isConsolidated: activeModule === 'CONSOLIDATED'
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

