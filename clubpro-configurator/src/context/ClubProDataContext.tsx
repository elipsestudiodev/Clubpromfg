import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  BRAND_GROUPS,
  resolveModelFromGroups,
  type BrandGroup,
  type BrandOption,
  type CartModelItem,
} from '../components/BrandSelector';
import {
  ENFORCE_AUTH_GATE,
  getStoredAuthSession,
  loginCustomer,
  type CustomerAuthSession,
} from '../services/clubProApi';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface ClubProDataContextValue {
  authStatus: AuthStatus;
  authSession: CustomerAuthSession | null;
  isAuthBlocked: boolean;
  brandGroups: BrandGroup[];
  isLoadingBrands: boolean;
  resolveBrandByParam: (param?: string | null) => BrandOption;
  resolveBrandGroupByModelId: (modelIdOrParam?: string | null) => BrandGroup;
  resolveModelItemByParam: (param?: string | null) => {
    group: BrandGroup;
    model: CartModelItem;
  };
}

const ClubProDataContext = createContext<ClubProDataContextValue | null>(null);

export const ClubProDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authSession, setAuthSession] = useState<CustomerAuthSession | null>(() =>
    getStoredAuthSession()
  );
  const [authStatus, setAuthStatus] = useState<AuthStatus>(() =>
    getStoredAuthSession() ? 'authenticated' : 'loading'
  );
  const [brandGroups] = useState<BrandGroup[]>(BRAND_GROUPS);
  const [isLoadingBrands, setIsLoadingBrands] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    const bootstrapAuth = async () => {
      setIsLoadingBrands(true);

      // Hit POST /api/customers/login immediately when configurator opens
      const session = await loginCustomer();
      if (!cancelled) {
        setAuthSession(session);
        setAuthStatus(session ? 'authenticated' : 'unauthenticated');
        setIsLoadingBrands(false);
      }
    };

    void bootstrapAuth();

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<ClubProDataContextValue>(() => {
    const resolveModelItemByParam = (param?: string | null) =>
      resolveModelFromGroups(brandGroups, param);

    const resolveBrandByParam = (param?: string | null): BrandOption => {
      const { group, model } = resolveModelFromGroups(brandGroups, param);
      return {
        id: model.id,
        apiModelIds: model.apiModelIds,
        name: model.name,
        modelTitle: model.modelTitle,
        logo: group.logo,
        cartImage: model.cartImage,
        altText: model.altText,
        shareId: model.shareId,
      };
    };

    const resolveBrandGroupByModelId = (modelIdOrParam?: string | null): BrandGroup => {
      return resolveModelFromGroups(brandGroups, modelIdOrParam).group;
    };

    return {
      authStatus,
      authSession,
      isAuthBlocked: ENFORCE_AUTH_GATE && authStatus === 'unauthenticated',
      brandGroups,
      isLoadingBrands,
      resolveBrandByParam,
      resolveBrandGroupByModelId,
      resolveModelItemByParam,
    };
  }, [authSession, authStatus, brandGroups, isLoadingBrands]);

  return <ClubProDataContext.Provider value={value}>{children}</ClubProDataContext.Provider>;
};

export function useClubProData(): ClubProDataContextValue {
  const ctx = useContext(ClubProDataContext);
  if (!ctx) {
    throw new Error('useClubProData must be used inside <ClubProDataProvider>');
  }
  return ctx;
}
