"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import api from "@/lib/api";
import LoadingSpinner from "@/components/LoadingSpinner/LoadingSpinner";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

function StaticPageSeoContent() {
    const searchParams = useSearchParams();
    const initialWebsite = searchParams.get("website") || "greengrass";

    const [selectedWebsite, setSelectedWebsite] = useState(initialWebsite);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [selectedPage, setSelectedPage] = useState("home");
    const [seoData, setSeoData] = useState({
        home: { seoTitle: "", seoDescription: "", seoKeywords: "", slug: "home" },
        shop: { seoTitle: "", seoDescription: "", seoKeywords: "", slug: "shop" },
        contact: { seoTitle: "", seoDescription: "", seoKeywords: "", slug: "contact" },
    });

    useEffect(() => {
        const queryWebsite = searchParams.get("website");
        if (queryWebsite) {
            setSelectedWebsite(queryWebsite);
        }
    }, [searchParams]);

    useEffect(() => {
        const fetchSeo = async () => {
            try {
                setLoading(true);
                const res = await api.get(`/seo?website=${selectedWebsite}`);
                const data = res.data;
                const freshSeoData = {
                    home: { seoTitle: "", seoDescription: "", seoKeywords: "", slug: "home" },
                    shop: { seoTitle: "", seoDescription: "", seoKeywords: "", slug: "shop" },
                    contact: { seoTitle: "", seoDescription: "", seoKeywords: "", slug: "contact" },
                };
                if (Array.isArray(data)) {
                    data.forEach((item) => {
                        if (freshSeoData[item.pageName]) {
                            freshSeoData[item.pageName] = {
                                seoTitle: item.seoTitle || "",
                                seoDescription: item.seoDescription || "",
                                seoKeywords: item.seoKeywords || "",
                                slug: item.slug || item.pageName,
                            };
                        }
                    });
                }
                setSeoData(freshSeoData);
            } catch (err) {
                console.error("Failed to load SEO", err);
                toast.error("Failed to load SEO settings");
            } finally {
                setLoading(false);
            }
        };
        fetchSeo();
    }, [selectedWebsite]);

    const handleFieldChange = (page, field, value) => {
        setSeoData((prev) => ({
            ...prev,
            [page]: {
                ...prev[page],
                [field]: value,
            },
        }));
    };

    const handleSubmit = async (page) => {
        setSubmitting(true);
        try {
            await api.post(`/seo/${page}?website=${selectedWebsite}`, {
                ...seoData[page],
                website: selectedWebsite,
            });
            toast.success(
                `${page.charAt(0).toUpperCase() + page.slice(1)} SEO for ${
                    selectedWebsite === "quickhop" ? "Quick Shop" : "Green Grass"
                } updated successfully`
            );
        } catch (err) {
            console.error(err);
            toast.error("Failed to update SEO settings");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="container mx-auto p-4 max-w-4xl space-y-6">
            <div>
                <h1 className="text-3xl font-bold">Static Page SEO Management</h1>
                <p className="text-sm text-gray-500 mt-1">
                    Manage meta titles, descriptions, and search keywords independently for Green Grass and Quick Shop
                </p>
            </div>

            {/* Store Selection Tabs */}
            <div className="flex border-b border-gray-200 gap-2">
                <button
                    onClick={() => setSelectedWebsite("greengrass")}
                    className={`py-3 px-5 font-semibold text-sm border-b-2 transition-colors flex items-center gap-2 ${
                        selectedWebsite === "greengrass"
                            ? "border-emerald-600 text-emerald-700 bg-emerald-50/50 rounded-t-lg"
                            : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    Green Grass Store SEO
                </button>
                <button
                    onClick={() => setSelectedWebsite("quickhop")}
                    className={`py-3 px-5 font-semibold text-sm border-b-2 transition-colors flex items-center gap-2 ${
                        selectedWebsite === "quickhop"
                            ? "border-amber-500 text-amber-700 bg-amber-50/50 rounded-t-lg"
                            : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    Quick Shop Store SEO
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center py-12">
                    <LoadingSpinner size="lg" />
                </div>
            ) : (
                <>
                    <div className="flex items-center gap-4 bg-gray-50 p-3 rounded-lg border">
                        <Label htmlFor="page-select" className="font-semibold text-sm">
                            Select Page:
                        </Label>
                        <Select
                            value={selectedPage}
                            onValueChange={(value) => setSelectedPage(value)}
                        >
                            <SelectTrigger id="page-select" className="w-[200px] bg-white">
                                <SelectValue placeholder="Select a page" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="home">Home Page</SelectItem>
                                <SelectItem value="shop">Shop Page</SelectItem>
                                <SelectItem value="contact">Contact Page</SelectItem>
                            </SelectContent>
                        </Select>
                        <span className="text-xs text-gray-500 ml-auto">
                            Configuring:{" "}
                            <strong className="text-gray-800 uppercase">
                                {selectedWebsite === "quickhop" ? "Quick Shop" : "Green Grass"}
                            </strong>
                        </span>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle className="capitalize flex items-center justify-between">
                                <span>{selectedPage} Page SEO Settings</span>
                                <span
                                    className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                                        selectedWebsite === "quickhop"
                                            ? "bg-amber-100 text-amber-800 border border-amber-300"
                                            : "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                    }`}
                                >
                                    {selectedWebsite === "quickhop" ? "Quick Shop" : "Green Grass"}
                                </span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="space-y-2">
                                <Label htmlFor={`${selectedPage}-slug`}>URL Slug</Label>
                                <Input
                                    id={`${selectedPage}-slug`}
                                    value={seoData[selectedPage].slug}
                                    onChange={(e) =>
                                        handleFieldChange(selectedPage, "slug", e.target.value)
                                    }
                                    placeholder="e.g. home"
                                    disabled={selectedPage === "home"}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor={`${selectedPage}-title`}>SEO Meta Title</Label>
                                <Input
                                    id={`${selectedPage}-title`}
                                    value={seoData[selectedPage].seoTitle}
                                    onChange={(e) =>
                                        handleFieldChange(selectedPage, "seoTitle", e.target.value)
                                    }
                                    placeholder={`e.g. Premium Golf Cart Parts - ${
                                        selectedWebsite === "quickhop" ? "Quick Shop" : "Green Grass"
                                    }`}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor={`${selectedPage}-desc`}>SEO Meta Description</Label>
                                <textarea
                                    id={`${selectedPage}-desc`}
                                    rows={3}
                                    value={seoData[selectedPage].seoDescription}
                                    onChange={(e) =>
                                        handleFieldChange(
                                            selectedPage,
                                            "seoDescription",
                                            e.target.value
                                        )
                                    }
                                    placeholder="Enter descriptive metadata for search engines..."
                                    className="w-full border rounded-lg p-2.5 focus:ring-2 focus:ring-black outline-none text-sm"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor={`${selectedPage}-keywords`}>SEO Keywords</Label>
                                <Input
                                    id={`${selectedPage}-keywords`}
                                    value={seoData[selectedPage].seoKeywords}
                                    onChange={(e) =>
                                        handleFieldChange(
                                            selectedPage,
                                            "seoKeywords",
                                            e.target.value
                                        )
                                    }
                                    placeholder="golf cart parts, covers, enclosures, club car"
                                />
                            </div>
                            <Button
                                onClick={() => handleSubmit(selectedPage)}
                                disabled={submitting}
                                className="w-full bg-black text-white py-6 rounded-lg font-semibold hover:bg-black/90 text-base"
                            >
                                {submitting
                                    ? "Saving..."
                                    : `Save ${selectedPage.toUpperCase()} SEO for ${
                                          selectedWebsite === "quickhop"
                                              ? "Quick Shop"
                                              : "Green Grass"
                                      }`}
                            </Button>
                        </CardContent>
                    </Card>
                </>
            )}
        </div>
    );
}

export default function StaticPageSeo() {
    return (
        <Suspense fallback={<LoadingSpinner size="lg" />}>
            <StaticPageSeoContent />
        </Suspense>
    );
}
