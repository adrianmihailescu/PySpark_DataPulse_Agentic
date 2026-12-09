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
  | 'customer-asc'
  | 'customer-desc'
  | 'orders-asc'
  | 'revenue-desc'
  | 'revenue-asc'
  | 'orders-desc'
  | 'lines-asc'
  | 'lines-desc'
  | 'average-order-value-asc'
  | 'average-order-value-desc'

export type ProductSort =
  | 'units-desc'
  | 'units-asc'
  | 'revenue-desc'
  | 'revenue-asc'
  | 'product-asc'
  | 'product-desc'
  | 'share-asc'
  | 'share-desc'

export type ProductSortField = 'units' | 'revenue' | 'product' | 'share'

export type SortDirection = 'ascending' | 'descending' | 'none'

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

export type RawSortField =
  | 'transaction_id'
  | 'order_id'
  | 'customer_id'
  | 'product_id'
  | 'quantity'
  | 'unit_price'
  | 'order_ts'
  | 'region'

export type RawSortOrder = 'asc' | 'desc'

export type RawTransactionsResponse = {
  items: RawTransaction[]
  total: number
  source_total: number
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
