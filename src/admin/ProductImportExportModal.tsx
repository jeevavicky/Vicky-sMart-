import React, { useState, useRef } from 'react';
import { Product, Category } from '../types';
import { 
  downloadFile, 
  exportProductsToCSV, 
  exportProductsToJSON, 
  generateProductCSVTemplate, 
  parseProductsFromCSV, 
  parseProductsFromJSON 
} from '../utils/productImportExport';
import { 
  X, Upload, Download, FileSpreadsheet, FileText, CheckCircle2, 
  AlertTriangle, Info, RefreshCw, FileUp, Sparkles, Database, 
  ArrowRight, ShieldAlert, Check, Layers
} from 'lucide-react';

interface ProductImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  categories: Category[];
  currentCategoryFilter?: string;
  currentSearchQuery?: string;
  initialTab?: 'import' | 'export';
  onImportSuccess: (importedProducts: Product[], mode: 'merge' | 'replace') => Promise<void>;
}

export const ProductImportExportModal: React.FC<ProductImportExportModalProps> = ({
  isOpen,
  onClose,
  products,
  categories,
  currentCategoryFilter = 'All',
  currentSearchQuery = '',
  initialTab = 'import',
  onImportSuccess
}) => {
  const [activeTab, setActiveTab] = useState<'import' | 'export'>(initialTab);

  React.useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);
  
  // Import States
  const [importFile, setImportFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [parsedProducts, setParsedProducts] = useState<Product[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccessResult, setImportSuccessResult] = useState<{ count: number; mode: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Export States
  const [exportScope, setExportScope] = useState<'all' | 'filtered' | 'category'>('all');
  const [selectedExportCategory, setSelectedExportCategory] = useState<string>(
    categories[0]?.name || 'All'
  );
  const [exportFormat, setExportFormat] = useState<'csv' | 'json'>('csv');

  if (!isOpen) return null;

  // Compute products to export
  const getProductsForExport = (): Product[] => {
    if (exportScope === 'category') {
      return products.filter(p => p.category.toLowerCase() === selectedExportCategory.toLowerCase());
    }
    if (exportScope === 'filtered') {
      let list = [...products];
      if (currentCategoryFilter && currentCategoryFilter !== 'All') {
        list = list.filter(p => p.category.toLowerCase() === currentCategoryFilter.toLowerCase());
      }
      if (currentSearchQuery) {
        const q = currentSearchQuery.toLowerCase().trim();
        list = list.filter(p => 
          p.name.toLowerCase().includes(q) || 
          p.brand.toLowerCase().includes(q) || 
          p.sku.toLowerCase().includes(q)
        );
      }
      return list;
    }
    return products;
  };

  const exportList = getProductsForExport();

  // File Upload Handlers
  const handleFileChange = (file: File) => {
    setImportFile(file);
    setImportSuccessResult(null);
    setParsedProducts([]);
    setParseErrors([]);
    setParseWarnings([]);

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setFileContent(text);
      processFileContent(file.name, text);
    };
    reader.readAsText(file);
  };

  const processFileContent = (fileName: string, content: string) => {
    const isJson = fileName.toLowerCase().endsWith('.json') || content.trim().startsWith('{') || content.trim().startsWith('[');
    
    if (isJson) {
      const result = parseProductsFromJSON(content, categories[0]?.name || 'Grocery & Staples');
      setParsedProducts(result.validProducts);
      setParseErrors(result.errors);
      setParseWarnings(result.warnings);
    } else {
      const result = parseProductsFromCSV(content, categories[0]?.name || 'Grocery & Staples');
      setParsedProducts(result.validProducts);
      setParseErrors(result.errors);
      setParseWarnings(result.warnings);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleDownloadSample = () => {
    const sampleCsv = generateProductCSVTemplate();
    downloadFile(sampleCsv, 'vickys-mart-products-sample-template.csv', 'text/csv;charset=utf-8;');
  };

  const handleExecuteImport = async () => {
    if (parsedProducts.length === 0) return;
    if (importMode === 'replace' && !confirmReplace) {
      setParseErrors(['Please check the confirmation box to replace all existing store products.']);
      return;
    }

    setIsImporting(true);
    setParseErrors([]);
    try {
      await onImportSuccess(parsedProducts, importMode);
      setImportSuccessResult({
        count: parsedProducts.length,
        mode: importMode
      });
      // reset file selection
      setImportFile(null);
      setParsedProducts([]);
    } catch (err: any) {
      setParseErrors([`Import Failed: ${err.message || 'Unknown error during import.'}`]);
    } finally {
      setIsImporting(false);
    }
  };

  const handleExecuteExport = () => {
    const dateStr = new Date().toISOString().split('T')[0];
    const storeSlug = 'vickys-mart-catalog';

    if (exportFormat === 'csv') {
      const csvData = exportProductsToCSV(exportList);
      downloadFile(csvData, `${storeSlug}-${dateStr}.csv`, 'text/csv;charset=utf-8;');
    } else {
      const jsonData = exportProductsToJSON(exportList);
      downloadFile(jsonData, `${storeSlug}-${dateStr}.json`, 'application/json;charset=utf-8;');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 px-6 py-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shadow-inner">
              <Database className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight leading-snug">Product Catalog Manager</h2>
              <p className="text-xs text-emerald-100 font-medium">Bulk Import & Export Grocery Items via CSV / JSON</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50/80 px-6 pt-3 shrink-0 gap-2">
          <button
            onClick={() => setActiveTab('import')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-t-xl font-extrabold text-xs transition-all ${
              activeTab === 'import'
                ? 'bg-white text-emerald-800 border-t-2 border-x border-slate-200 shadow-2xs -mb-px'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
            }`}
          >
            <FileUp className="w-4 h-4 text-emerald-600" />
            <span>Import Products</span>
            {parsedProducts.length > 0 && (
              <span className="bg-emerald-100 text-emerald-800 text-[10px] px-1.5 py-0.5 rounded-full font-black">
                {parsedProducts.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('export')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-t-xl font-extrabold text-xs transition-all ${
              activeTab === 'export'
                ? 'bg-white text-emerald-800 border-t-2 border-x border-slate-200 shadow-2xs -mb-px'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
            }`}
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>Export Catalog</span>
            <span className="bg-slate-200 text-slate-700 text-[10px] px-1.5 py-0.5 rounded-full font-black">
              {products.length}
            </span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          
          {/* ===================== TAB 1: IMPORT ===================== */}
          {activeTab === 'import' && (
            <div className="space-y-5">
              
              {/* Success Banner if import completed */}
              {importSuccessResult && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3 animate-in fade-in">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-extrabold text-xs text-emerald-900">
                      Successfully imported {importSuccessResult.count} products!
                    </h4>
                    <p className="text-xs text-emerald-700 mt-0.5">
                      {importSuccessResult.mode === 'replace'
                        ? 'Store catalog has been completely updated with the imported items.'
                        : 'New products were added and existing items were updated.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Sample Template & Help Header */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-amber-50/60 border border-amber-200/80 rounded-2xl">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-amber-950">Need a ready-made format?</p>
                    <p className="text-[11px] text-amber-800">Download our formatted CSV template with sample vegetables, grains, and dairy items.</p>
                  </div>
                </div>
                <button
                  onClick={handleDownloadSample}
                  className="px-3.5 py-2 bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-900 font-extrabold text-xs rounded-xl shadow-2xs transition-all flex items-center gap-1.5 shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                  <span>Download Sample CSV</span>
                </button>
              </div>

              {/* Drag and Drop Zone */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-emerald-600 bg-emerald-50/70 scale-[0.99]'
                    : importFile
                      ? 'border-emerald-500 bg-emerald-50/30'
                      : 'border-slate-300 hover:border-emerald-500 hover:bg-slate-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.json,.txt"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleFileChange(e.target.files[0]);
                    }
                  }}
                />

                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-xs">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-slate-800">
                      {importFile ? importFile.name : 'Click to browse or drop CSV / JSON file here'}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Supports comma-separated <span className="font-semibold text-emerald-700">.csv</span> or structured <span className="font-semibold text-emerald-700">.json</span> files
                    </p>
                  </div>
                </div>
              </div>

              {/* Parsed Results Overview */}
              {importFile && (
                <div className="space-y-4">
                  {/* Stats Bar */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Detected Items</span>
                      <p className="text-lg font-black text-slate-900">{parsedProducts.length}</p>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                      <span className="text-[10px] font-bold text-emerald-700 uppercase">Valid Rows</span>
                      <p className="text-lg font-black text-emerald-800">{parsedProducts.length}</p>
                    </div>
                    <div className={`rounded-xl p-3 text-center border ${
                      parseWarnings.length > 0 ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Warnings / Skipped</span>
                      <p className={`text-lg font-black ${parseWarnings.length > 0 ? 'text-amber-700' : 'text-slate-700'}`}>
                        {parseWarnings.length}
                      </p>
                    </div>
                  </div>

                  {/* Errors / Warnings List */}
                  {(parseErrors.length > 0 || parseWarnings.length > 0) && (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5 max-h-32 overflow-y-auto">
                      <div className="flex items-center gap-1.5 text-amber-900 font-bold text-xs">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Parser Notices:</span>
                      </div>
                      {parseErrors.map((err, i) => (
                        <p key={`err-${i}`} className="text-xs text-rose-700 font-semibold">• {err}</p>
                      ))}
                      {parseWarnings.map((warn, i) => (
                        <p key={`warn-${i}`} className="text-[11px] text-amber-800">• {warn}</p>
                      ))}
                    </div>
                  )}

                  {/* Preview Table of Parsed Products */}
                  {parsedProducts.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                          Data Preview ({Math.min(5, parsedProducts.length)} of {parsedProducts.length} items)
                        </h4>
                        <span className="text-[10px] text-slate-500 font-medium">Ready to import</span>
                      </div>

                      <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                        <div className="overflow-x-auto max-h-48">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-100 text-slate-600 font-bold text-[10px] uppercase border-b border-slate-200 sticky top-0">
                              <tr>
                                <th className="p-2">Item Name</th>
                                <th className="p-2">Category</th>
                                <th className="p-2">Price</th>
                                <th className="p-2">MRP</th>
                                <th className="p-2">Stock</th>
                                <th className="p-2">Unit</th>
                                <th className="p-2">SKU</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium bg-white text-slate-700">
                              {parsedProducts.slice(0, 5).map((p, idx) => (
                                <tr key={idx} className="hover:bg-slate-50">
                                  <td className="p-2 font-bold text-slate-900 truncate max-w-[160px]">{p.name}</td>
                                  <td className="p-2"><span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px]">{p.category}</span></td>
                                  <td className="p-2 font-black text-emerald-700">₹{p.price}</td>
                                  <td className="p-2 text-slate-400 line-through">₹{p.mrp}</td>
                                  <td className="p-2 font-bold">{p.stock}</td>
                                  <td className="p-2 text-[11px] text-slate-500">{p.unit}</td>
                                  <td className="p-2 text-[10px] font-mono">{p.sku}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Import Mode Radio Select */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                    <p className="text-xs font-black text-slate-900 uppercase tracking-wide">Select Import Action Mode:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label 
                        onClick={() => setImportMode('merge')}
                        className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                          importMode === 'merge'
                            ? 'bg-emerald-50/80 border-emerald-600 ring-1 ring-emerald-600'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="importMode"
                          checked={importMode === 'merge'}
                          onChange={() => setImportMode('merge')}
                          className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                        />
                        <div>
                          <span className="text-xs font-black text-slate-900 block">Merge & Update (Recommended)</span>
                          <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                            Updates existing products with matching SKU/ID and appends all new items.
                          </span>
                        </div>
                      </label>

                      <label 
                        onClick={() => setImportMode('replace')}
                        className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                          importMode === 'replace'
                            ? 'bg-rose-50/80 border-rose-600 ring-1 ring-rose-600'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="importMode"
                          checked={importMode === 'replace'}
                          onChange={() => setImportMode('replace')}
                          className="mt-0.5 text-rose-600 focus:ring-rose-500"
                        />
                        <div>
                          <span className="text-xs font-black text-slate-900 block">Replace Entire Catalog</span>
                          <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                            Removes all current products and resets the store catalog with this imported file.
                          </span>
                        </div>
                      </label>
                    </div>

                    {importMode === 'replace' && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-900 text-xs font-bold animate-in fade-in">
                        <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={confirmReplace}
                            onChange={(e) => setConfirmReplace(e.target.checked)}
                            className="rounded text-rose-600 focus:ring-rose-500"
                          />
                          <span>I confirm that I want to replace all current store products.</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setImportFile(null);
                        setParsedProducts([]);
                        setParseErrors([]);
                        setParseWarnings([]);
                      }}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-extrabold text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      Clear File
                    </button>
                    <button
                      type="button"
                      disabled={parsedProducts.length === 0 || isImporting || (importMode === 'replace' && !confirmReplace)}
                      onClick={handleExecuteImport}
                      className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-black text-xs shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                    >
                      {isImporting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Importing Products...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Complete Import ({parsedProducts.length} Items)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ===================== TAB 2: EXPORT ===================== */}
          {activeTab === 'export' && (
            <div className="space-y-5">
              
              {/* Export Info Box */}
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
                <Info className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-extrabold text-xs text-emerald-950">Full-Fidelity Store Export</h4>
                  <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                    Export your complete inventory or selected category into CSV (spreadsheet ready for Excel / Google Sheets) or JSON for full store migration and backups.
                  </p>
                </div>
              </div>

              {/* Scope Selection */}
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-900 uppercase tracking-wide block">
                  1. Choose Products Scope to Export:
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setExportScope('all')}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      exportScope === 'all'
                        ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-900">All Products</span>
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                        {products.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">Complete store catalog</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportScope('filtered')}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      exportScope === 'filtered'
                        ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-900">Current View</span>
                      <span className="bg-slate-100 text-slate-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                        {exportScope === 'filtered' ? exportList.length : 'Filtered'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">Search & category filters</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportScope('category')}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      exportScope === 'category'
                        ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-900">By Category</span>
                      <Layers className="w-3.5 h-3.5 text-emerald-700" />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">Pick a specific department</p>
                  </button>
                </div>

                {exportScope === 'category' && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-700">Select Category:</span>
                    <select
                      value={selectedExportCategory}
                      onChange={(e) => setSelectedExportCategory(e.target.value)}
                      className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name} ({products.filter(p => p.category === c.name).length} items)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Format Selection */}
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-900 uppercase tracking-wide block">
                  2. Select File Format:
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExportFormat('csv')}
                    className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                      exportFormat === 'csv'
                        ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs font-black text-slate-900 block">CSV (.csv) - Spreadsheet</span>
                      <span className="text-[11px] text-slate-500 mt-0.5 block">
                        Compatible with Microsoft Excel, Google Sheets, LibreOffice, and ERP tools.
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportFormat('json')}
                    className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                      exportFormat === 'json'
                        ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs font-black text-slate-900 block">JSON (.json) - Full Data</span>
                      <span className="text-[11px] text-slate-500 mt-0.5 block">
                        Raw structured catalog with tags, rating, GST and complete metadata.
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Columns Included Summary */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                <p className="text-[11px] font-extrabold text-slate-700 uppercase">Export Columns Included:</p>
                <div className="flex flex-wrap gap-1.5">
                  {['Product ID', 'Name', 'Category', 'Brand', 'Price', 'MRP', 'Unit', 'Stock Qty', 'SKU', 'GST Rate', 'HSN Code', 'Tags', 'Image URL', 'Description'].map((col) => (
                    <span key={col} className="bg-white border border-slate-200 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-md shadow-2xs">
                      {col}
                    </span>
                  ))}
                </div>
              </div>

              {/* Download Action Button */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-600">
                  Total Items to Download: <span className="font-black text-emerald-800 text-sm">{exportList.length}</span>
                </div>
                <button
                  type="button"
                  onClick={handleExecuteExport}
                  disabled={exportList.length === 0}
                  className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-black text-xs shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Download {exportFormat.toUpperCase()} File ({exportList.length} Products)</span>
                </button>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>Vicky&apos;s Mart Catalog Manager</span>
          <button
            onClick={onClose}
            className="font-extrabold text-slate-700 hover:text-slate-900"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
