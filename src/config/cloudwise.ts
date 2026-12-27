// Fictional ABES Cloud rate card. Prices are in rupees, capacity in requests/second.
const billingDays = 30;
const hoursPerDay = 24;

export const cloudwise = {
  targetUtilisation: 0.7,
  minimumInstances: 1,
  scaleUpDelay: 1, // hours
  hoursPerDay,
  billingDays,
  billingHours: billingDays * hoursPerDay,
  iaas: {
    small: { hourly: 4, capacity: 100 },
    medium: { hourly: 8, capacity: 200 },
    large: { hourly: 16, capacity: 400 },
  },
  reservedDiscount: 0.4,
  paas: { hourly: 6, capacity: 150, step: 1 },
  saasPerUser: 150,
  onPremise: { purchase: 240_000, months: 36, upkeep: 3_000, capacity: 400 },
  storagePerGB: 2,
  transferPerGB: 5,
};
