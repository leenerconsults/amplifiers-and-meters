export type CmsCategory = {
  id: string;
  name: string;
  sortOrder: number;
};

export type CmsProduct = {
  id: string;
  name: string;
  categoryId: string;
  dayRate: number;
  /** Units available for rent (stock). */
  quantity: number;
  imageUrl: string;
  active: boolean;
  notes?: string;
  updatedAt: string;
};

export type CmsOrderStatus = "pending" | "paid" | "cancelled" | "quote";

export type CmsOrderItem = {
  productId: string;
  name: string;
  qty: number;
  dayRate: number;
  days: number;
};

export type CmsOrder = {
  id: string;
  type: "order" | "quote";
  status: CmsOrderStatus;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  /** Inclusive rental window (YYYY-MM-DD). */
  startDate?: string;
  endDate?: string;
  shootDates?: string;
  location?: string;
  shootNotes?: string;
  pickupOrDelivery?: string;
  budgetNote?: string;
  items: CmsOrderItem[];
  totalNgn: number;
  policyAccepted: boolean;
  createdAt: string;
  emailSent?: boolean;
  vitalswapSessionId?: string;
};

export type CmsStore = {
  version: 1;
  categories: CmsCategory[];
  products: CmsProduct[];
  orders: CmsOrder[];
  updatedAt: string;
};
