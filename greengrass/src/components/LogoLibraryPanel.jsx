import React, { useState, useEffect, useCallback } from "react";
import {
  Upload,
  Trash2,
  Download,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  Edit3,
  Check,
  X,
} from "lucide-react";
import { API_HOST, BASE_URL } from "../utils/api";

const PREVIEWABLE_TYPES = new Set(["PNG", "JPG", "JPEG", "WEBP", "SVG"]);
const ACCEPTED_EXTS = ".png,.jpg,.jpeg,.webp,.svg,.pdf,.ai,.eps,.dst";

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function StatusPill({ status }) {
  if (status === "APPROVED") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3" /> Approved
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 border border-red-200">
        <XCircle className="w-3 h-3" /> Needs Revision
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
      <Clock className="w-3 h-3" /> Pending Review
    </span>
  );
}

export default function LogoLibraryPanel() {
  const [logos, setLogos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [logoName, setLogoName] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");

  const fetchLogos = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const res = await fetch(`${BASE_URL}/logos/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load logos");
      setLogos(data.logos || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogos();
  }, [fetchLogos]);

  const handleUpload = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!selectedFile) {
      setError("Please select a logo file to upload.");
      return;
    }

    setUploading(true);
    try {
      const token = localStorage.getItem("token");
      const fd = new FormData();
      fd.append("name", logoName.trim() || selectedFile.name.replace(/\.[^.]+$/, ""));
      fd.append("logo", selectedFile);

      const res = await fetch(`${BASE_URL}/logos/my`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to upload logo");

      setLogoName("");
      setSelectedFile(null);
      setSuccess("Logo uploaded to your library! You can attach it to eligible items at checkout.");
      setTimeout(() => setSuccess(""), 4500);
      fetchLogos();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleRenameSave = async (id) => {
    if (!renameValue.trim()) return;
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/logos/my/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: renameValue.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to rename logo");
      setLogos((prev) => prev.map((l) => (l.id === id ? data.logo : l)));
      setRenamingId(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (logo) => {
    if (!window.confirm(`Delete "${logo.name}" from your Logo Library?`)) return;
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/logos/my/${logo.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete logo");
      setLogos((prev) => prev.filter((l) => l.id !== logo.id));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-gray-800">My Logo Library</h2>
        <p className="text-sm text-gray-500 mt-1">
          Save your club crests, course logos, and embroidery files here to attach to eligible decorated items (such as Soft Coolers and Bag Covers) at checkout.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm">
          {success}
        </div>
      )}

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="bg-amber-50/60 border border-amber-200 rounded-2xl p-6 space-y-4"
      >
        <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
          <Upload className="w-5 h-5 text-[#f9c821]" /> Upload a New Logo
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">
              Logo Name
            </label>
            <input
              type="text"
              placeholder="e.g. Oakmont Primary Crest"
              value={logoName}
              onChange={(e) => setLogoName(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#f9c821]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">
              Logo File *
            </label>
            <input
              type="file"
              accept={ACCEPTED_EXTS}
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setSelectedFile(file);
                if (file && !logoName.trim()) {
                  setLogoName(file.name.replace(/\.[^.]+$/, ""));
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white text-sm file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-[#f9c821]/20 file:text-black file:font-semibold hover:file:bg-[#f9c821]/40"
            />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs text-gray-500">
            Supported formats: <strong>PNG, JPG, WEBP, SVG, PDF, AI, EPS, DST</strong> (max 25 MB)
          </p>
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center justify-center gap-2 bg-[#f9c821] hover:bg-[#e8b71d] text-black font-bold text-sm px-6 py-2.5 rounded-xl shadow-sm transition disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Uploading...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" /> Save to Library
              </>
            )}
          </button>
        </div>
      </form>

      {/* Saved Logos List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-[#f9c821]" />
        </div>
      ) : logos.length === 0 ? (
        <div className="text-center py-14 border-2 border-dashed border-gray-200 rounded-2xl bg-gray-50/70">
          <ImageIcon className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-700 font-semibold">No logos saved yet</p>
          <p className="text-xs text-gray-500 mt-1">
            Upload your first club or course logo above to start building your library.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {logos.map((logo) => {
            const isPreviewable = PREVIEWABLE_TYPES.has((logo.fileType || "").toUpperCase());
            const fullUrl = `${API_HOST}${logo.fileUrl}`;
            const downloadUrl = `${BASE_URL}/logos/${logo.id}/download`;

            return (
              <div
                key={logo.id}
                className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="h-40 bg-gray-100 flex items-center justify-center p-4 relative border-b border-gray-100">
                    {isPreviewable ? (
                      <img
                        src={fullUrl}
                        alt={logo.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center text-gray-500">
                        <FileText className="w-11 h-11 text-[#f9c821] mb-1.5" />
                        <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-white border border-gray-200">
                          {logo.fileType} File
                        </span>
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-black/75 text-white">
                      {logo.fileType}
                    </span>
                    <div className="absolute top-2.5 right-2.5">
                      <StatusPill status={logo.status} />
                    </div>
                  </div>

                  <div className="p-4 space-y-1.5">
                    {renamingId === logo.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="flex-1 px-2.5 py-1 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#f9c821]"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSave(logo.id)}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                          title="Save name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          className="p-1.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <h4 className="font-bold text-gray-900 text-sm truncate" title={logo.name}>
                        {logo.name}
                      </h4>
                    )}

                    <p className="text-xs text-gray-400 truncate" title={logo.originalFileName}>
                      {logo.originalFileName} • {formatBytes(logo.fileSize)}
                    </p>

                    {logo.embtrakDesignNumber && (
                      <p className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded inline-block">
                        Design #: {logo.embtrakDesignNumber}
                      </p>
                    )}

                    {logo.adminNotes && (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 mt-2">
                        <strong>Note:</strong> {logo.adminNotes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs">
                  <span className="text-gray-400">
                    {new Date(logo.createdAt).toLocaleDateString()}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(logo.id);
                        setRenameValue(logo.name);
                      }}
                      className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-200"
                      title="Rename logo"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-200"
                      title="Download original file"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(logo)}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                      title="Delete logo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
