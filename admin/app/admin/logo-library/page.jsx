"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import api, { formDataApi } from "@/lib/api";
import { baseUrl } from "@/lib/const";
import LoadingSpinner from "@/components/LoadingSpinner/LoadingSpinner";
import {
  Upload,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  Trash2,
  Search,
  FileText,
  Image as ImageIcon,
  Plus,
  X,
  Edit3,
  RefreshCw,
} from "lucide-react";

const PREVIEWABLE_TYPES = new Set(["PNG", "JPG", "JPEG", "WEBP", "SVG"]);
const ACCEPTED_FILE_EXTENSIONS = ".png,.jpg,.jpeg,.webp,.svg,.pdf,.ai,.eps,.dst";

function formatFileSize(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function StatusBadge({ status }) {
  if (status === "APPROVED") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <CheckCircle2 className="w-3.5 h-3.5" /> Approved
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
        <XCircle className="w-3.5 h-3.5" /> Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
      <Clock className="w-3.5 h-3.5" /> Pending Review
    </span>
  );
}

export default function AdminLogoLibraryPage() {
  const [logos, setLogos] = useState([]);
  const [summary, setSummary] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [customerFilter, setCustomerFilter] = useState("ALL");

  // Upload modal state
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadCustomerId, setUploadCustomerId] = useState("");
  const [uploadName, setUploadName] = useState("");
  const [uploadEmbtrakId, setUploadEmbtrakId] = useState("");
  const [uploadNotes, setUploadNotes] = useState("");
  const [uploadFile, setUploadFile] = useState(null);

  // Review / Edit modal state
  const [editingLogo, setEditingLogo] = useState(null);
  const [editName, setEditName] = useState("");
  const [editStatus, setEditStatus] = useState("APPROVED");
  const [editNotes, setEditNotes] = useState("");
  const [editEmbtrak, setEditEmbtrak] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchLogos = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (customerFilter !== "ALL") params.set("customerId", customerFilter);

      const res = await api.get(`/admin/logos?${params.toString()}`);
      setLogos(res.data.logos || []);
      if (res.data.summary) setSummary(res.data.summary);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load user logos");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, customerFilter]);

  const fetchCustomers = useCallback(async () => {
    try {
      const res = await api.get("/customer");
      const list = Array.isArray(res.data) ? res.data : res.data?.data || res.data?.customers || [];
      setCustomers(list);
    } catch (err) {
      console.warn("Failed to load customers for logo library:", err);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchLogos();
    }, 200);
    return () => clearTimeout(t);
  }, [fetchLogos]);

  const handleAdminUpload = async (e) => {
    e.preventDefault();
    if (!uploadCustomerId) {
      toast.error("Please select a customer");
      return;
    }
    if (!uploadFile) {
      toast.error("Please select a logo file to upload");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("customerId", uploadCustomerId);
      fd.append("name", uploadName.trim() || uploadFile.name.replace(/\.[^.]+$/, ""));
      fd.append("status", "APPROVED");
      if (uploadEmbtrakId.trim()) fd.append("embtrakDesignNumber", uploadEmbtrakId.trim());
      if (uploadNotes.trim()) fd.append("adminNotes", uploadNotes.trim());
      fd.append("logo", uploadFile);

      await formDataApi.post("/admin/logos", fd);
      toast.success("Logo uploaded and approved for customer");
      setShowUploadForm(false);
      setUploadCustomerId("");
      setUploadName("");
      setUploadEmbtrakId("");
      setUploadNotes("");
      setUploadFile(null);
      fetchLogos();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to upload logo");
    } finally {
      setUploading(false);
    }
  };

  const handleQuickStatus = async (logo, newStatus) => {
    try {
      let adminNotes = logo.adminNotes || "";
      if (newStatus === "REJECTED") {
        const reason = window.prompt("Optional reason / feedback for rejecting this logo:", adminNotes);
        if (reason === null) return; // cancelled
        adminNotes = reason;
      }

      await api.patch(`/admin/logos/${logo.id}`, { status: newStatus, adminNotes });
      toast.success(`Logo marked as ${newStatus}`);
      fetchLogos();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to update logo status");
    }
  };

  const openEditModal = (logo) => {
    setEditingLogo(logo);
    setEditName(logo.name || "");
    setEditStatus(logo.status || "PENDING");
    setEditNotes(logo.adminNotes || "");
    setEditEmbtrak(logo.embtrakDesignNumber || "");
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingLogo) return;
    setSavingEdit(true);
    try {
      await api.patch(`/admin/logos/${editingLogo.id}`, {
        name: editName.trim(),
        status: editStatus,
        adminNotes: editNotes.trim(),
        embtrakDesignNumber: editEmbtrak.trim(),
      });
      toast.success("Logo updated");
      setEditingLogo(null);
      fetchLogos();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to save changes");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (logo) => {
    if (!window.confirm(`Delete "${logo.name}" from ${logo.customer?.fullName || "customer"}'s library?`)) {
      return;
    }
    try {
      await api.delete(`/admin/logos/${logo.id}`);
      toast.success("Logo deleted");
      fetchLogos();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to delete logo");
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">User Logo Library (Green Grass)</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review, approve, download, or upload custom embroidery &amp; decoration logos for Green Grass customers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={fetchLogos} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={() => setShowUploadForm((prev) => !prev)}>
            {showUploadForm ? <X className="w-4 h-4 mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
            {showUploadForm ? "Close Upload Form" : "Upload Logo for Customer"}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground uppercase">Total Logos</p>
            <p className="text-2xl font-bold mt-1">{summary.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-amber-600 uppercase">Pending Review</p>
            <p className="text-2xl font-bold mt-1 text-amber-700">{summary.pending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-emerald-600 uppercase">Approved</p>
            <p className="text-2xl font-bold mt-1 text-emerald-700">{summary.approved}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-red-600 uppercase">Rejected</p>
            <p className="text-2xl font-bold mt-1 text-red-700">{summary.rejected}</p>
          </CardContent>
        </Card>
      </div>

      {/* Upload on Behalf of Customer Form */}
      {showUploadForm && (
        <Card className="border-amber-300 bg-amber-50/40 dark:bg-amber-950/20">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Upload className="w-4 h-4" /> Upload Logo on Customer&apos;s Behalf (Auto-Approved)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdminUpload} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Customer *</Label>
                <Select value={uploadCustomerId} onValueChange={setUploadCustomerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a customer..." />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.fullName} ({c.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Logo Name *</Label>
                <Input
                  placeholder="e.g. Pine Valley Primary Crest"
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                />
              </div>
              <div>
                <Label>Logo File * (PNG, JPG, WEBP, SVG, PDF, AI, EPS, DST — max 25MB)</Label>
                <Input
                  type="file"
                  accept={ACCEPTED_FILE_EXTENSIONS}
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setUploadFile(file);
                    if (file && !uploadName.trim()) {
                      setUploadName(file.name.replace(/\.[^.]+$/, ""));
                    }
                  }}
                />
              </div>
              <div>
                <Label>EmbTrak Design # (Optional)</Label>
                <Input
                  placeholder="e.g. ET-10482"
                  value={uploadEmbtrakId}
                  onChange={(e) => setUploadEmbtrakId(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <Label>Admin Notes (Optional)</Label>
                <Input
                  placeholder="Stitch count, thread color notes, or placement instructions"
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowUploadForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={uploading}>
                  {uploading ? "Uploading..." : "Upload & Approve Logo"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="pt-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                className="pl-9"
                placeholder="Search logo name, customer, email, EmbTrak #..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="PENDING">Pending Review</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Select value={customerFilter} onValueChange={setCustomerFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by customer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Customers</SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.fullName} ({c.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Logos Grid / List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : logos.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <ImageIcon className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No logos found matching your filters.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {logos.map((logo) => {
            const isPreviewable = PREVIEWABLE_TYPES.has((logo.fileType || "").toUpperCase());
            const fullUrl = `${baseUrl}${logo.fileUrl}`;
            const downloadUrl = `${baseUrl}/api/logos/${logo.id}/download`;

            return (
              <Card key={logo.id} className="overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="h-44 bg-gray-100 dark:bg-gray-800 flex items-center justify-center p-4 relative border-b">
                    {isPreviewable ? (
                      <img
                        src={fullUrl}
                        alt={logo.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-gray-600 dark:text-gray-300">
                        <FileText className="w-12 h-12 mb-2 text-amber-500" />
                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 bg-white dark:bg-gray-700 border rounded">
                          {logo.fileType} File
                        </span>
                      </div>
                    )}
                    <span className="absolute top-2 left-2 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-black/75 text-white">
                      {logo.fileType} • {formatFileSize(logo.fileSize)}
                    </span>
                    <div className="absolute top-2 right-2">
                      <StatusBadge status={logo.status} />
                    </div>
                  </div>

                  <CardContent className="pt-4 space-y-2">
                    <div>
                      <h3 className="font-semibold text-base truncate" title={logo.name}>
                        {logo.name}
                      </h3>
                      <p className="text-xs text-muted-foreground truncate" title={logo.originalFileName}>
                        {logo.originalFileName}
                      </p>
                    </div>

                    <div className="text-xs space-y-1 pt-2 border-t">
                      <p>
                        <strong>Customer:</strong> {logo.customer?.fullName || "Unknown"}
                      </p>
                      <p className="text-muted-foreground truncate">{logo.customer?.email}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <span className="px-2 py-0.5 rounded bg-muted text-[11px]">
                          Uploaded by: {logo.uploadedBy}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-muted text-[11px]">
                          Orders: {logo._count?.orderItemLogos || 0}
                        </span>
                        {logo.embtrakDesignNumber && (
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-medium">
                            EmbTrak: {logo.embtrakDesignNumber}
                          </span>
                        )}
                      </div>
                      {logo.adminNotes && (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2 mt-2">
                          <strong>Notes:</strong> {logo.adminNotes}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </div>

                <div className="px-4 py-3 bg-muted/40 border-t flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {logo.status !== "APPROVED" && (
                      <Button
                        size="sm"
                        className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => handleQuickStatus(logo, "APPROVED")}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve
                      </Button>
                    )}
                    {logo.status !== "REJECTED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-xs text-red-600 border-red-200 hover:bg-red-50"
                        onClick={() => handleQuickStatus(logo, "REJECTED")}
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      title="Edit details & EmbTrak #"
                      onClick={() => openEditModal(logo)}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-md hover:bg-accent"
                      title="Download original file"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-red-500 hover:text-red-700"
                      title="Delete logo"
                      onClick={() => handleDelete(logo)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit / Review Modal */}
      {editingLogo && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Edit Logo Details</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setEditingLogo(null)}>
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <Label>Logo Name</Label>
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} required />
                </div>
                <div>
                  <Label>Approval Status</Label>
                  <Select value={editStatus} onValueChange={setEditStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDING">Pending Review</SelectItem>
                      <SelectItem value="APPROVED">Approved</SelectItem>
                      <SelectItem value="REJECTED">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>EmbTrak Design Number</Label>
                  <Input
                    placeholder="e.g. ET-10482"
                    value={editEmbtrak}
                    onChange={(e) => setEditEmbtrak(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Admin Notes / Customer Feedback</Label>
                  <Textarea
                    rows={3}
                    placeholder="Visible to customer if rejected or needs artwork revision..."
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setEditingLogo(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingEdit}>
                    {savingEdit ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
