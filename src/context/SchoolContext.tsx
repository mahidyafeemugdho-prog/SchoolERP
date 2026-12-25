import React, { createContext, useContext, useState, useEffect } from 'react';
import { SchoolProfile } from '../types';
import { StorageService } from '../services/storage';
import { CloudSyncService } from '../services/cloudSync';
import { initialSchoolProfile } from '../data/initialData';

interface SchoolContextType {
  schoolProfile: SchoolProfile;
  updateSchoolProfile: (profile: SchoolProfile) => void;
}

const SchoolContext = createContext<SchoolContextType | undefined>(undefined);

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile>(() => {
    return StorageService.getSchoolProfile();
  });

  // Sync document title with active institutional name
  useEffect(() => {
    if (schoolProfile?.nameEn) {
      document.title =
        schoolProfile.nameEn === 'Smart School BD ERP'
          ? 'Smart School BD ERP'
          : `${schoolProfile.nameBn ? schoolProfile.nameBn + ' - ' : ''}${schoolProfile.nameEn} • Smart School BD ERP`;
    }
  }, [schoolProfile]);


  // Listen for storage / custom events to sync instantly across views within the SAME school only
  useEffect(() => {
    const applyIfSameTenant = (candidate: any) => {
      const lockedSchoolId = CloudSyncService.getActiveSaaSSchoolId();
      if (
        candidate &&
        lockedSchoolId &&
        candidate.id &&
        candidate.id !== 'school_main' &&
        candidate.id !== lockedSchoolId
      ) {
        return;
      }
      if (candidate && candidate.id && (candidate.nameEn || candidate.nameBn)) {
        setSchoolProfile(candidate);
      } else {
        setSchoolProfile(StorageService.getSchoolProfile());
      }
    };

    const handleProfileUpdate = (e: Event) => {
      if (e.type === 'storage') {
        const storageEvent = e as StorageEvent;
        if (storageEvent.key && storageEvent.key !== 'school_erp_profile') {
          return;
        }
        const lockedSchoolId = CloudSyncService.getActiveSaaSSchoolId();
        const storedOwner = localStorage.getItem('school_erp_active_saas_school_id');
        if (lockedSchoolId && storedOwner && storedOwner !== lockedSchoolId) {
          return;
        }
        try {
          const parsed = storageEvent.newValue ? JSON.parse(storageEvent.newValue) : null;
          applyIfSameTenant(parsed);
        } catch {
          return;
        }
        return;
      }
      const customEvent = e as CustomEvent<any>;
      applyIfSameTenant(customEvent.detail);
    };

    const handleTenantSwitch = (e: Event) => {
      const detail = (e as CustomEvent<{ schoolId: string | null }>).detail;
      if (!detail?.schoolId) {
        setSchoolProfile(initialSchoolProfile);
      } else {
        setSchoolProfile(StorageService.getSchoolProfile());
      }
    };

    window.addEventListener('school_profile_updated', handleProfileUpdate);
    window.addEventListener('school_cloud_data_synced', handleProfileUpdate);
    window.addEventListener('storage', handleProfileUpdate);
    window.addEventListener('school_tenant_switched', handleTenantSwitch);

    return () => {
      window.removeEventListener('school_profile_updated', handleProfileUpdate);
      window.removeEventListener('school_cloud_data_synced', handleProfileUpdate);
      window.removeEventListener('storage', handleProfileUpdate);
      window.removeEventListener('school_tenant_switched', handleTenantSwitch);
    };
  }, []);

  const updateSchoolProfile = (newProfile: SchoolProfile) => {
    StorageService.saveSchoolProfile(newProfile);
    setSchoolProfile(newProfile);
  };

  return (
    <SchoolContext.Provider value={{ schoolProfile, updateSchoolProfile }}>
      {children}
    </SchoolContext.Provider>
  );
};

export const useSchool = (): SchoolContextType => {
  const context = useContext(SchoolContext);
  if (!context) {
    // Graceful fallback if used outside provider
    return {
      schoolProfile: StorageService.getSchoolProfile(),
      updateSchoolProfile: (p) => StorageService.saveSchoolProfile(p),
    };
  }
  return context;
};
