// All money maths lives here so the preview and the final bill can never disagree.
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function compute(items, s, discountInput = 0) {
  const gstOn = s.gst_enabled === '1';
  const defRate = Number(s.gst_rate || 0);
  const inclusive = s.price_mode === 'inclusive';
  const scPct = Number(s.service_charge_pct || 0);

  const lines = items.filter((i) => i.status !== 'cancelled').map((i) => {
    const amount = r2(i.price * i.quantity);
    const rate = gstOn ? Number(i.gst_rate ?? defRate) : 0;
    const base = inclusive && gstOn ? amount / (1 + rate / 100) : amount;
    return { name: i.name, quantity: i.quantity, price: i.price, amount, rate, base };
  });

  const subtotal = r2(lines.reduce((a, l) => a + l.amount, 0));
  const discount = Math.min(Math.max(Number(discountInput) || 0, 0), subtotal);
  const factor = subtotal > 0 ? 1 - discount / subtotal : 1;

  const byRate = {};
  let net = 0;
  lines.forEach((l) => {
    const taxable = l.base * factor;
    net += taxable;
    byRate[l.rate] = (byRate[l.rate] || 0) + (taxable * l.rate) / 100;
  });
  net = r2(net);

  const serviceCharge = r2((net * scPct) / 100);
  if (serviceCharge > 0 && gstOn) byRate[defRate] = (byRate[defRate] || 0) + (serviceCharge * defRate) / 100;

  const taxes = Object.keys(byRate)
    .map(Number)
    .filter((rate) => rate > 0)
    .sort((a, b) => a - b)
    .map((rate) => {
      const tax = r2(byRate[rate]);
      const cgst = r2(tax / 2);
      return { rate, cgst, sgst: r2(tax - cgst) };
    });
  const cgst = r2(taxes.reduce((a, t) => a + t.cgst, 0));
  const sgst = r2(taxes.reduce((a, t) => a + t.sgst, 0));

  const exact = r2(net + serviceCharge + cgst + sgst);
  const total = Math.round(exact);

  return {
    price_mode: s.price_mode,
    gst_enabled: gstOn,
    service_charge_pct: scPct,
    lines: lines.map(({ base, ...l }) => l),
    subtotal, discount, service_charge: serviceCharge,
    taxes, cgst, sgst,
    round_off: r2(total - exact),
    total,
  };
}

module.exports = { compute, r2 };
