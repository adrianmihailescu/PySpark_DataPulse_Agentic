export type PageId = 'overview' | 'products' | 'customers' | 'raw'

export type RevenueMonth = {
  month: string
  revenue: number
  previous_revenue: number | null
  change_ratio: number | null
  is_anomaly: boolean
  anomaly_direction: 'increase' | 'decrease' | null
}

export type Product = {
  product_id: string
  units_sold: number
  revenue: number
}

export type Customer = {
  customer_id: string
  revenue: number
  orders: number
  transaction_lines: number
  average_order_value: number
}

export type CustomerTypeFilter = 'all' | 'repeat' | 'single-order'

export type CustomerSort =
  | 'revenue-desc'
  | 'revenue-asc'
  | 'orders-desc'
  | 'average-order-value-desc'
  | 'customer-asc'

export type ProductSort =
  | 'units-desc'
  | 'units-asc'
  | 'revenue-desc'
  | 'revenue-asc'
  | 'product-asc'

export type RawTransaction = {
  transaction_id?: string
  order_id?: string
  customer_id?: string
  product_id?: string
  quantity?: string | number
  unit_price?: string | number
  order_ts?: string
  region?: string
}

export type RawTransactionsResponse = {
  items: RawTransaction[]
  total: number
  limit: number
  skip: number
}

export type DashboardData = {
  monthlyRevenue: RevenueMonth[]
  topProducts: Product[]
  customers: Customer[]
  rawTransactions: RawTransactionsResponse
}

export type IconName =
  | 'overview'
  | 'products'
  | 'customers'
  | 'database'
  | 'refresh'
  | 'arrow'
  | 'spark'
