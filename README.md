# 🏢 Apartment Management System (AMS)

A comprehensive, production-ready multi-property Apartment Management System with M-Pesa Paybill integration, built for property owners, landlords, and property management companies in Kenya.

## 🌟 Features

### Core Functionality
- **Multi-Property Management**: Manage multiple properties, landlords, and apartments
- **Tenant Management**: Complete tenant registration, leasing, and tenancy history
- **M-Pesa Integration**: Automatic payment processing via Safaricom Daraja API (C2B Paybill)
- **Automatic Invoicing**: Generate monthly rent invoices automatically
- **Smart Payment Allocation**: Automatically allocate payments to oldest outstanding invoices first
- **Real-time Dashboard**: Live statistics, charts, and collection tracking
- **Double-Entry Accounting**: Full chart of accounts, journal entries, and financial reports
- **Expense Tracking**: Record and approve property expenses
- **Payment Register**: Excel-style monthly collection view with conditional formatting
- **M-Pesa Reconciliation**: Import and match M-Pesa statements
- **Audit Trail**: Complete audit logging for all financial and administrative actions
- **Excel/PDF Exports**: Export reports to Excel and PDF formats

### Payment Processing
- Automatic M-Pesa Paybill payment detection
- Duplicate payment prevention using transaction IDs
- Unallocated payment handling with manual allocation
- Payment reversal with full audit trail
- Security deposit management (separate from rental income)
- Credit balance tracking and automatic application

### User Roles
- **Super Administrator**: Full system access
- **Property Manager**: Manage assigned properties
- **Accountant**: Financial management and reconciliation
- **Landlord**: View property financials
- **Caretaker**: Maintenance and meter readings
- **Tenant**: Self-service portal

## 🛠 Technology Stack

| Component | Technology |
|-----------|-----------|
| Frontend | Next.js 14 with TypeScript, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL 15 |
| Charts | Recharts |
| Payments | Safaricom Daraja API |
| Deployment | Docker, Docker Compose |
| Authentication | JWT-based auth (Better Auth compatible) |
| Excel Export | ExcelJS |
| PDF Export | PDFKit |

## 📁 Project Structure

```
AMS/
├── backend/                  # Node.js Express API
│   ├── src/
│   │   ├── config/          # Configuration
│   │   ├── db/              # Database migration & connection
│   │   ├── middleware/      # Auth, audit, validation
│   │   ├── models/          # Database models
│   │   ├── routes/          # API routes
│   │   ├── services/        # Business logic (M-Pesa, etc.)
│   │   └── index.js         # Server entry point
│   ├── tests/               # Automated tests
│   ├── Dockerfile
│   └── package.json
├── frontend/                # Next.js React app
│   ├── src/
│   │   ├── app/             # Pages (App Router)
│   │   ├── components/      # Reusable components
│   │   ├── lib/             # API client, utilities
│   │   └── store/           # State management
│   ├── Dockerfile
│   └── package.json
├── docker/                  # Docker configs
│   ├── nginx.conf           # Reverse proxy config
│   └── ssl/                 # SSL certificates
├── scripts/                 # Utility scripts
├── docker-compose.yml       # Container orchestration
├── .env.example             # Environment template
└── README.md
```

## 🚀 Quick Start

### Prerequisites
- Docker and Docker Compose
- (For development) Node.js 18+, PostgreSQL 15+

### Development Setup

1. **Clone and configure:**
```bash
cd AMS
cp .env.example .env
# Edit .env with your settings
```

2. **Start PostgreSQL:**
```bash
# Either use Docker
docker-compose up -d postgres

# Or use local PostgreSQL and update DATABASE_URL in .env
```

3. **Backend setup:**
```bash
cd backend
npm install
npm run migrate    # Run database migrations
npm run seed       # Seed sample data
npm run dev        # Start development server (port 5000)
```

4. **Frontend setup:**
```bash
cd frontend
npm install
npm run dev        # Start development server (port 3000)
```

5. **Access the application:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

### Default Login Credentials
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@apartment-ms.com | admin123 |
| Manager | manager@apartment-ms.com | manager123 |
| Accountant | accountant@apartment-ms.com | accountant123 |

### Production Deployment

```bash
# 1. Copy production environment
cp .env.production.example .env
# Edit .env with production values

# 2. Build and start all services
docker-compose up -d --build

# 3. Run database migrations
docker-compose exec backend node src/db/migrate.js

# 4. Seed initial data (first time only)
docker-compose exec backend node src/db/seed.js
```

### Production Deployment with Cloudflare Tunnel

```bash
# 1. Install cloudflared
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o /usr/local/bin/cloudflared
chmod +x /usr/local/bin/cloudflared

# 2. Authenticate
cloudflared tunnel login

# 3. Create tunnel
cloudflared tunnel create ams-tunnel

# 4. Configure DNS
cloudflared tunnel route dns ams-tunnel your-domain.com

# 5. Create config file
cat > /etc/cloudflared/config.yml << EOF
tunnel: <your-tunnel-id>
credentials-file: /root/.cloudflared/<your-tunnel-id>.json
ingress:
  - hostname: your-domain.com
    service: http://localhost:80
  - service: http_status:404
EOF

# 6. Run as service
cloudflared service install
systemctl start cloudflared
```

## 🔌 M-Pesa Integration

### Configuration

1. Register on the [Safaricom Developer Portal](https://developer.safaricom.co.ke/)
2. Create an app and get your Consumer Key and Consumer Secret
3. Configure the Paybill number and Passkey
4. Set up callback URLs pointing to your server

### Payment Flow

```
Tenant → M-Pesa Menu → Paybill → Enter Business No → Enter Account Ref → Enter Amount → Confirm
                                                                    ↓
Safaricom → Callback → AMS Backend → Match Apartment → Record Payment → Allocate Invoices → Update Dashboard
```

### Callback URLs
- Confirmation: `https://your-domain.com/api/mpesa/confirmation`
- Validation: `https://your-domain.com/api/mpesa/validation`

## 📊 API Documentation

### Authentication
```
POST /api/auth/register    - Register new user
POST /api/auth/login       - Login
GET  /api/auth/me          - Get current user
POST /api/auth/logout      - Logout
```

### Core Resources
```
GET/POST       /api/properties      - List/Create properties
GET/PUT/DELETE /api/properties/:id  - Get/Update/Delete property
GET/POST       /api/apartments      - List/Create apartments
GET/POST       /api/tenants         - List/Create tenants
POST           /api/tenants/:id/check-in   - Check-in tenant
POST           /api/tenants/:id/check-out  - Check-out tenant
GET/POST       /api/invoices        - List/Create invoices
POST           /api/invoices/generate-monthly  - Generate monthly invoices
GET/POST       /api/payments        - List/Record payments
POST           /api/payments/:id/reverse  - Reverse payment
```

### M-Pesa
```
POST /api/mpesa/confirmation           - C2B Confirmation callback
POST /api/mpesa/validation             - C2B Validation callback
POST /api/mpesa/stk-push               - Initiate STK Push
POST /api/mpesa/register-urls          - Register C2B URLs
GET  /api/mpesa/transactions           - List transactions
GET  /api/mpesa/unallocated            - List unallocated payments
POST /api/mpesa/unallocated/:id/allocate - Allocate payment
```

### Reports & Accounting
```
GET /api/dashboard/summary     - Dashboard summary
GET /api/reports/rent-collection  - Rent collection register
GET /api/reports/outstanding      - Outstanding rent report
GET /api/accounting/trial-balance - Trial balance
GET /api/accounting/income-statement - Income statement
```

## 🗄 Database

### Key Tables
- `users`, `roles`, `permissions` - Authentication & authorization
- `landlords` - Property owners
- `properties`, `apartments` - Property management
- `tenants`, `leases`, `tenancy_history` - Tenant management
- `rent_invoices`, `invoice_items` - Billing
- `payments`, `payment_allocations` - Payment processing
- `mpesa_transactions`, `mpesa_callbacks` - M-Pesa integration
- `unallocated_payments` - Unmatched payments
- `chart_of_accounts`, `journal_entries`, `journal_lines` - Double-entry accounting
- `expenses`, `expense_categories` - Expense tracking
- `audit_logs` - Complete audit trail

### All monetary values use DECIMAL(12,2) - never floating point.

## 🔒 Security

- JWT-based authentication with secure token management
- Role-based access control (RBAC) with fine-grained permissions
- Property-level and landlord-level data isolation
- Rate limiting on all API endpoints
- Helmet.js security headers
- CORS configuration
- M-Pesa credential encryption at rest
- No sensitive data in logs
- HTTPS required for production
- Input validation on all endpoints
- Duplicate payment prevention

## 📝 License

This is a proprietary system built for the Kenyan property management market.

## 🤝 Support

For support, please contact the development team.
