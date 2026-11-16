"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import api from "@/lib/api";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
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
import LoadingSpinner from "@/components/LoadingSpinner/LoadingSpinner";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";

function HeroSectionListContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialWebsite = searchParams.get("website") || "all";

    const [websiteFilter, setWebsiteFilter] = useState(initialWebsite);
    const [heroes, setHeroes] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [singleDeleteId, setSingleDeleteId] = useState(null);
    const [refresh, setRefresh] = useState(false);

    const [page, setPage] = useState(1);
    const [limit] = useState(10);
    const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

    const [search, setSearch] = useState("");

    // Keep filter in sync if query param changes
    useEffect(() => {
        const queryWebsite = searchParams.get("website");
        if (queryWebsite) {
            setWebsiteFilter(queryWebsite);
            setPage(1);
        }
    }, [searchParams]);

    /* ---------------- FETCH ---------------- */
    const fetchHeroes = async () => {
        try {
            setLoading(true);
            const params = { page, limit, search, sort: "createdAt", order: "desc" };
            if (websiteFilter && websiteFilter !== "all") {
                params.website = websiteFilter;
            }
            const res = await api.get("/hero-section/list", { params });

            setHeroes(res.data.data || []);
            setMeta({
                total: res.data.pagination?.total ?? 0,
                totalPages: res.data.pagination?.totalPages ?? 1,
            });
        } catch {
            toast.error("Failed to fetch hero sections");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHeroes();
    }, [page, limit, search, refresh, websiteFilter]);

    /* ---------------- ACTIONS ---------------- */
    const handleView = (id) => {
        router.push(`/admin/hero-sections/${id}`);
    };

    const handleDelete = (id) => {
        setSingleDeleteId(id);
        setConfirmOpen(true);
    };

    const confirmDelete = async () => {
        try {
            setActionLoading(true);
            const ids = singleDeleteId ? [singleDeleteId] : selectedIds;

            await api.post("/hero-section/bulk-delete", { ids });

            toast.success("Hero section(s) deleted");
            setSelectedIds([]);
            setSingleDeleteId(null);
            setRefresh((p) => !p);
        } catch {
            toast.error("Delete failed");
        } finally {
            setActionLoading(false);
            setConfirmOpen(false);
        }
    };

    /* ---------------- CHECKBOX LOGIC ---------------- */
    const toggleAll = (checked) => {
        if (checked) {
            setSelectedIds(heroes.map((h) => h.id));
        } else {
            setSelectedIds([]);
        }
    };

    const toggleOne = (id, checked) => {
        const value = checked === true;
        setSelectedIds((prev) =>
            value ? [...prev, id] : prev.filter((i) => i !== id)
        );
    };

    return (
        <div className="space-y-6 p-4">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold">Hero Banners Management</h2>
                    <p className="text-sm text-gray-500">
                        Manage homepage hero slideshow banners for Green Grass and Quick Shop
                    </p>
                </div>
                <Button onClick={() => router.push(websiteFilter !== "all" ? `/admin/hero-sections/create?website=${websiteFilter}` : "/admin/hero-sections/create")}>
                    Add New Banner
                </Button>
            </div>

            {/* Store Selection Tabs */}
            <div className="flex border-b border-gray-200 gap-2">
                <button
                    onClick={() => { setWebsiteFilter("all"); setPage(1); }}
                    className={`py-2 px-4 font-medium text-sm border-b-2 transition-colors ${
                        websiteFilter === "all"
                            ? "border-blue-600 text-blue-600 font-semibold"
                            : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                >
                    All Banners
                </button>
                <button
                    onClick={() => { setWebsiteFilter("greengrass"); setPage(1); }}
                    className={`py-2 px-4 font-medium text-sm border-b-2 transition-colors flex items-center gap-2 ${
                        websiteFilter === "greengrass"
                            ? "border-emerald-600 text-emerald-700 font-semibold"
                            : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    Green Grass Store
                </button>
                <button
                    onClick={() => { setWebsiteFilter("quickhop"); setPage(1); }}
                    className={`py-2 px-4 font-medium text-sm border-b-2 transition-colors flex items-center gap-2 ${
                        websiteFilter === "quickhop"
                            ? "border-amber-500 text-amber-700 font-semibold"
                            : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    Quick Shop Store
                </button>
            </div>

            {/* Search */}
            <Input
                placeholder="Search by title..."
                value={search}
                onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                }}
            />

            {/* Bulk Delete */}
            {selectedIds.length > 0 && (
                <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
                    Delete Selected ({selectedIds.length})
                </Button>
            )}

            {/* Table */}
            {loading ? (
                <div className="flex justify-center py-10">
                    <LoadingSpinner size="lg" />
                </div>
            ) : (
                <>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-10">
                                    <Checkbox
                                        checked={
                                            selectedIds.length === heroes.length &&
                                            heroes.length > 0
                                        }
                                        onCheckedChange={toggleAll}
                                    />
                                </TableHead>
                                <TableHead>ID</TableHead>
                                <TableHead>Website</TableHead>
                                <TableHead>Title</TableHead>
                                <TableHead>Active</TableHead>
                                <TableHead>Created</TableHead>
                                <TableHead>Actions</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {heroes.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="text-center py-12">
                                        <AlertCircle className="mx-auto mb-2 text-gray-400" />
                                        No hero banners found for this website selection
                                    </TableCell>
                                </TableRow>
                            ) : (
                                heroes.map((hero) => (
                                    <TableRow key={hero.id}>
                                        <TableCell>
                                            <Checkbox
                                                checked={selectedIds.includes(hero.id)}
                                                onCheckedChange={(c) =>
                                                    toggleOne(hero.id, c)
                                                }
                                            />
                                        </TableCell>
                                        <TableCell>{hero.id}</TableCell>
                                        <TableCell>
                                            <span
                                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                    hero.website === "quickhop"
                                                        ? "bg-amber-100 text-amber-800 border border-amber-300"
                                                        : "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                                }`}
                                            >
                                                {hero.website === "quickhop" ? "Quick Shop" : "Green Grass"}
                                            </span>
                                        </TableCell>
                                        <TableCell className="font-medium">{hero.title}</TableCell>
                                        <TableCell>
                                            {hero.isActive ? "✅ Active" : "❌ Inactive"}
                                        </TableCell>
                                        <TableCell>
                                            {new Date(hero.createdAt).toLocaleDateString()}
                                        </TableCell>
                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon">
                                                        <MoreHorizontal />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem
                                                        onClick={() => handleView(hero.id)}
                                                    >
                                                        View / Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="text-red-600"
                                                        onClick={() =>
                                                            handleDelete(hero.id)
                                                        }
                                                    >
                                                        Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>

                    {/* Pagination */}
                    <div className="flex justify-between items-center mt-6">
                        <p className="text-sm text-gray-600">
                            Page {page} of {meta.totalPages} (Total {meta.total})
                        </p>
                        {(page > 1 || page < meta.totalPages) && (
                            <div className="flex gap-2">
                                {page > 1 && (
                                    <Button
                                        variant="outline"
                                        onClick={() => setPage((p) => p - 1)}
                                    >
                                        Previous
                                    </Button>
                                )}
                                {page < meta.totalPages && (
                                    <Button
                                        variant="outline"
                                        onClick={() => setPage((p) => p + 1)}
                                    >
                                        Next
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* Confirm Delete */}
            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Confirm Delete</DialogTitle>
                        <DialogDescription>
                            This action cannot be undone. Are you sure you want to delete the selected banner(s)?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setConfirmOpen(false)}
                            disabled={actionLoading}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={confirmDelete}
                            disabled={actionLoading}
                        >
                            {actionLoading ? "Deleting..." : "Delete"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

export default function HeroSectionList() {
    return (
        <Suspense fallback={<LoadingSpinner size="lg" />}>
            <HeroSectionListContent />
        </Suspense>
    );
}
