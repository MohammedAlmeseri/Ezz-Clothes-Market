// -----------------------------
// Real catalog data for the redesign drafts (prices and photos from the store).
// -----------------------------
const IMG = "../site/public/products/";

window.IZZ = {
  // The product shown on the interactive hang tag in every draft.
  tagProduct: {
    name: "هودي أوفر سايز",
    description: "قصّة أوفر سايز معتدلة، قبعة ورباط وجيب أمامي",
    oldPrice: 800,
    variants: [
      { color: "كحلي", hex: "#1F2A44", price: 760, images: ["hoodie-embroidered-navy-oversize-plain.webp", "angle-422-back.webp"], sizes: { S: 1, M: 1, L: 1, XL: 1, XXL: 0 } },
      { color: "أبيض", hex: "#F4F4F2", price: 760, images: ["hoodie-embroidered-white-oversize-plain.webp", "angle-423-back.webp"], sizes: { S: 1, M: 1, L: 1, XL: 1, XXL: 1 } },
      { color: "رمادي فاتح", hex: "#C9C9C6", price: 760, images: ["hoodie-embroidered-gray-oversize-plain.webp", "angle-424-back.webp"], sizes: { S: 0, M: 1, L: 1, XL: 1, XXL: 1 } },
      { color: "عنابي", hex: "#6B1E2A", price: 760, images: ["hoodie-embroidered-burgundy-oversize-plain.webp", "angle-430-back.webp"], sizes: { S: 1, M: 1, L: 1, XL: 0, XXL: 0 } },
    ],
  },
  // Six pieces for the collection grid: front photo and back photo for hover.
  grid: [
    { name: "هودي أوفر سايز", color: "كحلي", price: 760, old: 800, front: "hoodie-embroidered-navy-oversize-plain.webp", back: "angle-422-back.webp", hexes: ["#1F2A44", "#F4F4F2", "#C9C9C6", "#6B1E2A"] },
    { name: "تيشيرت سادة", color: "أخضر هادئ", price: 350, offer: "3 قطع بـ1000 ₺", front: "catalog-35.webp", back: "angle-135-back.webp", hexes: ["#9AAE8E", "#4A4A48", "#B07A45", "#8B7D6B"] },
    { name: "سويت شيرت Lacoste", color: "أبيض", price: 650, old: 700, front: "sweat-croc-white-depth.webp", back: "angle-406-back.webp", hexes: ["#F4F4F2", "#19223A"] },
    { name: "بنطلون سادة أوفر سايز", color: "رمادي", price: 650, old: 700, front: "pants-adjustable-gray.webp", back: "angle-427-back.webp", hexes: ["#8D8D8A", "#1F2A44", "#1D1C1C"] },
    { name: "تيشيرت سادة · عرض 4 قطع", color: "أزرق ملكي", price: 350, offer: "4 قطع بـ1000 ₺", front: "catalog-04.webp", back: "angle-104-back.webp", hexes: ["#2B4FBF", "#F4F4F2", "#7C7F4A", "#1D1C1C"] },
    { name: "تيشيرت نسيج", color: "زيتوني", price: 350, offer: "3 قطع بـ1000 ₺", front: "catalog-03.webp", back: "angle-103-back.webp", hexes: ["#6B6E3C", "#EFEBE1", "#B4B6B5", "#C9C9C6"] },
  ],
  img: (file) => IMG + file,
  price: (n) => new Intl.NumberFormat("ar-u-nu-latn", { style: "currency", currency: "TRY", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(n),
};
