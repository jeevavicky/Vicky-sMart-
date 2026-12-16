import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  limit,
  setDoc,
  deleteDoc,
  getDoc,
  getDocs,
  writeBatch,
  serverTimestamp,
  Unsubscribe,
  DocumentData,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { Product } from '../types';
import { VADAMALAI_PRODUCTS } from '../data/vadamalaiProducts';

const PRODUCTS_COLLECTION = 'products';
const ADMINS_COLLECTION = 'admins';
const BOOTSTRAP_ADMIN_EMAIL = 'keerthivicky440@gmail.com';
const BATCH_CHUNK_SIZE = 400;

const BASE_CATALOG_MAP = new Map<string, Product>(
  VADAMALAI_PRODUCTS.map((p) => [p.id, p])
);

export function sanitizeProductId(rawId: string): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_.-]/g, '-');
  if (!cleaned) {
    return `prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }
  return cleaned.slice(0, 128);
}

function clampNumber(val: unknown, fallback: number, min = 0, max = 10000000): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function capString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : String(val ?? fallback).trim();
  if (!str) return fallback;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function sanitizeTags(tags: unknown, fallbackCategory: string, fallbackBrand: string): string[] {
  const source = Array.isArray(tags)
    ? tags
    : [fallbackCategory, fallbackBrand].filter(Boolean);
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const item of source) {
    const s = String(item ?? '').trim().slice(0, 60);
    if (s && !seen.has(s.toLowerCase())) {
      seen.add(s.toLowerCase());
      cleaned.push(s);
      if (cleaned.length >= 15) break;
    }
  }
  return cleaned;
}

export interface FirestoreProductWritePayload {
  id: string;
  name: string;
  category: string;
  brand: string;
  mrp: number;
  price: number;
  unit: string;
  image: string;
  rating: number;
  reviewsCount: number;
  stock: number;
  description: string;
  sku: string;
  isEnabled: boolean;
  isPopular: boolean;
  isOffer: boolean;
  isOneRupeeZone: boolean;
  isOrganic: boolean;
  isDeleted: boolean;
  tags: string[];
  updatedAt: ReturnType<typeof serverTimestamp>;
}

/**
 * Builds a strictly schema-validated payload matching firestore.rules & firebase-blueprint.json.
 */
export function buildFirestoreProductPayload(
  product: Partial<Product> & { isDeleted?: boolean },
  explicitId?: string
): FirestoreProductWritePayload {
  const id = sanitizeProductId(explicitId || product.id || `prod-${Date.now()}`);
  const category = capString(product.category, 100, 'Groceries');
  const brand = capString(product.brand, 100, "Vicky's Mart");
  const mrp = clampNumber(product.mrp ?? product.price, 0, 0, 10000000);
  const price = clampNumber(product.price ?? product.mrp, 0, 0, 10000000);
  const image = capString(
    product.image,
    400000,
    'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&auto=format&fit=crop&q=80'
  );

  return {
    id,
    name: capString(product.name, 200, 'Store Product'),
    category,
    brand,
    mrp,
    price,
    unit: capString(product.unit, 120, '1 Unit'),
    image,
    rating: clampNumber(product.rating, 4.5, 0, 5),
    reviewsCount: Math.round(clampNumber(product.reviewsCount, 0, 0, 10000000)),
    stock: Math.round(clampNumber(product.stock, 0, 0, 10000000)),
    description: capString(product.description, 2000, ''),
    sku: capString(product.sku, 80, id.toUpperCase()),
    isEnabled: Boolean(product.isEnabled),
    isPopular: Boolean(product.isPopular),
    isOffer: Boolean(product.isOffer),
    isOneRupeeZone: Boolean(product.isOneRupeeZone),
    isOrganic: Boolean(product.isOrganic),
    isDeleted: Boolean(product.isDeleted),
    tags: sanitizeTags(product.tags, category, brand),
    updatedAt: serverTimestamp(),
  };
}

function docToProduct(docId: string, data: DocumentData): Product & { isDeleted?: boolean } {
  return {
    id: String(data.id || docId),
    name: String(data.name || ''),
    category: String(data.category || 'Groceries'),
    brand: String(data.brand || ''),
    mrp: Number(data.mrp ?? 0),
    price: Number(data.price ?? 0),
    unit: String(data.unit || '1 Unit'),
    image: String(data.image || ''),
    rating: Number(data.rating ?? 4.5),
    reviewsCount: Number(data.reviewsCount ?? 0),
    stock: Number(data.stock ?? 0),
    description: String(data.description || ''),
    sku: String(data.sku || ''),
    isEnabled: data.isEnabled === true,
    isPopular: Boolean(data.isPopular),
    isOffer: Boolean(data.isOffer),
    isOneRupeeZone: Boolean(data.isOneRupeeZone),
    isOrganic: Boolean(data.isOrganic),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    isDeleted: Boolean(data.isDeleted),
  };
}

/**
 * Verifies whether the currently signed-in Firebase Auth user is an authorized Admin
 * permitted by Firestore Security Rules to modify /products.
 */
export async function checkIsAuthorizedFirebaseAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) return true;
  try {
    const adminSnap = await getDoc(doc(db, ADMINS_COLLECTION, user.uid));
    return adminSnap.exists() && adminSnap.data()?.role === 'admin';
  } catch {
    return false;
  }
}

/**
 * Customer Storefront real-time listener.
 * Queries ONLY enabled products (isEnabled == true) from Cloud Firestore so disabled items
 * are never exposed to customers and every admin change reflects instantaneously across devices.
 */
export function subscribeToEnabledProducts(
  onData: (products: Product[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, PRODUCTS_COLLECTION),
    where('isEnabled', '==', true),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const enabled: Product[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = docToProduct(docSnap.id, docSnap.data());
        if (parsed.isEnabled === true && !parsed.isDeleted) {
          const { isDeleted: _omit, ...cleanProduct } = parsed;
          enabled.push(cleanProduct);
        }
      });
      onData(enabled);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

/**
 * Merges live Firestore product documents on top of the preserved 4,419 base catalog products.
 * - Custom products added in Firestore appear first.
 * - Base products modified/enabled/disabled in Firestore use the live Firestore values.
 * - Base products marked isDeleted in Firestore are excluded.
 * - Untouched base products remain preserved with isEnabled: false (zero unnecessary Firestore writes).
 */
export function mergeFirestoreWithBaseCatalog(
  firestoreDocs: Array<Product & { isDeleted?: boolean }>
): Product[] {
  const firestoreMap = new Map<string, Product & { isDeleted?: boolean }>();
  const customProducts: Product[] = [];

  for (const item of firestoreDocs) {
    firestoreMap.set(item.id, item);
    if (!BASE_CATALOG_MAP.has(item.id) && !item.isDeleted) {
      const { isDeleted: _omit, ...clean } = item;
      customProducts.push(clean);
    }
  }

  const mergedBase: Product[] = [];
  for (const baseItem of VADAMALAI_PRODUCTS) {
    const liveOverride = firestoreMap.get(baseItem.id);
    if (liveOverride) {
      if (liveOverride.isDeleted) continue;
      const { isDeleted: _omit, ...clean } = liveOverride;
      mergedBase.push(clean);
    } else {
      mergedBase.push(baseItem);
    }
  }

  return [...customProducts, ...mergedBase];
}

/**
 * Admin Dashboard real-time listener.
 * When signed in as an authorized Firebase Admin, listens to all Firestore product documents.
 * Before Google Admin sign-in, listens safely to enabled products so there are no permission errors.
 */
export function subscribeToAdminProducts(
  isAuthorizedAdmin: boolean,
  onData: (mergedProducts: Product[], firestoreDocCount: number) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = isAuthorizedAdmin
    ? query(collection(db, PRODUCTS_COLLECTION), limit(5000))
    : query(collection(db, PRODUCTS_COLLECTION), where('isEnabled', '==', true), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const liveDocs: Array<Product & { isDeleted?: boolean }> = [];
      snapshot.forEach((docSnap) => {
        liveDocs.push(docToProduct(docSnap.id, docSnap.data()));
      });
      const merged = mergeFirestoreWithBaseCatalog(liveDocs);
      onData(merged, liveDocs.length);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

function assertAdminSignedInForWrite(): void {
  if (!auth.currentUser) {
    throw new Error(
      'Please click "Connect Google Admin" at the top of the Admin Dashboard to authenticate with Firebase before saving changes.'
    );
  }
}

export async function saveProductInFirestore(
  productData: Partial<Product>,
  existingProduct?: Product | null
): Promise<Product> {
  assertAdminSignedInForWrite();
  const id = sanitizeProductId(
    existingProduct?.id || productData.id || `prod-${Date.now()}`
  );
  const mergedInput: Partial<Product> & { isDeleted?: boolean } = {
    ...(existingProduct || {}),
    ...productData,
    id,
    isDeleted: false,
  };
  const payload = buildFirestoreProductPayload(mergedInput, id);
  const path = `${PRODUCTS_COLLECTION}/${id}`;

  try {
    await setDoc(doc(db, PRODUCTS_COLLECTION, id), payload);
    const { updatedAt: _ts, isDeleted: _del, ...product } = payload;
    return product;
  } catch (error) {
    handleFirestoreError(
      error,
      existingProduct ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function setProductEnabledInFirestore(
  product: Product,
  isEnabled: boolean
): Promise<Product> {
  assertAdminSignedInForWrite();
  const id = sanitizeProductId(product.id);
  const payload = buildFirestoreProductPayload(
    { ...product, id, isEnabled: Boolean(isEnabled), isDeleted: false },
    id
  );
  const path = `${PRODUCTS_COLLECTION}/${id}`;

  try {
    await setDoc(doc(db, PRODUCTS_COLLECTION, id), payload);
    const { updatedAt: _ts, isDeleted: _del, ...clean } = payload;
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkSetProductsEnabledInFirestore(
  targetProducts: Product[],
  isEnabled: boolean
): Promise<{ updatedCount: number }> {
  assertAdminSignedInForWrite();
  if (targetProducts.length === 0) return { updatedCount: 0 };

  // When disabling ALL/category, only products currently enabled (or already stored enabled) need updating,
  // avoiding thousands of unnecessary writes on already-disabled catalog items.
  const productsToWrite = isEnabled
    ? targetProducts.filter((p) => p.isEnabled !== true)
    : targetProducts.filter((p) => p.isEnabled === true);

  if (productsToWrite.length === 0) {
    return { updatedCount: 0 };
  }

  try {
    for (let i = 0; i < productsToWrite.length; i += BATCH_CHUNK_SIZE) {
      const chunk = productsToWrite.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const prod of chunk) {
        const id = sanitizeProductId(prod.id);
        const payload = buildFirestoreProductPayload(
          { ...prod, id, isEnabled: Boolean(isEnabled), isDeleted: false },
          id
        );
        batch.set(doc(db, PRODUCTS_COLLECTION, id), payload);
      }
      await batch.commit();
    }
    return { updatedCount: productsToWrite.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PRODUCTS_COLLECTION);
  }
}

export async function updateProductStockInFirestore(
  product: Product,
  newStock: number
): Promise<Product> {
  assertAdminSignedInForWrite();
  const id = sanitizeProductId(product.id);
  const safeStock = Math.max(0, Math.round(newStock));
  const payload = buildFirestoreProductPayload(
    { ...product, id, stock: safeStock, isDeleted: false },
    id
  );
  const path = `${PRODUCTS_COLLECTION}/${id}`;

  try {
    await setDoc(doc(db, PRODUCTS_COLLECTION, id), payload);
    const { updatedAt: _ts, isDeleted: _del, ...clean } = payload;
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProductInFirestore(product: Product): Promise<void> {
  assertAdminSignedInForWrite();
  const id = sanitizeProductId(product.id);
  const path = `${PRODUCTS_COLLECTION}/${id}`;

  try {
    if (BASE_CATALOG_MAP.has(id)) {
      // Mark base catalog product deleted & disabled in Firestore so deletion syncs across all devices
      const payload = buildFirestoreProductPayload(
        { ...product, id, isEnabled: false, isDeleted: true },
        id
      );
      await setDoc(doc(db, PRODUCTS_COLLECTION, id), payload);
    } else {
      await deleteDoc(doc(db, PRODUCTS_COLLECTION, id));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkImportProductsInFirestore(
  importedProducts: Product[],
  mode: 'merge' | 'replace' = 'merge'
): Promise<{
  success: boolean;
  message: string;
  count: number;
  added: number;
  updated: number;
  products: Product[];
}> {
  assertAdminSignedInForWrite();

  try {
    if (mode === 'replace') {
      const existingSnap = await getDocs(
        query(collection(db, PRODUCTS_COLLECTION), limit(5000))
      );
      const existingDocs = existingSnap.docs;
      for (let i = 0; i < existingDocs.length; i += BATCH_CHUNK_SIZE) {
        const chunk = existingDocs.slice(i, i + BATCH_CHUNK_SIZE);
        const batch = writeBatch(db);
        for (const d of chunk) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
    }

    const writtenProducts: Product[] = [];
    for (let i = 0; i < importedProducts.length; i += BATCH_CHUNK_SIZE) {
      const chunk = importedProducts.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const id = sanitizeProductId(item.id || `prod-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const payload = buildFirestoreProductPayload(
          { ...item, id, isDeleted: false },
          id
        );
        batch.set(doc(db, PRODUCTS_COLLECTION, id), payload);
        const { updatedAt: _ts, isDeleted: _del, ...clean } = payload;
        writtenProducts.push(clean);
      }
      await batch.commit();
    }

    return {
      success: true,
      message: `Saved ${writtenProducts.length} products to Cloud Firestore.`,
      count: writtenProducts.length,
      added: writtenProducts.length,
      updated: 0,
      products: writtenProducts,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PRODUCTS_COLLECTION);
  }
}

export async function resetFirestoreCatalogOverrides(): Promise<{ count: number }> {
  assertAdminSignedInForWrite();

  try {
    const snap = await getDocs(query(collection(db, PRODUCTS_COLLECTION), limit(5000)));
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += BATCH_CHUNK_SIZE) {
      const chunk = docs.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const d of chunk) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
    return { count: VADAMALAI_PRODUCTS.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, PRODUCTS_COLLECTION);
  }
}
