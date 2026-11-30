export const REFILL_DISCOUNT = 4000;

export const DESIGN_OPTIONS = [
  { id: "fullSolid", label: "Full Solid Color", price: 2000 },
  { id: "classicFrench", label: "Classic French Tip", price: 2000 },
  { id: "printFrench", label: "Print French Tip", price: 4000 },
  { id: "pucci", label: "Pucci Nail Art", price: 4000 },
  { id: "polkaDot", label: "Polka Dot Nail Art", price: 2000 },
  { id: "marble", label: "Marble Nail Art", price: 2000 },
  { id: "abstract", label: "Abstract Nail Art", price: 4000 },
  { id: "texturedChrome", label: "Textured Chrome Nail Art", price: 4000 },
  { id: "nailAura", label: "Nail Aura", price: 2000 },
  { id: "chrome", label: "Chrome Nail Art", price: 3000 },
  { id: "catEye", label: "Cat Eye", price: 3000 },
  { id: "bangle", label: "Bangle Nail Art", price: 5000 },
];

export const PER_FINGER_ADD_ONS = [
  { id: "texturedFlower", label: "Textured Flower", pricePerFinger: 1000 },
  { id: "accessories", label: "Accessories", pricePerFinger: 1000 },
];

export const SERVICES = [
  {
    id: "gel-stick-on",
    name: "Gel Stick On",
    category: "Gel Stick On",
    label: "Gel Stick On",
    description: "Ready-to-wear gel nails with a polished finish.",
    price: 16000,
    featured: false,
  },
  {
    id: "gel-x",
    name: "Gel X",
    category: "Gel X",
    label: "Gel X",
    description: "Lightweight extensions shaped for a seamless fit.",
    startingPrice: 20000,
    featured: true,
    lengths: [
      { id: "short", label: "Short", price: 20000, refillPrice: 16000 },
      { id: "medium", label: "Medium", price: 22000, refillPrice: 18000 },
      { id: "long", label: "Long", price: 26000, refillPrice: 22000 },
    ],
  },
  {
    id: "acrylic",
    name: "Acrylic",
    category: "Acrylic",
    label: "Acrylic",
    description: "Classic acrylic extensions with lasting glamour.",
    featured: false,
    lengths: [
      { id: "short", label: "Short", price: 22000, refillPrice: 18000 },
      { id: "medium", label: "Medium", price: 24000, refillPrice: 20000 },
      { id: "long", label: "Long", price: 28000, refillPrice: 24000 },
      { id: "xtra-long", label: "Xtra Long", price: 32000, refillPrice: 28000 },
    ],
  },
  {
    id: "gel-extensions",
    name: "Gel Extensions",
    category: "Gel Extensions",
    label: "Gel Extensions",
    description: "Sculpted length with glossy shine.",
    startingPrice: 14000,
    featured: true,
    lengths: [
      { id: "short", label: "Short", price: 14000, refillPrice: 10000 },
      { id: "medium", label: "Medium", price: 16000, refillPrice: 12000 },
      { id: "long", label: "Long", price: 18000, refillPrice: 14000 },
    ],
  },
  {
    id: "builder-gel-soft",
    name: "Builder Gel - Soft Gel",
    category: "Builder Gel",
    label: "Soft Gel",
    description: "Soft builder gel for flexible luxury.",
    startingPrice: 18000,
    lengths: [
      { id: "short", label: "Short", price: 18000, refillPrice: 14000 },
      { id: "medium", label: "Medium", price: 20000, refillPrice: 16000 },
      { id: "long", label: "Long", price: 22000, refillPrice: 18000 },
    ],
  },
  {
    id: "builder-gel-hard",
    name: "Builder Gel - Hard Gel",
    category: "Builder Gel",
    label: "Hard Gel",
    description: "Durable strength with a polished finish.",
    startingPrice: 20000,
    lengths: [
      { id: "short", label: "Short", price: 20000, refillPrice: 16000 },
      { id: "medium", label: "Medium", price: 22000, refillPrice: 18000 },
      { id: "long", label: "Long", price: 26000, refillPrice: 22000 },
    ],
  },
  {
    id: "builder-gel-poly",
    name: "Builder Gel - Poly Gel",
    category: "Builder Gel",
    label: "Poly Gel",
    description: "Lightweight sculpting for high-impact style.",
    startingPrice: 20000,
    lengths: [
      { id: "short", label: "Short", price: 20000, refillPrice: 16000 },
      { id: "medium", label: "Medium", price: 22000, refillPrice: 18000 },
      { id: "long", label: "Long", price: 26000, refillPrice: 22000 },
    ],
  },
  {
    id: "overlays",
    name: "Overlays",
    category: "Overlays",
    label: "Overlays",
    description: "Strengthen natural nails with polish-ready shine.",
    price: 20000,
  },
  {
    id: "acrylic-toes",
    name: "Acrylic Toes",
    category: "Acrylic Toes",
    label: "Acrylic Toes",
    description: "Luxury toe sculpting for polished feet.",
    price: 15000,
  },
  {
    id: "soak-offs",
    name: "Soak Offs",
    category: "Soak Offs",
    label: "Soak Off",
    description: "Gentle removal for healthy nail renewal.",
    price: 6000,
  },
];

export const formatNaira = (value) =>
  `\u20A6${Number(value).toLocaleString("en-NG")}`;

export const getStartingPrice = (service) =>
  service.startingPrice ?? service.price ?? service.lengths?.[0]?.price ?? 0;

export const getServicePrice = (service, lengthId) => {
  if (!service.lengths) return service.price ?? 0;
  return (
    service.lengths.find((length) => length.id === lengthId)?.price ??
    service.lengths[0].price
  );
};

export const getRefillPrice = (service, lengthId) => {
  if (!service.lengths) return service.price ?? 0;
  const length =
    service.lengths.find((item) => item.id === lengthId) ?? service.lengths[0];
  return length.refillPrice ?? length.price - REFILL_DISCOUNT;
};

export const getDepositBreakdown = (total) => {
  const deposit = total * 0.6;
  return {
    deposit,
    balance: total - deposit,
  };
};
