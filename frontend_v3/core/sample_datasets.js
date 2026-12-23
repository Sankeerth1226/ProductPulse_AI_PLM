// ProductPulse v3.0 — 8 Realistic DEMO DATA Generators (Deterministic PRNG)
window.PPSampleDatasets = (function () {
  function mulberry32(a) {
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function dateOffset(baseYear, baseMonth, dayOffset) {
    const d = new Date(Date.UTC(baseYear, baseMonth - 1, 1 + dayOffset));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }

  function buildProductLifecycle() {
    const rng = mulberry32(101);
    const stages = ['Introduction', 'Growth', 'Maturity', 'Decline'];
    const cats = ['Smart Sensor', 'Edge Gateway', 'Battery Pack', 'Control Module'];
    const regions = ['North America', 'Europe', 'APAC', 'LATAM'];
    const rows = [];
    for (let i = 1; i <= 120; i++) {
      const st = stages[Math.floor((i - 1) / 30)];
      const mult = st === 'Introduction' ? 0.55 : st === 'Growth' ? 1.35 : st === 'Maturity' ? 1.15 : 0.45;
      const mkt = Math.round((8000 + rng() * 24000) * mult);
      const price = Math.round((120 + rng() * 180) * 100) / 100;
      const defect = Math.round(((st === 'Introduction' ? 3.8 : st === 'Decline' ? 4.4 : 1.5) + rng() * 2.1) * 100) / 100;
      const units = Math.max(40, Math.round(180 * mult + mkt * 0.018 - price * 0.65 - defect * 22 + (rng() - 0.5) * 90));
      const rev = Math.round(units * price);
      const rating = Math.min(5, Math.max(1.8, Math.round((4.6 - defect * 0.22 + (rng() - 0.5) * 0.4) * 100) / 100));
      rows.push({
        Product_ID: `PLM-${1000 + i}`,
        Product_Name: `${cats[i % 4]} X${(i % 9) + 1}`,
        Lifecycle_Stage: st,
        Region: regions[i % 4],
        Launch_Date: dateOffset(2024, 1, i * 6),
        Marketing_Spend: i % 29 === 0 ? '' : mkt,
        Unit_Price: price,
        Defect_Rate: i === 45 ? 19.4 : defect, // intentional anomaly
        Units_Sold: i === 77 ? 2450 : units,   // intentional anomaly
        Revenue_USD: rev,
        Customer_Rating: i % 37 === 0 ? '' : rating
      });
    }
    // 2 intentional duplicates for Data Quality & Cleaning demos
    rows.push({ ...rows[4] });
    rows.push({ ...rows[19] });
    return {
      id: 'demo_product_lifecycle',
      name: 'Product_Lifecycle_DEMO.csv',
      label: 'Product Lifecycle',
      folder: 'PLM & Lifecycle',
      tags: ['DEMO DATA', 'PLM', 'Session-3'],
      isDemo: true,
      description: '122 product lifecycle records across Introduction, Growth, Maturity, and Decline stages with marketing spend, defect rate, units sold, and revenue.',
      columns: Object.keys(rows[0]),
      rows
    };
  }

  function buildProductSales() {
    const rng = mulberry32(202);
    const channels = ['Direct Web', 'Enterprise B2B', 'Retail Partner', 'Marketplace'];
    const segments = ['SMB', 'Mid-Market', 'Enterprise', 'Consumer'];
    const rows = [];
    for (let i = 1; i <= 100; i++) {
      const disc = Math.round(rng() * 25);
      const ad = Math.round(2500 + rng() * 18000);
      const unitPrice = Math.round((45 + rng() * 210) * 100) / 100;
      const qty = Math.max(15, Math.round(90 + ad * 0.015 + disc * 3.5 - unitPrice * 0.32 + (rng() - 0.5) * 45));
      const revenue = Math.round(qty * unitPrice * (1 - disc / 100));
      rows.push({
        Order_ID: `ORD-${5000 + i}`,
        Sale_Date: dateOffset(2025, 1, i * 3),
        Channel: channels[i % 4],
        Segment: segments[(i + 1) % 4],
        Ad_Spend: i % 24 === 0 ? '' : ad,
        Discount_Pct: disc,
        Unit_Price: unitPrice,
        Units_Sold: i === 60 ? 1890 : qty,
        Net_Revenue: revenue
      });
    }
    rows.push({ ...rows[10] });
    return {
      id: 'demo_product_sales',
      name: 'Product_Sales_DEMO.csv',
      label: 'Product Sales',
      folder: 'Sales & Finance',
      tags: ['DEMO DATA', 'Sales', 'Revenue'],
      isDemo: true,
      description: '101 multi-channel product sales transactions with ad spend, discount percentages, unit pricing, and net revenue.',
      columns: Object.keys(rows[0]),
      rows
    };
  }

  function buildManufacturing() {
    const rng = mulberry32(303);
    const plants = ['Austin Plant A', 'Munich Plant B', 'Hyderabad Plant C', 'Osaka Plant D'];
    const shifts = ['Morning', 'Swing', 'Night'];
    const rows = [];
    for (let i = 1; i <= 90; i++) {
      const temp = Math.round((68 + rng() * 26) * 10) / 10;
      const speed = Math.round(450 + rng() * 450);
      const downtime = Math.round((5 + rng() * 55) * 10) / 10;
      const defects = Math.max(0, Math.round(2 + (temp - 70) * 0.35 + speed * 0.008 + (rng() - 0.5) * 4));
      const output = Math.max(120, Math.round(speed * 1.4 - downtime * 4.5 - defects * 6 + (rng() - 0.5) * 40));
      rows.push({
        Batch_ID: `MFG-${300 + i}`,
        Run_Date: dateOffset(2025, 2, i * 2),
        Plant: plants[i % 4],
        Shift: shifts[i % 3],
        Machine_Temp_C: i === 33 ? 132.5 : temp,
        Line_Speed_RPM: speed,
        Downtime_Min: i % 22 === 0 ? '' : downtime,
        Defects_Count: defects,
        Batch_Output: output
      });
    }
    return {
      id: 'demo_manufacturing',
      name: 'Manufacturing_DEMO.csv',
      label: 'Manufacturing',
      folder: 'Operations & Supply',
      tags: ['DEMO DATA', 'Operations', 'Telemetry'],
      isDemo: true,
      description: '90 manufacturing batch telemetry records tracking machine temperature, line speed, downtime, defect counts, and batch output.',
      columns: Object.keys(rows[0]),
      rows
    };
  }

  function buildCustomerFeedback() {
    const rng = mulberry32(404);
    const tiers = ['Starter', 'Pro', 'Enterprise'];
    const sentiments = ['Positive', 'Neutral', 'Negative'];
    const rows = [];
    for (let i = 1; i <= 85; i++) {
      const respHrs = Math.round((1 + rng() * 46) * 10) / 10;
      const nps = Math.max(-100, Math.min(100, Math.round(78 - respHrs * 1.9 + (rng() - 0.5) * 30)));
      const csat = Math.max(1, Math.min(5, Math.round((4.8 - respHrs * 0.055 + (rng() - 0.5) * 0.5) * 100) / 100));
      const sent = csat >= 4 ? sentiments[0] : csat >= 3 ? sentiments[1] : sentiments[2];
      rows.push({
        Ticket_ID: `FBK-${700 + i}`,
        Submitted_Date: dateOffset(2025, 3, i * 2),
        Plan_Tier: tiers[i % 3],
        Sentiment: sent,
        Response_Hours: i === 40 ? 168.0 : respHrs,
        CSAT_Score: i % 19 === 0 ? '' : csat,
        NPS_Score: nps,
        Resolution_Days: Math.round((respHrs / 12 + rng() * 2) * 10) / 10
      });
    }
    return {
      id: 'demo_customer_feedback',
      name: 'Customer_Feedback_DEMO.csv',
      label: 'Customer Feedback',
      folder: 'PLM & Lifecycle',
      tags: ['DEMO DATA', 'CX', 'NPS'],
      isDemo: true,
      description: '85 customer feedback and support telemetry records with response hours, CSAT, NPS, and resolution times.',
      columns: Object.keys(rows[0]),
      rows
    };
  }

  function buildInventory() {
    const rng = mulberry32(505);
    const wh = ['WH-East', 'WH-West', 'WH-Central', 'WH-EU'];
    const stages = ['Introduction', 'Growth', 'Maturity', 'Decline'];
    const rows = [];
    for (let i = 1; i <= 80; i++) {
      const stock = Math.round(40 + rng() * 950);
      const reorder = Math.round(100 + rng() * 220);
      const lead = Math.round(3 + rng() * 24);
      const unitCost = Math.round((15 + rng() * 145) * 100) / 100;
      rows.push({
        SKU: `SKU-${2000 + i}`,
        Updated_Date: dateOffset(2025, 4, i * 2),
        Warehouse: wh[i % 4],
        Lifecycle_Stage: stages[i % 4],
        Stock_On_Hand: i === 25 ? 4200 : stock,
        Reorder_Point: reorder,
        Lead_Time_Days: i % 20 === 0 ? '' : lead,
        Unit_Cost_USD: unitCost,
        Inventory_Value: Math.round(stock * unitCost)
      });
    }
    return {
      id: 'demo_inventory',
      name: 'Inventory_Management_DEMO.csv',
      label: 'Inventory Management',
      folder: 'Operations & Supply',
      tags: ['DEMO DATA', 'Inventory', 'SKU'],
      isDemo: true,
      description: '80 warehouse SKU inventory records tracking stock on hand, reorder points, lead times, unit costs, and total inventory value.',
      columns: Object.keys(rows[0]),
      rows
    };
  }

  function buildProductQuality() {
    const rng = mulberry32(606);
    const lines = ['Line-Alpha', 'Line-Beta', 'Line-Gamma'];
    const grades = ['A', 'B', 'C'];
    const rows = [];
    for (let i = 1; i <= 80; i++) {
      const insp = Math.round(200 + rng() * 800);
      const fail = Math.max(0, Math.round(insp * (0.01 + rng() * 0.06)));
      const passRate = Math.round(((insp - fail) / insp) * 10000) / 100;
      const rework = Math.round(fail * (22 + rng() * 35));
      rows.push({
        Audit_ID: `QA-${400 + i}`,
        Audit_Date: dateOffset(2025, 1, i * 3),
        Production_Line: lines[i % 3],
        Quality_Grade: passRate > 97 ? grades[0] : passRate > 94 ? grades[1] : grades[2],
        Units_Inspected: insp,
        Failed_Units: i === 52 ? 210 : fail,
        Pass_Rate_Pct: i % 25 === 0 ? '' : passRate,
        Rework_Cost_USD: rework
      });
    }
    return {
      id: 'demo_product_quality',
      name: 'Product_Quality_DEMO.csv',
      label: 'Product Quality',
      folder: 'Operations & Supply',
      tags: ['DEMO DATA', 'QA', 'Defects'],
      isDemo: true,
      description: '80 quality assurance audit records with inspected volumes, failure counts, pass rates, grades, and rework costs.',
      columns: Object.keys(rows[0]),
      rows
    };
  }

  function buildRevenueProfit() {
    const rng = mulberry32(707);
    const units = ['Hardware', 'Cloud Subscriptions', 'Field Services', 'Accessories'];
    const stages = ['Introduction', 'Growth', 'Maturity', 'Decline'];
    const rows = [];
    for (let i = 1; i <= 84; i++) {
      const rev = Math.round(45000 + rng() * 210000);
      const cogs = Math.round(rev * (0.34 + rng() * 0.24));
      const opex = Math.round(rev * (0.14 + rng() * 0.16));
      const profit = rev - cogs - opex;
      const margin = Math.round((profit / rev) * 10000) / 100;
      rows.push({
        Record_ID: `FIN-${800 + i}`,
        Period_Date: dateOffset(2024, 6, i * 7),
        Business_Unit: units[i % 4],
        Lifecycle_Stage: stages[i % 4],
        Revenue_USD: rev,
        COGS_USD: cogs,
        OpEx_USD: i % 21 === 0 ? '' : opex,
        Net_Profit_USD: i === 61 ? -95000 : profit,
        Profit_Margin_Pct: margin
      });
    }
    return {
      id: 'demo_revenue_profit',
      name: 'Revenue_Profit_DEMO.csv',
      label: 'Revenue & Profit',
      folder: 'Sales & Finance',
      tags: ['DEMO DATA', 'Finance', 'Margin'],
      isDemo: true,
      description: '84 financial performance periods across business units with revenue, COGS, OpEx, net profit, and profit margins.',
      columns: Object.keys(rows[0]),
      rows
    };
  }

  function buildSupplyChain() {
    const rng = mulberry32(808);
    const suppliers = ['Apex Components', 'Nordic Silicon', 'Pacific Circuits', 'Vanguard Plastics'];
    const modes = ['Air Freight', 'Ocean', 'Ground', 'Rail'];
    const rows = [];
    for (let i = 1; i <= 80; i++) {
      const dist = Math.round(350 + rng() * 7500);
      const transit = Math.max(2, Math.round(dist / 420 + rng() * 6));
      const delay = Math.max(0, Math.round((rng() - 0.55) * 10));
      const cost = Math.round(1200 + dist * 0.85 + delay * 190 + (rng() - 0.5) * 400);
      rows.push({
        Shipment_ID: `SHP-${900 + i}`,
        Ship_Date: dateOffset(2025, 2, i * 3),
        Supplier: suppliers[i % 4],
        Transport_Mode: modes[i % 4],
        Distance_KM: dist,
        Transit_Days: i % 26 === 0 ? '' : transit,
        Delay_Days: i === 44 ? 29 : delay,
        Freight_Cost_USD: cost,
        On_Time_Score: Math.max(20, Math.min(100, Math.round(98 - delay * 7.5)))
      });
    }
    return {
      id: 'demo_supply_chain',
      name: 'Supply_Chain_DEMO.csv',
      label: 'Supply Chain',
      folder: 'Operations & Supply',
      tags: ['DEMO DATA', 'Logistics', 'Suppliers'],
      isDemo: true,
      description: '80 supplier shipment records tracking transport modes, distances, transit times, delays, freight costs, and on-time scores.',
      columns: Object.keys(rows[0]),
      rows
    };
  }

  return {
    getAll() {
      return [
        buildProductLifecycle(),
        buildProductSales(),
        buildManufacturing(),
        buildCustomerFeedback(),
        buildInventory(),
        buildProductQuality(),
        buildRevenueProfit(),
        buildSupplyChain()
      ];
    },
    getById(id) {
      return this.getAll().find(d => d.id === id) || null;
    }
  };
})();
