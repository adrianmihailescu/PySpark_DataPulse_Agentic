import { useEffect, useState, type ReactNode } from 'react'
import type {
  Customer,
  CustomerSort,
  CustomerTypeFilter,
  DashboardData,
  IconName,
  PageId,
  Product,
  ProductSort,
  ProductSortField,
  RawSortField,
  RawSortOrder,
  RawTransactionsResponse,
  RevenueMonth,
  SortDirection,
} from './types'
import './App.css'

const RAW_PAGE_SIZE = 10
const CUSTOMER_PAGE_SIZE = 10
const PRODUCT_PAGE_SIZE = 5

function isCustomerTypeFilter(value: string): value is CustomerTypeFilter {
  return value === 'all' || value === 'repeat' || value === 'single-order'
}

function getSortDirection(sort: string, field: string): SortDirection {
  if (sort === `${field}-asc`) return 'ascending'
  if (sort === `${field}-desc`) return 'descending'
  return 'none'
}

const initialData: DashboardData = {
  monthlyRevenue: [],
  topProducts: [],
  customers: [],
  rawTransactions: { items: [], total: 0, source_total: 0, limit: RAW_PAGE_SIZE, skip: 0 },
}

const pages: { id: PageId; label: string; icon: IconName }[] = [
  { id: 'raw', label: 'Raw data', icon: 'database' },
  { id: 'overview', label: 'Overview', icon: 'overview' },
  { id: 'products', label: 'Products', icon: 'products' },
  { id: 'customers', label: 'Customers', icon: 'customers' },
]

const iconPaths: Record<IconName, ReactNode> = {
  overview: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  products: (
    <>
      <path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z" />
      <path d="m3.8 7.6 8.2 4.5 8.2-4.5M12 12v9m-4.2-15 8.4 4.5" />
    </>
  ),
  customers: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="10" cy="7" r="4" />
      <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
      <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M5.6 9a7 7 0 0 1 11.55-2.6L20 12M4 12l2.85 5.6A7 7 0 0 0 18.4 15" />
    </>
  ),
  arrow: <path d="M7 17 17 7M7 7h10v10" />,
  spark: (
    <>
      <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
      <path d="m19 14 1.1 2.1L22 17l-1.9.9L19 20l-1.1-2.1L16 17l1.9-.9L19 14Z" />
    </>
  ),
}

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name]}
    </svg>
  )
}

function currency(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(value)
}

function decimalCurrency(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(value)
}

function sortProducts(products: Product[], sortBy: ProductSort) {
  return [...products].sort((left, right) => {
    switch (sortBy) {
      case 'units-asc':
      case 'share-asc':
        return left.units_sold - right.units_sold || right.revenue - left.revenue
      case 'revenue-desc':
        return right.revenue - left.revenue || right.units_sold - left.units_sold
      case 'revenue-asc':
        return left.revenue - right.revenue || left.units_sold - right.units_sold
      case 'product-asc':
        return left.product_id.localeCompare(right.product_id)
      case 'product-desc':
        return right.product_id.localeCompare(left.product_id)
      case 'share-desc':
      case 'units-desc':
      default:
        return right.units_sold - left.units_sold || right.revenue - left.revenue
    }
  })
}

function nextProductSort(current: ProductSort, field: ProductSortField): ProductSort {
  if (field === 'units') return current === 'units-desc' ? 'units-asc' : 'units-desc'
  if (field === 'revenue') return current === 'revenue-desc' ? 'revenue-asc' : 'revenue-desc'
  if (field === 'share') return current === 'share-desc' ? 'share-asc' : 'share-desc'
  return current === 'product-asc' ? 'product-desc' : 'product-asc'
}

function productSortLabel(sortBy: ProductSort) {
  if (sortBy.startsWith('revenue-')) return 'Sorted by revenue'
  if (sortBy.startsWith('product-')) return 'Sorted by product ID'
  if (sortBy.startsWith('share-')) return 'Sorted by sales share'
  return sortBy === 'units-desc' ? 'Ranked by units sold' : 'Sorted by units sold'
}

function displayMonth(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(year, monthNumber - 1).toLocaleDateString('en-US', {
    month: 'short',
  })
}

async function fetchAnalytics<T>(section: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/analytics/${section}`, { signal })
  if (!response.ok) {
    throw new Error(`Analytics request failed (${response.status} ${response.statusText}).`)
  }
  return response.json() as Promise<T>
}

function LoadingPage({ refreshing = false }: { refreshing?: boolean }) {
  return (
    <section
      className={`loading-panel${refreshing ? ' refresh-loading-panel' : ''}`}
      role="status"
      aria-live="polite"
    >
      <span className="loading-spinner" aria-hidden="true" />
      <strong>{refreshing ? 'Refreshing your dashboard' : 'Please wait'}</strong>
      <span>
        {refreshing
          ? 'Reading MongoDB records and recalculating your graphs with PySpark…'
          : 'Loading your analytics…'}
      </span>
      {refreshing && (
        <span className="refresh-progress-track" aria-hidden="true">
          <span />
        </span>
      )}
    </section>
  )
}

function SortableHeader({
  label,
  direction,
  onClick,
}: {
  label: string
  direction: SortDirection
  onClick: () => void
}) {
  const sortDescription =
    direction === 'none'
      ? `Click to sort by ${label}. Click again to reverse direction.`
      : `Sorted ${direction} by ${label}. Click to reverse direction.`

  return (
    <th aria-sort={direction}>
      <button
        type="button"
        className="sortable-header"
        onClick={onClick}
        aria-label={`${label}. ${sortDescription}`}
      >
        {label}
        {direction !== 'none' && (
          <span className="sort-indicator" aria-hidden="true">
            {direction === 'ascending' ? '↑' : '↓'}
          </span>
        )}
      </button>
    </th>
  )
}

function ErrorPage({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section className="error-panel" role="alert">
      <span className="error-symbol">!</span>
      <h2>We couldn’t load this page</h2>
      <p>{message}</p>
      <p className="error-hint">
        Check that the DataPulse API is running, then try again.
      </p>
      <button className="button button-primary" onClick={onRetry}>
        Try again
      </button>
    </section>
  )
}

function StatCard({
  label,
  value,
  detail,
  icon,
  accent,
}: {
  label: string
  value: string
  detail: string
  icon: IconName
  accent: string
}) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${accent}`}>
        <Icon name={icon} size={19} />
      </div>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </article>
  )
}

function RevenueChart({ values }: { values: RevenueMonth[] }) {
  const maximum = Math.max(...values.map((item) => item.revenue), 1)

  return (
    <div className="chart-wrap">
      <div className="chart-y-labels" aria-hidden="true">
        <span>{currency(maximum)}</span>
        <span>{currency(maximum / 2)}</span>
        <span>$0</span>
      </div>
      <div className="chart">
        <div className="chart-grid" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="chart-bars">
          {values.map((item) => (
            <div className="chart-column" key={item.month}>
              <div className="bar-track">
                <div
                  className={`chart-bar${item.is_anomaly ? ' chart-bar-anomaly' : ''}`}
                  style={{
                    height: `${Math.max(6, (item.revenue / maximum) * 100)}%`,
                  }}
                  title={`${item.month}: ${decimalCurrency(item.revenue)}`}
                />
              </div>
              <span className="chart-month">{displayMonth(item.month)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function OverviewPage({ data }: { data: DashboardData }) {
  const [sortBy, setSortBy] = useState<ProductSort>('units-desc')
  const totalRevenue = data.monthlyRevenue.reduce((total, item) => total + item.revenue, 0)
  const orderCount = data.customers.reduce((total, customer) => total + customer.orders, 0)
  const averageOrderValue = orderCount ? totalRevenue / orderCount : 0
  const repeatCustomers = data.customers.filter((customer) => customer.orders > 1).length
  const anomalies = data.monthlyRevenue.filter((item) => item.is_anomaly)
  const latest = data.monthlyRevenue.at(-1)
  const previous = data.monthlyRevenue.at(-2)
  const latestChange =
    latest?.change_ratio ??
    (latest && previous && previous.revenue !== 0
      ? (latest.revenue - previous.revenue) / previous.revenue
      : null)
  const sortProductsBy = (field: ProductSortField) => {
    setSortBy((current) => nextProductSort(current, field))
  }

  return (
    <>
      <section className="stats-grid">
        <StatCard
          label="Total revenue"
          value={currency(totalRevenue)}
          detail={`${data.monthlyRevenue.length} months tracked`}
          icon="overview"
          accent="blue"
        />
        <StatCard
          label="Average order value"
          value={decimalCurrency(averageOrderValue)}
          detail={`${orderCount.toLocaleString()} orders processed`}
          icon="products"
          accent="violet"
        />
        <StatCard
          label="Customers"
          value={data.customers.length.toLocaleString()}
          detail={`${repeatCustomers} repeat customers`}
          icon="customers"
          accent="mint"
        />
        <StatCard
          label="Monthly movement"
          value={latestChange === null ? '—' : `${latestChange >= 0 ? '+' : ''}${(latestChange * 100).toFixed(1)}%`}
          detail={latest ? `Latest: ${displayMonth(latest.month)}` : 'No monthly data'}
          icon="spark"
          accent={latestChange !== null && latestChange < 0 ? 'amber' : 'blue'}
        />
      </section>

      <section className="content-grid">
        <article className="panel revenue-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">PERFORMANCE</span>
              <h2>Revenue over time</h2>
              <p>Monthly sales from your product line transactions</p>
            </div>
            <span className="period-pill">Monthly</span>
          </div>
          {data.monthlyRevenue.length ? (
            <RevenueChart values={data.monthlyRevenue} />
          ) : (
            <p className="empty-note">No revenue data is available yet.</p>
          )}
        </article>

        <article className="panel insights-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">DATA PULSE</span>
              <h2>What stands out</h2>
            </div>
            <span className="insight-badge">
              <Icon name="spark" size={15} />
              Insights
            </span>
          </div>
          {anomalies.length ? (
            <div className="insight-list">
              {anomalies.map((item) => (
                <div
                  className={`insight-item${item.anomaly_direction ? ` insight-item-${item.anomaly_direction}` : ''}`}
                  key={item.month}
                >
                  <span
                    className={`insight-dot ${item.anomaly_direction === 'increase'
                      ? 'success'
                      : item.anomaly_direction === 'decrease'
                        ? 'decrease'
                        : 'warning'
                      }`}
                  />
                  <p>
                    Revenue {item.anomaly_direction ?? 'changed'} by{' '}
                    <strong>
                      {item.change_ratio === null
                        ? 'an unusual amount'
                        : `${Math.abs(item.change_ratio * 100).toFixed(1)}%`}
                    </strong>{' '}
                    in {displayMonth(item.month)}.
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="insight-success">
              <span className="insight-dot success" />
              <div>
                <strong>Looking steady</strong>
                <p>No unusual month-over-month revenue swings were flagged.</p>
              </div>
            </div>
          )}
          <div className="insight-foot">
            <span className="pulse-dot" />
            Based on your latest analytics run
          </div>
        </article>
      </section>

      <section className="panel table-panel">
        <div className="panel-heading table-heading">
          <div>
            <span className="eyebrow">BEST SELLERS</span>
            <h2>Top products</h2>
          </div>
          <span className="muted-caption">{productSortLabel(sortBy)}</span>
        </div>
        <ProductTable
          products={sortProducts(data.topProducts, sortBy).slice(0, 5)}
          compact
          sortBy={sortBy}
          onSort={sortProductsBy}
        />
      </section>
    </>
  )
}

function ProductTable({
  products,
  compact = false,
  rankOffset = 0,
  totalUnits,
  sortBy,
  onSort,
}: {
  products: Product[]
  compact?: boolean
  rankOffset?: number
  totalUnits?: number
  sortBy?: ProductSort
  onSort?: (field: ProductSortField) => void
}) {
  const maxUnits = Math.max(...products.map((product) => product.units_sold), 1)
  const salesShareTotal =
    totalUnits ?? products.reduce((sum, product) => sum + product.units_sold, 0)
  if (!products.length)
    return <p className="empty-note">No product data is available yet.</p>

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {onSort && sortBy ? (
              <SortableHeader
                label="Product"
                direction={getSortDirection(sortBy, 'product')}
                onClick={() => onSort('product')}
              />
            ) : (
              <th>Product</th>
            )}
            {onSort && sortBy ? (
              <SortableHeader
                label="Units sold"
                direction={getSortDirection(sortBy, 'units')}
                onClick={() => onSort('units')}
              />
            ) : (
              <th>Units sold</th>
            )}
            {onSort && sortBy ? (
              <SortableHeader
                label="Revenue"
                direction={getSortDirection(sortBy, 'revenue')}
                onClick={() => onSort('revenue')}
              />
            ) : (
              <th>Revenue</th>
            )}
            {!compact &&
              (onSort && sortBy ? (
                <SortableHeader
                  label="Sales share"
                  direction={getSortDirection(sortBy, 'share')}
                  onClick={() => onSort('share')}
                />
              ) : (
                <th>Sales share</th>
              ))}
          </tr>
        </thead>
        <tbody>
          {products.map((product, index) => (
            <tr key={product.product_id}>
              <td>
                <span className="product-cell">
                  <span className={`rank-chip rank-${rankOffset + index + 1}`}>
                    {rankOffset + index + 1}
                  </span>
                  <span>
                    <strong>{product.product_id}</strong>
                    <small>Product line</small>
                  </span>
                </span>
              </td>
              <td>
                <span className="units-cell">
                  <span className="mini-bar">
                    <span style={{ width: `${(product.units_sold / maxUnits) * 100}%` }} />
                  </span>
                  {product.units_sold.toLocaleString()}
                </span>
              </td>
              <td className="revenue-cell">{decimalCurrency(product.revenue)}</td>
              {!compact && <td className="share-cell">{((product.units_sold / salesShareTotal) * 100).toFixed(1)}%</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ProductsPage({ products }: { products: Product[] }) {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<ProductSort>('units-desc')
  const [page, setPage] = useState(0)
  const totalUnits = products.reduce((sum, product) => sum + product.units_sold, 0)
  const totalRevenue = products.reduce((sum, product) => sum + product.revenue, 0)
  const searchTerm = search.trim().toLowerCase()
  const filteredProducts = products.filter((product) =>
    product.product_id.toLowerCase().includes(searchTerm),
  )
  const sortedProducts = sortProducts(filteredProducts, sortBy)
  const pageCount = Math.max(1, Math.ceil(sortedProducts.length / PRODUCT_PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  const pageOffset = currentPage * PRODUCT_PAGE_SIZE
  const pageProducts = sortedProducts.slice(pageOffset, pageOffset + PRODUCT_PAGE_SIZE)
  const filteredUnits = filteredProducts.reduce((sum, product) => sum + product.units_sold, 0)
  const sortProductsBy = (field: ProductSortField) => {
    setSortBy((current) => nextProductSort(current, field))
    setPage(0)
  }

  return (
    <>
      <section className="stats-grid stats-grid-three">
        <StatCard label="Products tracked" value={products.length.toString()} detail="Unique product IDs" icon="products" accent="blue" />
        <StatCard label="Units sold" value={totalUnits.toLocaleString()} detail="Across all product lines" icon="overview" accent="violet" />
        <StatCard label="Product revenue" value={currency(totalRevenue)} detail="Gross sales value" icon="spark" accent="mint" />
      </section>
      <section className="panel table-panel full-table-panel">
        <div className="panel-heading table-heading">
          <div>
            <span className="eyebrow">CATALOG PERFORMANCE</span>
            <h2>Product leaderboard</h2>
            <p>Products are ranked by units sold, with revenue as a tie-breaker.</p>
          </div>
          <span className="period-pill">
            {sortedProducts.length === products.length
              ? `${products.length} products`
              : `${sortedProducts.length} of ${products.length} products`}
          </span>
        </div>
        {products.length > 0 && (
          <div className="filter-controls">
            <label className="filter-control filter-search">
              <span>Search by product ID</span>
              <input
                type="search"
                placeholder="e.g. p-104"
                value={search}
                onChange={(event) => {
                  setSearch(event.currentTarget.value)
                  setPage(0)
                }}
              />
            </label>
          </div>
        )}
        {sortedProducts.length ? (
          <>
            <ProductTable
              products={pageProducts}
              rankOffset={pageOffset}
              totalUnits={filteredUnits}
              sortBy={sortBy}
              onSort={sortProductsBy}
            />
            {sortedProducts.length > PRODUCT_PAGE_SIZE && (
              <div className="raw-pagination">
                <span>
                  Showing {pageOffset + 1}–{Math.min(pageOffset + PRODUCT_PAGE_SIZE, sortedProducts.length)} of {sortedProducts.length.toLocaleString()} products
                </span>
                <div>
                  <button
                    className="pagination-button"
                    onClick={() => setPage(Math.max(0, currentPage - 1))}
                    disabled={currentPage === 0}
                    aria-label="Previous product page"
                  >
                    Previous
                  </button>
                  <span className="page-count">
                    Page {currentPage + 1} of {pageCount}
                  </span>
                  <button
                    className="pagination-button"
                    onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))}
                    disabled={currentPage >= pageCount - 1}
                    aria-label="Next product page"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="empty-note">
            {products.length
              ? 'No products match this search.'
              : 'No product data is available yet.'}
          </p>
        )}
      </section>
    </>
  )
}

function CustomersPage({ customers }: { customers: Customer[] }) {
  const [page, setPage] = useState(0)
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerTypeFilter, setCustomerTypeFilter] = useState<CustomerTypeFilter>('all')
  const [customerSort, setCustomerSort] = useState<CustomerSort>('revenue-desc')
  const totalOrders = customers.reduce((sum, customer) => sum + customer.orders, 0)
  const repeatCustomers = customers.filter((customer) => customer.orders > 1).length
  const totalRevenue = customers.reduce((sum, customer) => sum + customer.revenue, 0)
  const averageSpend = customers.length ? totalRevenue / customers.length : 0
  const searchTerm = customerSearch.trim().toLowerCase()
  const filteredCustomers = customers.filter((customer) => {
    const matchesSearch = customer.customer_id.toLowerCase().includes(searchTerm)
    const matchesType =
      customerTypeFilter === 'all' ||
      (customerTypeFilter === 'repeat' && customer.orders > 1) ||
      (customerTypeFilter === 'single-order' && customer.orders <= 1)
    return matchesSearch && matchesType
  })
  const sortedCustomers = [...filteredCustomers].sort((left, right) => {
    switch (customerSort) {
      case 'customer-asc':
        return left.customer_id.localeCompare(right.customer_id)
      case 'customer-desc':
        return right.customer_id.localeCompare(left.customer_id)
      case 'orders-asc':
        return left.orders - right.orders || left.customer_id.localeCompare(right.customer_id)
      case 'orders-desc':
        return right.orders - left.orders || left.customer_id.localeCompare(right.customer_id)
      case 'lines-asc':
        return (
          left.transaction_lines - right.transaction_lines ||
          left.customer_id.localeCompare(right.customer_id)
        )
      case 'lines-desc':
        return (
          right.transaction_lines - left.transaction_lines ||
          left.customer_id.localeCompare(right.customer_id)
        )
      case 'revenue-asc':
        return left.revenue - right.revenue || left.customer_id.localeCompare(right.customer_id)
      case 'average-order-value-asc':
        return (
          left.average_order_value - right.average_order_value ||
          left.customer_id.localeCompare(right.customer_id)
        )
      case 'average-order-value-desc':
        return (
          right.average_order_value - left.average_order_value ||
          left.customer_id.localeCompare(right.customer_id)
        )
      case 'revenue-desc':
      default:
        return right.revenue - left.revenue || left.customer_id.localeCompare(right.customer_id)
    }
  })
  const pageCount = Math.max(1, Math.ceil(sortedCustomers.length / CUSTOMER_PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  const pageOffset = currentPage * CUSTOMER_PAGE_SIZE
  const visibleCustomers = sortedCustomers.slice(pageOffset, pageOffset + CUSTOMER_PAGE_SIZE)
  const firstCustomer = sortedCustomers.length ? pageOffset + 1 : 0
  const lastCustomer = Math.min(pageOffset + CUSTOMER_PAGE_SIZE, sortedCustomers.length)
  const toggleCustomerSort = (ascending: CustomerSort, descending: CustomerSort) => {
    setCustomerSort((current) => (current === descending ? ascending : descending))
    setPage(0)
  }

  return (
    <>
      <section className="stats-grid stats-grid-three">
        <StatCard label="Customers" value={customers.length.toLocaleString()} detail="Unique customer IDs" icon="customers" accent="blue" />
        <StatCard label="Repeat customers" value={repeatCustomers.toLocaleString()} detail="More than one order" icon="overview" accent="violet" />
        <StatCard label="Average spend" value={decimalCurrency(averageSpend)} detail={`${totalOrders} orders in total`} icon="spark" accent="mint" />
      </section>
      <section className="panel table-panel full-table-panel">
        <div className="panel-heading table-heading">
          <div>
            <span className="eyebrow">CUSTOMER VALUE</span>
            <h2>Customer activity</h2>
            <p>Spend, completed orders, and average order value by customer.</p>
          </div>
          <span className="period-pill">
            {sortedCustomers.length === customers.length
              ? `${customers.length} customers`
              : `${sortedCustomers.length} of ${customers.length} customers`}
          </span>
        </div>
        {customers.length > 0 && (
          <div className="filter-controls">
            <label className="filter-control filter-search">
              <span>Search by ID</span>
              <input
                type="search"
                placeholder="e.g. c-105"
                value={customerSearch}
                onChange={(event) => {
                  setCustomerSearch(event.target.value)
                  setPage(0)
                }}
              />
            </label>
            <label className="filter-control">
              <span>Customer type</span>
              <select
                value={customerTypeFilter}
                onChange={(event) => {
                  const value = event.currentTarget.value
                  if (isCustomerTypeFilter(value)) {
                    setCustomerTypeFilter(value)
                    setPage(0)
                  }
                }}
              >
                <option value="all">All customers</option>
                <option value="repeat">Repeat customers</option>
                <option value="single-order">Single-order customers</option>
              </select>
            </label>
          </div>
        )}
        {sortedCustomers.length ? (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <SortableHeader
                      label="Customer"
                      direction={getSortDirection(customerSort, 'customer')}
                      onClick={() => toggleCustomerSort('customer-asc', 'customer-desc')}
                    />
                    <SortableHeader
                      label="Orders"
                      direction={getSortDirection(customerSort, 'orders')}
                      onClick={() => toggleCustomerSort('orders-asc', 'orders-desc')}
                    />
                    <SortableHeader
                      label="Transaction lines"
                      direction={getSortDirection(customerSort, 'lines')}
                      onClick={() => toggleCustomerSort('lines-asc', 'lines-desc')}
                    />
                    <SortableHeader
                      label="Total spend"
                      direction={getSortDirection(customerSort, 'revenue')}
                      onClick={() => toggleCustomerSort('revenue-asc', 'revenue-desc')}
                    />
                    <SortableHeader
                      label="Avg. order value"
                      direction={getSortDirection(customerSort, 'average-order-value')}
                      onClick={() =>
                        toggleCustomerSort(
                          'average-order-value-asc',
                          'average-order-value-desc',
                        )
                      }
                    />
                  </tr>
                </thead>
                <tbody>
                  {visibleCustomers.map((customer, index) => (
                    <tr key={customer.customer_id}>
                      <td>
                        <span className="product-cell">
                          <span className={`avatar avatar-${(pageOffset + index) % 5}`}>{customer.customer_id.slice(-1).toUpperCase()}</span>
                          <span>
                            <strong>{customer.customer_id}</strong>
                            <small>
                              {customer.orders > 1 ? 'Repeat customer' : 'Single-order customer'}
                            </small>
                          </span>
                        </span>
                      </td>
                      <td>{customer.orders}</td>
                      <td>{customer.transaction_lines}</td>
                      <td className="revenue-cell">{decimalCurrency(customer.revenue)}</td>
                      <td>{decimalCurrency(customer.average_order_value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {sortedCustomers.length > CUSTOMER_PAGE_SIZE && (
              <div className="raw-pagination">
                <span>
                  Showing {firstCustomer}–{lastCustomer} of {sortedCustomers.length.toLocaleString()} customers
                </span>
                <div>
                  <button
                    className="pagination-button"
                    onClick={() => setPage(Math.max(0, currentPage - 1))}
                    disabled={currentPage === 0}
                    aria-label="Previous customer page"
                  >
                    Previous
                  </button>
                  <span className="page-count">
                    Page {currentPage + 1} of {pageCount}
                  </span>
                  <button
                    className="pagination-button"
                    onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))}
                    disabled={currentPage >= pageCount - 1}
                    aria-label="Next customer page"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="empty-note">
            {customers.length
              ? 'No customers match these filters.'
              : 'No customer data is available yet.'}
          </p>
        )}
      </section>
    </>
  )
}

function RawDataPage({
  data,
  onPageChange,
  search,
  onSearchChange,
  sort,
  onSortChange,
}: {
  data: RawTransactionsResponse
  onPageChange: (skip: number) => void
  search: string
  onSearchChange: (value: string) => void
  sort: { field: RawSortField; direction: RawSortOrder }
  onSortChange: (field: RawSortField) => void
}) {
  const hasSearch = Boolean(search.trim())
  const firstRecord = data.total === 0 ? 0 : data.skip + 1
  const lastRecord = Math.min(data.skip + data.items.length, data.total)
  const pageNumber = Math.floor(data.skip / data.limit) + 1
  const pageCount = Math.max(1, Math.ceil(data.total / data.limit))
  const columns: { key: RawSortField; label: string }[] = [
    { key: 'transaction_id', label: 'Transaction ID' },
    { key: 'order_id', label: 'Order ID' },
    { key: 'customer_id', label: 'Customer' },
    { key: 'product_id', label: 'Product' },
    { key: 'quantity', label: 'Quantity' },
    { key: 'unit_price', label: 'Unit price' },
    { key: 'order_ts', label: 'Order date' },
    { key: 'region', label: 'Region' },
  ]

  return (
    <>
      <section className="stats-grid stats-grid-three">
        <StatCard
          label="Source records"
          value={data.source_total.toLocaleString()}
          detail={
            hasSearch
              ? `${data.total.toLocaleString()} match this search`
              : 'Raw product-line records'
          }
          icon="database"
          accent="blue"
        />
        <StatCard
          label="Rows on this page"
          value={data.items.length.toString()}
          detail={`Up to ${data.limit} records at a time`}
          icon="overview"
          accent="violet"
        />
        <StatCard
          label="Source"
          value="MongoDB"
          detail="Raw transactions collection"
          icon="products"
          accent="mint"
        />
      </section>

      <section className="panel table-panel full-table-panel raw-table-panel">
        <div className="panel-heading table-heading">
          <div>
            <span className="eyebrow">INGESTED RECORDS</span>
            <h2>Raw transaction data</h2>
            <p>Original product-line records before cleaning and aggregation.</p>
          </div>
          <span className="period-pill">
            {hasSearch
              ? `${data.total.toLocaleString()} matching records`
              : `${data.total.toLocaleString()} records`}
          </span>
        </div>
        <div className="filter-controls">
          <label className="filter-control filter-search">
            <span>Search all raw fields</span>
            <input
              type="search"
              placeholder="Search IDs, quantities, dates, regions…"
              value={search}
              onChange={(event) => onSearchChange(event.currentTarget.value)}
            />
          </label>
        </div>
        {data.items.length ? (
          <div className="table-scroll">
            <table className="raw-data-table">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <SortableHeader
                      key={column.key}
                      label={column.label}
                      direction={
                        sort.field === column.key
                          ? sort.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      onClick={() => onSortChange(column.key)}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((record, index) => (
                  <tr key={record.transaction_id ?? `${record.order_id}-${index}`}>
                    {columns.map((column) => {
                      const value = record[column.key]
                      return (
                        <td key={column.key}>
                          {value === undefined || value === null || value === '' ? '—' : value}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty-note">
            {hasSearch
              ? 'No raw transactions match this search.'
              : 'No raw transactions are available yet. Run the pipeline with MongoDB enabled.'}
          </p>
        )}
        <div className="raw-pagination">
          <span>
            Showing {firstRecord}–{lastRecord} of {data.total.toLocaleString()} records
          </span>
          <div>
            <button
              className="pagination-button"
              onClick={() => onPageChange(Math.max(0, data.skip - data.limit))}
              disabled={data.skip === 0}
              aria-label="Previous raw data page"
            >
              Previous
            </button>
            <span className="page-count">
              Page {data.total === 0 ? 0 : pageNumber} of {data.total === 0 ? 0 : pageCount}
            </span>
            <button
              className="pagination-button"
              onClick={() => onPageChange(data.skip + data.limit)}
              disabled={data.skip + data.limit >= data.total}
              aria-label="Next raw data page"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </>
  )
}

function App() {
  const [page, setPage] = useState<PageId>('overview')
  const [data, setData] = useState<DashboardData>(initialData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingGraphs, setUpdatingGraphs] = useState(false)
  const [refreshMessage, setRefreshMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [rawOffset, setRawOffset] = useState(0)
  const [rawSearchInput, setRawSearchInput] = useState('')
  const [rawSearch, setRawSearch] = useState('')
  const [rawSort, setRawSort] = useState<{
    field: RawSortField
    direction: RawSortOrder
  }>({ field: 'transaction_id', direction: 'asc' })

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const search = rawSearchInput.trim()
      if (search === rawSearch) return
      setLoading(true)
      setError(null)
      setRawOffset(0)
      setRawSearch(search)
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [rawSearchInput, rawSearch])

  useEffect(() => {
    const controller = new AbortController()

    async function loadPage() {
      try {
        if (page === 'overview') {
          const [monthlyRevenue, topProducts, customers] = await Promise.all([
            fetchAnalytics<RevenueMonth[]>('monthly-revenue', controller.signal),
            fetchAnalytics<Product[]>('top-products', controller.signal),
            fetchAnalytics<Customer[]>('customers', controller.signal),
          ])
          setData((current) => ({ ...current, monthlyRevenue, topProducts, customers }))
        } else if (page === 'products') {
          const topProducts = await fetchAnalytics<Product[]>('top-products', controller.signal)
          setData((current) => ({ ...current, topProducts }))
        } else if (page === 'customers') {
          const customers = await fetchAnalytics<Customer[]>('customers', controller.signal)
          setData((current) => ({ ...current, customers }))
        } else {
          const query = new URLSearchParams({
            limit: String(RAW_PAGE_SIZE),
            skip: String(rawOffset),
            search: rawSearch,
            sort_by: rawSort.field,
            sort_direction: rawSort.direction,
          })
          const rawTransactions = await fetchAnalytics<RawTransactionsResponse>(
            `raw-transactions?${query}`,
            controller.signal,
          )
          setData((current) => ({ ...current, rawTransactions }))
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'An unexpected error occurred.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadPage()
    return () => controller.abort()
  }, [page, refreshKey, rawOffset, rawSearch, rawSort])

  const pageTitle = pages.find((item) => item.id === page)?.label ?? 'Overview'
  const [today] = useState(() =>
    new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
  )
  const retry = () => {
    setLoading(true)
    setError(null)
    setRefreshKey((value) => value + 1)
  }
  const navigateTo = (nextPage: PageId) => {
    if (nextPage === page) {
      retry()
      return
    }
    setLoading(true)
    setError(null)
    setPage(nextPage)
  }
  const changeRawPage = (skip: number) => {
    setLoading(true)
    setError(null)
    setRawOffset(skip)
  }
  const changeRawSort = (field: RawSortField) => {
    setRawSort((current) => ({
      field,
      direction:
        current.field === field && current.direction === 'asc' ? 'desc' : 'asc',
    }))
    setLoading(true)
    setError(null)
    setRawOffset(0)
  }
  const updateGraphs = async () => {
    setUpdatingGraphs(true)
    setRefreshMessage(null)
    try {
      const response = await fetch('/api/analytics/refresh', { method: 'POST' })
      if (!response.ok) {
        const detail = (await response.json().catch(() => null)) as { detail?: string } | null
        throw new Error(
          detail?.detail ?? `Graph update failed (${response.status} ${response.statusText}).`,
        )
      }
      const result = (await response.json()) as { source_rows: number }
      setRefreshMessage({
        text: `Graphs updated from ${result.source_rows.toLocaleString()} raw records.`,
        error: false,
      })
      setLoading(true)
      setError(null)
      setRefreshKey((value) => value + 1)
    } catch (reason) {
      setRefreshMessage({
        text: reason instanceof Error ? reason.message : 'Graph update failed unexpectedly.',
        error: true,
      })
    } finally {
      setUpdatingGraphs(false)
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); navigateTo('overview') }}>
          <span className="brand-mark">D</span>
          <span className="brand-name">data<span>pulse</span></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Dashboard pages">
          {pages.map((item) => (
            <button
              className={`nav-item${page === item.id ? ' active' : ''}`}
              key={item.id}
              onClick={() => navigateTo(item.id)}
              aria-label={item.label}
              aria-current={page === item.id ? 'page' : undefined}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
              {page === item.id && <span className="nav-active-mark" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="source-card">
          <div className="source-icon"><span className="pulse-dot" /></div>
          <div>
            <strong>Data pipeline</strong>
            <span><i /> Connected to MongoDB</span>
          </div>
        </div>
        <div className="sidebar-footer">DATAPULSE ANALYTICS <span>v0.1.0</span></div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Workspace</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{pageTitle}</strong>
          </div>
          <div className="topbar-actions">
            <span className="date-label">{today}</span>
            <span className="live-status"><i /> Live data</span>
            <button className="icon-button" onClick={retry} aria-label="Refresh dashboard" title="Refresh dashboard">
              <Icon name="refresh" size={17} />
            </button>
            <button
              className="button button-primary update-graphs-button"
              onClick={() => void updateGraphs()}
              disabled={updatingGraphs}
            >
              {updatingGraphs ? (
                <>
                  <span className="button-spinner" aria-hidden="true" />
                  Updating…
                </>
              ) : (
                'Update graphs'
              )}
            </button>
            <div className="user-avatar" aria-label="DataPulse workspace">DP</div>
          </div>
        </header>

        <div className="page-content">
          {refreshMessage && (
            <div
              className={`refresh-message${refreshMessage.error ? ' refresh-message-error' : ''}`}
              role={refreshMessage.error ? 'alert' : 'status'}
            >
              <span>{refreshMessage.text}</span>
              <button
                type="button"
                className="refresh-message-close"
                aria-label="Dismiss refresh message"
                onClick={() => setRefreshMessage(null)}
              >
                ×
              </button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <span className="eyebrow">ECOMMERCE ANALYTICS</span>
              <h1>{page === 'overview' ? 'Good data. Better decisions.' : pageTitle}</h1>
              <p>
                {page === 'overview'
                  ? 'Here’s what’s happening across your store.'
                  : page === 'products'
                    ? 'See which products are driving sales.'
                    : page === 'customers'
                      ? 'Understand customer value and purchase activity.'
                      : 'Browse original product-line records from your source collection.'}
              </p>
            </div>
            <div className="heading-decoration" aria-hidden="true">
              <span /><span /><span /><span /><span />
            </div>
          </div>

          {updatingGraphs ? (
            <LoadingPage refreshing />
          ) : loading ? (
            <LoadingPage />
          ) : error ? (
            <ErrorPage message={error} onRetry={retry} />
          ) : page === 'overview' ? (
            <OverviewPage data={data} />
          ) : page === 'products' ? (
            <ProductsPage products={data.topProducts} />
          ) : page === 'customers' ? (
            <CustomersPage customers={data.customers} />
          ) : (
            <RawDataPage
              data={data.rawTransactions}
              onPageChange={changeRawPage}
              search={rawSearchInput}
              onSearchChange={setRawSearchInput}
              sort={rawSort}
              onSortChange={changeRawSort}
            />
          )}

          <footer className="page-footer">
            <span>DataPulse <b>·</b> Turning transactions into insight</span>
            <span>Powered by PySpark &amp; MongoDB</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
