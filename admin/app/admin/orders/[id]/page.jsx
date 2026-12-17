"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import api from "@/lib/api";
import { baseUrl } from "@/lib/const";
import { Download, FileText } from "lucide-react";
import LoadingSpinner from "@/components/LoadingSpinner/LoadingSpinner";

const PREVIEWABLE_LOGO_TYPES = new Set(["PNG", "JPG", "JPEG", "WEBP", "SVG"]);

const AddressCard = ({ title, address }) => (
  <Card>
    <CardHeader>
      <CardTitle>{title}</CardTitle>
    </CardHeader>
    <CardContent className="space-y-1 text-sm">
      <p>{address.street || "-"}</p>
      <p>
        {address.city || "-"}, {address.state || "-"} {address.zip || ""}
      </p>
      <p>{address.country || "-"}</p>
    </CardContent>
  </Card>
);

export default function OrderDetails() {
  const router = useRouter();
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const res = await api.get(`/orders/${id}`);
        setOrder(res.data);
      } catch (err) {
        toast.error("Failed to load order");
        router.push("/admin/orders/list");
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchOrder();
  }, [id, router]);

  const handleStatusChange = async (newStatus) => {
    setUpdating(true);
    try {
      await api.patch(`/orders/${id}/status`, { status: newStatus });
      setOrder((prev) => ({ ...prev, status: newStatus }));
      toast.success(`Order status updated to ${newStatus}`);
    } catch (err) {
      toast.error("Failed to update status");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <div className="flex justify-center py-8"><LoadingSpinner size="lg" /></div>;
  if (!order) return <div className="text-center py-8">Order not found</div>;

  const billingAddress = {
    street: order.shipAddress1 ? `${order.shipAddress1}${order.shipAddress2 ? ', ' + order.shipAddress2 : ''}` : (order.customer?.billingStreet || order.customer?.commercialStreet),
    city: order.shipCity || order.customer?.billingCity || order.customer?.commercialCity,
    state: order.shipState || order.customer?.billingState || order.customer?.commercialState,
    zip: order.shipZip || order.customer?.billingZip || order.customer?.commercialZip,
    country: order.shipCountry || order.customer?.billingCountry || order.customer?.commercialCountry,
  };

  const shippingAddress = {
    street: order.shipAddress1 ? `${order.shipAddress1}${order.shipAddress2 ? ', ' + order.shipAddress2 : ''}` : (order.customer?.commercialStreet || order.customer?.billingStreet),
    city: order.shipCity || order.customer?.commercialCity || order.customer?.billingCity,
    state: order.shipState || order.customer?.commercialState || order.customer?.billingState,
    zip: order.shipZip || order.customer?.commercialZip || order.customer?.billingZip,
    country: order.shipCountry || order.customer?.commercialCountry || order.customer?.billingCountry,
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Order #{order.id}</h2>
        <Button variant="outline" onClick={() => router.back()}>
          Back to List
        </Button>
      </div>

      {/* Billing & Shipping Addresses */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <AddressCard title="Billing Address" address={billingAddress} />
        <AddressCard title="Shipping Address" address={shippingAddress} />
      </div>

      {/* Customer Info & Order Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Customer Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p><strong>Name:</strong> {order.customer.fullName}</p>
            <p><strong>Email:</strong> {order.customer.email}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p><strong>Total Amount:</strong> ${order.totalAmount}</p>
            <p>
              <strong>Status:</strong>
              <Select value={order.status} onValueChange={handleStatusChange} disabled={updating}>
                <SelectTrigger className="w-[180px] ml-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="PAID">Paid</SelectItem>
                  <SelectItem value="SHIPPED">Shipped</SelectItem>
                  <SelectItem value="DELIVERED">Delivered</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </p>
            <p><strong>Order Date:</strong> {new Date(order.createdAt).toLocaleString()}</p>
          </CardContent>
        </Card>
      </div>

      {/* Order Items */}
      <Card>
        <CardHeader>
          <CardTitle>Order Items</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Brand / Model</TableHead>
                <TableHead>Custom Logos</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Price at Order</TableHead>
                <TableHead>Subtotal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div>
                      <span>{item.product.name}</span>
                      {item.product.color && (
                        <span className="ml-1.5 text-xs text-muted-foreground">
                          ({item.product.color})
                        </span>
                      )}
                      {item.isMto && (
                        <div className="mt-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            MADE TO ORDER • {item.mtoLeadTimeWeeks || 4}-Week Lead Time
                          </span>
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {item.product.brand?.name || "-"} / {item.product.model?.name || "-"}
                  </TableCell>
                  <TableCell>
                    {item.logos && item.logos.length > 0 ? (
                      <div className="space-y-1.5">
                        {item.logos.map((logo) => {
                          const isImg = PREVIEWABLE_LOGO_TYPES.has((logo.fileType || "").toUpperCase());
                          const downloadHref = logo.userLogoId
                            ? `${baseUrl}/api/logos/${logo.userLogoId}/download`
                            : `${baseUrl}${logo.fileUrl}`;
                          return (
                            <div
                              key={logo.id}
                              className="flex items-center gap-2 p-1.5 rounded-md border bg-muted/40 max-w-[260px]"
                            >
                              {isImg ? (
                                <img
                                  src={`${baseUrl}${logo.fileUrl}`}
                                  alt={logo.logoName}
                                  className="w-8 h-8 object-contain bg-white rounded border p-0.5 shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 flex items-center justify-center bg-amber-50 border border-amber-200 rounded shrink-0">
                                  <FileText className="w-4 h-4 text-amber-600" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold truncate">{logo.logoName}</p>
                                <p className="text-[10px] text-muted-foreground truncate">
                                  {logo.fileType}
                                  {logo.placement ? ` • ${logo.placement}` : ""}
                                  {logo.userLogo?.embtrakDesignNumber ? ` • ${logo.userLogo.embtrakDesignNumber}` : ""}
                                </p>
                              </div>
                              <a
                                href={downloadHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 rounded hover:bg-accent shrink-0"
                                title="Download logo file"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>{item.quantity}</TableCell>
                  <TableCell>${item.priceAtOrder}</TableCell>
                  <TableCell>${(item.quantity * item.priceAtOrder).toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}