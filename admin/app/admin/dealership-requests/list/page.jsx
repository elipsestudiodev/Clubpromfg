"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import api from "@/lib/api";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHead,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AlertCircle, MoreHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import LoadingSpinner from "@/components/LoadingSpinner/LoadingSpinner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

const columns = [
  { key: "checkbox", label: "" },
  { key: "id", label: "ID" },
  {
    key: "website",
    label: "Storefront",
    render: (row) => (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
          row.website === "quickhop"
            ? "bg-amber-100 text-amber-800 border border-amber-300"
            : "bg-emerald-100 text-emerald-800 border border-emerald-300"
        }`}
      >
        {row.website === "quickhop" ? "Quick Shop" : "Green Grass"}
      </span>
    ),
  },
  { key: "companyName", label: "Company" },
  { key: "contact", label: "Contact" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "location", label: "Location" },
  { key: "showroom", label: "Showroom" },
  {
    key: "status",
    label: "Status",
    render: (row) => (
      <Badge
        variant={
          row.status === "approved"
            ? "default"
            : row.status === "rejected"
            ? "destructive"
            : "secondary"
        }
      >
        {row.status === "approved"
          ? "Approved"
          : row.status === "rejected"
          ? "Rejected"
          : "Pending"}
      </Badge>
    ),
  },
  {
    key: "actions",
    label: "Actions",
    render: (row, { onView, onDelete }) => (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onView(row.id)}>
            View / Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => onDelete(row.id)}
            className="text-red-600"
          >
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  },
];

function DealerRegistrationsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialWebsite = searchParams.get("website") || "all";

  const [websiteFilter, setWebsiteFilter] = useState(initialWebsite);
  const [dealers, setDealers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [singleDeleteId, setSingleDeleteId] = useState(null);
  const [flag, setFlag] = useState(true);

  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 10,
  });

  const [filters, setFilters] = useState({
    search: "",
    sort: "createdAt",
    order: "desc",
  });

  useEffect(() => {
    const queryWebsite = searchParams.get("website");
    if (queryWebsite) {
      setWebsiteFilter(queryWebsite);
      setPagination((prev) => ({ ...prev, currentPage: 1 }));
    }
  }, [searchParams]);

  const fetchDealers = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.currentPage,
        limit: pagination.limit,
        search: filters.search,
        sort: filters.sort,
        order: filters.order,
      };
      if (websiteFilter && websiteFilter !== "all") {
        params.website = websiteFilter;
      }
      const res = await api.get("/dealer-registrations", { params });

      setDealers(res.data.data || []);
      setPagination(res.data.pagination || pagination);
    } catch (err) {
      toast.error("Failed to fetch dealer registrations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDealers();
  }, [pagination.currentPage, pagination.limit, filters, flag, websiteFilter]);

  const handleViewDealer = (id) => {
    router.push(`/admin/dealership-requests/${id}`);
  };

  const handleDeleteDealer = (id) => {
    setSingleDeleteId(id);
    setShowConfirmDialog(true);
  };

  const handleSelectAll = (checked) => {
    setSelectedIds(checked ? dealers.map((d) => d.id) : []);
  };

  const handleSelectRow = (id, checked) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((i) => i !== id)
    );
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) {
      toast.error("No dealers selected");
      return;
    }
    setSingleDeleteId(null);
    setShowConfirmDialog(true);
  };

  const confirmDelete = async () => {
    setIsActionLoading(true);
    try {
      const idsToDelete = singleDeleteId ? [singleDeleteId] : selectedIds;

      await api.delete("/dealer-registrations/bulk", {
        data: { ids: idsToDelete },
      });

      toast.success(
        singleDeleteId
          ? "Dealer registration deleted successfully"
          : `${idsToDelete.length} registrations deleted successfully`
      );

      setSelectedIds([]);
      setSingleDeleteId(null);
      setShowConfirmDialog(false);
      setFlag(!flag);
    } catch (err) {
      toast.error("Failed to delete registration(s)");
    } finally {
      setIsActionLoading(false);
    }
  };

  const handlePageChange = (newPage) => {
    setPagination((prev) => ({ ...prev, currentPage: newPage }));
  };

  const handleLimitChange = (newLimit) => {
    setPagination((prev) => ({
      ...prev,
      limit: parseInt(newLimit),
      currentPage: 1,
    }));
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((prev) => ({ ...prev, currentPage: 1 }));
  };

  const getConfirmDescription = () => {
    if (singleDeleteId) {
      return "Are you sure you want to delete this dealer registration? This action cannot be undone.";
    }
    return `Are you sure you want to delete ${selectedIds.length} dealer registration(s)? This action cannot be undone.`;
  };

  return (
    <div className="space-y-4 sm:space-y-6 p-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold">Dealership Applications</h2>
          <p className="text-sm text-gray-500">
            Review and approve wholesale and dealer applications from Green Grass and Quick Shop
          </p>
        </div>
      </div>

      {/* Website Scope Tabs */}
      <div className="flex border-b border-gray-200 gap-2">
        <button
          onClick={() => { setWebsiteFilter("all"); setPagination(p => ({ ...p, currentPage: 1 })); }}
          className={`py-2 px-4 font-medium text-sm border-b-2 transition-colors ${
            websiteFilter === "all"
              ? "border-blue-600 text-blue-600 font-semibold"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          All Requests
        </button>
        <button
          onClick={() => { setWebsiteFilter("greengrass"); setPagination(p => ({ ...p, currentPage: 1 })); }}
          className={`py-2 px-4 font-medium text-sm border-b-2 transition-colors flex items-center gap-2 ${
            websiteFilter === "greengrass"
              ? "border-emerald-600 text-emerald-700 font-semibold"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
          Green Grass Requests
        </button>
        <button
          onClick={() => { setWebsiteFilter("quickhop"); setPagination(p => ({ ...p, currentPage: 1 })); }}
          className={`py-2 px-4 font-medium text-sm border-b-2 transition-colors flex items-center gap-2 ${
            websiteFilter === "quickhop"
              ? "border-amber-500 text-amber-700 font-semibold"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
          Quick Shop Requests
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 flex-wrap">
        <Input
          placeholder="Search by company, name, email..."
          value={filters.search}
          onChange={(e) => handleFilterChange("search", e.target.value)}
        />
        <Select
          value={filters.sort}
          onValueChange={(v) => handleFilterChange("sort", v)}
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="createdAt">Date Submitted</SelectItem>
            <SelectItem value="companyName">Company Name</SelectItem>
            <SelectItem value="email">Email</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={filters.order}
          onValueChange={(v) => handleFilterChange("order", v)}
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Order" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="asc">Ascending</SelectItem>
            <SelectItem value="desc">Descending</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex gap-2">
          <Button
            variant="destructive"
            onClick={handleBulkDelete}
            disabled={isActionLoading}
          >
            Delete Selected ({selectedIds.length})
          </Button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-8">
          <LoadingSpinner size="lg" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">
                    <Checkbox
                      checked={
                        selectedIds.length === dealers.length &&
                        dealers.length > 0
                      }
                      onCheckedChange={handleSelectAll}
                    />
                  </TableHead>
                  {columns.slice(1).map((col) => (
                    <TableHead key={col.key}>{col.label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {dealers.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="text-center py-12"
                    >
                      <div className="flex flex-col items-center">
                        <AlertCircle className="h-12 w-12 text-gray-400 mb-4" />
                        <p className="text-lg text-gray-600">
                          No dealer registrations found for this storefront
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  dealers.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <Checkbox
                          checked={selectedIds.includes(row.id)}
                          onCheckedChange={(checked) =>
                            handleSelectRow(row.id, checked)
                          }
                        />
                      </TableCell>
                      <TableCell className="font-medium">{row.id}</TableCell>
                      <TableCell>
                        {columns
                          .find((c) => c.key === "website")
                          ?.render(row)}
                      </TableCell>
                      <TableCell>{row.companyName}</TableCell>
                      <TableCell>{`${row.firstName} ${row.lastName}`}</TableCell>
                      <TableCell>{row.email}</TableCell>
                      <TableCell>{row.phone}</TableCell>
                      <TableCell>{`${row.commercialCity}, ${row.commercialState}`}</TableCell>
                      <TableCell>
                        {row.hasShowroom === "yes" ? "Yes" : "No"}
                      </TableCell>
                      <TableCell>
                        {columns
                          .find((c) => c.key === "status")
                          ?.render(row)}
                      </TableCell>

                      <TableCell>
                        {columns
                          .find((c) => c.key === "actions")
                          ?.render(row, {
                            onView: handleViewDealer,
                            onDelete: handleDeleteDealer,
                          })}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {dealers.length > 0 && (
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-6">
              <div className="flex items-center space-x-2 text-sm">
                <p>
                  Showing {(pagination.currentPage - 1) * pagination.limit + 1}{" "}
                  -{" "}
                  {Math.min(
                    pagination.currentPage * pagination.limit,
                    pagination.totalItems
                  )}{" "}
                  of {pagination.totalItems}
                </p>
                <Select
                  value={pagination.limit.toString()}
                  onValueChange={handleLimitChange}
                >
                  <SelectTrigger className="w-[100px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
                <p>per page</p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  disabled={pagination.currentPage === 1}
                  onClick={() => handlePageChange(pagination.currentPage - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm">
                  Page {pagination.currentPage} of {pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  disabled={pagination.currentPage === pagination.totalPages}
                  onClick={() => handlePageChange(pagination.currentPage + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
            <DialogDescription>{getConfirmDescription()}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setShowConfirmDialog(false)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DealerRegistrations() {
  return (
    <Suspense fallback={<LoadingSpinner size="lg" />}>
      <DealerRegistrationsContent />
    </Suspense>
  );
}
