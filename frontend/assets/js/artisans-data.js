"use strict";

window.IB_ARTISANS_BASE = [{
    id: "001",
    businessName: "Adewale Electrical Services",
    category: "Electrician",
    location: "Ibadan, Oyo",
    phone: "2348000000001",
    price: 5000,
    rating: 4.9,
    reviews: 124,
    verified: true,
    description: "Professional electrical installation, repairs, wiring, and maintenance services for homes and businesses.",
    services: ["Electrical Installation", "Electrical Repairs", "House Wiring", "Maintenance"]
  },
  {
    id: "002",
    businessName: "Tunde Plumbing Solutions",
    category: "Plumbing",
    location: "Bodija, Ibadan",
    phone: "2348000000002",
    price: 4500,
    rating: 4.8,
    reviews: 98,
    verified: true,
    description: "Reliable plumbing services including pipe repairs, water installation, bathroom plumbing, and maintenance.",
    services: ["Pipe Repairs", "Water Installation", "Bathroom Plumbing", "Plumbing Maintenance"]
  },
  {
    id: "003",
    businessName: "IQ Media",
    category: "Photography",
    location: "Ring Road, Ibadan",
    phone: "2348000000003",
    price: 25000,
    rating: 5.0,
    reviews: 76,
    verified: true,
    description: "Professional photography services for weddings, events, portraits, business content, and special occasions.",
    services: ["Event Photography", "Wedding Photography", "Studio Photography", "Portraits", "Product Photography"]
  },
  {
    id: "004",
    businessName: "Premium Fashion Studio",
    category: "Fashion Designer",
    location: "Apata, Ibadan",
    phone: "2348101057434",
    price: 15000,
    rating: 4.9,
    reviews: 64,
    verified: true,
    description: "Creative fashion design and tailoring services for traditional outfits, native wear, and custom clothing.",
    services: ["Custom Clothing", "Native Wear", "Traditional Outfits", "Clothing Alterations"]
  },
  {
    id: "005",
    businessName: "Muffins Glam",
    category: "Makeup Artist",
    location: "Oluyole, Ibadan",
    phone: "2348135350296",
    price: 20000,
    rating: 4.9,
    reviews: 64,
    verified: true,
    description: "Professional makeup artist.",
    services: ["Bridal Makeup", "Birthday Makeup", "Party Makeup", "Casual Makeup"]
  }
];

window.getIBArtisans = function () {
  const read = key => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  };
  const overrides = read("ibconnect_artisan_overrides");
  const hidden = new Set(read("ibconnect_hidden_artisans").map(String));
  const saved = read("ibconnect_artisans");
  const overrideMap = new Map(overrides.map(item => [String(item.id), item]));
  const base = (window.IB_ARTISANS_BASE || [])
    .filter(item => !hidden.has(String(item.id)))
    .map(item => ({
      ...item,
      ...(overrideMap.get(String(item.id)) || {}),
      source: "Default"
    }));
  return [...base, ...saved.map(item => ({
    ...item,
    source: "Founder Added"
  }))];
};