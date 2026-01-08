
import React, { useState, useCallback, useRef } from 'react';
import { 
  FileUp, 
  Files, 
  Trash2, 
  Copy, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Download,
  Search,
  Zap,
  LayoutGrid,
  List as ListIcon,
  ChevronRight
} from 'lucide-react';
import { ScannedFile, ProcessingStatus } from './types';
import { extractTextFromMedia } from './services/geminiService';

const App: React.FC = () => {
  const [files, setFiles] = useState<ScannedFile[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [isProcessingAll, setIsProcessingAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // handleFileUpload processes the input change event to add new files to the list
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = event.target.files;
    if (!selectedFiles) return;

    // Explicitly type 'file' as File to resolve TypeScript inference issues
    const newFiles: ScannedFile[] = Array.from(selectedFiles).map((file: File) => ({
      id: Math.random().toString(36).substring(2, 11),
      file,
      previewUrl: URL.createObjectURL(file),
      status: ProcessingStatus.IDLE,
      progress: 0,
    }));

    setFiles((prev) => [...prev, ...newFiles]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (id: string) => {
    setFiles((prev) => {
      const filtered = prev.filter((f) => f.id !== id);
      const removed = prev.find((f) => f.id === id);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return filtered;
    });
  };

  const processFile = async (id: string) => {
    const fileToProcess = files.find(f => f.id === id);
    if (!fileToProcess || fileToProcess.status === ProcessingStatus.PROCESSING) return;

    setFiles(prev => prev.map(f => f.id === id ? { ...f, status: ProcessingStatus.PROCESSING } : f));

    try {
      const text = await extractTextFromMedia(fileToProcess.file);
      setFiles(prev => prev.map(f => f.id === id ? { 
        ...f, 
        status: ProcessingStatus.COMPLETED, 
        extractedText: text 
      } : f));
    } catch (error: any) {
      setFiles(prev => prev.map(f => f.id === id ? { 
        ...f, 
        status: ProcessingStatus.FAILED, 
        error: error.message 
      } : f));
    }
  };

  const processAll = async () => {
    const pendingFiles = files.filter(f => f.status === ProcessingStatus.IDLE || f.status === ProcessingStatus.FAILED);
    if (pendingFiles.length === 0) return;

    setIsProcessingAll(true);
    // Process in batches of 3 to be respectful of rate limits while still being "bulk"
    for (let i = 0; i < pendingFiles.length; i++) {
      await processFile(pendingFiles[i].id);
    }
    setIsProcessingAll(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    // Could add a toast here
  };

  const downloadResults = () => {
    const completed = files.filter(f => f.status === ProcessingStatus.COMPLETED && f.extractedText);
    if (completed.length === 0) return;

    const combinedText = completed.map(f => `--- FILE: ${f.file.name} ---\n\n${f.extractedText}\n\n`).join('\n');
    const blob = new Blob([combinedText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `omniscan_results_${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredFiles = files.filter(f => 
    f.file.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    f.extractedText?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen p-4 md:p-8 flex flex-col items-center max-w-7xl mx-auto">
      {/* Header */}
      <header className="w-full mb-12 text-center">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20">
            <Zap className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold gradient-text tracking-tight">OmniScan Pro</h1>
        </div>
        <p className="text-slate-400 text-lg max-w-2xl mx-auto">
          Instant bulk text extraction from images and PDFs. <br className="hidden md:block"/> Powered by next-gen Gemini 3 Flash OCR.
        </p>
      </header>

      {/* Action Bar */}
      <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 items-end">
        {/* Upload Area */}
        <div className="col-span-1 md:col-span-2">
          <label className="group relative flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-slate-700 rounded-3xl cursor-pointer hover:border-blue-500/50 hover:bg-slate-800/50 transition-all duration-300 overflow-hidden">
            <div className="flex flex-col items-center justify-center pt-5 pb-6">
              <div className="p-3 bg-slate-800 rounded-xl mb-3 group-hover:scale-110 transition-transform">
                <FileUp className="w-6 h-6 text-blue-400" />
              </div>
              <p className="mb-2 text-sm text-slate-300">
                <span className="font-semibold">Click to upload</span> or drag and drop
              </p>
              <p className="text-xs text-slate-500">PNG, JPG, PDF (Bulk Supported)</p>
            </div>
            <input 
              ref={fileInputRef}
              type="file" 
              className="hidden" 
              multiple 
              accept="image/*,.pdf" 
              onChange={handleFileUpload}
            />
          </label>
        </div>

        {/* Global Controls */}
        <div className="flex flex-col gap-4">
          <button
            onClick={processAll}
            disabled={isProcessingAll || files.length === 0}
            className={`w-full py-4 rounded-2xl font-semibold flex items-center justify-center gap-2 transition-all ${
              isProcessingAll || files.length === 0
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20'
            }`}
          >
            {isProcessingAll ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Zap className="w-5 h-5" />
            )}
            {isProcessingAll ? 'Processing Bulk...' : 'Scan All Files'}
          </button>
          
          <div className="flex gap-2">
            <button 
              onClick={downloadResults}
              disabled={files.filter(f => f.status === ProcessingStatus.COMPLETED).length === 0}
              className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors border border-slate-700"
            >
              <Download className="w-4 h-4" /> Export All
            </button>
            <button 
              onClick={() => setFiles([])}
              className="px-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl transition-colors border border-red-500/20"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter & View Mode */}
      {files.length > 0 && (
        <div className="w-full flex flex-col md:flex-row gap-4 mb-6 items-center justify-between">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="Filter by filename or content..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            />
          </div>
          <div className="flex gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button 
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-slate-800 text-blue-400 shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <LayoutGrid className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-slate-800 text-blue-400 shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <ListIcon className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {files.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <Files className="w-16 h-16 mb-4 opacity-20" />
          <p className="text-lg">No files uploaded yet</p>
          <p className="text-sm">Upload images or PDFs to start scanning</p>
        </div>
      ) : (
        <div className={`w-full ${viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6' : 'flex flex-col gap-4'}`}>
          {filteredFiles.map((file) => (
            <div 
              key={file.id} 
              className={`glass rounded-2xl p-4 flex flex-col transition-all hover:ring-1 hover:ring-blue-500/30 ${
                viewMode === 'list' ? 'flex-row items-center gap-4' : ''
              }`}
            >
              {/* Preview */}
              <div className={`${viewMode === 'list' ? 'w-20 h-20' : 'w-full h-48'} rounded-xl overflow-hidden bg-black/40 mb-4 relative shrink-0`}>
                {file.file.type === 'application/pdf' ? (
                  <div className="w-full h-full flex items-center justify-center bg-red-500/5">
                    <Files className="w-10 h-10 text-red-400/50" />
                  </div>
                ) : (
                  <img src={file.previewUrl} className="w-full h-full object-cover" alt="Preview" />
                )}
                
                {/* Status Badge */}
                <div className="absolute top-2 right-2">
                  {file.status === ProcessingStatus.COMPLETED && <CheckCircle2 className="w-6 h-6 text-emerald-400 drop-shadow-lg" />}
                  {file.status === ProcessingStatus.FAILED && <AlertCircle className="w-6 h-6 text-red-400 drop-shadow-lg" />}
                  {file.status === ProcessingStatus.PROCESSING && <Loader2 className="w-6 h-6 text-blue-400 animate-spin drop-shadow-lg" />}
                </div>
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between mb-2 gap-2">
                  <div className="truncate">
                    <h3 className="text-sm font-semibold truncate text-slate-200">{file.file.name}</h3>
                    <p className="text-xs text-slate-500">{(file.file.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <button 
                    onClick={() => removeFile(file.id)}
                    className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Content / Error */}
                {file.error && (
                  <div className="bg-red-500/10 border border-red-500/20 p-2 rounded-lg mb-3">
                    <p className="text-[10px] text-red-400 font-mono leading-tight">{file.error}</p>
                  </div>
                )}

                {file.extractedText ? (
                  <div className="relative group">
                    <div className="bg-black/30 p-3 rounded-xl max-h-32 overflow-y-auto text-xs text-slate-400 font-mono leading-relaxed scrollbar-hide">
                      {file.extractedText}
                    </div>
                    <button 
                      onClick={() => copyToClipboard(file.extractedText!)}
                      className="absolute top-2 right-2 p-1.5 bg-slate-800 rounded-lg text-slate-400 hover:text-blue-400 opacity-0 group-hover:opacity-100 transition-all border border-slate-700 shadow-lg"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-2">
                    {file.status === ProcessingStatus.IDLE && (
                      <button 
                        onClick={() => processFile(file.id)}
                        className="w-full py-2 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/20 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1"
                      >
                        Start Scan <ChevronRight className="w-3 h-3" />
                      </button>
                    )}
                    {file.status === ProcessingStatus.PROCESSING && (
                      <div className="flex items-center gap-2 text-blue-400 text-xs animate-pulse">
                        <Loader2 className="w-3 h-3 animate-spin" /> Extracting text...
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Footer Info */}
      <footer className="mt-20 w-full pt-8 border-t border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4 text-slate-500 text-sm mb-8">
        <p>&copy; 2024 OmniScan Pro. Fast, Localized Processing.</p>
        <div className="flex gap-6">
          <span className="flex items-center gap-2"><Zap className="w-4 h-4 text-blue-400" /> Gemini 3 Flash</span>
          <span className="flex items-center gap-2"><Files className="w-4 h-4 text-purple-400" /> Multi-format OCR</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
