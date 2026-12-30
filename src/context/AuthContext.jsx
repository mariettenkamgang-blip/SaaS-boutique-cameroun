import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [shops, setShops] = useState([]);
  const [shopId, setShopIdState] = useState(() => localStorage.getItem('lf_shop') || null);
  const [config, setConfig] = useState(null);

  const setShopId = useCallback((id) => {
    setShopIdState(id);
    if (id) localStorage.setItem('lf_shop', id);
    else localStorage.removeItem('lf_shop');
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api('/auth/me');
      setUser(me.user);
      setShops(me.shops);
      setShopIdState((prev) => {
        const next = me.shops.some((s) => s.id === prev) ? prev : me.shops[0]?.id || null;
        if (next) localStorage.setItem('lf_shop', next);
        return next;
      });
    } catch {
      setUser(null);
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    api('/config')
      .then(setConfig)
      .catch(() => setConfig(null));
  }, [refresh]);

  const login = useCallback(
    async (creds) => {
      await api('/auth/login', { method: 'POST', body: creds });
      await refresh();
    },
    [refresh]
  );

  const register = useCallback(
    async (payload) => {
      const r = await api('/auth/register', { method: 'POST', body: payload });
      if (r.shop?.id) setShopId(r.shop.id);
      await refresh();
    },
    [refresh, setShopId]
  );

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setShops([]);
      setShopId(null);
    }
  }, [setShopId]);

  const replaceShop = useCallback((shop) => {
    setShops((prev) => prev.map((s) => (s.id === shop.id ? { ...s, ...shop } : s)));
  }, []);

  const shop = useMemo(() => shops.find((s) => s.id === shopId) || shops[0] || null, [shops, shopId]);

  const value = useMemo(
    () => ({
      loading,
      user,
      shops,
      shop,
      shopId: shop?.id || null,
      setShopId,
      config,
      refresh,
      login,
      register,
      logout,
      replaceShop,
    }),
    [loading, user, shops, shop, setShopId, config, refresh, login, register, logout, replaceShop]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
