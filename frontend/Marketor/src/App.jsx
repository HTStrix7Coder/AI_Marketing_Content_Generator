import React, { useState, useEffect } from 'react';
import axios from 'axios';

// ----------------------------------
// 1. API HELPER FUNCTIONS
// ----------------------------------
const API_URL = 'http://localhost:8000';

const startGeneration = async (description, platform) => {
  const response = await axios.post(`${API_URL}/generate`, { description, platform });
  return response.data;
};

const checkStatus = async (promptId) => {
  const response = await axios.get(`${API_URL}/status/${promptId}`);
  return response.data;
};

// ----------------------------------
// 2. ICON COMPONENTS
// ----------------------------------
const SparkleIcon = ({ className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6.343 6.343l2.829-2.829m11.314 0l-2.829 2.829M12 21v-4m-2-2h4m5.657-2.828l-2.829-2.829M17.657 6.343l-2.829 2.829" />
  </svg>
);
const CopyIcon = ({ className }) => ( <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>);
const DownloadIcon = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>);

// ----------------------------------
// 3. UI SUB-COMPONENTS
// ----------------------------------
const Header = () => (
  <header className="absolute top-0 left-0 w-full p-4 flex justify-between items-center bg-black/20 backdrop-blur-sm">
    <div className="flex items-center gap-2">
      <SparkleIcon className="w-8 h-8 text-purple-400" />
      <h1 className="text-xl font-bold text-white">PixelSpark AI</h1>
    </div>
    <div className="flex items-center gap-4">
      <div className="text-sm text-gray-300 bg-gray-700/50 px-3 py-1 rounded-full">
        Credits Left: <span className="font-bold text-white">10</span>
      </div>
      <button className="px-4 py-2 text-sm font-semibold bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors">
        Sign In
      </button>
    </div>
  </header>
);

const Loader = () => (<div className="flex flex-col items-center justify-center space-y-4"><div className="w-12 h-12 border-4 border-white border-t-transparent border-solid rounded-full animate-spin"></div><p className="mt-4 text-white/90">Processing image... this can take several minutes.</p></div>);

const GeneratorForm = ({ description, setDescription, platform, setPlatform, handleSubmit, isLoading }) => (
  <form onSubmit={handleSubmit} className="bg-white/10 backdrop-blur-lg border border-white/20 rounded-xl shadow-2xl p-8 w-full max-w-md space-y-6 transform hover:scale-105 transition-transform duration-300">
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-2">Product Description</label>
      <input
        type="text"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="e.g., Eco-friendly backpack for adventurers"
        className="w-full px-4 py-2 bg-white/90 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition text-gray-900" // <-- TEXT COLOR FIX
        required
      />
    </div>
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-2">Platform</label>
      <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="w-full px-4 py-2 bg-white/90 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition text-gray-900">
        <option>Instagram</option> <option>LinkedIn</option> <option>Twitter</option> <option>Facebook</option>
      </select>
    </div>
    <button type="submit" disabled={isLoading} className={`w-full py-3 px-4 rounded-lg text-white font-semibold transition-all duration-300 flex items-center justify-center gap-2 ${isLoading ? 'bg-gray-500 cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5'}`}>
      <SparkleIcon className="w-5 h-5" />
      <span>{isLoading ? 'Generating Magic...' : 'Generate Post!'}</span>
    </button>
  </form>
);

const ResultCard = ({ caption, imageUrl, showToast }) => {
  const handleCopy = () => {
    navigator.clipboard.writeText(caption);
    showToast('Caption copied to clipboard!');
  };
  const handleDownload = () => { const link = document.createElement('a'); link.href = imageUrl; link.download = 'generated-marketing-image.png'; document.body.appendChild(link); link.click(); document.body.removeChild(link);};
  return (
    <div className="mt-12 w-full max-w-md bg-white rounded-xl shadow-2xl p-6 animate-fade-in"><h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center gap-2">Your Generated Post 🎉</h2><div className="border border-gray-200 rounded-lg overflow-hidden"><img src={imageUrl} alt="Generated graphic" className="w-full h-auto" /><div className="p-4 bg-gray-50 space-y-3"><p className="text-gray-800 font-medium">{caption}</p></div></div><div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3"><button onClick={handleCopy} className="w-full py-2 px-4 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 transition-all flex items-center justify-center gap-2"><CopyIcon className="w-5 h-5" /><span>Copy Caption</span></button><button onClick={handleDownload} className="w-full py-2 px-4 bg-green-500 text-white font-semibold rounded-lg hover:bg-green-600 transition-all shadow-md flex items-center justify-center gap-2"><DownloadIcon className="w-5 h-5" /><span>Download Image</span></button></div></div>
  );
};

const stripMarkdown = (text) => {
  if (!text) return '';
  // This regular expression finds and removes **, *, and - characters globally
  return text.replace(/\*\*|\*|-/g, '');
};

const HistoryGallery = () => (
    <div className="mt-12 w-full max-w-4xl animate-fade-in">
        <h2 className="text-2xl font-bold text-white mb-4">Generation History</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(id => (
                <div key={id} className="bg-white/10 p-2 rounded-lg shadow-lg hover:scale-105 transition-transform duration-300">
                    <img src={`https://picsum.photos/seed/${id}/300/300`} alt={`History item ${id}`} className="rounded-md"/>
                </div>
            ))}
        </div>
    </div>
);

const Toast = ({ message }) => (<div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-6 py-3 rounded-full shadow-lg animate-fade-in-out">{message}</div>);

// ----------------------------------
// 4. MAIN APP COMPONENT
// ----------------------------------
function App() {
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState('Instagram');
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [promptId, setPromptId] = useState(null);
  const [error, setError] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (message) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(''), 3000); // Hide after 3 seconds
  };

  useEffect(() => {
    if (!promptId || !isLoading) return;
    const interval = setInterval(async () => {
      try {
        const statusData = await checkStatus(promptId);
        if (statusData.status === 'completed') {
          const fullImageUrl = `data:image/png;base64,${statusData.image}`;
          setResult({ ...result, imageUrl: fullImageUrl });
          setIsLoading(false);
          setPromptId(null);
          clearInterval(interval);
        } else if (statusData.status === 'error') {
          setError(`Generation failed: ${statusData.message}`);
          setIsLoading(false);
          setPromptId(null);
          clearInterval(interval);
        }
      } catch (err) { setError("Error checking status."); setIsLoading(false); setPromptId(null); clearInterval(interval); }
    }, 10000);
    return () => clearInterval(interval);
  }, [promptId, isLoading, result]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setResult(null);
    setError('');
    try {
      const data = await startGeneration(description, platform);
      const cleanCaption = stripMarkdown(data.caption);
      setResult({ caption: cleanCaption, imageUrl: null });
      setPromptId(data.prompt_id);
    } catch (err) {
      console.error("Failed to start generation:", err);
      setError("Failed to start the generation process. Check the console for details.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-blue-900 flex flex-col items-center justify-center p-6 pt-24 text-white">
      <Header/>
       <header className="text-center mb-8">
        <h2 className="text-4xl font-bold text-white drop-shadow-lg">
          AI Marketing Magic
        </h2>
        <p className="text-lg text-white/70 mt-2">
          Create stunning Social Media Posts in Minutes powered by Stable Diffusion 3.5!
        </p>
      </header>
      <GeneratorForm description={description} setDescription={setDescription} platform={platform} setPlatform={setPlatform} handleSubmit={handleSubmit} isLoading={isLoading} />
      {isLoading && <div className="mt-8"><Loader /></div>}
      {error && <p className="mt-4 bg-red-500/20 text-red-300 font-bold p-3 rounded-lg">Error: {error}</p>}
      {!isLoading && result?.imageUrl && (<ResultCard caption={result.caption} imageUrl={result.imageUrl} showToast={showToast} />)}
      {!isLoading && !result && <HistoryGallery />}
      {toastMessage && <Toast message={toastMessage} />}
    </div>
  );
}

export default App;