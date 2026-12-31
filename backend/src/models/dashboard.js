const { query } = require('../db/pool');

// Get dashboard summary data
const getDashboardSummary = async (filters = {}) => {
  const { propertyId, landlordId, month, year } = filters;
  const currentMonth = month || new Date().getMonth() + 1;
  const currentYear = year || new Date().getFullYear();

  // Total properties
  let propCondition = '';
  const propParams = [];
  if (landlordId) { propCondition = 'WHERE landlord_id = $1'; propParams.push(landlordId); }

  const propertiesResult = await query(`SELECT COUNT(*) as count FROM properties ${propCondition}`, propParams);

  // Total apartments
  let aptCondition = '';
  const aptParams = [];
  if (propertyId) { aptCondition = 'WHERE property_id = $1'; aptParams.push(propertyId); }
  else if (landlordId) {
    aptCondition = 'WHERE property_id IN (SELECT id FROM properties WHERE landlord_id = $1)';
    aptParams.push(landlordId);
  }

  const apartmentsResult = await query(
    `SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE occupancy_status = 'occupied') as occupied,
      COUNT(*) FILTER (WHERE occupancy_status = 'vacant') as vacant,
      COUNT(*) FILTER (WHERE occupancy_status = 'reserved') as reserved,
      COALESCE(SUM(monthly_rent) FILTER (WHERE occupancy_status = 'occupied'), 0) as expected_monthly_rent
     FROM apartments ${aptCondition}`,
    aptParams
  );

  // Monthly collections
  const collParams = [currentMonth, currentYear];
  let collCondition = '';
  if (propertyId) { collCondition = 'AND property_id = $3'; collParams.push(propertyId); }

  const collectionsResult = await query(
    `SELECT 
      COALESCE(SUM(amount), 0) as rent_collected,
      COUNT(*) as payment_count,
      COALESCE(SUM(amount) FILTER (WHERE payment_method = 'mpesa'), 0) as mpesa_collected
     FROM payments 
     WHERE EXTRACT(MONTH FROM payment_date) = $1 AND EXTRACT(YEAR FROM payment_date) = $2 
       AND status = 'completed' ${collCondition}`,
    collParams
  );

  // Outstanding rent
  const outstandingResult = await query(
    `SELECT COALESCE(SUM(outstanding_balance), 0) as total_outstanding
     FROM rent_invoices 
     WHERE status IN ('unpaid', 'partial', 'overdue') ${propertyId ? 'AND property_id = $1' : ''}`,
    propertyId ? [propertyId] : []
  );

  // Today's collections
  const todayResult = await query(
    `SELECT COALESCE(SUM(amount), 0) as today_collections, COUNT(*) as today_count
     FROM payments 
     WHERE payment_date::date = CURRENT_DATE AND status = 'completed' ${propertyId ? 'AND property_id = $1' : ''}`,
    propertyId ? [propertyId] : []
  );

  // Monthly expenses
  const expenseParams = [currentMonth, currentYear];
  let expCondition = '';
  if (propertyId) { expCondition = 'AND property_id = $3'; expenseParams.push(propertyId); }

  const expensesResult = await query(
    `SELECT COALESCE(SUM(amount), 0) as monthly_expenses
     FROM expenses 
     WHERE EXTRACT(MONTH FROM expense_date) = $1 AND EXTRACT(YEAR FROM expense_date) = $2
       AND approval_status = 'approved' ${expCondition}`,
    expenseParams
  );

  // Unallocated payments count
  const unallocatedResult = await query(
    `SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total 
     FROM unallocated_payments WHERE status = 'unallocated'`
  );

  // Net rental income
  const rentCollected = parseFloat(collectionsResult.rows[0].rent_collected) || 0;
  const monthlyExpenses = parseFloat(expensesResult.rows[0].monthly_expenses) || 0;
  const netIncome = rentCollected - monthlyExpenses;

  // Expected vs collected
  const expectedRent = parseFloat(apartmentsResult.rows[0].expected_monthly_rent) || 0;
  const collectionPercentage = expectedRent > 0 ? Math.round((rentCollected / expectedRent) * 100) : 0;

  return {
    totalProperties: parseInt(propertiesResult.rows[0].count),
    totalApartments: parseInt(apartmentsResult.rows[0].total),
    occupiedApartments: parseInt(apartmentsResult.rows[0].occupied),
    vacantApartments: parseInt(apartmentsResult.rows[0].vacant),
    reservedApartments: parseInt(apartmentsResult.rows[0].reserved),
    expectedMonthlyRent: expectedRent,
    rentCollected,
    outstandingRent: parseFloat(outstandingResult.rows[0].total_outstanding) || 0,
    collectionPercentage,
    todayCollections: parseFloat(todayResult.rows[0].today_collections) || 0,
    todayPaymentCount: parseInt(todayResult.rows[0].today_count),
    monthlyExpenses,
    netRentalIncome: netIncome,
    unallocatedPayments: parseInt(unallocatedResult.rows[0].count),
    unallocatedTotal: parseFloat(unallocatedResult.rows[0].total) || 0,
    mpesaCollected: parseFloat(collectionsResult.rows[0].mpesa_collected) || 0,
    occupancyRate: parseInt(apartmentsResult.rows[0].total) > 0
      ? Math.round((parseInt(apartmentsResult.rows[0].occupied) / parseInt(apartmentsResult.rows[0].total)) * 100)
      : 0
  };
};

// Get monthly collection chart data
const getMonthlyCollectionChart = async (year, propertyId) => {
  const params = [year];
  let condition = '';
  if (propertyId) { condition = 'AND property_id = $2'; params.push(propertyId); }

  const result = await query(
    `SELECT 
      EXTRACT(MONTH FROM invoice_date)::int as month,
      COALESCE(SUM(total_amount), 0) as expected,
      COALESCE(SUM(amount_paid), 0) as collected
     FROM rent_invoices 
     WHERE billing_year = $1 ${condition}
     GROUP BY EXTRACT(MONTH FROM invoice_date)::int
     ORDER BY month`,
    params
  );

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return months.map((name, i) => {
    const data = result.rows.find(r => r.month === i + 1);
    return {
      month: name,
      expected: parseFloat(data?.expected) || 0,
      collected: parseFloat(data?.collected) || 0
    };
  });
};

// Get outstanding by property
const getOutstandingByProperty = async () => {
  const result = await query(
    `SELECT p.name, p.code,
     COALESCE(SUM(ri.outstanding_balance), 0) as outstanding
     FROM rent_invoices ri
     JOIN properties p ON ri.property_id = p.id
     WHERE ri.status IN ('unpaid', 'partial', 'overdue')
     GROUP BY p.id, p.name, p.code
     ORDER BY outstanding DESC`
  );
  return result.rows.map(r => ({ ...r, outstanding: parseFloat(r.outstanding) }));
};

// Get occupancy by property
const getOccupancyByProperty = async () => {
  const result = await query(
    `SELECT p.name, p.code,
     COUNT(*) as total,
     COUNT(*) FILTER (WHERE a.occupancy_status = 'occupied') as occupied,
     COUNT(*) FILTER (WHERE a.occupancy_status = 'vacant') as vacant
     FROM apartments a
     JOIN properties p ON a.property_id = p.id
     GROUP BY p.id, p.name, p.code
     ORDER BY p.name`
  );
  return result.rows.map(r => ({
    property: r.name,
    code: r.code,
    total: parseInt(r.total),
    occupied: parseInt(r.occupied),
    vacant: parseInt(r.vacant),
    occupancyRate: r.total > 0 ? Math.round((parseInt(r.occupied) / parseInt(r.total)) * 100) : 0
  }));
};

// Get rent arrears ageing
const getArrearsAgeing = async () => {
  const result = await query(
    `SELECT 
      CASE 
        WHEN due_date IS NULL THEN 'No Due Date'
        WHEN due_date >= CURRENT_DATE THEN 'Not Due'
        WHEN CURRENT_DATE - due_date <= 30 THEN '1-30 days'
        WHEN CURRENT_DATE - due_date <= 60 THEN '31-60 days'
        WHEN CURRENT_DATE - due_date <= 90 THEN '61-90 days'
        ELSE '90+ days'
      END as age_bracket,
      COUNT(*) as invoice_count,
      COALESCE(SUM(outstanding_balance), 0) as total_outstanding
     FROM rent_invoices
     WHERE status IN ('unpaid', 'partial', 'overdue')
     GROUP BY 1
     ORDER BY 1`
  );
  return result.rows.map(r => ({ ...r, total_outstanding: parseFloat(r.total_outstanding) }));
};

// Get income vs expenses for a year
const getIncomeVsExpenses = async (year) => {
  const incomeResult = await query(
    `SELECT EXTRACT(MONTH FROM payment_date)::int as month,
     COALESCE(SUM(amount), 0) as income
     FROM payments
     WHERE EXTRACT(YEAR FROM payment_date) = $1 AND status = 'completed'
     GROUP BY EXTRACT(MONTH FROM payment_date)::int ORDER BY month`,
    [year]
  );

  const expenseResult = await query(
    `SELECT EXTRACT(MONTH FROM expense_date)::int as month,
     COALESCE(SUM(amount), 0) as expenses
     FROM expenses
     WHERE EXTRACT(YEAR FROM expense_date) = $1 AND approval_status = 'approved'
     GROUP BY EXTRACT(MONTH FROM expense_date)::int ORDER BY month`,
    [year]
  );

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return months.map((name, i) => {
    const inc = incomeResult.rows.find(r => r.month === i + 1);
    const exp = expenseResult.rows.find(r => r.month === i + 1);
    return {
      month: name,
      income: parseFloat(inc?.income) || 0,
      expenses: parseFloat(exp?.expenses) || 0
    };
  });
};

// Payment register - monthly view
const getPaymentRegister = async (month, year, propertyId) => {
  const params = [month, year];
  let condition = '';
  if (propertyId) { condition = 'AND a.property_id = $3'; params.push(propertyId); }

  const result = await query(
    `SELECT 
      a.id as apartment_id,
      a.apartment_number,
      a.payment_reference,
      a.block,
      a.monthly_rent,
      t.full_name as tenant_name,
      t.id as tenant_id,
      p.name as property_name,
      p.code as property_code,
      a.occupancy_status,
      COALESCE(ri.total_amount, 0) as invoice_amount,
      COALESCE(ri.amount_paid, 0) as amount_paid,
      COALESCE(ri.outstanding_balance, 0) as balance,
      CASE 
        WHEN ri.status = 'paid' THEN 'paid'
        WHEN ri.status = 'partial' THEN 'partial'
        WHEN ri.outstanding_balance > 0 THEN 'unpaid'
        WHEN a.occupancy_status = 'vacant' THEN 'vacant'
        ELSE 'none'
      END as payment_status
     FROM apartments a
     LEFT JOIN tenants t ON a.current_tenant_id = t.id
     LEFT JOIN properties p ON a.property_id = p.id
     LEFT JOIN rent_invoices ri ON ri.apartment_id = a.id AND ri.billing_month = $1 AND ri.billing_year = $2
     WHERE 1=1 ${condition}
     ORDER BY p.code, a.block, a.apartment_number`,
    params
  );
  return result.rows;
};

module.exports = {
  getDashboardSummary,
  getMonthlyCollectionChart,
  getOutstandingByProperty,
  getOccupancyByProperty,
  getArrearsAgeing,
  getIncomeVsExpenses,
  getPaymentRegister
};
