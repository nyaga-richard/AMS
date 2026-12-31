const { query, pool } = require('../db/pool');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

async function seed() {
  try {
    console.log('Seeding database...');

    // Create admin user
    const adminId = uuidv4();
    const hashedPassword = await bcrypt.hash('admin123', 12);
    
    await query(
      `INSERT INTO users (id, email, name, phone, email_verified) 
       VALUES ($1, 'admin@apartment-ms.com', 'System Administrator', '0700000000', true)
       ON CONFLICT (email) DO NOTHING`,
      [adminId]
    );

    await query(
      `INSERT INTO accounts (id, user_id, account_id, provider_id, password)
       VALUES ($1, $2, $2, 'credential', $3)
       ON CONFLICT DO NOTHING`,
      [uuidv4(), adminId, hashedPassword]
    );

    // Assign super_admin role
    const roleResult = await query("SELECT id FROM roles WHERE name = 'super_admin'");
    if (roleResult.rows[0]) {
      await query(
        `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [adminId, roleResult.rows[0].id]
      );
    }

    // Create sample landlord
    const landlordId = uuidv4();
    await query(
      `INSERT INTO landlords (id, name, email, phone, national_id, management_fee_type, management_fee_value)
       VALUES ($1, 'John Kamau', 'john@example.com', '0712345678', 'ID001', 'percentage', 10)
       ON CONFLICT DO NOTHING`,
      [landlordId]
    );

    // Create sample property
    const propertyId = uuidv4();
    await query(
      `INSERT INTO properties (id, name, code, landlord_id, location, address, total_apartments, status)
       VALUES ($1, 'Green View Apartments', 'GV', $2, 'Nakuru', 'Kenyatta Avenue', 12, 'active')
       ON CONFLICT (code) DO NOTHING`,
      [propertyId, landlordId]
    );

    // Create sample apartments
    const apartmentData = [
      { number: 'A01', block: 'A', type: 'one_bedroom', rent: 15000, ref: 'GV-A01' },
      { number: 'A02', block: 'A', type: 'one_bedroom', rent: 15000, ref: 'GV-A02' },
      { number: 'A03', block: 'A', type: 'two_bedroom', rent: 20000, ref: 'GV-A03' },
      { number: 'B01', block: 'B', type: 'bedsitter', rent: 10000, ref: 'GV-B01' },
      { number: 'B02', block: 'B', type: 'bedsitter', rent: 10000, ref: 'GV-B02' },
      { number: 'B03', block: 'B', type: 'single', rent: 12000, ref: 'GV-B03' },
    ];

    for (const apt of apartmentData) {
      await query(
        `INSERT INTO apartments (id, property_id, block, apartment_number, payment_reference, apartment_type, monthly_rent, security_deposit, service_charge, garbage_charge, water_charge, occupancy_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'vacant')
         ON CONFLICT (payment_reference) DO NOTHING`,
        [uuidv4(), propertyId, apt.block, apt.number, apt.ref, apt.type, apt.rent, apt.rent, 1000, 200, 500]
      );
    }

    // Create sample tenants
    const tenants = [
      { name: 'Mary Wanjiku', phone: '0723456789', apt_ref: 'GV-A01', national_id: 'ID100' },
      { name: 'Peter Ochieng', phone: '0734567890', apt_ref: 'GV-A02', national_id: 'ID101' },
      { name: 'Grace Muthoni', phone: '0745678901', apt_ref: 'GV-A03', national_id: 'ID102' },
    ];

    for (const t of tenants) {
      const tenantId = uuidv4();
      const aptResult = await query('SELECT id, monthly_rent FROM apartments WHERE payment_reference = $1', [t.apt_ref]);
      if (aptResult.rows[0]) {
        await query(
          `INSERT INTO tenants (id, full_name, phone, national_id, apartment_id, status)
           VALUES ($1, $2, $3, $4, $5, 'active')
           ON CONFLICT DO NOTHING`,
          [tenantId, t.name, t.phone, t.national_id, aptResult.rows[0].id]
        );

        // Update apartment occupancy
        await query(
          `UPDATE apartments SET occupancy_status = 'occupied', current_tenant_id = $1 WHERE payment_reference = $2`,
          [tenantId, t.apt_ref]
        );

        // Create lease
        await query(
          `INSERT INTO leases (id, tenant_id, apartment_id, commencement_date, monthly_rent, security_deposit, status)
           VALUES ($1, $2, $3, CURRENT_DATE, $4, $4, 'active')`,
          [uuidv4(), tenantId, aptResult.rows[0].id, aptResult.rows[0].monthly_rent]
        );

        // Create tenancy history
        await query(
          `INSERT INTO tenancy_history (id, tenant_id, apartment_id, start_date, reason)
           VALUES ($1, $2, $3, CURRENT_DATE, 'check_in')`,
          [uuidv4(), tenantId, aptResult.rows[0].id]
        );

        // Create sample invoice for current month
        const now = new Date();
        const invoiceId = uuidv4();
        const totalAmount = parseFloat(aptResult.rows[0].monthly_rent) + 1000 + 200 + 500;
        await query(
          `INSERT INTO rent_invoices (id, invoice_number, tenant_id, apartment_id, property_id, billing_month, billing_year, invoice_date, due_date, monthly_rent, water_charges, garbage_charges, service_charges, total_amount, outstanding_balance, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE, CURRENT_DATE + 5, $8, 500, 200, 1000, $9, $9, 'unpaid')
           ON CONFLICT DO NOTHING`,
          [invoiceId, `INV-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}-${t.apt_ref}`, tenantId, aptResult.rows[0].id, propertyId, now.getMonth()+1, now.getFullYear(), aptResult.rows[0].monthly_rent, totalAmount]
        );
      }
    }

    // Create property manager user
    const managerId = uuidv4();
    const managerPassword = await bcrypt.hash('manager123', 12);
    await query(
      `INSERT INTO users (id, email, name, phone, email_verified) VALUES ($1, 'manager@apartment-ms.com', 'Property Manager', '0700000001', true) ON CONFLICT (email) DO NOTHING`,
      [managerId]
    );
    await query(
      `INSERT INTO accounts (id, user_id, account_id, provider_id, password) VALUES ($1, $2, $2, 'credential', $3) ON CONFLICT DO NOTHING`,
      [uuidv4(), managerId, managerPassword]
    );
    const managerRole = await query("SELECT id FROM roles WHERE name = 'property_manager'");
    if (managerRole.rows[0]) {
      await query(`INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [managerId, managerRole.rows[0].id]);
    }

    // Assign manager to property
    await query(
      `INSERT INTO property_users (property_id, user_id, role) VALUES ($1, $2, 'manager') ON CONFLICT DO NOTHING`,
      [propertyId, managerId]
    );

    // Create accountant user
    const accountantId = uuidv4();
    const accountantPassword = await bcrypt.hash('accountant123', 12);
    await query(
      `INSERT INTO users (id, email, name, phone, email_verified) VALUES ($1, 'accountant@apartment-ms.com', 'Accountant', '0700000002', true) ON CONFLICT (email) DO NOTHING`,
      [accountantId]
    );
    await query(
      `INSERT INTO accounts (id, user_id, account_id, provider_id, password) VALUES ($1, $2, $2, 'credential', $3) ON CONFLICT DO NOTHING`,
      [uuidv4(), accountantId, accountantPassword]
    );
    const accRole = await query("SELECT id FROM roles WHERE name = 'accountant'");
    if (accRole.rows[0]) {
      await query(`INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [accountantId, accRole.rows[0].id]);
    }

    console.log('✅ Database seeded successfully!');
    console.log('\n📋 Login Credentials:');
    console.log('  Admin: admin@apartment-ms.com / admin123');
    console.log('  Manager: manager@apartment-ms.com / manager123');
    console.log('  Accountant: accountant@apartment-ms.com / accountant123');
  } catch (error) {
    console.error('❌ Seed error:', error.message);
    console.error(error);
  } finally {
    await pool.end();
  }
}

seed();
