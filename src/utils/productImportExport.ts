import { Product } from '../types';

/**
 * Escapes a cell value for standard RFC4180 CSV export.
 */
function escapeCSVCell(value: any): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports products list to RFC4180 CSV string format.
 */
export function exportProductsToCSV(products: Product[]): string {
  const headers = [
    'id',
    'name',
    'category',
    'brand',
    'mrp',
    'price',
    'unit',
    'stock',
    'sku',
    'gstRate',
    'hsnCode',
    'isPopular',
    'isOffer',
    'isOrganic',
    'isOneRupeeZone',
    'image',
    'description',
    'tags'
  ];

  const rows = products.map((p) => [
    escapeCSVCell(p.id),
    escapeCSVCell(p.name),
    escapeCSVCell(p.category),
    escapeCSVCell(p.brand || "Vicky's Fresh"),
    escapeCSVCell(p.mrp || p.price),
    escapeCSVCell(p.price),
    escapeCSVCell(p.unit || '1 unit'),
    escapeCSVCell(p.stock ?? 10),
    escapeCSVCell(p.sku || ''),
    escapeCSVCell(p.gstRate ?? 5),
    escapeCSVCell(p.hsnCode || ''),
    escapeCSVCell(p.isPopular ? 'true' : 'false'),
    escapeCSVCell(p.isOffer ? 'true' : 'false'),
    escapeCSVCell(p.isOrganic ? 'true' : 'false'),
    escapeCSVCell(p.isOneRupeeZone ? 'true' : 'false'),
    escapeCSVCell(p.image || ''),
    escapeCSVCell(p.description || ''),
    escapeCSVCell((p.tags || []).join('; '))
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}

/**
 * Exports products list to formatted JSON string.
 */
export function exportProductsToJSON(products: Product[]): string {
  return JSON.stringify(products, null, 2);
}

/**
 * Triggers a browser file download for text/blob data.
 */
export function downloadFile(content: string, filename: string, mimeType: string = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates sample CSV template string ready for upload.
 */
export function generateProductCSVTemplate(): string {
  const sampleProducts: Product[] = [
    {
      id: 'p-sample-1',
      name: 'Fresh Country Red Tomatoes',
      category: 'Vegetables & Fruits',
      brand: 'Farm Fresh',
      mrp: 45,
      price: 32,
      unit: '1 kg',
      stock: 50,
      sku: 'NMM-TOMATO-1KG',
      gstRate: 0,
      hsnCode: '0702',
      isPopular: true,
      isOffer: true,
      isOrganic: true,
      isOneRupeeZone: false,
      image: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&auto=format&fit=crop&q=80',
      description: 'Plump, juicy naturally ripened farm tomatoes.',
      tags: ['fresh', 'organic', 'vegetable'],
      rating: 4.9,
      reviewsCount: 14
    },
    {
      id: 'p-sample-2',
      name: 'Aromatic Royal Biryani Basmati Rice',
      category: 'Atta, Rice & Dal',
      brand: "Vicky's Selection",
      mrp: 180,
      price: 145,
      unit: '1 kg',
      stock: 35,
      sku: 'NMM-RICE-1KG',
      gstRate: 5,
      hsnCode: '1006',
      isPopular: true,
      isOffer: false,
      isOrganic: false,
      isOneRupeeZone: false,
      image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&auto=format&fit=crop&q=80',
      description: 'Long grain aged basmati rice with rich fragrance.',
      tags: ['rice', 'staples', 'grains'],
      rating: 4.8,
      reviewsCount: 22
    },
    {
      id: 'p-sample-3',
      name: 'Pure Full Cream Farm Milk',
      category: 'Dairy, Bread & Eggs',
      brand: 'Fresh Daily',
      mrp: 38,
      price: 34,
      unit: '500 ml',
      stock: 40,
      sku: 'NMM-MILK-500ML',
      gstRate: 0,
      hsnCode: '0401',
      isPopular: true,
      isOffer: false,
      isOrganic: true,
      isOneRupeeZone: false,
      image: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=500&auto=format&fit=crop&q=80',
      description: 'Fresh pasteurized pure dairy milk from local farms.',
      tags: ['milk', 'dairy', 'breakfast'],
      rating: 4.9,
      reviewsCount: 30
    }
  ];

  return exportProductsToCSV(sampleProducts);
}

/**
 * Parses raw CSV text into an array of string-keyed row objects.
 */
function parseCSVRows(csvText: string): Record<string, string>[] {
  // Strip BOM if present
  let cleanText = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleanText) return [];

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let insideQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentCell += '"';
        i++; // skip escaped quote
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++; // skip LF
      }
      currentRow.push(currentCell.trim());
      if (currentRow.some(c => c.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += char;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some(c => c.length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length < 2) return [];

  // First row is headers
  const rawHeaders = rows[0].map(h => h.trim().toLowerCase());
  const dataRows = rows.slice(1);

  return dataRows.map(row => {
    const rowObj: Record<string, string> = {};
    rawHeaders.forEach((header, index) => {
      if (header) {
        rowObj[header] = row[index] !== undefined ? row[index].trim() : '';
      }
    });
    return rowObj;
  });
}

/**
 * Normalizes common CSV header aliases to standard product fields.
 */
function getHeaderValue(row: Record<string, string>, ...keys: string[]): string {
  for (const k of keys) {
    const normalizedKey = k.toLowerCase().replace(/[\s_-]/g, '');
    for (const [rowKey, val] of Object.entries(row)) {
      const cleanRowKey = rowKey.toLowerCase().replace(/[\s_-]/g, '');
      if (cleanRowKey === normalizedKey && val !== undefined && val !== '') {
        return val;
      }
    }
  }
  return '';
}

/**
 * Parses and validates products from CSV text.
 */
export function parseProductsFromCSV(
  csvText: string,
  defaultCategory: string = 'Grocery & Staples'
): { validProducts: Product[]; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const validProducts: Product[] = [];

  const rawRows = parseCSVRows(csvText);

  if (rawRows.length === 0) {
    errors.push('The CSV file is empty or missing a valid header row.');
    return { validProducts, errors, warnings };
  }

  rawRows.forEach((row, idx) => {
    const rowNumber = idx + 2; // +2 considering 1-based index and header row

    const name = getHeaderValue(row, 'name', 'productname', 'title', 'itemname', 'item');
    if (!name) {
      warnings.push(`Row ${rowNumber}: Skipped because product name is missing.`);
      return;
    }

    const rawPrice = getHeaderValue(row, 'price', 'sellingprice', 'offerprice', 'rate');
    const rawMrp = getHeaderValue(row, 'mrp', 'originalprice', 'regularprice', 'listprice');

    const price = parseFloat(rawPrice);
    const mrp = parseFloat(rawMrp) || price || 0;

    if (isNaN(price) || price <= 0) {
      warnings.push(`Row ${rowNumber} ("${name}"): Invalid or missing price (${rawPrice || 'blank'}). Set to ₹${mrp > 0 ? mrp : 10}.`);
    }

    const finalPrice = !isNaN(price) && price > 0 ? price : (mrp > 0 ? mrp : 10);
    const finalMrp = !isNaN(mrp) && mrp >= finalPrice ? mrp : Math.round(finalPrice * 1.15);

    const category = getHeaderValue(row, 'category', 'categoryname', 'cat', 'department') || defaultCategory;
    const brand = getHeaderValue(row, 'brand', 'brandname', 'manufacturer') || "Vicky's Fresh";
    const unit = getHeaderValue(row, 'unit', 'packsize', 'weight', 'size') || '1 unit';
    
    const rawStock = getHeaderValue(row, 'stock', 'quantity', 'qty', 'inventory');
    const parsedStock = parseInt(rawStock, 10);
    const stock = !isNaN(parsedStock) ? Math.max(0, parsedStock) : 25;

    const sku = getHeaderValue(row, 'sku', 'productcode', 'barcode', 'itemcode') || 
      `NMM-${name.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const id = getHeaderValue(row, 'id', 'productid') || `p-${Date.now()}-${idx}`;

    const rawGst = getHeaderValue(row, 'gstrate', 'gst', 'tax', 'taxrate');
    const parsedGst = parseFloat(rawGst);
    const gstRate = !isNaN(parsedGst) ? parsedGst : 5;

    const hsnCode = getHeaderValue(row, 'hsncode', 'hsn', 'hsnno') || '';

    const isPopular = ['true', 'yes', '1'].includes(getHeaderValue(row, 'ispopular', 'popular', 'trending', 'bestseller').toLowerCase());
    const isOffer = ['true', 'yes', '1'].includes(getHeaderValue(row, 'isoffer', 'offer', 'discount', 'deal').toLowerCase());
    const isOrganic = ['true', 'yes', '1'].includes(getHeaderValue(row, 'isorganic', 'organic', 'natural').toLowerCase());
    const isOneRupeeZone = ['true', 'yes', '1'].includes(getHeaderValue(row, 'isonerupeezone', 'onerupee', 'rupee1').toLowerCase());

    const image = getHeaderValue(row, 'image', 'imageurl', 'photo', 'picture') || 
      'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&auto=format&fit=crop&q=80';

    const description = getHeaderValue(row, 'description', 'desc', 'details', 'about') || 
      `High quality ${name} available at Vicky's Mart.`;

    const rawTags = getHeaderValue(row, 'tags', 'keywords', 'labels');
    const tags = rawTags ? rawTags.split(/[;,|]/).map(t => t.trim()).filter(Boolean) : [];

    const product: Product = {
      id,
      name,
      category,
      brand,
      mrp: finalMrp,
      price: finalPrice,
      unit,
      stock,
      sku,
      gstRate,
      hsnCode,
      isPopular,
      isOffer,
      isOrganic,
      isOneRupeeZone,
      image,
      description,
      tags,
      rating: 4.8,
      reviewsCount: 1
    };

    validProducts.push(product);
  });

  return { validProducts, errors, warnings };
}

/**
 * Parses and validates products from a JSON string or JSON array.
 */
export function parseProductsFromJSON(
  jsonText: string,
  defaultCategory: string = 'Grocery & Staples'
): { validProducts: Product[]; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const validProducts: Product[] = [];

  try {
    const parsed = JSON.parse(jsonText);
    let items: any[] = [];

    if (Array.isArray(parsed)) {
      items = parsed;
    } else if (parsed && Array.isArray(parsed.products)) {
      items = parsed.products;
    } else if (parsed && Array.isArray(parsed.data)) {
      items = parsed.data;
    } else if (parsed && typeof parsed === 'object') {
      items = [parsed];
    } else {
      errors.push('JSON root must be an array of products or an object containing a "products" array.');
      return { validProducts, errors, warnings };
    }

    if (items.length === 0) {
      errors.push('No items found in JSON array.');
      return { validProducts, errors, warnings };
    }

    items.forEach((item, idx) => {
      if (!item || typeof item !== 'object') {
        warnings.push(`Item ${idx + 1}: Invalid item structure skipped.`);
        return;
      }

      const name = item.name || item.title || item.productName || item.itemName;
      if (!name || typeof name !== 'string') {
        warnings.push(`Item ${idx + 1}: Missing name field, skipped.`);
        return;
      }

      const price = parseFloat(item.price ?? item.sellingPrice ?? item.rate);
      const mrp = parseFloat(item.mrp ?? item.originalPrice ?? item.regularPrice) || price || 0;

      const finalPrice = !isNaN(price) && price > 0 ? price : (mrp > 0 ? mrp : 10);
      const finalMrp = !isNaN(mrp) && mrp >= finalPrice ? mrp : Math.round(finalPrice * 1.15);

      const product: Product = {
        id: item.id || `p-${Date.now()}-${idx}`,
        name: String(name).trim(),
        category: String(item.category || item.categoryName || defaultCategory).trim(),
        brand: String(item.brand || item.brandName || "Vicky's Fresh").trim(),
        mrp: finalMrp,
        price: finalPrice,
        unit: String(item.unit || item.packSize || '1 unit').trim(),
        stock: typeof item.stock === 'number' ? Math.max(0, item.stock) : 25,
        sku: String(item.sku || `NMM-${Math.floor(1000 + Math.random() * 9000)}`).trim(),
        gstRate: typeof item.gstRate === 'number' ? item.gstRate : 5,
        hsnCode: item.hsnCode ? String(item.hsnCode).trim() : '',
        isPopular: Boolean(item.isPopular || item.trending),
        isOffer: Boolean(item.isOffer || item.offer),
        isOrganic: Boolean(item.isOrganic || item.organic),
        isOneRupeeZone: Boolean(item.isOneRupeeZone || item.oneRupee),
        image: item.image || item.imageUrl || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&auto=format&fit=crop&q=80',
        description: item.description || `High quality ${name} at Vicky's Mart.`,
        tags: Array.isArray(item.tags) ? item.tags : [],
        rating: typeof item.rating === 'number' ? item.rating : 4.8,
        reviewsCount: typeof item.reviewsCount === 'number' ? item.reviewsCount : 1
      };

      validProducts.push(product);
    });

  } catch (err: any) {
    errors.push(`JSON Syntax Error: ${err.message || 'Invalid JSON format.'}`);
  }

  return { validProducts, errors, warnings };
}
