import {
  Product,
  Category,
  Coupon,
  Order,
  Customer,
  StoreSettings,
  AdminStats,
  BannerSlide,
  QuadCardGroup,
  SliderConfig,
  DeliveryRider
} from '../types';

const KEYS = {
  VISIBILITY: 'vickys_mart_product_visibility_v2',
  LEGACY_VISIBILITY: 'vickys_mart_product_visibility_v1',
  CUSTOM_PRODUCTS: 'vickys_mart_custom_products_v1',
  PRODUCT_PATCHES: 'vickys_mart_product_patches_v1',
  DELETED_PRODUCTS: 'vickys_mart_deleted_products_v1',
  CLEARED_CATALOG: 'vickys_mart_cleared_catalog_v1',
  SETTINGS: 'vickys_mart_store_settings_v1',
  CATEGORIES: 'vickys_mart_categories_v1',
  BANNERS: 'vickys_mart_banners_v1',
  QUAD_GROUPS: 'vickys_mart_quad_groups_v1',
  SLIDER_CONFIG: 'vickys_mart_slider_config_v1',
  COUPONS: 'vickys_mart_coupons_v1',
  ORDERS: 'vickys_mart_orders_v1',
  CUSTOMERS: 'vickys_mart_customers_v1',
  RIDERS: 'vickys_mart_riders_v1'
} as const;

interface VisibilityStore {
  defaultEnabled: boolean;
  overrides: Record<string, boolean>;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function readVisibilityStore(): VisibilityStore {
  const v2 = readJson<VisibilityStore | null>(KEYS.VISIBILITY, null);
  if (v2 && typeof v2.defaultEnabled === 'boolean' && v2.overrides && typeof v2.overrides === 'object') {
    return v2;
  }
  const legacy = readJson<Record<string, boolean>>(KEYS.LEGACY_VISIBILITY, {});
  return {
    defaultEnabled: false,
    overrides: legacy && typeof legacy === 'object' ? legacy : {}
  };
}

export function writeVisibilityStore(store: VisibilityStore): void {
  writeJson(KEYS.VISIBILITY, store);
}

export function setLocalProductVisibilityFlag(id: string, isEnabled: boolean): void {
  const store = readVisibilityStore();
  if (isEnabled === store.defaultEnabled) {
    delete store.overrides[id];
  } else {
    store.overrides[id] = isEnabled;
  }
  writeVisibilityStore(store);
}

export function syncLocalVisibilityFromProductList(list: Product[]): void {
  const enabledCount = list.filter(p => p.isEnabled === true).length;
  const majorityEnabled = list.length > 0 && enabledCount > list.length / 2;
  const overrides: Record<string, boolean> = {};
  for (const p of list) {
    const isOn = p.isEnabled === true;
    if (isOn !== majorityEnabled) {
      overrides[p.id] = isOn;
    }
  }
  writeVisibilityStore({ defaultEnabled: majorityEnabled, overrides });
}

function resolveProductEnabled(p: Product, store: VisibilityStore): boolean {
  if (Object.prototype.hasOwnProperty.call(store.overrides, p.id)) {
    return store.overrides[p.id] === true;
  }
  return store.defaultEnabled;
}

export async function getLocalProducts(params?: {
  category?: string;
  search?: string;
  sort?: string;
  featured?: boolean;
  offer?: boolean;
  includeDisabled?: boolean;
}): Promise<Product[]> {
  const { INITIAL_PRODUCTS } = await import('../data/initialData');
  const cleared = readJson<boolean>(KEYS.CLEARED_CATALOG, false);
  const customProducts = readJson<Product[]>(KEYS.CUSTOM_PRODUCTS, []);
  const patches = readJson<Record<string, Partial<Product>>>(KEYS.PRODUCT_PATCHES, {});
  const deletedIds = new Set(readJson<string[]>(KEYS.DELETED_PRODUCTS, []));
  const visibility = readVisibilityStore();

  const baseList: Product[] = cleared ? [] : INITIAL_PRODUCTS;
  const mergedMap = new Map<string, Product>();

  for (const p of customProducts) {
    if (!deletedIds.has(p.id)) {
      const patch = patches[p.id];
      const merged = patch ? { ...p, ...patch } : { ...p };
      merged.isEnabled = resolveProductEnabled(merged, visibility);
      mergedMap.set(merged.id, merged);
    }
  }

  for (const p of baseList) {
    if (!deletedIds.has(p.id) && !mergedMap.has(p.id)) {
      const patch = patches[p.id];
      const merged = patch ? { ...p, ...patch } : { ...p };
      merged.isEnabled = resolveProductEnabled(merged, visibility);
      mergedMap.set(merged.id, merged);
    }
  }

  let filtered = Array.from(mergedMap.values());
  if (!params?.includeDisabled) {
    filtered = filtered.filter(p => p.isEnabled === true);
  }
  if (params?.category && params.category !== 'All') {
    const targetCat = params.category.toLowerCase();
    filtered = filtered.filter(p => (p.category || '').toLowerCase() === targetCat);
  }
  if (params?.search) {
    const q = params.search.toLowerCase().trim();
    filtered = filtered.filter(
      p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q)
    );
  }
  if (params?.featured) {
    filtered = filtered.filter(p => p.isPopular);
  }
  if (params?.offer) {
    filtered = filtered.filter(p => p.isOffer);
  }
  if (params?.sort === 'price-low') {
    filtered.sort((a, b) => a.price - b.price);
  } else if (params?.sort === 'price-high') {
    filtered.sort((a, b) => b.price - a.price);
  } else if (params?.sort === 'rating') {
    filtered.sort((a, b) => b.rating - a.rating);
  }

  return filtered;
}

export async function toggleLocalProductEnabled(id: string, isEnabled: boolean): Promise<Product> {
  setLocalProductVisibilityFlag(id, isEnabled);
  const all = await getLocalProducts({ includeDisabled: true });
  const found = all.find(p => String(p.id) === String(id));
  if (found) {
    return { ...found, isEnabled };
  }
  return { id, isEnabled } as Product;
}

export async function bulkSetLocalProductsEnabled(
  isEnabled: boolean,
  options?: { category?: string; productIds?: string[] }
): Promise<{
  success: boolean;
  isEnabled: boolean;
  updatedCount: number;
  enabledCount: number;
  totalCount: number;
}> {
  const all = await getLocalProducts({ includeDisabled: true });
  const targetEnabled = Boolean(isEnabled);
  const store = readVisibilityStore();

  let updatedCount = 0;

  if (options?.productIds && options.productIds.length > 0) {
    const idSet = new Set(options.productIds.map(id => String(id).trim()));
    for (const p of all) {
      if (idSet.has(String(p.id).trim())) {
        if (targetEnabled === store.defaultEnabled) {
          delete store.overrides[p.id];
        } else {
          store.overrides[p.id] = targetEnabled;
        }
        updatedCount++;
      }
    }
    writeVisibilityStore(store);
  } else if (options?.category && options.category !== 'All') {
    const targetCat = options.category.toLowerCase();
    for (const p of all) {
      if ((p.category || '').toLowerCase() === targetCat) {
        if (targetEnabled === store.defaultEnabled) {
          delete store.overrides[p.id];
        } else {
          store.overrides[p.id] = targetEnabled;
        }
        updatedCount++;
      }
    }
    writeVisibilityStore(store);
  } else {
    // Enable All or Disable All — compact 35-byte update
    updatedCount = all.length;
    writeVisibilityStore({
      defaultEnabled: targetEnabled,
      overrides: {}
    });
  }

  const freshStore = readVisibilityStore();
  const enabledCount = all.reduce(
    (sum, p) => sum + (resolveProductEnabled(p, freshStore) ? 1 : 0),
    0
  );

  return {
    success: true,
    isEnabled: targetEnabled,
    updatedCount,
    enabledCount,
    totalCount: all.length
  };
}

export async function addLocalProduct(product: Partial<Product>): Promise<Product> {
  const newProd: Product = {
    id: product.id || `p-${Date.now()}`,
    name: product.name || 'New Grocery Item',
    category: product.category || 'Grocery & Staples',
    brand: product.brand || "Vicky's Fresh",
    mrp: Number(product.mrp) || Number(product.price) || 0,
    price: Number(product.price) || 0,
    unit: product.unit || '1 Unit',
    image:
      product.image ||
      'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&auto=format&fit=crop&q=80',
    rating: product.rating ?? 4.8,
    reviewsCount: product.reviewsCount ?? 1,
    stock: Number(product.stock ?? 10),
    description: product.description || "Quality product available at Vicky's Mart.",
    isPopular: Boolean(product.isPopular),
    isOffer: Boolean(product.isOffer),
    isOrganic: Boolean(product.isOrganic),
    isEnabled: product.isEnabled !== undefined ? Boolean(product.isEnabled) : true,
    sku: product.sku || `NMM-${Math.floor(1000 + Math.random() * 9000)}`,
    gstRate: 0,
    hsnCode: ''
  };

  const custom = readJson<Product[]>(KEYS.CUSTOM_PRODUCTS, []);
  writeJson(KEYS.CUSTOM_PRODUCTS, [newProd, ...custom.filter(p => p.id !== newProd.id)]);
  setLocalProductVisibilityFlag(newProd.id, newProd.isEnabled === true);
  return newProd;
}

export async function updateLocalProduct(id: string, patch: Partial<Product>): Promise<Product> {
  const patches = readJson<Record<string, Partial<Product>>>(KEYS.PRODUCT_PATCHES, {});
  const nextPatch = { ...(patches[id] || {}), ...patch };
  patches[id] = nextPatch;
  writeJson(KEYS.PRODUCT_PATCHES, patches);

  if (patch.isEnabled !== undefined) {
    setLocalProductVisibilityFlag(id, Boolean(patch.isEnabled));
  }

  const all = await getLocalProducts({ includeDisabled: true });
  const found = all.find(p => p.id === id);
  return found || ({ id, ...nextPatch } as Product);
}

export async function deleteLocalProduct(id: string): Promise<{ success: boolean }> {
  const deleted = readJson<string[]>(KEYS.DELETED_PRODUCTS, []);
  if (!deleted.includes(id)) {
    writeJson(KEYS.DELETED_PRODUCTS, [...deleted, id]);
  }
  const custom = readJson<Product[]>(KEYS.CUSTOM_PRODUCTS, []);
  writeJson(KEYS.CUSTOM_PRODUCTS, custom.filter(p => p.id !== id));
  return { success: true };
}

export async function clearAllLocalProducts(): Promise<{ success: boolean; message: string; count: number }> {
  writeJson(KEYS.CLEARED_CATALOG, true);
  writeJson(KEYS.CUSTOM_PRODUCTS, []);
  writeVisibilityStore({ defaultEnabled: false, overrides: {} });
  return { success: true, message: 'All products cleared locally.', count: 0 };
}

export async function resetLocalProducts(): Promise<{ success: boolean; message: string; count: number }> {
  const { INITIAL_PRODUCTS } = await import('../data/initialData');
  writeJson(KEYS.CLEARED_CATALOG, false);
  writeJson(KEYS.CUSTOM_PRODUCTS, []);
  writeJson(KEYS.PRODUCT_PATCHES, {});
  writeJson(KEYS.DELETED_PRODUCTS, []);
  writeVisibilityStore({ defaultEnabled: false, overrides: {} });
  return {
    success: true,
    message: 'Catalog restored to defaults.',
    count: INITIAL_PRODUCTS.length
  };
}

export async function getLocalSettings(): Promise<StoreSettings> {
  const { INITIAL_STORE_SETTINGS } = await import('../data/initialData');
  const saved = readJson<Partial<StoreSettings>>(KEYS.SETTINGS, {});
  return { ...INITIAL_STORE_SETTINGS, ...saved };
}

export async function updateLocalSettings(patch: Partial<StoreSettings>): Promise<StoreSettings> {
  const current = await getLocalSettings();
  const next = { ...current, ...patch };
  writeJson(KEYS.SETTINGS, next);
  return next;
}

export async function getLocalCategories(): Promise<Category[]> {
  const { INITIAL_CATEGORIES } = await import('../data/initialData');
  const saved = readJson<Category[] | null>(KEYS.CATEGORIES, null);
  const cats = saved && Array.isArray(saved) ? saved : INITIAL_CATEGORIES;
  const enabledProducts = await getLocalProducts({ includeDisabled: false });
  return cats.map(cat => ({
    ...cat,
    itemCount: enabledProducts.filter(
      p => (p.category || '').toLowerCase() === cat.name.toLowerCase()
    ).length
  }));
}

export async function saveLocalCategories(cats: Category[]): Promise<Category[]> {
  writeJson(KEYS.CATEGORIES, cats);
  return cats;
}

export async function getLocalBanners(): Promise<BannerSlide[]> {
  const { INITIAL_BANNERS } = await import('../data/initialData');
  const saved = readJson<BannerSlide[] | null>(KEYS.BANNERS, null);
  return saved && Array.isArray(saved) ? saved : INITIAL_BANNERS;
}

export async function saveLocalBanners(banners: BannerSlide[]): Promise<BannerSlide[]> {
  writeJson(KEYS.BANNERS, banners);
  return banners;
}

export async function getLocalQuadGroups(): Promise<QuadCardGroup[]> {
  const { INITIAL_QUAD_GROUPS } = await import('../data/initialData');
  const saved = readJson<QuadCardGroup[] | null>(KEYS.QUAD_GROUPS, null);
  return saved && Array.isArray(saved) ? saved : INITIAL_QUAD_GROUPS;
}

export async function saveLocalQuadGroups(groups: QuadCardGroup[]): Promise<QuadCardGroup[]> {
  writeJson(KEYS.QUAD_GROUPS, groups);
  return groups;
}

export async function getLocalSliderConfig(): Promise<SliderConfig> {
  const { INITIAL_SLIDER_CONFIG } = await import('../data/initialData');
  const saved = readJson<SliderConfig | null>(KEYS.SLIDER_CONFIG, null);
  return saved ? { ...INITIAL_SLIDER_CONFIG, ...saved } : INITIAL_SLIDER_CONFIG;
}

export async function saveLocalSliderConfig(config: SliderConfig): Promise<SliderConfig> {
  writeJson(KEYS.SLIDER_CONFIG, config);
  return config;
}

export async function getLocalCoupons(): Promise<Coupon[]> {
  const { INITIAL_COUPONS } = await import('../data/initialData');
  const saved = readJson<Coupon[] | null>(KEYS.COUPONS, null);
  return saved && Array.isArray(saved) ? saved : INITIAL_COUPONS;
}

export async function saveLocalCoupons(coupons: Coupon[]): Promise<Coupon[]> {
  writeJson(KEYS.COUPONS, coupons);
  return coupons;
}

export async function getLocalOrders(params?: { phone?: string; status?: string }): Promise<Order[]> {
  const { INITIAL_ORDERS } = await import('../data/initialData');
  const saved = readJson<Order[] | null>(KEYS.ORDERS, null);
  let list = saved && Array.isArray(saved) ? saved : INITIAL_ORDERS;
  if (params?.phone) {
    const clean = params.phone.replace(/[^0-9]/g, '');
    list = list.filter(o => (o.customerPhone || '').replace(/[^0-9]/g, '').includes(clean));
  }
  if (params?.status && params.status !== 'All') {
    list = list.filter(o => o.orderStatus === params.status);
  }
  return list;
}

export async function saveLocalOrders(orders: Order[]): Promise<Order[]> {
  writeJson(KEYS.ORDERS, orders);
  return orders;
}

export async function getLocalCustomers(): Promise<Customer[]> {
  const { INITIAL_CUSTOMERS } = await import('../data/initialData');
  const saved = readJson<Customer[] | null>(KEYS.CUSTOMERS, null);
  return saved && Array.isArray(saved) ? saved : INITIAL_CUSTOMERS;
}

export async function getLocalRiders(): Promise<DeliveryRider[]> {
  const { INITIAL_RIDERS } = await import('../data/initialData');
  const saved = readJson<DeliveryRider[] | null>(KEYS.RIDERS, null);
  return saved && Array.isArray(saved) ? saved : INITIAL_RIDERS;
}

export async function getLocalAdminStats(): Promise<AdminStats> {
  const [orders, customers, products] = await Promise.all([
    getLocalOrders(),
    getLocalCustomers(),
    getLocalProducts({ includeDisabled: true })
  ]);
  const lowStockCount = products.filter(p => p.stock <= 10).length;
  const monthlyRevenue = orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaySales = orders
    .filter(o => (o.createdAt || '').startsWith(todayStr))
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  return {
    todaySales,
    monthlyRevenue,
    totalOrdersCount: orders.length,
    pendingOrdersCount: orders.filter(
      o => o.orderStatus === 'Placed' || o.orderStatus === 'Approved'
    ).length,
    activeCustomersCount: customers.filter(c => c.status === 'Active').length,
    lowStockCount,
    salesGraph: [],
    topSellingProducts: products.slice(0, 5).map(p => ({ name: p.name, quantity: 0, revenue: 0 }))
  };
}
