// seed.js — Run this ONCE to add test data to Firestore
// Usage: node seed.js
// Place this in your backend/ folder

const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
}

const db = admin.firestore();

const services = [
  // PLUMBING
  { name: "Pipe Leak Repair", description: "Fix all types of pipe leaks quickly and professionally", price: 800, duration: "2 hours", category: "plumbing", features: ["Same day service", "Guaranteed fix", "No hidden charges"], rating: 4.8, reviews: 24, providerId: "seed", providerName: "Rajesh Kumar", isAvailable: true, image: "" },
  { name: "Drain Cleaning", description: "Professional drain cleaning to remove blockages and restore water flow", price: 600, duration: "1 hour", category: "plumbing", features: ["High pressure cleaning", "All drain types", "Eco-friendly"], rating: 4.7, reviews: 18, providerId: "seed", providerName: "Rajesh Kumar", isAvailable: true, image: "" },
  { name: "Bathroom Installation", description: "Complete bathroom plumbing installation and fixture replacement", price: 2500, duration: "1 day", category: "plumbing", features: ["All fixtures included", "Warranty", "Professional team"], rating: 4.9, reviews: 12, providerId: "seed", providerName: "Suresh Thapa", isAvailable: true, image: "" },
  { name: "Water Heater Service", description: "Installation and repair of water heaters, geysers and solar heaters", price: 1200, duration: "3 hours", category: "plumbing", features: ["All brands", "Safety inspection", "1 year warranty"], rating: 4.6, reviews: 31, providerId: "seed", providerName: "Suresh Thapa", isAvailable: true, image: "" },

  // ELECTRICAL
  { name: "Wiring & Rewiring", description: "Complete home wiring and rewiring services by certified electricians", price: 1500, duration: "4 hours", category: "electrical", features: ["Safety certified", "ISI approved materials", "Free inspection"], rating: 4.8, reviews: 42, providerId: "seed", providerName: "Bikash Rai", isAvailable: true, image: "" },
  { name: "Electrical Panel Upgrade", description: "Professional electrical panel installation and circuit upgrades", price: 3000, duration: "1 day", category: "electrical", features: ["Load analysis", "MCB installation", "Safety audit"], rating: 4.9, reviews: 15, providerId: "seed", providerName: "Bikash Rai", isAvailable: true, image: "" },
  { name: "Fan & Light Installation", description: "Installation of ceiling fans, lights, and electrical fixtures", price: 400, duration: "1 hour", category: "electrical", features: ["All brands", "Quick service", "Clean work"], rating: 4.7, reviews: 67, providerId: "seed", providerName: "Nirmal Gurung", isAvailable: true, image: "" },
  { name: "Home Electrical Inspection", description: "Comprehensive electrical safety inspection and troubleshooting", price: 700, duration: "2 hours", category: "electrical", features: ["Detailed report", "Safety certificate", "Expert advice"], rating: 4.6, reviews: 28, providerId: "seed", providerName: "Nirmal Gurung", isAvailable: true, image: "" },

  // PAINTING
  { name: "Interior Wall Painting", description: "Professional interior painting with premium quality paints", price: 2000, duration: "2 days", category: "painting", features: ["Premium paints", "Surface preparation", "Clean finish"], rating: 4.8, reviews: 35, providerId: "seed", providerName: "Arun Shrestha", isAvailable: true, image: "" },
  { name: "Exterior House Painting", description: "Weather-resistant exterior painting for complete home makeover", price: 5000, duration: "3 days", category: "painting", features: ["Weather resistant", "Anti-fungal paint", "5 year warranty"], rating: 4.7, reviews: 19, providerId: "seed", providerName: "Arun Shrestha", isAvailable: true, image: "" },
  { name: "Texture & Design Painting", description: "Artistic texture and design painting for modern interiors", price: 3500, duration: "2 days", category: "painting", features: ["Custom designs", "3D textures", "Portfolio available"], rating: 4.9, reviews: 11, providerId: "seed", providerName: "Dipak Tamang", isAvailable: true, image: "" },

  // BEAUTICIAN
  { name: "Bridal Makeup", description: "Complete bridal makeup and styling for your special day", price: 5000, duration: "4 hours", category: "beautician", features: ["Trial session", "Premium products", "Long lasting"], rating: 4.9, reviews: 48, providerId: "seed", providerName: "Sita Maharjan", isAvailable: true, image: "" },
  { name: "Hair Cut & Styling", description: "Professional haircut and styling at your home", price: 500, duration: "1 hour", category: "beautician", features: ["Latest styles", "All hair types", "Home service"], rating: 4.7, reviews: 93, providerId: "seed", providerName: "Sita Maharjan", isAvailable: true, image: "" },
  { name: "Facial & Skincare", description: "Relaxing facial and skincare treatment at home", price: 1200, duration: "1.5 hours", category: "beautician", features: ["Organic products", "Deep cleansing", "Relaxing massage"], rating: 4.8, reviews: 57, providerId: "seed", providerName: "Puja Karki", isAvailable: true, image: "" },
  { name: "Mehendi/Henna Design", description: "Beautiful mehendi designs for weddings and festivals", price: 800, duration: "2 hours", category: "beautician", features: ["Traditional & modern", "Natural henna", "Quick drying"], rating: 4.8, reviews: 39, providerId: "seed", providerName: "Puja Karki", isAvailable: true, image: "" },
];

async function seedData() {
  console.log('🌱 Starting to seed Firestore...');

  // Add services
  let count = 0;
  for (const service of services) {
    const now = admin.firestore.FieldValue.serverTimestamp();
    const docRef = await db.collection('services').add({
      ...service,
      createdAt: now,
      updatedAt: now,
    });
    await docRef.update({ serviceId: docRef.id });
    count++;
    console.log(`✅ Added service: ${service.name}`);
  }

  console.log(`\n🎉 Done! Added ${count} services to Firestore.`);
  console.log('You can now test GET /api/services');
  process.exit(0);
}

seedData().catch((err) => {
  console.error('❌ Seed error:', err);
  process.exit(1);
});
